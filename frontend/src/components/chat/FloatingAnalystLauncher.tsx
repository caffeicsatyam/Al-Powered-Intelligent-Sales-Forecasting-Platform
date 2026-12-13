import { ChatbotMascotIcon } from "./ChatbotMascotIcon";

interface FloatingAnalystLauncherProps {
  open: boolean;
  activeLeadName: string | null;
  onToggle: () => void;
}

export function FloatingAnalystLauncher({
  open,
  activeLeadName,
  onToggle,
}: FloatingAnalystLauncherProps) {
  if (open) {
    return null;
  }

  return (
    <button
      type="button"
      className="analyst-launcher"
      onClick={onToggle}
      aria-label="Open Genie chatbot"
      aria-expanded={open}
      title={
        activeLeadName
          ? `Ask Genie about ${activeLeadName} (Ctrl+J)`
          : "Ask Genie (Ctrl+J)"
      }
    >
      <span className="analyst-launcher-orb" aria-hidden="true">
        <ChatbotMascotIcon size={34} className="analyst-launcher-lottie" />
      </span>
      <span className="analyst-launcher-copy">
        <span className="analyst-launcher-title">Genie</span>
        <span className="analyst-launcher-sub">
          {activeLeadName ? activeLeadName : "Ask about leads & calls"}
        </span>
      </span>
    </button>
  );
}
