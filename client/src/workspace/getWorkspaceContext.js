import useDataStore from "../stores/useDataStore";
import useWindowStore from "../stores/useWindowStore";
import useWorkspaceStore from "../stores/useWorkspaceStore";

function summarizeChildTypes(children) {
  if (!Array.isArray(children)) return [];
  const types = [];
  for (const child of children) {
    if (!child || typeof child !== "object") continue;
    if (typeof child.type === "string") types.push(child.type);
    if (Array.isArray(child.children)) {
      types.push(...summarizeChildTypes(child.children));
    }
  }
  return types;
}

function summarizeWindow(win, alias) {
  return {
    id: win.id,
    alias,
    title: win.title,
    type: win.type,
    isMinimized: Boolean(win.isMinimized),
    dataId: win.props?.dataId ?? null,
    childTypes: summarizeChildTypes(win.children),
  };
}

function computeNumericStats(items, fields) {
  const stats = {};
  for (const field of fields) {
    if (field === "id") continue;
    let sum = 0;
    let count = 0;
    for (const item of items) {
      const val = item?.[field];
      if (typeof val === "number" && Number.isFinite(val)) {
        sum += val;
        count += 1;
      }
    }
    if (count > 0) {
      stats[field] = {
        count,
        sum: Number(sum.toFixed(2)),
        avg: Number((sum / count).toFixed(2)),
      };
    }
  }
  return stats;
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

  const fields = [...fieldSet];
  return {
    id: dataset.id,
    type: dataset.type,
    recordCount: items.length,
    isEmpty: items.length === 0,
    fields,
    stats: items.length > 0 ? computeNumericStats(items, fields) : {},
    sampleRecords: items.slice(0, 2),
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

  const windowAliases = {};
  const summarizedWindows = scopedWindows.map((w, idx) => {
    const alias = `w${idx + 1}`;
    windowAliases[alias] = w.id;
    return summarizeWindow(w, alias);
  });

  const datasetAliases = {};
  const summarizedDatasets = scopedDatasets
    .map((d, idx) => {
      const summary = summarizeDataset(d);
      if (!summary) return null;
      const alias = `ds${idx + 1}`;
      datasetAliases[alias] = d.id;
      return { ...summary, alias };
    })
    .filter(Boolean);

  return {
    workspaceId,
    workspaceName: workspace?.name ?? "Workspace",
    intent: workspace?.intent ?? "",
    density: workspace?.density ?? "comfortable",
    interactionStage,
    activeWindowId: activeWin?.id ?? null,
    activeWindow: activeWin
      ? { id: activeWin.id, title: activeWin.title, type: activeWin.type }
      : null,
    aliases: { windows: windowAliases, datasets: datasetAliases },
    windows: summarizedWindows,
    datasets: summarizedDatasets,
    recentConversation: (wsState.conversations[workspaceId] ?? [])
      .slice(-3)
      .map((m) => ({
        role: m.role,
        action: m.action,
        text: typeof m.text === "string" ? m.text.slice(0, 160) : "",
      })),
    recentAdaptations: (wsState.adaptationHistory[workspaceId] ?? [])
      .slice(-3)
      .map((a) => ({ title: a.title, status: a.status })),
  };
}
