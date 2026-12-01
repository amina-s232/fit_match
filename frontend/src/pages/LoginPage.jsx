import { useState } from "react";
import { Navigate, useLocation } from "react-router-dom";

import { useAuth } from "../auth-context.js";
import { useAction } from "../hooks.js";

export default function LoginPage() {
  const { user, signIn, signUp } = useAuth();
  const location = useLocation();
  const [mode, setMode] = useState("login"); // "login" or "register"
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const isRegister = mode === "register";
  const submit = useAction(isRegister ? signUp : signIn);

  // Once the user is set (after a successful login), go back to the page they wanted.
  if (user) return <Navigate to={location.state?.from?.pathname ?? "/"} replace />;

  async function handleSubmit(event) {
    event.preventDefault();
    await submit.run(email.trim(), password);
  }

  function switchMode() {
    setMode(isRegister ? "login" : "register");
    submit.setError("");
  }

  return (
    <main className="narrow">
      <h1>FitMatch</h1>
      <p className="muted">Find the right clothing size from any shop&apos;s size chart.</p>

      <form className="card" onSubmit={handleSubmit}>
        <h2>{isRegister ? "Create an account" : "Log in"}</h2>

        <label htmlFor="email">Email</label>
        <input
          id="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />

        <label htmlFor="password">Password</label>
        <input
          id="password"
          type="password"
          autoComplete={isRegister ? "new-password" : "current-password"}
          required
          minLength={isRegister ? 8 : undefined}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        {isRegister && <p className="hint">At least 8 characters.</p>}

        {submit.error && (
          <p role="alert" className="error">
            {submit.error}
          </p>
        )}

        <button type="submit" disabled={submit.loading}>
          {submit.loading ? "Please wait…" : isRegister ? "Create account" : "Log in"}
        </button>
        <button type="button" className="link-button" onClick={switchMode}>
          {isRegister ? "I already have an account" : "I need an account"}
        </button>
      </form>
    </main>
  );
}
