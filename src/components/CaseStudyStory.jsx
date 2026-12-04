import { useTranslation } from "react-i18next";

const PARTS = ["why", "hard", "result"];

// The short story every case study tells: why I built it, what was hard, the result.
export default function CaseStudyStory({ caseId }) {
  const { t } = useTranslation();

  return (
    <section className="case-story" aria-label={t(`projects.caseStudies.${caseId}.title`)}>
      {PARTS.map((part) => (
        <div key={part} className="case-story-part">
          <h2>{t(`projects.storyLabels.${part}`)}</h2>
          <p>{t(`projects.caseStudies.${caseId}.${part}`)}</p>
        </div>
      ))}
    </section>
  );
}
