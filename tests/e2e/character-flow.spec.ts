import type { Page } from "@playwright/test";

import { expect, test } from "./fixtures";

// El recorrido principal de la app, como lo haría una persona: crear un
// personaje, verlo en la lista, subirlo de nivel y borrarlo. Sin Supabase,
// todo queda en el navegador de la prueba (ver playwright.config.ts).

async function createFighter(page: Page, name: string) {
  await page.goto("/characters/new");
  const next = page.getByRole("button", { name: "Siguiente" });

  await page.getByLabel("¿Cómo se llama tu personaje?").fill(name);
  await next.click();

  await page.getByRole("radio", { name: /^Enano/ }).check();
  await next.click();

  await page.getByRole("radio", { name: /^Guerrero/ }).check();
  const skills = page.getByRole("group", { name: "Habilidades (elige 2)" });
  await skills.getByRole("checkbox", { name: "Acrobacias" }).check();
  await skills.getByRole("checkbox", { name: "Percepción" }).check();
  await next.click();

  await page.getByRole("radio", { name: /^Soldado/ }).check();
  await page.getByLabel("+2 a", { exact: true }).selectOption("Fuerza");
  await page.getByLabel("+1 a", { exact: true }).selectOption("Constitución");
  await next.click();

  await page
    .getByRole("button", { name: "Usar el reparto sugerido para la clase" })
    .click();
  await next.click();

  await page
    .getByRole("group", { name: "Equipo de Guerrero" })
    .getByRole("radio", { name: /^Opción A/ })
    .check();
  await page
    .getByRole("group", { name: "Equipo de Soldado" })
    .getByRole("radio", { name: /^Opción B/ })
    .check();
  await next.click();

  const summary = page.getByRole("region", { name: "Resumen del personaje" });
  await expect(summary.getByRole("heading", { name })).toBeVisible();
  await page.getByRole("button", { name: "Crear personaje" }).click();
  await page.waitForURL(/\/characters\/[0-9a-f-]{36}$/);
}

test("crear, subir de nivel y borrar un personaje", async ({ page }) => {
  const name = "Thorga Prueba";
  await createFighter(page, name);

  // La hoja muestra lo elegido.
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  await expect(page.getByText("Enano · Guerrero 1 · Soldado")).toBeVisible();

  // Subir de nivel 1 → 2.
  await page.getByRole("link", { name: "Subir a nivel 2" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Subir de nivel" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Subir a nivel 2" }).click();
  await expect(page.getByText("Enano · Guerrero 2 · Soldado")).toBeVisible();

  // Aparece en la lista y se puede borrar (con confirmación).
  await page.getByRole("link", { name: "← Mis personajes" }).click();
  await expect(page.getByText(name)).toBeVisible();
  await page.getByRole("button", { name: `Borrar a ${name}` }).click();
  await page.getByRole("button", { name: "Sí, borrar" }).click();
  await expect(page.getByText(name)).toHaveCount(0);

  // Recargar no lo revive.
  await page.reload();
  await expect(
    page.getByRole("heading", { level: 1, name: "Mis personajes" }),
  ).toBeVisible();
  await expect(page.getByText(name)).toHaveCount(0);
});

test("Borrar mis datos deja el navegador limpio", async ({ page }) => {
  const name = "Borrable Prueba";
  await createFighter(page, name);
  await page.goto("/characters");
  await expect(page.getByText(name)).toBeVisible();

  // Primero pide confirmar; "Cancelar" o no confirmar no borra nada.
  await page.getByRole("button", { name: "Borrar mis datos" }).click();
  await page.getByRole("button", { name: "Sí, borrar todo" }).click();
  await expect(page.getByText("Listo: se borraron tus datos.")).toBeVisible();

  // No queda ningún personaje guardado en el navegador.
  const leftovers = await page.evaluate(() =>
    Object.keys(localStorage).filter((key) =>
      key.startsWith("gestor-dnd:character:"),
    ),
  );
  expect(leftovers).toEqual([]);
  await page.reload();
  await expect(page.getByText(name)).toHaveCount(0);
});
