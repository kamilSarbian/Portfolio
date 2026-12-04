import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";

import Card from "../components/Card";
import CaseNotes from "../components/CaseNotes";
import CaseStudyStory from "../components/CaseStudyStory";

export default function ProjectHospitalityWordpress() {
  const { t } = useTranslation();
  const copy = t("hospitalityWordpress", { returnObjects: true });
  const card = t("projects.caseStudies.hospitalityWordpress", { returnObjects: true });
  // The technology list reads better as the stack line in the footer.
  const { technologies, ...sections } = copy.sections;

  return (
    <div className="page living-page">
      <div className="living-page-inner">
        <Card>
          <Link className="project-back-link" to="/projects">
            ← {t("projects.title")}
          </Link>

          <header>
            <p className="living-kicker">{card.kicker}</p>
            <h1 className="h1 living-title">{card.title}</h1>
            <p className="p living-subtitle">{copy.overview}</p>
            <div className="living-status-row">
              <span className="living-status">{copy.status}</span>
              <span className="private-repository-badge">{t("projects.privateRepository")}</span>
            </div>
          </header>

          <div className="divider" />

          <CaseStudyStory caseId="hospitalityWordpress" />

          <CaseNotes sections={Object.entries(sections)} />

          <div className="divider" />
          <footer className="project-detail-footer living-footer">
            <div>
              <h2>{technologies.title}</h2>
              <p>{technologies.body}</p>
            </div>
            <nav className="project-detail-links" aria-label={t("projects.linksLabel")}>
              <Link className="inline-link" to="/projects">
                {t("projects.backToCaseStudies")}
              </Link>
              <span aria-hidden="true">|</span>
              <span className="private-repository-badge">{t("projects.privateRepository")}</span>
            </nav>
          </footer>
        </Card>
      </div>
    </div>
  );
}
