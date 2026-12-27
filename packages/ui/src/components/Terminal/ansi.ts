/* oxlint-disable no-control-regex -- the escape character is what this file reads */
/**
 * A run of terminal output drawn one way. Colour in the app means state, so a command's own
 * colours are not shown: bold stays bold, and dim or grey text becomes quiet.
 */
export interface AnsiRun {
  text: string;
  bold?: boolean;
  dim?: boolean;
}

// ESC [ … m sets how text is drawn; every other escape sequence is dropped.
const ESCAPE =
  /\u001B(?:\[([0-9;]*)m|\[[0-9;?]*[A-Za-z]|\][^\u0007\u001B]*(?:\u0007|\u001B\\)|[@-Z\\-_])/g;

/** Reads the escape codes in terminal output into runs of plain, bold and dim text. */
export function parseAnsi(output: string): AnsiRun[] {
  const runs: AnsiRun[] = [];
  let bold = false;
  let dim = false;
  let grey = false;
  let from = 0;

  const push = (text: string) => {
    if (text === "") return;
    const quiet = dim || grey;
    const last = runs.at(-1);
    if (last && (last.bold ?? false) === bold && (last.dim ?? false) === quiet) {
      last.text += text;
      return;
    }
    runs.push({ text, ...(bold ? { bold } : {}), ...(quiet ? { dim: quiet } : {}) });
  };

  for (const match of output.matchAll(ESCAPE)) {
    push(output.slice(from, match.index));
    from = match.index + match[0].length;
    const codes = match[1];
    if (codes === undefined) continue;
    const list = codes === "" ? [0] : codes.split(";").map(Number);
    for (let index = 0; index < list.length; index += 1) {
      const code = list[index];
      if (code === 0) {
        bold = false;
        dim = false;
        grey = false;
      } else if (code === 1) bold = true;
      else if (code === 2) dim = true;
      else if (code === 22) {
        bold = false;
        dim = false;
      } else if (code === 90) grey = true;
      else if (code === 38 || code === 48) {
        // an extended colour takes the next codes as its value: 5;n or 2;r;g;b
        if (code === 38) grey = false;
        index += list[index + 1] === 5 ? 2 : 4;
      } else if (code !== undefined && ((code >= 30 && code <= 39) || (code >= 91 && code <= 97))) {
        grey = false;
      }
    }
  }
  push(output.slice(from));
  return runs;
}

/** Terminal output with every escape code removed, as it is copied. */
export function stripAnsi(output: string): string {
  return output.replace(ESCAPE, "");
}
