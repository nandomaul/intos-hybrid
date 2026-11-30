import { useCallback, useSyncExternalStore } from 'react';
import type { MapChatPin } from '../decision/mapChatContext';
import { workspaceStorage } from '../decision/workspaceStorage';
import type { MapCoordinates } from './BogorStreetMap';

export interface MapView {
  pin: MapChatPin;
  center: MapCoordinates;
  zoom: number;
  mode: 'automatic' | 'manual';
  centered: boolean;
}

type LocationChoice = 'follow' | 'manual' | 'ask';
const choiceKey = 'intos:maps:location-choice:v1';
const views = new Map<string, MapView>();
const listeners = new Set<() => void>();
let localChoice: LocationChoice = 'ask';

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

function notify() { listeners.forEach(listener => listener()); }

export function useMapView(key: string, initialView: MapView) {
  const view = useSyncExternalStore(subscribe, () => views.get(key) ?? initialView);
  const update = useCallback((edit: (previous: MapView) => MapView) => {
    const previous = views.get(key) ?? initialView;
    const next = edit(previous);
    if (next === previous) return;
    views.set(key, next);
    notify();
  }, [key, initialView]);
  return [view, update] as const;
}

function locationChoice(): LocationChoice {
  try {
    const value = workspaceStorage().getItem(choiceKey);
    return value === 'follow' || value === 'manual' ? value : localChoice;
  } catch { return localChoice; }
}

export function useLocationChoice() {
  return useSyncExternalStore(subscribe, locationChoice);
}

export function rememberLocationChoice(choice: LocationChoice) {
  localChoice = choice;
  try { workspaceStorage().setItem(choiceKey, choice); } catch { /* Tab memory is sufficient. */ }
  notify();
}
