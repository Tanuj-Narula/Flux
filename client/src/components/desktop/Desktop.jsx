import { useRef, useState } from "react";
import TopBar from "./TopBar";
import Dock from "./Dock";
import WelcomeScreen from "./WelcomeScreen";
import IntentAssistantPanel from "./IntentAssistantPanel";
import useWindowStore from "../../stores/useWindowStore";
import useWorkspaceStore from "../../stores/useWorkspaceStore";
import WindowManager from "./window/WindowManager";

export default function Desktop() {
  const [windowOpen, setWindowOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(true);
  const panelRef = useRef(null);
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

  return (
    <div
      data-density={density}
      className="h-dvh w-full flex flex-col overflow-hidden"
    >
      <TopBar />

      <main
        className="relative flex-1 min-h-0 overflow-hidden"
        style={{
          background:
            "radial-gradient(ellipse at center, #2c2e36 0%, #151619 75%)",
        }}
      >
        <div className="absolute inset-0 bottom-24">
          {!windowOpen && !hasWindows && (
            <WelcomeScreen onSubmit={handlePrompt} />
          )}
          <IntentAssistantPanel
            ref={panelRef}
            isOpen={assistantOpen}
            onToggleOpen={setAssistantOpen}
          />
          <WindowManager />
        </div>

        <Dock onAction={handleDockAction} />
      </main>
    </div>
  );
}
