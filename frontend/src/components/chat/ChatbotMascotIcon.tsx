import { useEffect, useState } from "react";
import { LottieSvg } from "lottie-react";
import analystOrbAnimation from "../../assets/analyst-orb.lottie.json";

interface ChatbotMascotIconProps {
  size?: number;
  className?: string;
}

export function ChatbotMascotIcon({
  size = 34,
  className,
}: ChatbotMascotIconProps) {
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  return (
    <LottieSvg
      as="span"
      src={analystOrbAnimation}
      loop={!reducedMotion}
      autoplay={!reducedMotion}
      className={className}
      style={{ width: size, height: size, display: "block" }}
      aria-hidden="true"
    />
  );
}
