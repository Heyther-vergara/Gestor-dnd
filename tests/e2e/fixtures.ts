import { expect, test as base } from "@playwright/test";

// Cada prueba vigila dos cosas además de lo que revisa a propósito:
// - errores en la consola del navegador (un fallo de JavaScript que nadie ve);
// - violaciones de la Content-Security-Policy (ADR 0024). Si un cambio carga un
//   script o una conexión que la CSP bloquea, la app se rompería en producción
//   en silencio; así falla en CI antes de llegar.
type Guards = {
  /** Errores de consola esperados en esta prueba (por ejemplo, un 404 a propósito). */
  allowedConsoleErrors: RegExp[];
  pageGuards: void;
};

export const test = base.extend<Guards>({
  allowedConsoleErrors: [[], { option: true }],
  pageGuards: [
    async ({ page, allowedConsoleErrors }, use) => {
      const consoleErrors: string[] = [];
      page.on("console", (message) => {
        if (message.type() !== "error") return;
        const text = message.text();
        if (allowedConsoleErrors.some((pattern) => pattern.test(text))) return;
        consoleErrors.push(text);
      });
      page.on("pageerror", (error) => consoleErrors.push(error.message));

      // El navegador avisa cada bloqueo de la CSP con este evento. Se
      // registra antes de que cargue cualquier script de la página.
      await page.addInitScript(() => {
        const store: string[] = [];
        Object.defineProperty(window, "__cspViolations", { value: store });
        document.addEventListener("securitypolicyviolation", (event) => {
          store.push(`${event.violatedDirective} → ${event.blockedURI}`);
        });
      });

      await use();

      const cspViolations = page.isClosed()
        ? []
        : await page.evaluate(
            () =>
              (window as unknown as { __cspViolations?: string[] })
                .__cspViolations ?? [],
          );
      expect(cspViolations, "violaciones de la CSP").toEqual([]);
      expect(consoleErrors, "errores en la consola").toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
