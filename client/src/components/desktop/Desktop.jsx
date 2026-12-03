import { useState } from "react";
import TopBar from "./TopBar";
import Dock from "./Dock";
import WelcomeScreen from "./WelcomeScreen";
import useWindowStore from "../../stores/useWindowStore";
import WindowManager from "./window/WindowManager";

export default function Desktop() {
  const [windowOpen, setWindowOpen] = useState(false);
  const hasWindows = useWindowStore((state) => state.windows.length > 0);

  function handlePrompt() {
    setWindowOpen(true);
  }

  function handleDockAction(action) {
    if (action === "assistant") {
      setWindowOpen(true);
    }
  }

  return (
    <div className="h-dvh w-full flex flex-col overflow-hidden">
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
          <WindowManager />
        </div>

        <Dock onAction={handleDockAction} />
      </main>
    </div>
  );
}
