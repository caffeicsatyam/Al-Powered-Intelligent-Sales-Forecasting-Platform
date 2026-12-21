import type { WorkspaceView } from "../types/sales";
import { EnergyFibresSalesGenie } from "./landing/EnergyFibresSalesGenie";

interface LandingPageProps {
  operatorEmail: string | null;
  onEnterWorkspace: (view?: WorkspaceView, operatorEmail?: string | null) => void;
  onOpenLogin: () => void;
}

export function LandingPage({
  operatorEmail,
  onEnterWorkspace,
  onOpenLogin,
}: LandingPageProps) {
  return (
    <EnergyFibresSalesGenie
      operatorEmail={operatorEmail}
      onEnterWorkspace={onEnterWorkspace}
      onOpenLogin={onOpenLogin}
    />
  );
}
