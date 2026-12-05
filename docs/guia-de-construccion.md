# Cómo se construyó Gestor-DnD

> Guía para aprender con el propio proyecto. Explica **qué** hay en el código y, sobre todo, **por qué** se hizo así.
> Escrita el 2026-12-05, con el repo en el PR #61. Si algo del código cambió después, manda el código.

## Índice

1. [La idea en una página](#1-la-idea-en-una-página)
2. [Las piezas y quién hace qué](#2-las-piezas-y-quién-hace-qué)
3. [El motor de reglas: el corazón](#3-el-motor-de-reglas-el-corazón)
4. [El contenido: SRD y homebrew en el mismo formato](#4-el-contenido-srd-y-homebrew-en-el-mismo-formato)
5. [Viaje de un dato: de la base a la hoja y de vuelta](#5-viaje-de-un-dato-de-la-base-a-la-hoja-y-de-vuelta)
6. [Guardar y sincronizar: navegador + nube](#6-guardar-y-sincronizar-navegador--nube)
7. [Seguridad (hardening SOC 2 / ISO 27001)](#7-seguridad-hardening-soc-2--iso-27001)
8. [Pruebas: unitarias, e2e y pgTAP](#8-pruebas-unitarias-e2e-y-pgtap)
9. [Diseño: tokens, modo oscuro y accesibilidad](#9-diseño-tokens-modo-oscuro-y-accesibilidad)
10. [Traducción del contenido al español](#10-traducción-del-contenido-al-español)
11. [Cómo se trabajó: ADRs, PRs y CI](#11-cómo-se-trabajó-adrs-prs-y-ci)
12. [El plan contra la realidad](#12-el-plan-contra-la-realidad)
13. [Ruta de lectura del código para principiantes](#13-ruta-de-lectura-del-código-para-principiantes)
14. [Glosario](#14-glosario)
15. [Cronología resumida](#15-cronología-resumida)

---

## 1. La idea en una página

Gestor-DnD es una app web para crear personajes de rol compatibles con 5e (reglas del SRD 5.2.1, edición 2024), jugar con su hoja en la mesa (daño, curación, descansos, conjuros) y agregar contenido propio (homebrew). Está en producción en <https://gestor-dnd.vercel.app>.

Todo el diseño se apoya en **tres ideas**. Si entiendes estas tres, entiendes el proyecto:

1. **El personaje guarda solo elecciones, nunca números calculados.** Se guarda "es guerrero de nivel 3, eligió Atletismo, lleva cota de malla", y **no** "CA 16". La CA la calcula el motor cada vez.
   - _Por qué:_ si guardaras la CA y luego cambias la armadura, tendrías que acordarte de actualizarla. Si nunca la guardas, nunca puede estar mal. Es el mismo principio que una hoja de cálculo: guardas los datos y las fórmulas, no el resultado.
2. **Un motor de reglas puro** (`calculateSheet`) convierte elecciones + contenido en la hoja. "Puro" significa: mismas entradas → misma salida, sin leer la base, sin la hora, sin azar.
   - _Por qué:_ una función pura se prueba con una línea (`expect(calculateSheet(brunhilda, srd).ac).toBe(18)`), no necesita navegador ni base, y se puede usar igual en el servidor, en el navegador o en un test.
3. **Todo el contenido es un paquete.** Las reglas oficiales (SRD) y el homebrew usan el **mismo esquema**. Un anillo +1 inventado por ti y una cota de malla del SRD son el mismo tipo de dato, con `effects`.
   - _Por qué:_ el motor no necesita saber qué es oficial y qué no. Agregar homebrew no exige tocar el motor.

```mermaid
flowchart LR
  P[Personaje<br/>solo elecciones] --> M[calculateSheet]
  S[Paquete SRD<br/>JSON] --> I[Índice de contenido]
  H[Paquete homebrew] --> I
  I --> M
  M --> Hoja[Hoja calculada<br/>CA, PG, salvaciones...]
```

---

## 2. Las piezas y quién hace qué

| Pieza                      | Qué es                                        | Para qué la usamos                                                                                                   |
| -------------------------- | --------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| **TypeScript (strict)**    | JavaScript con tipos                          | Que el editor y `tsc` atrapen errores antes de ejecutar. Nada de `any`.                                              |
| **Next.js 16 + React 19**  | Framework web (App Router)                    | Las páginas (`src/app/`), el build y el servidor.                                                                    |
| **Tailwind 4 + shadcn/ui** | CSS por clases + componentes copiados al repo | Estilos rápidos y consistentes; los componentes viven en `src/components/ui/` y se pueden editar.                    |
| **Zod 4**                  | Validación de datos en tiempo de ejecución    | Revisar todo lo que viene de afuera (JSON, `localStorage`, la base, archivos). Los tipos salen de ahí con `z.infer`. |
| **Supabase**               | Postgres + Auth como servicio                 | Guardar personajes en la nube y el login (anónimo y con Google).                                                     |
| **Vercel**                 | Hosting                                       | Cada push a `main` se despliega solo; cada PR tiene una vista previa.                                                |
| **Vitest**                 | Tests unitarios                               | Más de 550 pruebas del motor, el contenido y la lógica de `src/lib/`.                                                |
| **Playwright**             | Tests de punta a punta (e2e)                  | Un navegador real recorre la app como lo haría una persona.                                                          |
| **pgTAP**                  | Tests dentro de Postgres                      | Comprobar que la seguridad por filas (RLS) de verdad separa a los usuarios.                                          |
| **GitHub Actions**         | CI                                            | En cada PR: lint, tipos, tests, formato, build, auditoría de dependencias, e2e y RLS.                                |
| **pnpm**                   | Gestor de paquetes                            | Instala dependencias; la versión queda fija en `package.json`.                                                       |

### Carpetas

```
src/
├─ app/              # Rutas de Next.js: cada carpeta es una URL
│  ├─ characters/    #   /characters, /characters/new, /characters/[id], /characters/[id]/level-up
│  ├─ homebrew/      #   /homebrew
│  ├─ credits/       #   /credits (atribución CC-BY obligatoria)
│  └─ sheet/example/ #   /sheet/example (hoja de demostración)
├─ rules-engine/     # EL MOTOR. TypeScript puro.
│  ├─ schemas/       #   Esquemas Zod: contenido, efecto, personaje, límites
│  ├─ engine/        #   calculateSheet() y acciones de partida
│  └─ __tests__/
├─ content/srd-2024/ # El SRD convertido a JSON (clases, especies, conjuros, objetos...)
├─ lib/              # Lógica de la app sin interfaz: creador, subir de nivel, guardado, homebrew...
│  └─ supabase/      #   Lo único que habla con Supabase
├─ components/       # Interfaz (React)
│  ├─ sheet/         #   Piezas de la hoja
│  ├─ characters/    #   Creador, lista, cuenta, copia de seguridad
│  └─ ui/            #   Componentes de shadcn
supabase/
├─ migrations/       # SQL de la base (se aplica a mano en el panel)
└─ tests/            # Pruebas pgTAP
tests/e2e/           # Pruebas Playwright
scripts/             # Importar el SRD y copiar el texto en español
docs/decisions/      # Los ADRs (38 decisiones)
docs/security/       # Política, inventario, riesgos, respaldos, incidentes
```

### Las capas y la regla de dependencias

Piensa en tres capas, de adentro hacia afuera:

```mermaid
flowchart TB
  UI["components/ y app/<br/>(React, Next.js)"] --> LIB["lib/<br/>(lógica de la app)"]
  LIB --> ENG["rules-engine/<br/>(reglas puras)"]
  LIB --> SB["lib/supabase/<br/>(la única que importa Supabase)"]
```

- La capa de adentro (**motor**) no conoce a nadie: no importa React, Next.js ni Supabase. No es una promesa: lo **impone ESLint** con `no-restricted-imports` en `eslint.config.mjs`. Si alguien lo intenta, `pnpm lint` falla.
- `lib/` usa el motor y define **interfaces chicas** para lo de afuera (por ejemplo `RemoteCharacterStore` con `load`/`save`/`remove`). La implementación real con Supabase está aparte, en `lib/supabase/`.
- _Por qué:_ así `lib/character-sync.ts` se prueba con una "nube falsa" en memoria, sin internet ni cuentas. Este patrón se llama **inyección de dependencias** y se repite en todo el proyecto (login por email, Google, borrar mis datos).

---

## 3. El motor de reglas: el corazón

Archivo principal: `src/rules-engine/engine/index.ts`.

```ts
calculateSheet(character, contentIndex) => ComputedSheet
```

- `character`: las elecciones (clases y niveles, especie, trasfondo, puntuaciones base, elecciones, inventario, estado de partida).
- `contentIndex`: un `Map` de id → contenido (`createContentIndex`), con el SRD y el homebrew activo.
- `ComputedSheet`: todo lo que ves en la hoja: características y modificadores, CA, bonificador por competencia, salvaciones, habilidades, percepción pasiva, iniciativa, PG, dados de golpe, velocidad, visión en la oscuridad, conjuros y espacios, rasgos, penalizaciones por armadura y `issues` (avisos de datos inválidos).

### Efectos: el idioma común

Cada contenido trae una lista de efectos `{ target, op, value }`:

```json
{ "target": "ac", "op": "add", "value": 2 }                       // escudo
{ "target": "ac", "op": "base", "value": 11, "abilities": ["dex"] } // armadura de cuero: 11 + Des
{ "target": "proficiency.skill.stealth", "op": "grant" }          // competencia en Sigilo
```

El motor junta los efectos de todo lo que tiene el personaje y los aplica **en un orden fijo** (`engine/effects.ts`, `applyNumericEffects`):

**base → set → add → multiply → min → max**

- `base`: cada efecto propone una base y gana la mayor (incluida la implícita, por ejemplo 10 + Des para la CA). Así se resuelve "Defensa sin armadura" contra "cota de malla" sin código especial.
- `set` reemplaza, `add` suma, `multiply` multiplica y redondea hacia abajo, `min` pone un piso y `max` un techo.
- _Por qué un orden fijo:_ si el resultado dependiera del orden en que aparecen los objetos en el inventario, dos personajes iguales podrían tener CA distinta. Con un orden fijo, el resultado es predecible.

### Vocabulario cerrado (ADR 0003)

Al principio `target` era texto libre. Un error de tipeo como `"acc"` pasaba la validación y el motor lo ignoraba en silencio. Se cerró a una lista (`schemas/effect.ts`) armada con `z.templateLiteral`: `ability.<atributo>`, `skill.<habilidad>`, `proficiency.armor.<tipo>`… Ahora un typo falla al validar, y TypeScript conoce cada ruta válida.

> **Lección:** valida en la frontera lo más estricto que puedas. Un error que explota temprano es barato; uno silencioso es caro.

### Acciones de partida (ADR 0009, 0010, 0012)

`engine/play-state.ts` tiene funciones puras para jugar: `applyDamage`, `heal`, `gainTempHp`, `spendHitDie`, `longRest`, `rollDeathSave`, `stabilize`, `spendSpellSlot`, `spendResource`…

- Reciben el personaje y devuelven `{ ok: true, playState, … }` o `{ ok: false, reason }`. **No modifican** el original (inmutabilidad).
- **El motor no tira dados.** El jugador tira en la mesa y escribe el resultado. Así el motor sigue siendo determinista y los tests no dependen del azar.
- Se guarda **lo gastado, no lo que queda** (`damageTaken`, `hitDiceSpent`, `spellSlotsSpent`). _Por qué:_ si subes de nivel y tus PG máximos suben, los PG actuales se recalculan solos. Si guardaras "PG actuales", habría que corregirlos a mano.

### Reglas citadas del SRD

Cada regla nueva lleva un test con un personaje de ejemplo y la cita del SRD en español (el PDF vive en `docs/reference/`, fuera de git). Por ejemplo, la Brunhilda de ejemplo tiene CA 18; con un anillo +1 homebrew pasa a 19. Las decisiones de reglas están en los ADR 0003 a 0012.

---

## 4. El contenido: SRD y homebrew en el mismo formato

### De dónde sale el SRD (ADR 0002)

Transcribir el SRD a mano era lento y propenso a errores. Se eligió convertir el JSON de **5e-bits/5e-database** (licencia MIT) con un script: `scripts/import-srd-2024.mts` (`pnpm content:import`).

- Descarga los datos de un **commit fijo** (no de "lo último"): así el resultado es reproducible.
- Las correcciones y los efectos se escriben **dentro del script** (`TRAIT_EFFECTS`, `WEAPON_OVERRIDES`, `SIZE_OVERRIDES`…), no a mano en el JSON. _Por qué:_ si vuelves a importar, las correcciones sobreviven.
- El JSON generado se guarda en git (`src/content/srd-2024/`) y un test lo valida entero contra los esquemas Zod.
- Se encontraron errores en 5e-bits (la honda con daño equivocado, el humano solo Mediano…) y se corrigieron comparando con el PDF.

### Homebrew

- **Objetos (ADR 0019):** un formulario en `/homebrew` arma un `Content` de tipo `item` y lo valida con el **mismo** `contentSchema` que el SRD. El motor no cambió ni una línea.
- **Clases (ADR 0020):** se importan desde un archivo JSON (`gestor-dnd/homebrew-class`). Así entró el Alquimista. Para soportarlo se agregaron campos genéricos a las clases (`resources`, `saveDcs`, `toolProficiencies`) con valores por defecto, para no romper el SRD.
- El homebrew se guarda en el navegador, en un paquete propio por navegador. Un personaje solo "ve" un paquete si está en sus `activePackageIds`.

### Legal

Solo contenido del SRD 5.1 / 5.2.1 (CC-BY-4.0), con atribución en `/credits` (ADR 0018). Nada de la marca "Dungeons & Dragons", logos ni arte oficial: la app se describe como "compatible con 5e".

---

## 5. Viaje de un dato: de la base a la hoja y de vuelta

Sigamos lo que pasa cuando abres un personaje y le haces 7 de daño.

### Ida: abrir `/characters/abc123`

```mermaid
sequenceDiagram
  participant N as Navegador
  participant P as page.tsx (servidor)
  participant S as SavedCharacterSheet (cliente)
  participant Sync as lib/character-sync
  participant L as localStorage
  participant DB as Supabase (characters + RLS)
  participant E as calculateSheet

  N->>P: GET /characters/abc123
  P-->>N: HTML con SavedCharacterSheet(characterId)
  S->>Sync: loadAndSync(local, nube, id)
  Sync->>L: leer copia local
  Sync->>DB: select ... where character_id = id
  DB-->>Sync: solo filas del usuario (RLS)
  Sync->>Sync: validar con Zod, gana el savedAt más nuevo
  Sync-->>S: character
  S->>E: calculateSheet(character, SRD + homebrew)
  E-->>S: ComputedSheet
  S-->>N: pinta la hoja
```

1. **`src/app/characters/[id]/page.tsx`** es un _Server Component_: solo lee el id de la URL. No busca el personaje en el servidor porque el personaje puede estar solo en el navegador.
2. **`SavedCharacterSheet`** (`"use client"`) llama a **`loadAndSync`** dentro de un `useEffect`. _Por qué en un efecto:_ el servidor no tiene `localStorage`; si el primer render del cliente fuera distinto al del servidor, React daría un error de hidratación (ADR 0011).
3. `loadAndSync` lee **las dos copias** (navegador y nube), las valida con Zod (`savedCharacterSchema`: el sobre `{ version, savedAt, character }`) y se queda con la más nueva. Luego iguala la otra.
4. La consulta a Supabase pasa por **RLS**: la base solo devuelve filas cuyo `user_id` es el del token. Aunque alguien cambie el JavaScript, no puede leer personajes ajenos.
5. Con el personaje y el índice de contenido (`srd2024Index` + homebrew del navegador), **`calculateSheet`** calcula la hoja y los componentes de `components/sheet/` la pintan.

### Vuelta: tocas "Daño 7"

1. El botón despacha una acción al **reducer** de la hoja (`lib/play-reducer.ts`, dentro de `PlayableSheet` con `useReducer`).
2. El reducer llama a la acción pura del motor, `applyDamage(character, index, 7)`, que devuelve el `playState` nuevo (`damageTaken` sube 7; si tenías PG temporales se gastan primero).
3. El personaje nuevo se guarda en `localStorage` y se manda a la nube con **`createRemoteSaver`**, que envía **un guardado a la vez** y recuerda solo el último pedido. _Por qué:_ si haces cinco clics rápidos, cinco peticiones simultáneas podrían llegar desordenadas y dejar en la nube un estado viejo.
4. La hoja se recalcula con `calculateSheet`. Como es rápida y pura, recalcular todo en cada cambio es más simple (y más seguro) que actualizar números sueltos.

> **Lección:** en este diseño, la "verdad" es pequeña (elecciones + estado) y todo lo demás se deriva. Hay menos cosas que puedan desincronizarse.

---

## 6. Guardar y sincronizar: navegador + nube

Esto se construyó en pasos, cada uno usable por sí solo:

| Paso | ADR  | Qué se agregó                                                   | Por qué en ese orden                                                                     |
| ---- | ---- | --------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| 1    | 0011 | Guardar en `localStorage`, sobre con versión y validado con Zod | Sin cuentas ni dependencias: la hoja dejaba de perderse al recargar en un día.           |
| 2    | 0013 | Tabla `characters` en Supabase con RLS, usuario **anónimo**     | La nube sin pedir registro. Supabase permite convertir un anónimo en cuenta después.     |
| 3    | 0014 | Login con código por email (después se ocultó, PR #16)          | El servidor de correo de Supabase es solo para pruebas.                                  |
| 4    | 0026 | Copia de seguridad en un archivo JSON                           | Recuperar personajes sin cuenta.                                                         |
| 5    | 0028 | **Vincular** la sesión anónima con Google (`linkIdentity`)      | Mismo id de usuario → los personajes pasan a la cuenta sin copiar nada.                  |
| 6    | #48  | Marcas de borrado ("tombstones"): `deleted_at` y un trigger     | Que un personaje borrado en un dispositivo no "reviva" al sincronizar desde otro.        |
| 7    | 0034 | "Borrar mis datos": función `delete_my_account()` en la base    | Derecho a borrar. Primero la nube, después el navegador, para poder reintentar si falla. |

Ideas que conviene llevarse:

- **Formato con versión** (`version: 1`): si un día cambia, se puede migrar en lugar de perder datos.
- **Todo dato de afuera se valida**, incluso lo que la propia app guardó: el usuario puede editar `localStorage` a mano o venir de una versión vieja.
- **Gana el más nuevo** (`savedAt`), salvo al entrar a una cuenta existente, donde gana la cuenta.
- **Sin variables de entorno, la app funciona solo en el navegador.** Por eso los tests, la CI y una copia local corren sin claves.

---

## 7. Seguridad (hardening SOC 2 / ISO 27001)

Se usaron SOC 2 e ISO 27001 como **guía**, sin certificar (ADR 0022). La regla: un control solo cuenta si deja **evidencia** (un check de CI, un archivo, una captura). El plan completo vive en la carpeta de revisión del proyecto; en el repo queda `docs/security/`.

| Control                          | Dónde                                           | Qué protege                                                                                   |
| -------------------------------- | ----------------------------------------------- | --------------------------------------------------------------------------------------------- |
| **RLS** en `characters`          | `supabase/migrations/…_characters.sql`          | Cada usuario solo ve y cambia sus filas. Por eso la clave publicable puede ir al navegador.   |
| CI como guardián                 | `.github/workflows/ci.yml`                      | Build, `pnpm audit --prod`, token de solo lectura, tiempos máximos.                           |
| Ruleset en `main`                | GitHub (panel)                                  | Solo por PR, con CI verde, sin force push.                                                    |
| Dependabot                       | `.github/dependabot.yml`                        | PR semanales con actualizaciones.                                                             |
| **Límites de tamaño** (ADR 0023) | `schemas/limits.ts` + `check` en la base        | Un archivo o personaje gigante no congela la pestaña ni llena la base.                        |
| **Cabeceras HTTP** (ADR 0024)    | `src/lib/security-headers.ts`, `next.config.ts` | CSP, `frame-ancestors 'none'`, `nosniff`… reducen el daño de un ataque XSS o de clickjacking. |
| Borrar mis datos (ADR 0034)      | `delete_my_account()`                           | `security definer` **sin parámetros**: solo puede borrar a quien la llama.                    |
| Páginas de error (ADR 0035)      | `src/app/error.tsx`, `not-found.tsx`            | No filtran el mensaje real; muestran el `digest` para buscarlo en los registros de Vercel.    |
| Documentación (ADR 0033)         | `SECURITY.md`, `docs/security/`                 | Cómo reportar, inventario, riesgos R1–R13, respaldos, incidentes, monitoreo.                  |

Puntos que vale la pena entender:

- **La clave de Supabase en el navegador no es un secreto.** Es "publicable". La seguridad real está en la base (RLS). Por eso la RLS se prueba en CI (sección 8).
- **`security definer` es peligroso**: la función corre con permisos de su dueño. Se hizo segura quitándole parámetros y el permiso a `anon`.
- **CSP sin nonces, con `'unsafe-inline'`**: los nonces obligan a renderizar cada página en cada petición. Se aceptó a cambio de lo más valioso (`connect-src`, `frame-ancestors`, `object-src`). Zod corre en modo `jitless` para no chocar con la CSP.
- **Riesgo aceptado R13:** no hay Sentry. Sumarlo es una dependencia más, mandar datos a un tercero y abrir la CSP. Se reevalúa si la app gana usuarios. Aceptar un riesgo **por escrito** también es un control.

---

## 8. Pruebas: unitarias, e2e y pgTAP

Tres niveles, cada uno atrapa errores distintos:

```mermaid
flowchart TB
  A["pgTAP (supabase/tests)<br/>¿La base separa a los usuarios?"]
  B["Playwright (tests/e2e)<br/>¿La app funciona en un navegador real?"]
  C["Vitest (src/**/__tests__)<br/>¿Cada regla y cada función da lo correcto?"]
  C --> B --> A
```

### Unitarias con Vitest

- Cientos de pruebas, rápidas (segundos). La mayoría en `src/rules-engine/__tests__/` y `src/lib/__tests__/`.
- **Tests primero** en el motor: se escribe "guerrero nivel 3, Des 14, cota de malla → CA 16" con la cita del SRD, se ve fallar, y recién después se implementa.
- Como `lib/` recibe sus dependencias (almacenamiento, nube, login), se prueban con versiones falsas en memoria.
- Un test valida **todo** el JSON del SRD contra los esquemas y comprueba que no haya ids repetidos.

### E2E con Playwright (ADR 0036)

- Un Chromium a ancho de celular (Pixel 7) contra el **build de producción**.
- Sin Supabase: la config vacía las variables, así las pruebas nunca tocan la base real.
- Cada prueba **falla si hay errores en la consola o violaciones de la CSP** (`tests/e2e/fixtures.ts`).
- Los selectores usan textos y roles visibles (como un lector de pantalla). _Por qué:_ prueban lo que ve la persona, y de paso empujan a que la app sea accesible.

### RLS con pgTAP (ADR 0037)

- En CI se levanta un Supabase local en Docker y se aplican las mismas migraciones que en producción.
- `supabase/tests/characters_rls.test.sql` simula a dos usuarias (Ana y Bruno) y comprueba que ninguna pueda leer, editar, borrar ni apropiarse de personajes ajenos, que sin sesión no se pueda hacer nada, y que `delete_my_account()` borre solo a quien la llama.
- **Se comprobó que la prueba sirve:** con la RLS apagada fallan 9 de 22 comprobaciones. Un test que nunca puede fallar no protege nada.

---

## 9. Diseño: tokens, modo oscuro y accesibilidad

### Tokens (ADR 0008)

shadcn/ui no tiene colores fijos: todos salen de **variables CSS** (`--background`, `--primary`, `--border`…) en `src/app/globals.css`. A eso se le llama _design tokens_.

- Se eligió el estilo **"Pergamino sobrio"** comparando tres opciones con una ficha de ejemplo.
- Se agregaron tokens propios: `--gold` (competencias) y `--success` (PG), expuestos a Tailwind como `text-gold`, `bg-success`.
- Fuentes Alegreya SC (títulos) y Alegreya Sans (texto y números), servidas desde el propio dominio con `next/font`.
- **Todos los pares texto/fondo pasan WCAG AA** (contraste 4,5:1) en claro y oscuro.

> **Lección:** como todo usa tokens, cambiar de estilo es cambiar unas pocas variables, no cientos de componentes.

### Modo oscuro (ADR 0030)

- Claro, Oscuro o Sistema; se guarda en `localStorage`. Es una preferencia del navegador, no del personaje.
- Un script inline en `<head>` aplica el tema **antes de pintar**, para evitar el destello blanco. Sin `next-themes`: unas 100 líneas propias y testeadas.
- El dibujo del escudo de CA y los medallones (ADR "Grimorio") son SVG que usan tokens (`fill-card`, `stroke-gold`), así funcionan en los dos temas sin código extra.

### Responsive y accesible (ADR 0025)

- Mobile-first: la hoja se diseña a 390 px y desde 1024 px pasa a dos columnas.
- Cabecera fija con PG y CA siempre visibles; secciones plegables con `<details>`/`<summary>` (accesibles con teclado, sin JavaScript).
- Los dibujos son `aria-hidden`; los números son texto real para que los lea un lector de pantalla.

---

## 10. Traducción del contenido al español

ADR 0031 (conjuros) y ADR 0038 (rasgos, especies, trasfondos, dotes y objetos).

- **Copiar, no traducir.** El texto sale tal cual del SRD 5.2.1 oficial en español. _Por qué:_ una traducción propia puede cambiar una regla sin querer; el texto oficial no.
- **Scripts reproducibles:** `pnpm content:spells-es`, `content:classes-es`, `content:origins-es`, `content:items-es`. Leen el texto del PDF (`docs/reference/srd-5.2.1-es.txt`, fuera de git) y reescriben el JSON. El código común para limpiar el PDF (renglones cortados, pies de página, guiones) está en `scripts/lib/srd-es-text.mts`.
- **Fallan sin escribir nada** si falta algún texto. Mejor un error claro que un JSON a medias.
- **Los ids siguen en inglés** (`fireball`, `fighter`). Los personajes guardados solo guardan ids: si se tradujeran, se romperían todos.
- Al comparar con el texto oficial aparecieron errores de 5e-bits (un conjuro sin concentración, otro sin componente verbal) que se corrigieron.
- Orden: `pnpm content:import` deja todo en inglés, así que después hay que volver a correr los cuatro scripts `content:*-es`.

---

## 11. Cómo se trabajó: ADRs, PRs y CI

### ADR = Architecture Decision Record

Cada decisión importante es un archivo corto en `docs/decisions/` con **Contexto → Decisión → Consecuencias** (y a veces opciones descartadas). Hay 38.

_Por qué sirven:_ dentro de seis meses no vas a recordar por qué se guarda `damageTaken` y no los PG actuales. El ADR sí. También muestran a un reclutador cómo piensas, no solo qué escribiste.

### Un cambio, un PR

- Pasos pequeños: plan corto → aprobación → tests → implementación → `pnpm lint && pnpm typecheck && pnpm test` → PR.
- Commits con **Conventional Commits** (`feat:`, `fix:`, `test:`, `docs:`, `chore:`).
- `main` está protegida: solo entra por PR con la CI en verde.
- Vercel crea una **vista previa** por PR; al fusionar se despliega a producción.

### La CI (`.github/workflows/ci.yml`)

Tres jobs en paralelo:

1. **check:** instalar → lint → typecheck → test → formato → build → `pnpm audit --prod --audit-level high`.
2. **e2e:** build + Playwright; si falla, sube las trazas para depurar.
3. **rls:** Supabase local + `supabase test db` (pgTAP).

---

## 12. El plan contra la realidad

El plan inicial (`docs/plan.md`) listaba Drizzle ORM, Zustand, TanStack Query y React Hook Form. **Ninguno se instaló**, y está bien:

| Plan            | Qué pasó                                                       | Por qué                                                                                       |
| --------------- | -------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Drizzle ORM     | `src/db/` sigue vacío; se usa `supabase-js` desde el navegador | Drizzle corre en el servidor y **se salta la RLS**. Con una sola tabla y RLS, no hacía falta. |
| Zustand         | Se usa `useReducer` de React                                   | Con una sola hoja en pantalla alcanza con React (ADR 0009).                                   |
| TanStack Query  | `useEffect` + funciones de `lib/`                              | Pocas lecturas, sin caché compartida que mantener.                                            |
| React Hook Form | Estado de React + validación en `lib/`                         | Formularios pequeños; la validación ya vive en funciones testeadas (ADR 0019).                |
| Login con email | Se construyó y luego se ocultó                                 | El correo de Supabase es solo para pruebas; Google lo reemplazó.                              |
| Niveles 1–20    | Por ahora 1–5                                                  | Es el alcance del MVP.                                                                        |

> **Lección:** "Cada librería se instala en la fase que la usa" también significa que, si la fase llega y no hace falta, no se instala. Cada dependencia es código que mantener, actualizar y auditar.

---

## 13. Ruta de lectura del código para principiantes

Lee en este orden. Cada paso usa lo del anterior. Calcula unas dos horas por paso.

1. **`CLAUDE.md` y `docs/plan.md`.** Qué se quería construir y las reglas del juego.
2. **`src/rules-engine/schemas/effect.ts` y `character.ts`.** Qué forma tienen los datos. Fíjate en `z.infer`: el tipo de TypeScript sale del esquema, no se escribe dos veces.
3. **`src/rules-engine/engine/effects.ts`.** Unas 70 líneas: el orden base → set → add → multiply → min → max.
4. **`src/rules-engine/__tests__/calculate-sheet.test.ts`.** Los tests son la mejor documentación: cada uno es un personaje real y un número esperado. Ejecuta `pnpm test:watch`, cambia un número y mira qué falla.
5. **`src/rules-engine/engine/index.ts`** (`calculateSheet`). Ahora que conoces los datos y los tests, sigue cómo se calcula la CA y los PG.
6. **`src/rules-engine/engine/play-state.ts`.** `applyDamage` y `longRest`: funciones puras que devuelven estado nuevo.
7. **`src/content/srd-2024/items.json`** (busca `chain-mail`) y **`scripts/import-srd-2024.mts`.** De dónde sale el contenido y cómo se le ponen los efectos.
8. **`src/lib/character-storage.ts` y `character-sync.ts`.** Guardar y sincronizar con interfaces chicas. Mira sus tests en `src/lib/__tests__/`.
9. **`src/lib/supabase/character-store.ts` y `supabase/migrations/20261101000000_characters.sql`.** La implementación real y las políticas RLS.
10. **`src/app/characters/[id]/page.tsx` → `components/characters/saved-character-sheet.tsx` → `components/sheet/playable-sheet.tsx` → `lib/play-reducer.ts`.** El recorrido completo de la sección 5.
11. **`src/lib/character-builder.ts`** y **`level-up.ts`.** Lógica del creador y de subir de nivel, separada de la pantalla.
12. **`tests/e2e/character-flow.spec.ts`** y **`supabase/tests/characters_rls.test.sql`.** Cómo se prueba de punta a punta.
13. **`docs/decisions/`.** Léelos en orden numérico como si fueran un diario del proyecto.

**Ejercicios para afianzar** (cada uno es un buen primer PR propio):

- Agrega un test para un personaje nuevo (por ejemplo, un mago con Armadura de mago) citando el SRD.
- Agrega un `target` nuevo al vocabulario (piensa qué parte del motor tendría que leerlo).
- Cambia un color del tema en `globals.css` y comprueba el contraste en claro y oscuro.
- Escribe un ADR para una decisión pequeña que tomes tú.

---

## 14. Glosario

| Término                          | Qué significa aquí                                                                                       |
| -------------------------------- | -------------------------------------------------------------------------------------------------------- |
| **ADR**                          | Architecture Decision Record: nota corta que explica una decisión y su porqué (`docs/decisions/`).       |
| **App Router**                   | Sistema de rutas de Next.js: cada carpeta de `src/app/` es una URL y `page.tsx` es su página.            |
| **Server Component**             | Componente de React que se ejecuta en el servidor. Es el modo por defecto en Next.js.                    |
| **Client Component**             | Componente que se ejecuta en el navegador; empieza con `"use client"`. Necesario para clics y estado.    |
| **Hidratación**                  | Cuando React "conecta" en el navegador el HTML que mandó el servidor. Si no coinciden, da error.         |
| **Función pura**                 | Mismas entradas → misma salida, sin efectos secundarios (no lee la hora, la red ni el azar).             |
| **Valor derivado**               | Un número que se calcula a partir de otros (la CA). En este proyecto nunca se guarda.                    |
| **Efecto**                       | `{ target, op, value }`: cómo un contenido modifica la hoja.                                             |
| **Contenido / Paquete**          | Contenido = una clase, objeto, conjuro… Paquete = un conjunto de contenido (SRD o homebrew).             |
| **SRD**                          | System Reference Document: la parte de las reglas de 5e publicada con licencia libre (CC-BY-4.0).        |
| **Homebrew**                     | Contenido creado por jugadores.                                                                          |
| **Zod / esquema**                | Librería que describe la forma de un dato y lo valida en tiempo de ejecución.                            |
| **`z.infer`**                    | Obtiene el tipo de TypeScript a partir de un esquema Zod.                                                |
| **Reducer**                      | Función `(estado, acción) => estado nuevo`. La usa `useReducer` de React.                                |
| **Inyección de dependencias**    | Pasar a una función lo que necesita (almacenamiento, nube) en vez de que lo importe. Facilita los tests. |
| **`localStorage`**               | Almacenamiento clave-valor del navegador. Se pierde si se borran los datos del sitio.                    |
| **Supabase**                     | Servicio con Postgres, autenticación y una API automática sobre la base.                                 |
| **RLS**                          | Row Level Security: reglas en Postgres que deciden qué filas puede ver o cambiar cada usuario.           |
| **Usuario anónimo**              | Usuario de Supabase sin email; se puede vincular después a una cuenta (Google).                          |
| **Migración**                    | Archivo SQL que cambia la estructura de la base, en orden. Aquí se aplican a mano en el panel.           |
| **`security definer`**           | Función SQL que corre con los permisos de su dueño, no de quien la llama.                                |
| **Tombstone (marca de borrado)** | Fila que recuerda que algo se borró, para que no reaparezca al sincronizar.                              |
| **CSP**                          | Content-Security-Policy: cabecera que le dice al navegador de dónde puede cargar scripts y datos.        |
| **CI**                           | Integración continua: GitHub Actions corre las comprobaciones en cada PR.                                |
| **Ruleset**                      | Reglas de GitHub que protegen una rama (aquí, `main`).                                                   |
| **Dependabot**                   | Bot de GitHub que abre PR para actualizar dependencias.                                                  |
| **E2E**                          | End-to-end: probar la app completa en un navegador, como una persona.                                    |
| **pgTAP**                        | Framework para escribir tests dentro de Postgres.                                                        |
| **Token de diseño**              | Variable con una decisión de diseño (un color, un radio) que usan todos los componentes.                 |
| **WCAG AA**                      | Nivel de accesibilidad; pide contraste de al menos 4,5:1 para texto normal.                              |
| **Vista previa (preview)**       | Despliegue temporal de Vercel para cada PR.                                                              |
| **Conventional Commits**         | Convención de mensajes de commit: `feat:`, `fix:`, `docs:`…                                              |

---

## 15. Cronología resumida

| Etapa                       | PRs aprox.        | Qué se logró                                                                                                         |
| --------------------------- | ----------------- | -------------------------------------------------------------------------------------------------------------------- |
| Fase 0: fundamentos         | (sin PR)          | Repo, Next.js, ESLint, Vitest, CI y despliegue en Vercel (ADR 0001).                                                 |
| Fase 1: esquemas y datos    | #1                | Esquemas Zod y el SRD 2024 importado desde 5e-bits (ADR 0002).                                                       |
| Fase 2: motor               | #2–#8             | Vocabulario de efectos, CA, competencias, PG, conjuros, armaduras (ADR 0003–0007).                                   |
| Hoja y partida              | #9–#13            | Hoja de ejemplo "Pergamino sobrio", daño, descansos, salvaciones contra muerte, guardar en el navegador (0008–0012). |
| Fase 3: personajes          | #14–#20           | Supabase, login, creador, Node 24, subir de nivel a 5, equipo inicial (0013–0017).                                   |
| MVP y homebrew              | #21–#26           | Créditos, borrar personajes, objetos y clases homebrew, conjuros del mago, español neutro.                           |
| Seguridad y no perder datos | #27–#56           | CI endurecida, límites, cabeceras, copia JSON, Google, tombstones, borrar mis datos, e2e y RLS.                      |
| Diseño                      | #36, #42–#46, #58 | Hoja responsive, espacios de conjuro, daño rápido, tema oscuro, márgenes, escudo y medallones.                       |
| Español                     | #45, #59–#61      | Todo el contenido del SRD con el texto oficial en español.                                                           |

Pendiente para la siguiente etapa (según los ADRs): niveles 6+, multiclase, tirar PG, más dotes, homebrew en la nube, SRD 2014 y compartir la hoja.
