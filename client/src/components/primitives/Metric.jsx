import useDataStore from "../../stores/useDataStore";

function extractFiniteNumbers(records, field) {
  const numbers = [];

  for (const item of records) {
    const raw = field
      ? item != null && typeof item === "object" && Object.hasOwn(item, field)
        ? item[field]
        : undefined
      : item;

    if (typeof raw === "number" && Number.isFinite(raw)) {
      numbers.push(raw);
    } else if (typeof raw === "string" && raw.trim() !== "") {
      const parsed = Number(raw);
      if (Number.isFinite(parsed)) {
        numbers.push(parsed);
      }
    }
  }

  return numbers;
}

function computeMetricValue(records, field, aggregation) {
  if (aggregation === "count") {
    return field
      ? extractFiniteNumbers(records, field).length
      : records.length;
  }

  const numericValues = extractFiniteNumbers(records, field);

  if (aggregation === "sum") {
    return numericValues.reduce((total, num) => total + num, 0);
  }

  if (aggregation === "average") {
    if (numericValues.length === 0) return 0;
    const avg =
      numericValues.reduce((total, num) => total + num, 0) /
      numericValues.length;
    return Number.isInteger(avg) ? avg : Number(avg.toFixed(2));
  }

  return null;
}

export default function Metric({
  label = "",
  value,
  prefix = "",
  suffix = "",
  dataId,
  field,
  aggregation = "count",
  filterField,
  filterValue,
}) {
  const isBound = dataId != null && dataId !== "";

  const dataset = useDataStore((state) =>
    isBound && Object.hasOwn(state.datasets, dataId)
      ? state.datasets[dataId]
      : undefined,
  );

  const isValidDataset = !isBound || (dataset != null && Array.isArray(dataset.data));

  let displayValue = null;
  if (!isBound) {
    displayValue =
      value !== undefined && value !== null && value !== "" ? value : null;
  } else if (isValidDataset) {
    const filteredRecords =
      filterField && filterValue !== undefined
        ? dataset.data.filter(
            (item) =>
              item != null &&
              typeof item === "object" &&
              item[filterField] === filterValue,
          )
        : dataset.data;
    displayValue = computeMetricValue(filteredRecords, field, aggregation);
  }

  return (
    <div className="flex flex-col justify-between h-full rounded-xl bg-white/5 border border-white/10 p-4 gap-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-white/50 truncate">
          {label || "Metric"}
        </span>

        {isBound && (
          <span
            className={`text-xs shrink-0 ${
              isValidDataset ? "text-blue-400" : "text-red-400"
            }`}
          >
            {isValidDataset ? "Linked" : "Missing dataset"}
          </span>
        )}
      </div>

      <div className="text-3xl font-semibold tracking-tight text-white">
        {displayValue != null ? `${prefix}${displayValue}${suffix}` : "—"}
      </div>

      <div className="text-xs text-white/40">
        {!isValidDataset
          ? "Dataset is missing or incompatible."
          : isBound
            ? `${aggregation}${field ? ` of ${field}` : ""} (${dataset.data.length} ${dataset.data.length === 1 ? "record" : "records"})`
            : "Static"}
      </div>
    </div>
  );
}
