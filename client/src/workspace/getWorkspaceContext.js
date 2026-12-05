import useDataStore from "../stores/useDataStore";
import useWindowStore from "../stores/useWindowStore";
import useWorkspaceStore from "../stores/useWorkspaceStore";

function summarizeWindow(win) {
  return {
    id: win.id,
    title: win.title,
    type: win.type,
    isMinimized: Boolean(win.isMinimized),
    isMaximized: Boolean(win.isMaximized),
    dataId: win.props?.dataId ?? null,
    props: win.props ?? {},
    children: Array.isArray(win.children) ? win.children : undefined,
  };
}

function summarizeDataset(dataset) {
  if (!dataset) return null;

  if (dataset.type === "notes") {
    const text = typeof dataset.data === "string" ? dataset.data : "";
    return {
      id: dataset.id,
      type: dataset.type,
      recordCount: text.trim() ? 1 : 0,
      isEmpty: text.trim() === "",
      fields: [],
      sampleRecords: [],
    };
  }

  const items = Array.isArray(dataset.data) ? dataset.data : [];
  const fieldSet = new Set();
  for (const item of items) {
    if (item != null && typeof item === "object") {
      for (const key of Object.keys(item)) {
        fieldSet.add(key);
      }
    }
  }

  return {
    id: dataset.id,
    type: dataset.type,
    recordCount: items.length,
    isEmpty: items.length === 0,
    fields: [...fieldSet],
    sampleRecords: items.slice(0, 5),
  };
}

export function computeWorkspaceStateHash(workspaceId) {
  const targetId =
    workspaceId ?? useWorkspaceStore.getState().activeWorkspaceId;
  const windows = useWindowStore
    .getState()
    .windows.filter((w) => w.workspaceId === targetId);
  const datasets = Object.values(useDataStore.getState().datasets).filter(
    (d) => d.workspaceId === targetId,
  );

  const winSig = windows.map((w) => `${w.id}:${w.type}`).join(",");
  const dsSig = datasets
    .map(
      (d) =>
        `${d.id}:${d.type}:${Array.isArray(d.data) ? d.data.length : typeof d.data}`,
    )
    .join(",");

  return `${winSig}|${dsSig}`;
}

export default function getWorkspaceContext(
  workspaceId = useWorkspaceStore.getState().activeWorkspaceId,
) {
  const wsState = useWorkspaceStore.getState();
  const workspace = wsState.workspaces[workspaceId];
  const allWindows = useWindowStore.getState().windows;
  const allDatasets = useDataStore.getState().datasets;

  const scopedWindows = allWindows.filter((w) => w.workspaceId === workspaceId);
  const scopedDatasets = Object.values(allDatasets).filter(
    (d) => d.workspaceId === workspaceId,
  );

  const activeWindowId =
    useWindowStore.getState().activeWindowByWorkspace[workspaceId] ?? null;
  const activeWin = scopedWindows.find((w) => w.id === activeWindowId) ?? null;

  const pendingProposal = wsState.pendingProposals[workspaceId] ?? null;
  const hasNonEmptyData = scopedDatasets.some((d) =>
    d.type === "notes"
      ? typeof d.data === "string" && d.data.trim() !== ""
      : Array.isArray(d.data) && d.data.length > 0,
  );

  let interactionStage = "empty";
  if (pendingProposal?.type === "collect_data") {
    interactionStage = "collecting_data";
  } else if (hasNonEmptyData || scopedWindows.length > 0) {
    interactionStage = "has_data";
  }

  return {
    workspaceId,
    workspaceName: workspace?.name ?? "Workspace",
    intent: workspace?.intent ?? "",
    navigation: workspace?.navigation ?? "desktop",
    density: workspace?.density ?? "comfortable",
    interactionStage,
    activeWindow: activeWin
      ? { id: activeWin.id, title: activeWin.title, type: activeWin.type }
      : null,
    windows: scopedWindows.map(summarizeWindow),
    datasets: scopedDatasets.map(summarizeDataset).filter(Boolean),
    recentConversation: (wsState.conversations[workspaceId] ?? []).slice(-6),
    recentAdaptations: (wsState.adaptationHistory[workspaceId] ?? []).slice(-5),
  };
}
