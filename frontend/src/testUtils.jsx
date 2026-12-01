import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

import App from "./App.jsx";
import { AuthProvider } from "./AuthProvider.jsx";

export const ME = { id: 1, email: "ana@example.com" };

// Pretend the user logged in earlier, so the app restores the session on start.
export function signedIn() {
  localStorage.setItem("fitmatch_token", "test-token");
}

// Routes that every signed-in page needs.
export const SIGNED_IN_ROUTES = {
  "GET /auth/me": { body: ME },
};

export function renderApp(route = "/") {
  return render(
    <MemoryRouter initialEntries={[route]}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>,
  );
}
