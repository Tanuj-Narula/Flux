import { useState, useEffect } from "react";
import { UserCircle, ChevronDown } from "lucide-react";

export default function TopBar() {
  const [time, setTime] = useState(() => new Date());

  useEffect(() => {
    const interval = setInterval(() => {
      setTime(new Date());
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  return (
    <header className="h-15 shrink-0 flex items-center justify-between px-5 bg-[#111214] border-b border-white/5">
      <div className="flex items-center gap-6">
        <h1 className="text-3xl font-bold tracking-tighter">flux.</h1>

        <button className="flex items-center gap-2 text-base text-zinc-300">
          Personal workspace
          <ChevronDown size={14} />
        </button>
      </div>

      <div className="flex items-center h-full gap-5 text-zinc-300">
        <span className="text-sm">
          {time.toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          })}
        </span>

        <UserCircle size={25} />
      </div>
    </header>
  );
}
