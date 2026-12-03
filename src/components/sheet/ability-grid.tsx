import { abilityNames, formatModifier } from "@/lib/format";
import type { ComputedSheet } from "@/rules-engine/engine";
import { abilitySchema } from "@/rules-engine/schemas";

import { ProficiencyDot } from "./proficiency-dot";

// Las seis características como medallones (estilo "Grimorio", ADR 0038):
// el modificador grande dentro de la moneda, la puntuación en una pastilla
// abajo y, debajo de todo, la tirada de salvación con su marca de competencia.
// El círculo es un SVG decorativo; los números son texto HTML.
export function AbilityGrid({
  abilities,
  savingThrows,
}: Pick<ComputedSheet, "abilities" | "savingThrows">) {
  return (
    <ul className="grid grid-cols-3 gap-x-1.5 gap-y-3 sm:grid-cols-6">
      {abilitySchema.options.map((ability) => {
        const { score, modifier } = abilities[ability];
        const save = savingThrows[ability];
        return (
          <li key={ability} className="grid justify-items-center gap-1">
            <abbr
              title={abilityNames[ability].name}
              className="text-[0.7rem] font-semibold tracking-wider text-muted-foreground uppercase no-underline"
            >
              {abilityNames[ability].short}
            </abbr>
            <AbilityMedallion modifier={modifier} score={score} />
            <span className="mt-2.5 flex items-center justify-center gap-1 text-xs tabular-nums">
              <ProficiencyDot level={save.proficient ? "proficient" : "none"} />
              Salv. {formatModifier(save.modifier)}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function AbilityMedallion({
  modifier,
  score,
}: {
  modifier: number;
  score: number;
}) {
  return (
    <div className="relative grid size-[4.5rem] place-items-center">
      <svg
        viewBox="0 0 100 100"
        aria-hidden="true"
        className="absolute inset-0 size-full"
      >
        {/* Canto de la moneda y anillo dorado interior. */}
        <circle
          cx="50"
          cy="50"
          r="48"
          className="fill-card stroke-border"
          strokeWidth={2}
          vectorEffect="non-scaling-stroke"
        />
        <circle
          cx="50"
          cy="50"
          r="41"
          className="fill-none stroke-gold"
          strokeWidth={1}
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <span className="relative pb-1 text-2xl leading-none font-bold tabular-nums">
        {formatModifier(modifier)}
      </span>
      {/* Pastilla con la puntuación, montada sobre el borde de abajo. */}
      <span className="absolute bottom-0 left-1/2 min-w-9 -translate-x-1/2 translate-y-1/2 rounded-full border border-border bg-background px-1.5 text-center text-xs leading-4 text-muted-foreground tabular-nums">
        {score}
      </span>
    </div>
  );
}
