import { useState } from "react";
import useDataBinding from "../../hooks/useDataBinding";

export default function Tasks({ initialTasks = [], dataId }) {
  const {
    data: tasks,
    setData: setTasks,
    isBound,
    isValid,
  } = useDataBinding(
    dataId,
    () =>
      initialTasks.map((text) => ({
        id: crypto.randomUUID(),
        text,
        completed: false,
      })),
    "tasks",
  );

  const [input, setInput] = useState("");

  if (!isValid) {
    return (
      <p className="text-sm text-red-400">
        Tasks dataset is missing or incompatible.
      </p>
    );
  }

  const addTask = () => {
    if (!input.trim()) return;

    setTasks((previous) => [
      ...previous,
      {
        id: crypto.randomUUID(),
        text: input.trim(),
        completed: false,
      },
    ]);

    setInput("");
  };

  const toggleTask = (id) => {
    setTasks((previous) =>
      previous.map((task) =>
        task.id === id ? { ...task, completed: !task.completed } : task,
      ),
    );
  };

  const deleteTask = (id) => {
    setTasks((previous) => previous.filter((task) => task.id !== id));
  };

  return (
    <div className="flex flex-col h-full min-h-36 gap-3">
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          addTask();
        }}
      >
        <input
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder="Add a task..."
          className="flex-1 min-w-0 rounded-lg bg-white/5
                     px-3 py-2 text-sm outline-none"
        />

        <button className="rounded-lg bg-white/10 px-3">+</button>
      </form>

      <div className="flex-1 min-h-0 overflow-auto space-y-2">
        {tasks.map((task) => (
          <div
            key={task.id}
            className="flex items-center gap-3
                       rounded-lg bg-white/5 p-3"
          >
            <input
              type="checkbox"
              checked={task.completed}
              onChange={() => toggleTask(task.id)}
            />

            <span
              className={`flex-1 text-sm ${
                task.completed ? "line-through opacity-40" : ""
              }`}
            >
              {task.text}
            </span>

            <button onClick={() => deleteTask(task.id)}>×</button>
          </div>
        ))}
      </div>

      <div className="text-xs text-white/40">
        {tasks.filter((task) => task.completed).length}/{tasks.length} completed
      </div>
    </div>
  );
}
