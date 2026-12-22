import AsyncStorage from '@react-native-async-storage/async-storage';
import { randomUUID } from 'expo-crypto';
import { createStore } from './store';
import type { Settings } from './types';

const KEY = 'settings';

/** Servidor por defecto de la app; se puede cambiar en Ajustes o al compilar. */
export const DEFAULT_SERVER_URL =
  process.env.EXPO_PUBLIC_SERVER_URL || 'https://cinap.christianferrer.cl';

export const settingsStore = createStore<Settings>({
  serverUrl: DEFAULT_SERVER_URL,
  deviceName: 'Tablet',
  deviceId: '',
  camera: 'front',
});

export async function loadSettings(): Promise<void> {
  const saved = JSON.parse((await AsyncStorage.getItem(KEY)) ?? '{}');
  // Ajuste retirado: la tarjeta dura 2 s fijos. Se descarta el valor guardado (p. ej. 4).
  delete saved.cardSeconds;
  delete saved.deviceKey; // ahora se inicia sesión con correo y contraseña
  const settings: Settings = { ...settingsStore.get(), ...saved };
  if (!settings.serverUrl) settings.serverUrl = DEFAULT_SERVER_URL;
  if (!settings.deviceId) {
    settings.deviceId = randomUUID();
    await AsyncStorage.setItem(KEY, JSON.stringify(settings));
  }
  settingsStore.set(settings);
}

export async function saveSettings(changes: Partial<Settings>): Promise<void> {
  const next = { ...settingsStore.get(), ...changes };
  await AsyncStorage.setItem(KEY, JSON.stringify(next));
  settingsStore.set(next);
}
