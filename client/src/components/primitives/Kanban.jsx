import useDataStore from "../../stores/useDataStore";

function normalizeColumns(columns) {
  if (!Array.isArray(columns)) return [];
  return columns
    .map((column) => {
      if (typeof column === "string" && column.trim() !== "") {
        return { key: column, label: column };
      }
      if (column != null && typeof column === "object") {
        const key = column.key ?? column.id ?? column.value;
        if (key != null && String(key) !== "") {
          return {
            key: String(key),
            label: String(column.label ?? key),
          };
        }
      }
      return null;
    })
    .filter(Boolean);
}

function hasValidUniqueIds(records) {
  const seen = new Set();
  for (const record of records) {
    if (
      record == null ||
      typeof record !== "object" ||
      record.id == null ||
      record.id === ""
    ) {
      return false;
    }
    if (seen.has(record.id)) {
      return false;
    }
    seen.add(record.id);
  }
  return true;
}

function KanbanCard({
  record,
  titleKey,
  statusKey,
  columns,
  isUnmatched,
  onMove,
}) {
  const title =
    Object.hasOwn(record, titleKey) &&
    record[titleKey] != null &&
    String(record[titleKey]).trim() !== ""
      ? String(record[titleKey])
      : `Record ${record.id}`;

  const currentStatus =
    Object.hasOwn(record, statusKey) && record[statusKey] != null
      ? String(record[statusKey])
      : "";

  return (
    <div className="rounded-lg bg-white/5 border border-white/10 p-3 space-y-2">
      <p className="text-sm text-zinc-100 break-words">{title}</p>

      {isUnmatched && (
        <p className="text-[11px] text-amber-400">
          Unmatched status: {currentStatus || "none"}
        </p>
      )}

      <select
        aria-label={`Move ${title}`}
        value={isUnmatched ? "" : currentStatus}
        onChange={(event) => {
          if (event.target.value !== "") {
            onMove(record.id, event.target.value);
          }
        }}
        className="w-full rounded-md bg-white/5 border border-white/10 px-2 py-1 text-xs text-zinc-200 outline-none focus:border-white/30"
      >
        {isUnmatched && (
          <option value="" disabled className="bg-zinc-900 text-zinc-400">
            Move to column...
          </option>
        )}
        {columns.map((column) => (
          <option
            key={column.key}
            value={column.key}
            className="bg-zinc-900 text-white"
          >
            {column.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export default function Kanban({
  dataId,
  columns = [],
  titleKey = "title",
  statusKey = "status",
}) {
  const dataset = useDataStore((state) =>
    dataId && Object.hasOwn(state.datasets, dataId)
      ? state.datasets[dataId]
      : undefined,
  );
  const updateDataset = useDataStore((state) => state.updateDataset);

  const isValidDataset =
    dataset != null &&
    dataset.type === "records" &&
    Array.isArray(dataset.data);

  if (!isValidDataset) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-red-400">
        Kanban dataset is missing or incompatible.
      </div>
    );
  }

  if (!hasValidUniqueIds(dataset.data)) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-red-400">
        Kanban records must each have a unique ID.
      </div>
    );
  }

  const safeColumns = normalizeColumns(columns);
  if (safeColumns.length === 0) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-white/40">
        No Kanban columns configured.
      </div>
    );
  }

  const columnKeys = new Set(safeColumns.map((column) => column.key));
  const grouped = Object.fromEntries(
    safeColumns.map((column) => [column.key, []]),
  );
  const unmatched = [];

  for (const record of dataset.data) {
    const rawStatus = Object.hasOwn(record, statusKey)
      ? record[statusKey]
      : undefined;
    const statusValue = rawStatus != null ? String(rawStatus) : "";

    if (columnKeys.has(statusValue)) {
      grouped[statusValue].push(record);
    } else {
      unmatched.push(record);
    }
  }

  function handleMoveCard(recordId, nextStatus) {
    updateDataset(dataId, (previous) => {
      if (!Array.isArray(previous)) return previous;
      return previous.map((record) =>
        record.id === recordId
          ? { ...record, [statusKey]: nextStatus }
          : record,
      );
    });
  }

  return (
    <div className="flex flex-col h-full gap-3">
      <div className="flex items-center justify-between text-xs text-white/40">
        <span>
          {dataset.data.length}{" "}
          {dataset.data.length === 1 ? "card" : "cards"}
        </span>

        <span className="text-blue-400">Linked</span>
      </div>

      <div className="flex-1 min-h-48 overflow-x-auto overflow-y-hidden">
        <div className="flex gap-3 h-full min-w-max">
          {safeColumns.map((column) => {
            const cards = grouped[column.key];

            return (
              <div
                key={column.key}
                className="w-56 shrink-0 flex flex-col rounded-xl border border-white/10 bg-white/5 p-3 gap-2"
              >
                <div className="flex items-center justify-between text-xs font-medium text-white/70">
                  <span className="truncate">{column.label}</span>
                  <span className="text-white/40">{cards.length}</span>
                </div>

                <div className="flex-1 min-h-0 overflow-auto space-y-2">
                  {cards.length === 0 ? (
                    <p className="text-xs text-white/30 py-4 text-center">
                      No cards
                    </p>
                  ) : (
                    cards.map((record) => (
                      <KanbanCard
                        key={record.id}
                        record={record}
                        titleKey={titleKey}
                        statusKey={statusKey}
                        columns={safeColumns}
                        isUnmatched={false}
                        onMove={handleMoveCard}
                      />
                    ))
                  )}
                </div>
              </div>
            );
          })}

          {unmatched.length > 0 && (
            <div className="w-56 shrink-0 flex flex-col rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 gap-2">
              <div className="flex items-center justify-between text-xs font-medium text-amber-300">
                <span>Unmatched</span>
                <span>{unmatched.length}</span>
              </div>

              <div className="flex-1 min-h-0 overflow-auto space-y-2">
                {unmatched.map((record) => (
                  <KanbanCard
                    key={record.id}
                    record={record}
                    titleKey={titleKey}
                    statusKey={statusKey}
                    columns={safeColumns}
                    isUnmatched={true}
                    onMove={handleMoveCard}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
