#!/usr/bin/env node
/**
 * Validates services/*.json. A merged file makes Uptimy's servers call its
 * targets from every region and can say publicly that a service is down, so
 * the rules are about safety as much as shape. No network, no dependencies.
 *
 *   node scripts/validate.mjs
 */
import { readdirSync, readFileSync } from "node:fs";
import { isIP } from "node:net";
import { fileURLToPath } from "node:url";

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const HOST = /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{0,61}[a-z0-9]$/;
const INTERNAL = /\.(?:local|localhost|internal|intranet|lan|home|corp|private|test|example|invalid|arpa|onion)$/;

const SERVICE_FIELDS = ["slug", "name", "order", "websiteUrl", "officialStatusUrl", "officialStatusLabel", "domains", "probes"];
const PROBE_FIELDS = ["key", "label", "meaning", "check"];
const CHECK_FIELDS = ["kind", "target", "port", "expectedStatusCode", "headers", "intervalSeconds", "timeoutSeconds", "excludeRegions"];

const MAX_PROBES = 50;
const INTERVAL = [60, 3600];
const TIMEOUT = [1, 30];
const TCP_PORTS = [22, 443, 465, 587, 993, 995, 5432, 6543, 3306, 6379, 27017];
const HEADERS = ["accept"];
/** Targets that only speak http. */
const PLAIN_HTTP_HOSTS = [".anchors.atlas.ripe.net"];
/** Anyone can have a name under these, so `domains` must list the full host. */
const SHARED_DOMAINS = [
  "workers.dev", "pages.dev", "fly.dev", "vercel.app", "netlify.app", "onrender.com", "github.io", "herokuapp.com",
  "ondigitalocean.app", "web.app", "cloudfront.net", "amazonaws.com", "googleapis.com", "ripe.net", "r2.dev", "supabase.co",
];
/** Services whose own product is one of the shared domains. */
const OWNS_SHARED = { aws: ["amazonaws.com"] };

const under = (host, domain) => host === domain || host.endsWith(`.${domain}`);
/**
 * The domain a website's owner controls: its last two labels, three under
 * suffixes like co.uk, and the full host under a shared domain. Anything else
 * the service owns is listed in `domains`.
 */
function site(host) {
  if (SHARED_DOMAINS.some((shared) => under(host, shared))) return host;
  const labels = host.split(".");
  const [second, top] = labels.slice(-2);
  const secondLevelSuffix = top.length === 2 && ["co", "com", "net", "org", "gov", "edu", "ac", "ne", "or"].includes(second);
  return labels.slice(secondLevelSuffix ? -3 : -2).join(".");
}

function parseUrl(value) {
  try {
    return new URL(value);
  } catch {
    return null;
  }
}

/** Problems with a public URL a person follows. */
function urlProblems(value) {
  const url = parseUrl(value);
  if (!url || url.protocol !== "https:") return ["must be an https URL"];
  return hostProblems(url.hostname);
}

function hostProblems(host) {
  if (isIP(host.replace(/^\[|\]$/g, ""))) return ["must be a hostname, not an IP address"];
  if (!HOST.test(host) || INTERNAL.test(host)) return [`"${host}" is not a public hostname`];
  return [];
}

/** Every problem with one service, as sentences; empty when it is valid. */
export function validateService(service, fileSlug) {
  const problems = [];
  const say = (message) => problems.push(message);
  if (service === null || typeof service !== "object" || Array.isArray(service)) return ["must be a JSON object"];

  for (const field of Object.keys(service)) if (!SERVICE_FIELDS.includes(field)) say(`unknown field "${field}"`);
  if (!SLUG.test(service.slug ?? "")) say("slug must be lowercase words joined by dashes");
  if (service.slug !== fileSlug) say(`slug "${service.slug}" must match the file name "${fileSlug}"`);
  if (typeof service.name !== "string" || !service.name.trim()) say("name is required");
  if (service.order !== undefined && !Number.isFinite(service.order)) say("order must be a number");
  for (const problem of urlProblems(service.websiteUrl)) say(`websiteUrl ${problem}`);
  if (service.officialStatusUrl != null) for (const problem of urlProblems(service.officialStatusUrl)) say(`officialStatusUrl ${problem}`);

  const domains = service.domains ?? [];
  if (!Array.isArray(domains) || domains.some((d) => typeof d !== "string")) {
    say("domains must be a list of hostnames");
    return problems;
  }
  const owned = OWNS_SHARED[service.slug] ?? [];
  for (const domain of domains) {
    for (const problem of hostProblems(domain)) say(`domains: ${problem}`);
    if (SHARED_DOMAINS.includes(domain) && !owned.includes(domain)) say(`domains: "${domain}" is shared by many owners; list the full hostname`);
  }
  const website = parseUrl(service.websiteUrl)?.hostname;
  const allowed = [...(website ? [site(website)] : []), ...domains];

  if (!Array.isArray(service.probes) || service.probes.length === 0) {
    say("at least one probe is required");
    return problems;
  }
  if (service.probes.length > MAX_PROBES) say(`at most ${MAX_PROBES} probes`);
  const keys = new Set();
  for (const probe of service.probes) {
    const at = `probe "${probe?.key}"`;
    if (probe === null || typeof probe !== "object") { say("a probe must be an object"); continue; }
    for (const field of Object.keys(probe)) if (!PROBE_FIELDS.includes(field)) say(`${at}: unknown field "${field}"`);
    if (!SLUG.test(probe.key ?? "") || probe.key.length > 64) say(`${at}: key must be lowercase words joined by dashes, up to 64 characters`);
    if (keys.has(probe.key)) say(`${at}: duplicate key`);
    keys.add(probe.key);
    if (typeof probe.label !== "string" || !probe.label.trim() || probe.label.length > 100) say(`${at}: label is required, up to 100 characters`);
    if (typeof probe.meaning !== "string" || !probe.meaning.trim() || probe.meaning.length > 300) say(`${at}: meaning is required, up to 300 characters`);
    for (const text of [probe.label, probe.meaning]) if (/[<>]|https?:\/\//.test(text ?? "")) say(`${at}: label and meaning are plain text, without links or markup`);
    for (const problem of checkProblems(probe.check, allowed)) say(`${at}: ${problem}`);
  }
  return problems;
}

function checkProblems(check, allowed) {
  if (check === null || typeof check !== "object") return ["check is required"];
  const problems = [];
  const say = (message) => problems.push(message);
  for (const field of Object.keys(check)) if (!CHECK_FIELDS.includes(field)) say(`unknown check field "${field}"`);

  let host = check.target;
  if (check.kind === "http") {
    const url = parseUrl(check.target);
    if (!url) return [...problems, "target must be a URL"];
    host = url.hostname;
    const plain = url.protocol === "http:" && PLAIN_HTTP_HOSTS.some((suffix) => host.endsWith(suffix));
    if (url.protocol !== "https:" && !plain) say("target must use https");
    if (url.username || url.password) say("target must not contain credentials");
    if (url.port) say("target must use the default port");
    if (url.hash) say("target must not have a fragment");
  } else if (check.kind === "tcp") {
    if (!TCP_PORTS.includes(check.port)) say(`tcp port must be one of ${TCP_PORTS.join(", ")}`);
  } else if (check.kind !== "dns" && check.kind !== "ssl") {
    return [...problems, "kind must be http, tcp, dns or ssl"];
  }
  if (typeof host !== "string") return [...problems, "target must be a hostname"];
  const bad = hostProblems(host);
  for (const problem of bad) say(`target ${problem}`);
  if (bad.length === 0 && !allowed.some((domain) => under(host, domain))) {
    say(`target host "${host}" is not under websiteUrl's domain or one of the service's domains`);
  }

  if (check.kind !== "tcp" && check.port !== undefined) say("port is for tcp checks only");
  if (check.kind !== "http" && (check.expectedStatusCode !== undefined || check.headers !== undefined)) say("expectedStatusCode and headers are for http checks only");
  if (check.expectedStatusCode !== undefined && !(Number.isInteger(check.expectedStatusCode) && check.expectedStatusCode >= 100 && check.expectedStatusCode < 500)) say("expectedStatusCode must be from 100 to 499");
  for (const [name, value] of Object.entries(check.headers ?? {})) {
    if (!HEADERS.includes(name.toLowerCase())) say(`header "${name}" is not allowed (only ${HEADERS.join(", ")})`);
    if (typeof value !== "string" || /[\r\n]/.test(value)) say(`header "${name}" must be one line of text`);
  }
  const between = (value, [low, high]) => Number.isInteger(value) && value >= low && value <= high;
  if (check.intervalSeconds !== undefined && !between(check.intervalSeconds, INTERVAL)) say(`intervalSeconds must be from ${INTERVAL[0]} to ${INTERVAL[1]}`);
  if (check.timeoutSeconds !== undefined && !between(check.timeoutSeconds, TIMEOUT)) say(`timeoutSeconds must be from ${TIMEOUT[0]} to ${TIMEOUT[1]}`);
  if (check.excludeRegions !== undefined && !(Array.isArray(check.excludeRegions) && check.excludeRegions.every((r) => typeof r === "string" && r.trim()))) say("excludeRegions must be a list of region names");
  return problems;
}

function main() {
  const dir = new URL("../services/", import.meta.url);
  const files = readdirSync(dir).sort();
  let failed = 0;
  let probes = 0;
  for (const file of files) {
    let problems;
    if (!file.endsWith(".json")) problems = ["only .json files belong in services/"];
    else {
      try {
        const service = JSON.parse(readFileSync(new URL(file, dir), "utf8"));
        problems = validateService(service, file.slice(0, -5));
        probes += service.probes?.length ?? 0;
      } catch (error) {
        problems = [`invalid JSON (${error.message})`];
      }
    }
    for (const problem of problems) console.error(`services/${file}: ${problem}`);
    failed += problems.length;
  }
  if (files.length === 0) { console.error("services/ is empty"); failed++; }
  if (failed) process.exit(1);
  console.log(`${files.length} services, ${probes} probes: valid`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
