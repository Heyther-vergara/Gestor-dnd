"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { BackupPanel } from "@/components/characters/backup-panel";
import { CharacterListItem } from "@/components/characters/character-list-item";
import { DeleteMyDataPanel } from "@/components/characters/delete-my-data-panel";
import { GoogleAccountPanel } from "@/components/characters/google-account-panel";
import { useHomebrewIndex } from "@/components/homebrew/content-index";
import { Button } from "@/components/ui/button";
import type { SavedCharacter } from "@/lib/character-storage";
import { deleteCharacter, listCharacters } from "@/lib/character-sync";
import { characterSubtitle } from "@/lib/format";
import { getCharacterStore } from "@/lib/supabase/character-store";

type ListState =
  | { status: "loading" }
  | { status: "loaded"; characters: SavedCharacter[]; where: "cloud" | "local" }
  | { status: "unavailable" };

// "Mis personajes" (ADR 0015): los personajes de este usuario, de la nube y
// del navegador. Es un Client Component porque lo guardado solo existe en el
// navegador (localStorage y la sesión de Supabase).
export function CharacterList() {
  // Para nombrar las clases homebrew en la lista (ADR 0020).
  // Sube al importar una copia (ADR 0026): vuelve a leer lo guardado.
  const [reloadKey, setReloadKey] = useState(0);
  const index = useHomebrewIndex(reloadKey);
  const [state, setState] = useState<ListState>({ status: "loading" });
  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  useEffect(() => {
    let cancelled = false;
    let local: Storage;
    try {
      local = window.localStorage;
    } catch {
      // El efecto corre después del render: aquí sí se puede cambiar el estado.
      queueMicrotask(() => setState({ status: "unavailable" }));
      return;
    }
    listCharacters(local, getCharacterStore())
      .then((result) => {
        if (!cancelled) setState({ status: "loaded", ...result });
      })
      .catch(() => {
        if (!cancelled) setState({ status: "unavailable" });
      });
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  // Borra en la nube y en el navegador; si sale bien, saca la fila de la lista.
  async function handleDelete(characterId: string): Promise<boolean> {
    let ok: boolean;
    try {
      ok = await deleteCharacter(
        window.localStorage,
        getCharacterStore(),
        characterId,
      );
    } catch {
      ok = false;
    }
    if (ok) {
      setState((current) =>
        current.status === "loaded"
          ? {
              ...current,
              characters: current.characters.filter(
                (saved) => saved.character.id !== characterId,
              ),
            }
          : current,
      );
    }
    return ok;
  }

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap gap-2">
        <Button asChild>
          <Link href="/characters/new">Crear personaje</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/homebrew">Objetos homebrew</Link>
        </Button>
      </div>

      <GoogleAccountPanel onAccountChanged={reload} />

      {state.status === "loading" && (
        <p className="text-muted-foreground" role="status">
          Buscando tus personajes…
        </p>
      )}

      {state.status === "unavailable" && (
        <p className="text-muted-foreground" role="status">
          Este navegador no permite leer lo guardado.
        </p>
      )}

      {state.status === "loaded" && state.characters.length === 0 && (
        <p className="text-muted-foreground">
          Todavía no tienes personajes. Crea el primero.
        </p>
      )}

      {state.status === "loaded" && state.characters.length > 0 && (
        <ul className="grid gap-2">
          {state.characters.map(({ character }) => (
            <CharacterListItem
              key={character.id}
              character={character}
              subtitle={characterSubtitle(character, index)}
              onDelete={handleDelete}
            />
          ))}
        </ul>
      )}

      {state.status === "loaded" && state.where === "local" && (
        <p className="text-sm text-muted-foreground">
          Sin conexión con la nube: se muestran los personajes de este
          navegador.
        </p>
      )}

      {state.status === "loaded" && (
        <BackupPanel characters={state.characters} onImported={reload} />
      )}

      {state.status === "loaded" && <DeleteMyDataPanel onDeleted={reload} />}
    </div>
  );
}
