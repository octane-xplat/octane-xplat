package dev

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestInlineDevtoolsRequiresExactOriginAndAppGrant(t *testing.T) {
	server, _, _ := devServerFixture(t, nil)
	grant := server.appGrant(devTarget{ID: "web", Kind: "web"})
	const allowed = "https://app.localhost"
	server.apps.allowOrigin(grant.TargetID, allowed)
	// A prebuilt panel lets this exercise authorization without invoking Vite.
	server.inlineWeb.build = strings.Repeat("a", 32)
	server.inlineWeb.origins = make(map[string]bool)

	for _, test := range []struct {
		name   string
		origin string
		token  string
		target string
		status int
	}{
		{"public HTTPS origin", allowed, grant.Token, grant.TargetID, http.StatusOK},
		{"same host over HTTP", "http://app.localhost", grant.Token, grant.TargetID, http.StatusForbidden},
		{"different port", allowed + ":444", grant.Token, grant.TargetID, http.StatusForbidden},
		{"different loopback host", "https://other.localhost", grant.Token, grant.TargetID, http.StatusForbidden},
		{"invalid grant", allowed, "wrong-token", grant.TargetID, http.StatusForbidden},
		{"invalid target", allowed, grant.Token, "wrong-target", http.StatusForbidden},
	} {
		t.Run(test.name, func(t *testing.T) {
			req := httptest.NewRequest(http.MethodPost, devtoolsInlineRequest, nil)
			req.Header.Set("Origin", test.origin)
			req.Header.Set("Authorization", "Bearer "+test.token)
			req.Header.Set("X-Octane-Dev-Instance", grant.InstanceID)
			req.Header.Set("X-Xplat-Dev-Target", test.target)
			response := httptest.NewRecorder()
			server.issueDevtoolsInline(response, req)
			if response.Code != test.status {
				t.Fatalf("status = %d, want %d", response.Code, test.status)
			}
		})
	}
	if len(server.inlineWeb.origins) != 1 || !server.inlineWeb.origins[allowed] {
		t.Fatalf("unexpected frame origins: %v", server.inlineWeb.origins)
	}
}
