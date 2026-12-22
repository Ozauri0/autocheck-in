// Eventos activos, con caché para funcionar sin internet.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getDeviceEvents } from './api';
import { reachableStore } from './connection';
import { sessionStore } from './session';
import { settingsStore } from './settings';
import { createStore } from './store';
import type { EventItem } from './types';

const KEY = 'eventsCache';

export const eventsStore = createStore<{
  events: EventItem[];
  fromCache: boolean;
  loading: boolean;
  error?: string;
}>({ events: [], fromCache: false, loading: false });

export async function loadEventsCache(): Promise<void> {
  const cached = await AsyncStorage.getItem(KEY);
  if (cached) eventsStore.set({ ...eventsStore.get(), events: JSON.parse(cached), fromCache: true });
}

/** Al cerrar sesión: otro usuario no debe ver los eventos del anterior. */
export async function clearEvents(): Promise<void> {
  await AsyncStorage.removeItem(KEY);
  eventsStore.set({ events: [], fromCache: false, loading: false });
}

export async function refreshEvents(): Promise<void> {
  const token = sessionStore.get().session?.token;
  if (!token) return;
  eventsStore.set({ ...eventsStore.get(), loading: true });
  try {
    const events = await getDeviceEvents({ serverUrl: settingsStore.get().serverUrl, token });
    // La sesión pudo cambiar mientras se esperaba.
    if (sessionStore.get().session?.token !== token) return;
    await AsyncStorage.setItem(KEY, JSON.stringify(events));
    reachableStore.set(true);
    eventsStore.set({ events, fromCache: false, loading: false });
  } catch (e) {
    const { status, message } = e as { status?: number; message: string };
    reachableStore.set(status !== undefined);
    const { events } = eventsStore.get();
    eventsStore.set({ events, fromCache: events.length > 0, loading: false, error: message });
  }
}
