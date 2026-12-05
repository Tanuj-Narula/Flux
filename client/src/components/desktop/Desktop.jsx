import { useEffect, useRef, useState } from "react";
import TopBar from "./TopBar";
import Dock from "./Dock";
import WelcomeScreen from "./WelcomeScreen";
import IntentAssistantPanel from "./IntentAssistantPanel";
import useDataStore from "../../stores/useDataStore";
import useWindowStore from "../../stores/useWindowStore";
import useWorkspaceStore from "../../stores/useWorkspaceStore";
import { reconcileRestoredSession } from "../../workspace/recoverSession";
import WindowManager from "./window/WindowManager";

function areAllStoresHydrated() {
  return (
    useWorkspaceStore.persist.hasHydrated() &&
    useWindowStore.persist.hasHydrated() &&
    useDataStore.persist.hasHydrated()
  );
}

export default function Desktop() {
  const [hydrated, setHydrated] = useState(areAllStoresHydrated);
  const [windowOpen, setWindowOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(true);
  const panelRef = useRef(null);

  useEffect(() => {
    const check = () => {
      if (areAllStoresHydrated()) {
        reconcileRestoredSession();
        setHydrated(true);
      }
    };

    check();
    const unsubs = [
      useWorkspaceStore.persist.onFinishHydration(check),
      useWindowStore.persist.onFinishHydration(check),
      useDataStore.persist.onFinishHydration(check),
    ];
    return () => unsubs.forEach((unsub) => unsub());
  }, []);

  const activeWorkspaceId = useWorkspaceStore(
    (state) => state.activeWorkspaceId,
  );
  const density = useWorkspaceStore(
    (state) => state.workspaces[activeWorkspaceId]?.density ?? "comfortable",
  );
  const hasWindows = useWindowStore((state) =>
    state.windows.some((w) => w.workspaceId === activeWorkspaceId),
  );

  function handlePrompt(promptText) {
    setWindowOpen(true);
    setAssistantOpen(true);
    panelRef.current?.submitPrompt(promptText);
  }

  function handleDockAction(action) {
    if (action === "assistant") {
      setWindowOpen(true);
      setAssistantOpen((prev) => !prev);
    }
  }

  if (!hydrated) {
    return (
      <div className="h-dvh w-full flex items-center justify-center bg-[#151619] text-sm text-zinc-400">
        Restoring workspace...
      </div>
    );
  }

  if (!hydrated) {
    return (
      <div className="h-dvh w-full flex items-center justify-center bg-[#151619] text-sm text-zinc-400">
        Restoring workspace...
      </div>
    );
  }

  return (
    <div
      data-density={density}
      className="h-dvh w-full flex flex-col overflow-hidden"
    >
      <TopBar />

      <main
        className="relative flex flex-1 min-h-0 overflow-hidden"
        style={{
          background:
            "radial-gradient(ellipse at center, #2c2e36 0%, #151619 75%)",
        }}
      >
        <IntentAssistantPanel
          ref={panelRef}
          isOpen={assistantOpen}
          onToggleOpen={setAssistantOpen}
        />

        <div className="relative flex-1 min-w-0 h-full overflow-hidden">
          <div className="absolute inset-0 bottom-24">
            {!windowOpen && !hasWindows && (
              <WelcomeScreen onSubmit={handlePrompt} />
            )}
            <WindowManager />
          </div>

          <Dock onAction={handleDockAction} />
        </div>
      </main>
    </div>
  );
}
