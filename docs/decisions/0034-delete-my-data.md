# 0034 — Borrar mis datos

- Fecha: 2026-12-03
- Estado: aceptada

## Contexto

Paso 6 del hardening (ADR 0022). Ya se podía descargar una copia (ADR 0026) y borrar un personaje (ADR 0018, con marcas de borrado desde la migración `20261201000000`). Pero no había forma de borrar **todo**: el usuario de Supabase seguía existiendo, con sus marcas de borrado y, si vinculó Google, su correo. Quien quiere irse debería poder llevarse sus datos (exportar) y borrarlos, sin pedírselo al dueño.

Controles: SOC 2 P4.3 (borrado de datos personales) · ISO 27001 A.5.34 (privacidad y datos personales), A.8.10 (borrado de información).

## Decisión

1. **Función `public.delete_my_account()`** (migración `20261203000000_delete_my_account.sql`): borra la fila de `auth.users` del usuario que la llama. La cascada de la clave foránea borra sus personajes y marcas, y Supabase sus identidades y sesiones.
   - Es `security definer` porque un usuario normal no puede tocar `auth.users`. Para que eso no sea un agujero, **no recibe parámetros**: solo borra `auth.uid()`.
   - Solo el rol `authenticated` puede ejecutarla (anónimos de Supabase incluidos); se le quita el permiso a `public` y `anon`.
2. **Panel "Borrar mis datos"** en `/characters`, debajo de la copia de seguridad. Pide confirmación en la página (como el borrado de un personaje) y sugiere descargar la copia antes.
3. **Orden: primero la nube, después el navegador** (`src/lib/delete-my-data.ts`). Si la nube falla, no se borra nada local, para que la persona pueda reintentar sin haber perdido sus copias. Si sale bien, se borran todas las claves de personajes y el homebrew del navegador; el tema elegido se queda (no es un dato personal).
4. La lógica no importa Supabase: recibe la nube como interfaz y tiene tests con una nube falsa.

## Consecuencias

- **Antes de desplegar** hay que correr la migración en Supabase. Si no está, el botón falla de forma segura ("no se borró nada").
- La función no deja rastro de quién se borró. Si algún día hace falta, se agrega una tabla de auditoría.
- Borrar la cuenta en un dispositivo no borra las copias locales de **otros** dispositivos. Si en ellos se vuelve a guardar, se crea un usuario anónimo nuevo. Se explica en el texto del panel con "de este navegador".
