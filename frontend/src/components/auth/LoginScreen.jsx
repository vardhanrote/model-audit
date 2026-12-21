import { useState } from "react";
import { Fingerprint, LoaderCircle, LockKeyhole } from "lucide-react";

import { login } from "../../services/api";

export default function LoginScreen({ onSignedIn }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!password) {
      setError("Enter the password.");
      return;
    }

    setSubmitting(true);
    setError("");

    try {
      await login(password);
      setPassword("");
      onSignedIn();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-screen">
      <form className="auth-card" onSubmit={handleSubmit}>
        <div className="auth-mark">
          <Fingerprint size={26} strokeWidth={1.4} />
        </div>

        <span className="auth-eyebrow">MODELAUDIT · SIGN IN</span>

        <h1>This workspace is protected.</h1>

        <p>Enter the password set on the ModelAudit API to continue.</p>

        <label className="auth-label" htmlFor="auth-password">
          PASSWORD
        </label>

        <div className="auth-input">
          <LockKeyhole size={16} />
          <input
            id="auth-password"
            type="password"
            autoComplete="current-password"
            autoFocus
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </div>

        {error && (
          <p className="auth-error" role="alert">
            {error}
          </p>
        )}

        <button className="auth-submit" type="submit" disabled={submitting}>
          {submitting && <LoaderCircle size={15} className="new-audit-spin" />}
          {submitting ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </div>
  );
}
