import { describe, expect, it } from "vitest";

import { errorCode } from "@/lib/error-code";

describe("errorCode", () => {
  it("devuelve el digest de un error del servidor", () => {
    const error = Object.assign(new Error("oculto"), { digest: "1234567890" });
    expect(errorCode(error)).toBe("1234567890");
  });

  it("no inventa código para errores del navegador", () => {
    expect(errorCode(new Error("falló"))).toBeNull();
  });

  it("tolera valores que no son errores", () => {
    expect(errorCode("texto")).toBeNull();
    expect(errorCode(null)).toBeNull();
    expect(errorCode(undefined)).toBeNull();
    expect(errorCode({ digest: 42 })).toBeNull();
    expect(errorCode({ digest: "" })).toBeNull();
  });
});
