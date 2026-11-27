// Senha do app (PIN de 6 dígitos) pedida ao abrir e ao voltar do segundo plano.
// Guarda só salt + hash SHA-256 (nunca o PIN), no SecureStore do aparelho; na web, no localStorage.
import { Platform } from 'react-native';
import * as Crypto from 'expo-crypto';
import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';
import { create } from 'zustand';

export const PIN_LENGTH = 6;
/** tempo em segundo plano depois do qual o app volta a pedir a senha */
export const RELOCK_AFTER_MS = 30_000;
const MAX_ATTEMPTS = 5;
const LOCKOUT_MS = 30_000;

interface StoredPin {
  salt: string;
  hash: string;
  biometric: boolean;
}

const keyFor = (userId: string) => `nl.pin.${userId.replace(/[^A-Za-z0-9._-]/g, '_')}`;

async function read(key: string): Promise<StoredPin | null> {
  const raw = Platform.OS === 'web' ? globalThis.localStorage?.getItem(key) ?? null : await SecureStore.getItemAsync(key);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as StoredPin;
  } catch {
    return null;
  }
}

async function write(key: string, value: StoredPin | null) {
  if (Platform.OS === 'web') {
    if (value) globalThis.localStorage?.setItem(key, JSON.stringify(value));
    else globalThis.localStorage?.removeItem(key);
    return;
  }
  if (value) await SecureStore.setItemAsync(key, JSON.stringify(value));
  else await SecureStore.deleteItemAsync(key);
}

const digest = (salt: string, pin: string) => Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${salt}:${pin}`);

export async function biometricAvailable(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    return (await LocalAuthentication.hasHardwareAsync()) && (await LocalAuthentication.isEnrolledAsync());
  } catch {
    return false;
  }
}

interface AppLockState {
  userId: string | null;
  enabled: boolean;
  biometric: boolean;
  locked: boolean;
  /** pedir para criar a senha logo após o login (até o usuário criar ou dispensar) */
  promptSetup: boolean;
  attempts: number;
  lockedUntil: number;
  load(userId: string, askSetup: boolean): Promise<void>;
  setPin(pin: string, biometric: boolean): Promise<void>;
  disable(): Promise<void>;
  setBiometric(on: boolean): Promise<void>;
  verify(pin: string): Promise<'ok' | 'wrong' | 'blocked'>;
  unlockWithBiometrics(): Promise<boolean>;
  lock(): void;
  dismissSetup(): void;
  reset(): void;
}

export const useAppLock = create<AppLockState>((set, get) => ({
  userId: null,
  enabled: false,
  biometric: false,
  locked: false,
  promptSetup: false,
  attempts: 0,
  lockedUntil: 0,

  async load(userId, askSetup) {
    const stored = await read(keyFor(userId));
    const dismissed = Platform.OS === 'web' ? globalThis.localStorage?.getItem(`${keyFor(userId)}.skip`) : await SecureStore.getItemAsync(`${keyFor(userId)}.skip`);
    set({ userId, enabled: !!stored, biometric: !!stored?.biometric, locked: !!stored, promptSetup: !stored && askSetup && !dismissed, attempts: 0, lockedUntil: 0 });
  },

  async setPin(pin, biometric) {
    const userId = get().userId;
    if (!userId || !new RegExp(`^\\d{${PIN_LENGTH}}$`).test(pin)) throw new Error(`A senha precisa ter ${PIN_LENGTH} números.`);
    const salt = Crypto.randomUUID();
    await write(keyFor(userId), { salt, hash: await digest(salt, pin), biometric });
    set({ enabled: true, biometric, locked: false, promptSetup: false, attempts: 0 });
  },

  async disable() {
    const userId = get().userId;
    if (userId) await write(keyFor(userId), null);
    set({ enabled: false, biometric: false, locked: false });
  },

  async setBiometric(on) {
    const userId = get().userId;
    const stored = userId ? await read(keyFor(userId)) : null;
    if (!userId || !stored) return;
    await write(keyFor(userId), { ...stored, biometric: on });
    set({ biometric: on });
  },

  async verify(pin) {
    const { userId, lockedUntil, attempts } = get();
    if (Date.now() < lockedUntil) return 'blocked';
    const stored = userId ? await read(keyFor(userId)) : null;
    if (!stored) {
      set({ locked: false });
      return 'ok';
    }
    if ((await digest(stored.salt, pin)) === stored.hash) {
      set({ locked: false, attempts: 0, lockedUntil: 0 });
      return 'ok';
    }
    const n = attempts + 1;
    // após 5 erros seguidos, espera 30 s antes de tentar de novo
    set(n >= MAX_ATTEMPTS ? { attempts: 0, lockedUntil: Date.now() + LOCKOUT_MS } : { attempts: n });
    return n >= MAX_ATTEMPTS ? 'blocked' : 'wrong';
  },

  async unlockWithBiometrics() {
    if (!get().biometric || !(await biometricAvailable())) return false;
    const r = await LocalAuthentication.authenticateAsync({ promptMessage: 'Desbloquear o Northline', cancelLabel: 'Usar senha', disableDeviceFallback: true });
    if (r.success) set({ locked: false, attempts: 0 });
    return r.success;
  },

  lock() {
    if (get().enabled) set({ locked: true });
  },

  dismissSetup() {
    const userId = get().userId;
    if (userId) {
      if (Platform.OS === 'web') globalThis.localStorage?.setItem(`${keyFor(userId)}.skip`, '1');
      else void SecureStore.setItemAsync(`${keyFor(userId)}.skip`, '1');
    }
    set({ promptSetup: false });
  },

  reset() {
    set({ userId: null, enabled: false, biometric: false, locked: false, promptSetup: false, attempts: 0, lockedUntil: 0 });
  },
}));
