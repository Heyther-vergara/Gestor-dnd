import { cn } from "@/lib/utils";

// Escudo heráldico para la Clase de Armadura (estilo "Grimorio", ADR 0038).
// El dibujo es un SVG decorativo detrás; "CA" y el número son texto HTML, así
// usan la misma fuente que el resto de la hoja y los lectores de pantalla los
// leen como texto normal. Los colores salen de los tokens (card, border,
// gold), así sigue el modo claro u oscuro sin código extra.
// `md` es para la fila de combate; `sm` para la cabecera fija.
export function AcShield({
  ac,
  size = "md",
}: {
  ac: number;
  size?: "sm" | "md";
}) {
  return (
    <div
      className={cn(
        "relative mx-auto grid aspect-[60/74] shrink-0 place-content-center justify-items-center text-center",
        size === "md" ? "w-16 pb-2" : "w-10 pb-1.5",
      )}
    >
      <svg
        viewBox="0 0 60 74"
        aria-hidden="true"
        className="absolute inset-0 size-full overflow-visible"
      >
        {/* Escudo "de calor" (heater): recto arriba y en punta abajo. */}
        <path
          d="M3 3 H57 V30 C57 50 45 62 30 71 C15 62 3 50 3 30 Z"
          className="fill-card stroke-border"
          strokeWidth={2}
          vectorEffect="non-scaling-stroke"
        />
        {/* Filete dorado interior, como el doble marco de las casillas. */}
        <path
          d="M8.5 8.5 H51.5 V30 C51.5 47 41.5 57 30 64.5 C18.5 57 8.5 47 8.5 30 Z"
          className="fill-none stroke-gold"
          strokeWidth={1}
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <span
        className={cn(
          "relative font-semibold tracking-wider text-muted-foreground uppercase",
          size === "md" ? "text-[0.6rem]" : "text-[0.5rem] leading-none",
        )}
      >
        CA
      </span>
      <span
        className={cn(
          "relative leading-tight font-bold tabular-nums",
          size === "md" ? "text-2xl" : "text-base leading-none",
        )}
      >
        {ac}
      </span>
    </div>
  );
}
