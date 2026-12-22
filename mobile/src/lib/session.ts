// Sesión del usuario de la app: las mismas cuentas que la web.
import * as SecureStore from 'expo-secure-store';
import { login, setUnauthorizedHandler } from './api';
import { createStore } from './store';

const KEY = 'session';

export interface Session {
  token: string;
  email: string;
  name: string;
  role: 'admin' | 'ayudante';
}

/** `expired`: el servidor rechazó el token; se sigue escaneando, sin enviar. */
export const sessionStore = createStore<{ session: Session | null; expired: boolean }>({
  session: null,
  expired: false,
});

setUnauthorizedHandler((token) => {
  const { session, expired } = sessionStore.get();
  if (session?.token === token && !expired) sessionStore.set({ session, expired: true });
});

export async function loadSession(): Promise<void> {
  const saved = await SecureStore.getItemAsync(KEY);
  if (saved) sessionStore.set({ session: JSON.parse(saved), expired: false });
}

export async function signIn(serverUrl: string, email: string, password: string): Promise<void> {
  const { token, admin } = await login(serverUrl, email.trim(), password);
  const session: Session = { token, email: admin.email, name: admin.name, role: admin.role };
  await SecureStore.setItemAsync(KEY, JSON.stringify(session));
  sessionStore.set({ session, expired: false });
}

export async function signOut(): Promise<void> {
  await SecureStore.deleteItemAsync(KEY);
  sessionStore.set({ session: null, expired: false });
}
