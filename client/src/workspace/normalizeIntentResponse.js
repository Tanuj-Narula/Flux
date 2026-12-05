import { getComponentSchema, isPlainObject } from "../registry/componentSchemas";

const RUNTIME_WINDOW_KEYS = new Set([
  "isMinimized",
  "isMaximized",
  "zIndex",
  "id",
  "workspaceId",
  "activeWindowId",
]);

function normalizeNode(node, isWindowRoot, depth = 0, index = 0) {
  if (!isPlainObject(node)) return node;

  const next = {};
  for (const key of Object.keys(node)) {
    if (isWindowRoot && RUNTIME_WINDOW_KEYS.has(key)) {
      continue;
    }
    next[key] = node[key];
  }

  // Child componentType -> type only when non-conflicting
  if (!isWindowRoot && next.componentType !== undefined) {
    if (next.type === undefined) {
      next.type = next.componentType;
      delete next.componentType;
    } else if (next.type === next.componentType) {
      delete next.componentType;
    }
  }

  if (next.type === "checklist/tasks") next.type = "checklist";
  if (next.type === "editor/notes") next.type = "editor";

  if (
    next.type === "metric" &&
    isPlainObject(next.props) &&
    typeof next.props.value === "string" &&
    next.props.value.trim() !== "" &&
    Number.isFinite(Number(next.props.value))
  ) {
    next.props = { ...next.props, value: Number(next.props.value) };
  }

  // Normalize unambiguous single-key equality filter objects on table/metric
  if (
    (next.type === "table" || next.type === "metric") &&
    isPlainObject(next.props) &&
    isPlainObject(next.props.filter)
  ) {
    const f = next.props.filter;
    const keys = Object.keys(f);
    let fieldKey = null;
    let fieldVal;

    if (
      keys.length === 2 &&
      typeof f.field === "string" &&
      f.field.trim() !== "" &&
      Object.hasOwn(f, "value")
    ) {
      fieldKey = f.field;
      fieldVal = f.value;
    } else if (keys.length === 1) {
      fieldKey = keys[0];
      fieldVal = f[fieldKey];
    }

    const isPrimitiveVal =
      fieldVal === null ||
      typeof fieldVal === "string" ||
      typeof fieldVal === "boolean" ||
      (typeof fieldVal === "number" && Number.isFinite(fieldVal));

    if (fieldKey && isPrimitiveVal && next.props.filterField === undefined) {
      const { filter: _removed, ...restProps } = next.props;
      next.props = {
        ...restProps,
        filterField: fieldKey,
        filterValue: fieldVal,
      };
    }
  }

  // Assign unique string ID to new children missing IDs
  if (
    !isWindowRoot &&
    (typeof next.id !== "string" || next.id.trim() === "")
  ) {
    next.id = `node-${depth}-${index}-${crypto.randomUUID().slice(0, 6)}`;
  }

  // Move misplaced dataId into props for supported components
  const schema = typeof next.type === "string" ? getComponentSchema(next.type) : null;
  if (
    next.dataId !== undefined &&
    schema &&
    schema.allowedProps.includes("dataId")
  ) {
    const baseProps = isPlainObject(next.props) ? { ...next.props } : {};
    if (baseProps.dataId === undefined) {
      baseProps.dataId = next.dataId;
    }
    next.props = baseProps;
    delete next.dataId;
  }

  if (Array.isArray(next.children)) {
    next.children = next.children.map((child, i) =>
      normalizeNode(child, false, depth + 1, i),
    );
  }

  return next;
}

export default function normalizeIntentResponse(response) {
  if (!isPlainObject(response)) return response;

  const next = { ...response };

  if (next.action === "create" && isPlainObject(next.workspace)) {
    next.workspace = {
      ...next.workspace,
      windows: Array.isArray(next.workspace.windows)
        ? next.workspace.windows.map((w, i) => normalizeNode(w, true, 0, i))
        : next.workspace.windows,
    };
  }

  if (next.action === "adapt") {
    if (isPlainObject(next.proposal)) {
      next.proposal = {
        ...next.proposal,
        windows: Array.isArray(next.proposal.windows)
          ? next.proposal.windows.map((w, i) => normalizeNode(w, true, 0, i))
          : next.proposal.windows,
      };
    }

    if (Array.isArray(next.operations)) {
      next.operations = next.operations.map((op) => {
        if (
          !isPlainObject(op) ||
          (op.type !== "update_component_tree" && op.type !== "append_components")
        ) {
          return op;
        }
        const nextOp = { ...op };
        if (Array.isArray(nextOp.children)) {
          nextOp.children = nextOp.children.map((child, i) =>
            normalizeNode(child, false, 1, i),
          );
        }
        return nextOp;
      });
    }
  }

  return next;
}
