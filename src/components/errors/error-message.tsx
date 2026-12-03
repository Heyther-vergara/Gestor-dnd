"use client";

import Link from "next/link";

import { Button } from "@/components/ui/button";
import { errorCode } from "@/lib/error-code";

// El contenido de las pantallas de error (ADR 0035), compartido por
// `error.tsx` y `global-error.tsx`.
export function ErrorMessage({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  const code = errorCode(error);
  return (
    <main className="mx-auto grid w-full max-w-2xl content-start gap-4 px-4 py-10">
      <h1 className="font-heading text-3xl font-bold tracking-wide">
        Algo salió mal
      </h1>
      <p>
        Esta página tuvo un error. Tus personajes siguen guardados en este
        navegador y, si iniciaste sesión, en la nube.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => retry()}>Reintentar</Button>
        <Button asChild variant="outline">
          <Link href="/characters">Ir a Mis personajes</Link>
        </Button>
      </div>
      {code && (
        <p className="text-sm text-muted-foreground">
          Si vuelve a pasar, avísanos con este código:{" "}
          <code className="font-mono">{code}</code>
        </p>
      )}
    </main>
  );
}
