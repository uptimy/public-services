#!/usr/bin/env node
/**
 * Hits every HTTP and TCP target in services/*.json once from
 * this machine and compares with the expected answer, following redirects
 * like the healthchecker does. Run after editing a file:
 *   node scripts/probe.mjs [slug ...]
 * Exit code 1 when anything answers unexpectedly.
 */
import { readdirSync, readFileSync } from "node:fs";
import { connect } from "node:net";
import { connect as tlsConnect } from "node:tls";

const DIR = new URL("../services/", import.meta.url);
const UA = "upti.my-healthchecker (+https://www.upti.my/status)";
const only = new Set(process.argv.slice(2));

const tcpProbe = (host, port) =>
  new Promise((resolve) => {
    const useTls = port === 465 || port === 443 || port === 993 || port === 995;
    const started = Date.now();
    const sock = useTls ? tlsConnect({ host, port, servername: host, timeout: 10_000 }) : connect({ host, port, timeout: 10_000 });
    const done = (ok, detail) => { sock.destroy(); resolve({ ok, detail: `${detail} ${Date.now() - started}ms` }); };
    sock.once(useTls ? "secureConnect" : "connect", () => done(true, "connected"));
    sock.once("timeout", () => done(false, "timeout"));
    sock.once("error", (e) => done(false, e.code ?? e.message));
  });

let failures = 0;
for (const file of readdirSync(DIR).filter((f) => f.endsWith(".json")).sort()) {
  const seed = JSON.parse(readFileSync(new URL(file, DIR), "utf8"));
  if (only.size && !only.has(seed.slug)) continue;
  for (const probe of seed.probes) {
    const c = probe.check;
    let line;
    if (c.kind === "http") {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 10_000);
      try {
        const res = await fetch(c.target, { redirect: "follow", headers: { "User-Agent": UA, ...(c.headers ?? {}) }, signal: controller.signal });
        await res.arrayBuffer().catch(() => undefined);
        const ok = c.expectedStatusCode ? res.status === c.expectedStatusCode : res.status >= 100 && res.status <= 599;
        if (!ok) failures++;
        line = `${ok ? "ok  " : "FAIL"} ${String(res.status).padEnd(4)} expected ${String(c.expectedStatusCode ?? "any").padEnd(4)}`;
      } catch (e) {
        failures++;
        line = `FAIL ERR  ${e.name.padEnd(14)}`;
      } finally {
        clearTimeout(timer);
      }
    } else if (c.kind === "tcp") {
      const r = await tcpProbe(c.target, c.port);
      if (!r.ok) failures++;
      line = `${r.ok ? "ok  " : "FAIL"} ${r.detail.padEnd(22)}`;
    } else {
      continue; // dns/ssl need the probe network; nothing useful to assert from here
    }
    console.log(`${line} ${seed.slug.padEnd(13)} ${probe.label.padEnd(30)} ${c.target}${c.port ? ":" + c.port : ""}`);
  }
}
console.log(failures === 0 ? "\nAll probes answered as expected." : `\n${failures} probe(s) did not answer as expected.`);
process.exitCode = failures ? 1 : 0;
