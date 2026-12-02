import { Component } from "react";
import { useTranslation } from "react-i18next";

import { shouldReloadForChunkError } from "../routeErrors";
import Button from "./Button";

function getSessionStorage() {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

function RouteErrorFallback() {
  const { t } = useTranslation();

  return (
    <section className="not-found-page" aria-labelledby="route-error-title">
      <div className="card not-found-card" role="alert">
        <h1 id="route-error-title">{t("routeError.title")}</h1>
        <p>{t("routeError.body")}</p>
        <div className="not-found-actions">
          <Button type="button" variant="primary" onClick={() => window.location.reload()}>
            {t("routeError.reload")}
          </Button>
        </div>
      </div>
    </section>
  );
}

/**
 * Catches errors thrown while loading or rendering a route. A missing lazy
 * chunk after a new deployment triggers one automatic reload; anything else
 * shows a fallback with a manual reload instead of a blank page.
 */
export default class RouteErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error) {
    if (shouldReloadForChunkError(error, getSessionStorage())) {
      window.location.reload();
    }
  }

  render() {
    if (this.state.error) return <RouteErrorFallback />;
    return this.props.children;
  }
}
