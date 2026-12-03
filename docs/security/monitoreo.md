# Registros y monitoreo

SOC 2 CC7.2 · ISO 27001 A.8.15, A.8.16.

## Qué se registra y dónde

| Dónde                         | Qué se ve                                                                                                                 | Límite                                                                     |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| Vercel → **Logs**             | Errores del servidor (las páginas que se arman en el servidor), con el código (`digest`) que muestra la pantalla de error | El plan gratis los guarda poco tiempo: hay que mirarlos cerca del problema |
| Vercel → **Deployments**      | Cada despliegue, quién lo hizo y si falló el build                                                                        | —                                                                          |
| Supabase → **Logs**           | Peticiones a la base y a Auth (logins, errores de RLS, límites de peticiones)                                             | Retención corta en el plan gratis                                          |
| Supabase → **Authentication** | Usuarios creados (anónimos y con Google)                                                                                  | —                                                                          |
| GitHub → **Security**         | Alertas de Dependabot, secret scanning y reportes privados de vulnerabilidades                                            | —                                                                          |

**Lo que no se ve:** los errores que pasan dentro del navegador (casi toda la app corre ahí). La persona ve la pantalla "Algo salió mal" (ADR 0035), pero no queda registro para el dueño. Es un riesgo aceptado mientras haya pocos usuarios (R13 en [`riesgos.md`](riesgos.md)); la opción para cubrirlo es una herramienta como Sentry.

## Revisión mensual (10 minutos)

El **primer lunes de cada mes**, junto con el respaldo ([`respaldos.md`](respaldos.md)):

1. **Vercel → Deployments:** ¿todos los despliegues de producción vienen de un merge a `main`? Uno que no, es un incidente ([`incidentes.md`](incidentes.md)).
2. **Vercel → Logs**, filtrando por errores: ¿hay errores repetidos? Si se repite uno, abrir un issue con el `digest`.
3. **Supabase → Authentication → Users:** ¿la cantidad de usuarios nuevos es razonable? Un salto de cientos en un día es abuso del login anónimo (ver "Abuso de la base" en el runbook).
4. **Supabase → Reports / Database:** tamaño de la base. El plan gratis tiene un tope; si pasa la mitad, revisar.
5. **GitHub → Security:** ¿alertas abiertas de Dependabot o de secret scanning?
6. **GitHub → Pull requests:** ¿PR de Dependabot de hace más de 2 semanas? Revisarlos.
7. Anotar la revisión en la tabla de abajo, aunque no haya pasado nada: el registro de que se miró también es evidencia.

## Registro de revisiones

| Fecha | Quién | Hallazgos | Acciones |
| ----- | ----- | --------- | -------- |
|       |       |           |          |
