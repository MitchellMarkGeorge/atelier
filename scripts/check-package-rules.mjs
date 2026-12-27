// Checks every workspace package against package-rules.json.
// Fails when a package depends on an Atelier package it may not use,
// or when a package has no entry in the rules.
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";

const root = new URL("..", import.meta.url).pathname;
const SCOPE = "@atelier/";

const { packages: rules } = JSON.parse(readFileSync(join(root, "package-rules.json"), "utf8"));

function workspacePackages() {
  const found = [];
  for (const group of ["apps", "packages"]) {
    const dir = join(root, group);
    if (!existsSync(dir)) continue;
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const manifest = join(dir, entry.name, "package.json");
      if (entry.isDirectory() && existsSync(manifest)) {
        found.push({
          path: `${group}/${entry.name}`,
          ...JSON.parse(readFileSync(manifest, "utf8")),
        });
      }
    }
  }
  return found;
}

function matches(pattern, name) {
  return pattern.endsWith("*") ? name.startsWith(pattern.slice(0, -1)) : pattern === name;
}

const problems = [];

for (const pkg of workspacePackages()) {
  const rule = rules[pkg.name];
  if (!rule) {
    problems.push(
      `${pkg.path}: "${pkg.name}" has no entry in package-rules.json. Add one, even if it allows everything.`,
    );
    continue;
  }

  const used = Object.keys({
    ...pkg.dependencies,
    ...pkg.devDependencies,
    ...pkg.peerDependencies,
  }).filter((name) => name.startsWith(SCOPE));

  for (const dependency of used) {
    const outsideOnly = rule.only && !rule.only.includes(dependency);
    const forbidden = rule.never?.some((pattern) => matches(pattern, dependency));
    if (outsideOnly || forbidden) {
      problems.push(
        `${pkg.path}: "${pkg.name}" may not depend on "${dependency}". ${rule.why ?? ""}`.trim(),
      );
    }
  }
}

if (problems.length > 0) {
  console.error("Package rules broken:\n");
  for (const problem of problems) console.error(`  ${problem}`);
  console.error("\nThe rules are in package-rules.json.");
  process.exit(1);
}

console.log("Package rules: all packages follow package-rules.json.");
