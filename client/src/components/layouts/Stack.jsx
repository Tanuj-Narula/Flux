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

function getSafeGapClass(gap) {
  const numeric = typeof gap === "number" ? gap : Number(gap);
  if (!Number.isFinite(numeric)) {
    return GAP_CLASSES[4];
  }
  const bounded = Math.min(8, Math.max(0, Math.round(numeric)));
  return GAP_CLASSES[bounded];
}

export default function Stack({
  direction = "vertical",
  gap = 4,
  children,
}) {
  const isHorizontal = direction === "horizontal";
  const gapClass = getSafeGapClass(gap);

  return (
    <div
      className={`flex min-w-0 ${
        isHorizontal
          ? "flex-row flex-wrap items-stretch *:min-w-0 *:flex-1 *:basis-48"
          : "flex-col *:min-w-0"
      } ${gapClass}`}
    >
      {children}
    </div>
  );
}
