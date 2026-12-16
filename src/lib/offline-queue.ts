import type { ExerciseEntry, Person, WorkoutStatus } from "./types";

/**
 * Offline save queue. When a log save fails because the network is gone
 * (gym basement, dead zone), the payload is parked in localStorage and
 * replayed when connectivity returns. Latest payload per person+date wins.
 */

export interface QueuedSave {
  person: Person;
  log_date: string;
  status: WorkoutStatus;
  exercises: ExerciseEntry[];
  notes: string;
  queuedAt: number;
}

const KEY = "ascent180:save-queue";

export function readQueue(): QueuedSave[] {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as QueuedSave[]) : [];
  } catch {
    return [];
  }
}

function writeQueue(queue: QueuedSave[]) {
  try {
    if (queue.length === 0) window.localStorage.removeItem(KEY);
    else window.localStorage.setItem(KEY, JSON.stringify(queue));
  } catch {
    // Best effort only.
  }
}

export function enqueueSave(save: Omit<QueuedSave, "queuedAt">): QueuedSave[] {
  const queue = readQueue().filter(
    (q) => !(q.person === save.person && q.log_date === save.log_date),
  );
  queue.push({ ...save, queuedAt: Date.now() });
  writeQueue(queue);
  return queue;
}

export function dequeueSave(person: Person, logDate: string): QueuedSave[] {
  const queue = readQueue().filter(
    (q) => !(q.person === person && q.log_date === logDate),
  );
  writeQueue(queue);
  return queue;
}

/** True when the failure looks like "no network" rather than a server error. */
export function isNetworkError(err: unknown): boolean {
  if (typeof navigator !== "undefined" && !navigator.onLine) return true;
  return err instanceof TypeError; // fetch() rejects with TypeError offline
}
