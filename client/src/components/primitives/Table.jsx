import useDataStore from "../../stores/useDataStore";

export default function Table({
  columns = [],
  rows = [],
  dataId,
  sortBy,
  sortOrder = "asc",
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

  if (!isValidDataset) {
    return (
      <p className="text-sm text-red-400">
        Table dataset is missing or incompatible.
      </p>
    );
  }

  const safeColumns = Array.isArray(columns)
    ? columns.filter((col) => col != null && col.key)
    : [];

  if (safeColumns.length === 0) {
    return (
      <p className="text-sm text-white/40">No columns configured.</p>
    );
  }

  const rawRows = isBound
    ? dataset.data
    : Array.isArray(rows)
      ? rows
      : [];

  const filteredRows =
    filterField && filterValue !== undefined
      ? rawRows.filter(
          (row) =>
            row != null &&
            typeof row === "object" &&
            row[filterField] === filterValue,
        )
      : rawRows;

  const activeRows = sortBy
    ? [...filteredRows].sort((a, b) => {
        const av = a?.[sortBy] ?? "";
        const bv = b?.[sortBy] ?? "";
        const cmp =
          typeof av === "number" && typeof bv === "number"
            ? av - bv
            : String(av).localeCompare(String(bv));
        return sortOrder === "desc" ? -cmp : cmp;
      })
    : rawRows;

  return (
    <div className="flex flex-col h-full gap-3">
      <div className="flex-1 min-h-0 overflow-auto rounded-xl border border-white/10 bg-white/5">
        <table className="w-full text-left text-sm border-collapse">
          <thead className="border-b border-white/10 bg-white/5">
            <tr>
              {safeColumns.map((col) => (
                <th
                  key={col.key}
                  className="px-3 py-2 text-xs font-medium text-white/60"
                >
                  {col.label ?? col.key}
                </th>
              ))}
            </tr>
          </thead>

          <tbody className="divide-y divide-white/5">
            {activeRows.length === 0 ? (
              <tr>
                <td
                  colSpan={safeColumns.length}
                  className="px-3 py-6 text-center text-xs text-white/40"
                >
                  No records to display.
                </td>
              </tr>
            ) : (
              activeRows.map((row, rowIndex) => (
                <tr
                  key={row?.id ?? rowIndex}
                  className="hover:bg-white/5 transition-colors"
                >
                  {safeColumns.map((col) => {
                    const raw =
                      row != null &&
                      typeof row === "object" &&
                      Object.hasOwn(row, col.key)
                        ? row[col.key]
                        : undefined;
                    const cellValue =
                      raw != null && raw !== "" ? String(raw) : "—";

                    return (
                      <td
                        key={col.key}
                        className="px-3 py-2 text-zinc-200"
                      >
                        {cellValue}
                      </td>
                    );
                  })}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="flex justify-between border-t border-white/10 pt-2 text-xs text-white/40">
        <span>
          {activeRows.length}{" "}
          {activeRows.length === 1 ? "record" : "records"}
        </span>

        <span className={isBound ? "text-blue-400" : ""}>
          {isBound ? "Linked" : "Static"}
        </span>
      </div>
    </div>
  );
}
