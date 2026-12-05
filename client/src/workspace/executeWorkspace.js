import useDataStore from "../stores/useDataStore";
import useWindowStore from "../stores/useWindowStore";
import useWorkspaceStore, { DEFAULT_WORKSPACE_ID } from "../stores/useWorkspaceStore";
import remapDatasetIds from "./remapDatasetIds";
import validateWorkspace from "./validateWorkspace";

const DEFAULT_WIDTH = 500;
const DEFAULT_HEIGHT = 380;

function getSafeDimension(value, fallback, min, max) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, Math.round(value)));
}

function buildSafeWindowConfig(win, baseCount, index) {
  const offset = ((baseCount + index) % 5) * 28;
  const x = getSafeDimension(win.x, 60 + offset, 20, 900);
  const y = getSafeDimension(win.y, 76 + offset, 20, 600);
  const width = getSafeDimension(win.width, DEFAULT_WIDTH, 280, 1200);
  const height = getSafeDimension(win.height, DEFAULT_HEIGHT, 180, 800);

  const safeConfig = {
    type: win.type,
    title: win.title,
    x,
    y,
    width,
    height,
    props: win.props ?? {},
  };

  if (
    (win.type === "stack" || win.type === "grid") &&
    Array.isArray(win.children)
  ) {
    safeConfig.children = win.children;
  }

  return safeConfig;
}

export default function executeWorkspace(workspace, actions = {}) {
  const validation = validateWorkspace(workspace);
  if (!validation.valid) {
    return {
      success: false,
      errors: validation.errors,
    };
  }

  const targetWorkspaceId =
    actions.workspaceId ??
    (useWorkspaceStore.getState().activeWorkspaceId || DEFAULT_WORKSPACE_ID);

  const remapped = remapDatasetIds(workspace);

  const dataStateBefore = useDataStore.getState();
  const windowStateBefore = useWindowStore.getState();

  const previousDatasets = dataStateBefore.datasets;
  const previousWindows = windowStateBefore.windows;
  const previousActiveWindowId = windowStateBefore.activeWindowId;
  const previousActiveByWorkspace = windowStateBefore.activeWindowByWorkspace;
  const previousHighestZIndex = windowStateBefore.highestZIndex;

  const createDataset = actions.createDataset ?? dataStateBefore.createDataset;
  const openWindow = actions.openWindow ?? windowStateBefore.openWindow;

  const datasetIds = [];
  const windowIds = [];

  try {
    for (const dataset of remapped.datasets) {
      const createdId = createDataset(
        dataset.type,
        dataset.data,
        dataset.id,
        targetWorkspaceId,
      );
      if (typeof createdId !== "string" || createdId.trim() === "") {
        throw new Error(`Failed to create dataset "${dataset.id}".`);
      }
      datasetIds.push(createdId);
    }

    const baseWindowCount = previousWindows.filter(
      (w) => w.workspaceId === targetWorkspaceId,
    ).length;
    for (let i = 0; i < remapped.windows.length; i += 1) {
      const safeWindowConfig = {
        ...buildSafeWindowConfig(remapped.windows[i], baseWindowCount, i),
        workspaceId: targetWorkspaceId,
      };
      const createdWindowId = openWindow(safeWindowConfig);
      if (
        typeof createdWindowId !== "string" ||
        createdWindowId.trim() === ""
      ) {
        throw new Error(
          `Failed to open window "${safeWindowConfig.title}".`,
        );
      }
      windowIds.push(createdWindowId);
    }

    return {
      success: true,
      title: remapped.title,
      workspaceId: targetWorkspaceId,
      datasetIds,
      windowIds,
    };
  } catch (error) {
    useWindowStore.setState({
      windows: previousWindows,
      activeWindowId: previousActiveWindowId,
      activeWindowByWorkspace: previousActiveByWorkspace,
      highestZIndex: previousHighestZIndex,
    });
    useDataStore.setState({
      datasets: previousDatasets,
    });

    return {
      success: false,
      errors: [error?.message || "Workspace execution failed."],
    };
  }
}
