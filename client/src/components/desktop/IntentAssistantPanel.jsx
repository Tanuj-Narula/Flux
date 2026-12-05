import { forwardRef, useImperativeHandle, useState } from "react";
import { ArrowUp, RotateCcw, X, Sparkles } from "lucide-react";
import { routeWorkspaceIntent } from "../../services/api";
import useDataStore from "../../stores/useDataStore";
import useWindowStore from "../../stores/useWindowStore";
import useWorkspaceStore from "../../stores/useWorkspaceStore";
import {
  executeAdaptProposal,
  executeCollectData,
  executeCreateAction,
  undoWorkspaceChange,
} from "../../workspace/executeIntentAction";
import getWorkspaceContext, {
  computeWorkspaceStateHash,
} from "../../workspace/getWorkspaceContext";
import compileUIPlan, {
  buildGenericAnalysisFallback,
} from "../../workspace/compileUIPlan";
import normalizeIntentResponse from "../../workspace/normalizeIntentResponse";
import tryLocalIntent from "../../workspace/tryLocalIntent";
import validateIntentResponse from "../../workspace/validateIntentResponse";

const EMPTY_ARRAY = [];

const AI_MODES = [
  { id: "auto", label: "Auto" },
  { id: "adapt", label: "Adapt" },
  { id: "new_workspace", label: "New Workspace" },
  { id: "ask", label: "Ask" },
];

const IntentAssistantPanel = forwardRef(function IntentAssistantPanel(
  { isOpen, onToggleOpen },
  ref,
) {
  const [prompt, setPrompt] = useState("");
  const [aiMode, setAiMode] = useState("auto");
  const [isLoading, setIsLoading] = useState(false);
  const [errors, setErrors] = useState([]);
  const [statusMessage, setStatusMessage] = useState(null);

  const activeWorkspaceId = useWorkspaceStore(
    (state) => state.activeWorkspaceId,
  );
  const activeWorkspace = useWorkspaceStore(
    (state) => state.workspaces[activeWorkspaceId],
  );
  const pendingProposal = useWorkspaceStore(
    (state) => state.pendingProposals[activeWorkspaceId] ?? null,
  );
  const conversation = useWorkspaceStore(
    (state) => state.conversations[activeWorkspaceId] ?? EMPTY_ARRAY,
  );
  const undoStack = useWorkspaceStore(
    (state) => state.undoStacks[activeWorkspaceId] ?? EMPTY_ARRAY,
  );

  const activeCollection =
    pendingProposal?.type === "collect_data" ? pendingProposal : null;
  const pendingAdaptation =
    pendingProposal?.type === "adapt" ? pendingProposal : null;

  const collectedRecordCount = useDataStore((state) => {
    const id = activeCollection?.runtimeDatasetId;
    if (!id || !Object.hasOwn(state.datasets, id)) return 0;
    const data = state.datasets[id].data;
    return Array.isArray(data) ? data.length : 0;
  });

  function getScopedDatasets(workspaceId) {
    const all = useDataStore.getState().datasets;
    const scoped = {};
    for (const [id, ds] of Object.entries(all)) {
      if (ds.workspaceId === workspaceId) {
        scoped[id] = ds;
      }
    }
    return scoped;
  }

  async function runIntent(promptText, modeOverride, displayMessage) {
    const trimmed = typeof promptText === "string" ? promptText.trim() : "";
    if (isLoading || !trimmed) return;

    const selectedMode = modeOverride ?? aiMode;
    const originWorkspaceId = useWorkspaceStore.getState().activeWorkspaceId;
    const {
      appendMessage,
      setPendingProposal,
      pushUndo,
      updateWorkspaceMeta,
      createWorkspace,
    } = useWorkspaceStore.getState();

    setIsLoading(true);
    setErrors([]);
    setStatusMessage(null);
    setPrompt("");

    appendMessage(originWorkspaceId, {
      role: "user",
      text: displayMessage || trimmed,
      mode: selectedMode,
    });

    try {
      const scopedWindows = useWindowStore
        .getState()
        .windows.filter((w) => w.workspaceId === originWorkspaceId);

      const localMatch =
        selectedMode === "auto" || selectedMode === "adapt"
          ? tryLocalIntent(trimmed, scopedWindows)
          : null;

      if (localMatch?.kind === "undo") {
        handleUndo();
        return;
      }

      const contextSnapshot = getWorkspaceContext(originWorkspaceId);
      const response =
        localMatch?.kind === "intent"
          ? { success: true, mode: "local", result: localMatch.result }
          : await routeWorkspaceIntent(
              trimmed,
              contextSnapshot,
              selectedMode,
            );

      if (import.meta.env.DEV) {
        console.log("[Intent] rawResponse:", response?.result);
      }

      let generationSource = "llm";
      let rawResult = response?.result;
      if (rawResult && Array.isArray(rawResult.views)) {
        const compiled = compileUIPlan(rawResult, {
          datasets: getScopedDatasets(originWorkspaceId),
          windows: scopedWindows,
          aliases: contextSnapshot.aliases,
        });
        if (import.meta.env.DEV) {
          console.log("[Intent] compiledResponse:", compiled);
        }
        if (compiled.valid) {
          rawResult = compiled.result;
          generationSource = "semantic_compiler";
        }
      }

      let intentPayload = normalizeIntentResponse(rawResult);
      let validation = validateIntentResponse(
        intentPayload,
        selectedMode === "new_workspace"
          ? {}
          : getScopedDatasets(originWorkspaceId),
        scopedWindows,
      );

      if (!validation.valid && activeCollection?.runtimeDatasetId) {
        const ds = useDataStore
          .getState()
          .getDataset(activeCollection.runtimeDatasetId, originWorkspaceId);
        const fallback = buildGenericAnalysisFallback(
          ds,
          activeCollection.intent || "Data Analysis",
        );
        if (fallback?.valid) {
          intentPayload = normalizeIntentResponse(fallback.result);
          validation = validateIntentResponse(
            intentPayload,
            getScopedDatasets(originWorkspaceId),
            scopedWindows,
          );
          generationSource = "deterministic_fallback";
        }
      }

      if (import.meta.env.DEV) {
        console.log(`[Intent] source=${generationSource}`);
      }

      if (!validation.valid) {
        console.error("Intent validation failed:", validation.errors);
        if (useWorkspaceStore.getState().activeWorkspaceId === originWorkspaceId) {
          setErrors([
            "Unable to apply the generated workspace. Please try rephrasing your request.",
          ]);
        }
        return;
      }

      const switchedAway =
        useWorkspaceStore.getState().activeWorkspaceId !== originWorkspaceId;

      if (
        selectedMode === "new_workspace" ||
        intentPayload.action === "create"
      ) {
        let targetWsId = originWorkspaceId;
        if (selectedMode === "new_workspace") {
          const newTitle =
            intentPayload.workspace?.title ||
            intentPayload.proposal?.title ||
            "New Workspace";
          targetWsId = createWorkspace(
            newTitle,
            { intent: trimmed },
            !switchedAway,
          );
        }

        if (intentPayload.action === "create") {
          const execResult = executeCreateAction(intentPayload, targetWsId);
          if (!execResult.success) {
            if (!switchedAway) setErrors(execResult.errors);
            return;
          }
          pushUndo(targetWsId, execResult.undoSnapshot);
          updateWorkspaceMeta(targetWsId, { intent: trimmed });
          appendMessage(targetWsId, {
            role: "assistant",
            action: "create",
            text:
              intentPayload.explanation || `Created "${execResult.title}".`,
          });
          if (!switchedAway) {
            setStatusMessage(`Created "${execResult.title}".`);
          }
        }
        return;
      }

      if (intentPayload.action === "collect_data") {
        const collectResult = executeCollectData(
          intentPayload,
          originWorkspaceId,
        );
        if (!collectResult.success) {
          if (!switchedAway) setErrors(collectResult.errors);
          return;
        }
        updateWorkspaceMeta(originWorkspaceId, { intent: intentPayload.intent });
        setPendingProposal(originWorkspaceId, {
          type: "collect_data",
          ...intentPayload,
          originalPrompt: trimmed,
          runtimeDatasetId: collectResult.runtimeDatasetId,
          windowId: collectResult.windowId,
        });
        appendMessage(originWorkspaceId, {
          role: "assistant",
          action: "collect_data",
          text: intentPayload.explanation,
        });
        if (!switchedAway) {
          setStatusMessage(`Collecting data for "${intentPayload.intent}".`);
        }
      } else if (intentPayload.action === "adapt") {
        const stateHash = computeWorkspaceStateHash(originWorkspaceId);
        setPendingProposal(originWorkspaceId, {
          type: "adapt",
          ...intentPayload,
          mode: response.mode,
          stateHash,
        });
        appendMessage(originWorkspaceId, {
          role: "assistant",
          action: "adapt",
          text: intentPayload.explanation,
        });
        if (!switchedAway) {
          const proposalTitle =
            intentPayload.proposal?.title || "Presentation Update";
          setStatusMessage(`Proposal "${proposalTitle}" ready for approval.`);
        }
      } else if (intentPayload.action === "query") {
        appendMessage(originWorkspaceId, {
          role: "assistant",
          action: "query",
          text: intentPayload.answer,
        });
      }
    } catch (error) {
      if (useWorkspaceStore.getState().activeWorkspaceId === originWorkspaceId) {
        setErrors([error?.message || "Intent request failed."]);
      }
    } finally {
      setIsLoading(false);
    }
  }

  useImperativeHandle(ref, () => ({
    submitPrompt(text) {
      if (typeof text === "string" && text.trim()) {
        runIntent(text.trim());
      }
    },
  }));

  async function handleAnalyzeCollectedData() {
    if (!activeCollection || isLoading) return;

    const analysisPrompt = [
      `Original user request: ${activeCollection.originalPrompt}`,
      `Follow-up analysis objective: ${activeCollection.followUpIntent}`,
      `Target dataset ID: ${activeCollection.runtimeDatasetId}`,
      `The user has now populated ${collectedRecordCount} record(s). Propose an analysis-oriented adaptation reusing dataset "${activeCollection.runtimeDatasetId}".`,
    ].join("\n");

    await runIntent(analysisPrompt, "adapt", "Analyze collected data");
  }

  function handleLoadSampleData() {
    if (!activeCollection?.sampleRecords?.length) return;
    const { updateDataset } = useDataStore.getState();

    const stampedSamples = activeCollection.sampleRecords.map((item) => ({
      ...item,
      id: crypto.randomUUID(),
    }));

    updateDataset(activeCollection.runtimeDatasetId, (prev) =>
      Array.isArray(prev) ? [...prev, ...stampedSamples] : stampedSamples,
    );

    setStatusMessage(`Loaded ${stampedSamples.length} sample demo record(s).`);
  }

  function handleApproveAdaptation() {
    if (!pendingAdaptation) return;

    const currentHash = computeWorkspaceStateHash(activeWorkspaceId);
    if (
      pendingAdaptation.stateHash &&
      pendingAdaptation.stateHash !== currentHash
    ) {
      useWorkspaceStore
        .getState()
        .setPendingProposal(activeWorkspaceId, null);
      setErrors([
        "Workspace state changed since this proposal was generated. Please submit your request again.",
      ]);
      return;
    }

    const execResult = executeAdaptProposal(
      pendingAdaptation,
      activeWorkspaceId,
    );
    if (!execResult.success) {
      setErrors(execResult.errors);
      return;
    }

    const { pushUndo, setPendingProposal, recordAdaptationFeedback } =
      useWorkspaceStore.getState();
    pushUndo(activeWorkspaceId, execResult.undoSnapshot);
    setPendingProposal(activeWorkspaceId, null);
    recordAdaptationFeedback(activeWorkspaceId, {
      title: execResult.title,
      status: "accepted",
    });

    setStatusMessage(`Applied "${execResult.title}".`);
  }

  function handleDismissAdaptation() {
    if (!pendingAdaptation) return;
    const { setPendingProposal, recordAdaptationFeedback } =
      useWorkspaceStore.getState();
    recordAdaptationFeedback(activeWorkspaceId, {
      title: pendingAdaptation.proposal?.title || "Presentation Update",
      status: "rejected",
    });
    setPendingProposal(activeWorkspaceId, null);
  }

  function handleUndo() {
    const snapshot = useWorkspaceStore.getState().popUndo(activeWorkspaceId);
    if (!snapshot) return;
    undoWorkspaceChange(snapshot);
    useWorkspaceStore.getState().recordAdaptationFeedback(activeWorkspaceId, {
      title: "Last change",
      status: "undone",
    });
    setStatusMessage("Undid last workspace change.");
  }

  if (!isOpen) {
    return (
      <div className="h-full shrink-0 border-r border-white/10 bg-[#18191e] flex flex-col items-center py-3 px-1.5">
        <button
          type="button"
          onClick={() => onToggleOpen(true)}
          title="Open AI Assistant"
          aria-label="Open AI Assistant"
          className="p-2 rounded-xl bg-white/5 hover:bg-white/15 text-blue-400 transition-colors"
        >
          <Sparkles size={16} />
        </button>
      </div>
    );
  }

  return (
    <aside className="w-[340px] shrink-0 h-full border-r border-white/10 bg-[#18191e] flex flex-col">
      <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-white/10">
        <div className="flex items-center gap-2 min-w-0">
          <Sparkles size={15} className="text-blue-400 shrink-0" />
          <span className="text-xs font-semibold text-white truncate">
            {activeWorkspace?.name || "AI Assistant"}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <select
            aria-label="AI Mode"
            value={aiMode}
            onChange={(e) => setAiMode(e.target.value)}
            className="rounded-lg bg-white/5 border border-white/10 px-2 py-1 text-[11px] text-zinc-200 outline-none"
          >
            {AI_MODES.map((m) => (
              <option
                key={m.id}
                value={m.id}
                className="bg-zinc-900 text-white"
              >
                {m.label}
              </option>
            ))}
          </select>

          {undoStack.length > 0 && (
            <button
              type="button"
              onClick={handleUndo}
              disabled={isLoading}
              title="Undo last change"
              aria-label="Undo last change"
              className="p-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-zinc-300 transition-colors"
            >
              <RotateCcw size={13} />
            </button>
          )}

          <button
            type="button"
            onClick={() => onToggleOpen(false)}
            title="Close sidebar"
            aria-label="Close sidebar"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X size={14} />
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3">
        {conversation.length === 0 && !activeCollection && !pendingAdaptation && (
          <p className="text-xs text-zinc-500 leading-relaxed">
            Ask Flux to create a workspace, adapt your layout, collect missing
            data, or answer questions about your current datasets.
          </p>
        )}

        {conversation.map((msg) => (
          <div
            key={msg.id}
            className={`rounded-xl px-3 py-2 text-xs leading-relaxed ${
              msg.role === "user"
                ? "bg-blue-600/20 border border-blue-500/30 text-zinc-100 ml-6"
                : "bg-white/5 border border-white/10 text-zinc-300 mr-4"
            }`}
          >
            {msg.text}
          </div>
        ))}

        {activeCollection && (
          <div className="rounded-xl bg-blue-500/10 border border-blue-500/30 p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-blue-300 truncate">
                {activeCollection.intent}
              </p>
              <span className="text-[11px] text-blue-200 shrink-0">
                {collectedRecordCount}{" "}
                {collectedRecordCount === 1 ? "record" : "records"}
              </span>
            </div>

            {activeCollection.partialInfo?.isPartial &&
              activeCollection.partialInfo?.limitation && (
                <p className="text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-lg p-2">
                  {activeCollection.partialInfo.limitation}
                </p>
              )}

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={handleAnalyzeCollectedData}
                disabled={isLoading || collectedRecordCount === 0}
                className="rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-40 disabled:cursor-not-allowed px-3 py-1.5 text-xs font-medium text-white transition-colors"
              >
                {isLoading ? "Analyzing..." : "Analyze Data"}
              </button>

              {Array.isArray(activeCollection.sampleRecords) &&
                activeCollection.sampleRecords.length > 0 && (
                  <button
                    type="button"
                    onClick={handleLoadSampleData}
                    disabled={isLoading}
                    className="rounded-lg bg-white/10 hover:bg-white/20 px-2.5 py-1.5 text-[11px] text-zinc-200 transition-colors"
                  >
                    Sample Data
                  </button>
                )}
            </div>
          </div>
        )}

        {pendingAdaptation && (
          <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-3 space-y-2">
            <p className="text-xs font-semibold text-emerald-300">
              {pendingAdaptation.proposal?.title || "Proposed Adaptation"}
            </p>
            <p className="text-xs text-zinc-300">
              {pendingAdaptation.explanation}
            </p>
            {Array.isArray(pendingAdaptation.operations) &&
              pendingAdaptation.operations.some(
                (op) => op.type === "update_component_tree",
              ) && (
                <p className="text-[11px] text-amber-300">
                  Note: This will replace existing component content in the
                  targeted window(s).
                </p>
              )}
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={handleApproveAdaptation}
                className="rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 text-xs font-medium text-white transition-colors"
              >
                Approve &amp; Apply
              </button>
              <button
                type="button"
                onClick={handleDismissAdaptation}
                className="rounded-lg bg-white/10 hover:bg-white/20 px-3 py-1.5 text-xs text-zinc-300 transition-colors"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {statusMessage && (
          <p className="text-[11px] text-emerald-400">{statusMessage}</p>
        )}

        {errors.length > 0 && (
          <ul className="space-y-1 rounded-lg bg-red-500/10 border border-red-500/30 p-2.5 text-xs text-red-300">
            {errors.map((err, index) => (
              <li key={index}>{err}</li>
            ))}
          </ul>
        )}
      </div>

      <form
        onSubmit={(event) => {
          event.preventDefault();
          runIntent(prompt);
        }}
        className="p-3 border-t border-white/10"
      >
        <div className="flex items-center gap-2 rounded-xl bg-white/5 border border-white/10 focus-within:border-white/30 px-3 py-2 transition-colors">
          <input
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
            disabled={isLoading}
            placeholder="Ask Flux..."
            className="flex-1 min-w-0 bg-transparent text-xs text-white outline-none placeholder:text-zinc-500 disabled:opacity-50"
          />

          <button
            type="submit"
            disabled={isLoading || !prompt.trim()}
            aria-label="Submit Intent"
            className="p-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          >
            <ArrowUp size={14} />
          </button>
        </div>
      </form>
    </aside>
  );
});

export default IntentAssistantPanel;
