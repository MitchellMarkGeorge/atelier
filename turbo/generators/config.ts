import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import type { PlopTypes } from "@turbo/gen";

interface PackageRules {
  packages: Record<string, { why: string; only?: string[]; never?: string[] }>;
}

const NAME = /^[a-z][a-z0-9-]*$/;
const FILES = ["package.json", "tsconfig.json", "src/index.ts"];

/**
 * `pnpm new:package` creates a package or an app from templates/package and
 * gives it an entry in package-rules.json, which CI requires.
 */
export default function generator(plop: PlopTypes.NodePlopAPI): void {
  plop.setGenerator("package", {
    description: "Create an Atelier package or app",
    prompts: [
      {
        type: "list",
        name: "group",
        message: "Where does it go?",
        choices: ["packages", "apps"],
      },
      {
        type: "input",
        name: "name",
        message: "Its name, without @atelier/ (lowercase letters, digits and dashes):",
        validate: (value: string) =>
          NAME.test(value) || "Use lowercase letters, digits and dashes.",
      },
    ],
    actions: [
      ...FILES.map((file): PlopTypes.ActionType => ({
        type: "add",
        path: `{{ turbo.paths.root }}/{{ group }}/{{ name }}/${file}`,
        templateFile: `templates/package/${file}.hbs`,
      })),
      addToPackageRules,
      () => "Next: edit the new entry in package-rules.json, then run pnpm install and pnpm check.",
    ],
  });
}

/** Adds the package to package-rules.json with a placeholder for its rule. */
const addToPackageRules: PlopTypes.CustomActionFunction = (answers) => {
  const root = String(answers.turbo.paths.root);
  const name = `@atelier/${String(answers.name)}`;
  const path = join(root, "package-rules.json");

  const rules: PackageRules = JSON.parse(readFileSync(path, "utf8"));
  if (rules.packages[name]) return `${name} is already in package-rules.json`;

  rules.packages[name] = {
    why: "TODO: say what this package may depend on, and why.",
    never: [],
  };
  writeFileSync(path, `${JSON.stringify(rules, null, 2)}\n`);
  // Writing the file loses its formatting, so the format check would fail.
  execFileSync(join(root, "node_modules/.bin/oxfmt"), [path]);
  return `added ${name} to package-rules.json`;
};
