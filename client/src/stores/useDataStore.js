import { create } from "zustand";
import { persist } from "zustand/middleware";
import { fluxStorage } from "./storage";
import useWorkspaceStore, { DEFAULT_WORKSPACE_ID } from "./useWorkspaceStore";

const useDataStore = create(
  persist(
    (set, get) => ({
  datasets: {},

  createDataset: (
    type,
    initialData,
    id = crypto.randomUUID(),
    workspaceId = useWorkspaceStore.getState().activeWorkspaceId ||
      DEFAULT_WORKSPACE_ID,
  ) => {
    if (Object.hasOwn(get().datasets, id)) {
      throw new Error(`Dataset already exists: ${id}`);
    }

    set((state) => ({
      datasets: {
        ...state.datasets,
        [id]: {
          id,
          type,
          data: initialData,
          workspaceId,
        },
      },
    }));

    return id;
  },

  updateDataset: (id, valueOrUpdater) =>
    set((state) => {
      if (!Object.hasOwn(state.datasets, id)) {
        return state;
      }

      const dataset = state.datasets[id];

      const nextData =
        typeof valueOrUpdater === "function"
          ? valueOrUpdater(dataset.data)
          : valueOrUpdater;

      return {
        datasets: {
          ...state.datasets,
          [id]: {
            ...dataset,
            data: nextData,
          },
        },
      };
    }),

  getDataset: (id, expectedWorkspaceId) => {
    if (!Object.hasOwn(get().datasets, id)) {
      return undefined;
    }
    const dataset = get().datasets[id];
    if (expectedWorkspaceId && dataset.workspaceId !== expectedWorkspaceId) {
      return undefined;
    }
    return dataset;
  },

  resetAllDatasets: () => set({ datasets: {} }),
    }),
    {
      name: "flux-data-store",
      version: 1,
      storage: fluxStorage,
      partialize: (state) => ({
        datasets: state.datasets,
      }),
    },
  ),
);

export default useDataStore;
