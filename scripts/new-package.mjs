// Creates a package from templates/package.
// Usage: pnpm new:package packages/<name>   or   pnpm new:package apps/<name>
import { cpSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";

const root = new URL("..", import.meta.url).pathname;
const target = process.argv[2];

if (!target || !/^(apps|packages)\/[a-z][a-z0-9-]*$/.test(target)) {
  console.error("Usage: pnpm new:package packages/<name>   (lowercase letters, digits and dashes)");
  process.exit(1);
}

const directory = join(root, target);
if (existsSync(directory)) {
  console.error(`${target} already exists.`);
  process.exit(1);
}

const name = basename(target);
cpSync(join(root, "templates/package"), directory, { recursive: true });

const manifestPath = join(directory, "package.json");
writeFileSync(manifestPath, readFileSync(manifestPath, "utf8").replaceAll("__NAME__", name));

const rulesPath = join(root, "package-rules.json");
const rules = JSON.parse(readFileSync(rulesPath, "utf8"));
const fullName = `@atelier/${name}`;
if (!rules.packages[fullName]) {
  rules.packages[fullName] = {
    why: "TODO: say what this package may depend on, and why.",
    never: [],
  };
  writeFileSync(rulesPath, `${JSON.stringify(rules, null, 2)}\n`);
  console.log(`Added ${fullName} to package-rules.json. Edit its entry before you commit.`);
}

console.log(`Created ${target}. Run pnpm install, then pnpm check.`);
