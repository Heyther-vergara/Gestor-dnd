# 0035 — Pantallas de error y revisión de registros

- Fecha: 2026-12-03
- Estado: aceptada

## Contexto

Paso 7 del hardening (ADR 0022). Si algo fallaba, la persona veía la pantalla de error genérica de Next.js en inglés, sin salida, y el dueño no tenía una rutina para mirar los registros. SOC 2 CC7.2 e ISO 27001 A.8.15/A.8.16 piden detectar fallos y anomalías y que alguien los revise.

## Decisión

1. **`src/app/error.tsx`**, **`src/app/global-error.tsx`** y **`src/app/not-found.tsx`** en español, con el estilo de la app. La pantalla de error ofrece "Reintentar" (`retry()` de Next 16) e "Ir a Mis personajes", y aclara que los personajes siguen guardados.
2. **Código buscable:** si el error vino del servidor, se muestra su `digest` (`src/lib/error-code.ts`). Next.js no manda el mensaje real al navegador en producción, para no filtrar datos; el `digest` es el mismo que aparece en los registros de Vercel. Verificado: con una ruta de prueba que lanza un error, el código de la pantalla coincide con el del registro del servidor.
3. `global-error.tsx` reemplaza todo el documento: importa `globals.css` y aplica el tema guardado con el mismo script del diseño raíz (ADR 0030).
4. **Revisión mensual de registros** documentada en `docs/security/monitoreo.md`, el mismo día que el respaldo, con una tabla para anotar cada revisión.
5. **Sin herramienta de errores del navegador por ahora** (riesgo R13 aceptado). Sumar Sentry u otra significa una dependencia nueva, mandar datos de errores a un tercero y abrir la CSP; se reevalúa si la app gana usuarios.

## Consecuencias

- Los errores del navegador solo se conocen si alguien los reporta.
- Si se agrega una herramienta de errores, el lugar para reportar es el `useEffect` de `ErrorMessage` y hay que sumar su dominio a `connect-src` (ADR 0024).
