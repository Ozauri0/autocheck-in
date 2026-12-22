package handlers

import (
	"net/http"
	"strings"

	"go.mongodb.org/mongo-driver/v2/bson"

	"github.com/uct/autocheckin/backend/internal/models"
)

// Los participantes son las personas registradas por QR: se identifican por
// attendeeKey, que viene del QR y no cambia al corregir sus datos. Así, volver a
// escanear el mismo QR se sigue reconociendo como la misma persona.

func (s *Server) findCheckin(w http.ResponseWriter, r *http.Request) (models.Checkin, bool) {
	var c models.Checkin
	id, ok := pathID(w, r)
	if !ok {
		return c, false
	}
	if err := s.store.Checkins.FindOne(r.Context(), bson.M{"_id": id}).Decode(&c); err != nil {
		fail(w, r, err)
		return c, false
	}
	return c, true
}

// updateParticipant corrige nombre, RUT y email en todos los registros de la
// persona dentro del evento.
func (s *Server) updateParticipant(w http.ResponseWriter, r *http.Request) {
	c, ok := s.findCheckin(w, r)
	if !ok {
		return
	}
	var in struct {
		Name  string `json:"name"`
		RUT   string `json:"rut"`
		Email string `json:"email"`
	}
	if !decode(w, r, &in) {
		return
	}
	in.Name, in.RUT, in.Email = strings.TrimSpace(in.Name), strings.TrimSpace(in.RUT), strings.TrimSpace(in.Email)
	switch {
	case in.Name == "":
		writeError(w, 400, "name es obligatorio")
		return
	case len(in.Name) > maxField || len(in.RUT) > maxField || len(in.Email) > maxField:
		writeError(w, 400, "máximo 200 caracteres por campo")
		return
	}
	res, err := s.store.Checkins.UpdateMany(r.Context(),
		bson.M{"eventId": c.EventID, "attendeeKey": c.AttendeeKey},
		bson.M{"$set": bson.M{"attendee.name": in.Name, "attendee.rut": in.RUT, "attendee.email": in.Email, "edited": true}})
	if err != nil {
		fail(w, r, err)
		return
	}
	writeJSON(w, 200, map[string]any{"updated": res.ModifiedCount})
}

// deleteParticipant elimina el registro. Si es el válido, se van también sus
// duplicados de la sesión (si no, uno de ellos quedaría en su lugar). Con
// ?all=true elimina a la persona de todo el evento.
func (s *Server) deleteParticipant(w http.ResponseWriter, r *http.Request) {
	all := r.URL.Query().Get("all")
	if all != "" && all != "true" && all != "false" {
		writeError(w, 400, "all debe ser true o false")
		return
	}
	c, ok := s.findCheckin(w, r)
	if !ok {
		return
	}
	filter := bson.M{"eventId": c.EventID, "attendeeKey": c.AttendeeKey}
	switch {
	case all == "true":
	case c.Duplicate:
		filter = bson.M{"_id": c.ID}
	default:
		filter["sessionId"] = c.SessionID
	}
	if _, err := s.store.Checkins.DeleteMany(r.Context(), filter); err != nil {
		fail(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// deleteParticipants borra en bloque registros de un evento: los ids dados o,
// con all, todos los que cumplen sessionId y q. Como al borrar uno, un registro
// válido se lleva sus duplicados de la sesión.
func (s *Server) deleteParticipants(w http.ResponseWriter, r *http.Request) {
	eventID, ok := pathID(w, r)
	if !ok {
		return
	}
	var in struct {
		IDs       []bson.ObjectID `json:"ids"`
		All       bool            `json:"all"`
		SessionID string          `json:"sessionId"`
		Q         string          `json:"q"`
	}
	if !decode(w, r, &in) {
		return
	}
	if in.All == (len(in.IDs) > 0) || len(in.IDs) > maxLimit {
		writeError(w, 400, "indique ids (máximo 1000) o all")
		return
	}
	ctx := r.Context()
	filter := bson.M{"eventId": eventID}
	if in.All {
		if in.SessionID != "" {
			sid, err := bson.ObjectIDFromHex(in.SessionID)
			if err != nil {
				writeError(w, 400, "sessionId inválido")
				return
			}
			filter["sessionId"] = sid
		}
		addSearch(filter, in.Q)
	} else {
		found, err := findAll[models.Checkin](ctx, s.store.Checkins,
			bson.M{"eventId": eventID, "_id": bson.M{"$in": in.IDs}}, bson.D{{Key: "_id", Value: 1}})
		if err != nil {
			fail(w, r, err)
			return
		}
		if len(found) == 0 {
			writeJSON(w, 200, map[string]int64{"deleted": 0})
			return
		}
		targets := bson.A{}
		for _, c := range found {
			if c.Duplicate {
				targets = append(targets, bson.M{"_id": c.ID})
			} else {
				targets = append(targets, bson.M{"sessionId": c.SessionID, "attendeeKey": c.AttendeeKey})
			}
		}
		filter["$or"] = targets
	}
	res, err := s.store.Checkins.DeleteMany(ctx, filter)
	if err != nil {
		fail(w, r, err)
		return
	}
	writeJSON(w, 200, map[string]int64{"deleted": res.DeletedCount})
}
