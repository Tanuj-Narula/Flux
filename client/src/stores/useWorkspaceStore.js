import { create } from "zustand";
import { persist } from "zustand/middleware";
import { fluxStorage } from "./storage";

export const DEFAULT_WORKSPACE_ID = "default-workspace";

function createWorkspaceRecord(id, name, metadata = {}) {
  return {
    id,
    name: typeof name === "string" && name.trim() ? name.trim() : "Untitled Workspace",
    intent: metadata.intent ?? "",
    navigation: metadata.navigation ?? "desktop",
    density: metadata.density ?? "comfortable",
    createdAt: Date.now(),
  };
}

const useWorkspaceStore = create(
  persist(
    (set, get) => ({
  workspaces: {
    [DEFAULT_WORKSPACE_ID]: createWorkspaceRecord(
      DEFAULT_WORKSPACE_ID,
      "Personal workspace",
    ),
  },
  workspaceOrder: [DEFAULT_WORKSPACE_ID],
  activeWorkspaceId: DEFAULT_WORKSPACE_ID,

  conversations: {
    [DEFAULT_WORKSPACE_ID]: [],
  },
  pendingProposals: {
    [DEFAULT_WORKSPACE_ID]: null,
  },
  adaptationHistory: {
    [DEFAULT_WORKSPACE_ID]: [],
  },
  undoStacks: {
    [DEFAULT_WORKSPACE_ID]: [],
  },

  createWorkspace: (name = "New Workspace", metadata = {}, activate = true) => {
    const id = crypto.randomUUID();
    const record = createWorkspaceRecord(id, name, metadata);

    set((state) => ({
      workspaces: {
        ...state.workspaces,
        [id]: record,
      },
      workspaceOrder: [...state.workspaceOrder, id],
      activeWorkspaceId: activate ? id : state.activeWorkspaceId,
      conversations: { ...state.conversations, [id]: [] },
      pendingProposals: { ...state.pendingProposals, [id]: null },
      adaptationHistory: { ...state.adaptationHistory, [id]: [] },
      undoStacks: { ...state.undoStacks, [id]: [] },
    }));

    return id;
  },

  switchWorkspace: (id) => {
    if (!Object.hasOwn(get().workspaces, id)) return false;
    set({ activeWorkspaceId: id });
    return true;
  },

  renameWorkspace: (id, name) => {
    if (!Object.hasOwn(get().workspaces, id)) return;
    const trimmed = typeof name === "string" ? name.trim() : "";
    if (!trimmed) return;

    set((state) => ({
      workspaces: {
        ...state.workspaces,
        [id]: {
          ...state.workspaces[id],
          name: trimmed,
        },
      },
    }));
  },

  updateWorkspaceMeta: (id, updates = {}) => {
    if (!Object.hasOwn(get().workspaces, id)) return;
    set((state) => ({
      workspaces: {
        ...state.workspaces,
        [id]: {
          ...state.workspaces[id],
          ...(updates.name !== undefined ? { name: updates.name } : {}),
          ...(updates.intent !== undefined ? { intent: updates.intent } : {}),
          ...(updates.navigation !== undefined
            ? { navigation: updates.navigation }
            : {}),
          ...(updates.density !== undefined ? { density: updates.density } : {}),
        },
      },
    }));
  },

  appendMessage: (workspaceId, message) => {
    if (!Object.hasOwn(get().workspaces, workspaceId)) return;
    set((state) => {
      const existing = state.conversations[workspaceId] ?? [];
      return {
        conversations: {
          ...state.conversations,
          [workspaceId]: [
            ...existing.slice(-29),
            {
              id: crypto.randomUUID(),
              timestamp: Date.now(),
              ...message,
            },
          ],
        },
      };
    });
  },

  setPendingProposal: (workspaceId, proposal) => {
    if (!Object.hasOwn(get().workspaces, workspaceId)) return;
    set((state) => ({
      pendingProposals: {
        ...state.pendingProposals,
        [workspaceId]: proposal,
      },
    }));
  },

  recordAdaptationFeedback: (workspaceId, entry) => {
    if (!Object.hasOwn(get().workspaces, workspaceId)) return;
    set((state) => {
      const existing = state.adaptationHistory[workspaceId] ?? [];
      return {
        adaptationHistory: {
          ...state.adaptationHistory,
          [workspaceId]: [
            ...existing.slice(-19),
            {
              id: crypto.randomUUID(),
              timestamp: Date.now(),
              ...entry,
            },
          ],
        },
      };
    });
  },

  pushUndo: (workspaceId, snapshot) => {
    if (!Object.hasOwn(get().workspaces, workspaceId)) return;
    set((state) => {
      const existing = state.undoStacks[workspaceId] ?? [];
      return {
        undoStacks: {
          ...state.undoStacks,
          [workspaceId]: [...existing.slice(-9), snapshot],
        },
      };
    });
  },

  popUndo: (workspaceId) => {
    const stack = get().undoStacks[workspaceId] ?? [];
    if (stack.length === 0) return null;
    const last = stack[stack.length - 1];
    set((state) => ({
      undoStacks: {
        ...state.undoStacks,
        [workspaceId]: stack.slice(0, -1),
      },
    }));
    return last;
  },

  resetAllWorkspaces: () =>
    set({
      workspaces: {
        [DEFAULT_WORKSPACE_ID]: createWorkspaceRecord(
          DEFAULT_WORKSPACE_ID,
          "Personal workspace",
        ),
      },
      workspaceOrder: [DEFAULT_WORKSPACE_ID],
      activeWorkspaceId: DEFAULT_WORKSPACE_ID,
      conversations: { [DEFAULT_WORKSPACE_ID]: [] },
      pendingProposals: { [DEFAULT_WORKSPACE_ID]: null },
      adaptationHistory: { [DEFAULT_WORKSPACE_ID]: [] },
      undoStacks: { [DEFAULT_WORKSPACE_ID]: [] },
    }),
    }),
    {
      name: "flux-workspace-store",
      version: 1,
      storage: fluxStorage,
      partialize: (state) => {
        const persistedCollections = {};
        for (const [wsId, proposal] of Object.entries(
          state.pendingProposals || {},
        )) {
          if (proposal?.type === "collect_data" && proposal.runtimeDatasetId) {
            persistedCollections[wsId] = {
              type: "collect_data",
              intent: proposal.intent,
              explanation: proposal.explanation,
              followUpIntent: proposal.followUpIntent,
              originalPrompt: proposal.originalPrompt,
              runtimeDatasetId: proposal.runtimeDatasetId,
              sampleRecords: proposal.sampleRecords ?? [],
              partialInfo: proposal.partialInfo ?? null,
            };
          }
        }

        return {
          workspaces: state.workspaces,
          workspaceOrder: state.workspaceOrder,
          activeWorkspaceId: state.activeWorkspaceId,
          conversations: state.conversations,
          adaptationHistory: state.adaptationHistory,
          pendingProposals: persistedCollections,
        };
      },
    },
  ),
);

export default useWorkspaceStore;
