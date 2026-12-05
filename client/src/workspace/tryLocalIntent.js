export default function tryLocalIntent(prompt, workspaceWindows = []) {
  const normalized = typeof prompt === "string" ? prompt.trim().toLowerCase() : "";
  if (!normalized) return null;

  if (
    normalized === "undo" ||
    normalized === "undo last change" ||
    normalized === "revert last change"
  ) {
    return { kind: "undo" };
  }

  // Unambiguous pure density requests
  if (
    /^(make\s+(this\s+|the\s+)?(interface|ui|layout|workspace)\s+(more\s+)?|switch\s+to\s+|set\s+density\s+(to\s+)?)(compact|comfortable|focused)(\s+(mode|density|spacing))?\.?$/.test(
      normalized,
    )
  ) {
    const density = normalized.includes("compact")
      ? "compact"
      : normalized.includes("focused")
        ? "focused"
        : "comfortable";

    return {
      kind: "intent",
      result: {
        action: "adapt",
        explanation: `Switch workspace density to ${density} without modifying existing windows or data.`,
        operations: [{ type: "set_density", density }],
      },
    };
  }

  // Unambiguous bulk window controls
  if (/^minimize\s+all(\s+windows)?\.?$/.test(normalized) && workspaceWindows.length > 0) {
    return {
      kind: "intent",
      result: {
        action: "adapt",
        explanation: "Minimize all open windows in the current workspace.",
        operations: workspaceWindows
          .filter((w) => !w.isMinimized)
          .map((w) => ({ type: "minimize_window", windowId: w.id })),
      },
    };
  }

  if (/^restore\s+all(\s+windows)?\.?$/.test(normalized) && workspaceWindows.length > 0) {
    return {
      kind: "intent",
      result: {
        action: "adapt",
        explanation: "Restore all minimized windows in the current workspace.",
        operations: workspaceWindows
          .filter((w) => w.isMinimized)
          .map((w) => ({ type: "restore_window", windowId: w.id })),
      },
    };
  }

  // Unambiguous single-window focus/minimize/restore by exact title
  const singleMatch = normalized.match(/^(focus|minimize|restore)\s+(.+?)\.?$/);
  if (singleMatch && workspaceWindows.length > 0) {
    const [, verb, targetName] = singleMatch;
    const matches = workspaceWindows.filter(
      (w) => w.title.toLowerCase() === targetName.trim(),
    );
    if (matches.length === 1) {
      const opType =
        verb === "focus"
          ? "focus_window"
          : verb === "minimize"
            ? "minimize_window"
            : "restore_window";
      return {
        kind: "intent",
        result: {
          action: "adapt",
          explanation: `${verb[0].toUpperCase() + verb.slice(1)} "${matches[0].title}".`,
          operations: [{ type: opType, windowId: matches[0].id }],
        },
      };
    }
  }

  return null;
}
