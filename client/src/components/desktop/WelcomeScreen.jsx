import { useState } from "react";
import { ArrowUp, Sparkles } from "lucide-react";

const suggestions = [
  "Plan a project",
  "Track my expenses",
  "Organize my studies",
];

export default function WelcomeScreen({ onSubmit }) {
  const [prompt, setPrompt] = useState("");

  function handleSubmit(event) {
    event.preventDefault();

    if (!prompt.trim()) return;

    onSubmit?.(prompt.trim());
    setPrompt("");
  }

  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center px-5 pb-16">
      <div className="mb-8 flex flex-col items-center">
        <h1 className="text-8xl font-bold tracking-tight ">flux.</h1>

        <p className="text-base text-zinc-400">
          Your workspace begins with an idea.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="w-full max-w-xl flex items-center gap-3 p-3 rounded-2xl bg-[#25262c] border border-white/30 focus-within:border-white/80 transition-colors"
      >
        <input
          value={prompt}
          onChange={(event) => setPrompt(event.target.value)}
          placeholder="What are you trying to accomplish?"
          className="flex-1 min-w-0 bg-transparent outline-none px-2 text-md placeholder:text-zinc-500"
        />

        <button
          type="submit"
          disabled={!prompt.trim()}
          aria-label="Submit objective"
          className="p-2.5 bg-zinc-100 text-zinc-900 rounded-xl disabled:opacity-30 disabled:cursor-not-allowed"
        >
          <ArrowUp size={20} />
        </button>
      </form>

      <div className="mt-4 flex flex-wrap justify-center gap-2">
        {suggestions.map((suggestion) => (
          <button
            key={suggestion}
            onClick={() => setPrompt(suggestion)}
            className="px-4 py-2 text-sm rounded-full border border-white/10 text-zinc-400 hover:bg-white/5 hover:text-white transition-colors"
          >
            {suggestion}
          </button>
        ))}
      </div>
    </div>
  );
}
