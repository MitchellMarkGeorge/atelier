import type { PlopTypes } from "@turbo/gen";

const NAME = /^[a-z][a-z0-9-]*$/;
const FILES = ["package.json", "tsconfig.json", "src/index.ts"];

/**
 * `pnpm new:package` creates a package or an app from templates/package.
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
      () =>
        "Next: run pnpm install and pnpm check. If the package has rules about what it may import, add them to .oxlintrc.json.",
    ],
  });
}
