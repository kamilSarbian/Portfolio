import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { API, apiRequest } from "../api";
import { getRequestErrorMessage } from "../apiErrors";
import {
  CLOSE_TIMEOUT_MS,
  WAKING_NOTICE_MS,
  formatOre,
  formatOsloTime,
  getInnerStatus,
  getOutcome,
  getRetrySeconds,
  previewExport,
} from "../closeDemo";
import { asArray } from "../utils/asArray";
import Button from "./Button";
import JsonViewer from "./JsonViewer";

const ACTIONS = ["sendOrder", "resend", "sendBadSignature", "closeToday", "export"];

function saveXml(fileName, xml) {
  const url = URL.createObjectURL(new Blob([xml], { type: "application/xml" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  // Give the browser time to start the download before the URL goes away.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function StatusPanel({ status, failed }) {
  const { t, i18n } = useTranslation();
  const language = i18n.resolvedLanguage || i18n.language;
  const reports = asArray(status?.z_reports);

  return (
    <section className="result close-status" aria-labelledby="close-status-title">
      <h3 id="close-status-title">{t("nordicHearthClose.demo.statusTitle")}</h3>

      {!status ? (
        <p className="demo-note">
          {t(failed ? "nordicHearthClose.demo.statusFailed" : "nordicHearthClose.demo.statusLoading")}
        </p>
      ) : (
        <>
          <dl className="close-status-facts">
            <div>
              <dt>{t("nordicHearthClose.demo.transactions")}</dt>
              <dd>
                {status.transactions_since_reset} / {status.transaction_limit}
              </dd>
            </div>
            <div>
              <dt>{t("nordicHearthClose.demo.nextReset")}</dt>
              <dd>{formatOsloTime(status.next_reset_at, language)}</dd>
            </div>
          </dl>

          {reports.length ? (
            <table className="close-reports">
              <caption>{t("nordicHearthClose.demo.reportsTitle")}</caption>
              <thead>
                <tr>
                  <th scope="col">{t("nordicHearthClose.demo.reportNumber")}</th>
                  <th scope="col">{t("nordicHearthClose.demo.reportDate")}</th>
                  <th scope="col">{t("nordicHearthClose.demo.reportOrders")}</th>
                  <th scope="col">{t("nordicHearthClose.demo.reportTotal")}</th>
                </tr>
              </thead>
              <tbody>
                {reports.map((report) => (
                  <tr key={report.report_number}>
                    <td>{report.report_number}</td>
                    <td>{report.business_date}</td>
                    <td>{report.transaction_count}</td>
                    <td>{formatOre(report.gross_total, language)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="demo-note">{t("nordicHearthClose.demo.noReports")}</p>
          )}
        </>
      )}
    </section>
  );
}

export default function NordicHearthCloseDemo() {
  const { t, i18n } = useTranslation();
  const language = i18n.resolvedLanguage || i18n.language;

  const [status, setStatus] = useState(null);
  const [statusPending, setStatusPending] = useState(true);
  const [busyAction, setBusyAction] = useState(null);
  const [slow, setSlow] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  const actionRef = useRef(null);
  const statusRef = useRef(null);

  // Loads the shared demo state. A newer call replaces the one in flight.
  const loadStatus = useCallback(() => {
    statusRef.current?.abort();
    const controller = new AbortController();
    statusRef.current = controller;

    apiRequest(API.close.status, { signal: controller.signal, timeoutMs: CLOSE_TIMEOUT_MS })
      .then((data) => {
        if (statusRef.current === controller) setStatus(data);
      })
      // The panel keeps the last known state, or says that there is none.
      .catch(() => {})
      .finally(() => {
        if (statusRef.current !== controller) return;
        statusRef.current = null;
        setStatusPending(false);
      });
  }, []);

  // The first status request also wakes a sleeping server.
  useEffect(() => {
    loadStatus();
    return () => {
      statusRef.current?.abort();
      statusRef.current = null;
      actionRef.current?.abort();
      actionRef.current = null;
    };
  }, [loadStatus]);

  const waiting = busyAction !== null || statusPending;
  useEffect(() => {
    if (!waiting) return undefined;
    const timer = setTimeout(() => setSlow(true), WAKING_NOTICE_MS);
    return () => {
      clearTimeout(timer);
      setSlow(false);
    };
  }, [waiting]);

  async function run(action) {
    actionRef.current?.abort();
    const controller = new AbortController();
    actionRef.current = controller;

    setBusyAction(action);
    setResult(null);
    setError(null);

    try {
      const data = await apiRequest(API.close[action], {
        method: action === "export" ? "GET" : "POST",
        signal: controller.signal,
        timeoutMs: CLOSE_TIMEOUT_MS,
      });
      if (controller.signal.aborted) return;

      const outcome = getOutcome(action, data);
      if (outcome === "exported") saveXml(data.file_name, data.xml);
      setResult({ action, outcome, data });
    } catch (e) {
      if (e.kind === "aborted") return;
      const seconds = getRetrySeconds(e);
      setError({
        status: e.status || null,
        message: seconds
          ? t("nordicHearthClose.demo.retryIn", { seconds })
          : getRequestErrorMessage(e, t, "nordicHearthClose.demo.failed", "nordicHearthClose.demo.networkError"),
        data: e.data,
      });
    } finally {
      if (actionRef.current === controller) {
        actionRef.current = null;
        setBusyAction(null);
        if (action !== "export") loadStatus();
      }
    }
  }

  function cancel() {
    actionRef.current?.abort();
    actionRef.current = null;
    setBusyAction(null);
    // The server may have finished the request anyway, so show what it holds now.
    loadStatus();
  }

  const innerStatus = getInnerStatus(result?.data);
  const isClose = result?.action === "closeToday";
  const xsd = result?.action === "export" ? result.data?.xsd_validation : null;

  return (
    <div className="close-demo">
      <p className="demo-note">{t("nordicHearthClose.demo.lead")}</p>

      <div className="auth-demo-actions">
        {ACTIONS.map((action) => (
          <Button
            key={action}
            variant={action === "sendOrder" ? "primary" : "ghost"}
            disabled={busyAction !== null}
            onClick={() => run(action)}
          >
            {busyAction === action ? (
              <span className="button-loading">
                <span className="button-spinner" aria-hidden="true" />
                {t(`nordicHearthClose.demo.actions.${action}`)}
              </span>
            ) : (
              t(`nordicHearthClose.demo.actions.${action}`)
            )}
          </Button>
        ))}
        {busyAction ? (
          <Button variant="ghost" onClick={cancel}>
            {t("nordicHearthClose.demo.cancel")}
          </Button>
        ) : null}
      </div>

      <div className="close-live" role="status">
        {slow && waiting ? <p className="demo-note">{t("nordicHearthClose.demo.waking")}</p> : null}

        {result ? (
          <div className={`result close-outcome ${result.outcome === "unexpected" ? "bad" : "ok"}`}>
            {innerStatus ? (
              <span className="chip close-http">
                {isClose ? "close_status" : "webhook_status"}: {innerStatus}
              </span>
            ) : null}
            {xsd ? (
              <span className="chip close-http">{t(`nordicHearthClose.demo.xsd.${xsd}`)}</span>
            ) : null}
            <p>{t(`nordicHearthClose.demo.outcomes.${result.outcome}`)}</p>
            {isClose && result.data?.next_reset_at ? (
              <p>
                {t("nordicHearthClose.demo.resetSoon", {
                  time: formatOsloTime(result.data.next_reset_at, language),
                })}
              </p>
            ) : null}
          </div>
        ) : null}
      </div>

      {error ? (
        <div className="result bad" role="alert" style={{ marginTop: 0 }}>
          {error.status ? `HTTP ${error.status}: ` : ""}
          {error.message}
        </div>
      ) : null}

      <JsonViewer
        title={t("nordicHearthClose.demo.response")}
        data={result ? previewExport(result.data) : error?.data}
      />

      <StatusPanel status={status} failed={!statusPending} />
    </div>
  );
}
