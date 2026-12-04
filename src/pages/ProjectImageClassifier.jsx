import { useTranslation } from "react-i18next";

import DemoCaseStudyPage from "../components/DemoCaseStudyPage";
import ImageClassifier from "../components/ImageClassifier";

export default function ProjectImageClassifier() {
  const { t } = useTranslation();

  return (
    <DemoCaseStudyPage caseId="classifier" descriptionKey="imageClassifier.desc">
      <ImageClassifier />

      <p className="demo-note">
        <strong>{t("imageClassifier.warning")}:</strong> {t("imageClassifier.warningDesc")}
      </p>
    </DemoCaseStudyPage>
  );
}
