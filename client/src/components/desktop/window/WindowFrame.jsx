import { useState } from "react";
import { Rnd } from "react-rnd";
import WindowTitleBar from "./WindowTitleBar";

export default function WindowFrame({
  title,
  children,
  initialPosition = { x: 100, y: 80 },
  initialSize = { width: 400, height: 300 },
  onClose,
  onMinimize,
}) {
  const [position, setPosition] = useState(initialPosition);
  const [size, setSize] = useState(initialSize);
  const [maximized, setMaximized] = useState(false);

  return (
    <Rnd
      position={maximized ? { x: 0, y: 0 } : position}
      size={maximized ? { width: "100%", height: "100%" } : size}
      minWidth={280}
      minHeight={180}
      bounds="parent"
      dragHandleClassName="window-titlebar"
      cancel=".window-controls"
      disableDragging={maximized}
      enableResizing={!maximized}
      onDragStop={(event, data) => {
        setPosition({
          x: data.x,
          y: data.y,
        });
      }}
      onResizeStop={(event, direction, ref, delta, newPosition) => {
        setSize({
          width: ref.offsetWidth,
          height: ref.offsetHeight,
        });

        setPosition(newPosition);
      }}
      className="rounded-xl overflow-hidden border border-white/15 bg-[#202228] shadow-2xl"
    >
      <div className="flex flex-col h-full w-full">
        <WindowTitleBar
          title={title}
          onClose={onClose}
          onMinimize={onMinimize}
          onMaximize={() => setMaximized((previous) => !previous)}
          maximized={maximized}
        />

        <div className="flex-1 min-h-0 overflow-auto p-4">{children}</div>
      </div>
    </Rnd>
  );
}
