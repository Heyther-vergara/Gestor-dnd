// "Borrar mis datos" (ADR 0034): borra la cuenta en la nube y lo guardado en
// este navegador.
//
// Como `google-account`, no importa Supabase: recibe la nube como interfaz
// (`CloudAccount`) y se testea con una falsa. La real está en
// `lib/supabase/cloud-account.ts`.

import {
  characterStorageKey,
  type EnumerableStorage,
} from "./character-storage";
import { HOMEBREW_STORAGE_KEY } from "./homebrew-storage";

export type CloudAccount = {
  // ¿Hay un usuario en la nube para este navegador?
  hasAccount(): Promise<boolean>;
  // Borra el usuario y, en cascada, todo lo suyo. Lanza si falla.
  deleteAccount(): Promise<void>;
  // Olvida la sesión en este navegador (el usuario ya no existe).
  forgetSession(): Promise<void>;
};

export type DeleteMyDataResult = "deleted" | "cloud-failed";

// Primero la nube: si falla, no se toca nada local, así la persona puede
// reintentar sin haber perdido sus copias. Si la nube sale bien, se borran los
// personajes y el homebrew de este navegador.
// `cloud` es null cuando Supabase no está configurado: solo hay datos locales.
export async function deleteMyData(
  local: EnumerableStorage,
  cloud: CloudAccount | null,
): Promise<DeleteMyDataResult> {
  if (cloud && (await cloud.hasAccount())) {
    try {
      await cloud.deleteAccount();
    } catch {
      return "cloud-failed";
    }
    // El usuario ya no existe: si olvidar la sesión falla, no importa.
    await cloud.forgetSession().catch(() => undefined);
  }
  // Todas las claves de personajes, también las que ya no pasan la
  // validación (`listLocalCharacters` las saltea).
  const prefix = characterStorageKey("");
  const keys: string[] = [];
  for (let i = 0; i < local.length; i++) {
    const key = local.key(i);
    if (key?.startsWith(prefix)) keys.push(key);
  }
  for (const key of keys) local.removeItem(key);
  local.removeItem(HOMEBREW_STORAGE_KEY);
  return "deleted";
}
