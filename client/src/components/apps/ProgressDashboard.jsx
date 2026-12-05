import useDataStore from "../../stores/useDataStore";

export default function ProgressDashboard({ dataId }) {
  const dataset = useDataStore((state) =>
    dataId && Object.hasOwn(state.datasets, dataId)
      ? state.datasets[dataId]
      : undefined,
  );

  if (!dataset || dataset.type !== "tasks") {
    return (
      <div className="flex h-full items-center justify-center text-sm text-white/40">
        No valid task dataset connected.
      </div>
    );
  }

  const tasks = dataset.data;

  const total = tasks.length;

  const completed = tasks.filter((task) => task.completed).length;

  const remaining = total - completed;

  const percentage = total === 0 ? 0 : Math.round((completed / total) * 100);

  return (
    <div className="flex flex-col gap-4 h-full">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-medium">Task Progress</h2>

        <span className="text-xs text-blue-400">Linked</span>
      </div>

      <div className="rounded-xl bg-white/5 p-4">
        <p className="text-xs text-white/40">Overall completion</p>

        <h1 className="text-4xl font-semibold mt-2">{percentage}%</h1>

        <div
          className="h-2 bg-white/10 rounded-full mt-4
                        overflow-hidden"
        >
          <div
            className="h-full bg-blue-500 rounded-full
                       transition-all duration-300"
            style={{ width: `${percentage}%` }}
          />
        </div>
      </div>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(72px,1fr))] gap-2">
        {[
          { label: "Total", value: total },
          { label: "Completed", value: completed },
          { label: "Remaining", value: remaining },
        ].map((item) => (
          <div key={item.label} className="rounded-xl bg-white/5 p-3">
            <p className="text-xs text-white/40">{item.label}</p>

            <p className="text-2xl font-medium mt-1">{item.value}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
