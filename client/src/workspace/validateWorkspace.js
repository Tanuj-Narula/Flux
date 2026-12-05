import { getComponent } from "../registry/componentRegistry";
import {
  DATASET_TYPES,
  getComponentSchema,
  hasUnsafeExpression,
  isPlainObject,
  isUnsafeKey,
  scanObjectSafety,
  validateComponentProps,
  validateFiniteNumber,
  validateSafeString,
} from "../registry/componentSchemas";

const MAX_WINDOWS = 4;
const MAX_DATASETS = 6;
const MAX_TOTAL_NODES = 20;
const MAX_NESTING_DEPTH = 4;

const ALLOWED_WORKSPACE_KEYS = new Set(["title", "datasets", "windows"]);
const ALLOWED_DATASET_KEYS = new Set(["id", "type", "data"]);
const ALLOWED_WINDOW_KEYS = new Set([
  "id",
  "title",
  "type",
  "x",
  "y",
  "width",
  "height",
  "props",
  "children",
]);
const ALLOWED_CHILD_KEYS = new Set(["id", "type", "props", "children"]);
const ALLOWED_TASK_ITEM_KEYS = new Set(["id", "text", "completed"]);

function validateRecordValue(value, path, errors) {
  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "boolean"
  ) {
    if (typeof value === "string" && hasUnsafeExpression(value)) {
      errors.push(`${path} contains an unsafe expression.`);
    }
    return;
  }

  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      errors.push(`${path} must be a finite number.`);
    }
    return;
  }

  errors.push(`${path} must be a safe primitive value.`);
}

function validateDatasets(datasets, errors) {
  const datasetMap = new Map();

  if (!Array.isArray(datasets)) {
    errors.push("workspace.datasets must be an array.");
    return datasetMap;
  }

  if (datasets.length > MAX_DATASETS) {
    errors.push(`workspace.datasets exceeds maximum of ${MAX_DATASETS} datasets.`);
    return datasetMap;
  }

  for (let i = 0; i < datasets.length; i += 1) {
    const dataset = datasets[i];
    const path = `datasets[${i}]`;

    if (!isPlainObject(dataset)) {
      errors.push(`${path} must be a plain object.`);
      continue;
    }

    scanObjectSafety(dataset, path, errors);

    for (const key of Object.keys(dataset)) {
      if (!ALLOWED_DATASET_KEYS.has(key)) {
        errors.push(`${path} contains unsupported property "${key}".`);
      }
    }

    const idErr = validateSafeString(dataset.id, `${path}.id`, {
      maxLength: 100,
    });
    if (idErr) {
      errors.push(idErr);
      continue;
    }

    if (datasetMap.has(dataset.id)) {
      errors.push(`${path}.id "${dataset.id}" is duplicated.`);
      continue;
    }

    if (!DATASET_TYPES.includes(dataset.type)) {
      errors.push(
        `${path}.type must be one of: ${DATASET_TYPES.join(", ")}.`,
      );
      continue;
    }

    if (dataset.type === "notes") {
      const dataErr = validateSafeString(dataset.data, `${path}.data`, {
        maxLength: 50000,
        allowEmpty: true,
      });
      if (dataErr) errors.push(dataErr);
    } else if (dataset.type === "tasks") {
      if (!Array.isArray(dataset.data)) {
        errors.push(`${path}.data must be an array for tasks datasets.`);
      } else if (dataset.data.length > 100) {
        errors.push(`${path}.data exceeds maximum of 100 task items.`);
      } else {
        const seenTaskIds = new Set();
        for (let j = 0; j < dataset.data.length; j += 1) {
          const item = dataset.data[j];
          const itemPath = `${path}.data[${j}]`;
          if (!isPlainObject(item)) {
            errors.push(`${itemPath} must be an object.`);
            continue;
          }
          for (const key of Object.keys(item)) {
            if (!ALLOWED_TASK_ITEM_KEYS.has(key)) {
              errors.push(
                `${itemPath} contains unsupported property "${key}".`,
              );
            }
          }
          const taskIdErr = validateSafeString(item.id, `${itemPath}.id`, {
            maxLength: 100,
          });
          if (taskIdErr) {
            errors.push(taskIdErr);
          } else if (seenTaskIds.has(item.id)) {
            errors.push(`${itemPath}.id "${item.id}" is duplicated.`);
          } else {
            seenTaskIds.add(item.id);
          }

          const textErr = validateSafeString(item.text, `${itemPath}.text`, {
            maxLength: 500,
          });
          if (textErr) errors.push(textErr);

          if (typeof item.completed !== "boolean") {
            errors.push(`${itemPath}.completed must be a boolean.`);
          }
        }
      }
    } else if (dataset.type === "records") {
      if (!Array.isArray(dataset.data)) {
        errors.push(`${path}.data must be an array for records datasets.`);
      } else if (dataset.data.length > 200) {
        errors.push(`${path}.data exceeds maximum of 200 records.`);
      } else {
        const seenRecordIds = new Set();
        for (let j = 0; j < dataset.data.length; j += 1) {
          const record = dataset.data[j];
          const recordPath = `${path}.data[${j}]`;
          if (!isPlainObject(record)) {
            errors.push(`${recordPath} must be an object.`);
            continue;
          }
          const hasValidStringId =
            typeof record.id === "string" && record.id.trim() !== "";
          const hasValidNumericId =
            typeof record.id === "number" && Number.isFinite(record.id);

          if (!hasValidStringId && !hasValidNumericId) {
            errors.push(
              `${recordPath}.id must be a non-empty string or finite number.`,
            );
          } else if (seenRecordIds.has(record.id)) {
            errors.push(`${recordPath}.id "${record.id}" is duplicated.`);
          } else {
            seenRecordIds.add(record.id);
          }

          for (const key of Object.keys(record)) {
            if (isUnsafeKey(key)) {
              errors.push(`${recordPath} contains unsafe key "${key}".`);
              continue;
            }
            validateRecordValue(record[key], `${recordPath}.${key}`, errors);
          }
        }
      }
    }

    datasetMap.set(dataset.id, dataset);
  }

  return datasetMap;
}

function validateWindowDimensions(win, path, errors) {
  if (win.x !== undefined) {
    const err = validateFiniteNumber(win.x, `${path}.x`, { min: 0, max: 2000 });
    if (err) errors.push(err);
  }
  if (win.y !== undefined) {
    const err = validateFiniteNumber(win.y, `${path}.y`, { min: 0, max: 2000 });
    if (err) errors.push(err);
  }
  if (win.width !== undefined) {
    const err = validateFiniteNumber(win.width, `${path}.width`, {
      min: 280,
      max: 1600,
    });
    if (err) errors.push(err);
  }
  if (win.height !== undefined) {
    const err = validateFiniteNumber(win.height, `${path}.height`, {
      min: 180,
      max: 1200,
    });
    if (err) errors.push(err);
  }
}

function validateSemanticBindings(collectedNodes, datasetMap, errors) {
  const formsByDataId = new Map();

  for (const { node, path } of collectedNodes) {
    const props = isPlainObject(node.props) ? node.props : {};
    const schema = getComponentSchema(node.type);
    if (!schema) continue;

    const dataId = props.dataId;
    const dataset =
      typeof dataId === "string" && datasetMap.has(dataId)
        ? datasetMap.get(dataId)
        : null;

    if (dataId !== undefined) {
      if (!dataset) {
        errors.push(`${path}.props.dataId "${dataId}" does not exist in workspace.datasets.`);
        continue;
      }

      if (!schema.acceptedDatasetTypes.includes(dataset.type)) {
        errors.push(
          `${path} (${node.type}) is incompatible with dataset "${dataId}" of type "${dataset.type}".`,
        );
        continue;
      }
    }

    if (node.type === "form" && Array.isArray(props.fields) && dataId) {
      if (!formsByDataId.has(dataId)) {
        formsByDataId.set(dataId, []);
      }
      formsByDataId.get(dataId).push({ fields: props.fields, path });
    }

    if (node.type === "metric" && dataset) {
      const aggregation = props.aggregation ?? "count";
      if ((aggregation === "sum" || aggregation === "average") && props.field) {
        for (let i = 0; i < dataset.data.length; i += 1) {
          const record = dataset.data[i];
          if (
            Object.hasOwn(record, props.field) &&
            record[props.field] !== null &&
            record[props.field] !== undefined &&
            (typeof record[props.field] !== "number" ||
              !Number.isFinite(record[props.field]))
          ) {
            errors.push(
              `${path} references numeric field "${props.field}", but dataset "${dataId}" record[${i}] has non-numeric value.`,
            );
          }
        }
      }
    }

    if (node.type === "chart" && dataset) {
      const valueKey = props.valueKey ?? "value";
      const labelKey = props.labelKey ?? "label";

      for (let i = 0; i < dataset.data.length; i += 1) {
        const record = dataset.data[i];
        const rawVal = Object.hasOwn(record, valueKey) ? record[valueKey] : undefined;
        const numErr = validateFiniteNumber(
          rawVal,
          `datasets["${dataId}"].data[${i}].${valueKey}`,
          { min: 0 },
        );
        if (numErr) errors.push(`${path}: ${numErr}`);

        if (Object.hasOwn(record, labelKey) && record[labelKey] != null) {
          const lbl = record[labelKey];
          if (typeof lbl !== "string" && typeof lbl !== "number") {
            errors.push(
              `${path}: datasets["${dataId}"].data[${i}].${labelKey} must be a string or number.`,
            );
          }
        }
      }
    }

    if (node.type === "kanban" && dataset && Array.isArray(props.columns)) {
      const titleKey = props.titleKey ?? "title";
      const statusKey = props.statusKey ?? "status";
      const columnKeys = new Set(
        props.columns.map((col) => String(col.key ?? col.id)),
      );

      for (let i = 0; i < dataset.data.length; i += 1) {
        const record = dataset.data[i];
        const titleVal = Object.hasOwn(record, titleKey) ? record[titleKey] : undefined;
        if (typeof titleVal !== "string" || titleVal.trim() === "") {
          errors.push(
            `${path}: datasets["${dataId}"].data[${i}].${titleKey} must be a non-empty string.`,
          );
        }

        const statusVal = Object.hasOwn(record, statusKey)
          ? record[statusKey]
          : undefined;
        if (typeof statusVal !== "string" || !columnKeys.has(statusVal)) {
          errors.push(
            `${path}: datasets["${dataId}"].data[${i}].${statusKey} ("${String(statusVal)}") must match one of the configured Kanban column IDs.`,
          );
        }
      }
    }
  }

  for (const { node, path } of collectedNodes) {
    const props = isPlainObject(node.props) ? node.props : {};
    const dataId = props.dataId;
    if (!dataId || !formsByDataId.has(dataId)) continue;

    const boundForms = formsByDataId.get(dataId);

    for (const { fields } of boundForms) {
      const fieldMap = new Map(fields.map((field) => [field.key, field]));

      if (node.type === "metric") {
        const aggregation = props.aggregation ?? "count";
        if ((aggregation === "sum" || aggregation === "average") && props.field) {
          const matchingField = fieldMap.get(props.field);
          if (!matchingField) {
            errors.push(
              `${path} aggregates field "${props.field}", which is not produced by the connected Form on "${dataId}".`,
            );
          } else if (matchingField.type !== "number") {
            errors.push(
              `${path} requires numeric field "${props.field}", but the connected Form defines it as "${matchingField.type}".`,
            );
          }
        }
      }

      if (node.type === "table" && Array.isArray(props.columns)) {
        for (const col of props.columns) {
          if (col.key !== "id" && !fieldMap.has(col.key)) {
            errors.push(
              `${path} displays column "${col.key}", which is not produced by the connected Form on "${dataId}".`,
            );
          }
        }
      }

      if (node.type === "chart") {
        const labelKey = props.labelKey ?? "label";
        const valueKey = props.valueKey ?? "value";

        if (!fieldMap.has(labelKey)) {
          errors.push(
            `${path} uses labelKey "${labelKey}", which is not produced by the connected Form on "${dataId}".`,
          );
        }
        const valueField = fieldMap.get(valueKey);
        if (!valueField) {
          errors.push(
            `${path} uses valueKey "${valueKey}", which is not produced by the connected Form on "${dataId}".`,
          );
        } else if (valueField.type !== "number") {
          errors.push(
            `${path} requires numeric valueKey "${valueKey}", but the connected Form defines it as "${valueField.type}".`,
          );
        } else if (typeof valueField.min === "number" && valueField.min < 0) {
          errors.push(
            `${path} requires non-negative values for "${valueKey}", but the connected Form allows min ${valueField.min}.`,
          );
        }
      }

      if (node.type === "kanban") {
        const titleKey = props.titleKey ?? "title";
        const statusKey = props.statusKey ?? "status";

        if (!fieldMap.has(titleKey)) {
          errors.push(
            `${path} uses titleKey "${titleKey}", which is not produced by the connected Form on "${dataId}".`,
          );
        }
        const statusField = fieldMap.get(statusKey);
        if (!statusField) {
          errors.push(
            `${path} uses statusKey "${statusKey}", which is not produced by the connected Form on "${dataId}".`,
          );
        } else if (
          statusField.type === "select" &&
          Array.isArray(statusField.options) &&
          Array.isArray(props.columns)
        ) {
          const columnKeys = new Set(
            props.columns.map((col) => String(col.key ?? col.id)),
          );
          for (const option of statusField.options) {
            const optVal =
              typeof option === "object" && option !== null
                ? String(option.value ?? option.label)
                : String(option);
            if (!columnKeys.has(optVal)) {
              errors.push(
                `${path} cannot match Form select option "${optVal}" on "${statusKey}" to any Kanban column.`,
              );
            }
          }
        }
      }
    }
  }
}

export default function validateWorkspace(
  workspace,
  { externalDatasets = null } = {},
) {
  const errors = [];

  if (!isPlainObject(workspace)) {
    return { valid: false, errors: ["Workspace must be a plain object."] };
  }

  scanObjectSafety(workspace, "workspace", errors);

  for (const key of Object.keys(workspace)) {
    if (!ALLOWED_WORKSPACE_KEYS.has(key)) {
      errors.push(`workspace contains unsupported property "${key}".`);
    }
  }

  const titleErr = validateSafeString(workspace.title, "workspace.title", {
    maxLength: 120,
  });
  if (titleErr) errors.push(titleErr);

  const datasetMap = validateDatasets(workspace.datasets, errors);

  if (externalDatasets && isPlainObject(externalDatasets)) {
    for (const [extId, extDataset] of Object.entries(externalDatasets)) {
      if (!datasetMap.has(extId) && isPlainObject(extDataset)) {
        datasetMap.set(extId, extDataset);
      }
    }
  }

  if (!Array.isArray(workspace.windows) || workspace.windows.length === 0) {
    errors.push("workspace.windows must be a non-empty array.");
    return { valid: false, errors };
  }

  if (workspace.windows.length > MAX_WINDOWS) {
    errors.push(`workspace.windows exceeds maximum of ${MAX_WINDOWS} windows.`);
  }

  let totalNodeCount = 0;
  const collectedNodes = [];

  function validateNode(node, path, depth, isWindowRoot) {
    if (!isPlainObject(node)) {
      errors.push(`${path} must be a plain object.`);
      return;
    }

    totalNodeCount += 1;
    if (totalNodeCount > MAX_TOTAL_NODES) {
      if (totalNodeCount === MAX_TOTAL_NODES + 1) {
        errors.push(`Workspace exceeds maximum of ${MAX_TOTAL_NODES} total component nodes.`);
      }
      return;
    }

    if (depth > MAX_NESTING_DEPTH) {
      errors.push(`${path} exceeds maximum nesting depth of ${MAX_NESTING_DEPTH}.`);
      return;
    }

    const allowedKeys = isWindowRoot ? ALLOWED_WINDOW_KEYS : ALLOWED_CHILD_KEYS;
    for (const key of Object.keys(node)) {
      if (!allowedKeys.has(key)) {
        errors.push(`${path} contains unsupported property "${key}".`);
      }
    }

    if (isWindowRoot) {
      const winTitleErr = validateSafeString(node.title, `${path}.title`, {
        maxLength: 120,
      });
      if (winTitleErr) errors.push(winTitleErr);
      validateWindowDimensions(node, path, errors);
    }

    const typeErr = validateSafeString(node.type, `${path}.type`, {
      maxLength: 60,
    });
    if (typeErr) {
      errors.push(typeErr);
      return;
    }

    const registeredComponent = getComponent(node.type);
    const schema = getComponentSchema(node.type);
    if (!registeredComponent || !schema) {
      errors.push(`${path}.type "${node.type}" is not a registered component.`);
      return;
    }

    errors.push(...validateComponentProps(node.type, node.props, path));
    collectedNodes.push({ node, path });

    if (node.children !== undefined) {
      if (!schema.canHaveChildren) {
        errors.push(`${path} (${node.type}) cannot contain children.`);
        return;
      }

      if (!Array.isArray(node.children)) {
        errors.push(`${path}.children must be an array.`);
        return;
      }

      const siblingIds = new Set();
      for (let i = 0; i < node.children.length; i += 1) {
        const child = node.children[i];
        const childPath = `${path}.children[${i}]`;

        if (isPlainObject(child)) {
          const childIdErr = validateSafeString(child.id, `${childPath}.id`, {
            maxLength: 80,
          });
          if (childIdErr) {
            errors.push(childIdErr);
          } else if (siblingIds.has(child.id)) {
            errors.push(
              `${childPath}.id "${child.id}" is duplicated within sibling group.`,
            );
          } else {
            siblingIds.add(child.id);
          }
        }

        validateNode(child, childPath, depth + 1, false);
      }
    }
  }

  const windowsToCheck = workspace.windows.slice(0, MAX_WINDOWS);
  for (let i = 0; i < windowsToCheck.length; i += 1) {
    validateNode(windowsToCheck[i], `windows[${i}]`, 1, true);
  }

  validateSemanticBindings(collectedNodes, datasetMap, errors);

  return {
    valid: errors.length === 0,
    errors,
  };
}
