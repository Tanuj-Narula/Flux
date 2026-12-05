import { useState } from "react";
import { ChevronDown, Plus, Check, Pencil } from "lucide-react";
import useWorkspaceStore from "../../stores/useWorkspaceStore";

export default function WorkspaceSwitcher() {
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [draftName, setDraftName] = useState("");

  const workspaces = useWorkspaceStore((state) => state.workspaces);
  const workspaceOrder = useWorkspaceStore((state) => state.workspaceOrder);
  const activeWorkspaceId = useWorkspaceStore(
    (state) => state.activeWorkspaceId,
  );
  const createWorkspace = useWorkspaceStore((state) => state.createWorkspace);
  const switchWorkspace = useWorkspaceStore((state) => state.switchWorkspace);
  const renameWorkspace = useWorkspaceStore((state) => state.renameWorkspace);

  const activeWorkspace = workspaces[activeWorkspaceId];

  function handleCreate() {
    const count = workspaceOrder.length + 1;
    createWorkspace(`Workspace ${count}`);
    setOpen(false);
  }

  function startRename(ws, event) {
    event.stopPropagation();
    setEditingId(ws.id);
    setDraftName(ws.name);
  }

  function commitRename(id) {
    if (draftName.trim()) {
      renameWorkspace(id, draftName.trim());
    }
    setEditingId(null);
  }

  return (
    <div className="relative flex items-center gap-2">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Switch workspace"
        className="flex items-center gap-2 text-base text-zinc-300 hover:text-white transition-colors"
      >
        <span className="max-w-44 truncate">
          {activeWorkspace?.name || "Workspace"}
        </span>
        <ChevronDown size={14} />
      </button>

      <button
        type="button"
        onClick={handleCreate}
        title="New Workspace"
        aria-label="New Workspace"
        className="flex items-center gap-1 rounded-lg bg-white/10 hover:bg-white/20 px-2.5 py-1 text-xs font-medium text-zinc-200 transition-colors"
      >
        <Plus size={13} />
        <span>New Workspace</span>
      </button>

      {open && (
        <div className="absolute top-10 left-0 z-50 w-64 rounded-xl bg-zinc-900 border border-white/15 shadow-2xl p-2 space-y-1">
          {workspaceOrder.map((id) => {
            const ws = workspaces[id];
            if (!ws) return null;
            const isActive = id === activeWorkspaceId;

            return (
              <div
                key={id}
                onClick={() => {
                  if (editingId !== id) {
                    switchWorkspace(id);
                    setOpen(false);
                  }
                }}
                className={`flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs cursor-pointer transition-colors ${
                  isActive
                    ? "bg-white/15 text-white"
                    : "text-zinc-300 hover:bg-white/10"
                }`}
              >
                {editingId === id ? (
                  <input
                    value={draftName}
                    autoFocus
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => setDraftName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") commitRename(id);
                      if (e.key === "Escape") setEditingId(null);
                    }}
                    onBlur={() => commitRename(id)}
                    className="flex-1 min-w-0 rounded bg-black/40 px-1.5 py-0.5 text-xs text-white outline-none border border-white/20"
                  />
                ) : (
                  <span className="flex-1 truncate">{ws.name}</span>
                )}

                <div className="flex items-center gap-1 shrink-0">
                  {isActive && <Check size={13} className="text-blue-400" />}
                  <button
                    type="button"
                    onClick={(e) => startRename(ws, e)}
                    title={`Rename ${ws.name}`}
                    aria-label={`Rename ${ws.name}`}
                    className="p-1 rounded hover:bg-white/10 text-zinc-400 hover:text-white"
                  >
                    <Pencil size={12} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
