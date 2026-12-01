import { describe, expect, it } from "vitest";

import {
  BACKUP_FORMAT,
  BackupExportError,
  backupFileName,
  backupFileTooLargeError,
  backupTooManyCharactersError,
  createBackup,
  importCharacters,
  isBackupFileTooLarge,
  MAX_BACKUP_FILE_BYTES,
  mergeHomebrew,
  parseBackupFile,
} from "@/lib/character-backup";
import {
  type EnumerableStorage,
  listLocalCharacters,
  toSavedCharacter,
} from "@/lib/character-storage";
import {
  CharacterDeletedError,
  DeletedCharacter,
  type RemoteCharacterStore,
} from "@/lib/character-sync";
import { buildHomebrewItem, emptyHomebrewItemDraft } from "@/lib/homebrew";
import { newHomebrewLibrary } from "@/lib/homebrew-storage";
import { sampleCharacter } from "@/lib/sample-character";
import type { Character } from "@/rules-engine/schemas";
import { LIMITS } from "@/rules-engine/schemas/limits";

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

function memoryCloud(options: { fail?: boolean } = {}) {
  const rows = new Map<string, unknown>();
  const store: RemoteCharacterStore = {
    load: async (id) => rows.get(id) ?? null,
    async list() {
      if (options.fail) throw new Error("offline");
      return [...rows.values()];
    },
    async save(saved) {
      if (options.fail) throw new Error("offline");
      rows.set(saved.character.id, saved);
    },
    remove: async (id) => void rows.delete(id),
    reset: async (id) => void rows.delete(id),
  };
  return { store, rows };
}

function named(id: string, name: string): Character {
  return { ...sampleCharacter, id, name };
}

const earlier = new Date("2026-11-01T10:00:00.000Z");
const later = new Date("2026-11-02T10:00:00.000Z");
const now = new Date("2026-11-26T15:30:00.000Z");

function ring(libraryId: string, itemId: string) {
  const result = buildHomebrewItem(
    {
      ...emptyHomebrewItemDraft,
      name: "Anillo de protección",
      bonuses: [{ target: "ac", value: 1 }],
    },
    libraryId,
    itemId,
  );
  if (!result.ok) throw new Error(result.errors.join(" "));
  return result.item;
}

describe("createBackup / parseBackupFile", () => {
  it("round-trips characters and homebrew", () => {
    const library = newHomebrewLibrary("abc123");
    const withRing = {
      ...library,
      items: [ring(library.package.id, "anillo-abc123")],
    };
    const saved = [toSavedCharacter(named("ana", "Ana"), earlier)];
    const text = createBackup(saved, withRing, now);

    const result = parseBackupFile(text);
    expect(result).toEqual({
      ok: true,
      backup: {
        exportedAt: now.toISOString(),
        characters: saved,
        homebrew: withRing,
      },
    });
  });

  it("works without homebrew", () => {
    const saved = [toSavedCharacter(named("ana", "Ana"), earlier)];
    const result = parseBackupFile(createBackup(saved, null, now));
    expect(result.ok && result.backup.homebrew).toBeNull();
  });

  it("exports the maximum number of characters and rejects one more", () => {
    const saved = Array.from({ length: LIMITS.list }, (_, index) =>
      toSavedCharacter(named(`personaje-${index}`, "Ana"), earlier),
    );
    expect(parseBackupFile(createBackup(saved, null, now)).ok).toBe(true);
    const extra = toSavedCharacter(named("extra", "Ana"), earlier);
    expect(() => createBackup([...saved, extra], null, now)).toThrow(
      backupTooManyCharactersError,
    );
  });

  it("enforces the UTF-8 size limit on export and import", () => {
    const name = "ñ".repeat(MAX_BACKUP_FILE_BYTES / 2);
    const saved = [toSavedCharacter(named("ana", name), earlier)];
    expect(() => createBackup(saved, null, now)).toThrow(BackupExportError);
    expect(() => createBackup(saved, null, now)).toThrow(
      backupFileTooLargeError,
    );
    expect(parseBackupFile(JSON.stringify(name))).toEqual({
      ok: false,
      error: backupFileTooLargeError,
    });
  });

  it("names the file with the date", () => {
    expect(backupFileName(now)).toBe("gestor-dnd-copia-2026-11-26.json");
  });

  it("rejects text that is not JSON", () => {
    expect(parseBackupFile("hola")).toEqual({
      ok: false,
      error: "El archivo no es un JSON válido.",
    });
  });

  it("rejects other files, like a homebrew class", () => {
    const result = parseBackupFile(
      JSON.stringify({ format: "gestor-dnd/homebrew-class", version: 1 }),
    );
    expect(result.ok).toBe(false);
  });

  it("rejects a backup with an invalid character", () => {
    const saved = toSavedCharacter(named("ana", "Ana"), earlier);
    const text = JSON.stringify({
      format: BACKUP_FORMAT,
      version: 1,
      exportedAt: now.toISOString(),
      characters: [{ ...saved, character: { ...saved.character, name: "" } }],
      homebrew: null,
    });
    expect(parseBackupFile(text).ok).toBe(false);
  });

  it("rejects a backup with two characters with the same id", () => {
    const saved = toSavedCharacter(named("ana", "Ana"), earlier);
    const text = JSON.stringify({
      format: BACKUP_FORMAT,
      version: 1,
      exportedAt: now.toISOString(),
      characters: [saved, saved],
      homebrew: null,
    });
    expect(parseBackupFile(text).ok).toBe(false);
  });

  // ADR 0023: el tamaño se mira antes de leer el archivo.
  it("rejects files that are too large", () => {
    expect(isBackupFileTooLarge(MAX_BACKUP_FILE_BYTES)).toBe(false);
    expect(isBackupFileTooLarge(MAX_BACKUP_FILE_BYTES + 1)).toBe(true);
    expect(parseBackupFile(" ".repeat(MAX_BACKUP_FILE_BYTES + 1)).ok).toBe(
      false,
    );
  });
});

describe("mergeHomebrew", () => {
  const library = newHomebrewLibrary("abc123");
  const a = ring(library.package.id, "anillo-a");
  const b = ring(library.package.id, "anillo-b");

  it("does nothing when the backup has no homebrew", () => {
    expect(mergeHomebrew(library, null)).toEqual({
      status: "none",
      library,
    });
  });

  it("restores the backup homebrew when the browser has none", () => {
    const incoming = { ...library, items: [a] };
    expect(mergeHomebrew(null, incoming)).toEqual({
      status: "restored",
      library: incoming,
    });
  });

  it("adds missing content of the same package and keeps the browser's copy", () => {
    const changedA = { ...a, name: "Otro nombre" };
    const current = { ...library, items: [a] };
    const incoming = { ...library, items: [changedA, b] };
    expect(mergeHomebrew(current, incoming)).toEqual({
      status: "merged",
      library: { ...library, items: [a, b] },
    });
  });

  // Los personajes apuntan al id del paquete: mezclar dos paquetes distintos
  // cambiaría ids y rompería esas referencias.
  it("keeps the browser homebrew when the packages are different", () => {
    const other = newHomebrewLibrary("zzz999");
    expect(mergeHomebrew(other, { ...library, items: [a] })).toEqual({
      status: "conflict",
      library: other,
    });
  });
});

describe("importCharacters", () => {
  it("saves new characters in the browser and the cloud", async () => {
    const local = memoryStorage();
    const cloud = memoryCloud();
    const ana = toSavedCharacter(named("ana", "Ana"), earlier);

    const result = await importCharacters(local, cloud.store, [], [ana]);

    expect(result).toMatchObject({
      imported: 1,
      pending: 0,
      cloudFailed: false,
    });
    expect(listLocalCharacters(local)).toEqual([ana]);
    expect(cloud.rows.get("ana")).toEqual(ana);
  });

  it("replaces an older copy and keeps the import date", async () => {
    const local = memoryStorage();
    const old = toSavedCharacter(named("ana", "Ana vieja"), earlier);
    const fresh = toSavedCharacter(named("ana", "Ana"), later);

    const result = await importCharacters(local, null, [old], [fresh]);

    expect(result.imported).toBe(1);
    expect(listLocalCharacters(local)).toEqual([fresh]);
  });

  // Igual que al sincronizar (ADR 0013): no se pisa una copia más nueva.
  it("skips characters that are newer here", async () => {
    const local = memoryStorage();
    const cloud = memoryCloud();
    const mine = toSavedCharacter(named("ana", "Ana nueva"), later);
    const backup = toSavedCharacter(named("ana", "Ana vieja"), earlier);

    const result = await importCharacters(local, cloud.store, [mine], [backup]);

    expect(result).toMatchObject({
      imported: 0,
      skipped: 1,
      cloudFailed: false,
    });
    expect(listLocalCharacters(local)).toEqual([]);
    expect(cloud.rows.size).toBe(0);
  });

  it("defers import when the cloud cannot confirm deletion status", async () => {
    const local = memoryStorage();
    const cloud = memoryCloud({ fail: true });
    const ana = toSavedCharacter(named("ana", "Ana"), earlier);

    const result = await importCharacters(local, cloud.store, [], [ana]);

    expect(result).toMatchObject({ imported: 0, pending: 1 });
    expect(listLocalCharacters(local)).toEqual([]);
  });

  it("restores a deleted character under a new ID", async () => {
    const local = memoryStorage();
    const cloud = memoryCloud();
    const ana = toSavedCharacter(named("ana", "Ana"), earlier);
    const deletion = new DeletedCharacter("ana");
    cloud.rows.set("ana", deletion);

    const result = await importCharacters(local, cloud.store, [], [ana]);

    expect(result).toMatchObject({ imported: 1, restoredAsNew: 1 });
    const [saved] = listLocalCharacters(local);
    expect(saved.character.id).not.toBe("ana");
    expect(saved.character).toEqual({
      ...ana.character,
      id: saved.character.id,
    });
    expect(cloud.rows.get("ana")).toBe(deletion);
    expect(cloud.rows.get(saved.character.id)).toEqual(saved);
  });

  it("restores under a new ID when deletion wins during import", async () => {
    const local = memoryStorage();
    const cloud = memoryCloud();
    const save = cloud.store.save;
    cloud.store.save = async (saved) => {
      if (saved.character.id === "ana") {
        cloud.rows.set("ana", new DeletedCharacter("ana"));
        throw new CharacterDeletedError();
      }
      await save(saved);
    };
    const ana = toSavedCharacter(named("ana", "Ana"), earlier);

    const result = await importCharacters(local, cloud.store, [], [ana]);

    expect(result).toMatchObject({ imported: 1, restoredAsNew: 1, pending: 0 });
    const [saved] = listLocalCharacters(local);
    expect(saved.character.id).not.toBe("ana");
    expect(cloud.rows.get(saved.character.id)).toEqual(saved);
  });
});
