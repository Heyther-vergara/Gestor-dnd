"use client";

import { ErrorMessage } from "@/components/errors/error-message";
import { themeScript } from "@/lib/theme";

import "./globals.css";

// Errores en el diseño raíz (ADR 0035). Reemplaza todo el documento, así que
// trae su propio <html>, los estilos y el tema guardado (ADR 0030). Sin
// `metadata`: aquí no se puede exportar, por eso el título va con <title>.
export default function GlobalError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  return (
    <html lang="es" suppressHydrationWarning>
      <head>
        <title>Algo salió mal · Gestor de personajes 5e</title>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-full font-sans antialiased">
        <ErrorMessage error={error} retry={retry} />
      </body>
    </html>
  );
}
