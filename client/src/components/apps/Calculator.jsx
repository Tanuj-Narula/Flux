import { useState } from "react";

export default function Calculator() {
  const [first, setFirst] = useState("");
  const [second, setSecond] = useState("");
  const [operator, setOperator] = useState("+");

  const calculate = () => {
    if (!first.trim() || !second.trim()) return "—";

    const a = Number(first);
    const b = Number(second);

    if (!Number.isFinite(a) || !Number.isFinite(b)) {
      return "Invalid input";
    }

    switch (operator) {
      case "+":
        return a + b;
      case "-":
        return a - b;
      case "*":
        return a * b;
      case "/":
        return b === 0 ? "Cannot divide by zero" : a / b;
      default:
        return "Invalid operation";
    }
  };

  return (
    <div className="flex flex-col gap-4 h-full">
      <input
        type="number"
        value={first}
        onChange={(event) => setFirst(event.target.value)}
        placeholder="First number"
        className="rounded-lg bg-white/5 p-3 outline-none"
      />

      <div className="grid grid-cols-4 gap-2">
        {["+", "-", "*", "/"].map((symbol) => (
          <button
            key={symbol}
            onClick={() => setOperator(symbol)}
            className={`rounded-lg p-2 ${
              operator === symbol ? "bg-blue-600" : "bg-white/5"
            }`}
          >
            {symbol}
          </button>
        ))}
      </div>

      <input
        type="number"
        value={second}
        onChange={(event) => setSecond(event.target.value)}
        placeholder="Second number"
        className="rounded-lg bg-white/5 p-3 outline-none"
      />

      <div className="rounded-lg bg-white/5 p-4">
        <p className="text-xs text-white/40">Result</p>
        <p className="text-2xl font-medium break-all">{calculate()}</p>
      </div>
    </div>
  );
}
