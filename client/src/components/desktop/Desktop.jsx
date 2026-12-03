import { useState } from "react";
import TopBar from "./TopBar";
import Dock from "./Dock";
import WelcomeScreen from "./WelcomeScreen";
import WindowFrame from "./window/WindowFrame";
import useWindowStore from "../../stores/useWindowStore";
import WindowManager from "./window/WindowManager";

export default function Desktop() {
  const [windowOpen, setWindowOpen] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const [notes, setNotes] = useState("");

  function handlePrompt(prompt) {
    setNotes(prompt);
    setWindowOpen(true);
    setMinimized(false);
  }

  function handleDockAction(action) {
    if (action === "assistant") {
      setWindowOpen(true);
      setMinimized(false);
    }
  }
  const openWindow = useWindowStore((state) => state.openWindow);

  const windows = useWindowStore((state) => state.windows);

  const activeWindowId = useWindowStore((state) => state.activeWindowId);

  const restoreWindow = useWindowStore((state) => state.restoreWindow);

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
          {!windowOpen && <WelcomeScreen onSubmit={handlePrompt} />}

          {windowOpen && (
            <div
              className="absolute inset-0"
              style={{
                visibility: minimized ? "hidden" : "visible",
              }}
            >
              {/* <WindowFrame
                title="Notes"
                onClose={() => setWindowOpen(false)}
                onMinimize={() => setMinimized(true)}
              >
                <textarea
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  placeholder="Write something..."
                  className="w-full h-full bg-transparent resize-none outline-none text-sm text-zinc-300"
                />
              </WindowFrame> */}
              <div
                className="absolute top-16 left-4 z-9999
                bg-neutral-900 text-white p-4
                rounded-xl shadow-xl space-y-3"
              >
                <h3 className="font-semibold">Window Manager Debug</h3>

                <div className="flex gap-2">
                  <button
                    className="bg-blue-600 px-3 py-2 rounded"
                    onClick={() =>
                      openWindow({
                        type: "notes",
                        title: "Notes",
                        x: 100,
                        y: 100,
                      })
                    }
                  >
                    Open Notes
                  </button>

                  <button
                    className="bg-green-600 px-3 py-2 rounded"
                    onClick={() =>
                      openWindow({
                        type: "tasks",
                        title: "Tasks",
                        x: 250,
                        y: 180,
                      })
                    }
                  >
                    Open Tasks
                  </button>
                </div>

                <p>Total Windows: {windows.length}</p>

                <p className="text-xs">Active: {activeWindowId || "None"}</p>

                {windows.map((window) => (
                  <div key={window.id} className="flex items-center gap-3">
                    <span>
                      {window.title} | Z: {window.zIndex}
                    </span>

                    <button
                      className="bg-neutral-700 px-2 py-1 rounded"
                      onClick={() => restoreWindow(window.id)}
                    >
                      Focus / Restore
                    </button>
                  </div>
                ))}
              </div>
              <WindowManager />
            </div>
          )}
        </div>

        <Dock onAction={handleDockAction} />
      </main>
    </div>
  );
}
