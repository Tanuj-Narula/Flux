import useDataStore from "../stores/useDataStore";
import useWindowStore from "../stores/useWindowStore";
import useWorkspaceStore, { DEFAULT_WORKSPACE_ID } from "../stores/useWorkspaceStore";
import executeWorkspace from "./executeWorkspace";
import remapDatasetIds from "./remapDatasetIds";
import validateIntentResponse from "./validateIntentResponse";

function getScopedDatasets(workspaceId) {
  const all = useDataStore.getState().datasets;
  const scoped = {};
  for (const [id, ds] of Object.entries(all)) {
    if (ds.workspaceId === workspaceId) {
      scoped[id] = ds;
    }
  }
  return scoped;
}

export function executeCollectData(
  payload,
  workspaceId = useWorkspaceStore.getState().activeWorkspaceId ||
    DEFAULT_WORKSPACE_ID,
) {
  const scopedDatasets = getScopedDatasets(workspaceId);
  const validation = validateIntentResponse(payload, scopedDatasets);

  if (!validation.valid) {
    return { success: false, errors: validation.errors };
  }

  const dataStateBefore = useDataStore.getState();
  const windowStateBefore = useWindowStore.getState();

  const previousDatasets = dataStateBefore.datasets;
  const previousWindows = windowStateBefore.windows;
  const previousActiveWindowId = windowStateBefore.activeWindowId;
  const previousActiveByWorkspace = windowStateBefore.activeWindowByWorkspace;
  const previousHighestZIndex = windowStateBefore.highestZIndex;

  try {
    let runtimeDatasetId;
    let createdNewDataset = false;

    if (payload.dataset.mode === "reuse") {
      runtimeDatasetId = payload.dataset.existingDatasetId;
    } else {
      runtimeDatasetId = dataStateBefore.createDataset(
        "records",
        [],
        undefined,
        workspaceId,
      );
      createdNewDataset = true;
    }

    const wsWinCount = previousWindows.filter(
      (w) => w.workspaceId === workspaceId,
    ).length;
    const offset = (wsWinCount % 4) * 24;
    const columns = payload.form.fields.map((field) => ({
      key: field.key,
      label: field.label,
    }));

    const windowId = windowStateBefore.openWindow({
      workspaceId,
      type: "stack",
      title: payload.form.title || "Collect Data",
      x: 60 + offset,
      y: 170 + offset,
      width: 520,
      height: 500,
      props: { direction: "vertical", gap: 4 },
      children: [
        {
          id: "collect-explanation",
          type: "text",
          props: {
            variant: "body",
            content: payload.explanation,
          },
        },
        {
          id: "collect-form",
          type: "form",
          props: {
            dataId: runtimeDatasetId,
            submitLabel: payload.form.submitLabel || "Add Entry",
            fields: payload.form.fields,
          },
        },
        {
          id: "collect-preview-table",
          type: "table",
          props: {
            dataId: runtimeDatasetId,
            columns,
          },
        },
      ],
    });

    return {
      success: true,
      workspaceId,
      runtimeDatasetId,
      createdNewDataset,
      windowId,
    };
  } catch (error) {
    useWindowStore.setState({
      windows: previousWindows,
      activeWindowId: previousActiveWindowId,
      activeWindowByWorkspace: previousActiveByWorkspace,
      highestZIndex: previousHighestZIndex,
    });
    useDataStore.setState({ datasets: previousDatasets });

    return {
      success: false,
      errors: [error?.message || "Failed to launch data collection interface."],
    };
  }
}

export function executeAdaptProposal(
  payload,
  workspaceId = useWorkspaceStore.getState().activeWorkspaceId ||
    DEFAULT_WORKSPACE_ID,
) {
  const scopedDatasets = getScopedDatasets(workspaceId);
  const scopedWindows = useWindowStore
    .getState()
    .windows.filter((w) => w.workspaceId === workspaceId);

  const validation = validateIntentResponse(
    payload,
    scopedDatasets,
    scopedWindows,
  );

  if (!validation.valid) {
    return { success: false, errors: validation.errors };
  }

  const operations = Array.isArray(payload.operations) ? payload.operations : [];

  if (operations.length > 0) {
    const previousDensity =
      useWorkspaceStore.getState().workspaces[workspaceId]?.density ??
      "comfortable";
    const winStateBefore = useWindowStore.getState();
    const previousWindowsSnapshot = winStateBefore.windows;
    const previousActiveWindowId = winStateBefore.activeWindowId;
    const previousActiveByWorkspace = winStateBefore.activeWindowByWorkspace;
    const previousHighestZIndex = winStateBefore.highestZIndex;

    const previousWindowStates = scopedWindows.map((w) => ({
      id: w.id,
      type: w.type,
      title: w.title,
      x: w.x,
      y: w.y,
      width: w.width,
      height: w.height,
      isMinimized: w.isMinimized,
      isMaximized: w.isMaximized,
      zIndex: w.zIndex,
      props: w.props,
      children: w.children,
    }));

    const { focusWindow, minimizeWindow, restoreWindow, updateWindow } =
      winStateBefore;
    const { updateWorkspaceMeta } = useWorkspaceStore.getState();

    try {
      for (const op of operations) {
        if (op.type === "set_density") {
          updateWorkspaceMeta(workspaceId, { density: op.density });
        } else if (op.type === "focus_window") {
          focusWindow(op.windowId);
        } else if (op.type === "minimize_window") {
          minimizeWindow(op.windowId);
        } else if (op.type === "restore_window") {
          restoreWindow(op.windowId);
        } else if (op.type === "resize_window") {
          const updates = {};
          if (op.width !== undefined) updates.width = Math.round(op.width);
          if (op.height !== undefined) updates.height = Math.round(op.height);
          updateWindow(op.windowId, updates);
        } else if (op.type === "move_window") {
          const updates = {};
          if (op.x !== undefined) updates.x = Math.round(op.x);
          if (op.y !== undefined) updates.y = Math.round(op.y);
          updateWindow(op.windowId, updates);
        } else if (op.type === "append_components") {
          const currentWin = useWindowStore
            .getState()
            .windows.find((w) => w.id === op.windowId);
          const existingChildren = Array.isArray(currentWin?.children)
            ? currentWin.children
            : [];
          updateWindow(op.windowId, {
            children: [...existingChildren, ...op.children],
          });
        } else if (op.type === "update_component_tree") {
          const updates = {};
          if (op.componentType !== undefined) updates.type = op.componentType;
          if (op.props !== undefined) updates.props = op.props;
          if (op.children !== undefined) updates.children = op.children;
          updateWindow(op.windowId, updates);
        }
      }

      return {
        success: true,
        workspaceId,
        title: "Workspace Adaptation",
        createdDatasetIds: [],
        createdWindowIds: [],
        undoSnapshot: {
          workspaceId,
          previousDensity,
          previousWindowStates,
          previousActiveWindowId,
          previousActiveByWorkspace,
          previousHighestZIndex,
          createdWindowIds: [],
          createdDatasetIds: [],
        },
      };
    } catch (error) {
      useWorkspaceStore
        .getState()
        .updateWorkspaceMeta(workspaceId, { density: previousDensity });
      useWindowStore.setState({
        windows: previousWindowsSnapshot,
        activeWindowId: previousActiveWindowId,
        activeWindowByWorkspace: previousActiveByWorkspace,
        highestZIndex: previousHighestZIndex,
      });

      return {
        success: false,
        errors: [error?.message || "Failed to execute adaptation operations."],
      };
    }
  }

  const { proposal } = payload;
  const newDatasets = Array.isArray(proposal.newDatasets)
    ? proposal.newDatasets
    : [];

  const remapped = remapDatasetIds({
    title: proposal.title,
    datasets: newDatasets,
    windows: proposal.windows,
  });

  const dataStateBefore = useDataStore.getState();
  const windowStateBefore = useWindowStore.getState();

  const previousDatasets = dataStateBefore.datasets;
  const previousWindows = windowStateBefore.windows;
  const previousActiveWindowId = windowStateBefore.activeWindowId;
  const previousActiveByWorkspace = windowStateBefore.activeWindowByWorkspace;
  const previousHighestZIndex = windowStateBefore.highestZIndex;

  const createdDatasetIds = [];
  const createdWindowIds = [];

  try {
    for (const ds of remapped.datasets) {
      const createdId = dataStateBefore.createDataset(
        ds.type,
        ds.data,
        ds.id,
        workspaceId,
      );
      createdDatasetIds.push(createdId);
    }

    const wsWindows = previousWindows.filter(
      (w) => w.workspaceId === workspaceId && !w.isMinimized,
    );
    const baseCount = wsWindows.length;
    for (let i = 0; i < remapped.windows.length; i += 1) {
      const win = remapped.windows[i];
      const wWidth = typeof win.width === "number" ? win.width : 540;
      const wHeight = typeof win.height === "number" ? win.height : 460;
      const lastWin = wsWindows[wsWindows.length - 1];
      const defaultX = lastWin ? Math.min(520, lastWin.x + lastWin.width + 24) : 40 + ((baseCount + i) % 4) * 28;
      const defaultY = lastWin && defaultX > 480 ? Math.min(240, lastWin.y + 40) : 40 + ((baseCount + i) % 4) * 28;
      const config = {
        workspaceId,
        type: win.type,
        title: win.title,
        x: typeof win.x === "number" ? win.x : defaultX,
        y: typeof win.y === "number" ? win.y : defaultY,
        width: wWidth,
        height: wHeight,
        props: win.props ?? {},
      };
      if (
        (win.type === "stack" || win.type === "grid") &&
        Array.isArray(win.children)
      ) {
        config.children = win.children;
      }
      const winId = windowStateBefore.openWindow(config);
      createdWindowIds.push(winId);
    }

    return {
      success: true,
      workspaceId,
      title: proposal.title,
      createdDatasetIds,
      createdWindowIds,
      undoSnapshot: {
        workspaceId,
        createdWindowIds,
        createdDatasetIds,
      },
    };
  } catch (error) {
    useWindowStore.setState({
      windows: previousWindows,
      activeWindowId: previousActiveWindowId,
      activeWindowByWorkspace: previousActiveByWorkspace,
      highestZIndex: previousHighestZIndex,
    });
    useDataStore.setState({ datasets: previousDatasets });

    return {
      success: false,
      errors: [error?.message || "Failed to apply workspace adaptation."],
    };
  }
}

export function executeCreateAction(payload, targetWorkspaceId) {
  const existingDatasets = targetWorkspaceId
    ? getScopedDatasets(targetWorkspaceId)
    : {};
  const validation = validateIntentResponse(payload, existingDatasets);
  if (!validation.valid) {
    return { success: false, errors: validation.errors };
  }

  const execResult = executeWorkspace(payload.workspace, {
    workspaceId: targetWorkspaceId,
  });
  if (!execResult.success) {
    return execResult;
  }

  return {
    ...execResult,
    undoSnapshot: {
      workspaceId: execResult.workspaceId,
      createdWindowIds: execResult.windowIds,
      createdDatasetIds: execResult.datasetIds,
    },
  };
}

export function undoWorkspaceChange(snapshot) {
  if (!snapshot) return false;

  if (snapshot.previousDensity !== undefined && snapshot.workspaceId) {
    useWorkspaceStore
      .getState()
      .updateWorkspaceMeta(snapshot.workspaceId, {
        density: snapshot.previousDensity,
      });
  }

  if (
    Array.isArray(snapshot.previousWindowStates) &&
    snapshot.previousWindowStates.length > 0
  ) {
    const stateMap = new Map(
      snapshot.previousWindowStates.map((w) => [w.id, w]),
    );
    const currentWinState = useWindowStore.getState();
    useWindowStore.setState({
      windows: currentWinState.windows.map((w) =>
        stateMap.has(w.id) ? { ...w, ...stateMap.get(w.id) } : w,
      ),
      activeWindowId: snapshot.previousActiveWindowId ?? currentWinState.activeWindowId,
      activeWindowByWorkspace:
        snapshot.previousActiveByWorkspace ??
        currentWinState.activeWindowByWorkspace,
      highestZIndex:
        snapshot.previousHighestZIndex ?? currentWinState.highestZIndex,
    });
  }

  // Remove only the windows created by that specific action in that workspace, preserving other workspaces & subsequent data edits.
  const createdWinIds = new Set(snapshot.createdWindowIds || []);
  if (createdWinIds.size > 0) {
    const winState = useWindowStore.getState();
    const remainingWindows = winState.windows.filter(
      (w) => !createdWinIds.has(w.id),
    );
    useWindowStore.setState({
      windows: remainingWindows,
      activeWindowId: createdWinIds.has(winState.activeWindowId)
        ? null
        : winState.activeWindowId,
    });
  }

  const createdDsIds = new Set(snapshot.createdDatasetIds || []);
  if (createdDsIds.size > 0) {
    const currentDatasets = useDataStore.getState().datasets;
    const nextDatasets = {};
    for (const [id, dataset] of Object.entries(currentDatasets)) {
      if (!createdDsIds.has(id)) {
        nextDatasets[id] = dataset;
      }
    }
    useDataStore.setState({ datasets: nextDatasets });
  }

  return true;
}
