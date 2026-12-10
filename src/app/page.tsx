import Link from "next/link";

import { Button } from "@/components/ui/button";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center gap-6 px-4 py-16 text-center">
      <h1 className="font-heading text-4xl font-bold tracking-wide">
        Gestor de personajes
      </h1>
      <p className="max-w-md text-muted-foreground">
        Crea y gestiona hojas de personaje compatibles con 5e (reglas de 2024,
        SRD 5.2.1) y contenido homebrew. Por ahora: niveles 1 a 5.
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        <Button asChild>
          <Link href="/characters">Mis personajes</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/sheet/example">Ver hoja de ejemplo</Link>
        </Button>
      </div>
    </main>
  );
}
