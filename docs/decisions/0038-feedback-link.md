# 0038 — Enlace "Enviar comentarios"

- Fecha: 2026-12-03
- Estado: aceptada

## Contexto

El dueño quiere compartir la app con amigos y recibir sus comentarios. Guardar comentarios dentro de la app pediría una tabla nueva, RLS, límites contra spam y decidir qué datos personales guardamos, todo para pocos mensajes.

## Decisión

1. Un enlace **"Enviar comentarios"** en el pie de todas las páginas, junto a "Créditos y licencias".
2. El destino sale de `NEXT_PUBLIC_FEEDBACK_URL`. Solo acepta `https://` o `mailto:`; si está vacía o es otra cosa, usa el **formulario de issues del repo** (`.github/ISSUE_TEMPLATE/comentarios.yml`). Así se puede pasar a un formulario de Google o a correo sin tocar código.
3. Los formularios se abren en otra pestaña con `rel="noopener noreferrer"`: la página externa no puede tocar la app ni sabe de qué página (o personaje) viene la persona.
4. La app no envía nada por su cuenta: la persona escribe lo que quiere en el formulario. No cambia la CSP (un enlace no es una petición de JavaScript) ni se agregan dependencias.

## Consecuencias

- Con el valor por defecto, quien comenta necesita una cuenta de GitHub y su comentario es **público**; el formulario lo avisa.
- Un formulario de Google no pide cuenta si se desactiva "Recopilar correos" y "Limitar a 1 respuesta". Las respuestas quedan en Google (otro proveedor), no en nuestra base.
- Cambiar la variable en Vercel requiere volver a desplegar, porque `NEXT_PUBLIC_*` se fija al compilar.
