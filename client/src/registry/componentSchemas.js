import { componentSpec } from "../../../shared/componentSpec";

const UNSAFE_OBJECT_KEYS = new Set([
  "__proto__",
  "constructor",
  "prototype",
  "dangerouslySetInnerHTML",
  "innerHTML",
  "outerHTML",
]);

const UNSAFE_EXPRESSION_PATTERNS = [
  /^\s*javascript:/i,
  /<\s*script\b/i,
  /\beval\s*\(/i,
  /\bnew\s+Function\s*\(/i,
];

export const TEXT_VARIANTS = ["heading", "subheading", "body", "caption"];
export const METRIC_AGGREGATIONS = ["count", "sum", "average"];
export const FORM_FIELD_TYPES = ["text", "number", "date", "select"];
export const CHART_TYPES = ["bar"];
export const STACK_DIRECTIONS = ["vertical", "horizontal"];
export const DATASET_TYPES = ["notes", "tasks", "records"];

export function isPlainObject(value) {
  if (value == null || typeof value !== "object" || Array.isArray(value)) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

export function isUnsafeKey(key) {
  if (typeof key !== "string") return true;
  if (UNSAFE_OBJECT_KEYS.has(key)) return true;
  return /^on[A-Z]/.test(key);
}

export function hasUnsafeExpression(text) {
  if (typeof text !== "string") return false;
  return UNSAFE_EXPRESSION_PATTERNS.some((pattern) => pattern.test(text));
}

export function validateSafeString(value, label, { maxLength = 2000, allowEmpty = false } = {}) {
  if (typeof value !== "string") {
    return `${label} must be a string.`;
  }
  if (!allowEmpty && value.trim() === "") {
    return `${label} must be a non-empty string.`;
  }
  if (value.length > maxLength) {
    return `${label} exceeds maximum length of ${maxLength}.`;
  }
  if (hasUnsafeExpression(value)) {
    return `${label} contains an unsafe expression.`;
  }
  return null;
}

export function validateFiniteNumber(value, label, { min, max, integer = false } = {}) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return `${label} must be a finite number.`;
  }
  if (integer && !Number.isInteger(value)) {
    return `${label} must be an integer.`;
  }
  if (typeof min === "number" && value < min) {
    return `${label} must be at least ${min}.`;
  }
  if (typeof max === "number" && value > max) {
    return `${label} must be at most ${max}.`;
  }
  return null;
}

export function scanObjectSafety(value, path, errors, depth = 0) {
  if (depth > 10) {
    errors.push(`${path} exceeds maximum object inspection depth.`);
    return;
  }

  if (typeof value === "function" || typeof value === "symbol") {
    errors.push(`${path} contains an executable or unsupported value.`);
    return;
  }

  if (typeof value === "string") {
    if (hasUnsafeExpression(value)) {
      errors.push(`${path} contains an unsafe expression.`);
    }
    return;
  }

  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i += 1) {
      scanObjectSafety(value[i], `${path}[${i}]`, errors, depth + 1);
    }
    return;
  }

  if (value != null && typeof value === "object") {
    if (!isPlainObject(value)) {
      errors.push(`${path} must be a plain object.`);
      return;
    }

    for (const key of Object.keys(value)) {
      if (isUnsafeKey(key)) {
        errors.push(`${path} contains unsafe or disallowed key "${key}".`);
        continue;
      }
      scanObjectSafety(value[key], `${path}.${key}`, errors, depth + 1);
    }
  }
}

function validateSafeRowList(rows, path, { maxRows = 100 } = {}) {
  const errors = [];
  if (!Array.isArray(rows)) {
    return [`${path} must be an array.`];
  }
  if (rows.length > maxRows) {
    return [`${path} exceeds maximum of ${maxRows} rows.`];
  }

  for (let i = 0; i < rows.length; i += 1) {
    const row = rows[i];
    if (!isPlainObject(row)) {
      errors.push(`${path}[${i}] must be a plain object.`);
      continue;
    }
    for (const key of Object.keys(row)) {
      if (isUnsafeKey(key)) {
        errors.push(`${path}[${i}] contains unsafe key "${key}".`);
        continue;
      }
      const val = row[key];
      const isPrimitive =
        val === null ||
        typeof val === "string" ||
        typeof val === "boolean" ||
        (typeof val === "number" && Number.isFinite(val));
      if (!isPrimitive) {
        errors.push(`${path}[${i}].${key} must be a safe primitive value.`);
      } else if (typeof val === "string" && hasUnsafeExpression(val)) {
        errors.push(`${path}[${i}].${key} contains an unsafe expression.`);
      }
    }
  }

  return errors;
}

function validateSelectOptions(options, path) {
  if (!Array.isArray(options) || options.length === 0) {
    return [`${path} must be a non-empty array.`];
  }
  if (options.length > 50) {
    return [`${path} exceeds maximum of 50 options.`];
  }

  const errors = [];
  const seenValues = new Set();

  for (let i = 0; i < options.length; i += 1) {
    const option = options[i];
    if (typeof option === "string") {
      const err = validateSafeString(option, `${path}[${i}]`, { maxLength: 120 });
      if (err) {
        errors.push(err);
      } else if (seenValues.has(option)) {
        errors.push(`${path}[${i}] has duplicate option value "${option}".`);
      } else {
        seenValues.add(option);
      }
    } else if (isPlainObject(option)) {
      for (const k of Object.keys(option)) {
        if (k !== "value" && k !== "label") {
          errors.push(`${path}[${i}] contains unsupported property "${k}".`);
        }
      }
      const rawValue = option.value ?? option.label;
      const rawLabel = option.label ?? option.value;
      const valueErr = validateSafeString(rawValue, `${path}[${i}].value`, {
        maxLength: 120,
      });
      const labelErr = validateSafeString(rawLabel, `${path}[${i}].label`, {
        maxLength: 120,
      });
      if (valueErr) errors.push(valueErr);
      if (labelErr) errors.push(labelErr);
      if (!valueErr) {
        if (seenValues.has(rawValue)) {
          errors.push(`${path}[${i}] has duplicate option value "${rawValue}".`);
        } else {
          seenValues.add(rawValue);
        }
      }
    } else {
      errors.push(`${path}[${i}] must be a string or { value, label } object.`);
    }
  }

  return errors;
}

function validateFormField(field, path, seenKeys) {
  const errors = [];
  if (!isPlainObject(field)) {
    return [`${path} must be an object.`];
  }

  const allowedFieldKeys = new Set([
    "key",
    "label",
    "type",
    "required",
    "options",
    "min",
    "max",
  ]);
  for (const key of Object.keys(field)) {
    if (isUnsafeKey(key) || !allowedFieldKeys.has(key)) {
      errors.push(`${path} contains unsupported field property "${key}".`);
    }
  }

  const keyErr = validateSafeString(field.key, `${path}.key`, { maxLength: 80 });
  if (keyErr) {
    errors.push(keyErr);
  } else if (field.key === "id") {
    errors.push(`${path}.key cannot be "id" because record IDs are system-managed.`);
  } else if (isUnsafeKey(field.key)) {
    errors.push(`${path}.key "${field.key}" is unsafe.`);
  } else if (seenKeys.has(field.key)) {
    errors.push(`${path}.key "${field.key}" is duplicated.`);
  } else {
    seenKeys.add(field.key);
  }

  const labelErr = validateSafeString(field.label, `${path}.label`, {
    maxLength: 120,
  });
  if (labelErr) errors.push(labelErr);

  if (!FORM_FIELD_TYPES.includes(field.type)) {
    errors.push(
      `${path}.type must be one of: ${FORM_FIELD_TYPES.join(", ")}.`,
    );
  }

  if (field.required !== undefined && typeof field.required !== "boolean") {
    errors.push(`${path}.required must be a boolean.`);
  }

  if (field.type === "select") {
    errors.push(...validateSelectOptions(field.options, `${path}.options`));
  } else if (field.options !== undefined) {
    errors.push(`${path}.options is only allowed on select fields.`);
  }

  if (field.min !== undefined) {
    if (field.type !== "number") {
      errors.push(`${path}.min is only allowed on number fields.`);
    } else {
      const minErr = validateFiniteNumber(field.min, `${path}.min`);
      if (minErr) errors.push(minErr);
    }
  }

  if (field.max !== undefined) {
    if (field.type !== "number") {
      errors.push(`${path}.max is only allowed on number fields.`);
    } else {
      const maxErr = validateFiniteNumber(field.max, `${path}.max`);
      if (maxErr) errors.push(maxErr);
    }
  }

  if (
    typeof field.min === "number" &&
    Number.isFinite(field.min) &&
    typeof field.max === "number" &&
    Number.isFinite(field.max) &&
    field.min > field.max
  ) {
    errors.push(`${path}.min cannot exceed ${path}.max.`);
  }

  return errors;
}

function validateTableColumns(columns, path) {
  if (!Array.isArray(columns) || columns.length === 0) {
    return [`${path} must be a non-empty array.`];
  }
  if (columns.length > 20) {
    return [`${path} exceeds maximum of 20 columns.`];
  }

  const errors = [];
  const seenKeys = new Set();

  for (let i = 0; i < columns.length; i += 1) {
    const col = columns[i];
    if (!isPlainObject(col)) {
      errors.push(`${path}[${i}] must be an object.`);
      continue;
    }
    for (const prop of Object.keys(col)) {
      if (prop !== "key" && prop !== "label") {
        errors.push(`${path}[${i}] contains unsupported property "${prop}".`);
      }
    }
    const keyErr = validateSafeString(col.key, `${path}[${i}].key`, {
      maxLength: 80,
    });
    if (keyErr) {
      errors.push(keyErr);
    } else if (isUnsafeKey(col.key)) {
      errors.push(`${path}[${i}].key "${col.key}" is unsafe.`);
    } else if (seenKeys.has(col.key)) {
      errors.push(`${path}[${i}].key "${col.key}" is duplicated.`);
    } else {
      seenKeys.add(col.key);
    }

    const labelErr = validateSafeString(col.label, `${path}[${i}].label`, {
      maxLength: 120,
    });
    if (labelErr) errors.push(labelErr);
  }

  return errors;
}

function validateKanbanColumns(columns, path) {
  if (!Array.isArray(columns) || columns.length === 0) {
    return [`${path} must be a non-empty array.`];
  }
  if (columns.length > 12) {
    return [`${path} exceeds maximum of 12 columns.`];
  }

  const errors = [];
  const seenIds = new Set();

  for (let i = 0; i < columns.length; i += 1) {
    const col = columns[i];
    if (!isPlainObject(col)) {
      errors.push(`${path}[${i}] must be an object.`);
      continue;
    }
    for (const prop of Object.keys(col)) {
      if (prop !== "id" && prop !== "key" && prop !== "label") {
        errors.push(`${path}[${i}] contains unsupported property "${prop}".`);
      }
    }
    const colKey = col.key ?? col.id;
    const keyErr = validateSafeString(colKey, `${path}[${i}].id`, {
      maxLength: 80,
    });
    if (keyErr) {
      errors.push(keyErr);
    } else if (seenIds.has(colKey)) {
      errors.push(`${path}[${i}] has duplicate column id "${colKey}".`);
    } else {
      seenIds.add(colKey);
    }

    const labelErr = validateSafeString(col.label, `${path}[${i}].label`, {
      maxLength: 120,
    });
    if (labelErr) errors.push(labelErr);
  }

  return errors;
}

const notesLikeSchema = {
  canHaveChildren: false,
  acceptedDatasetTypes: ["notes"],
  allowedProps: ["initialContent", "dataId"],
  requiredProps: [],
  validateProps: (props, path) => {
    const errors = [];
    if (props.initialContent !== undefined) {
      const err = validateSafeString(props.initialContent, `${path}.initialContent`, {
        maxLength: 10000,
        allowEmpty: true,
      });
      if (err) errors.push(err);
    }
    if (props.dataId !== undefined) {
      const err = validateSafeString(props.dataId, `${path}.dataId`, {
        maxLength: 100,
      });
      if (err) errors.push(err);
    }
    return errors;
  },
};

const tasksLikeSchema = {
  canHaveChildren: false,
  acceptedDatasetTypes: ["tasks"],
  allowedProps: ["initialTasks", "dataId"],
  requiredProps: [],
  validateProps: (props, path) => {
    const errors = [];
    if (props.initialTasks !== undefined) {
      if (!Array.isArray(props.initialTasks)) {
        errors.push(`${path}.initialTasks must be an array of strings.`);
      } else if (props.initialTasks.length > 50) {
        errors.push(`${path}.initialTasks exceeds maximum of 50 tasks.`);
      } else {
        for (let i = 0; i < props.initialTasks.length; i += 1) {
          const err = validateSafeString(
            props.initialTasks[i],
            `${path}.initialTasks[${i}]`,
            { maxLength: 300 },
          );
          if (err) errors.push(err);
        }
      }
    }
    if (props.dataId !== undefined) {
      const err = validateSafeString(props.dataId, `${path}.dataId`, {
        maxLength: 100,
      });
      if (err) errors.push(err);
    }
    return errors;
  },
};

const componentSchemas = {
  text: {
    ...componentSpec.text,
    validateProps: (props, path) => {
      const errors = [];
      const contentErr = validateSafeString(props.content, `${path}.content`, {
        maxLength: 2000,
        allowEmpty: true,
      });
      if (contentErr) errors.push(contentErr);

      if (props.variant !== undefined && !TEXT_VARIANTS.includes(props.variant)) {
        errors.push(
          `${path}.variant must be one of: ${TEXT_VARIANTS.join(", ")}.`,
        );
      }
      return errors;
    },
  },

  metric: {
    canHaveChildren: false,
    acceptedDatasetTypes: ["records"],
    allowedProps: [
      "label",
      "value",
      "prefix",
      "suffix",
      "dataId",
      "field",
      "aggregation",
      "filterField",
      "filterValue",
    ],
    requiredProps: [],
    validateProps: (props, path) => {
      const errors = [];
      if (props.label !== undefined) {
        const err = validateSafeString(props.label, `${path}.label`, {
          maxLength: 120,
          allowEmpty: true,
        });
        if (err) errors.push(err);
      }
      if (props.prefix !== undefined) {
        const err = validateSafeString(props.prefix, `${path}.prefix`, {
          maxLength: 20,
          allowEmpty: true,
        });
        if (err) errors.push(err);
      }
      if (props.suffix !== undefined) {
        const err = validateSafeString(props.suffix, `${path}.suffix`, {
          maxLength: 20,
          allowEmpty: true,
        });
        if (err) errors.push(err);
      }

      const aggregation = props.aggregation ?? "count";
      if (!METRIC_AGGREGATIONS.includes(aggregation)) {
        errors.push(
          `${path}.aggregation must be one of: ${METRIC_AGGREGATIONS.join(", ")}.`,
        );
      }

      if (props.dataId !== undefined) {
        const idErr = validateSafeString(props.dataId, `${path}.dataId`, {
          maxLength: 100,
        });
        if (idErr) errors.push(idErr);

        if (
          (aggregation === "sum" || aggregation === "average") &&
          props.field === undefined
        ) {
          errors.push(
            `${path}.field is required for "${aggregation}" aggregation.`,
          );
        }
      } else if (props.value === undefined) {
        errors.push(`${path} requires either dataId or a static numeric value.`);
      }

      if (props.value !== undefined) {
        const valErr = validateFiniteNumber(props.value, `${path}.value`);
        if (valErr) errors.push(valErr);
      }

      if (props.field !== undefined) {
        const fieldErr = validateSafeString(props.field, `${path}.field`, {
          maxLength: 80,
        });
        if (fieldErr) {
          errors.push(fieldErr);
        } else if (isUnsafeKey(props.field)) {
          errors.push(`${path}.field "${props.field}" is unsafe.`);
        }
      }

      return errors;
    },
  },

  table: {
    canHaveChildren: false,
    acceptedDatasetTypes: ["records"],
    allowedProps: [
      "columns",
      "rows",
      "dataId",
      "sortBy",
      "sortOrder",
      "filterField",
      "filterValue",
    ],
    requiredProps: ["columns"],
    validateProps: (props, path) => {
      const errors = [];
      errors.push(...validateTableColumns(props.columns, `${path}.columns`));

      if (props.dataId !== undefined) {
        const err = validateSafeString(props.dataId, `${path}.dataId`, {
          maxLength: 100,
        });
        if (err) errors.push(err);
      }

      if (props.filterField !== undefined) {
        const err = validateSafeString(props.filterField, `${path}.filterField`, {
          maxLength: 80,
        });
        if (err) errors.push(err);
        else if (isUnsafeKey(props.filterField)) {
          errors.push(`${path}.filterField "${props.filterField}" is unsafe.`);
        }
      }

      if (props.filterValue !== undefined) {
        const v = props.filterValue;
        const ok =
          v === null ||
          typeof v === "string" ||
          typeof v === "boolean" ||
          (typeof v === "number" && Number.isFinite(v));
        if (!ok) {
          errors.push(`${path}.filterValue must be a safe primitive value.`);
        }
      }

      if (props.rows !== undefined) {
        errors.push(...validateSafeRowList(props.rows, `${path}.rows`));
      }

      return errors;
    },
  },

  editor: notesLikeSchema,
  notes: notesLikeSchema,
  checklist: tasksLikeSchema,
  tasks: tasksLikeSchema,

  form: {
    canHaveChildren: false,
    acceptedDatasetTypes: ["records"],
    allowedProps: ["dataId", "fields", "submitLabel"],
    requiredProps: ["dataId", "fields"],
    validateProps: (props, path) => {
      const errors = [];
      const idErr = validateSafeString(props.dataId, `${path}.dataId`, {
        maxLength: 100,
      });
      if (idErr) errors.push(idErr);

      if (props.submitLabel !== undefined) {
        const labelErr = validateSafeString(
          props.submitLabel,
          `${path}.submitLabel`,
          { maxLength: 60 },
        );
        if (labelErr) errors.push(labelErr);
      }

      if (!Array.isArray(props.fields) || props.fields.length === 0) {
        errors.push(`${path}.fields must be a non-empty array.`);
      } else if (props.fields.length > 20) {
        errors.push(`${path}.fields exceeds maximum of 20 fields.`);
      } else {
        const seenKeys = new Set();
        for (let i = 0; i < props.fields.length; i += 1) {
          errors.push(
            ...validateFormField(props.fields[i], `${path}.fields[${i}]`, seenKeys),
          );
        }
      }

      return errors;
    },
  },

  chart: {
    canHaveChildren: false,
    acceptedDatasetTypes: ["records"],
    allowedProps: [
      "dataId",
      "rows",
      "chartType",
      "labelKey",
      "valueKey",
      "title",
      "groupBy",
    ],
    requiredProps: [],
    validateProps: (props, path) => {
      const errors = [];
      const chartType = props.chartType ?? "bar";
      if (!CHART_TYPES.includes(chartType)) {
        errors.push(
          `${path}.chartType must be one of: ${CHART_TYPES.join(", ")}.`,
        );
      }

      if (props.title !== undefined) {
        const err = validateSafeString(props.title, `${path}.title`, {
          maxLength: 120,
          allowEmpty: true,
        });
        if (err) errors.push(err);
      }

      const labelKey = props.labelKey ?? "label";
      const labelErr = validateSafeString(labelKey, `${path}.labelKey`, {
        maxLength: 80,
      });
      if (labelErr) {
        errors.push(labelErr);
      } else if (isUnsafeKey(labelKey)) {
        errors.push(`${path}.labelKey "${labelKey}" is unsafe.`);
      }

      const valueKey = props.valueKey ?? "value";
      const valueErr = validateSafeString(valueKey, `${path}.valueKey`, {
        maxLength: 80,
      });
      if (valueErr) {
        errors.push(valueErr);
      } else if (isUnsafeKey(valueKey)) {
        errors.push(`${path}.valueKey "${valueKey}" is unsafe.`);
      }

      if (props.dataId !== undefined) {
        const err = validateSafeString(props.dataId, `${path}.dataId`, {
          maxLength: 100,
        });
        if (err) errors.push(err);
      }

      if (props.rows !== undefined) {
        const rowErrors = validateSafeRowList(props.rows, `${path}.rows`);
        errors.push(...rowErrors);
        if (rowErrors.length === 0) {
          for (let i = 0; i < props.rows.length; i += 1) {
            const row = props.rows[i];
            const val = Object.hasOwn(row, valueKey) ? row[valueKey] : undefined;
            const numErr = validateFiniteNumber(
              val,
              `${path}.rows[${i}].${valueKey}`,
              { min: 0 },
            );
            if (numErr) errors.push(numErr);

            if (Object.hasOwn(row, labelKey) && row[labelKey] != null) {
              const lbl = row[labelKey];
              if (typeof lbl !== "string" && typeof lbl !== "number") {
                errors.push(
                  `${path}.rows[${i}].${labelKey} must be a string or number.`,
                );
              }
            }
          }
        }
      }

      return errors;
    },
  },

  progress: {
    canHaveChildren: false,
    acceptedDatasetTypes: ["tasks"],
    allowedProps: ["label", "value", "max", "dataId"],
    requiredProps: [],
    validateProps: (props, path) => {
      const errors = [];
      if (props.label !== undefined) {
        const err = validateSafeString(props.label, `${path}.label`, {
          maxLength: 120,
          allowEmpty: true,
        });
        if (err) errors.push(err);
      }
      if (props.value !== undefined) {
        const err = validateFiniteNumber(props.value, `${path}.value`, {
          min: 0,
        });
        if (err) errors.push(err);
      }
      if (props.max !== undefined) {
        const err = validateFiniteNumber(props.max, `${path}.max`);
        if (err) {
          errors.push(err);
        } else if (props.max <= 0) {
          errors.push(`${path}.max must be greater than 0.`);
        }
      }
      if (props.dataId !== undefined) {
        const err = validateSafeString(props.dataId, `${path}.dataId`, {
          maxLength: 100,
        });
        if (err) errors.push(err);
      }
      return errors;
    },
  },

  kanban: {
    canHaveChildren: false,
    acceptedDatasetTypes: ["records"],
    allowedProps: ["dataId", "columns", "titleKey", "statusKey"],
    requiredProps: ["dataId", "columns"],
    validateProps: (props, path) => {
      const errors = [];
      const idErr = validateSafeString(props.dataId, `${path}.dataId`, {
        maxLength: 100,
      });
      if (idErr) errors.push(idErr);

      errors.push(...validateKanbanColumns(props.columns, `${path}.columns`));

      if (props.titleKey !== undefined) {
        const err = validateSafeString(props.titleKey, `${path}.titleKey`, {
          maxLength: 80,
        });
        if (err) errors.push(err);
        else if (isUnsafeKey(props.titleKey)) {
          errors.push(`${path}.titleKey "${props.titleKey}" is unsafe.`);
        }
      }

      if (props.statusKey !== undefined) {
        const err = validateSafeString(props.statusKey, `${path}.statusKey`, {
          maxLength: 80,
        });
        if (err) errors.push(err);
        else if (isUnsafeKey(props.statusKey)) {
          errors.push(`${path}.statusKey "${props.statusKey}" is unsafe.`);
        }
      }

      return errors;
    },
  },

  stack: {
    canHaveChildren: true,
    acceptedDatasetTypes: [],
    allowedProps: ["direction", "gap"],
    requiredProps: [],
    validateProps: (props, path) => {
      const errors = [];
      if (
        props.direction !== undefined &&
        !STACK_DIRECTIONS.includes(props.direction)
      ) {
        errors.push(
          `${path}.direction must be one of: ${STACK_DIRECTIONS.join(", ")}.`,
        );
      }
      if (props.gap !== undefined) {
        const err = validateFiniteNumber(props.gap, `${path}.gap`, {
          min: 0,
          max: 32,
        });
        if (err) errors.push(err);
      }
      return errors;
    },
  },

  grid: {
    canHaveChildren: true,
    acceptedDatasetTypes: [],
    allowedProps: ["columns", "gap"],
    requiredProps: [],
    validateProps: (props, path) => {
      const errors = [];
      if (props.columns !== undefined) {
        const err = validateFiniteNumber(props.columns, `${path}.columns`, {
          min: 1,
          max: 4,
          integer: true,
        });
        if (err) errors.push(err);
      }
      if (props.gap !== undefined) {
        const err = validateFiniteNumber(props.gap, `${path}.gap`, {
          min: 0,
          max: 32,
        });
        if (err) errors.push(err);
      }
      return errors;
    },
  },

  calculator: {
    canHaveChildren: false,
    acceptedDatasetTypes: [],
    allowedProps: [],
    requiredProps: [],
    validateProps: () => [],
  },
};

export function getComponentSchema(type) {
  return typeof type === "string" && Object.hasOwn(componentSchemas, type)
    ? componentSchemas[type]
    : null;
}

export function validateComponentProps(type, props, path) {
  const schema = getComponentSchema(type);
  if (!schema) {
    return [`${path} uses unsupported component type "${String(type)}".`];
  }

  const resolvedProps = props === undefined ? {} : props;
  if (!isPlainObject(resolvedProps)) {
    return [`${path}.props must be a plain object.`];
  }

  const errors = [];
  scanObjectSafety(resolvedProps, `${path}.props`, errors);

  const allowedSet = new Set(schema.allowedProps);
  for (const key of Object.keys(resolvedProps)) {
    if (key === "children") {
      errors.push(`${path}.props cannot contain "children".`);
      continue;
    }
    if (!allowedSet.has(key)) {
      errors.push(
        `${path}.props contains unsupported property "${key}" for "${type}".`,
      );
    }
  }

  for (const reqKey of schema.requiredProps) {
    if (
      !Object.hasOwn(resolvedProps, reqKey) ||
      resolvedProps[reqKey] === undefined
    ) {
      errors.push(
        `${path}.props is missing required property "${reqKey}" for "${type}".`,
      );
    }
  }

  if (errors.length === 0) {
    errors.push(...schema.validateProps(resolvedProps, `${path}.props`));
  }

  return errors;
}

export default componentSchemas;
