import { useTranslation } from "react-i18next";

import DemoCaseStudyPage from "../components/DemoCaseStudyPage";
import ImageClassifier from "../components/ImageClassifier";

function ExampleResult() {
  const { t } = useTranslation();

  return (
    <figure className="demo-example">
      <figcaption>
        <strong>{t("imageClassifier.example.title")}</strong> {t("imageClassifier.example.caption")}
      </figcaption>
      <div className="demo-example-images">
        <img
          src="/projects/image-classifier/forest-predictions.webp"
          alt={t("imageClassifier.example.predictionsAlt")}
          width="932"
          height="516"
          loading="lazy"
        />
        <img
          src="/projects/image-classifier/forest-response.webp"
          alt={t("imageClassifier.example.responseAlt")}
          width="976"
          height="797"
          loading="lazy"
        />
      </div>
    </figure>
  );
}

export default function ProjectImageClassifier() {
  const { t } = useTranslation();

  return (
    <DemoCaseStudyPage caseId="classifier" descriptionKey="imageClassifier.desc" after={<ExampleResult />}>
      <ImageClassifier />

      <p className="demo-note">
        <strong>{t("imageClassifier.warning")}:</strong> {t("imageClassifier.warningDesc")}
      </p>
    </DemoCaseStudyPage>
  );
}
