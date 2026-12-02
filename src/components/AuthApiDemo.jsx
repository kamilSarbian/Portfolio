import { useState } from "react";
import { useTranslation } from "react-i18next";

import { API, apiRequest } from "../api";
import { getRequestErrorMessage } from "../apiErrors";
import Button from "./Button";
import CopyTokenButton from "./CopyTokenButton";
import JsonViewer from "./JsonViewer";


export default function AuthApiDemo() {
  const { t } = useTranslation();

  const [email, setEmail] = useState("demo@example.com");
  const [password, setPassword] = useState("Password123");
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [out, setOut] = useState(null);
  const [error, setError] = useState(null);
  const isLoggedIn = Boolean(token);

  // Runs one API call and shows its JSON body, including error bodies, so the
  // panel mirrors what the API docs describe. Returns the data or null.
  async function run(url, options = {}) {
    setBusy(true);
    setError(null);
    setOut(null);

    try {
      const data = await apiRequest(url, options);
      setOut(data);
      return data;
    } catch (e) {
      setOut(e.data ?? null);
      setError({
        message: getRequestErrorMessage(e, t, "auth.error"),
        status: e.status || null,
      });
      // An expired or rejected token ends the demo session.
      if (e.status === 401 && options.token) setToken("");
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function onRegister() {
    await run(API.auth.register, { method: "POST", json: { email, password } });
  }

  async function onLogin() {
    const data = await run(API.auth.login, {
      method: "POST",
      // OAuth2 password flow: the API expects form fields, not JSON.
      body: new URLSearchParams({ username: email, password }),
    });

    if (data?.access_token) {
      setToken(data.access_token);
      await run(API.users.profile, { token: data.access_token });
    }
  }

  async function onProfile() {
    await run(API.users.profile, { token });
  }

  async function onUsers() {
    await run(API.users.list, { token });
  }

  function onReset() {
    setToken("");
    setOut(null);
    setError(null);
    setEmail("demo@example.com");
    setPassword("Password123");
  }

  return (
    <div id="auth-demo" style={{ display: "grid", gap: 12 }}>
      <div className="result" style={{ marginTop: 0 }}>
        <div style={{ fontWeight: 900, marginBottom: 8 }}>
          {t("auth.demoTitle")}
        </div>

        <div style={{ display: "grid", gap: 10 }}>
          <p className="auth-demo-lead">
            {t("auth.tokenMissing")}
          </p>

          <p className="demo-credentials-note">
            {t("auth.demoCredentials")}: demo@example.com / Password123
          </p>

          <div>
            <div style={{ fontWeight: 800, marginBottom: 6, color: "var(--muted)" }}>
              {t("auth.email")}
            </div>
            <input className="input" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={t("auth.emailPlaceholder")} />
          </div>

          <div>
            <div style={{ fontWeight: 800, marginBottom: 6, color: "var(--muted)" }}>
              {t("auth.password")}
            </div>
            <input className="input" value={password} type="password" onChange={(e) => setPassword(e.target.value)} placeholder={t("auth.passwordPlaceholder")} />
          </div>

          <div className="auth-demo-actions auth-demo-actions--primary">
            <Button variant="primary" disabled={busy} onClick={onLogin}>
              {busy ? t("auth.loading") : t("auth.login")}
            </Button>

            <Button variant="ghost" disabled={busy} onClick={isLoggedIn ? onReset : onRegister}>
              {isLoggedIn
                ? t("auth.resetSession")
                : busy
                  ? t("auth.loading")
                  : t("auth.createDemoAccount")}
            </Button>
          </div>

          {isLoggedIn ? (
            <div className="auth-demo-actions auth-demo-actions--secondary">
              <Button variant="ghost" disabled={busy} onClick={onProfile}>
                {t("auth.profile")}
              </Button>

              <Button variant="ghost" disabled={busy} onClick={onUsers}>
                {t("auth.usersAdmin")}
              </Button>

              <CopyTokenButton token={token} />

            </div>
          ) : null}

          {token ? (
            <div className="tip">
              {t("auth.tokenOk")}
            </div>
          ) : null}
        </div>
      </div>

      {error ? (
        <div className="result bad" role="alert">
          {error.status ? `HTTP ${error.status}: ` : ""}
          {error.message}
        </div>
      ) : null}

      <JsonViewer title={t("auth.response")} data={out} />
    </div>
  );
}
