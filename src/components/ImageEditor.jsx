import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { API, apiRequest } from "../api";
import { getRequestErrorMessage } from "../apiErrors";
import { ACCEPTED_IMAGE_TYPES, getImageFileErrorKey } from "../imageUpload";
import Button from "./Button";

const API_URL = API.image.process;
const FILE_INPUT_ID = "image-editor-file";
// Covers the backend's image worker queue wait plus processing time.
const PROCESS_TIMEOUT_MS = 30_000;
const PROCESS_DEBOUNCE_MS = 250;

const SIZES = [
  { key: "S", label: "S (320px)" },
  { key: "M", label: "M (640px)" },
  { key: "L", label: "L (1024px)" },
];


function rotateLeft(r) {
  return (r + 270) % 360;
}


function rotateRight(r) {
  return (r + 90) % 360;
}


export default function ImageEditor() {
  const { t } = useTranslation();

  const [file, setFile] = useState(null);
  const [size, setSize] = useState("M");
  const [grayscale, setGrayscale] = useState(false);
  const [rotate, setRotate] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [resultBlob, setResultBlob] = useState(null);

  const abortRef = useRef(null);

  const originalUrl = useMemo(() => (file ? URL.createObjectURL(file) : ""), [file]);
  const resultUrl = useMemo(() => (resultBlob ? URL.createObjectURL(resultBlob) : ""), [resultBlob]);

  useEffect(() => {
    return () => {
      if (originalUrl) URL.revokeObjectURL(originalUrl);
    };
  }, [originalUrl]);

  useEffect(() => {
    return () => {
      if (resultUrl) URL.revokeObjectURL(resultUrl);
    };
  }, [resultUrl]);

  function onPick(e) {
    // A result for the previous file must not land on the new one.
    abortRef.current?.abort();
    setError("");
    setResultBlob(null);
    const nextFile = e.target.files?.[0] || null;
    const errorKey = getImageFileErrorKey(nextFile);
    if (errorKey) {
      setFile(null);
      setError(t(errorKey));
      e.target.value = "";
      return;
    }
    setFile(nextFile);
    setSize("M");
    setGrayscale(false);
    setRotate(0);
  }

  // Abort an in-flight request when the editor unmounts.
  useEffect(() => () => abortRef.current?.abort(), []);

  useEffect(() => {
    if (!file) return undefined;

    const timer = setTimeout(async () => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      const fd = new FormData();
      fd.append("file", file);
      fd.append("size", size);
      fd.append("grayscale", String(grayscale));
      fd.append("rotate", String(rotate));

      setError("");
      setBusy(true);
      try {
        const blob = await apiRequest(API_URL, {
          method: "POST",
          body: fd,
          signal: controller.signal,
          timeoutMs: PROCESS_TIMEOUT_MS,
          responseType: "blob",
        });
        if (!controller.signal.aborted) setResultBlob(blob);
      } catch (e) {
        if (e.kind !== "aborted") {
          setError(
            getRequestErrorMessage(e, t, "imageEditor.unknownError", "imageEditor.connectionError"),
          );
        }
      } finally {
        // A newer request owns the busy flag once this one has been superseded.
        if (abortRef.current === controller) {
          abortRef.current = null;
          setBusy(false);
        }
      }
    }, PROCESS_DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [file, grayscale, rotate, size, t]);

  function download() {
    if (!resultBlob) return;
    const a = document.createElement("a");
    a.href = resultUrl;
    a.download = "edited.png";
    a.click();
  }

  return (
    <div style={{ display: "grid", gap: 12 }}>
      <div className="file-upload">
        <input
          id={FILE_INPUT_ID}
          className="visually-hidden"
          type="file"
          accept={ACCEPTED_IMAGE_TYPES.join(",")}
          onChange={onPick}
        />
        <label htmlFor={FILE_INPUT_ID} className="file-button">
          {t("imageEditor.pick")}
        </label>

        <span className="file-name">
          {file ? file.name : t("imageEditor.noFileSelected")}
        </span>
      </div>

      <div className="image-editor-controls">
        <section className="image-editor-control-group">
          <h3>{t("imageEditor.resizePresets")}</h3>
          <div className="image-editor-button-row">
            {SIZES.map((s) => (
              <Button
                key={s.key}
                variant={size === s.key ? "primary" : "ghost"}
                onClick={() => setSize(s.key)}
                disabled={!file}
              >
                {s.label}
              </Button>
            ))}
          </div>
        </section>

        <section className="image-editor-control-group">
          <h3>{t("imageEditor.transformations")}</h3>
          <div className="image-editor-button-row">
            <Button variant={grayscale ? "primary" : "ghost"} onClick={() => setGrayscale((v) => !v)} disabled={!file}>
              {t("imageEditor.grayscale")}
            </Button>

            <Button variant="ghost" onClick={() => setRotate(rotateLeft)} disabled={!file}>
              {t("imageEditor.rotateLeft")}
            </Button>

            <Button variant="ghost" onClick={() => setRotate(rotateRight)} disabled={!file}>
              {t("imageEditor.rotateRight")}
            </Button>
          </div>
        </section>

        <section className="image-editor-control-group">
          <h3>{t("imageEditor.export")}</h3>
          <div className="image-editor-button-row">
            <Button variant="ghost" onClick={download} disabled={!resultBlob}>
              {t("imageEditor.download")}
            </Button>
          </div>
        </section>
      </div>

      {busy ? <div className="tip">{t("imageEditor.processing")}</div> : null}
      {error ? <div className="result bad">{error}</div> : null}

      {file ? (
        <div
          style={{
            display: "grid",
            gap: 12,
            gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
          }}
        >
          <div className="result" style={{ marginTop: 0 }}>
            <div style={{ fontWeight: 900, marginBottom: 8 }}>{t("imageEditor.original")}</div>
            <img src={originalUrl} alt={t("imageEditor.originalAlt")} style={{ width: "100%", height: "auto", borderRadius: 12, border: "1px solid var(--border)" }} />
          </div>

          <div className="result" style={{ marginTop: 0 }}>
            <div style={{ fontWeight: 900, marginBottom: 8 }}>{t("imageEditor.output")}</div>
            {resultBlob ? (
              <img src={resultUrl} alt={t("imageEditor.outputAlt")} style={{ width: "100%", height: "auto", borderRadius: 12, border: "1px solid var(--border)" }} />
            ) : (
              <div className="tip">{t("imageEditor.resultPending")}</div>
            )}
          </div>
        </div>
      ) : (
        null
      )}
    </div>
  );
}
