import { getComponentSchema, isPlainObject } from "../registry/componentSchemas";

const SUPPORTED_VIEW_KINDS = new Set([
  "heading",
  "text",
  "metric",
  "chart",
  "table",
  "form",
  "checklist",
  "progress",
  "editor",
  "kanban",
  "calculator",
]);

function resolveRef(ref, aliasMap, validIds) {
  if (typeof ref !== "string" || ref.trim() === "") return null;
  if (aliasMap && Object.hasOwn(aliasMap, ref)) return aliasMap[ref];
  if (validIds && validIds.has(ref)) return ref;
  return ref;
}

export function formatHumanLabel(key) {
  if (typeof key !== "string" || key.trim() === "") return "Value";
  return key
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function getDatasetInspection(dataset) {
  if (!dataset || !Array.isArray(dataset.data)) {
    return { fields: new Set(), numericFields: new Set() };
  }
  const fields = new Set();
  const numericFields = new Set();
  for (const item of dataset.data) {
    if (!item || typeof item !== "object") continue;
    for (const [k, v] of Object.entries(item)) {
      if (k === "id") continue;
      fields.add(k);
      if (typeof v === "number" && Number.isFinite(v)) {
        numericFields.add(k);
      }
    }
  }
  return { fields, numericFields };
}

function isDatasetCompatible(kind, dataset) {
  if (!dataset) return false;
  const schema = getComponentSchema(kind === "heading" ? "text" : kind);
  return Boolean(schema && schema.acceptedDatasetTypes.includes(dataset.type));
}

function compileSingleView(view, index, rawDataId, dataset) {
  const id =
    typeof view.id === "string" && view.id.trim()
      ? view.id.trim()
      : `plan-view-${index}`;

  const dataId = isDatasetCompatible(view.kind, dataset) ? rawDataId : null;
  const { fields, numericFields } = getDatasetInspection(dataset);

  switch (view.kind) {
    case "heading":
      return {
        id,
        type: "text",
        props: {
          variant: "heading",
          content: String(view.content || view.title || "Overview"),
        },
      };
    case "text":
      return {
        id,
        type: "text",
        props: {
          variant: view.variant || "body",
          content: String(view.content ?? ""),
        },
      };
    case "metric": {
      const requestedAgg = view.aggregation || "count";
      const hasValidNumericField =
        view.field && (numericFields.size === 0 || numericFields.has(view.field));
      const aggregation =
        (requestedAgg === "sum" || requestedAgg === "average") &&
        !hasValidNumericField
          ? "count"
          : requestedAgg;
      return {
        id,
        type: "metric",
        props: {
          label: String(view.label || "Metric"),
          ...(view.prefix !== undefined ? { prefix: String(view.prefix) } : {}),
          ...(view.suffix !== undefined ? { suffix: String(view.suffix) } : {}),
          ...(dataId
            ? {
                dataId,
                aggregation,
                ...(aggregation !== "count" && view.field
                  ? { field: view.field }
                  : {}),
              }
            : { value: typeof view.value === "number" ? view.value : 0 }),
        },
      };
    }
    case "chart": {
      const valueKey = view.valueKey || "value";
      if (dataId && numericFields.size > 0 && !numericFields.has(valueKey)) {
        return null;
      }
      if (dataId && numericFields.size === 0 && !Array.isArray(view.rows)) {
        return null;
      }
      const labelKey =
        view.labelKey && (fields.size === 0 || fields.has(view.labelKey))
          ? view.labelKey
          : [...fields].find((f) => !numericFields.has(f)) || "label";
      return {
        id,
        type: "chart",
        props: {
          title: String(view.title || "Chart"),
          chartType: "bar",
          ...(dataId ? { dataId } : {}),
          labelKey,
          valueKey,
          ...(Array.isArray(view.rows) ? { rows: view.rows } : {}),
        },
      };
    }
    case "table": {
      let columns = Array.isArray(view.columns) ? view.columns : null;
      if (!columns && dataset && Array.isArray(dataset.data) && dataset.data[0]) {
        columns = Object.keys(dataset.data[0])
          .filter((k) => k !== "id")
          .slice(0, 5)
          .map((k) => ({ key: k, label: formatHumanLabel(k) }));
      }
      return {
        id,
        type: "table",
        props: {
          ...(dataId ? { dataId } : {}),
          columns: columns && columns.length > 0 ? columns : [{ key: "name", label: "Name" }],
          ...(view.sortBy ? { sortBy: view.sortBy, sortOrder: view.sortOrder || "asc" } : {}),
          ...(view.filterField && view.filterValue !== undefined
            ? { filterField: view.filterField, filterValue: view.filterValue }
            : {}),
          ...(Array.isArray(view.rows) ? { rows: view.rows } : {}),
        },
      };
    }
    case "form":
      return {
        id,
        type: "form",
        props: {
          dataId,
          submitLabel: view.submitLabel || "Submit",
          fields: Array.isArray(view.fields) ? view.fields : [],
        },
      };
    case "checklist":
      return {
        id,
        type: "checklist",
        props: {
          ...(dataId ? { dataId } : {}),
          ...(Array.isArray(view.initialTasks)
            ? { initialTasks: view.initialTasks }
            : {}),
        },
      };
    case "progress":
      return {
        id,
        type: "progress",
        props: {
          ...(dataId ? { dataId } : {}),
          ...(view.label ? { label: view.label } : {}),
          ...(typeof view.value === "number" ? { value: view.value } : {}),
          ...(typeof view.max === "number" ? { max: view.max } : {}),
        },
      };
    case "editor":
      return {
        id,
        type: "editor",
        props: {
          ...(dataId ? { dataId } : {}),
          ...(view.initialContent !== undefined
            ? { initialContent: String(view.initialContent) }
            : {}),
        },
      };
    case "kanban":
      return {
        id,
        type: "kanban",
        props: {
          dataId,
          titleKey: view.titleKey || "title",
          statusKey: view.statusKey || "status",
          columns: Array.isArray(view.columns) ? view.columns : [],
        },
      };
    case "calculator":
      return { id, type: "calculator", props: {} };
    default:
      return null;
  }
}

export default function compileUIPlan(
  plan,
  { datasets = {}, windows = [], aliases = {} } = {},
) {
  if (!isPlainObject(plan)) {
    return { valid: false, errors: ["UI plan must be an object."] };
  }

  if (!Array.isArray(plan.views) || plan.views.length === 0) {
    return { valid: false, errors: ["UI plan must include a non-empty views array."] };
  }

  const errors = [];
  for (let i = 0; i < plan.views.length; i += 1) {
    const v = plan.views[i];
    if (!isPlainObject(v) || !SUPPORTED_VIEW_KINDS.has(v.kind)) {
      errors.push(`views[${i}].kind "${String(v?.kind)}" is not supported.`);
    }
  }
  if (errors.length > 0) {
    return { valid: false, errors };
  }

  const datasetIds = new Set(Object.keys(datasets));
  const windowIds = new Set(windows.map((w) => w.id));

  const resolvedDatasetId = resolveRef(
    plan.datasetRef,
    aliases.datasets,
    datasetIds,
  );
  const resolvedDataset =
    resolvedDatasetId && Object.hasOwn(datasets, resolvedDatasetId)
      ? datasets[resolvedDatasetId]
      : null;

  const newDatasets = [];
  let effectiveDataId = resolvedDatasetId;
  if (!effectiveDataId && isPlainObject(plan.newDataset)) {
    effectiveDataId = plan.newDataset.id || "plan-dataset";
    newDatasets.push({
      id: effectiveDataId,
      type: plan.newDataset.type || "records",
      data: Array.isArray(plan.newDataset.data)
        ? plan.newDataset.data
        : typeof plan.newDataset.data === "string"
          ? plan.newDataset.data
          : [],
    });
  }

  // Compile views and group consecutive metrics into a responsive grid
  const children = [];
  let metricBuffer = [];

  const flushMetrics = () => {
    if (metricBuffer.length === 0) return;
    if (metricBuffer.length === 1) {
      children.push(metricBuffer[0]);
    } else {
      children.push({
        id: `plan-metrics-grid-${children.length}`,
        type: "grid",
        props: { columns: Math.min(2, metricBuffer.length), gap: 3 },
        children: metricBuffer,
      });
    }
    metricBuffer = [];
  };

  for (let i = 0; i < plan.views.length; i += 1) {
    const view = plan.views[i];
    const viewDataId = view.datasetRef
      ? resolveRef(view.datasetRef, aliases.datasets, datasetIds)
      : effectiveDataId;
    const compiled = compileSingleView(
      view,
      i,
      viewDataId,
      viewDataId && datasets[viewDataId] ? datasets[viewDataId] : resolvedDataset,
    );
    if (!compiled) continue;

    if (view.kind === "metric") {
      metricBuffer.push(compiled);
    } else {
      flushMetrics();
      children.push(compiled);
    }
  }
  flushMetrics();

  const title =
    typeof plan.title === "string" && plan.title.trim()
      ? plan.title.trim()
      : "Workspace";
  const explanation =
    typeof plan.explanation === "string" && plan.explanation.trim()
      ? plan.explanation.trim()
      : `Compiled "${title}".`;

  if (plan.action === "create") {
    return {
      valid: true,
      result: {
        action: "create",
        explanation,
        workspace: {
          title,
          datasets: newDatasets,
          windows: [
            {
              title,
              type: "stack",
              width: 560,
              height: 480,
              props: { direction: "vertical", gap: 4 },
              children,
            },
          ],
        },
      },
    };
  }

  const targetWindowId = resolveRef(
    plan.targetWindowId,
    aliases.windows,
    windowIds,
  );
  const strategy = plan.strategy || "companion";

  if (
    (strategy === "extend" || strategy === "replace") &&
    targetWindowId &&
    windowIds.has(targetWindowId)
  ) {
    const op =
      strategy === "extend"
        ? { type: "append_components", windowId: targetWindowId, children }
        : {
            type: "update_component_tree",
            windowId: targetWindowId,
            componentType: "stack",
            props: { direction: "vertical", gap: 4 },
            children,
          };

    return {
      valid: true,
      result: {
        action: "adapt",
        explanation,
        operations: [op],
      },
    };
  }

  return {
    valid: true,
    result: {
      action: "adapt",
      explanation,
      proposal: {
        title,
        newDatasets,
        windows: [
          {
            title,
            type: "stack",
            width: 560,
            height: 480,
            props: { direction: "vertical", gap: 4 },
            children,
          },
        ],
      },
    },
  };
}

export function buildGenericAnalysisFallback(dataset, title = "Data Overview") {
  if (!dataset || !Array.isArray(dataset.data)) {
    return null;
  }

  const { fields, numericFields } = getDatasetInspection(dataset);
  const views = [
    {
      kind: "metric",
      label: "Total Records",
      aggregation: "count",
    },
  ];

  const firstNumeric = [...numericFields][0];
  const labelField = [...fields].find((f) => !numericFields.has(f));
  const dateField = [...fields].find((f) => /date|time/i.test(f));

  if (firstNumeric) {
    views.push({
      kind: "metric",
      label: `Total ${formatHumanLabel(firstNumeric)}`,
      field: firstNumeric,
      aggregation: "sum",
    });
    if (labelField) {
      views.push({
        kind: "chart",
        title: `${formatHumanLabel(firstNumeric)} by ${formatHumanLabel(labelField)}`,
        labelKey: labelField,
        valueKey: firstNumeric,
      });
    }
  }

  const tableCols = [...fields]
    .slice(0, 5)
    .map((k) => ({ key: k, label: formatHumanLabel(k) }));
  if (tableCols.length > 0) {
    views.push({
      kind: "table",
      columns: tableCols,
      ...(dateField ? { sortBy: dateField, sortOrder: "asc" } : {}),
    });
  }

  return compileUIPlan(
    {
      action: "adapt",
      strategy: "companion",
      title,
      explanation: `Generated a summary dashboard for ${dataset.data.length} record(s).`,
      datasetRef: dataset.id,
      views,
    },
    { datasets: { [dataset.id]: dataset }, windows: [], aliases: {} },
  );
}
