import useWindowStore from "../../../stores/useWindowStore";
import WindowFrame from "./WindowFrame";

export default function WindowManager() {
  const windows = useWindowStore((state) => state.windows);

  return (
    <>
      {windows.map((window) => (
        <WindowFrame key={window.id} window={window}>
          <div className="p-4">
            <h2 className="text-lg font-semibold">{window.title}</h2>

            <p className="text-sm opacity-60">Window type: {window.type}</p>
          </div>
        </WindowFrame>
      ))}
    </>
  );
}
