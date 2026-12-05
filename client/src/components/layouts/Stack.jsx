function getSafeGap(gap) {
  const numeric = typeof gap === "number" ? gap : Number(gap);
  if (!Number.isFinite(numeric)) return 4;
  return Math.min(8, Math.max(0, Math.round(numeric)));
}

export default function Stack({
  direction = "vertical",
  gap = 4,
  children,
}) {
  const isHorizontal = direction === "horizontal";
  const safeGap = getSafeGap(gap);

  return (
    <div
      style={{ gap: `calc(${safeGap * 0.25}rem * var(--flux-gap-scale, 1))` }}
      className={`flex min-w-0 ${
        isHorizontal
          ? "flex-row flex-wrap items-stretch *:min-w-0 *:flex-1 *:basis-48"
          : "flex-col *:min-w-0"
      }`}
    >
      {children}
    </div>
  );
}
