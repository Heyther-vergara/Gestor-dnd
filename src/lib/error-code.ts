// El código corto que se muestra en las pantallas de error (ADR 0035).
//
// En producción, Next.js no manda al navegador el mensaje de un error del
// servidor (podría tener datos sensibles): manda un `digest`, un hash que
// también aparece en los registros de Vercel. Mostrarlo permite que alguien
// diga "me salió el error 1234…" y se pueda buscar.
// Los errores del navegador no tienen digest: ahí no hay código que mostrar.
export function errorCode(error: unknown): string | null {
  if (typeof error !== "object" || error === null) return null;
  if (!("digest" in error)) return null;
  const { digest } = error;
  return typeof digest === "string" && digest.length > 0 ? digest : null;
}
