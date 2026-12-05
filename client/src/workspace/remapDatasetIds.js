function cloneValue(value) {
  if (Array.isArray(value)) {
    return value.map(cloneValue);
  }
  if (value != null && typeof value === "object") {
    const copy = {};
    for (const key of Object.keys(value)) {
      copy[key] = cloneValue(value[key]);
    }
    return copy;
  }
  return value;
}

function remapNode(node, idMap, isWindowRoot) {
  const rawProps = node.props && typeof node.props === "object" ? node.props : {};
  const nextProps = cloneValue(rawProps);

  if (
    typeof nextProps.dataId === "string" &&
    idMap.has(nextProps.dataId)
  ) {
    nextProps.dataId = idMap.get(nextProps.dataId);
  }

  const remappedNode = {
    type: node.type,
    props: nextProps,
  };

  if (isWindowRoot) {
    remappedNode.title = node.title;
    if (node.x !== undefined) remappedNode.x = node.x;
    if (node.y !== undefined) remappedNode.y = node.y;
    if (node.width !== undefined) remappedNode.width = node.width;
    if (node.height !== undefined) remappedNode.height = node.height;
  } else if (node.id !== undefined) {
    remappedNode.id = node.id;
  }

  if (Array.isArray(node.children)) {
    remappedNode.children = node.children.map((child) =>
      remapNode(child, idMap, false),
    );
  }

  return remappedNode;
}

export default function remapDatasetIds(workspace) {
  const idMap = new Map();

  const datasets = (workspace.datasets || []).map((dataset) => {
    const runtimeId = crypto.randomUUID();
    idMap.set(dataset.id, runtimeId);

    return {
      id: runtimeId,
      type: dataset.type,
      data: cloneValue(dataset.data),
    };
  });

  const windows = (workspace.windows || []).map((win) =>
    remapNode(win, idMap, true),
  );

  return {
    title: workspace.title,
    datasets,
    windows,
  };
}
