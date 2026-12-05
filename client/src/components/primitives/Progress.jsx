import ProgressDashboard from "../apps/ProgressDashboard";

function toFiniteNumber(raw, fallback) {
  if (typeof raw === "number" && Number.isFinite(raw)) {
    return raw;
  }
  if (typeof raw === "string" && raw.trim() !== "") {
    const parsed = Number(raw);
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }
  return fallback;
}

export default function Progress({
  label = "Progress",
  value = 0,
  max = 100,
  dataId,
}) {
  if (dataId != null && dataId !== "") {
    return <ProgressDashboard dataId={dataId} />;
  }

  const safeValue = Math.max(0, toFiniteNumber(value, 0));
  const safeMax = toFiniteNumber(max, 100);
  const percentage =
    safeMax > 0
      ? Math.min(100, Math.max(0, Math.round((safeValue / safeMax) * 100)))
      : 0;

  return (
    <div className="flex flex-col gap-4 h-full">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-medium text-white truncate">
          {label || "Progress"}
        </h2>

        <span className="text-xs text-white/40">Static</span>
      </div>

      <div className="rounded-xl bg-white/5 border border-white/10 p-4">
        <p className="text-xs text-white/40">Completion</p>

        <h1 className="text-4xl font-semibold mt-2 text-white">
          {percentage}%
        </h1>

        <div className="h-2 bg-white/10 rounded-full mt-4 overflow-hidden">
          <div
            className="h-full bg-blue-500 rounded-full transition-all duration-300"
            style={{ width: `${percentage}%` }}
          />
        </div>

        <p className="text-xs text-white/40 mt-3">
          {safeValue} / {safeMax > 0 ? safeMax : 0}
        </p>
      </div>
    </div>
  );
}
