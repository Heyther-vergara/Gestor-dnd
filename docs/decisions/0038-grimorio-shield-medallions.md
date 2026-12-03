# 0038 — Grimorio: escudo para la CA y medallones para las características

- Fecha: 2026-12-03
- Estado: aceptada

## Contexto

El rediseño (ADR 0025, 0032) dejó pendientes las piezas del estilo "Grimorio iluminado": dibujar la Clase de Armadura como un escudo y las características como medallones. Se mostraron tres variantes en maquetas (A sobrio, B iluminado con marcas de reloj, C sello de cera carmesí) y se eligió la **A · Sobrio**.

## Decisión

- `AcShield` (`src/components/sheet/ac-shield.tsx`): escudo heráldico con borde del token `border` y un filete interior `gold`. Tamaño `md` en la fila de combate (`VitalsRow`) y `sm` en la cabecera fija (`SheetHeader`).
- `AbilityGrid`: cada característica es una moneda con canto y anillo dorado; el modificador va dentro, la puntuación en una pastilla sobre el borde inferior y la salvación debajo, igual que antes. 3×2 en celular, 6 en fila desde 640 px.
- El dibujo es un SVG `aria-hidden`; "CA", los números y las etiquetas son texto HTML. Así usan la fuente de la hoja (números sans con `tabular-nums`, ADR 0008) y los lectores de pantalla leen lo mismo que antes.
- Solo tokens (`fill-card`, `stroke-border`, `stroke-gold`): funciona en claro y oscuro sin código extra. `vector-effect: non-scaling-stroke` mantiene las líneas finas a cualquier tamaño.
- Sin dependencias nuevas ni JavaScript extra: son Server Components.

## Consecuencias

- El creador de personajes también usa `VitalsRow` y `AbilityGrid`, así que su resumen ya muestra el escudo y los medallones.
- `StatBox` sigue para Iniciativa, Velocidad y Competencia.
- Capturas en `docs/screenshots/grimorio/`.
