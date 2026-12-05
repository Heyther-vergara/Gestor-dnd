// Pasa los rasgos de clase y subclase de src/content/srd-2024/ al texto
// oficial del SRD 5.2.1 en español (ADR 0038, mismo método que los conjuros
// en ADR 0031). No traduce nada: copia el nombre y el texto de cada rasgo, y
// la presentación de cada subclase, del documento de Wizards (CC-BY-4.0).
//
// Uso: pnpm content:classes-es [ruta al .txt]
// Por defecto lee docs/reference/srd-5.2.1-es.txt (fuera de git, ver el
// README de esa carpeta). Hay que correrlo después de `pnpm content:import`,
// que vuelve a escribir los rasgos en inglés.

import { readFile, writeFile } from "node:fs/promises";

import type { Content } from "@/rules-engine/schemas";

import { joinLines, srdLines } from "./lib/srd-es-text.mts";

type ClassLike = Extract<Content, { type: "class" | "subclass" }>;

const DEFAULT_SOURCE = new URL(
  "../docs/reference/srd-5.2.1-es.txt",
  import.meta.url,
);
const FILES = ["classes.json", "subclasses.json"].map(
  (f) => new URL(`../src/content/srd-2024/${f}`, import.meta.url),
);

type Section = {
  // Nombre en español, como lo titula el SRD.
  name: string;
  // Línea del SRD donde empieza la clase o la subclase. Los rasgos se buscan
  // desde ahí, así "Nivel 4: Mejora de característica" es la del guerrero y
  // no la del bárbaro.
  start: string;
  // Nombre en inglés (el de 5e-bits) → título del rasgo en el SRD en español.
  features: Record<string, string>;
};

const SECTIONS: Record<string, Section> = {
  fighter: {
    name: "Guerrero",
    start: "Rasgos de clase de guerrero",
    features: {
      "Fighting Style": "Estilo de combate",
      "Second Wind": "Tomar aliento",
      "Weapon Mastery": "Maestría con armas",
      "Action Surge": "Acción súbita",
      "Tactical Mind": "Mente táctica",
      "Fighter Subclass": "Subclase de guerrero",
      "Ability Score Improvement": "Mejora de característica",
      "Extra Attack": "Ataque adicional",
      "Tactical Shift": "Desplazamiento táctico",
    },
  },
  wizard: {
    name: "Mago",
    start: "Rasgos de clase de mago",
    features: {
      Spellcasting: "Lanzamiento de conjuros",
      "Ritual Adept": "Adepto en rituales",
      "Arcane Recovery": "Recuperación arcana",
      Scholar: "Académico",
      "Wizard Subclass": "Subclase de mago",
      "Ability Score Improvement": "Mejora de característica",
      "Memorize Spell": "Memorizar conjuro",
    },
  },
  champion: {
    name: "Campeón",
    start: "Subclase de guerrero: Campeón",
    features: {
      "Improved Critical": "Crítico mejorado",
      "Remarkable Athlete": "Atleta sobresaliente",
    },
  },
  evoker: {
    name: "Evocador",
    start: "Subclase de mago: Evocador",
    features: {
      "Evocation Savant": "Experto en evocación",
      "Potent Cantrip": "Truco potente",
    },
  },
};

// Un rasgo termina donde empieza el siguiente ("Nivel 5: ...") o en un
// recuadro que el PDF pone entre dos rasgos.
const FEATURE_HEADING = /^Nivel \d+: /;
const SIDEBARS = ["Ampliar y sustituir un libro de"];
// Subtítulos que en el PDF van en su propia línea pero siguen en la de abajo.
const RUN_IN_HEADINGS = ["Conjuros preparados de nivel 1 y superiores."];
// La tabla "Rasgos de guerrero" queda en medio de "Estilo de combate" por cómo
// están las columnas: va del título hasta la fila del nivel 20.
const TABLE_TITLE = /^Rasgos de [a-záéíóúñ]+$/;
const TABLE_LAST_ROW = /^20 \+\d /;

function withoutTables(lines: readonly string[]): string[] {
  const out: string[] = [];
  let inTable = false;
  for (const line of lines) {
    if (TABLE_TITLE.test(line.trim())) inTable = true;
    if (!inTable) out.push(line);
    if (inTable && TABLE_LAST_ROW.test(line)) inTable = false;
  }
  return out;
}

// Líneas desde `from` hasta el próximo rasgo o recuadro, sin incluirlo.
function blockFrom(lines: readonly string[], from: number): string[] {
  let end = from;
  while (
    end < lines.length &&
    !FEATURE_HEADING.test(lines[end] ?? "") &&
    !SIDEBARS.some((s) => (lines[end] ?? "").startsWith(s))
  )
    end++;
  return withoutTables(lines.slice(from, end));
}

async function main(): Promise<void> {
  const source = process.argv[2] ?? DEFAULT_SOURCE;
  const lines = srdLines(await readFile(source, "utf8"));
  const problems: string[] = [];
  const outputs: [URL, ClassLike[]][] = [];

  for (const file of FILES) {
    const contents = JSON.parse(await readFile(file, "utf8")) as ClassLike[];
    const translated = contents.map((content): ClassLike => {
      const section = SECTIONS[content.id];
      // Se compara la línea entera: el índice del PDF también nombra las
      // secciones, pero con puntos y número de página.
      const start = section
        ? lines.findIndex((l) => l.trim() === section.start)
        : -1;
      if (!section || start < 0) {
        problems.push(`${content.id}: no está en el SRD en español`);
        return content;
      }
      const features = content.data.features.map((feature) => {
        // Si ya está en español (el script se corrió antes), se vuelve a
        // copiar igual: así se puede correr varias veces.
        const name =
          section.features[feature.name] ??
          Object.values(section.features).find((es) => es === feature.name);
        const heading = `Nivel ${feature.level}: ${name}`;
        const at = lines.findIndex((l, i) => i > start && l.trim() === heading);
        const description =
          at < 0 ? "" : joinLines(blockFrom(lines, at + 1), RUN_IN_HEADINGS);
        if (!name || description === "") {
          problems.push(`${content.id}: falta "${feature.name}" (${heading})`);
          return feature;
        }
        return { ...feature, name, description };
      });
      // La subclase empieza con una presentación (su lema y un párrafo) antes
      // del primer rasgo. La clase no tiene texto propio aquí.
      const description =
        content.type === "subclass"
          ? joinLines(blockFrom(lines, start + 1))
          : content.description;
      return {
        ...content,
        name: section.name,
        description,
        data: { ...content.data, features },
      } as ClassLike;
    });
    outputs.push([file, translated]);
  }

  // Si falta algo no se escribe nada, para no dejar un archivo a medias.
  if (problems.length > 0) {
    throw new Error(`No se pudo pasar al español:\n${problems.join("\n")}`);
  }
  for (const [file, translated] of outputs) {
    await writeFile(file, `${JSON.stringify(translated, null, 2)}\n`);
  }
  console.log(
    "Listo: rasgos de clase y subclase en español. Valida con: pnpm test",
  );
}

await main();
