# 0037 — Prueba automática de RLS con un Supabase local

- Fecha: 2026-12-03
- Estado: aceptada

## Contexto

Paso 8 del hardening (ADR 0022), parte B. La Row Level Security es lo único que impide que una persona lea o borre los personajes de otra: la clave publicable es pública a propósito (riesgo R6). Hasta ahora las políticas se revisaban a mano al aplicar cada migración en el SQL Editor. Si una migración futura las rompe, nada lo detectaba. SOC 2 CC6.1/CC8.1 e ISO 27001 A.8.3/A.8.29 piden probar los controles de acceso, no solo describirlos.

## Decisión

1. **Supabase local en CI** con la CLI oficial (acción `supabase/setup-cli`, versión fija). `supabase start` crea la base en Docker y aplica las mismas migraciones de `supabase/migrations/` que se corren en producción. No hay dependencia npm nueva.
2. **`supabase/config.jsonc`** (generado con `supabase init`): login anónimo activado como en producción; Studio, Storage, Realtime, Edge Functions, Analytics y el correo local apagados para que arranque rápido. Solo sirve para el entorno local; no cambia el proyecto real.
3. **Prueba en SQL con pgTAP** (`supabase/tests/characters_rls.test.sql`, `supabase test db`). Simula a cada persona igual que PostgREST: cambia al rol `authenticated` o `anon` y pone el `sub` del token en `request.jwt.claims`. Comprueba con dos usuarias anónimas (Ana y Bruno):
   - nadie ve, edita, borra ni se apropia de personajes ajenos, ni guarda a nombre de otra persona;
   - sin sesión no se puede leer, escribir ni llamar a `delete_my_account()`;
   - los topes de tamaño (ADR 0023);
   - un personaje borrado no revive y su marca no se puede quitar;
   - `delete_my_account()` borra solo a quien la llama, con sus personajes en cascada.
4. Todo corre dentro de una transacción que se deshace al final.
5. Se comprobó que la prueba sirve: con la RLS apagada fallan 9 de las 22 comprobaciones.

## Consecuencias

- Cada migración nueva que toque `characters` se prueba en CI antes de aplicarla a mano en producción. Si cambia una regla de acceso, hay que actualizar esta prueba.
- El job tarda unos minutos porque descarga las imágenes de Docker de Supabase.
- Para que el job sea obligatorio antes de fusionar, hay que sumar `rls` al ruleset `proteger-main`.
- Correrlo en local: Docker abierto, `npx supabase start` y `npx supabase test db`.
