#!/usr/bin/env node
/**
 * Prints the release bundle: every service in one JSON file, with the release
 * and commit it is from. Uptimy's sync downloads it from the latest release
 * (.github/workflows/release.yml attaches it).
 *
 *   node scripts/bundle.mjs <tag> <commit> > services.json
 */
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { validateService } from "./validate.mjs";

export function bundle(release, commit) {
  const dir = new URL("../services/", import.meta.url);
  const services = readdirSync(dir).sort().map((file) => {
    const service = JSON.parse(readFileSync(new URL(file, dir), "utf8"));
    const problems = validateService(service, file.replace(/\.json$/, ""));
    if (problems.length) throw new Error(`${file}: ${problems.join("; ")}`);
    return service;
  });
  return { release, commit, services };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [release, commit] = process.argv.slice(2);
  if (!/^v\d+(?:\.\d+)*$/.test(release ?? "") || !/^[0-9a-f]{40}$/.test(commit ?? "")) {
    console.error("usage: node scripts/bundle.mjs <tag, like v3> <full commit>");
    process.exit(1);
  }
  process.stdout.write(`${JSON.stringify(bundle(release, commit))}\n`);
}
