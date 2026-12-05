import { create } from "zustand";
import { persist } from "zustand/middleware";
import { fluxStorage } from "./storage";
import useWorkspaceStore, { DEFAULT_WORKSPACE_ID } from "./useWorkspaceStore";

const getTopWindowId = (windows, workspaceId) => {
  const visibleWindows = windows.filter(
    (window) =>
      !window.isMinimized &&
      (workspaceId ? window.workspaceId === workspaceId : true),
  );

  return (
    visibleWindows.reduce(
      (top, window) => (!top || window.zIndex > top.zIndex ? window : top),
      null,
    )?.id ?? null
  );
};

const useWindowStore = create(
  persist(
    (set, get) => ({
  windows: [],
  activeWindowId: null,
  activeWindowByWorkspace: {},
  highestZIndex: 0,

  openWindow: (config = {}) => {
    const id = crypto.randomUUID();
    const zIndex = get().highestZIndex + 1;
    const workspaceId =
      config.workspaceId ??
      (useWorkspaceStore.getState().activeWorkspaceId || DEFAULT_WORKSPACE_ID);

    const newWindow = {
      type: "default",
      title: "Untitled Window",
      x: 100,
      y: 100,
      width: 500,
      height: 350,
      props: {},
      ...config,
      workspaceId,
      id,
      isMinimized: false,
      isMaximized: false,
      zIndex,
    };

    set((state) => ({
      windows: [...state.windows, newWindow],
      activeWindowId: id,
      activeWindowByWorkspace: {
        ...state.activeWindowByWorkspace,
        [workspaceId]: id,
      },
      highestZIndex: zIndex,
    }));

    return id;
  },

  closeWindow: (id) =>
    set((state) => {
      const target = state.windows.find((w) => w.id === id);
      const windows = state.windows.filter((window) => window.id !== id);
      const wsId = target?.workspaceId;
      const nextTopForWs = wsId ? getTopWindowId(windows, wsId) : null;

      return {
        windows,
        activeWindowId:
          state.activeWindowId === id
            ? getTopWindowId(windows, wsId)
            : state.activeWindowId,
        activeWindowByWorkspace: wsId
          ? {
              ...state.activeWindowByWorkspace,
              [wsId]:
                state.activeWindowByWorkspace[wsId] === id
                  ? nextTopForWs
                  : state.activeWindowByWorkspace[wsId],
            }
          : state.activeWindowByWorkspace,
      };
    }),

  focusWindow: (id) =>
    set((state) => {
      const target = state.windows.find((window) => window.id === id);

      if (!target || target.isMinimized) {
        return state;
      }

      if (
        state.activeWindowId === id &&
        state.activeWindowByWorkspace[target.workspaceId] === id
      ) {
        return state;
      }

      const zIndex = state.highestZIndex + 1;

      return {
        highestZIndex: zIndex,
        activeWindowId: id,
        activeWindowByWorkspace: {
          ...state.activeWindowByWorkspace,
          [target.workspaceId]: id,
        },
        windows: state.windows.map((window) =>
          window.id === id ? { ...window, zIndex } : window,
        ),
      };
    }),

  minimizeWindow: (id) =>
    set((state) => {
      const target = state.windows.find((w) => w.id === id);
      const wsId = target?.workspaceId;
      const windows = state.windows.map((window) =>
        window.id === id ? { ...window, isMinimized: true } : window,
      );
      const nextTopForWs = wsId ? getTopWindowId(windows, wsId) : null;

      return {
        windows,
        activeWindowId:
          state.activeWindowId === id
            ? getTopWindowId(windows, wsId)
            : state.activeWindowId,
        activeWindowByWorkspace: wsId
          ? {
              ...state.activeWindowByWorkspace,
              [wsId]:
                state.activeWindowByWorkspace[wsId] === id
                  ? nextTopForWs
                  : state.activeWindowByWorkspace[wsId],
            }
          : state.activeWindowByWorkspace,
      };
    }),

  restoreWindow: (id) => {
    get().updateWindow(id, {
      isMinimized: false,
    });

    get().focusWindow(id);
  },

  toggleMaximize: (id) => {
    const target = get().windows.find((window) => window.id === id);

    if (!target) return;

    get().updateWindow(id, {
      isMaximized: !target.isMaximized,
    });

    get().focusWindow(id);
  },

  updateWindow: (id, updates) =>
    set((state) => ({
      windows: state.windows.map((window) =>
        window.id === id ? { ...window, ...updates } : window,
      ),
    })),

  resetAllWindows: () =>
    set({
      windows: [],
      activeWindowId: null,
      activeWindowByWorkspace: {},
      highestZIndex: 0,
    }),
    }),
    {
      name: "flux-window-store",
      version: 1,
      storage: fluxStorage,
      partialize: (state) => ({
        windows: state.windows,
        activeWindowId: state.activeWindowId,
        activeWindowByWorkspace: state.activeWindowByWorkspace,
        highestZIndex: state.highestZIndex,
      }),
    },
  ),
);

export default useWindowStore;
