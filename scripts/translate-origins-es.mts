// Pasa el origen del personaje de src/content/srd-2024/ al texto oficial del
// SRD 5.2.1 en español (ADR 0038): rasgos de especie, la herramienta de cada
// trasfondo y las dotes de origen. No traduce nada: copia del documento de
// Wizards (CC-BY-4.0).
//
// Uso: pnpm content:origins-es [ruta al .txt]
// Por defecto lee docs/reference/srd-5.2.1-es.txt (fuera de git, ver el
// README de esa carpeta). Hay que correrlo después de `pnpm content:import`,
// que vuelve a escribir este contenido en inglés.

import { readFile, writeFile } from "node:fs/promises";

import type { Content } from "@/rules-engine/schemas";

import { joinLines, srdLines } from "./lib/srd-es-text.mts";

type Species = Extract<Content, { type: "species" }>;
type Background = Extract<Content, { type: "background" }>;
type Feat = Extract<Content, { type: "feat" }>;

const DEFAULT_SOURCE = new URL(
  "../docs/reference/srd-5.2.1-es.txt",
  import.meta.url,
);
const file = (name: string) =>
  new URL(`../src/content/srd-2024/${name}`, import.meta.url);

// --- Especies ---
// Cada especie empieza con "Como enano, tienes estos atributos especiales:" y
// sus rasgos van en línea: "Resistencia enana. Tienes resistencia...".
// Nombre en inglés (el de 5e-bits) → nombre del rasgo en el SRD en español.
const SPECIES: Record<
  string,
  { name: string; intro: string; traits: Record<string, string> }
> = {
  dwarf: {
    name: "Enano",
    intro: "Como enano, tienes estos atributos especiales:",
    traits: {
      "Darkvision (120 ft.)": "Visión en la oscuridad",
      "Dwarven Resilience": "Resistencia enana",
      "Dwarven Toughness": "Aguante enano",
      Stonecunning: "Afinidad con la piedra",
    },
  },
  human: {
    name: "Humano",
    intro: "Como humano, tienes estos atributos especiales:",
    traits: {
      Resourceful: "Ingenioso",
      Skillful: "Diestro",
      Versatile: "Versátil",
    },
  },
  halfling: {
    name: "Mediano",
    intro: "Como mediano, tienes estos atributos especiales:",
    traits: {
      Brave: "Valiente",
      "Halfling Nimbleness": "Agilidad de mediano",
      Luck: "Fortuna",
      "Naturally Stealthy": "Sigiloso por naturaleza",
    },
  },
};

// Las líneas de atributos de una especie: desde su introducción hasta la
// próxima especie (un nombre seguido de "Tipo de criatura:").
function speciesBlock(lines: readonly string[], intro: string): string[] {
  const start = lines.findIndex((l) => l.trim() === intro);
  if (start < 0) return [];
  let end = start + 1;
  while (
    end < lines.length &&
    !(lines[end + 1] ?? "").startsWith("Tipo de criatura:")
  )
    end++;
  return lines.slice(start + 1, end);
}

// Texto de un rasgo en línea: desde "Nombre. " hasta el próximo rasgo.
function runInTrait(
  block: readonly string[],
  name: string,
  allNames: readonly string[],
): string {
  const startsTrait = (l: string) =>
    allNames.some((n) => l.startsWith(`${n}. `));
  const at = block.findIndex((l) => l.startsWith(`${name}. `));
  if (at < 0) return "";
  let end = at + 1;
  while (end < block.length && !startsTrait(block[end] ?? "")) end++;
  const first = (block[at] ?? "").slice(name.length + 2);
  return joinLines([first, ...block.slice(at + 1, end)]);
}

// --- Trasfondos ---
// Cada trasfondo tiene un renglón "Competencia con herramientas: ..." que
// puede seguir en la línea de abajo, hasta "Equipo:".
const BACKGROUNDS: Record<string, string> = {
  acolyte: "Acólito",
  sage: "Erudito",
  soldier: "Soldado",
};

function toolOf(lines: readonly string[], name: string): string {
  const start = lines.findIndex(
    (l, i) =>
      l.trim() === name &&
      (lines[i + 1] ?? "").startsWith("Puntuaciones de característica:"),
  );
  if (start < 0) return "";
  const label = "Competencia con herramientas:";
  let at = start;
  while (at < lines.length && !(lines[at] ?? "").startsWith(label)) at++;
  let end = at + 1;
  while (end < lines.length && !(lines[end] ?? "").startsWith("Equipo:")) end++;
  const text = joinLines([
    (lines[at] ?? "").slice(label.length),
    ...lines.slice(at + 1, end),
  ]).replaceAll("\n", " ");
  // En el SRD va en minúscula porque sigue a los dos puntos; en la hoja es
  // un elemento de una lista, así que empieza con mayúscula.
  return text.charAt(0).toUpperCase() + text.slice(1);
}

// --- Dotes ---
// Cada dote es su nombre, una línea "Dote de origen" y el texto, hasta la
// próxima dote o el próximo grupo de dotes ("Dotes generales").
const FEATS: Record<string, string> = {
  "magic-initiate": "Iniciado en la magia",
  "savage-attacker": "Atacante salvaje",
};

function featText(lines: readonly string[], name: string): string {
  const isFeatStart = (i: number) => (lines[i + 1] ?? "").startsWith("Dote ");
  const start = lines.findIndex((l, i) => l.trim() === name && isFeatStart(i));
  if (start < 0) return "";
  let end = start + 2;
  while (
    end < lines.length &&
    !isFeatStart(end) &&
    !(lines[end] ?? "").startsWith("Dotes ")
  )
    end++;
  return joinLines(lines.slice(start + 2, end));
}

// Si ya está en español (el script se corrió antes), se vuelve a copiar
// igual: así se puede correr varias veces.
const spanishName = (
  names: Record<string, string>,
  name: string,
): string | undefined =>
  names[name] ?? Object.values(names).find((es) => es === name);

async function main(): Promise<void> {
  const source = process.argv[2] ?? DEFAULT_SOURCE;
  const lines = srdLines(await readFile(source, "utf8"));
  const problems: string[] = [];

  const species = JSON.parse(
    await readFile(file("species.json"), "utf8"),
  ) as Species[];
  const speciesEs = species.map((s): Species => {
    const config = SPECIES[s.id];
    const block = config ? speciesBlock(lines, config.intro) : [];
    if (!config || block.length === 0) {
      problems.push(`${s.id}: no está en el SRD en español`);
      return s;
    }
    const allNames = Object.values(config.traits);
    const traits = s.data.traits.map((trait) => {
      const name = spanishName(config.traits, trait.name);
      const description = name ? runInTrait(block, name, allNames) : "";
      if (!name || description === "") {
        problems.push(`${s.id}: falta "${trait.name}"`);
        return trait;
      }
      return { ...trait, name, description };
    });
    return { ...s, name: config.name, data: { ...s.data, traits } };
  });

  const backgrounds = JSON.parse(
    await readFile(file("backgrounds.json"), "utf8"),
  ) as Background[];
  const backgroundsEs = backgrounds.map((b): Background => {
    const name = BACKGROUNDS[b.id];
    const tool = name ? toolOf(lines, name) : "";
    if (tool === "") {
      problems.push(`${b.id}: falta "Competencia con herramientas"`);
      return b;
    }
    return { ...b, name, data: { ...b.data, toolProficiency: tool } };
  });

  const feats = JSON.parse(
    await readFile(file("feats.json"), "utf8"),
  ) as Feat[];
  const featsEs = feats.map((f): Feat => {
    const name = FEATS[f.id];
    const description = name ? featText(lines, name) : "";
    if (!name || description === "") {
      problems.push(`${f.id}: no está en el SRD en español`);
      return f;
    }
    return { ...f, name, description };
  });

  // Si falta algo no se escribe nada, para no dejar archivos a medias.
  if (problems.length > 0) {
    throw new Error(`No se pudo pasar al español:\n${problems.join("\n")}`);
  }
  const write = (name: string, data: unknown) =>
    writeFile(file(name), `${JSON.stringify(data, null, 2)}\n`);
  await write("species.json", speciesEs);
  await write("backgrounds.json", backgroundsEs);
  await write("feats.json", featsEs);
  console.log(
    "Listo: especies, trasfondos y dotes en español. Valida con: pnpm test",
  );
}

await main();
