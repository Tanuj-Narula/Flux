const COLUMN_CLASSES = {
  1: "grid-cols-1",
  2: "grid-cols-1 @[300px]:grid-cols-2",
  3: "grid-cols-1 @[280px]:grid-cols-2 @[460px]:grid-cols-3",
  4: "grid-cols-1 @[280px]:grid-cols-2 @[520px]:grid-cols-4",
};

const GAP_CLASSES = {
  0: "gap-0",
  1: "gap-1",
  2: "gap-2",
  3: "gap-3",
  4: "gap-4",
  5: "gap-5",
  6: "gap-6",
  7: "gap-7",
  8: "gap-8",
};

function getSafeColumnClass(columns) {
  const numeric = typeof columns === "number" ? columns : Number(columns);
  if (!Number.isFinite(numeric)) {
    return COLUMN_CLASSES[2];
  }
  const bounded = Math.min(4, Math.max(1, Math.round(numeric)));
  return COLUMN_CLASSES[bounded];
}

function getSafeGapClass(gap) {
  const numeric = typeof gap === "number" ? gap : Number(gap);
  if (!Number.isFinite(numeric)) {
    return GAP_CLASSES[4];
  }
  const bounded = Math.min(8, Math.max(0, Math.round(numeric)));
  return GAP_CLASSES[bounded];
}

export default function Grid({ columns = 2, gap = 4, children }) {
  const columnClass = getSafeColumnClass(columns);
  const gapClass = getSafeGapClass(gap);

  return (
    <div className="@container min-w-0">
      <div className={`grid min-w-0 *:min-w-0 ${columnClass} ${gapClass}`}>
        {children}
      </div>
    </div>
  );
}
