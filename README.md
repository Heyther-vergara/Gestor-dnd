# Gestor de personajes 5e

App web responsive para crear y llevar en partida hojas de personaje **compatibles con 5e** (reglas de 2024, SRD 5.2.1), con contenido homebrew activable por personaje.

**Pruébala en producción:** <https://gestor-dnd.vercel.app> (puedes entrar como invitado o con Google).

Proyecto de portafolio y aprendizaje. Para entender cómo se construyó y por qué, lee la [guía de construcción](docs/guia-de-construccion.md). El plan original está en [docs/plan.md](docs/plan.md).

## Capturas

| Escritorio (oscuro)                                                       | Celular (claro)                                                    |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| ![Hoja en escritorio](docs/screenshots/grimorio/escritorio-oscuro-ca.png) | ![Hoja en celular](docs/screenshots/grimorio/celular-claro-ca.png) |

## Qué hace

- **Creador de personajes** paso a paso: especie, trasfondo, clase, características, equipo inicial y conjuros de mago.
- **Hoja de juego** que se calcula sola (CA, salvaciones, habilidades, PG, espacios de conjuro) y guarda el estado de partida: daño, curación, salvaciones de muerte, espacios gastados y agotamiento.
- **Subir de nivel** con subclase y mejora de característica.
- **Homebrew por paquetes:** objetos propios y clases completas en JSON (ejemplo: el Alquimista), que se activan por personaje.
- **Cuenta y respaldo:** entrar como invitado o con Google, copia de seguridad en archivo y "Borrar mis datos".
- Contenido del SRD traducido al español, modo claro y oscuro, y diseño pensado primero para celular (390 px).

## Alcance de la v1 (intencional)

La v1 cubre **niveles 1 a 5**, sin multiclase, con las clases Guerrero y Mago, tres especies (enano, humano, mediano) y tres trasfondos del SRD. Es un tope elegido a propósito, no un olvido: con eso se prueba toda la arquitectura (motor de reglas, paquetes, homebrew, guardado) sin multiplicar el contenido que hay que importar, traducir y testear. El tope vive en `MAX_LEVEL_SUPPORTED` (`src/lib/level-up.ts`) y está explicado en el [ADR 0016](docs/decisions/0016-level-up.md). Ampliar clases, especies y niveles 6 a 20 queda como trabajo futuro.

## Stack

TypeScript estricto · Next.js 16 (App Router) + React 19 · Tailwind CSS 4 + shadcn/ui · Zod · Supabase (Postgres, Auth y RLS) · Vitest · Playwright (e2e) · pgTAP (tests de RLS) · GitHub Actions · Vercel · pnpm.

## Decisiones técnicas

- **Motor de reglas puro** (`src/rules-engine/`): `calculateSheet(personaje, contenido)` es una función determinista sin React ni base de datos, así se testea con Vitest sin montar nada. ESLint prohíbe importar frameworks ahí.
- **El personaje guarda solo elecciones**, nunca valores derivados: la CA o los PG máximos se recalculan siempre, así no quedan desincronizados.
- **Todo el contenido es un paquete** (SRD u homebrew, mismo esquema Zod). Los efectos son datos (`{ target, op, value }`), por eso una clase homebrew funciona sin tocar código.
- **Seguridad:** RLS en Supabase con tests pgTAP, cabeceras de seguridad, límites de tamaño y documentación en [docs/security/](docs/security/README.md).

Cada decisión tiene su ADR (registro de decisión) en [docs/decisions/](docs/decisions/).

## Empezar

Requisitos: Node 24 y pnpm (`npm install -g pnpm`).

```bash
pnpm install
cp .env.example .env.local   # y rellena los valores
pnpm dev                     # http://localhost:3000
```

## Comandos

| Comando               | Qué hace                            |
| --------------------- | ----------------------------------- |
| `pnpm dev`            | Servidor de desarrollo              |
| `pnpm build`          | Build de producción                 |
| `pnpm lint`           | ESLint                              |
| `pnpm typecheck`      | Genera tipos de rutas y corre `tsc` |
| `pnpm test`           | Tests unitarios (Vitest)            |
| `pnpm test:e2e`       | Tests de punta a punta (Playwright) |
| `pnpm format`         | Formatea con Prettier               |
| `pnpm format:check`   | Comprueba el formato (lo usa CI)    |
| `pnpm content:import` | Regenera el JSON del SRD 2024       |

## Licencia del contenido

Este proyecto usa material del System Reference Document 5.1 y 5.2.1 de Wizards of the Coast LLC, disponible bajo licencia [CC-BY-4.0](https://creativecommons.org/licenses/by/4.0/legalcode). La atribución completa está en la página de créditos de la app (`/credits`).

Los datos del SRD 2024 se convierten desde [5e-bits/5e-database](https://github.com/5e-bits/5e-database) (licencia MIT). Ver `docs/decisions/0002-srd-2024-source.md`.

No es un producto oficial ni está afiliado a Wizards of the Coast.
