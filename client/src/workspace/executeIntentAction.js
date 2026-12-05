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
  const validation = validateIntentResponse(payload, scopedDatasets);

  if (!validation.valid) {
    return { success: false, errors: validation.errors };
  }

  const operations = Array.isArray(payload.operations) ? payload.operations : [];
  const densityOp = operations.find((op) => op.type === "set_density");

  if (densityOp && !payload.proposal) {
    const previousDensity =
      useWorkspaceStore.getState().workspaces[workspaceId]?.density ??
      "comfortable";

    useWorkspaceStore
      .getState()
      .updateWorkspaceMeta(workspaceId, { density: densityOp.density });

    return {
      success: true,
      workspaceId,
      title: `Density: ${densityOp.density}`,
      createdDatasetIds: [],
      createdWindowIds: [],
      undoSnapshot: {
        workspaceId,
        previousDensity,
        createdWindowIds: [],
        createdDatasetIds: [],
      },
    };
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

    const baseCount = previousWindows.filter(
      (w) => w.workspaceId === workspaceId,
    ).length;
    for (let i = 0; i < remapped.windows.length; i += 1) {
      const win = remapped.windows[i];
      const offset = ((baseCount + i) % 5) * 28;
      const config = {
        workspaceId,
        type: win.type,
        title: win.title,
        x: typeof win.x === "number" ? win.x : 80 + offset,
        y: typeof win.y === "number" ? win.y : 160 + offset,
        width: typeof win.width === "number" ? win.width : 540,
        height: typeof win.height === "number" ? win.height : 460,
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
