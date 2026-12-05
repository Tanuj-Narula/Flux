import { useState } from "react";
import useDataStore from "../../stores/useDataStore";

const SUPPORTED_TYPES = new Set(["text", "number", "date", "select"]);

function normalizeFields(fields) {
  if (!Array.isArray(fields)) return [];
  return fields.filter(
    (field) => field != null && typeof field === "object" && field.key,
  );
}

function buildInitialValues(fields) {
  const initial = {};
  for (const field of fields) {
    initial[field.key] = "";
  }
  return initial;
}

function normalizeOptions(options) {
  if (!Array.isArray(options)) return [];
  return options
    .map((option) => {
      if (option != null && typeof option === "object") {
        const value = option.value ?? option.label;
        if (value == null) return null;
        return {
          value: String(value),
          label: String(option.label ?? value),
        };
      }
      if (option == null) return null;
      return { value: String(option), label: String(option) };
    })
    .filter(Boolean);
}

export default function Form({
  dataId,
  fields = [],
  submitLabel = "Submit",
}) {
  const dataset = useDataStore((state) =>
    dataId && Object.hasOwn(state.datasets, dataId)
      ? state.datasets[dataId]
      : undefined,
  );
  const updateDataset = useDataStore((state) => state.updateDataset);

  const safeFields = normalizeFields(fields);
  const [values, setValues] = useState(() => buildInitialValues(safeFields));
  const [errors, setErrors] = useState({});

  const isValidDataset =
    dataset != null &&
    dataset.type === "records" &&
    Array.isArray(dataset.data);

  if (!isValidDataset) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-red-400">
        Form dataset is missing or incompatible.
      </div>
    );
  }

  if (safeFields.length === 0) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-white/40">
        No form fields configured.
      </div>
    );
  }

  function handleChange(key, value) {
    setValues((previous) => ({ ...previous, [key]: value }));
    if (Object.hasOwn(errors, key)) {
      setErrors((previous) => {
        const next = { ...previous };
        delete next[key];
        return next;
      });
    }
  }

  function handleSubmit(event) {
    event.preventDefault();

    const nextErrors = {};
    const record = {};

    for (const field of safeFields) {
      const fieldType = SUPPORTED_TYPES.has(field.type) ? field.type : "text";
      const rawValue = values[field.key] ?? "";
      const trimmed =
        typeof rawValue === "string" ? rawValue.trim() : String(rawValue);

      if (field.required && trimmed === "") {
        nextErrors[field.key] = `${field.label || field.key} is required.`;
        continue;
      }

      if (fieldType === "number") {
        if (trimmed === "") {
          record[field.key] = null;
          continue;
        }
        const parsed = Number(trimmed);
        if (!Number.isFinite(parsed)) {
          nextErrors[field.key] =
            `${field.label || field.key} must be a finite number.`;
          continue;
        }
        if (
          typeof field.min === "number" &&
          Number.isFinite(field.min) &&
          parsed < field.min
        ) {
          nextErrors[field.key] =
            `${field.label || field.key} must be at least ${field.min}.`;
          continue;
        }
        if (
          typeof field.max === "number" &&
          Number.isFinite(field.max) &&
          parsed > field.max
        ) {
          nextErrors[field.key] =
            `${field.label || field.key} must be at most ${field.max}.`;
          continue;
        }
        record[field.key] = parsed;
      } else {
        record[field.key] = trimmed;
      }
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    const newRecord = {
      ...record,
      id: crypto.randomUUID(),
    };

    updateDataset(dataId, (previous) =>
      Array.isArray(previous) ? [...previous, newRecord] : [newRecord],
    );

    setValues(buildInitialValues(safeFields));
    setErrors({});
  }

  return (
    <form
      noValidate
      onSubmit={handleSubmit}
      className="flex flex-col h-full gap-3"
    >
      <div className="flex-1 min-h-0 overflow-auto space-y-3 pr-1">
        {safeFields.map((field) => {
          const fieldType = SUPPORTED_TYPES.has(field.type)
            ? field.type
            : "text";
          const fieldError = Object.hasOwn(errors, field.key)
            ? errors[field.key]
            : null;
          const value = values[field.key] ?? "";
          const options =
            fieldType === "select" ? normalizeOptions(field.options) : [];

          return (
            <div key={field.key} className="flex flex-col gap-1">
              <label
                htmlFor={`form-field-${field.key}`}
                className="text-xs font-medium text-white/70"
              >
                {field.label || field.key}
                {field.required && (
                  <span className="text-red-400 ml-1">*</span>
                )}
              </label>

              {fieldType === "select" ? (
                <select
                  id={`form-field-${field.key}`}
                  value={value}
                  onChange={(event) =>
                    handleChange(field.key, event.target.value)
                  }
                  className="rounded-lg bg-white/5 border border-white/10 px-3 py-2 text-sm text-white outline-none focus:border-white/30"
                >
                  <option value="" className="bg-zinc-900 text-zinc-400">
                    Select {field.label || field.key}...
                  </option>
                  {options.map((option) => (
                    <option
                      key={option.value}
                      value={option.value}
                      className="bg-zinc-900 text-white"
                    >
                      {option.label}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  id={`form-field-${field.key}`}
                  type={fieldType}
                  step={fieldType === "number" ? "any" : undefined}
                  min={
                    fieldType === "number" && typeof field.min === "number"
                      ? field.min
                      : undefined
                  }
                  max={
                    fieldType === "number" && typeof field.max === "number"
                      ? field.max
                      : undefined
                  }
                  value={value}
                  onChange={(event) =>
                    handleChange(field.key, event.target.value)
                  }
                  placeholder={field.label || field.key}
                  className="rounded-lg bg-white/5 border border-white/10 px-3 py-2 text-sm text-white outline-none placeholder:text-white/30 focus:border-white/30"
                />
              )}

              {fieldError && (
                <p className="text-xs text-red-400">{fieldError}</p>
              )}
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-between border-t border-white/10 pt-3">
        <span className="text-xs text-blue-400">Linked</span>

        <button
          type="submit"
          className="rounded-lg bg-blue-600 hover:bg-blue-500 px-4 py-2 text-xs font-medium text-white transition-colors"
        >
          {submitLabel || "Submit"}
        </button>
      </div>
    </form>
  );
}
