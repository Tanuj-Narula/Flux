import useWindowStore from "../../../stores/useWindowStore";
import useWorkspaceStore from "../../../stores/useWorkspaceStore";
import ComponentRenderer from "../../renderer/ComponentRenderer";
import WindowFrame from "./WindowFrame";

export default function WindowManager() {
  const windows = useWindowStore((state) => state.windows);
  const activeWorkspaceId = useWorkspaceStore(
    (state) => state.activeWorkspaceId,
  );

  return (
    <>
      {windows.map((window) => (
        <WindowFrame
          key={window.id}
          window={window}
          isWorkspaceActive={window.workspaceId === activeWorkspaceId}
        >
          <ComponentRenderer type={window.type} componentProps={window.props}>
            {window.children}
          </ComponentRenderer>
        </WindowFrame>
      ))}
    </>
  );
}
