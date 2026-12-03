import { defineConfig, devices } from "@playwright/test";

// Pruebas de punta a punta (ADR 0036): abren la app compilada en un navegador
// real y recorren lo que haría una persona. Corren en CI en cada push.
const PORT = 3100;

export default defineConfig({
  testDir: "./tests/e2e",
  // En CI, un test que pasa "a veces" se reintenta una vez; si vuelve a
  // fallar, el job falla. En local, sin reintentos para ver el fallo enseguida.
  retries: process.env.CI ? 1 : 0,
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? [["github"], ["list"]] : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    // Las trazas pesan y usan CPU: solo se guardan si un test falla y se reintenta.
    trace: "on-first-retry",
  },
  projects: [
    {
      // Ancho de celular, que es donde más se usa la hoja (390 px).
      name: "mobile-chromium",
      use: {
        ...devices["Pixel 7"],
        // Solo para correrlo en una máquina que ya trae Chromium instalado
        // en otra ruta. En CI se deja vacío y Playwright usa el suyo.
        launchOptions: process.env.PW_CHROMIUM_PATH
          ? { executablePath: process.env.PW_CHROMIUM_PATH }
          : {},
      },
    },
  ],
  webServer: {
    // Se prueba el build de producción, igual al que sirve Vercel.
    command: `pnpm build && pnpm start --port ${PORT}`,
    url: `http://localhost:${PORT}/characters`,
    reuseExistingServer: !process.env.CI,
    timeout: 240_000,
    // Sin Supabase: la app guarda solo en el navegador. Así las pruebas nunca
    // crean usuarios ni personajes en la base real, aunque exista .env.local.
    // (Vacío cuenta como "definido", así que Next no lo pisa con .env.local.)
    env: {
      NEXT_PUBLIC_SUPABASE_URL: "",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "",
      NEXT_PUBLIC_GOOGLE_LOGIN_ENABLED: "",
    },
  },
});
