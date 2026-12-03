// Enlace "Enviar comentarios" del pie de página (ADR 0038).
//
// La app no guarda comentarios: el enlace abre un formulario externo y la
// persona decide qué escribir. Así no recogemos datos personales ni sumamos
// dependencias, y la CSP no cambia (un enlace no es una petición de JS).
//
// Es TypeScript puro para poder testearlo.

// Por defecto: el formulario de issues del repo (.github/ISSUE_TEMPLATE).
export const DEFAULT_FEEDBACK_URL =
  "https://github.com/Heyther-vergara/Gestor-dnd/issues/new?template=comentarios.yml";

// Solo se aceptan enlaces https:// (p. ej. un formulario de Google) o
// mailto:. Cualquier otra cosa (javascript:, http://, texto suelto) se
// ignora y se usa el valor por defecto: así un error al configurar la
// variable no puede convertir el enlace en un agujero.
export function resolveFeedbackUrl(value: string | undefined): string {
  const trimmed = value?.trim();
  if (!trimmed) return DEFAULT_FEEDBACK_URL;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "mailto:") {
      return parsed.href;
    }
  } catch {
    // URL inválida: se usa el valor por defecto.
  }
  return DEFAULT_FEEDBACK_URL;
}

// Un formulario en otra página se abre en una pestaña nueva para no perder
// la hoja; un mailto abre el programa de correo y no necesita pestaña.
export function opensInNewTab(url: string): boolean {
  return !url.startsWith("mailto:");
}
