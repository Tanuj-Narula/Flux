import {
  LayoutGrid,
  FolderOpen,
  Sparkles,
  History,
  Settings,
} from "lucide-react";

const dockItems = [
  { id: "workspaces", icon: LayoutGrid, label: "Workspaces" },
  { id: "collections", icon: FolderOpen, label: "Collections" },
  { id: "assistant", icon: Sparkles, label: "AI Assistant" },
  { id: "history", icon: History, label: "History" },
  { id: "settings", icon: Settings, label: "Settings" },
];

export default function Dock({ onAction }) {
  return (
    <div className="absolute bottom-5 left-1/2 -translate-x-1/2 z-50">
      <div className="flex items-center gap-2 p-2 rounded-2xl bg-white/10 backdrop-blur-xl border border-white/10 shadow-2xl">
        {dockItems.map((item) => {
          const Icon = item.icon;

          return (
            <button
              key={item.id}
              title={item.label}
              aria-label={item.label}
              onClick={() => onAction?.(item.id)}
              className={`w-11 h-11 rounded-xl flex items-center justify-center transition-all hover:-translate-y-1
                ${
                  item.id === "assistant"
                    ? "bg-zinc-100 text-zinc-900"
                    : "bg-white/5 text-zinc-300 hover:bg-white/15"
                }`}
            >
              <Icon size={21} />
            </button>
          );
        })}
      </div>
    </div>
  );
}
