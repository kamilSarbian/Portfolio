import { useTranslation } from "react-i18next";

import AuthApiDemo from "../components/AuthApiDemo";
import DemoCaseStudyPage from "../components/DemoCaseStudyPage";

const ENDPOINTS = [
  ["POST", "/backend/auth/register"],
  ["POST", "/backend/auth/login"],
  ["GET", "/backend/users/profile"],
  ["GET", "/backend/users"],
];

export default function ProjectAuth({ onGoProjects }) {
  const { t } = useTranslation();

  return (
    <DemoCaseStudyPage
      caseId="auth"
      descriptionKey="auth.desc"
      highlightPrimary
      onGoProjects={onGoProjects}
    >
      <section className="endpoint-panel">
        <h2 className="endpoint-title">{t("auth.endpointsTitle")}</h2>

        <div className="endpoint-grid">
          {ENDPOINTS.map(([method, path]) => (
            <div className="endpoint-pill" key={`${method}-${path}`}>
              <span>{method}</span>
              <code>{path}</code>
            </div>
          ))}
        </div>
      </section>

      <div className="divider" />

      <AuthApiDemo />
    </DemoCaseStudyPage>
  );
}
