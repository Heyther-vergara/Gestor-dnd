# 0036 — Pruebas de punta a punta con Playwright

- Fecha: 2026-12-03
- Estado: aceptada

## Contexto

Paso 8 del hardening (ADR 0022), parte A. Los 600+ tests de Vitest prueban el motor de reglas y las utilidades, pero nadie comprobaba en CI que la app compilada funcione en un navegador: que se pueda crear un personaje de punta a punta, que una regla de la CSP no bloquee un script en producción, o que "Borrar mis datos" de verdad deje el navegador limpio. SOC 2 CC8.1 e ISO 27001 A.8.29 piden probar los cambios antes de pasarlos a producción (riesgo R8).

## Decisión

1. **`@playwright/test`** (dependencia de desarrollo) con un solo proyecto: Chromium a ancho de celular (Pixel 7), porque la hoja se usa sobre todo en el celular.
2. Se prueba el **build de producción** (`pnpm build && pnpm start`), igual al que sirve Vercel.
3. **Sin Supabase**: `playwright.config.ts` vacía las variables `NEXT_PUBLIC_SUPABASE_*`, así que la app guarda solo en el navegador. Las pruebas nunca crean usuarios ni datos en la base real, aunque exista `.env.local`. La nube y la RLS se prueban aparte (parte B, con un Supabase local).
4. Cada prueba falla también si hay **errores en la consola** o **violaciones de la CSP** (`tests/e2e/fixtures.ts`). Se comprobó a mano que ambas guardas fallan con un script bloqueado y con un `console.error`.
5. Recorridos: crear → subir de nivel → borrar; páginas públicas; atribución del SRD; 404 propia; cabeceras de seguridad; "Borrar mis datos".
6. Job `e2e` en CI, en paralelo con `check`. Si falla, sube las trazas como artefacto por 7 días.

## Consecuencias

- Un cambio en un texto de la interfaz puede romper una prueba: los selectores usan los textos y roles que ve la persona (igual que un lector de pantalla), así que hay que actualizarlos junto con el texto.
- Para que el job sea obligatorio antes de fusionar, hay que sumarlo al ruleset `proteger-main` (lo hace el dueño en GitHub).
- Correrlo en local: `pnpm test:e2e` (la primera vez, `pnpm exec playwright install chromium`).
