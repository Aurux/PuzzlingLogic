// Composite components the user has made, kept in the browser between visits.

import type { CompositeDef } from "./simulation";

const STORAGE_KEY = "puzzling-logic:components:v1";

function isDef(value: any): value is CompositeDef {
  return (
    value &&
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    Array.isArray(value.inputs) &&
    Array.isArray(value.outputs) &&
    Array.isArray(value.components) &&
    Array.isArray(value.wires)
  );
}

export function loadLibrary(): CompositeDef[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter(isDef) : [];
  } catch {
    return [];
  }
}

export function saveLibrary(defs: CompositeDef[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(defs));
  } catch {
    // Storage full or unavailable (private browsing): keep working in memory.
  }
}
