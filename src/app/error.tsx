"use client";

import { ErrorMessage } from "@/components/errors/error-message";

// Errores dentro de una página (ADR 0035). El diseño de la app (pie, tema)
// sigue visible: esto reemplaza solo el contenido de la página.
export default function Error({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  return <ErrorMessage error={error} retry={retry} />;
}
