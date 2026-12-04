import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";

import Card from "../components/Card";
import CaseNotes from "../components/CaseNotes";
import CaseStudyStory from "../components/CaseStudyStory";
import { HAND_TRACKING_REPOSITORY_URL } from "../content/links";
import { asArray } from "../utils/asArray";

export default function ProjectHandTracking() {
  const { t } = useTranslation();
  const copy = t("handTracking", { returnObjects: true });
  const card = t("projects.caseStudies.handTracking", { returnObjects: true });

  return (
    <div className="page nova-page">
      <div className="nova-page-inner">
        <Card>
          <Link className="project-back-link" to="/projects">
            ← {t("projects.title")}
          </Link>

          <header className="nova-hero">
            <div className="nova-hero-copy">
              <p className="nova-kicker">{card.kicker}</p>
              <h1 className="h1 nova-title">{card.title}</h1>
              <p className="p nova-subtitle">{copy.overview}</p>
              <div className="nova-status-row">
                <span className="nova-status">{copy.status}</span>
              </div>
              <div className="nova-project-links">
                <a className="btn primary" href={HAND_TRACKING_REPOSITORY_URL} target="_blank" rel="noreferrer">
                  {t("projects.github")} ↗
                </a>
              </div>
            </div>

            <img
              className="nova-hero-image"
              src="/projects/hand-tracking/menu.webp"
              alt={copy.screenshotAlt}
              width="1600"
              height="799"
              fetchPriority="high"
            />
          </header>

          <div className="divider" />

          <CaseStudyStory caseId="handTracking" />

          <CaseNotes sections={Object.entries(copy.sections)} />

          <div className="divider" />
          <footer className="project-detail-footer living-footer">
            <div>
              <h2>{t("projects.caseLabels.stack")}</h2>
              <p>{asArray(card.stack).join(" · ")}</p>
            </div>
            <nav className="project-detail-links" aria-label={t("projects.linksLabel")}>
              <Link to="/projects">{t("projects.backToCaseStudies")}</Link>
              <span aria-hidden="true">|</span>
              <a href={HAND_TRACKING_REPOSITORY_URL} target="_blank" rel="noreferrer">
                {t("projects.github")}
              </a>
            </nav>
          </footer>
        </Card>
      </div>
    </div>
  );
}
