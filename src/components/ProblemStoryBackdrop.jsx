import illustration from "../assets/problem/problem-story-background.webp";

export default function ProblemStoryBackdrop({ className = "" }) {
  return (
    <div aria-hidden="true" className={`problem-story-backdrop ${className}`}>
      <img className="problem-story-backdrop__art" src={illustration} alt="" />
    </div>
  );
}
