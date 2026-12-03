"use client";

import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { deleteMyData } from "@/lib/delete-my-data";
import { getSupabaseClient } from "@/lib/supabase/client";
import { createSupabaseCloudAccount } from "@/lib/supabase/cloud-account";

type State = "idle" | "confirming" | "deleting" | "failed" | "done";

// "Borrar mis datos" (ADR 0034): borra la cuenta en la nube (con todos sus
// personajes y, si la vinculaste, tu identidad de Google) y lo guardado en
// este navegador. Como el borrado de un personaje (ADR 0018), confirma en la
// misma página en vez de usar `confirm()`.
export function DeleteMyDataPanel({ onDeleted }: { onDeleted: () => void }) {
  const [state, setState] = useState<State>("idle");
  const cancelRef = useRef<HTMLButtonElement>(null);

  // Al abrir la confirmación, el foco va a "Cancelar" (la opción segura).
  useEffect(() => {
    if (state === "confirming") cancelRef.current?.focus();
  }, [state]);

  async function handleConfirm() {
    setState("deleting");
    const supabase = getSupabaseClient();
    let result: Awaited<ReturnType<typeof deleteMyData>>;
    try {
      result = await deleteMyData(
        window.localStorage,
        supabase ? createSupabaseCloudAccount(supabase) : null,
      );
    } catch {
      result = "cloud-failed";
    }
    if (result === "deleted") {
      setState("done");
      onDeleted();
    } else {
      setState("failed");
    }
  }

  const asking =
    state === "confirming" || state === "deleting" || state === "failed";

  return (
    <section
      aria-labelledby="delete-my-data-title"
      className="grid gap-3 rounded-lg border border-border bg-card p-3"
    >
      <h2
        id="delete-my-data-title"
        className="font-heading text-xl font-bold text-primary"
      >
        Borrar mis datos
      </h2>
      <p className="text-sm text-muted-foreground">
        Borra tu cuenta en la nube con todos tus personajes y, si la vinculaste,
        tu cuenta de Google. También borra los personajes y el homebrew de este
        navegador.
      </p>

      {state === "done" && (
        <p className="text-sm text-primary" role="status">
          Listo: se borraron tus datos.
        </p>
      )}

      {state === "idle" && (
        <Button
          variant="outline"
          size="sm"
          className="justify-self-start"
          onClick={() => setState("confirming")}
        >
          Borrar mis datos
        </Button>
      )}

      {asking && (
        <div
          role="group"
          aria-label="Confirmar borrado de mis datos"
          className="grid gap-2 border-t border-border pt-2"
        >
          <p className="text-sm">
            ¿Borrar <strong>todos</strong> tus datos? No se puede deshacer. Si
            quieres conservar algo, primero descarga tu copia de seguridad.
          </p>
          {state === "failed" && (
            <p className="text-sm text-destructive" role="alert">
              No se pudo borrar tu cuenta en la nube, así que no se borró nada.
              Revisa la conexión y prueba de nuevo.
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button
              variant="destructive"
              size="sm"
              onClick={handleConfirm}
              disabled={state === "deleting"}
            >
              {state === "deleting" ? "Borrando…" : "Sí, borrar todo"}
            </Button>
            <Button
              ref={cancelRef}
              variant="outline"
              size="sm"
              onClick={() => setState("idle")}
              disabled={state === "deleting"}
            >
              Cancelar
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
