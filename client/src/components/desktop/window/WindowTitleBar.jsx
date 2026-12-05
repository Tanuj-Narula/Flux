import { X, Minus, Maximize2, Minimize2 } from "lucide-react";

export default function WindowTitleBar({
  title,
  onClose,
  onMinimize,
  onMaximize,
  maximized,
}) {
  return (
    <div className="window-titlebar flux-window-titlebar shrink-0 flex items-center justify-between px-3 bg-[#292b32] border-b border-white/5 cursor-grab select-none">
      <span className="text-xs font-medium text-zinc-300">{title}</span>

      <div className="window-controls flex items-center gap-2">
        <button
          onClick={onMinimize}
          title="Minimize"
          aria-label="Minimize window"
          className="p-1 rounded hover:bg-white/10 text-zinc-400"
        >
          <Minus size={15} />
        </button>

        <button
          onClick={onMaximize}
          title={maximized ? "Restore" : "Maximize"}
          aria-label={maximized ? "Restore window" : "Maximize window"}
          className="p-1 rounded hover:bg-white/10 text-zinc-400"
        >
          {maximized ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
        </button>

        <button
          onClick={onClose}
          title="Close"
          aria-label="Close window"
          className="p-1 rounded hover:bg-red-500/20 hover:text-red-400 text-zinc-400"
        >
          <X size={15} />
        </button>
      </div>
    </div>
  );
}
