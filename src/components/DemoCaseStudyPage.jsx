import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";

import { API_DOCS_URL, PORTFOLIO_REPOSITORY_URL } from "../content/links";
import { asArray } from "../utils/asArray";
import CaseStudyStory from "./CaseStudyStory";

/**
 * Shared layout of the live demo pages (auth, image classifier, image editor,
 * password checker): a short header, the demo itself first, then why it was
 * built, what was hard and the result, then the stack and links.
 */
export default function DemoCaseStudyPage({ caseId, descriptionKey, after = null, children }) {
  const { t } = useTranslation();
  const stack = asArray(t(`projects.caseStudies.${caseId}.stack`, { returnObjects: true }));

  return (
    <article className="demo-page">
      <header className="demo-page-head">
        <Link className="project-back-link" to="/projects">
          ← {t("projects.title")}
        </Link>
        <p className="project-card-kicker">{t(`projects.caseStudies.${caseId}.kicker`)}</p>
        <h1 className="h1">{t(`projects.caseStudies.${caseId}.title`)}</h1>
        <p className="p">{t(descriptionKey)}</p>
      </header>

      <section className="demo-panel" aria-label={t("projects.tryIt")}>
        <h2 className="demo-panel-title">{t("projects.tryIt")}</h2>
        {children}
      </section>

      {after}

      <CaseStudyStory caseId={caseId} />

      <footer className="project-detail-footer demo-page-footer">
        <div>
          <h2>{t("projects.caseLabels.stack")}</h2>
          <p>{stack.join(" · ")}</p>
        </div>

        <nav className="project-detail-links" aria-label={t("projects.linksLabel")}>
          <Link className="inline-link" to="/projects">
            {t("projects.backToCaseStudies")}
          </Link>
          <span aria-hidden="true">|</span>
          <a href={PORTFOLIO_REPOSITORY_URL} target="_blank" rel="noreferrer">
            {t("projects.github")}
          </a>
          <span aria-hidden="true">|</span>
          <a href={API_DOCS_URL} target="_blank" rel="noreferrer">
            {t("projects.apiDocs")}
          </a>
        </nav>
      </footer>
    </article>
  );
}
