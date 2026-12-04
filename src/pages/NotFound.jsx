import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";

export default function NotFound() {
  const { t } = useTranslation();

  return (
    <section className="not-found-page" aria-labelledby="not-found-title">
      <div className="card not-found-card">
        <p className="not-found-eyebrow">{t("notFound.eyebrow")}</p>
        <h1 id="not-found-title">{t("notFound.title")}</h1>
        <p>{t("notFound.body")}</p>
        <div className="not-found-actions">
          <Link className="btn primary" to="/">
            {t("notFound.home")}
          </Link>
          <Link className="btn ghost" to="/projects">
            {t("notFound.projects")}
          </Link>
        </div>
      </div>
    </section>
  );
}
