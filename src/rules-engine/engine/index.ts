// calculateSheet(): de las elecciones del personaje + el contenido, a la hoja calculada.
// Función pura: mismo personaje y mismo contenido → misma hoja, sin efectos secundarios.

import {
  type Ability,
  abilitySchema,
  type ArmorTraining,
  armorTrainingSchema,
  type Character,
  type Condition,
  type Content,
  type DamageType,
  damageTypeSchema,
  type Effect,
  type GrantTarget,
  type HitDie,
  type Skill,
  skillAbilities,
  skillSchema,
} from "../schemas";
import {
  applyNumericEffects,
  effectsFor,
  isNumericEffect,
  type Modifiers,
  type NumericEffect,
} from "./effects";

export {
  applyNumericEffects,
  isNumericEffect,
  type NumericEffect,
  resolveEffectValue,
} from "./effects";
import {
  compareSpells,
  type SpellContent,
  type SpellLimits,
  spellLimits,
} from "./spells";

export {
  classSpellList,
  compareSpells,
  type SpellContent,
  type SpellLimits,
  spellLimits,
} from "./spells";

// Todo el contenido disponible, buscable por id.
export type ContentIndex = ReadonlyMap<string, Content>;

export const createContentIndex = (
  contents: readonly Content[],
): ContentIndex => new Map(contents.map((c) => [c.id, c]));

export type DeathStatus = "conscious" | "dying" | "stable" | "dead";

export type ComputedSheet = {
  abilities: Record<Ability, { score: number; modifier: number }>;
  ac: number;
  proficiencyBonus: number;
  savingThrows: Record<Ability, { modifier: number; proficient: boolean }>;
  skills: Record<
    Skill,
    { ability: Ability; modifier: number; proficiency: SkillProficiency }
  >;
  passivePerception: number;
  initiative: number;
  // `max` ya descuenta `maxReduction`, la reducción de PG máximos guardada.
  hitPoints: {
    max: number;
    current: number;
    temp: number;
    maxReduction: number;
  };
  // Salvaciones contra muerte. El estado se deduce de los PG y de lo
  // guardado: con PG está consciente; con 0, agonizando, estable o muerto.
  deathSaves: {
    status: DeathStatus;
    successes: number;
    failures: number;
  };
  // Dados de golpe por tipo ({ d10: { total: 2, remaining: 1 } }) y en suma.
  // `remaining` descuenta los gastados de ese tipo.
  hitDice: {
    byDie: Partial<Record<HitDie, HitDiceCount>>;
    total: number;
    remaining: number;
  };
  // En pies, como el contenido importado (30 pies = 9 m).
  speed: number;
  // Alcance de la visión en la oscuridad en pies; 0 si no tiene.
  darkvision: number;
  // Una entrada por clase con lanzamiento de conjuros, en el orden de `classes`.
  spellcasting: SpellcastingStats[];
  // Recursos con usos contados de las clases (ADR 0020), en el orden de
  // `classes`. Vacío si ninguna clase los declara.
  resources: ClassResourceStats[];
  // CD de salvación propias de clases sin conjuros ("CD de Brebaje").
  saveDcs: ClassSaveDc[];
  // Herramientas con las que es competente: la del trasfondo y las de la
  // clase inicial, sin repetir. En texto, como vienen en el contenido.
  toolProficiencies: string[];
  // Rasgos de clase y de subclase ya alcanzados, ordenados por nivel. La hoja
  // los muestra como texto; los que tienen efectos ya están aplicados.
  features: SheetFeature[];
  // Rasgos de la especie y dote de origen del trasfondo, como texto (ADR
  // 0038). Los que tienen efectos ya están aplicados.
  originTraits: OriginTrait[];
  // Consecuencias de la armadura equipada que no son un número de la hoja.
  // La interfaz las muestra como avisos (ADR 0007).
  armorPenalties: ArmorPenalties;
  // SRD 5.2.1, glosario, "Cansancio [estado]". Las penalizaciones ya están
  // restadas de los números de la hoja; aquí van para mostrarlas.
  exhaustion: {
    level: number;
    // A las pruebas con d20: salvaciones, habilidades, iniciativa y ataques.
    d20Penalty: number;
    // En pies, como `speed`.
    speedPenalty: number;
  };
  // SRD 5.2.1, "Resistencia y vulnerabilidad" e "Inmunidad": tipos de daño
  // contra los que el personaje tiene cada defensa, sin repetir.
  damageDefenses: DamageDefenses;
  // Problemas con los datos (contenido que falta, elecciones inválidas).
  // No rompen la hoja: lo afectado se ignora y la interfaz puede avisar.
  issues: string[];
};

// SRD 5.2.1, tabla de modificadores de característica: (puntuación − 10) / 2,
// redondeado hacia abajo. Math.floor redondea −0,5 a −1, como pide la tabla.
export const abilityModifier = (score: number): number =>
  Math.floor((score - 10) / 2);

export type SkillProficiency = "none" | "proficient" | "expertise";

export type { HitDie } from "../schemas";

export type HitDiceCount = { total: number; remaining: number };

export type SpellcastingStats = {
  classId: string;
  ability: Ability;
  saveDc: number;
  attackBonus: number;
  // false si llevas una armadura sin entrenamiento.
  canCast: boolean;
  // Espacios por nivel de conjuro según la tabla de la clase: [4, 3, 2] son
  // 4 de nivel 1, 3 de nivel 2 y 2 de nivel 3. Vacío si la tabla no llega.
  // Con multiclase, el SRD suma los niveles en una tabla común; eso queda
  // pendiente (ADR 0016) y aquí va la tabla de cada clase por separado.
  slots: number[];
  // Los que quedan sin gastar, en el mismo orden que `slots` (ADR 0028).
  slotsRemaining: number[];
  // Lo que permite el nivel de la clase (ADR 0021): nivel de conjuro más
  // alto, trucos, preparados y tamaño del libro.
  limits: SpellLimits;
  // Los conjuros elegidos que son válidos, ordenados por nivel y nombre. Los
  // que no lo son (otra lista, nivel sin espacios…) se avisan en `issues`.
  cantrips: SpellContent[];
  // null si la clase no usa libro de conjuros.
  spellbook: SpellContent[] | null;
  prepared: SpellContent[];
};

export type ClassResourceStats = {
  id: string;
  classId: string;
  name: string;
  max: number;
  // `max` menos lo gastado, sin bajar de 0.
  remaining: number;
  // Cuánto se puede gastar de una vez; undefined si no hay límite.
  perUseLimit?: number;
};

export type ClassSaveDc = {
  classId: string;
  name: string;
  ability: Ability;
  value: number;
};

// El valor de una columna de la tabla de clase para un nivel. La posición 0
// es el nivel 1; si la tabla es más corta, vale el último valor.
const valueAtLevel = (column: readonly number[], level: number): number =>
  column[Math.min(level, column.length) - 1] ?? 0;

export type SheetFeature = {
  name: string;
  description: string;
  // Nivel de la clase en que se gana.
  level: number;
  // La clase o subclase que lo da.
  sourceId: string;
};

export type OriginTrait = {
  name: string;
  description: string;
  // De dónde sale: la especie o la dote del trasfondo.
  source: "species" | "feat";
};

export type ArmorPenalties = {
  // SRD 5.2.1, "Entrenamiento con armaduras": desventaja en las pruebas con
  // d20 de Fuerza o Destreza y no puedes lanzar conjuros.
  untrainedArmor: boolean;
  // SRD 5.2.1, "Escudos": el escudo no suma a la CA.
  untrainedShield: boolean;
  // SRD 5.2.1, "Armaduras", "Fuerza": velocidad −3 m (10 pies).
  insufficientStrength: boolean;
};

export type DamageDefenses = {
  resistances: DamageType[];
  vulnerabilities: DamageType[];
  immunities: DamageType[];
};

// SRD 5.2.1, "Armaduras", "Fuerza": la armadura reduce 3 m la velocidad.
const HEAVY_ARMOR_SPEED_PENALTY = 10;

// SRD 5.2.1, "Cansancio": −2 a las pruebas con d20 y −1,5 m (5 pies) de
// velocidad por cada nivel.
const EXHAUSTION_D20_PENALTY = 2;
const EXHAUSTION_SPEED_PENALTY = 5;

// SRD 5.2.1, tabla "Puntos de golpe establecidos por clase": d12 → 7,
// d10 → 6, d8 → 5, d6 → 4. Es la mitad del dado + 1.
export const fixedHitPointsPerLevel = (hitDie: number): number =>
  hitDie / 2 + 1;

// SRD 5.2.1, "Cómo jugar", tabla "Bonificador por competencia": +2 hasta el
// nivel 4 y +1 cada 4 niveles después (5–8 → +3 … 17–20 → +6).
export const proficiencyBonusForLevel = (level: number): number =>
  2 + Math.floor((level - 1) / 4);

const MAX_CHARACTER_LEVEL = 20;

// SRD 5.2.1, "Crear un personaje": el aumento del trasfondo no puede subir
// una puntuación por encima de 20.
const BACKGROUND_BONUS_CAP = 20;

// SRD 5.2.1, dote "Mejora de característica": "no puede aumentar una
// puntuación de característica por encima de 20".
const ABILITY_SCORE_CAP = 20;

const ABILITIES = abilitySchema.options;
const SKILLS = skillSchema.options;
const DAMAGE_TYPES = damageTypeSchema.options;

export function calculateSheet(
  character: Character,
  contentIndex: ContentIndex,
): ComputedSheet {
  const issues: string[] = [];

  // Busca contenido de los paquetes activos y del tipo esperado.
  const find = <T extends Content["type"]>(
    id: string,
    type: T,
  ): Extract<Content, { type: T }> | undefined => {
    const found = contentIndex.get(id);
    if (!found || found.type !== type) {
      issues.push(`No se encontró ${type} "${id}"`);
      return undefined;
    }
    if (!character.activePackageIds.includes(found.packageId)) {
      issues.push(
        `"${id}" es del paquete "${found.packageId}", que no está activo`,
      );
      return undefined;
    }
    return found as Extract<Content, { type: T }>;
  };

  // --- Objetos equipados: aportan efectos y deciden si "llevas armadura" ---
  const equippedItems = character.inventory.flatMap((entry) => {
    if (!entry.equipped) return [];
    const item = find(entry.itemId, "item");
    return item ? [{ item, attuned: entry.attuned }] : [];
  });

  // ADR 0003: "llevar armadura" y "portar escudo" salen de los objetos equipados.
  const wornArmor = equippedItems.filter(
    ({ item }) => item.data.category === "armor",
  );
  const heldShields = equippedItems.filter(
    ({ item }) => item.data.category === "shield",
  );
  const wearingArmor = wornArmor.length > 0;
  const holdingShield = heldShields.length > 0;

  // SRD 5.2.1, "Solo un tipo": una sola armadura y un solo escudo a la vez.
  // Con dos armaduras se sigue usando la mejor base (ADR 0003); de los
  // escudos se cuenta solo el primero.
  if (wornArmor.length > 1) {
    issues.push(
      `Hay ${wornArmor.length} armaduras equipadas; solo se puede llevar una`,
    );
  }
  if (heldShields.length > 1) {
    issues.push(
      `Hay ${heldShields.length} escudos equipados; solo se puede embrazar uno`,
    );
  }
  const ignoredShields = new Set(heldShields.slice(1));
  const conditionHolds: Record<Condition, boolean> = {
    unarmored: !wearingArmor,
    "unarmored-no-shield": !wearingArmor && !holdingShield,
  };

  // --- Juntar los efectos de todo el contenido elegido ---
  const collected: Effect[] = [];

  const originTraits: OriginTrait[] = [];
  const species = find(character.speciesId, "species");
  if (species) {
    collected.push(...species.effects);
    for (const trait of species.data.traits) {
      collected.push(...trait.effects);
      const { name, description } = trait;
      originTraits.push({ name, description, source: "species" });
    }
  }

  // SRD 5.2.1, "Trasfondos": cada trasfondo da una dote de origen.
  const background = find(character.backgroundId, "background");
  if (background) {
    collected.push(...background.effects);
    const feat = find(background.data.featId, "feat");
    if (feat) {
      collected.push(...feat.effects);
      const { name, description } = feat;
      originTraits.push({ name, description, source: "feat" });
    }
  }

  // Las clases encontradas, con su nivel. `starting` marca la clase inicial,
  // que es la primera de `classes` (salvaciones y PG de nivel 1).
  const ownedClasses: {
    cls: Extract<Content, { type: "class" }>;
    level: number;
    starting: boolean;
    entry: Character["classes"][number];
  }[] = [];
  const features: SheetFeature[] = [];
  for (const [position, entry] of character.classes.entries()) {
    const { classId, level } = entry;
    const cls = find(classId, "class");
    if (!cls) continue;
    ownedClasses.push({ cls, level, starting: position === 0, entry });
    collected.push(...cls.effects);
    // Solo los rasgos que ya se alcanzaron con el nivel de esa clase.
    const reached = cls.data.features.filter((f) => f.level <= level);
    for (const feature of reached) {
      collected.push(...feature.effects);
      features.push(sheetFeature(feature, cls.id));
    }

    // SRD 5.2.1, "Subclase de guerrero/mago": "obtienes todos los rasgos de
    // tu subclase que sean de tu nivel de <clase> e inferiores".
    if (entry.subclassId === undefined) continue;
    const subclass = find(entry.subclassId, "subclass");
    if (!subclass) continue;
    if (subclass.data.classId !== cls.id) {
      issues.push(`La subclase "${subclass.id}" no es de la clase "${cls.id}"`);
      continue;
    }
    const subclassLevel = cls.data.features.find(
      (f) => f.grants === "subclass",
    )?.level;
    if (subclassLevel === undefined || subclassLevel > level) {
      issues.push(
        subclassLevel === undefined
          ? `La clase "${cls.id}" no tiene subclases`
          : `La clase "${cls.id}" da la subclase en el nivel ${subclassLevel}, no en el ${level}`,
      );
      continue;
    }
    collected.push(...subclass.effects);
    for (const feature of subclass.data.features) {
      if (feature.level > level) continue;
      collected.push(...feature.effects);
      features.push(sheetFeature(feature, subclass.id));
    }
  }
  // Orden estable: a igual nivel, la clase antes que la subclase.
  features.sort((a, b) => a.level - b.level);

  // Los efectos del escudo dependen del entrenamiento, que a su vez sale de
  // los demás efectos. Por eso se juntan aparte y se agregan después.
  const shieldEffects: Effect[] = [];
  for (const entry of equippedItems) {
    const { item, attuned } = entry;
    // Un objeto que requiere sintonización no hace nada hasta sintonizarlo.
    if (item.data.requiresAttunement && !attuned) continue;
    if (item.data.category === "shield") {
      if (!ignoredShields.has(entry)) shieldEffects.push(...item.effects);
      continue;
    }
    collected.push(...item.effects);
  }

  const applies = (e: Effect) =>
    e.condition === undefined || conditionHolds[e.condition];
  const grantsOf = (list: readonly Effect[]) =>
    list.flatMap((e) => (applies(e) && e.op === "grant" ? [e.target] : []));
  const granted = new Set<GrantTarget>(grantsOf(collected));

  // --- Entrenamiento con armaduras ---
  // SRD 5.2.1, "Entrenamiento con armaduras": lo dan la clase y otros rasgos.
  // La clase inicial da todo su entrenamiento; las demás, solo el de
  // "Como personaje multiclase".
  const armorTraining = new Set<ArmorTraining>();
  for (const { cls, starting } of ownedClasses) {
    const list = starting
      ? cls.data.armorProficiencies
      : cls.data.multiclassArmorProficiencies;
    for (const training of list) armorTraining.add(training);
  }
  for (const training of armorTrainingSchema.options) {
    if (granted.has(`proficiency.armor.${training}`)) {
      armorTraining.add(training);
    }
  }

  const untrainedArmor = wornArmor.some(
    ({ item }) =>
      item.data.armor !== undefined &&
      !armorTraining.has(item.data.armor.armorCategory),
  );
  // SRD 5.2.1, "Escudos": solo obtienes el bonificador a la CA si tienes
  // entrenamiento con escudos. Sin él se ignoran los efectos del escudo.
  const untrainedShield = holdingShield && !armorTraining.has("shield");
  if (!untrainedShield) {
    collected.push(...shieldEffects);
    for (const target of grantsOf(shieldEffects)) granted.add(target);
  }

  const applicable = collected.filter(applies);
  const effects: NumericEffect[] = applicable.filter(isNumericEffect);

  // --- Puntuaciones de característica ---
  const scores = { ...character.baseAbilityScores };

  for (const choice of character.choices) {
    if (choice.kind !== "ability-bonus") continue;
    if (!background || choice.contentId !== background.id) {
      issues.push(
        `Aumento de características de "${choice.contentId}", que no es tu trasfondo`,
      );
      continue;
    }
    const offered = background.data.abilityOptions;
    const entries = Object.entries(choice.bonuses) as [Ability, number][];
    if (entries.some(([ability]) => !offered.includes(ability))) {
      issues.push(
        `El trasfondo "${background.id}" solo permite aumentar ${offered.join(", ")}`,
      );
      continue;
    }
    for (const [ability, bonus] of entries) {
      scores[ability] = Math.min(scores[ability] + bonus, BACKGROUND_BONUS_CAP);
    }
  }

  // SRD 5.2.1, dote "Mejora de característica": +2 a una o +1 a dos, sin
  // pasar de 20. Cada una tiene que venir de un rasgo de clase ya alcanzado
  // con `grants: "ability-score-improvement"`, y una sola por rasgo.
  const usedImprovements = new Set<string>();
  for (const choice of character.choices) {
    if (choice.kind !== "ability-score-improvement") continue;
    const owned = ownedClasses.find(({ cls }) => cls.id === choice.contentId);
    const offered = owned?.cls.data.features.some(
      (f) =>
        f.grants === "ability-score-improvement" &&
        f.level === choice.level &&
        f.level <= owned.level,
    );
    if (!offered) {
      issues.push(
        `La clase "${choice.contentId}" no da una mejora de característica en el nivel ${choice.level}`,
      );
      continue;
    }
    const key = `${choice.contentId}:${choice.level}`;
    if (usedImprovements.has(key)) {
      issues.push(
        `Hay más de una mejora de característica de "${choice.contentId}" en el nivel ${choice.level}`,
      );
      continue;
    }
    usedImprovements.add(key);
    const entries = Object.entries(choice.bonuses) as [Ability, number][];
    for (const [ability, bonus] of entries) {
      scores[ability] = Math.min(scores[ability] + bonus, ABILITY_SCORE_CAP);
    }
  }

  // Los efectos sobre características que usan `abilities` toman los
  // modificadores de antes de aplicar efectos, para no depender de sí mismos.
  const baseModifiers = modifiersOf(scores);
  for (const ability of ABILITIES) {
    scores[ability] = applyNumericEffects(
      scores[ability],
      effectsFor(effects, `ability.${ability}`),
      baseModifiers,
    );
  }

  const modifiers = modifiersOf(scores);
  const abilities = Object.fromEntries(
    ABILITIES.map((a) => [a, { score: scores[a], modifier: modifiers[a] }]),
  ) as ComputedSheet["abilities"];

  // --- Clase de armadura ---
  // SRD 5.2.1, glosario, "Clase de armadura": la base es 10 + Des; armaduras y
  // rasgos proponen otras bases y se usa una sola (la mayor, ADR 0003).
  const ac = applyNumericEffects(
    10 + modifiers.dex,
    effectsFor(effects, "ac"),
    modifiers,
  );

  // --- Bonificador por competencia ---
  // SRD 5.2.1, "Multiclase": se basa en el nivel total del personaje.
  const totalLevel = character.classes.reduce((sum, c) => sum + c.level, 0);
  if (totalLevel > MAX_CHARACTER_LEVEL) {
    issues.push(
      `El nivel total es ${totalLevel}; el máximo es ${MAX_CHARACTER_LEVEL}`,
    );
  }
  const proficiencyBonus = proficiencyBonusForLevel(
    Math.min(totalLevel, MAX_CHARACTER_LEVEL),
  );

  // --- Cansancio ---
  // SRD 5.2.1, "Pruebas con d20 afectadas": cuando haces una prueba con d20,
  // el resultado se reduce en 2 × tu nivel de cansancio. "Prueba con d20":
  // son las pruebas de característica, las tiradas de ataque y las de
  // salvación. Se resta después de los efectos, porque es sobre la tirada.
  const exhaustionLevel = character.playState.exhaustion;
  const d20Penalty = EXHAUSTION_D20_PENALTY * exhaustionLevel;

  // --- Tiradas de salvación ---
  // SRD 5.2.1, "Convertirse en <clase>", "Como personaje multiclase": las
  // salvaciones solo las da la clase inicial, que es la primera de `classes`.
  const startingClass = ownedClasses.find((c) => c.starting)?.cls;
  const savingThrows = Object.fromEntries(
    ABILITIES.map((ability) => {
      const proficient =
        (startingClass?.data.savingThrows.includes(ability) ?? false) ||
        granted.has(`proficiency.save.${ability}`);
      const modifier =
        applyNumericEffects(
          modifiers[ability] + (proficient ? proficiencyBonus : 0),
          effectsFor(effects, `save.${ability}`),
          modifiers,
        ) - d20Penalty;
      return [ability, { modifier, proficient }];
    }),
  ) as ComputedSheet["savingThrows"];

  // --- Habilidades ---
  const proficientSkills = new Set<Skill>(
    SKILLS.filter((skill) => granted.has(`proficiency.skill.${skill}`)),
  );
  // SRD 5.2.1, "Creación de personajes": el trasfondo da dos habilidades.
  for (const skill of background?.data.skillProficiencies ?? []) {
    proficientSkills.add(skill);
  }

  const ownedContentIds = new Set<string>([
    character.speciesId,
    character.backgroundId,
    ...(background ? [background.data.featId] : []),
    ...character.classes.map((c) => c.classId),
  ]);

  for (const choice of character.choices) {
    if (choice.kind !== "skills") continue;
    if (!ownedContentIds.has(choice.contentId)) {
      issues.push(
        `Habilidades elegidas de "${choice.contentId}", que tu personaje no tiene`,
      );
      continue;
    }
    // Si las ofrece una clase, se comprueban sus opciones y cuántas permite.
    // La especie y las dotes todavía no declaran sus opciones en el contenido.
    const cls = contentIndex.get(choice.contentId);
    if (cls?.type === "class") {
      const { count, options } = cls.data.skillChoices;
      if (choice.skills.some((skill) => !options.includes(skill))) {
        issues.push(
          `La clase "${cls.id}" solo permite elegir ${options.join(", ")}`,
        );
        continue;
      }
      if (choice.skills.length > count) {
        issues.push(`La clase "${cls.id}" permite elegir ${count} habilidades`);
        continue;
      }
    }
    for (const skill of choice.skills) proficientSkills.add(skill);
  }

  // SRD 5.2.1, glosario, "Pericia": solo en habilidades en las que ya eres
  // competente, y no se acumula.
  const expertSkills = new Set<Skill>();
  for (const choice of character.choices) {
    if (choice.kind !== "expertise") continue;
    if (!ownedContentIds.has(choice.contentId)) {
      issues.push(
        `Pericia elegida de "${choice.contentId}", que tu personaje no tiene`,
      );
      continue;
    }
    for (const skill of choice.skills) {
      if (proficientSkills.has(skill)) expertSkills.add(skill);
      else issues.push(`Pericia en "${skill}" sin ser competente`);
    }
  }

  // SRD 5.2.1, "El bonificador no se acumula": aunque la competencia venga de
  // varios lados, el bonificador se suma una vez (o dos con pericia).
  // `restedModifiers` son los bonificadores sin el cansancio.
  const restedModifiers = {} as Record<Skill, number>;
  const skills = Object.fromEntries(
    SKILLS.map((skill) => {
      const ability = skillAbilities[skill];
      const proficiency: SkillProficiency = expertSkills.has(skill)
        ? "expertise"
        : proficientSkills.has(skill)
          ? "proficient"
          : "none";
      const multiplier = { none: 0, proficient: 1, expertise: 2 }[proficiency];
      restedModifiers[skill] = applyNumericEffects(
        modifiers[ability] + proficiencyBonus * multiplier,
        effectsFor(effects, `skill.${skill}`),
        modifiers,
      );
      const modifier = restedModifiers[skill] - d20Penalty;
      return [skill, { ability, modifier, proficiency }];
    }),
  ) as ComputedSheet["skills"];

  // SRD 5.2.1, "Rellena los números": Percepción pasiva = 10 + modificador
  // para pruebas de Sabiduría (Percepción). No es una tirada, y el cansancio
  // reduce el resultado de la tirada: por eso no lo resta (ADR 0012).
  const passivePerception = 10 + restedModifiers.perception;

  // --- Iniciativa ---
  // SRD 5.2.1, "Rellena los números": la iniciativa es el modificador por
  // Destreza. Dote "Alerta": suma el bonificador por competencia.
  // La iniciativa es una prueba de Destreza: el cansancio la reduce.
  const initiative =
    applyNumericEffects(
      modifiers.dex +
        (granted.has("proficiency.initiative") ? proficiencyBonus : 0),
      effectsFor(effects, "initiative"),
      modifiers,
    ) - d20Penalty;

  // --- Puntos de golpe y dados de golpe ---
  const cappedLevel = Math.min(totalLevel, MAX_CHARACTER_LEVEL);
  let classHitPoints = 0;
  const diceByType: Partial<Record<HitDie, number>> = {};
  for (const { cls, level, starting } of ownedClasses) {
    const { hitDie } = cls.data;
    const die: HitDie = `d${hitDie}`;
    diceByType[die] = (diceByType[die] ?? 0) + level;

    // SRD 5.2.1, "Multiclase": solo la clase inicial (la primera) da los PG
    // del nivel 1: el dado entero + Con ("Puntos de golpe en el nivel 1 por clase").
    let levelsAfterFirst = level;
    if (starting) {
      classHitPoints += hitDie + modifiers.con;
      levelsAfterFirst = level - 1;
    }
    // SRD 5.2.1, "Subir de nivel", paso 2: valor establecido + Con, mínimo 1.
    // Se usa siempre el valor fijo; tirar el dado sería otra elección a guardar.
    classHitPoints +=
      levelsAfterFirst *
      Math.max(1, fixedHitPointsPerLevel(hitDie) + modifiers.con);
  }

  // "hp.max-per-level" (p. ej. "Aguante enano") se multiplica por el nivel total.
  const hitPointsPerLevel = applyNumericEffects(
    0,
    effectsFor(effects, "hp.max-per-level"),
    modifiers,
  );
  const maxHitPoints = applyNumericEffects(
    classHitPoints + hitPointsPerLevel * cappedLevel,
    effectsFor(effects, "hp.max"),
    modifiers,
  );
  const {
    damageTaken,
    tempHp,
    hitDiceSpent,
    deathSaves,
    stable,
    dead,
    maxHpReduction,
  } = character.playState;
  // SRD 5.2.1, "Puntos de golpe máximos de 0": ciertos efectos reducen los
  // PG máximos. No bajan de 0 (con 0, el personaje muere; lo guarda
  // reduceMaxHp).
  const reducedMax = Math.max(0, maxHitPoints - maxHpReduction);
  const hitPoints = {
    max: reducedMax,
    // SRD 5.2.1, "Puntos de golpe": no bajan de 0.
    current: Math.max(0, reducedMax - damageTaken),
    temp: tempHp,
    maxReduction: maxHpReduction,
  };
  // La muerte va primero: un personaje muerto sigue muerto aunque sus PG
  // cambien. Con PG, las salvaciones no cuentan (ADR 0010).
  const deathStatus: DeathStatus = dead
    ? "dead"
    : hitPoints.current > 0
      ? "conscious"
      : stable
        ? "stable"
        : "dying";
  const byDie: Partial<Record<HitDie, HitDiceCount>> = {};
  let totalHitDice = 0;
  let remainingHitDice = 0;
  for (const [die, total] of Object.entries(diceByType) as [HitDie, number][]) {
    const remaining = Math.max(0, total - (hitDiceSpent[die] ?? 0));
    byDie[die] = { total, remaining };
    totalHitDice += total;
    remainingHitDice += remaining;
  }
  const hitDice = {
    byDie,
    total: totalHitDice,
    remaining: remainingHitDice,
  };

  // --- Velocidad ---
  // SRD 5.2.1, "Armaduras", "Fuerza": si la armadura pide una Fuerza mayor que
  // la tuya (la final, con aumentos), tu velocidad baja 3 m (10 pies).
  const insufficientStrength = wornArmor.some(
    ({ item }) => (item.data.armor?.strengthRequirement ?? 0) > scores.str,
  );
  // SRD 5.2.1, "Cansancio", "Velocidad reducida": 1,5 m × nivel. Se resta
  // al final y la velocidad no baja de 0.
  const speedPenalty = EXHAUSTION_SPEED_PENALTY * exhaustionLevel;
  const speed = Math.max(
    0,
    applyNumericEffects(
      Math.max(
        0,
        (species?.data.speed ?? 0) -
          (insufficientStrength ? HEAVY_ARMOR_SPEED_PENALTY : 0),
      ),
      effectsFor(effects, "speed"),
      modifiers,
    ) - speedPenalty,
  );

  // --- Visión en la oscuridad ---
  // Sin rasgos es 0. La especie la da como "base" (enano: 120 pies) y otros
  // efectos pueden sumarle alcance (ADR 0006).
  const darkvision = applyNumericEffects(
    0,
    effectsFor(effects, "senses.darkvision"),
    modifiers,
  );

  // --- Conjuros elegidos (ADR 0021) ---
  // Una lista sin repetidos, de la lista de la clase y de los paquetes
  // activos. `problem` agrega las reglas de cada lista.
  const validSpells = (
    ids: readonly string[],
    classId: string,
    problem: (spell: SpellContent) => string | undefined,
  ): SpellContent[] => {
    const seen = new Set<string>();
    const valid: SpellContent[] = [];
    for (const id of ids) {
      if (seen.has(id)) {
        issues.push(`El conjuro "${id}" está repetido`);
        continue;
      }
      seen.add(id);
      const spell = find(id, "spell");
      if (!spell) continue;
      // SRD 5.2.1, "Listas de conjuros": cada clase elige de su lista.
      if (!spell.data.classIds.includes(classId)) {
        issues.push(`"${id}" no está en la lista de conjuros de "${classId}"`);
        continue;
      }
      const reason = problem(spell);
      if (reason) {
        issues.push(reason);
        continue;
      }
      valid.push(spell);
    }
    return valid.sort(compareSpells);
  };

  const chosenSpells = (
    entry: Character["classes"][number],
    classId: string,
    limits: SpellLimits,
  ): Pick<SpellcastingStats, "cantrips" | "spellbook" | "prepared"> => {
    // Un conjuro de nivel 1+ solo se aprende o prepara si hay espacios de
    // su nivel (SRD 5.2.1, mago, "Libro de conjuros" y "Conjuros
    // preparados de nivel 1+").
    const levelProblem = (spell: SpellContent) =>
      spell.data.level === 0
        ? `"${spell.id}" es un truco`
        : spell.data.level > limits.maxSpellLevel
          ? `"${spell.id}" es de nivel ${spell.data.level} y no hay espacios de ese nivel`
          : undefined;

    const cantrips = validSpells(entry.cantripIds ?? [], classId, (spell) =>
      spell.data.level === 0 ? undefined : `"${spell.id}" no es un truco`,
    );
    if (cantrips.length > limits.cantrips) {
      issues.push(
        `Hay ${cantrips.length} trucos de "${classId}" y el nivel permite ${limits.cantrips}`,
      );
    }

    let spellbook: SpellContent[] | null = null;
    if (limits.spellbook === null) {
      if ((entry.spellbookIds ?? []).length > 0)
        issues.push(`La clase "${classId}" no usa libro de conjuros`);
    } else {
      spellbook = validSpells(entry.spellbookIds ?? [], classId, levelProblem);
      if (spellbook.length > limits.spellbook) {
        issues.push(
          `El libro tiene ${spellbook.length} conjuros y el nivel permite ${limits.spellbook}`,
        );
      }
    }

    // Con libro, se prepara de lo que está en el libro.
    const inBook = spellbook && new Set(spellbook.map((s) => s.id));
    const prepared = validSpells(
      entry.preparedSpellIds ?? [],
      classId,
      (spell) =>
        levelProblem(spell) ??
        (inBook && !inBook.has(spell.id)
          ? `"${spell.id}" está preparado pero no está en el libro`
          : undefined),
    );
    if (prepared.length > limits.prepared) {
      issues.push(
        `Hay ${prepared.length} conjuros preparados y el nivel permite ${limits.prepared}`,
      );
    }
    return { cantrips, spellbook, prepared };
  };

  // --- Lanzamiento de conjuros ---
  // SRD 5.2.1, "Rellena los números": CD = 8 + aptitud mágica + competencia;
  // ataque = aptitud mágica + competencia. "Multiclase": cada conjuro usa la
  // aptitud de su clase, así que va una entrada por clase.
  const spellcasting: SpellcastingStats[] = ownedClasses.flatMap(
    ({ cls, level, entry }) => {
      const limits = spellLimits(cls, level);
      if (!cls.data.spellcasting || !limits) return [];
      const { ability, slotsByLevel } = cls.data.spellcasting;
      const base = modifiers[ability] + proficiencyBonus;
      return [
        {
          classId: cls.id,
          ability,
          saveDc: applyNumericEffects(
            8 + base,
            effectsFor(effects, "spell.dc"),
            modifiers,
          ),
          // Es una tirada de ataque: el cansancio la reduce. La CD no, porque
          // la tira el objetivo.
          attackBonus:
            applyNumericEffects(
              base,
              effectsFor(effects, "spell.attack"),
              modifiers,
            ) - d20Penalty,
          // SRD 5.2.1, "Entrenamiento con armaduras": sin entrenamiento con la
          // armadura que llevas, no puedes lanzar conjuros.
          canCast: !untrainedArmor,
          // SRD 5.2.1, tabla de la clase, "Espacios de conjuro por cada nivel
          // de conjuro". La fila 0 es el nivel 1 de la clase.
          slots: [...(slotsByLevel[level - 1] ?? [])],
          slotsRemaining: (slotsByLevel[level - 1] ?? []).map((max, i) =>
            Math.max(
              0,
              max - (character.playState.spellSlotsSpent[cls.id]?.[i] ?? 0),
            ),
          ),
          limits,
          ...chosenSpells(entry, cls.id, limits),
        },
      ];
    },
  );

  // --- Recursos de clase (ADR 0020) ---
  const { resourcesSpent } = character.playState;
  const resources: ClassResourceStats[] = ownedClasses.flatMap(
    ({ cls, level }) =>
      cls.data.resources.map((resource) => {
        const max = valueAtLevel(resource.maxByLevel, level);
        const stats: ClassResourceStats = {
          id: resource.id,
          classId: cls.id,
          name: resource.name,
          max,
          remaining: Math.max(0, max - (resourcesSpent[resource.id] ?? 0)),
        };
        if (resource.perUseLimitByLevel) {
          stats.perUseLimit = valueAtLevel(resource.perUseLimitByLevel, level);
        }
        return stats;
      }),
  );

  // --- CD de salvación de clase ---
  // Igual que la de conjuros (SRD 5.2.1, "Rellena los números"):
  // 8 + modificador de la característica + bonificador por competencia.
  const saveDcs: ClassSaveDc[] = ownedClasses.flatMap(({ cls }) =>
    cls.data.saveDcs.map(({ name, ability }) => ({
      classId: cls.id,
      name,
      ability,
      value: 8 + modifiers[ability] + proficiencyBonus,
    })),
  );

  // --- Herramientas ---
  // SRD 5.2.1, "Creación de personajes": el trasfondo da una herramienta.
  // "Como personaje multiclase": las herramientas de la clase solo las da la
  // clase inicial (simplificación: las demás clases no dan ninguna).
  const toolProficiencies = [
    ...new Set([
      ...(background ? [background.data.toolProficiency] : []),
      ...(startingClass?.data.toolProficiencies ?? []),
    ]),
  ];

  // --- Defensas contra el daño ---
  // SRD 5.2.1, "No se acumulan": varias resistencias o vulnerabilidades al
  // mismo tipo cuentan como una. Por eso alcanza con saber si alguna lo da.
  const defensesFor = (kind: "resistance" | "vulnerability" | "immunity") =>
    DAMAGE_TYPES.filter((type) => granted.has(`${kind}.${type}`));
  const damageDefenses: DamageDefenses = {
    resistances: defensesFor("resistance"),
    vulnerabilities: defensesFor("vulnerability"),
    immunities: defensesFor("immunity"),
  };

  return {
    abilities,
    ac,
    proficiencyBonus,
    savingThrows,
    skills,
    passivePerception,
    initiative,
    hitPoints,
    deathSaves: { status: deathStatus, ...deathSaves },
    hitDice,
    speed,
    darkvision,
    spellcasting,
    resources,
    saveDcs,
    toolProficiencies,
    features,
    originTraits,
    armorPenalties: { untrainedArmor, untrainedShield, insufficientStrength },
    exhaustion: { level: exhaustionLevel, d20Penalty, speedPenalty },
    damageDefenses,
    issues,
  };
}

function sheetFeature(
  feature: { name: string; description: string; level: number },
  sourceId: string,
): SheetFeature {
  const { name, description, level } = feature;
  return { name, description, level, sourceId };
}

function modifiersOf(scores: Record<Ability, number>): Modifiers {
  return Object.fromEntries(
    ABILITIES.map((a) => [a, abilityModifier(scores[a])]),
  ) as Modifiers;
}
