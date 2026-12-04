import { useTranslation } from "react-i18next";

import DemoCaseStudyPage from "../components/DemoCaseStudyPage";
import ImageClassifier from "../components/ImageClassifier";

export default function ProjectImageClassifier() {
  const { t } = useTranslation();

  return (
    <DemoCaseStudyPage
      caseId="classifier"
      descriptionKey="imageClassifier.desc"
    >
      <strong>{t("imageClassifier.warning")}</strong>
      <p className="p">{t("imageClassifier.warningDesc")}</p>

      <div className="divider" />

      <ImageClassifier />
    </DemoCaseStudyPage>
  );
}
