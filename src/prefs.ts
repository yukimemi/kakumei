import { useSyncExternalStore } from "react";
import { AVATARS } from "./game/protocol.ts";

export interface Prefs {
  /** Identifies this phone to the server across reloads. */
  token: string;
  name: string;
  avatar: string;
  bgmVolume: number;
  seVolume: number;
  /** Manual nudge for speakers the browser cannot measure, in ms. */
  audioOffset: number;
}

const KEY = "kakumei:prefs";

function load(): Prefs {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  const defaults: Prefs = {
    token: Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join(""),
    name: "",
    avatar: AVATARS[bytes[0] % AVATARS.length],
    bgmVolume: 0.6,
    seVolume: 0.9,
    audioOffset: 0,
  };
  try {
    return { ...defaults, ...(JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Prefs>) };
  } catch {
    return defaults;
  }
}

let prefs = load();
const listeners = new Set<() => void>();
localStorage.setItem(KEY, JSON.stringify(prefs));

export const getPrefs = () => prefs;

export function setPrefs(patch: Partial<Prefs>) {
  prefs = { ...prefs, ...patch };
  localStorage.setItem(KEY, JSON.stringify(prefs));
  for (const listener of listeners) listener();
}

export function onPrefs(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const usePrefs = () => useSyncExternalStore(onPrefs, getPrefs);
