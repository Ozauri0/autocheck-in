package handlers

import (
	"encoding/json"
	"testing"
)

func TestAssignedEvents(t *testing.T) {
	a := newAPI(t)
	ev, se := a.fixture()
	other := a.do("POST", "/events", map[string]any{"name": "Otro", "startDate": "2026-11-25T09:00:00Z", "endDate": "2026-11-25T10:00:00Z"}, 201)["id"].(string)
	id := a.newUser("ayu@uct.cl", "ayudante")
	h := a.as("ayu@uct.cl", "1234")
	a.send(ev, se, [3]string{"c1", "Ana|1|a@x.cl", "2026-11-25T12:00:00Z"})

	count := func(c *api, path string) int {
		var list []any
		w := c.raw("GET", path, nil)
		// raw añade la device key, así que el alcance se prueba solo con Bearer.
		_ = json.Unmarshal(w.Body.Bytes(), &list)
		return len(list)
	}
	if n := count(h, "/events"); n != 0 {
		t.Fatalf("sin asignación ve %d eventos", n)
	}
	a.do("PUT", "/users/"+id, map[string]any{"email": "ayu@uct.cl", "name": "U", "role": "ayudante", "eventIds": []string{ev, ev}}, 200)
	if n := count(h, "/events"); n != 1 {
		t.Fatalf("asignado ve %d eventos", n)
	}
	h.do("GET", "/events/"+ev, nil, 200)
	h.do("GET", "/events/"+ev+"/checkins", nil, 200)
	h.do("GET", "/events/"+other, nil, 403)
	// Editar sin eventIds conserva la asignación.
	u := a.do("PUT", "/users/"+id, map[string]any{"email": "ayu@uct.cl", "name": "Nuevo", "role": "ayudante"}, 200)
	if len(u["eventIds"].([]any)) != 1 {
		t.Fatalf("asignación: %v", u)
	}
	a.do("DELETE", "/events/"+ev, nil, 204)
	if n := count(h, "/events"); n != 0 {
		t.Fatalf("tras borrar el evento ve %d", n)
	}
}

func TestEditAndDeleteParticipant(t *testing.T) {
	a := newAPI(t)
	ev, se := a.fixture()
	a.send(ev, se, [3]string{"c1", "Ana|1|a@x.cl", "2026-11-25T12:00:00Z"})
	a.send(ev, se, [3]string{"c2", "Ana|1|a@x.cl", "2026-11-25T12:05:00Z"})
	list := func() []any {
		return a.do("GET", "/events/"+ev+"/checkins?includeDuplicates=true", nil, 200)["items"].([]any)
	}
	first := list()[1].(map[string]any)["id"].(string)
	a.do("PUT", "/checkins/"+first, map[string]string{"name": " ", "rut": "1"}, 400)
	a.do("PUT", "/checkins/"+first, map[string]string{"name": "Ana María", "rut": "9", "email": "b@x.cl"}, 200)
	// El mismo QR sigue siendo la misma persona y conserva la corrección.
	a.send(ev, se, [3]string{"c3", "Ana|1|a@x.cl", "2026-11-25T12:10:00Z"})
	for _, it := range list() {
		m := it.(map[string]any)
		if m["attendee"].(map[string]any)["name"] != "Ana María" {
			t.Fatalf("sin corregir: %v", m)
		}
	}
	stats := a.do("GET", "/events/"+ev+"/stats", nil, 200)
	if stats["totalCheckins"].(float64) != 1 {
		t.Fatalf("stats: %v", stats)
	}
	// Borrar el válido se lleva sus duplicados.
	a.do("DELETE", "/checkins/"+first, nil, 204)
	if n := len(list()); n != 0 {
		t.Fatalf("quedan %d", n)
	}
	a.do("DELETE", "/checkins/"+first, nil, 404)
}

func TestBulkDelete(t *testing.T) {
	a := newAPI(t)
	ev, se := a.fixture()
	a.send(ev, se,
		[3]string{"c1", "Ana|1|a@x.cl", "2026-11-25T12:00:00Z"},
		[3]string{"c2", "Ana|1|a@x.cl", "2026-11-25T12:05:00Z"},
		[3]string{"c3", "Beto|2|b@x.cl", "2026-11-25T12:06:00Z"},
		[3]string{"c4", "Caro|3|c@x.cl", "2026-11-25T12:07:00Z"})
	total := func() float64 {
		return a.do("GET", "/events/"+ev+"/checkins?includeDuplicates=true", nil, 200)["total"].(float64)
	}
	del := "/events/" + ev + "/checkins/delete"
	a.do("POST", del, map[string]any{}, 400)
	a.do("POST", del, map[string]any{"ids": []string{}, "all": false}, 400)
	valid := a.do("GET", "/events/"+ev+"/checkins?q=Ana", nil, 200)["items"].([]any)[0].(map[string]any)["id"]
	// El válido se lleva su duplicado.
	if out := a.do("POST", del, map[string]any{"ids": []any{valid}}, 200); out["deleted"].(float64) != 2 || total() != 2 {
		t.Fatalf("por ids: %v", out)
	}
	a.do("POST", del, map[string]any{"all": true, "q": "beto"}, 200)
	if total() != 1 {
		t.Fatalf("por filtro quedan %v", total())
	}
	a.do("POST", del, map[string]any{"all": true}, 200)
	if total() != 0 {
		t.Fatalf("todos: quedan %v", total())
	}
}
