import type { Metadata } from "next";
import Link from "next/link";

import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Página no encontrada · Gestor de personajes 5e",
};

// 404 propia, en español (ADR 0035).
export default function NotFound() {
  return (
    <main className="mx-auto grid w-full max-w-2xl content-start gap-4 px-4 py-10">
      <h1 className="font-heading text-3xl font-bold tracking-wide">
        No encontramos esta página
      </h1>
      <p>Puede que el enlace esté mal escrito o que la página ya no exista.</p>
      <div className="flex flex-wrap gap-2">
        <Button asChild>
          <Link href="/characters">Ir a Mis personajes</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/">Inicio</Link>
        </Button>
      </div>
    </main>
  );
}
