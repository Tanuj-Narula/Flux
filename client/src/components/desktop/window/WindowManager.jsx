import useWindowStore from "../../../stores/useWindowStore";
import WindowFrame from "./WindowFrame";

export default function WindowManager() {
  const windows = useWindowStore((state) => state.windows);

  return (
    <>
      {windows.map((window) => (
        <WindowFrame key={window.id} window={window}>
          <h2 className="text-lg font-semibold">{window.title}</h2>

          <p className="text-sm text-white/50">Window type: {window.type}</p>
        </WindowFrame>
      ))}
    </>
  );
}
