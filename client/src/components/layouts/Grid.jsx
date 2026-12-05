const COLUMN_CLASSES = {
  1: "grid-cols-1",
  2: "grid-cols-1 @[300px]:grid-cols-2",
  3: "grid-cols-1 @[280px]:grid-cols-2 @[460px]:grid-cols-3",
  4: "grid-cols-1 @[280px]:grid-cols-2 @[520px]:grid-cols-4",
};

function getSafeColumnClass(columns) {
  const numeric = typeof columns === "number" ? columns : Number(columns);
  if (!Number.isFinite(numeric)) {
    return COLUMN_CLASSES[2];
  }
  const bounded = Math.min(4, Math.max(1, Math.round(numeric)));
  return COLUMN_CLASSES[bounded];
}

function getSafeGap(gap) {
  const numeric = typeof gap === "number" ? gap : Number(gap);
  if (!Number.isFinite(numeric)) return 4;
  return Math.min(8, Math.max(0, Math.round(numeric)));
}

export default function Grid({ columns = 2, gap = 4, children }) {
  const columnClass = getSafeColumnClass(columns);
  const safeGap = getSafeGap(gap);

  return (
    <div className="@container min-w-0">
      <div
        style={{ gap: `calc(${safeGap * 0.25}rem * var(--flux-gap-scale, 1))` }}
        className={`grid min-w-0 *:min-w-0 ${columnClass}`}
      >
        {children}
      </div>
    </div>
  );
}
