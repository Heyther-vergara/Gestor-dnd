import { describe, expect, it } from "vitest";

import {
  DEFAULT_FEEDBACK_URL,
  opensInNewTab,
  resolveFeedbackUrl,
} from "../feedback";

describe("resolveFeedbackUrl", () => {
  it("usa el formulario de GitHub si la variable está vacía", () => {
    expect(resolveFeedbackUrl(undefined)).toBe(DEFAULT_FEEDBACK_URL);
    expect(resolveFeedbackUrl("")).toBe(DEFAULT_FEEDBACK_URL);
    expect(resolveFeedbackUrl("   ")).toBe(DEFAULT_FEEDBACK_URL);
  });

  it("acepta un formulario https (p. ej. Google Forms)", () => {
    const url = "https://forms.gle/abc123";
    expect(resolveFeedbackUrl(url)).toBe(url);
  });

  it("acepta un mailto", () => {
    expect(resolveFeedbackUrl("mailto:yo@example.com")).toBe(
      "mailto:yo@example.com",
    );
  });

  it("rechaza esquemas peligrosos o sin cifrar", () => {
    expect(resolveFeedbackUrl("javascript:alert(1)")).toBe(
      DEFAULT_FEEDBACK_URL,
    );
    expect(resolveFeedbackUrl("http://example.com")).toBe(DEFAULT_FEEDBACK_URL);
    expect(resolveFeedbackUrl("no es una url")).toBe(DEFAULT_FEEDBACK_URL);
  });
});

describe("opensInNewTab", () => {
  it("abre los formularios en otra pestaña, pero no los mailto", () => {
    expect(opensInNewTab(DEFAULT_FEEDBACK_URL)).toBe(true);
    expect(opensInNewTab("mailto:yo@example.com")).toBe(false);
  });
});
