import useDataStore from "../stores/useDataStore";
import useWindowStore from "../stores/useWindowStore";
import useWorkspaceStore, { DEFAULT_WORKSPACE_ID } from "../stores/useWorkspaceStore";

export function reconcileRestoredSession() {
  const wsState = useWorkspaceStore.getState();
  const winState = useWindowStore.getState();
  const dataState = useDataStore.getState();

  const rawWorkspaces =
    wsState.workspaces && typeof wsState.workspaces === "object"
      ? wsState.workspaces
      : {};
  const validWorkspaces = { ...rawWorkspaces };

  if (!Object.hasOwn(validWorkspaces, DEFAULT_WORKSPACE_ID)) {
    validWorkspaces[DEFAULT_WORKSPACE_ID] = {
      id: DEFAULT_WORKSPACE_ID,
      name: "Personal workspace",
      intent: "",
      navigation: "desktop",
      density: "comfortable",
      createdAt: Date.now(),
    };
  }

  const validOrder = Array.isArray(wsState.workspaceOrder)
    ? wsState.workspaceOrder.filter((id) => Object.hasOwn(validWorkspaces, id))
    : [];
  if (!validOrder.includes(DEFAULT_WORKSPACE_ID)) {
    validOrder.unshift(DEFAULT_WORKSPACE_ID);
  }

  const activeWorkspaceId = Object.hasOwn(
    validWorkspaces,
    wsState.activeWorkspaceId,
  )
    ? wsState.activeWorkspaceId
    : DEFAULT_WORKSPACE_ID;

  // Validate restored datasets ownership
  const rawDatasets =
    dataState.datasets && typeof dataState.datasets === "object"
      ? dataState.datasets
      : {};
  const validDatasets = {};
  for (const [id, ds] of Object.entries(rawDatasets)) {
    if (!ds || typeof ds !== "object" || typeof ds.type !== "string") continue;
    const ownerId = Object.hasOwn(validWorkspaces, ds.workspaceId)
      ? ds.workspaceId
      : DEFAULT_WORKSPACE_ID;
    validDatasets[id] = { ...ds, id, workspaceId: ownerId };
  }

  // Validate restored windows ownership without recreating them via openWindow
  const rawWindows = Array.isArray(winState.windows) ? winState.windows : [];
  const validWindows = rawWindows
    .filter((w) => w && typeof w === "object" && typeof w.id === "string")
    .map((w) => ({
      ...w,
      workspaceId: Object.hasOwn(validWorkspaces, w.workspaceId)
        ? w.workspaceId
        : DEFAULT_WORKSPACE_ID,
    }));

  const activeWsWindows = validWindows.filter(
    (w) => w.workspaceId === activeWorkspaceId && !w.isMinimized,
  );
  const restoredActiveWinId = validWindows.some(
    (w) => w.id === winState.activeWindowId && w.workspaceId === activeWorkspaceId,
  )
    ? winState.activeWindowId
    : activeWsWindows[0]?.id ?? null;

  // Validate restored collect_data pendingProposals against existing datasets
  const rawProposals =
    wsState.pendingProposals && typeof wsState.pendingProposals === "object"
      ? wsState.pendingProposals
      : {};
  const validProposals = {};
  for (const [wsId, proposal] of Object.entries(rawProposals)) {
    if (
      Object.hasOwn(validWorkspaces, wsId) &&
      proposal?.type === "collect_data" &&
      proposal.runtimeDatasetId &&
      Object.hasOwn(validDatasets, proposal.runtimeDatasetId)
    ) {
      validProposals[wsId] = proposal;
    } else if (Object.hasOwn(validWorkspaces, wsId)) {
      validProposals[wsId] = null;
    }
  }

  useDataStore.setState({ datasets: validDatasets });
  useWindowStore.setState({
    windows: validWindows,
    activeWindowId: restoredActiveWinId,
  });
  useWorkspaceStore.setState({
    workspaces: validWorkspaces,
    workspaceOrder: validOrder,
    activeWorkspaceId,
    pendingProposals: validProposals,
  });
}

export function resetLocalWorkspaceData() {
  useWindowStore.getState().resetAllWindows();
  useDataStore.getState().resetAllDatasets();
  useWorkspaceStore.getState().resetAllWorkspaces();

  try {
    window.localStorage.removeItem("flux-workspace-store");
    window.localStorage.removeItem("flux-window-store");
    window.localStorage.removeItem("flux-data-store");
  } catch {
    // Ignore storage removal errors
  }
}
