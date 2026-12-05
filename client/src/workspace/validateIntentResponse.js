import {
  hasUnsafeExpression,
  isPlainObject,
  isUnsafeKey,
  scanObjectSafety,
  validateComponentProps,
  validateSafeString,
} from "../registry/componentSchemas";
import validateWorkspace from "./validateWorkspace";

const VALID_ACTIONS = new Set(["create", "adapt", "query", "collect_data"]);

function validateSampleRecords(sampleRecords, fields) {
  const errors = [];
  if (sampleRecords === undefined) return errors;

  if (!Array.isArray(sampleRecords)) {
    return ["collect_data.sampleRecords must be an array."];
  }
  if (sampleRecords.length > 10) {
    return ["collect_data.sampleRecords exceeds maximum of 10 sample records."];
  }

  const fieldMap = new Map(
    (Array.isArray(fields) ? fields : []).map((f) => [f.key, f]),
  );

  for (let i = 0; i < sampleRecords.length; i += 1) {
    const rec = sampleRecords[i];
    if (!isPlainObject(rec)) {
      errors.push(`collect_data.sampleRecords[${i}] must be a plain object.`);
      continue;
    }

    for (const key of Object.keys(rec)) {
      if (isUnsafeKey(key)) {
        errors.push(`collect_data.sampleRecords[${i}] contains unsafe key "${key}".`);
        continue;
      }
      const field = fieldMap.get(key);
      if (!field) {
        errors.push(
          `collect_data.sampleRecords[${i}].${key} does not match any Form field.`,
        );
        continue;
      }
      const val = rec[key];
      if (field.type === "number") {
        if (val !== null && (typeof val !== "number" || !Number.isFinite(val))) {
          errors.push(
            `collect_data.sampleRecords[${i}].${key} must be a finite number.`,
          );
        }
      } else if (typeof val !== "string" || hasUnsafeExpression(val)) {
        errors.push(
          `collect_data.sampleRecords[${i}].${key} must be a safe string.`,
        );
      }
    }
  }

  return errors;
}

export function validateCollectDataResponse(payload, existingDatasets = {}) {
  const errors = [];
  if (!isPlainObject(payload)) {
    return { valid: false, errors: ["collect_data payload must be an object."] };
  }

  scanObjectSafety(payload, "collect_data", errors);

  const intentErr = validateSafeString(payload.intent, "collect_data.intent", {
    maxLength: 200,
  });
  if (intentErr) errors.push(intentErr);

  const expErr = validateSafeString(
    payload.explanation,
    "collect_data.explanation",
    { maxLength: 600 },
  );
  if (expErr) errors.push(expErr);

  const followUpErr = validateSafeString(
    payload.followUpIntent,
    "collect_data.followUpIntent",
    { maxLength: 400 },
  );
  if (followUpErr) errors.push(followUpErr);

  if (!isPlainObject(payload.dataset)) {
    errors.push("collect_data.dataset must be an object.");
  } else {
    const ds = payload.dataset;
    if (ds.mode === "reuse") {
      const idErr = validateSafeString(
        ds.existingDatasetId,
        "collect_data.dataset.existingDatasetId",
        { maxLength: 100 },
      );
      if (idErr) {
        errors.push(idErr);
      } else {
        const target = Object.hasOwn(existingDatasets, ds.existingDatasetId)
          ? existingDatasets[ds.existingDatasetId]
          : null;
        if (!target) {
          errors.push(
            `collect_data.dataset.existingDatasetId "${ds.existingDatasetId}" does not exist.`,
          );
        } else if (target.type !== "records") {
          errors.push(
            `collect_data can only reuse "records" datasets (got "${target.type}").`,
          );
        }
      }
    } else if (ds.mode === "create") {
      if (ds.type !== "records") {
        errors.push('collect_data.dataset.type must be "records".');
      }
      if (
        ds.data !== undefined &&
        (!Array.isArray(ds.data) || ds.data.length !== 0)
      ) {
        errors.push(
          "collect_data.dataset.data must be an empty array [] (never fabricate user records).",
        );
      }
    } else {
      errors.push('collect_data.dataset.mode must be "create" or "reuse".');
    }
  }

  if (!isPlainObject(payload.form)) {
    errors.push("collect_data.form must be an object.");
  } else {
    if (payload.form.title !== undefined) {
      const titleErr = validateSafeString(
        payload.form.title,
        "collect_data.form.title",
        { maxLength: 120 },
      );
      if (titleErr) errors.push(titleErr);
    }

    errors.push(
      ...validateComponentProps(
        "form",
        {
          dataId: "__pending__",
          submitLabel: payload.form.submitLabel,
          fields: payload.form.fields,
        },
        "collect_data.form",
      ),
    );

    errors.push(
      ...validateSampleRecords(payload.sampleRecords, payload.form.fields),
    );
  }

  if (payload.partialInfo !== undefined && payload.partialInfo !== null) {
    if (!isPlainObject(payload.partialInfo)) {
      errors.push("collect_data.partialInfo must be an object.");
    } else if (
      payload.partialInfo.limitation != null &&
      typeof payload.partialInfo.limitation !== "string"
    ) {
      errors.push("collect_data.partialInfo.limitation must be a string.");
    }
  }

  return { valid: errors.length === 0, errors };
}

const VALID_DENSITIES = new Set(["comfortable", "compact", "focused"]);

export function validateAdaptResponse(payload, existingDatasets = {}) {
  const errors = [];
  if (!isPlainObject(payload)) {
    return { valid: false, errors: ["adapt payload must be an object."] };
  }

  scanObjectSafety(payload, "adapt", errors);

  const expErr = validateSafeString(payload.explanation, "adapt.explanation", {
    maxLength: 600,
  });
  if (expErr) errors.push(expErr);

  const hasOperations = payload.operations !== undefined;
  const hasProposal = payload.proposal !== undefined;

  if (!hasOperations && !hasProposal) {
    return {
      valid: false,
      errors: [...errors, "adapt must include operations or proposal."],
    };
  }

  if (hasOperations) {
    if (!Array.isArray(payload.operations) || payload.operations.length === 0) {
      errors.push("adapt.operations must be a non-empty array.");
    } else {
      for (let i = 0; i < payload.operations.length; i += 1) {
        const op = payload.operations[i];
        if (!isPlainObject(op) || op.type !== "set_density") {
          errors.push(
            `adapt.operations[${i}].type must be "set_density".`,
          );
          continue;
        }
        if (!VALID_DENSITIES.has(op.density)) {
          errors.push(
            `adapt.operations[${i}].density must be one of: comfortable, compact, focused.`,
          );
        }
      }
    }
  }

  if (hasProposal) {
    if (!isPlainObject(payload.proposal)) {
      return {
        valid: false,
        errors: [...errors, "adapt.proposal must be an object."],
      };
    }

    const workspaceShape = {
      title: payload.proposal.title,
      datasets: Array.isArray(payload.proposal.newDatasets)
        ? payload.proposal.newDatasets
        : [],
      windows: payload.proposal.windows,
    };

    if (
      payload.proposal.newDatasets !== undefined &&
      !Array.isArray(payload.proposal.newDatasets)
    ) {
      errors.push("adapt.proposal.newDatasets must be an array.");
    }

    const wsValidation = validateWorkspace(workspaceShape, {
      externalDatasets: existingDatasets,
    });
    errors.push(...wsValidation.errors);
  }

  return { valid: errors.length === 0, errors };
}

export default function validateIntentResponse(response, existingDatasets = {}) {
  if (!isPlainObject(response) || !VALID_ACTIONS.has(response.action)) {
    return {
      valid: false,
      errors: [`Unsupported intent action "${String(response?.action)}".`],
    };
  }

  if (response.action === "create") {
    const errors = [];
    if (response.explanation !== undefined) {
      const expErr = validateSafeString(
        response.explanation,
        "create.explanation",
        { maxLength: 600, allowEmpty: true },
      );
      if (expErr) errors.push(expErr);
    }
    const wsValidation = validateWorkspace(response.workspace);
    errors.push(...wsValidation.errors);
    return { valid: errors.length === 0, errors };
  }

  if (response.action === "collect_data") {
    return validateCollectDataResponse(response, existingDatasets);
  }

  if (response.action === "adapt") {
    return validateAdaptResponse(response, existingDatasets);
  }

  if (response.action === "query") {
    const errors = [];
    const ansErr = validateSafeString(response.answer, "query.answer", {
      maxLength: 2000,
    });
    if (ansErr) errors.push(ansErr);
    if (response.explanation !== undefined) {
      const expErr = validateSafeString(
        response.explanation,
        "query.explanation",
        { maxLength: 600, allowEmpty: true },
      );
      if (expErr) errors.push(expErr);
    }
    return { valid: errors.length === 0, errors };
  }

  return { valid: false, errors: ["Invalid intent response."] };
}
