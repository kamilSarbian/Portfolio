import { useState } from "react";
import { useTranslation } from "react-i18next";

import { API } from "../api";
import { getApiErrorMessage } from "../apiErrors";
import { breachCountForSuffix, sha1Hex, splitSha1 } from "../passwordCheck";
import Button from "./Button";
import ResultBox from "./ResultBox";

const RANGE_URL = API.password.range;
const PASSWORD_INPUT_ID = "pwned-password";


export default function PasswordChecker() {
  const { t } = useTranslation();

  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  async function onCheck(event) {
    event?.preventDefault();
    if (loading) return;

    setError("");
    setResult(null);

    // Spaces are part of a password, so the exact input is checked without trimming.
    if (!password) {
      setError(t("pwnedProject.passwordRequired"));
      return;
    }

    setLoading(true);
    try {
      const hash = await sha1Hex(password).catch(() => {
        throw new Error(t("pwnedProject.checkFailed"));
      });
      const { prefix, suffix } = splitSha1(hash);

      // Only the 5-character prefix leaves the browser.
      const res = await fetch(`${RANGE_URL}/${prefix}`);
      const data = await res.json().catch(() => null);

      if (!res.ok) {
        throw new Error(
          getApiErrorMessage(data, t, "pwnedProject.checkFailed"),
        );
      }

      const count = breachCountForSuffix(data, suffix);
      setResult({ found: count > 0, count });
    } catch (e) {
      setError(
        e instanceof TypeError
          ? t("pwnedProject.connectionError")
          : e?.message || t("pwnedProject.connectionError"),
      );
    } finally {
      setLoading(false);
    }
  }

  function onClear() {
    setPassword("");
    setResult(null);
    setError("");
  }

  return (
    <form onSubmit={onCheck} noValidate>
      <label
        htmlFor={PASSWORD_INPUT_ID}
        style={{ fontWeight: 900, display: "block", marginBottom: 8 }}
      >
        {t("pwnedProject.password")}
      </label>

      <input
        id={PASSWORD_INPUT_ID}
        className="input"
        type="password"
        autoComplete="off"
        placeholder={t("pwnedProject.placeHolderPassword")}
        value={password}
        onChange={(e) => setPassword(e.target.value)}
      />

      <div className="actions">
        <Button variant="primary" type="submit" disabled={loading}>
          {loading ? t("pwnedProject.checking") : t("pwnedProject.check")}
        </Button>
        <Button variant="ghost" type="button" onClick={onClear} disabled={loading}>
          {t("pwnedProject.clear")}
        </Button>
      </div>

      {error ? <div className="result bad" role="alert">{error}</div> : null}
      {result ? <ResultBox result={result} /> : null}
    </form>
  );
}
