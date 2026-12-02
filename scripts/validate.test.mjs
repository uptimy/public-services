import assert from "node:assert/strict";
import { test } from "node:test";
import { validateService } from "./validate.mjs";

const service = (check = {}, over = {}) => ({
  slug: "acme",
  name: "Acme",
  websiteUrl: "https://www.acme.com",
  probes: [{ key: "api", label: "API", meaning: "The API is not answering.", check: { kind: "http", target: "https://api.acme.com/", expectedStatusCode: 200, ...check } }],
  ...over,
});
const problems = (check, over) => validateService(service(check, over), "acme");
const refuses = (check, pattern, over) => assert.match(problems(check, over).join("\n"), pattern);

test("accepts a plain service", () => assert.deepEqual(problems(), []));

test("the slug matches the file", () => assert.match(validateService(service(), "other").join(), /must match the file name/));

test("targets belong to the service", () => {
  refuses({ target: "https://api.victim.com/" }, /not under/);
  refuses({ target: "https://notacme.com/" }, /not under/);
  assert.deepEqual(problems({ target: "https://eu.acme-cdn.net/" }, { domains: ["acme-cdn.net"] }), []);
});

test("a website's suffix or shared domain does not open it to everyone", () => {
  refuses({ target: "https://victim.co.uk/" }, /not under/, { websiteUrl: "https://www.acme.co.uk" });
  refuses({ target: "https://victim.github.io/" }, /not under/, { websiteUrl: "https://acme.github.io" });
  refuses({}, /shared by many owners/, { domains: ["workers.dev"] });
  assert.deepEqual(problems({ target: "https://api.acme.co.uk/" }, { websiteUrl: "https://www.acme.co.uk" }), []);
});

test("only public https targets on default ports", () => {
  for (const [target, pattern] of [
    ["http://api.acme.com/", /https/],
    ["https://api.acme.com:8443/", /default port/],
    ["https://user:pass@api.acme.com/", /credentials/],
    ["https://127.0.0.1/", /not an IP/],
    ["https://2130706433/", /not an IP/],
    ["https://[::1]/", /not an IP/],
    ["https://169.254.169.254/latest/", /not an IP/],
    ["https://localhost/", /public hostname/],
    ["https://db.acme.internal/", /public hostname/],
    ["ftp://api.acme.com/", /https/],
    ["nonsense", /must be a URL/],
  ]) refuses({ target }, pattern);
});

test("plain http only for hosts that need it", () => {
  const check = { target: "http://de-fra-as1.anchors.atlas.ripe.net/" };
  assert.deepEqual(problems(check, { domains: ["anchors.atlas.ripe.net"] }), []);
  refuses({ target: "http://api.acme.com/anchors.atlas.ripe.net" }, /https/);
});

test("headers, methods and limits", () => {
  refuses({ headers: { Authorization: "Bearer x" } }, /not allowed/);
  refuses({ headers: { Accept: "a\r\nX: b" } }, /one line/);
  refuses({ method: "POST" }, /unknown check field/);
  refuses({ intervalSeconds: 10 }, /intervalSeconds/);
  refuses({ timeoutSeconds: 120 }, /timeoutSeconds/);
  refuses({ expectedStatusCode: 503 }, /expectedStatusCode/);
  assert.deepEqual(problems({ headers: { Accept: "application/json" }, intervalSeconds: 60 }), []);
});

test("tcp ports", () => {
  const tcp = (port) => ({ probes: [{ ...service().probes[0], check: { kind: "tcp", target: "db.acme.com", port } }] });
  assert.deepEqual(problems({}, tcp(5432)), []);
  refuses({}, /tcp port/, tcp(25));
  refuses({}, /tcp port/, tcp(undefined));
});

test("text, keys and counts", () => {
  const probe = service().probes[0];
  refuses({}, /plain text/, { probes: [{ ...probe, meaning: "See https://evil.example" }] });
  refuses({}, /duplicate key/, { probes: [probe, probe] });
  refuses({}, /at most/, { probes: Array.from({ length: 51 }, (_, i) => ({ ...probe, key: `p${i}` })) });
  refuses({}, /unknown field "extra"/, { extra: 1 });
  refuses({}, /at least one probe/, { probes: [] });
});
