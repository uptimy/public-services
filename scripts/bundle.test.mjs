import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { test } from "node:test";
import { bundle } from "./bundle.mjs";

test("the bundle has every service and says where it is from", () => {
  const commit = "a".repeat(40);
  const out = bundle("v3", commit);
  assert.equal(out.release, "v3");
  assert.equal(out.commit, commit);
  const files = readdirSync(new URL("../services/", import.meta.url)).map((f) => f.slice(0, -5));
  assert.deepEqual(out.services.map((s) => s.slug).sort(), files.sort());
});
