import { Rnd } from "react-rnd";
import WindowTitleBar from "./WindowTitleBar";
import useWindowStore from "../../../stores/useWindowStore";

export default function WindowFrame({
  window,
  isWorkspaceActive = true,
  children,
}) {
  const focusWindow = useWindowStore((state) => state.focusWindow);

  const closeWindow = useWindowStore((state) => state.closeWindow);

  const minimizeWindow = useWindowStore((state) => state.minimizeWindow);

  const toggleMaximize = useWindowStore((state) => state.toggleMaximize);

  const updateWindow = useWindowStore((state) => state.updateWindow);

  const activeWindowId = useWindowStore((state) => state.activeWindowId);

  const isActive = activeWindowId === window.id;

  return (
    <Rnd
      position={
        window.isMaximized ? { x: 0, y: 0 } : { x: window.x, y: window.y }
      }
      size={
        window.isMaximized
          ? { width: "100%", height: "100%" }
          : { width: window.width, height: window.height }
      }
      style={{
        zIndex: window.zIndex,
        display:
          window.isMinimized || !isWorkspaceActive ? "none" : undefined,
      }}
      minWidth={280}
      minHeight={180}
      bounds="parent"
      dragHandleClassName="window-titlebar"
      cancel=".window-controls"
      disableDragging={window.isMaximized}
      enableResizing={!window.isMaximized}
      onMouseDown={() => focusWindow(window.id)}
      onDragStart={() => focusWindow(window.id)}
      onResizeStart={() => focusWindow(window.id)}
      onDragStop={(event, data) => {
        updateWindow(window.id, {
          x: data.x,
          y: data.y,
        });
      }}
      onResizeStop={(event, direction, ref, delta, newPosition) => {
        updateWindow(window.id, {
          width: ref.offsetWidth,
          height: ref.offsetHeight,
          x: newPosition.x,
          y: newPosition.y,
        });
      }}
      className={`rounded-xl overflow-hidden border bg-[#202228] shadow-2xl ${
        isActive ? "border-white/30" : "border-white/15"
      }`}
    >
      <div className="flex flex-col h-full w-full">
        <WindowTitleBar
          title={window.title}
          onClose={() => closeWindow(window.id)}
          onMinimize={() => minimizeWindow(window.id)}
          onMaximize={() => toggleMaximize(window.id)}
          maximized={window.isMaximized}
        />

        <div className="flux-window-body flex-1 min-h-0 overflow-auto">{children}</div>
      </div>
    </Rnd>
  );
}
