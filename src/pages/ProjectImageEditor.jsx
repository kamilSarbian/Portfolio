import DemoCaseStudyPage from "../components/DemoCaseStudyPage";
import ImageEditor from "../components/ImageEditor";

export default function ProjectImageEditor({ onGoProjects }) {
  return (
    <DemoCaseStudyPage
      caseId="imageProcessing"
      descriptionKey="imageEditor.desc"
      onGoProjects={onGoProjects}
    >
      <ImageEditor />
    </DemoCaseStudyPage>
  );
}
