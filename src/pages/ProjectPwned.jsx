import DemoCaseStudyPage from "../components/DemoCaseStudyPage";
import PasswordChecker from "../components/PasswordChecker";

export default function ProjectPwned() {
  return (
    <DemoCaseStudyPage caseId="passwordChecker" descriptionKey="pwnedProject.desc">
      <PasswordChecker />
    </DemoCaseStudyPage>
  );
}
