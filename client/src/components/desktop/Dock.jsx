import {
  LayoutGrid,
  FolderOpen,
  Sparkles,
  History,
  Settings,
  FileText,
  CheckSquare,
  Calculator,
  AppWindow,
} from "lucide-react";

import useWindowStore from "../../stores/useWindowStore";
import useWorkspaceStore from "../../stores/useWorkspaceStore";
import createDemoWorkspace from "../../workspace/createDemoWorkspace";
import createCompositeDemo from "../../workspace/createCompositeDemo";

const dockItems = [
  { id: "workspaces", icon: LayoutGrid, label: "Workspaces" },
  { id: "collections", icon: FolderOpen, label: "Collections" },
  { id: "assistant", icon: Sparkles, label: "AI Assistant" },
  { id: "history", icon: History, label: "History" },
  { id: "settings", icon: Settings, label: "Settings" },
];

const applications = [
  {
    type: "notes",
    title: "Notes",
    icon: FileText,
  },
  {
    type: "tasks",
    title: "Tasks",
    icon: CheckSquare,
  },
  {
    type: "calculator",
    title: "Calculator",
    icon: Calculator,
  },
];

function getAppIcon(type) {
  return applications.find((app) => app.type === type)?.icon ?? AppWindow;
}

export default function Dock({ onAction }) {
  const allWindows = useWindowStore((state) => state.windows);
  const activeWorkspaceId = useWorkspaceStore(
    (state) => state.activeWorkspaceId,
  );
  const activeWindowId = useWindowStore(
    (state) =>
      state.activeWindowByWorkspace[activeWorkspaceId] ?? state.activeWindowId,
  );
  const openWindow = useWindowStore((state) => state.openWindow);
  const focusWindow = useWindowStore((state) => state.focusWindow);
  const restoreWindow = useWindowStore((state) => state.restoreWindow);

  const windows = allWindows.filter(
    (win) => win.workspaceId === activeWorkspaceId,
  );

  function handleLaunchApp(app) {
    const offset = (windows.length % 6) * 28;
    openWindow({
      type: app.type,
      title: app.title,

      x: 100 + offset,
      y: 80 + offset,
    });
  }

  function handleWindowClick(win) {
    if (win.isMinimized) {
      restoreWindow(win.id);
    } else {
      focusWindow(win.id);
    }
  }

  return (
    <div className="absolute bottom-5 left-1/2 -translate-x-1/2 z-50 max-w-[calc(100vw-2rem)]">
      <div className="flex items-center gap-2 p-2 rounded-2xl bg-white/10 backdrop-blur-xl border border-white/10 shadow-2xl overflow-auto">
        {dockItems.map((item) => {
          const Icon = item.icon;

          return (
            <button
              key={item.id}
              title={item.label}
              aria-label={item.label}
              onClick={() => onAction?.(item.id)}
              className={`w-11 h-11 rounded-xl flex items-center justify-center transition-all hover:-translate-y-1 shrink-0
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

        <div className="w-px h-7 bg-white/10 mx-0.5 shrink-0" />
        <button
          onClick={createDemoWorkspace}
          title="Launch connected workspace"
          className="rounded-lg bg-white/10 px-3 py-2
             text-sm hover:bg-white/20 shrink-0"
        >
          Demo Workspace
        </button>

        <button
          onClick={createCompositeDemo}
          title="Launch composite expense dashboard demo"
          className="rounded-lg bg-white/10 px-3 py-2
             text-sm hover:bg-white/20 shrink-0"
        >
          Composite Demo
        </button>

        {applications.map((app) => {
          const Icon = app.icon;
          const isRunning = windows.some((win) => win.type === app.type);

          return (
            <button
              key={app.type}
              title={`Open ${app.title}`}
              aria-label={`Open ${app.title}`}
              onClick={() => handleLaunchApp(app)}
              className="relative w-11 h-11 rounded-xl flex items-center justify-center transition-all hover:-translate-y-1 shrink-0 bg-white/5 text-zinc-300 hover:bg-white/15"
            >
              <Icon size={21} />
              {isRunning && (
                <span className="absolute bottom-1 w-1.5 h-1.5 rounded-full bg-zinc-200" />
              )}
            </button>
          );
        })}

        {windows.length > 0 && (
          <>
            <div className="w-px h-7 bg-white/10 mx-0.5 shrink-0" />

            {windows.map((win) => {
              const Icon = getAppIcon(win.type);
              const isActive = win.id === activeWindowId && !win.isMinimized;

              let stateClasses =
                "bg-white/10 text-zinc-300 border border-white/10 hover:bg-white/15 hover:text-white";
              if (win.isMinimized) {
                stateClasses =
                  "bg-white/5 text-zinc-400 border border-dashed border-white/15 opacity-60 hover:opacity-95 hover:bg-white/10";
              } else if (isActive) {
                stateClasses =
                  "bg-white/20 text-white border border-white/30 shadow-sm";
              }

              return (
                <button
                  key={win.id}
                  title={win.isMinimized ? `Restore ${win.title}` : win.title}
                  aria-label={
                    win.isMinimized
                      ? `Restore ${win.title}`
                      : `Focus ${win.title}`
                  }
                  aria-pressed={isActive}
                  onClick={() => handleWindowClick(win)}
                  className={`relative h-11 px-3 rounded-xl flex items-center gap-2 text-xs font-medium transition-all hover:-translate-y-1 shrink-0 ${stateClasses}`}
                >
                  <Icon size={16} className="shrink-0" />
                  <span className="max-w-24 truncate">{win.title}</span>
                  {isActive && (
                    <span className="w-1.5 h-1.5 rounded-full bg-white shrink-0" />
                  )}
                </button>
              );
            })}
          </>
        )}
      </div>
    </div>
  );
}
