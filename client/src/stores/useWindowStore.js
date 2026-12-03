import { create } from "zustand";

const getTopWindowId = (windows) => {
  const visibleWindows = windows.filter(
    (window) => !window.isMinimized
  );

  return visibleWindows.reduce(
    (top, window) =>
      !top || window.zIndex > top.zIndex
        ? window
        : top,
    null
  )?.id ?? null;
};

const useWindowStore = create((set, get) => ({
  windows: [],
  activeWindowId: null,
  highestZIndex: 0,

  openWindow: (config = {}) => {
    const id = crypto.randomUUID();
    const zIndex = get().highestZIndex + 1;

    const newWindow = {
      type: "default",
      title: "Untitled Window",
      x: 100,
      y: 100,
      width: 500,
      height: 350,
      props: {},
      ...config,
      id,
      isMinimized: false,
      isMaximized: false,
      zIndex,
    };

    set((state) => ({
      windows: [...state.windows, newWindow],
      activeWindowId: id,
      highestZIndex: zIndex,
    }));

    return id;
  },

  closeWindow: (id) =>
    set((state) => {
      const windows = state.windows.filter(
        (window) => window.id !== id
      );

      return {
        windows,
        activeWindowId:
          state.activeWindowId === id
            ? getTopWindowId(windows)
            : state.activeWindowId,
      };
    }),

  focusWindow: (id) =>
    set((state) => {
      const target = state.windows.find(
        (window) => window.id === id
      );

      if (!target || target.isMinimized) {
        return state;
      }

      if (state.activeWindowId === id) {
        return state;
      }

      const zIndex = state.highestZIndex + 1;

      return {
        highestZIndex: zIndex,
        activeWindowId: id,
        windows: state.windows.map((window) =>
          window.id === id
            ? { ...window, zIndex }
            : window
        ),
      };
    }),

  minimizeWindow: (id) =>
    set((state) => {
      const windows = state.windows.map((window) =>
        window.id === id
          ? { ...window, isMinimized: true }
          : window
      );

      return {
        windows,
        activeWindowId:
          state.activeWindowId === id
            ? getTopWindowId(windows)
            : state.activeWindowId,
      };
    }),

  restoreWindow: (id) => {
    get().updateWindow(id, {
      isMinimized: false,
    });

    get().focusWindow(id);
  },

  toggleMaximize: (id) => {
    const target = get().windows.find(
      (window) => window.id === id
    );

    if (!target) return;

    get().updateWindow(id, {
      isMaximized: !target.isMaximized,
    });

    get().focusWindow(id);
  },

  updateWindow: (id, updates) =>
    set((state) => ({
      windows: state.windows.map((window) =>
        window.id === id
          ? { ...window, ...updates }
          : window
      ),
    })),
}));

export default useWindowStore;