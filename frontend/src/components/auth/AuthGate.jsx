import { useCallback, useEffect, useMemo, useState } from "react";

import { DEMO_MODE, getAuthStatus, logout } from "../../services/api";
import { AuthContext } from "../../context/authContext";
import { UNAUTHORIZED_EVENT, resolveAuthState } from "../../utils/auth";
import LoginScreen from "./LoginScreen";

// The read-only demo has no API and no password: it always opens.
const DEMO_AUTH = { authRequired: false, signOut: () => {} };

export default function AuthGate({ children }) {
  if (DEMO_MODE) {
    return (
      <AuthContext.Provider value={DEMO_AUTH}>{children}</AuthContext.Provider>
    );
  }

  return <ApiAuthGate>{children}</ApiAuthGate>;
}

// Asks the API whether a password is configured. Without one the app
// opens as before; with one, the sign-in screen is shown until the
// browser has a valid session token.
function ApiAuthGate({ children }) {
  const [state, setState] = useState("loading");
  const [authRequired, setAuthRequired] = useState(false);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;

    getAuthStatus()
      .then((status) => {
        if (cancelled) return;

        setAuthRequired(status?.auth_required === true);
        setState(resolveAuthState(status));
        setError("");
      })
      .catch((requestError) => {
        if (cancelled) return;

        setError(requestError.message);
        setState("error");
      });

    return () => {
      cancelled = true;
    };
  }, [attempt]);

  // Any request that comes back 401 (for example an expired session)
  // brings the sign-in screen back.
  useEffect(() => {
    const onUnauthorized = () => {
      setAuthRequired(true);
      setState("sign-in");
    };

    window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized);

    return () => window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
  }, []);

  const signOut = useCallback(() => logout(), []);

  const value = useMemo(
    () => ({ authRequired, signOut }),
    [authRequired, signOut]
  );

  if (state === "loading") {
    return (
      <div className="auth-screen">
        <p className="auth-screen-status">Connecting to the ModelAudit API…</p>
      </div>
    );
  }

  if (state === "error") {
    return (
      <div className="auth-screen">
        <div className="auth-card" role="alert">
          <span className="auth-eyebrow">MODELAUDIT</span>
          <h1>Cannot reach the API</h1>
          <p>{error}</p>
          <button
            type="button"
            className="auth-submit"
            onClick={() => {
              setState("loading");
              setAttempt((value) => value + 1);
            }}
          >
            Try again
          </button>
        </div>
      </div>
    );
  }

  if (state === "sign-in") {
    return <LoginScreen onSignedIn={() => setState("signed-in")} />;
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
