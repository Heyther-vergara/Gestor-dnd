import type { OriginTrait, SheetFeature } from "@/rules-engine/engine";

type Entry = { key: string; name: string; detail: string; description: string };

// Una lista de rasgos con su texto del SRD en español (ADR 0038). Cada uno se
// abre al tocarlo para que la hoja no sea larguísima en el celular.
function TraitList({ entries }: { entries: Entry[] }) {
  return (
    <ul className="grid gap-2">
      {entries.map((entry) => (
        <li key={entry.key}>
          <details className="rounded-lg border border-border bg-card p-3">
            <summary className="cursor-pointer">
              <span className="font-medium">{entry.name}</span>{" "}
              <span className="text-sm text-muted-foreground">
                · {entry.detail}
              </span>
            </summary>
            <p className="mt-2 text-sm whitespace-pre-line text-muted-foreground">
              {entry.description}
            </p>
          </details>
        </li>
      ))}
    </ul>
  );
}

// Rasgos de clase y subclase ya ganados (ADR 0016).
export function FeatureList({ features }: { features: SheetFeature[] }) {
  return (
    <TraitList
      entries={features.map((f) => ({
        key: `${f.sourceId}-${f.name}`,
        name: f.name,
        detail: `nivel ${f.level}`,
        description: f.description,
      }))}
    />
  );
}

// Rasgos de la especie y dote de origen del trasfondo.
export function OriginTraitList({ traits }: { traits: OriginTrait[] }) {
  return (
    <TraitList
      entries={traits.map((t) => ({
        key: `${t.source}-${t.name}`,
        name: t.name,
        detail: t.source === "species" ? "especie" : "dote de origen",
        description: t.description,
      }))}
    />
  );
}
