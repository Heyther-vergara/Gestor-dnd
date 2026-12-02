# Respaldos y restauración

SOC 2 A1.2, A1.3 · ISO 27001 A.8.13.

## Qué se respalda y cómo

| Qué                         | Cómo                                                                                                                        | Quién        | Frecuencia             |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------- | ------------ | ---------------------- |
| Base de Supabase (completa) | Volcado con la CLI de Supabase (`roles.sql`, `schema.sql`, `data.sql`), guardado cifrado fuera de Supabase y fuera del repo | Dueño        | Mensual (primer lunes) |
| Personajes y homebrew       | Copia JSON desde `/characters` (ADR 0026)                                                                                   | Cada persona | Cuando quiera          |
| Código                      | GitHub + copia local del dueño                                                                                              | Automático   | Cada push              |

El plan gratis de Supabase no hace respaldos automáticos (decisión del dueño del 2026-12-02: respaldo manual mensual en lugar de pagar el plan Pro). El paso a paso está en la guía del dueño "Respaldo mensual de la base de Supabase", basada en la [guía oficial de Supabase](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore).

Reglas:

- El volcado tiene datos personales (correo de quien vincula Google): **nunca** va al repositorio ni a un chat.
- Se guardan los últimos **3** respaldos mensuales; los más viejos se borran.
- La cadena de conexión con la contraseña de la base es un secreto: solo vive en la sesión de la terminal.

## Prueba de restauración

Cada **6 meses** (junio y diciembre) se restaura el último volcado en un proyecto de Supabase nuevo y vacío, se comparan los conteos de personajes, marcas de borrado y usuarios con producción, y se borra el proyecto de prueba. Nunca se restaura sobre producción para probar.

## Registro

| Fecha | Respaldo | Restauración probada | Notas |
| ----- | -------- | -------------------- | ----- |
|       |          |                      |       |
