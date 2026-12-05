// Pasa los objetos de src/content/srd-2024/items.json al español del SRD 5.2.1
// (ADR 0038): el nombre de cada uno y el texto del equipo de aventurero. No
// traduce nada: copia del documento de Wizards (CC-BY-4.0).
//
// Uso: pnpm content:items-es [ruta al .txt]
// Por defecto lee docs/reference/srd-5.2.1-es.txt (fuera de git, ver el
// README de esa carpeta). Hay que correrlo después de `pnpm content:import`,
// que vuelve a escribir los objetos en inglés.

import { readFile, writeFile } from "node:fs/promises";

import type { Content } from "@/rules-engine/schemas";

import { joinLines, srdLines } from "./lib/srd-es-text.mts";

type Item = Extract<Content, { type: "item" }>;

const DEFAULT_SOURCE = new URL(
  "../docs/reference/srd-5.2.1-es.txt",
  import.meta.url,
);
const ITEMS_FILE = new URL(
  "../src/content/srd-2024/items.json",
  import.meta.url,
);

// Nombre de cada objeto en las tablas "Armas", "Armaduras", "Equipo de
// aventurero" y "Herramientas". Lo que va entre paréntesis es una aclaración
// de la app (el SRD agrupa esos objetos bajo otro nombre): no se busca en el
// texto. El id (de 5e-bits) sigue en inglés porque lo usan los personajes.
const NAMES: Record<string, string> = {
  // Armas sencillas
  club: "Garrote",
  dagger: "Daga",
  greatclub: "Garrote grande",
  handaxe: "Hacha de mano",
  javelin: "Jabalina",
  "light-hammer": "Martillo ligero",
  mace: "Maza",
  quarterstaff: "Bastón",
  sickle: "Hoz",
  spear: "Lanza",
  dart: "Dardo",
  "light-crossbow": "Ballesta ligera",
  shortbow: "Arco corto",
  sling: "Honda",
  // Armas marciales
  battleaxe: "Hacha de guerra",
  flail: "Mangual",
  glaive: "Guja",
  greataxe: "Hacha a dos manos",
  greatsword: "Espadón",
  halberd: "Alabarda",
  lance: "Lanza de caballería",
  longsword: "Espada larga",
  maul: "Maza a dos manos",
  morningstar: "Lucero del alba",
  pike: "Pica",
  rapier: "Estoque",
  scimitar: "Cimitarra",
  shortsword: "Espada corta",
  trident: "Tridente",
  "war-pick": "Pico de guerra",
  warhammer: "Martillo de guerra",
  whip: "Látigo",
  blowgun: "Cerbatana",
  "hand-crossbow": "Ballesta de mano",
  "heavy-crossbow": "Ballesta pesada",
  longbow: "Arco largo",
  musket: "Mosquete",
  pistol: "Pistola",
  // Armaduras y escudo
  "padded-armor": "Armadura acolchada",
  "leather-armor": "Armadura de cuero",
  "studded-leather-armor": "Armadura de cuero tachonado",
  "hide-armor": "Armadura de pieles",
  "chain-shirt": "Camisa de malla",
  "scale-mail": "Cota de escamas",
  breastplate: "Coraza",
  "half-plate-armor": "Media armadura",
  "ring-mail": "Cota guarnecida",
  "chain-mail": "Cota de malla",
  "splint-armor": "Armadura de bandas",
  "plate-armor": "Armadura de placas",
  "shield-item": "Escudo",
  // Equipo de aventurero
  arrows: "Flechas",
  quiver: "Aljaba",
  "dungeoneer-pack": "Paquete de explorador de mazmorras",
  "scholars-pack": "Paquete de erudito",
  spellbook: "Libro de conjuros",
  book: "Libro",
  parchment: "Pergamino (hojas)",
  robe: "Túnica",
  "healers-kit": "Útiles de sanador",
  "clothes-travelers": "Ropas de viaje",
  amulet: "Amuleto (símbolo sagrado)",
  emblem: "Emblema (símbolo sagrado)",
  reliquary: "Relicario (símbolo sagrado)",
  // Herramientas
  "calligraphers-supplies": "Suministros de calígrafo",
  dragonchess: "Ajedrez dragón",
  "three-dragon-ante": "Apuesta de los tres dragones",
  dice: "Dados",
  "playing-cards": "Naipes",
};

// Objetos con texto en "Equipo de aventurero": el título de su entrada, que
// va seguido del precio ("Aljaba (1 po)").
const GEAR_ENTRIES: Record<string, string> = {
  quiver: "Aljaba",
  book: "Libro",
  "scholars-pack": "Paquete de erudito",
  "dungeoneer-pack": "Paquete de explorador de mazmorras",
  parchment: "Pergamino",
  "clothes-travelers": "Ropas de viaje",
  amulet: "Símbolo sagrado",
  emblem: "Símbolo sagrado",
  reliquary: "Símbolo sagrado",
  robe: "Túnica",
  "healers-kit": "Útiles de sanador",
};
// Textos que no son una entrada propia. La lanza de caballería solo tiene la
// nota de la tabla "Armas" (5e-bits la guarda como descripción). El libro de
// conjuros no está en "Equipo de aventurero" del SRD 5.2.1: se describe en el
// rasgo "Lanzamiento de conjuros" del mago, así que queda sin texto.
const FIXED_TEXT: Record<string, string> = {
  lance: "A dos manos (salvo montado)",
  spellbook: "",
};

const GEAR_SECTION = "Equipo de aventurero";
// "Paquete de explorador de mazmorras (12 po)" o "Tienda (2 po)": un nombre
// con mayúscula y el precio entre paréntesis.
const GEAR_HEADING = /^[A-ZÁÉÍÓÚÑ][^.:]*\([^)]*\)$/;
// La tabla que sigue a "Símbolo sagrado".
const STOP_LINES = ["Símbolos sagrados"];

// Une un título partido en dos líneas ("...de mazmorras " + "(12 po)").
function headingAt(lines: readonly string[], i: number): [string, number] {
  const line = lines[i] ?? "";
  const next = lines[i + 1] ?? "";
  if (line.endsWith(" ") && next.startsWith("(")) {
    return [`${line}${next}`.trim(), 2];
  }
  return [line.trim(), 1];
}

function gearText(lines: readonly string[], entry: string): string {
  const section = lines.findIndex((l) => l.trim() === GEAR_SECTION);
  for (let i = Math.max(section, 0); i < lines.length; i++) {
    const [heading, size] = headingAt(lines, i);
    if (!heading.startsWith(`${entry} (`) || !GEAR_HEADING.test(heading))
      continue;
    const from = i + size;
    let end = from;
    while (
      end < lines.length &&
      !GEAR_HEADING.test(headingAt(lines, end)[0]) &&
      !STOP_LINES.includes((lines[end] ?? "").trim())
    )
      end++;
    return joinLines(lines.slice(from, end));
  }
  return "";
}

async function main(): Promise<void> {
  const source = process.argv[2] ?? DEFAULT_SOURCE;
  const lines = srdLines(await readFile(source, "utf8"));
  // Para comprobar los nombres: todo el texto en minúsculas y sin saltos de
  // línea, porque las tablas cortan algunos ("Armadura de cuero" +
  // "tachonado").
  const flat = lines.join(" ").replace(/\s+/g, " ").toLowerCase();
  const items = JSON.parse(await readFile(ITEMS_FILE, "utf8")) as Item[];
  const problems: string[] = [];

  const translated = items.map((item): Item => {
    const name = NAMES[item.id];
    const base = name?.replace(/ \(.*\)$/, "").toLowerCase();
    if (!name || !base || !flat.includes(base)) {
      problems.push(`${item.id}: "${name}" no está en el SRD en español`);
      return item;
    }
    let description = item.description;
    const entry = GEAR_ENTRIES[item.id];
    const fixed = FIXED_TEXT[item.id];
    if (entry !== undefined) {
      description = gearText(lines, entry);
      if (description === "") problems.push(`${item.id}: falta "${entry}"`);
    } else if (fixed !== undefined) {
      if (fixed !== "" && !flat.includes(fixed.toLowerCase()))
        problems.push(`${item.id}: "${fixed}" no está en el SRD en español`);
      description = fixed;
    } else if (description !== "") {
      problems.push(`${item.id}: tiene texto en inglés sin equivalente`);
    }
    return { ...item, name, description };
  });

  // Si falta algo no se escribe nada, para no dejar el archivo a medias.
  if (problems.length > 0) {
    throw new Error(`No se pudo pasar al español:\n${problems.join("\n")}`);
  }
  await writeFile(ITEMS_FILE, `${JSON.stringify(translated, null, 2)}\n`);
  console.log(
    `Listo: ${translated.length} objetos en español. Valida con: pnpm test`,
  );
}

await main();
