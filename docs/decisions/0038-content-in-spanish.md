# 0038 — Resto del contenido del SRD en español

- Fecha: 2026-12-03
- Estado: aceptada (en curso: rasgos de clase hechos)

## Contexto

Los conjuros ya muestran el texto oficial del SRD 5.2.1 en español (ADR 0031). El resto del contenido importado de 5e-bits sigue en inglés: rasgos de clase y subclase, rasgos de especie, trasfondos, dotes y objetos. Algunos nombres ya se ven en español gracias a la tabla `contentNamesEs` de `src/lib/format.ts`, pero los textos no.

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

## Consecuencias

- Hay que correr `pnpm content:classes-es` después de `pnpm content:import`, igual que `content:spells-es`.
- Los créditos dicen que los textos de los rasgos de clase también son los del SRD en español.
- El SRD en español usa lenguaje inclusivo en algunos ejemplos ("une mague"); se deja tal cual para no tocar el texto oficial.
