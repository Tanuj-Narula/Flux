import useDataBinding from "../../hooks/useDataBinding";

export default function Notes({ initialContent = "", dataId }) {
  const {
    data: content,
    setData: setContent,
    isBound,
    isValid,
  } = useDataBinding(dataId, initialContent, "notes");

  if (!isValid) {
    return (
      <p className="text-sm text-red-400">
        Notes dataset is missing or incompatible.
      </p>
    );
  }

  return (
    <div className="flex flex-col h-full min-h-36 gap-3">
      <textarea
        value={content}
        onChange={(event) => setContent(event.target.value)}
        placeholder="Start writing your notes..."
        className="flex-1 min-h-0 w-full resize-none
                   bg-transparent text-sm text-white
                   outline-none placeholder:text-white/30"
      />

      <div
        className="flex justify-between border-t
                      border-white/10 pt-2 text-xs text-white/40"
      >
        <span>{content.length} characters</span>

        <span className={isBound ? "text-blue-400" : ""}>
          {isBound ? "Linked" : "Independent"}
        </span>
      </div>
    </div>
  );
}
