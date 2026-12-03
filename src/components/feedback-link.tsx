import { opensInNewTab, resolveFeedbackUrl } from "@/lib/feedback";

// Server Component: solo es un enlace, no necesita JavaScript en el navegador.
// La URL se lee al compilar (NEXT_PUBLIC_*), igual que las demás variables.
const FEEDBACK_URL = resolveFeedbackUrl(process.env.NEXT_PUBLIC_FEEDBACK_URL);

export function FeedbackLink() {
  const newTab = opensInNewTab(FEEDBACK_URL);
  return (
    <a
      href={FEEDBACK_URL}
      className="underline underline-offset-4 hover:text-primary"
      // noopener: la página nueva no puede tocar esta pestaña.
      // noreferrer: no le contamos de qué página (ni de qué personaje) vienes.
      {...(newTab
        ? { target: "_blank", rel: "noopener noreferrer" }
        : { rel: "noreferrer" })}
    >
      Enviar comentarios
      {newTab && <span className="sr-only"> (se abre en otra pestaña)</span>}
    </a>
  );
}
