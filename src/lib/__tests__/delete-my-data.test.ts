import { describe, expect, it } from "vitest";

import {
  type EnumerableStorage,
  listLocalCharacters,
  saveCharacter,
} from "@/lib/character-storage";
import { type CloudAccount, deleteMyData } from "@/lib/delete-my-data";
import { HOMEBREW_STORAGE_KEY } from "@/lib/homebrew-storage";
import { sampleCharacter } from "@/lib/sample-character";

function memoryStorage(): EnumerableStorage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    key: (i) => [...data.keys()][i] ?? null,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
}

function storageWithData() {
  const local = memoryStorage();
  saveCharacter(local, sampleCharacter);
  local.setItem(HOMEBREW_STORAGE_KEY, "{}");
  local.setItem("gestor-dnd:theme", "dark");
  return local;
}

function fakeCloud(
  options: { account?: boolean; fail?: boolean; forgetFails?: boolean } = {},
) {
  const calls: string[] = [];
  const cloud: CloudAccount = {
    hasAccount: async () => options.account ?? true,
    async deleteAccount() {
      calls.push("delete");
      if (options.fail) throw new Error("offline");
    },
    async forgetSession() {
      calls.push("forget");
      if (options.forgetFails) throw new Error("offline");
    },
  };
  return { cloud, calls };
}

describe("deleteMyData", () => {
  it("borra la cuenta, olvida la sesión y limpia personajes y homebrew", async () => {
    const local = storageWithData();
    const { cloud, calls } = fakeCloud();

    expect(await deleteMyData(local, cloud)).toBe("deleted");
    expect(calls).toEqual(["delete", "forget"]);
    expect(listLocalCharacters(local)).toEqual([]);
    expect(local.getItem(HOMEBREW_STORAGE_KEY)).toBeNull();
  });

  it("también borra copias de personajes que ya no son válidas", async () => {
    const local = storageWithData();
    local.setItem("gestor-dnd:character:roto", "{no es json");
    await deleteMyData(local, fakeCloud().cloud);
    expect(local.getItem("gestor-dnd:character:roto")).toBeNull();
  });

  it("deja otras preferencias del navegador, como el tema", async () => {
    const local = storageWithData();
    await deleteMyData(local, fakeCloud().cloud);
    expect(local.getItem("gestor-dnd:theme")).toBe("dark");
  });

  it("si la nube falla, no borra nada local para poder reintentar", async () => {
    const local = storageWithData();
    const { cloud, calls } = fakeCloud({ fail: true });

    expect(await deleteMyData(local, cloud)).toBe("cloud-failed");
    expect(calls).toEqual(["delete"]);
    expect(listLocalCharacters(local)).toHaveLength(1);
    expect(local.getItem(HOMEBREW_STORAGE_KEY)).toBe("{}");
  });

  it("si olvidar la sesión falla, igual termina: el usuario ya no existe", async () => {
    const local = storageWithData();
    const { cloud } = fakeCloud({ forgetFails: true });

    expect(await deleteMyData(local, cloud)).toBe("deleted");
    expect(listLocalCharacters(local)).toEqual([]);
  });

  it("sin usuario en la nube, solo limpia el navegador", async () => {
    const local = storageWithData();
    const { cloud, calls } = fakeCloud({ account: false });

    expect(await deleteMyData(local, cloud)).toBe("deleted");
    expect(calls).toEqual([]);
    expect(listLocalCharacters(local)).toEqual([]);
  });

  it("sin Supabase configurado, solo limpia el navegador", async () => {
    const local = storageWithData();
    expect(await deleteMyData(local, null)).toBe("deleted");
    expect(listLocalCharacters(local)).toEqual([]);
  });
});
