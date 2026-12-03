// Utilidades para leer el texto del SRD 5.2.1 en español que sale de
// `pdftotext` (docs/reference/srd-5.2.1-es.txt, fuera de git). Las usan los
// scripts que pasan el contenido al español (ADR 0031 y 0038).

// El pie de cada página del PDF ("119 Documento de referencia...").
const PAGE_FOOTER = /^\d+ Documento de referencia del sistema 5\.2\.1$/;

// Separa el texto en líneas y quita lo que no es contenido: retornos de carro,
// pies de página y \u0002, un guion de corte que el PDF deja dentro de algunas
// palabras ("murcié\u0002lago") y que no se ve.
export function srdLines(text: string): string[] {
  return text
    .replaceAll("\r", "")
    .replaceAll("\u0002", "")
    .split("\n")
    .filter((l) => !PAGE_FOOTER.test(l.trim()));
}

// pdftotext deja un espacio al final de las líneas que siguen en la de abajo
// (el renglón se cortó por el ancho de la columna) y ninguno al final de un
// párrafo. Una palabra partida termina en guion ("mien‑" + "tras").
// `runInHeadings` son subtítulos que el PDF pone en su propia línea pero que
// van pegados al párrafo de abajo.
export function joinLines(
  lines: readonly string[],
  runInHeadings: readonly string[] = [],
): string {
  const paragraphs: string[] = [];
  let current = "";
  for (const raw of lines) {
    const continues = raw.endsWith(" ");
    const line = raw.trim();
    if (line === "") continue;
    if (/[‑-]$/.test(line) && !continues) {
      current += line.slice(0, -1);
      continue;
    }
    current += line;
    if (continues) {
      current += " ";
    } else {
      paragraphs.push(current.trim());
      current = "";
    }
  }
  if (current.trim()) paragraphs.push(current.trim());
  const merged: string[] = [];
  for (const p of paragraphs) {
    const previous = merged.at(-1);
    if (previous !== undefined && runInHeadings.includes(previous)) {
      merged[merged.length - 1] = `${previous} ${p}`;
    } else {
      merged.push(p);
    }
  }
  return merged.join("\n");
}
