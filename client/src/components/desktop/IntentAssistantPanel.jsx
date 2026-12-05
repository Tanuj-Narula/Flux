import { forwardRef, useImperativeHandle, useState } from "react";
import {
  checkBackendHealth,
  generateWorkspace,
  routeWorkspaceIntent,
} from "../../services/api";
import useDataStore from "../../stores/useDataStore";
import useWorkspaceStore from "../../stores/useWorkspaceStore";
import createCompositeDemo from "../../workspace/createCompositeDemo";
import {
  executeAdaptProposal,
  executeCollectData,
  executeCreateAction,
  undoWorkspaceChange,
} from "../../workspace/executeIntentAction";
import executeWorkspace from "../../workspace/executeWorkspace";
import getWorkspaceContext, {
  computeWorkspaceStateHash,
} from "../../workspace/getWorkspaceContext";
import validateIntentResponse from "../../workspace/validateIntentResponse";

const AI_MODES = [
  { id: "auto", label: "Auto" },
  { id: "adapt", label: "Adapt" },
  { id: "new_workspace", label: "New Workspace" },
  { id: "ask", label: "Ask" },
];

const TEST_PROMPTS = [
  { label: "Risk Factors", text: "Let us focus on risk factors." },
  { label: "Monthly Expenses", text: "Analyze my monthly expenses." },
  { label: "Exam Prep", text: "Help me prepare for examinations." },
  { label: "New Tracker", text: "Create an expense tracker" },
  { label: "Query Data", text: "Summarize my current data" },
];

const IntentAssistantPanel = forwardRef(function IntentAssistantPanel(
  { isOpen, onToggleOpen },
  ref,
) {
  const [prompt, setPrompt] = useState("Let us focus on risk factors.");
  const [aiMode, setAiMode] = useState("auto");
  const [isLoading, setIsLoading] = useState(false);
  const [errors, setErrors] = useState([]);
  const [statusMessage, setStatusMessage] = useState(null);
  const [jsonPreview, setJsonPreview] = useState(null);
  const [showJson, setShowJson] = useState(false);
  const [showDevTools, setShowDevTools] = useState(false);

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
    (state) => state.conversations[activeWorkspaceId] ?? [],
  );
  const undoStack = useWorkspaceStore(
    (state) => state.undoStacks[activeWorkspaceId] ?? [],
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

  async function runIntent(promptText, modeOverride) {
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

    appendMessage(originWorkspaceId, {
      role: "user",
      text: trimmed,
      mode: selectedMode,
    });

    try {
      const context = getWorkspaceContext(originWorkspaceId);
      const response = await routeWorkspaceIntent(
        trimmed,
        context,
        selectedMode,
      );
      setJsonPreview(response);

      const intentPayload = response?.result;
      const validation = validateIntentResponse(
        intentPayload,
        selectedMode === "new_workspace"
          ? {}
          : getScopedDatasets(originWorkspaceId),
      );

      if (!validation.valid) {
        if (useWorkspaceStore.getState().activeWorkspaceId === originWorkspaceId) {
          setErrors(validation.errors);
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
          targetWsId = createWorkspace(newTitle, { intent: trimmed }, !switchedAway);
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
            text: intentPayload.explanation || `Created "${execResult.title}".`,
          });
          if (!switchedAway) {
            setStatusMessage(
              `Created "${execResult.title}" (${response.mode}) in ${useWorkspaceStore.getState().workspaces[targetWsId]?.name}.`,
            );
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
          setStatusMessage(
            `Data collection ready for "${intentPayload.intent}".`,
          );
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
          setStatusMessage(
            `Proposed adaptation "${proposalTitle}" ready for approval.`,
          );
        }
      } else if (intentPayload.action === "query") {
        appendMessage(originWorkspaceId, {
          role: "assistant",
          action: "query",
          text: intentPayload.answer,
        });
        if (!switchedAway) {
          setStatusMessage(`Answered query (${response.mode}).`);
        }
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
        setPrompt(text.trim());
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

    await runIntent(analysisPrompt, "adapt");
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

    setStatusMessage(
      `Loaded ${stampedSamples.length} sample demo record(s) for demonstration.`,
    );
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

    setStatusMessage(
      `Applied "${execResult.title}" (${execResult.createdWindowIds.length} window(s) opened).`,
    );
  }

  function handleDismissAdaptation() {
    if (!pendingAdaptation) return;
    const { setPendingProposal, recordAdaptationFeedback } =
      useWorkspaceStore.getState();
    recordAdaptationFeedback(activeWorkspaceId, {
      title: pendingAdaptation.proposal.title,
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
    setStatusMessage(
      "Undid last workspace change while preserving collected records.",
    );
  }

  async function handleGenerateRaw7C() {
    if (isLoading || !prompt.trim()) return;
    setIsLoading(true);
    setErrors([]);
    setStatusMessage(null);
    try {
      const res = await generateWorkspace(prompt.trim());
      setJsonPreview(res);
      const exec = executeWorkspace(res.workspace, {
        workspaceId: activeWorkspaceId,
      });
      if (!exec.success) {
        setErrors(exec.errors);
      } else {
        setStatusMessage(
          `Executed "${exec.title}" (${res.mode}) in ${activeWorkspace?.name}.`,
        );
      }
    } catch (error) {
      setErrors([error?.message || "Failed to generate workspace."]);
    } finally {
      setIsLoading(false);
    }
  }

  async function handleHealthCheck() {
    if (isLoading) return;
    setErrors([]);
    try {
      const health = await checkBackendHealth();
      setJsonPreview(health);
      setStatusMessage(`Backend status: ${health.status} (${health.service})`);
    } catch (error) {
      setErrors([error?.message || "Health check failed."]);
    }
  }

  const latestAssistantMessage =
    conversation.length > 0
      ? [...conversation].reverse().find((m) => m.role === "assistant")
      : null;

  if (!isOpen) {
    return (
      <div className="absolute top-3 left-4 z-40">
        <button
          onClick={() => onToggleOpen(true)}
          className="rounded-xl bg-zinc-900/90 backdrop-blur-md border border-white/15 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-800 shadow-lg"
        >
          AI Assistant ({activeWorkspace?.name})
        </button>
      </div>
    );
  }

  return (
    <div className="absolute top-3 left-4 z-40 w-[min(920px,calc(100vw-2rem))] rounded-2xl bg-zinc-900/95 backdrop-blur-xl border border-white/15 p-3 shadow-2xl space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {AI_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setAiMode(m.id)}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors ${
                aiMode === m.id
                  ? "bg-blue-600 text-white"
                  : "bg-white/5 text-zinc-300 hover:bg-white/15"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <span className="text-[11px] text-zinc-400">
          Workspace:{" "}
          <strong className="text-zinc-200">{activeWorkspace?.name}</strong>
        </span>
      </div>

      <form
        onSubmit={(event) => {
          event.preventDefault();
          runIntent(prompt);
        }}
        className="flex flex-wrap items-center gap-2"
      >
        <input
          value={prompt}
          onChange={(event) => setPrompt(event.target.value)}
          disabled={isLoading}
          placeholder="Ask Flux to analyze, adapt, collect data, or create..."
          className="flex-1 min-w-56 rounded-lg bg-white/5 border border-white/10 px-3 py-1.5 text-xs text-white outline-none placeholder:text-white/30 focus:border-white/30 disabled:opacity-50"
        />

        <button
          type="submit"
          disabled={isLoading || !prompt.trim()}
          className="rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed px-3 py-1.5 text-xs font-medium text-white transition-colors"
        >
          {isLoading ? "Thinking..." : "Submit Intent"}
        </button>

        {undoStack.length > 0 && (
          <button
            type="button"
            onClick={handleUndo}
            disabled={isLoading}
            className="rounded-lg bg-white/10 hover:bg-white/20 px-2.5 py-1.5 text-xs text-zinc-200 transition-colors"
          >
            Undo ({undoStack.length})
          </button>
        )}

        <button
          type="button"
          onClick={() => setShowJson((prev) => !prev)}
          disabled={!jsonPreview}
          className="rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-40 px-2.5 py-1.5 text-xs text-zinc-200 transition-colors"
        >
          {showJson ? "Hide JSON" : "JSON"}
        </button>

        <button
          type="button"
          onClick={() => setShowDevTools((prev) => !prev)}
          className="rounded-lg bg-white/10 hover:bg-white/20 px-2.5 py-1.5 text-xs text-zinc-200 transition-colors"
        >
          {showDevTools ? "Hide Tools" : "Dev Tools"}
        </button>

        <button
          type="button"
          onClick={() => onToggleOpen(false)}
          className="rounded-lg px-2 py-1.5 text-xs text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
        >
          Hide
        </button>
      </form>

      <div className="flex flex-wrap items-center gap-1.5">
        {TEST_PROMPTS.map((item) => (
          <button
            key={item.label}
            type="button"
            disabled={isLoading}
            onClick={() => setPrompt(item.text)}
            className="rounded-md bg-white/5 hover:bg-white/15 px-2 py-1 text-[11px] text-zinc-300 transition-colors"
          >
            {item.label}
          </button>
        ))}
      </div>

      {showDevTools && (
        <div className="flex flex-wrap items-center gap-1.5 border-t border-white/10 pt-2">
          <button
            type="button"
            onClick={handleGenerateRaw7C}
            disabled={isLoading || !prompt.trim()}
            className="rounded-md bg-white/10 hover:bg-white/20 px-2 py-1 text-[11px] text-zinc-200"
          >
            Generate Workspace (7C)
          </button>
          <button
            type="button"
            onClick={handleHealthCheck}
            className="rounded-md bg-white/10 hover:bg-white/20 px-2 py-1 text-[11px] text-zinc-200"
          >
            Health
          </button>
          <button
            type="button"
            onClick={createCompositeDemo}
            className="rounded-md bg-white/10 hover:bg-white/20 px-2 py-1 text-[11px] text-zinc-200"
          >
            Composite Demo
          </button>
        </div>
      )}

      {activeCollection && (
        <div className="rounded-xl bg-blue-500/10 border border-blue-500/30 p-3 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-blue-300">
                Missing Data Collection: {activeCollection.intent}
              </p>
              <p className="text-xs text-zinc-300 mt-0.5">
                {activeCollection.explanation}
              </p>
            </div>
            <span className="text-xs font-medium text-blue-200 shrink-0">
              {collectedRecordCount}{" "}
              {collectedRecordCount === 1 ? "record" : "records"} collected
            </span>
          </div>

          {activeCollection.partialInfo?.isPartial &&
            activeCollection.partialInfo?.limitation && (
              <p className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-lg p-2">
                {activeCollection.partialInfo.limitation}
              </p>
            )}

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={handleAnalyzeCollectedData}
              disabled={isLoading || collectedRecordCount === 0}
              className="rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 disabled:cursor-not-allowed px-3 py-1.5 text-xs font-medium text-white transition-colors"
            >
              {isLoading ? "Analyzing..." : "Analyze Data"}
            </button>

            {Array.isArray(activeCollection.sampleRecords) &&
              activeCollection.sampleRecords.length > 0 && (
                <button
                  type="button"
                  onClick={handleLoadSampleData}
                  disabled={isLoading}
                  className="rounded-lg bg-white/10 hover:bg-white/20 px-3 py-1.5 text-xs text-zinc-200 transition-colors"
                >
                  Load Sample Demo Data (Optional)
                </button>
              )}

            <button
              type="button"
              onClick={() =>
                useWorkspaceStore
                  .getState()
                  .setPendingProposal(activeWorkspaceId, null)
              }
              className="rounded-lg px-2 py-1.5 text-xs text-zinc-400 hover:text-white"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {pendingAdaptation && (
        <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-3 space-y-2">
          <div>
            <p className="text-xs font-semibold text-emerald-300">
              Proposed Adaptation:{" "}
              {pendingAdaptation.proposal?.title || "Presentation Update"}
            </p>
            <p className="text-xs text-zinc-300 mt-0.5">
              {pendingAdaptation.explanation}
            </p>
            {Array.isArray(pendingAdaptation.proposal?.windows) && (
              <p className="text-[11px] text-zinc-400 mt-1">
                Windows:{" "}
                {pendingAdaptation.proposal.windows
                  .map((w) => `${w.title} (${w.type})`)
                  .join(", ")}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2">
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

      {latestAssistantMessage?.action === "query" && (
        <div className="rounded-xl bg-white/5 border border-white/15 p-3 space-y-1">
          <p className="text-xs font-semibold text-white">Query Answer</p>
          <p className="text-xs text-zinc-200">{latestAssistantMessage.text}</p>
        </div>
      )}

      {statusMessage && (
        <p className="text-xs text-emerald-400">{statusMessage}</p>
      )}

      {errors.length > 0 && (
        <ul className="space-y-1 rounded-lg bg-red-500/10 border border-red-500/30 p-2 text-xs text-red-300 max-h-28 overflow-auto">
          {errors.map((err, index) => (
            <li key={index}>{err}</li>
          ))}
        </ul>
      )}

      {showJson && jsonPreview && (
        <pre className="max-h-52 overflow-auto rounded-lg bg-black/50 border border-white/10 p-2.5 text-[11px] text-zinc-300">
          {JSON.stringify(jsonPreview, null, 2)}
        </pre>
      )}
    </div>
  );
});

export default IntentAssistantPanel;
