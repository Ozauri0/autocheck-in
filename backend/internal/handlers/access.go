package handlers

import (
	"context"
	"net/http"
	"slices"

	"github.com/go-chi/chi/v5"
	"go.mongodb.org/mongo-driver/v2/bson"

	"github.com/uct/autocheckin/backend/internal/auth"
	"github.com/uct/autocheckin/backend/internal/models"
)

// scope indica a qué eventos está limitado quien hace la petición. Los admins y
// la device key no tienen límite; un ayudante solo ve los que tiene asignados.
func (s *Server) scope(ctx context.Context) (restricted bool, ids []bson.ObjectID, err error) {
	userID := auth.UserID(ctx)
	if userID == "" { // device key
		return false, nil, nil
	}
	u, err := s.findUser(ctx, userID)
	if err != nil {
		return true, nil, err
	}
	if u.Role == models.RoleAdmin {
		return false, nil, nil
	}
	return true, append([]bson.ObjectID{}, u.EventIDs...), nil
}

// scopeFilter añade a filter la restricción por eventos asignados.
func (s *Server) scopeFilter(ctx context.Context, filter bson.M) error {
	restricted, ids, err := s.scope(ctx)
	if restricted {
		filter["_id"] = bson.M{"$in": ids}
	}
	return err
}

// assigned protege las rutas /events/{id}/...: un ayudante solo entra a sus eventos.
func (s *Server) assigned(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		restricted, ids, err := s.scope(r.Context())
		if err != nil {
			fail(w, r, err)
			return
		}
		if restricted {
			id, err := bson.ObjectIDFromHex(chi.URLParam(r, "id"))
			if err != nil || !slices.Contains(ids, id) {
				writeError(w, 403, "no tiene asignado este evento")
				return
			}
		}
		next.ServeHTTP(w, r)
	})
}
