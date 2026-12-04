import DemoCaseStudyPage from "../components/DemoCaseStudyPage";
import ImageEditor from "../components/ImageEditor";

export default function ProjectImageEditor() {
  return (
    <DemoCaseStudyPage
      caseId="imageProcessing"
      descriptionKey="imageEditor.desc"
    >
      <ImageEditor />
    </DemoCaseStudyPage>
  );
}
