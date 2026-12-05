import { createJSONStorage } from "zustand/middleware";

let saveListeners = new Set();
let lastSaveOk = true;

function notifySaveStatus(ok) {
  lastSaveOk = ok;
  for (const listener of saveListeners) {
    listener(ok);
  }
}

export function subscribeSaveStatus(listener) {
  saveListeners.add(listener);
  listener(lastSaveOk);
  return () => saveListeners.delete(listener);
}

const safeLocalStorage = {
  getItem: (name) => {
    try {
      return window.localStorage.getItem(name);
    } catch {
      return null;
    }
  },
  setItem: (name, value) => {
    try {
      window.localStorage.setItem(name, value);
      notifySaveStatus(true);
    } catch {
      notifySaveStatus(false);
    }
  },
  removeItem: (name) => {
    try {
      window.localStorage.removeItem(name);
      notifySaveStatus(true);
    } catch {
      notifySaveStatus(false);
    }
  },
};

export const fluxStorage = createJSONStorage(() => safeLocalStorage);
