import { useNavigate } from "react-router-dom";
import MembersHowItWorksSection from "./MembersHowItWorksSection";

export default function MembersHowItWorks() {
  const navigate = useNavigate();

  return <MembersHowItWorksSection onCtaClick={() => navigate("/member/join")} />;
}
