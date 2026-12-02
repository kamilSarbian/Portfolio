import { useTranslation } from "react-i18next";

import { API_DOCS_URL, PORTFOLIO_REPOSITORY_URL } from "../content/links";
import { asArray } from "../utils/asArray";
import Card from "./Card";

const SUMMARY_FIELDS = ["problem", "solution", "businessValue", "productionThinking"];
const PRIMARY_FIELDS = new Set(["problem", "solution"]);

function CaseStudySummary({ caseId, highlightPrimary }) {
  const { t } = useTranslation();

  return (
    <div className="case-study-grid case-study-grid--detail">
      {SUMMARY_FIELDS.map((field) => (
        <section
          key={field}
          className={highlightPrimary && PRIMARY_FIELDS.has(field) ? "case-study-primary" : undefined}
        >
          <h3>{t(`projects.caseLabels.${field}`)}</h3>
          <p>{t(`projects.caseStudies.${caseId}.${field}`)}</p>
        </section>
      ))}
    </div>
  );
}

/**
 * Shared layout of the live API demo pages (auth, image classifier, image
 * editor): case-study summary, the demo passed as children, then the stack
 * and links to the repository and API docs.
 */
export default function DemoCaseStudyPage({
  caseId,
  descriptionKey,
  highlightPrimary = false,
  onGoProjects,
  children,
}) {
  const { t } = useTranslation();
  const stack = asArray(t(`projects.caseStudies.${caseId}.stack`, { returnObjects: true }));

  return (
    <div className="page" style={{ display: "grid", placeItems: "center" }}>
      <div style={{ width: "min(980px, 100%)" }}>
        <Card>
          <button type="button" className="project-back-link" onClick={onGoProjects}>
            ← {t("projects.title")}
          </button>

          <h1 className="h1" style={{ fontSize: 30 }}>
            {t(`projects.caseStudies.${caseId}.title`)}
          </h1>

          <p className="p">{t(descriptionKey)}</p>

          <CaseStudySummary caseId={caseId} highlightPrimary={highlightPrimary} />

          <div className="divider" />

          {children}

          <div className="divider" />

          <footer className="project-detail-footer">
            <div>
              <h2>{t("projects.caseLabels.stack")}</h2>
              <p>{stack.join(" · ")}</p>
            </div>

            <nav className="project-detail-links" aria-label={t("projects.linksLabel")}>
              <button type="button" className="inline-link" onClick={onGoProjects}>
                {t("projects.backToCaseStudies")}
              </button>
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
        </Card>
      </div>
    </div>
  );
}
