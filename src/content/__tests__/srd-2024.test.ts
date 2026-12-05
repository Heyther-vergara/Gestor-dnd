import { describe, expect, it } from "vitest";

import backgrounds from "@/content/srd-2024/backgrounds.json";
import classes from "@/content/srd-2024/classes.json";
import feats from "@/content/srd-2024/feats.json";
import items from "@/content/srd-2024/items.json";
import manifest from "@/content/srd-2024/manifest.json";
import species from "@/content/srd-2024/species.json";
import spells from "@/content/srd-2024/spells.json";
import subclasses from "@/content/srd-2024/subclasses.json";
import { contentSchema, packageSchema } from "@/rules-engine/schemas";

// Criterio de la fase 1: todo el JSON del paquete valida contra los esquemas.

const files = {
  classes,
  subclasses,
  species,
  backgrounds,
  feats,
  spells,
  items,
};
const allContent = Object.values(files).flat();

describe("SRD 2024 package", () => {
  it("has a valid manifest", () => {
    expect(packageSchema.parse(manifest).id).toBe("srd-2024");
  });

  it.each(Object.entries(files))(
    "%s.json validates against contentSchema",
    (_, items) => {
      for (const item of items) {
        const result = contentSchema.safeParse(item);
        // Si falla, el mensaje dice qué contenido y qué campo.
        expect(result.error?.issues ?? [], `id: ${item.id}`).toEqual([]);
      }
    },
  );

  it("only contains content of the matching type in each file", () => {
    const expectedType = {
      classes: "class",
      subclasses: "subclass",
      species: "species",
      backgrounds: "background",
      feats: "feat",
      spells: "spell",
      items: "item",
    };
    for (const [file, items] of Object.entries(files)) {
      for (const item of items) {
        expect(item.type, `${file}.json → ${item.id}`).toBe(
          expectedType[file as keyof typeof expectedType],
        );
      }
    }
  });

  it("belongs to the srd-2024 package", () => {
    for (const item of allContent) {
      expect(item.packageId, item.id).toBe(manifest.id);
    }
  });

  it("has unique ids", () => {
    const ids = allContent.map((item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("includes the phase 1 subset", () => {
    expect(classes).toHaveLength(2);
    expect(species).toHaveLength(3);
    expect(backgrounds).toHaveLength(3);
  });

  // ADR 0021: la lista de conjuros de mago entera hasta el nivel 3, el más
  // alto con espacios para un mago de nivel 5.
  it("includes every wizard spell up to level 3", () => {
    expect(spells).toHaveLength(110);
    for (const spell of spells) {
      expect(spell.data.classIds, spell.id).toContain("wizard");
      expect(spell.data.level, spell.id).toBeLessThanOrEqual(3);
    }
  });

  // SRD 5.2.1: "Subclase de guerrero: Campeón" y "Subclase de mago: Evocador".
  it("has one subclass for each class", () => {
    const classIds = classes.map((c) => c.id);
    expect(subclasses.map((s) => [s.id, s.data.classId])).toEqual([
      ["champion", "fighter"],
      ["evoker", "wizard"],
    ]);
    for (const subclass of subclasses) {
      expect(classIds).toContain(subclass.data.classId);
    }
  });

  // SRD 5.2.1, tablas "Rasgos de guerrero" y "Rasgos de mago": subclase en el
  // nivel 3 y "Mejora de característica" en el 4 (ADR 0016).
  it.each(["fighter", "wizard"])(
    "%s asks for a subclass at 3 and an improvement at 4",
    (id) => {
      const cls = classes.find((c) => c.id === id);
      const grants = cls?.data.features.flatMap((f) =>
        "grants" in f ? [[f.level, f.grants]] : [],
      );
      expect(grants).toEqual([
        [3, "subclass"],
        [4, "ability-score-improvement"],
      ]);
    },
  );

  // Rasgos copiados del SRD 5.2.1 en español (ADR 0038), no traducidos.
  // "Rasgos de clase de guerrero" y "Rasgos de clase de mago", niveles 1 a 5.
  it.each([
    [
      "fighter",
      [
        "Estilo de combate",
        "Tomar aliento",
        "Maestría con armas",
        "Acción súbita",
        "Mente táctica",
        "Subclase de guerrero",
        "Mejora de característica",
        "Ataque adicional",
        "Desplazamiento táctico",
      ],
    ],
    [
      "wizard",
      [
        "Lanzamiento de conjuros",
        "Adepto en rituales",
        "Recuperación arcana",
        "Académico",
        "Subclase de mago",
        "Mejora de característica",
        "Memorizar conjuro",
      ],
    ],
  ])("%s has its features in Spanish", (id, names) => {
    const cls = classes.find((c) => c.id === id);
    expect(cls?.data.features.map((f) => f.name)).toEqual(names);
  });

  // SRD 5.2.1, guerrero, "Nivel 1: Tomar aliento" y "Nivel 1: Estilo de
  // combate" (el PDF pone la tabla "Rasgos de guerrero" en medio del texto).
  it("copies the Spanish SRD text of the fighter features", () => {
    const fighter = classes.find((c) => c.id === "fighter");
    const text = (name: string) =>
      fighter?.data.features.find((f) => f.name === name)?.description;
    expect(text("Tomar aliento")).toContain(
      "recuperar una cantidad de puntos de golpe igual a 1d10 más tu nivel de guerrero.",
    );
    expect(text("Estilo de combate")).toBe(
      "Has pulido tu destreza marcial y obtienes una dote de estilo de combate de tu elección (consulta el capítulo “Dotes”). Se recomienda Defensa.\n" +
        "Cada vez que subas un nivel de guerrero, puedes sustituir la dote que hayas elegido por otra dote de estilo de combate.",
    );
  });

  // SRD 5.2.1, "Subclase de guerrero: Campeón" y "Subclase de mago: Evocador".
  it("copies the Spanish SRD text of the subclasses", () => {
    const champion = subclasses.find((s) => s.id === "champion");
    expect(champion?.description).toMatch(
      /^Aspira a la excelencia física en combate\.\n/,
    );
    expect(champion?.data.features[0]).toMatchObject({
      name: "Crítico mejorado",
      description:
        "Tus tiradas de ataque con armas y tus ataques sin armas pueden causar críticos con un resultado de 19 o 20 en el d20.",
    });
    const evoker = subclasses.find((s) => s.id === "evoker");
    expect(evoker?.description).toMatch(
      /^Crea efectos elementales explosivos\.\n/,
    );
  });

  // SRD 5.2.1, "Atacante salvaje" (Dote de origen) y "Soldado"
  // ("Competencia con herramientas: elige un tipo de juego").
  it("copies the Spanish SRD text of feats and backgrounds", () => {
    expect(feats.find((f) => f.id === "savage-attacker")).toMatchObject({
      name: "Atacante salvaje",
      description:
        "Te has preparado para asestar golpes especialmente dañinos. Una vez por turno, cuando aciertes a un objetivo con un arma, podrás tirar dos veces los dados de daño del arma y usar el resultado que prefieras contra el objetivo.",
    });
    expect(
      backgrounds.find((b) => b.id === "soldier")?.data.toolProficiency,
    ).toBe("Elige un tipo de juego (consulta el capítulo “Equipo”)");
  });

  // SRD 5.2.1, "Mediano": Valiente, Agilidad de mediano, Fortuna, Sigiloso
  // por naturaleza.
  it("copies the Spanish SRD text of the species traits", () => {
    const halfling = species.find((s) => s.id === "halfling");
    expect(halfling?.data.traits.map((t) => t.name)).toEqual([
      "Valiente",
      "Agilidad de mediano",
      "Fortuna",
      "Sigiloso por naturaleza",
    ]);
    expect(halfling?.data.traits[2]?.description).toBe(
      "Cuando saques un 1 en una prueba con d20, podrás repetir la tirada y deberás utilizar el nuevo resultado.",
    );
  });

  // Los nombres viven en el contenido, en español (ADR 0038): antes estaban
  // en una tabla aparte de format.ts.
  it("names classes, subclasses, species and backgrounds in Spanish", () => {
    expect(
      [...classes, ...subclasses, ...species, ...backgrounds].map(
        (c) => c.name,
      ),
    ).toEqual([
      "Guerrero",
      "Mago",
      "Campeón",
      "Evocador",
      "Enano",
      "Humano",
      "Mediano",
      "Acólito",
      "Erudito",
      "Soldado",
    ]);
  });

  // SRD 5.2.1, tablas "Armas" y "Armaduras", y "Equipo de aventurero"
  // ("Aljaba (1 po)", "Paquete de explorador de mazmorras (12 po)").
  it("copies item names and texts from the Spanish SRD", () => {
    const item = (id: string) => items.find((i) => i.id === id);
    expect(item("longsword")?.name).toBe("Espada larga");
    expect(item("studded-leather-armor")?.name).toBe(
      "Armadura de cuero tachonado",
    );
    expect(item("ring-mail")?.name).toBe("Cota guarnecida");
    expect(item("quiver")?.description).toBe(
      "En una aljaba caben hasta 20 flechas.",
    );
    expect(item("dungeoneer-pack")?.description).toBe(
      "Un paquete de explorador de mazmorras contiene los siguientes objetos: abrojos, 10 antorchas, cantimplora, cuerda, 2 frascos de aceite, mochila, palanqueta, raciones para 10 días y yesquero.",
    );
  });

  // SRD 5.2.1, tabla "Rasgos de mago", "Espacios de conjuro por cada nivel de
  // conjuro", niveles 1 a 5: 2 · 3 · 4 2 · 4 3 · 4 3 2.
  it("has the wizard spell slot table", () => {
    const wizard = contentSchema.parse(classes.find((c) => c.id === "wizard"));
    expect(
      wizard.type === "class" && wizard.data.spellcasting?.slotsByLevel,
    ).toEqual([[2], [3], [4, 2], [4, 3], [4, 3, 2]]);
  });

  // SRD 5.2.1, tabla "Rasgos de mago", niveles 1 a 5: "Trucos" 3 3 3 4 4 y
  // "Conjuros preparados" 4 5 6 7 9. "Libro de conjuros": seis conjuros de
  // nivel 1 y dos más por cada nivel de mago después del 1 (ADR 0021).
  it("has the wizard cantrips, prepared spells and spellbook", () => {
    const wizard = contentSchema.parse(classes.find((c) => c.id === "wizard"));
    expect(wizard.type === "class" && wizard.data.spellcasting).toMatchObject({
      cantripsByLevel: [3, 3, 3, 4, 4],
      preparedByLevel: [4, 5, 6, 7, 9],
      spellbook: { initial: 6, perLevel: 2 },
    });
  });

  // SRD 5.2.1, enano, "Resistencia enana": resistencia al daño de veneno.
  it("gives the dwarf poison resistance", () => {
    const dwarf = species.find((s) => s.id === "dwarf");
    const effects = dwarf?.data.traits.flatMap((t) => t.effects);
    expect(effects).toContainEqual({
      target: "resistance.poison",
      op: "grant",
    });
  });

  it("references feats that exist in the package", () => {
    const featIds = new Set(feats.map((feat) => feat.id));
    for (const background of backgrounds) {
      expect(featIds, `${background.id} → ${background.data.featId}`).toContain(
        background.data.featId,
      );
    }
  });

  it("keeps SRD rules that 5e-bits gets wrong", () => {
    // SRD 5.2.1: el humano es Mediano o Pequeño.
    const human = species.find((s) => s.id === "human");
    expect(human?.data.size).toEqual(["medium", "small"]);

    // SRD 5.2.1, tabla "Armas": honda 1d4 contundente (5e-bits dice perforante).
    expect(weapon("sling")?.damage).toEqual({
      dice: "1d4",
      type: "bludgeoning",
    });
    // Tridente 1d8 perforante, versátil (1d10) (5e-bits dice 1d6 / 1d8).
    expect(weapon("trident")?.damage).toEqual({
      dice: "1d8",
      type: "piercing",
    });
    expect(weapon("trident")?.versatileDice).toBe("1d10");
  });

  // SRD 5.2.1, enano: "Tienes visión en la oscuridad hasta 36 m". Tiene que ser
  // una base: con "max" sería un techo y el motor daría 0 (ADR 0006).
  it("gives the dwarf darkvision as a base value", () => {
    const dwarf = species.find((s) => s.id === "dwarf");
    const effects = dwarf?.data.traits.flatMap((t) => t.effects);
    expect(effects).toContainEqual({
      target: "senses.darkvision",
      op: "base",
      value: 120,
    });
  });
});

const byCategory = (category: string) =>
  items.filter((item) => item.data.category === category);

function weapon(id: string) {
  const item = contentSchema.parse(items.find((i) => i.id === id));
  return item.type === "item" ? item.data.weapon : undefined;
}

describe("SRD 2024 items", () => {
  // SRD 5.2.1, tablas "Armaduras" y "Armas": 12 armaduras, el escudo y 38 armas.
  it("includes every armor, the shield and every weapon", () => {
    expect(byCategory("armor")).toHaveLength(12);
    expect(byCategory("shield")).toHaveLength(1);
    expect(byCategory("weapon")).toHaveLength(38);
  });

  // ADR 0003: la CA de cada armadura es un único efecto "base".
  // SRD 5.2.1, "Armaduras": cuero 11 + Des · cota de escamas 14 + Des (máx. 2)
  // · cota de malla 16 (Fue 13) · placas 18 (Fue 15).
  it.each([
    ["leather-armor", { value: 11, abilities: ["dex"] }],
    ["scale-mail", { value: 14, abilities: ["dex"], maxAbilityBonus: 2 }],
    ["chain-mail", { value: 16 }],
    ["plate-armor", { value: 18 }],
  ])("%s has the SRD base AC", (id, expected) => {
    const item = items.find((i) => i.id === id);
    expect(item?.effects).toEqual([{ target: "ac", op: "base", ...expected }]);
  });

  it("keeps the strength requirement and stealth disadvantage", () => {
    const chainMail = items.find((i) => i.id === "chain-mail");
    expect(chainMail?.data.armor).toEqual({
      armorCategory: "heavy",
      strengthRequirement: 13,
      stealthDisadvantage: true,
    });
  });

  // SRD 5.2.1, "Armaduras": escudo +2.
  it("gives the shield +2 AC", () => {
    const shield = items.find((i) => i.id === "shield-item");
    expect(shield?.effects).toEqual([{ target: "ac", op: "add", value: 2 }]);
  });
});
