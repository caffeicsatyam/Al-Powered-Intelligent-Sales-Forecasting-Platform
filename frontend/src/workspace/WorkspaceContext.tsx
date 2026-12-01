import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";

interface WorkspaceContextValue {
  selectedLeadId: number | null;
  setSelectedLeadId: Dispatch<SetStateAction<number | null>>;
}

const ACTIVE_LEAD_STORAGE_KEY = "salesgenie.activeLeadId";

function readStoredLeadId(): number | null {
  const storedId = window.localStorage.getItem(ACTIVE_LEAD_STORAGE_KEY);
  if (!storedId) return null;
  const leadId = Number(storedId);
  return Number.isSafeInteger(leadId) && leadId > 0 ? leadId : null;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [selectedLeadId, setSelectedLeadId] =
    useState<number | null>(readStoredLeadId);
  const value = useMemo(
    () => ({ selectedLeadId, setSelectedLeadId }),
    [selectedLeadId],
  );

  useEffect(() => {
    if (selectedLeadId === null) {
      window.localStorage.removeItem(ACTIVE_LEAD_STORAGE_KEY);
    } else {
      window.localStorage.setItem(
        ACTIVE_LEAD_STORAGE_KEY,
        String(selectedLeadId),
      );
    }
  }, [selectedLeadId]);

  return (
    <WorkspaceContext.Provider value={value}>
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const context = useContext(WorkspaceContext);
  if (!context) {
    throw new Error("useWorkspace must be used within WorkspaceProvider");
  }
  return context;
}
