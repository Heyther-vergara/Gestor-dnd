# 0038 — Resto del contenido del SRD en español

- Fecha: 2026-12-03
- Estado: aceptada

## Contexto

Los conjuros ya muestran el texto oficial del SRD 5.2.1 en español (ADR 0031). El resto del contenido importado de 5e-bits sigue en inglés: rasgos de clase y subclase, rasgos de especie, trasfondos, dotes y objetos. Algunos nombres ya se veían en español gracias a la tabla `contentNamesEs` de `src/lib/format.ts`, pero los textos no.

## Decisión

1. **Mismo método que los conjuros:** copiar del SRD en español, no traducir. Un script por tipo de contenido lee `docs/reference/srd-5.2.1-es.txt` (fuera de git) y reescribe el JSON. Falla sin escribir nada si algún rasgo no aparece.
2. **Tres pasos, de lo más visible a lo menos visible en la hoja**, un PR por paso:
   1. Rasgos de clase y subclase (`scripts/translate-classes-es.mts`, `pnpm content:classes-es`).
   2. Origen: rasgos de especie, trasfondos y dotes.
   3. Objetos: nombres y descripciones; la tabla de nombres de `format.ts` pasa al propio contenido.
3. **Los ids no cambian** (`fighter`, `champion`; los rasgos no tienen id propio, se guardan dentro de su clase). Los personajes guardados solo guardan ids y elecciones, así que nada se rompe.
4. El código que lee el PDF (unir renglones cortados, quitar pies de página) pasa a `scripts/lib/srd-es-text.mts` y lo comparten todos los scripts.

### Rasgos de clase y subclase

- Cada clase o subclase tiene una línea de inicio en el SRD ("Rasgos de clase de guerrero", "Subclase de guerrero: Campeón"). Los rasgos se buscan desde ahí por su título ("Nivel 1: Tomar aliento"), para no confundir la "Mejora de característica" del guerrero con la de otra clase.
- Un rasgo termina en el siguiente título "Nivel N:" o en un recuadro ("Ampliar y sustituir un libro de conjuros"). La tabla "Rasgos de guerrero", que el PDF deja en medio de "Estilo de combate", se quita.
- Las subclases también reciben su presentación (lema y párrafo).
- El script se puede correr más de una vez: si un rasgo ya está en español, lo vuelve a copiar.

### Origen: especies, trasfondos y dotes

`scripts/translate-origins-es.mts` (`pnpm content:origins-es`).

- **Especies:** cada una empieza con "Como enano, tienes estos atributos especiales:" y termina en la siguiente especie (un nombre seguido de "Tipo de criatura:"). Los rasgos van en línea ("Resistencia enana. Tienes..."), así que cada uno llega hasta el próximo nombre de rasgo de esa especie. El rasgo "Darkvision (120 ft.)" pasa a "Visión en la oscuridad", como en el SRD; el alcance (36 m) está en el texto.
- **Trasfondos:** solo se copia "Competencia con herramientas", con la primera letra en mayúscula porque en la hoja es un elemento de una lista. Los nombres de los trasfondos y del equipo ya estaban en español (`format.ts`).
- **Dotes:** nombre y texto completo, incluido "Repetible.", que 5e-bits había dejado fuera.
- **La hoja muestra los rasgos de origen.** Antes los rasgos de especie y la dote del trasfondo solo aplicaban sus efectos y no se veían. `calculateSheet` ahora devuelve `originTraits` (nombre, texto y si viene de la especie o de la dote) y la hoja los muestra en "Rasgos de origen", igual que los rasgos de clase.

### Objetos y nombres

`scripts/translate-items-es.mts` (`pnpm content:items-es`).

- **Nombres** de las 69 armas, armaduras, equipo y herramientas, de las tablas del SRD. El script comprueba que cada nombre aparezca en el texto. Algunos llevan una aclaración entre paréntesis que no es del SRD ("Amuleto (símbolo sagrado)", "Pergamino (hojas)"), igual que antes.
- **Textos** del equipo de aventurero ("Aljaba (1 po)" → "En una aljaba caben hasta 20 flechas."). La lanza de caballería guarda la nota de la tabla "Armas" ("A dos manos (salvo montado)"). El libro de conjuros queda sin texto: el SRD 5.2.1 no lo tiene en "Equipo de aventurero", lo describe el rasgo del mago.
- **Adiós a la tabla `contentNamesEs`.** Los scripts de clases y de origen también escriben el nombre en español de clases, subclases, especies y trasfondos. Así el contenido dice su propio nombre y `contentName()` ya no hace falta: el código usa `content.name`, igual que con el homebrew. Un efecto de esto: los mensajes que citan contenido del SRD ("El id "wizard" ya lo usa…") ahora dicen "Mago".

## Consecuencias

- Hay que correr `pnpm content:spells-es`, `content:classes-es`, `content:origins-es` y `content:items-es` después de `pnpm content:import`. Si no, la app vuelve a mostrar nombres en inglés.
- Los créditos dicen qué textos son los del SRD en español.
- El PDF trae algunas palabras pegadas ("yrecuperas" en "Afinidad con la piedra"). Se dejan como están, igual que en ADR 0031.
- El SRD en español usa lenguaje inclusivo en algunos ejemplos ("une mague"); se deja tal cual para no tocar el texto oficial.
