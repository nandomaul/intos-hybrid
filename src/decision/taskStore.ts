import { useSyncExternalStore } from 'react';
import { isDemoSession, workspaceStorage } from './workspaceStorage';

export interface DecisionTask {
  id: string;
  title: string;
  date: string;
  time?: string;
  done: boolean;
  createdAt: number;
}

const prefix = 'intos.decision.task.v1.';
const listeners = new Set<() => void>();
const dirty = new Set<string>();
let snapshot: { tasks: DecisionTask[]; storageError: boolean } = { tasks: [], storageError: false };
let loaded = false;
export const taskTitleLimit = 240;

export function dateKey(value: Date): string {
  return [value.getFullYear().toString().padStart(4, '0'), String(value.getMonth() + 1).padStart(2, '0'), String(value.getDate()).padStart(2, '0')].join('-');
}

export function validDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  return dateKey(new Date(value + 'T12:00:00')) === value;
}

function validTime(value: unknown): value is string {
  return typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

function sortTasks(tasks: DecisionTask[]) {
  return tasks.sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id));
}

function readTask(raw: string | null, id: string): DecisionTask | undefined {
  if (!raw) return;
  try {
    const entry = JSON.parse(raw);
    if (entry?.id === id && typeof entry.title === 'string' && entry.title.trim() &&
        typeof entry.done === 'boolean' && (entry.date === '' || validDate(entry.date)) &&
        Number.isFinite(entry.createdAt)) {
      return { ...entry, time: entry.date && validTime(entry.time) ? entry.time : undefined };
    }
  } catch { /* Skip an incomplete local record without discarding others. */ }
}

function refresh() {
  loaded = true;
  try {
    const storage = workspaceStorage();
    const tasks = snapshot.tasks.filter(task => dirty.has(task.id));
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (!key?.startsWith(prefix)) continue;
      const id = key.slice(prefix.length);
      if (dirty.has(id)) continue;
      const task = readTask(storage.getItem(key), id);
      if (task) tasks.push(task);
    }
    snapshot = { tasks: sortTasks(tasks), storageError: dirty.size > 0 };
  } catch { snapshot = { ...snapshot, storageError: true }; }
}

function getSnapshot() {
  if (!loaded) refresh();
  return snapshot;
}

function onStorage(event: StorageEvent) {
  if (event.key === null || event.key.startsWith(prefix)) {
    refresh();
    listeners.forEach(listener => listener());
  }
}

function subscribe(listener: () => void) {
  if (!listeners.size) {
    if (!isDemoSession) window.addEventListener('storage', onStorage);
    refresh(); // Catch changes made while every task view was unmounted.
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (!listeners.size) window.removeEventListener('storage', onStorage);
  };
}

function change(id: string, task?: DecisionTask) {
  const tasks = getSnapshot().tasks.filter(entry => entry.id !== id);
  if (task) tasks.push(task);
  try {
    const storage = workspaceStorage();
    if (task) storage.setItem(prefix + id, JSON.stringify(task));
    else storage.removeItem(prefix + id);
    dirty.delete(id);
  } catch { dirty.add(id); }
  snapshot = { tasks: sortTasks(tasks), storageError: dirty.size > 0 };
  listeners.forEach(listener => listener());
}

function addTask(title: string, date = '', time = '') {
  const label = title.trim();
  if (!label || label.length > taskTitleLimit || (date && !validDate(date)) || (time && (!date || !validTime(time)))) return null;
  const id = globalThis.crypto?.randomUUID?.() ?? [Date.now().toString(36), Math.random().toString(36).slice(2)].join('-');
  change(id, { id, title: label, date, time: time || undefined, done: false, createdAt: Date.now() });
  return id;
}

function storedTask(id: string) {
  const existing = getSnapshot().tasks.find(task => task.id === id);
  if (!existing || dirty.has(id)) return existing;
  try { return readTask(workspaceStorage().getItem(prefix + id), id); }
  catch { return existing; }
}

function toggleTask(id: string) {
  const task = storedTask(id);
  if (task) change(id, { ...task, done: !task.done });
}

function updateTask(id: string, title: string, date: string, time?: string) {
  const label = title.trim();
  if (!label || label.length > taskTitleLimit || (date && !validDate(date)) || (time && (!date || !validTime(time)))) return false;
  const task = storedTask(id);
  if (!task) return false;
  change(id, { ...task, title: label, date, time: date ? (time ?? task.time) || undefined : undefined });
  return true;
}

function scheduleTask(id: string, date: string) {
  const task = storedTask(id);
  return task ? updateTask(id, task.title, date) : false;
}

function renameTask(id: string, title: string) {
  const task = storedTask(id);
  return task ? updateTask(id, title, task.date) : false;
}

function removeTask(id: string) { change(id); }

export function useDecisionTasks() {
  const state = useSyncExternalStore(subscribe, getSnapshot);
  return { ...state, addTask, toggleTask, updateTask, scheduleTask, renameTask, removeTask };
}
