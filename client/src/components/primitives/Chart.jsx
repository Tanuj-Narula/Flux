import useDataStore from "../../stores/useDataStore";

function parseFiniteNumber(raw) {
  if (typeof raw === "number" && Number.isFinite(raw)) {
    return raw;
  }
  if (typeof raw === "string" && raw.trim() !== "") {
    const parsed = Number(raw);
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }
  return null;
}

export default function Chart({
  dataId,
  rows = [],
  chartType = "bar",
  labelKey = "label",
  valueKey = "value",
  title = "",
  groupBy = false,
}) {
  const isBound = dataId != null && dataId !== "";

  const dataset = useDataStore((state) =>
    isBound && Object.hasOwn(state.datasets, dataId)
      ? state.datasets[dataId]
      : undefined,
  );

  if (chartType !== "bar") {
    return (
      <div className="flex h-full items-center justify-center text-sm text-white/50">
        Unsupported chart type "{String(chartType)}".
      </div>
    );
  }

  const isValidDataset =
    !isBound || (dataset != null && Array.isArray(dataset.data));

  if (!isValidDataset) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-red-400">
        Chart dataset is missing or incompatible.
      </div>
    );
  }

  const rawSourceRows = isBound
    ? dataset.data
    : Array.isArray(rows)
      ? rows
      : [];

  let sourceRows = rawSourceRows;
  if (groupBy) {
    const grouped = new Map();
    for (const row of rawSourceRows) {
      if (!row || typeof row !== "object") continue;
      const key =
        row[labelKey] != null && String(row[labelKey]).trim() !== ""
          ? String(row[labelKey])
          : "Other";
      const val = parseFiniteNumber(row[valueKey]);
      const add = val !== null && val >= 0 ? val : 1;
      grouped.set(key, (grouped.get(key) ?? 0) + add);
    }
    sourceRows = [...grouped.entries()].map(([lbl, val], idx) => ({
      id: `grp-${idx}`,
      [labelKey]: lbl,
      [valueKey]: val,
    }));
  }

  const items = sourceRows.map((row, index) => {
    const hasObjectRow = row != null && typeof row === "object";
    const rawLabel =
      hasObjectRow && Object.hasOwn(row, labelKey) ? row[labelKey] : undefined;
    const label =
      rawLabel != null && String(rawLabel).trim() !== ""
        ? String(rawLabel)
        : `Item ${index + 1}`;

    const rawValue =
      hasObjectRow && Object.hasOwn(row, valueKey) ? row[valueKey] : undefined;
    const parsedValue = parseFiniteNumber(rawValue);
    const isInvalid = parsedValue === null;
    const isNegative = !isInvalid && parsedValue < 0;

    return {
      id: hasObjectRow && row.id != null ? row.id : index,
      label,
      barValue: isInvalid || isNegative ? 0 : parsedValue,
      displayValue: isInvalid ? "Invalid" : String(parsedValue),
      isInvalid,
      isNegative,
    };
  });

  const maxValue = items.reduce(
    (max, item) => (item.barValue > max ? item.barValue : max),
    0,
  );

  return (
    <div className="flex flex-col h-full gap-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-medium text-white truncate">
          {title || "Chart"}
        </h3>

        <span className={`text-xs ${isBound ? "text-blue-400" : "text-white/40"}`}>
          {isBound ? "Linked" : "Static"}
        </span>
      </div>

      <div className="flex-1 min-h-0 overflow-auto rounded-xl border border-white/10 bg-white/5 p-3">
        {items.length === 0 ? (
          <div className="flex h-full min-h-24 items-center justify-center text-xs text-white/40">
            No data to display.
          </div>
        ) : (
          <div className="space-y-3">
            {items.map((item) => {
              const widthPercent =
                maxValue > 0
                  ? Math.min(100, Math.max(0, (item.barValue / maxValue) * 100))
                  : 0;

              return (
                <div key={item.id} className="space-y-1">
                  <div className="flex items-center justify-between gap-3 text-xs">
                    <span className="text-zinc-200 truncate">{item.label}</span>

                    <span
                      className={
                        item.isInvalid || item.isNegative
                          ? "text-amber-400 shrink-0"
                          : "text-white/60 shrink-0"
                      }
                    >
                      {item.displayValue}
                    </span>
                  </div>

                  <div className="h-2.5 w-full rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-blue-500 transition-all duration-300"
                      style={{ width: `${widthPercent}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="flex justify-between border-t border-white/10 pt-2 text-xs text-white/40">
        <span>
          {items.length} {items.length === 1 ? "item" : "items"}
        </span>

        <span>Bar chart</span>
      </div>
    </div>
  );
}
