import { useState, useEffect } from "react";
import { UserCircle, RotateCcw } from "lucide-react";
import WorkspaceSwitcher from "./WorkspaceSwitcher";
import { subscribeSaveStatus } from "../../stores/storage";
import useWorkspaceStore from "../../stores/useWorkspaceStore";
import { resetLocalWorkspaceData } from "../../workspace/recoverSession";

export default function TopBar() {
  const [time, setTime] = useState(() => new Date());
  const [saveOk, setSaveOk] = useState(true);
  const activeWorkspaceId = useWorkspaceStore(
    (state) => state.activeWorkspaceId,
  );
  const density = useWorkspaceStore(
    (state) => state.workspaces[activeWorkspaceId]?.density ?? "comfortable",
  );
  const updateWorkspaceMeta = useWorkspaceStore(
    (state) => state.updateWorkspaceMeta,
  );

  useEffect(() => {
    const interval = setInterval(() => {
      setTime(new Date());
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  useEffect(() => subscribeSaveStatus(setSaveOk), []);

  function handleResetLocalData() {
    if (
      window.confirm(
        "Reset all local workspaces, windows, and datasets? This cannot be undone.",
      )
    ) {
      resetLocalWorkspaceData();
    }
  }

  return (
    <header className="h-15 shrink-0 flex items-center justify-between px-5 bg-[#111214] border-b border-white/5">
      <div className="flex items-center gap-6">
        <h1 className="text-3xl font-bold tracking-tighter">flux.</h1>

        <WorkspaceSwitcher />
      </div>

      <div className="flex items-center h-full gap-4 text-zinc-300">
        <span
          className={`text-[11px] ${
            saveOk ? "text-zinc-500" : "text-amber-400"
          }`}
        >
          {saveOk ? "Saved locally" : "Storage quota exceeded"}
        </span>

        <select
          aria-label="Workspace density"
          value={density}
          onChange={(e) =>
            updateWorkspaceMeta(activeWorkspaceId, { density: e.target.value })
          }
          className="rounded-lg bg-white/5 border border-white/10 px-2 py-1 text-xs text-zinc-300 outline-none"
        >
          <option value="comfortable" className="bg-zinc-900 text-white">
            Comfortable
          </option>
          <option value="compact" className="bg-zinc-900 text-white">
            Compact
          </option>
          <option value="focused" className="bg-zinc-900 text-white">
            Focused
          </option>
        </select>

        <button
          type="button"
          onClick={handleResetLocalData}
          title="Reset Local Workspace Data"
          aria-label="Reset Local Workspace Data"
          className="flex items-center gap-1 rounded-lg bg-white/5 hover:bg-red-500/20 hover:text-red-300 border border-white/10 px-2 py-1 text-xs text-zinc-400 transition-colors"
        >
          <RotateCcw size={12} />
          <span>Reset</span>
        </button>

        <span className="text-sm">
          {time.toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          })}
        </span>

        <UserCircle size={25} />
      </div>
    </header>
  );
}
