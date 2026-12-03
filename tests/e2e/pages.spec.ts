import { expect, test } from "./fixtures";

// Las páginas públicas cargan, con su título, sin errores ni bloqueos de la CSP.
const pages = [
  { path: "/", heading: "Gestor de personajes" },
  { path: "/characters", heading: "Mis personajes" },
  { path: "/sheet/example", heading: "Brunhilda Yunquerroca" },
  { path: "/homebrew", heading: "Homebrew" },
  { path: "/credits", heading: "Créditos" },
];

for (const { path, heading } of pages) {
  test(`${path} carga`, async ({ page }) => {
    await page.goto(path);
    await expect(
      page.getByRole("heading", { level: 1, name: heading }),
    ).toBeVisible();
  });
}

test("la atribución del SRD está en Créditos", async ({ page }) => {
  // La licencia CC-BY-4.0 exige que la atribución se pueda encontrar (ADR 0018).
  await page.goto("/");
  await page.getByRole("link", { name: "Créditos y licencias" }).click();
  await expect(page.getByText("SRD 5.2.1").first()).toBeVisible();
});

test.describe("página que no existe", () => {
  // El navegador anota el 404 de la página en la consola: es lo esperado.
  test.use({ allowedConsoleErrors: [/404/] });

  test("muestra la página 404 propia", async ({ page }) => {
    const response = await page.goto("/esta-pagina-no-existe");
    expect(response?.status()).toBe(404);
    await expect(
      page.getByRole("heading", { name: "No encontramos esta página" }),
    ).toBeVisible();
  });
});

test("envía las cabeceras de seguridad", async ({ request }) => {
  // Si alguien borra la configuración de next.config.ts, esto lo detecta.
  const response = await request.get("/characters");
  const headers = response.headers();
  expect(headers["content-security-policy"]).toContain("default-src 'self'");
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["x-powered-by"]).toBeUndefined();
});

test("el pie tiene el enlace para enviar comentarios", async ({ page }) => {
  // Abre un formulario externo en otra pestaña, sin mandar de qué página
  // viene la persona (ADR 0038).
  await page.goto("/characters");
  const link = page.getByRole("link", { name: /Enviar comentarios/ });
  await expect(link).toHaveAttribute("href", /^https:\/\//);
  await expect(link).toHaveAttribute("target", "_blank");
  await expect(link).toHaveAttribute("rel", "noopener noreferrer");
});
