// Checks QR check-in end to end with invented teams, against a LOCAL Convex and a LOCAL Gatehouse only.
//
//   1. CONVEX_AGENT_MODE=anonymous npx convex dev --local-cloud-port 4130 --local-site-port 4131
//   2. In the gatehouse repo: scripts/dev-api.sh   (it prints an email and password)
//   3. GATEHOUSE_API=http://localhost:4100 GATEHOUSE_ADMIN_EMAIL=... GATEHOUSE_ADMIN_PASSWORD=... npx tsx scripts/gatehouse-check.mjs
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ConvexHttpClient } from "convex/browser";
import { anyApi as api } from "convex/server";
import { hashPassword, makeSalt } from "../src/convex/lib/hash";

const env = Object.fromEntries(
  readFileSync(".env.local", "utf8").split("\n").map((l) => /^([A-Z_]+)=(\S+)/.exec(l)).filter(Boolean).map((m) => [m[1], m[2]]),
);
const CONVEX = env.NEXT_PUBLIC_CONVEX_URL;
const SITE = env.NEXT_PUBLIC_CONVEX_SITE_URL;
const GATEHOUSE = process.env.GATEHOUSE_API;
const local = (url) => ["127.0.0.1", "localhost"].includes(new URL(url).hostname);
if (!env.CONVEX_DEPLOYMENT?.startsWith("anonymous:") || ![CONVEX, SITE, GATEHOUSE].every(local) || process.env.CONVEX_DEPLOY_KEY) {
  throw new Error("Refusing to run: this check writes test data, so every address must be local and the Convex deployment anonymous");
}

const run = randomBytes(3).toString("hex");
const password = randomBytes(9).toString("hex");
const login = () => {
  const salt = makeSalt();
  return { salt, passwordHash: hashPassword(password, salt), createdAt: Date.now() };
};
const number = 1000 + Math.floor(Math.random() * 8000);
const codes = [0, 1, 2, 3].map((i) => `OX-${number + i}`);
const convexCli = (...args) => execFileSync("npx", ["convex", ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
const seed = (table, rows) => {
  const file = join(mkdtempSync(join(tmpdir(), "orbitx-check-")), `${table}.jsonl`);
  writeFileSync(file, rows.map((r) => JSON.stringify(r)).join("\n"));
  convexCli("import", "--table", table, "--append", "--yes", file);
};
const client = new ConvexHttpClient(CONVEX);
const refused = (promise) => assert.rejects(promise, /./);
const until = async (what, test, seconds = 40) => {
  for (const end = Date.now() + seconds * 1000; Date.now() < end; await new Promise((r) => setTimeout(r, 250))) if (await test()) return;
  throw new Error(`Timed out waiting for: ${what}`);
};
const gatehouse = async (path, token, body) => {
  const res = await fetch(GATEHOUSE + path, {
    method: body ? "POST" : "GET",
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body && JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${path}: ${res.status} ${await res.text()}`);
  const text = await res.text();
  return text ? JSON.parse(text) : null;
};
let passed = 0;
const check = async (name, job) => {
  await job();
  passed++;
  console.log(`ok   ${name}`);
};

// ---------- invented accounts, teams and event ----------
const staff = { core: `core-${run}@orbitx.test`, jcc: `jcc-${run}@orbitx.test`, room: `room-${run}@orbitx.test` };
seed("admins", Object.entries(staff).map(([role, email]) => ({ email, name: `Invented ${role}`, role, ...(role === "room" ? { room: "101" } : {}), ...login() })));
seed("teams", [
  { teamName: "Paper Kites", teamCode: codes[0], members: ["Invented A", "Invented B", "Invented C", "Invented D"], leaderEmail: `kites-${run}@example.com`, passwordPlain: password, ...login() },
  { teamName: "Null Pointers", teamCode: codes[1], members: ["Invented E", "Invented F"], ...login() },
  { teamName: "Chai Break", teamCode: codes[2], ...login() },
  { teamName: "", teamCode: codes[3], ...login() },
]);
const token = {};
for (const [role, email] of Object.entries(staff)) token[role] = (await client.mutation(api.auth.adminLogin, { email, password })).token;
token.team = (await client.mutation(api.auth.teamLogin, { teamCode: codes[0], password })).token;
token.unnamed = (await client.mutation(api.auth.teamLogin, { teamCode: codes[3], password })).token;
const present = async (code) => (await client.query(api.teams.attendanceSheet, { token: token.core })).teams.find((t) => t.teamCode === code).present;

const organiser = (await gatehouse("/api/auth/login", null, { email: process.env.GATEHOUSE_ADMIN_EMAIL, password: process.env.GATEHOUSE_ADMIN_PASSWORD })).token;
const { event } = await gatehouse("/api/events", organiser, {
  name: "Invented OrbitX rehearsal", slug: `orbitx-check-${run}`, venue: "Nowhere", startsAt: new Date().toISOString(),
  mode: "ASSIGNED_GATE", gates: ["Main gate"], types: [{ name: "Team", capacity: 500 }], onSale: false,
});
const link = await gatehouse(`/api/events/${event.id}/integration`, organiser, { callbackUrl: `${SITE}/gatehouse/admission` });
const post = (body, { secret = link.secret, at = Math.floor(Date.now() / 1000) } = {}) => {
  const text = JSON.stringify(body);
  const signature = createHmac("sha256", secret).update(`${at}.${text}`).digest("hex");
  return fetch(`${SITE}/gatehouse/admission`, { method: "POST", body: text, headers: { "X-Gatehouse-Timestamp": String(at), "X-Gatehouse-Signature": signature } });
};

// ---------- checks ----------
await check("off by default: no pass, no connection, attendance works as before", async () => {
  for (const name of ["GATEHOUSE_API_URL", "GATEHOUSE_TOKEN", "GATEHOUSE_SECRET"]) convexCli("env", "remove", name);
  await client.mutation(api.gatehouse.setEnabled, { token: token.core, enabled: false });
  const status = await client.query(api.gatehouse.status, { token: token.core });
  assert.equal(status.enabled, false);
  assert.equal(status.configured, false);
  assert.equal(await client.query(api.gatehouse.myPass, { token: token.team }), null);
  assert.equal((await client.action(api.gatehouse.syncTeams, { token: token.core })).ok, false);
  assert.equal((await post({ id: randomUUID(), ref: codes[0] })).status, 503);
  await client.mutation(api.teams.setAttendance, { token: token.room, teamCode: codes[2], present: true });
  assert.equal(await present(codes[2]), true);
  await client.mutation(api.teams.setAttendance, { token: token.room, teamCode: codes[2], present: false });
});

convexCli("env", "set", "GATEHOUSE_API_URL", GATEHOUSE);
convexCli("env", "set", "GATEHOUSE_TOKEN", link.token);
convexCli("env", "set", "GATEHOUSE_SECRET", link.secret);

await check("only core organizers can see, sync or switch it", async () => {
  for (const who of ["jcc", "room", "team"]) {
    await refused(client.query(api.gatehouse.status, { token: token[who] }));
    await refused(client.action(api.gatehouse.syncTeams, { token: token[who] }));
    await refused(client.mutation(api.gatehouse.setEnabled, { token: token[who], enabled: true }));
  }
  await refused(client.query(api.gatehouse.myPass, { token: "made-up" }));
});

await check("sync sends code, name and size only, skips unnamed logins, and is safe to repeat", async () => {
  const mine = new Set(codes);
  const sent = JSON.parse(convexCli("run", "gatehouse:teamsToSend", JSON.stringify({ token: token.core }))).filter((g) => mine.has(g.ref));
  assert.deepEqual(sent, [
    { ref: codes[0], name: "Paper Kites", partySize: 4 },
    { ref: codes[1], name: "Null Pointers", partySize: 2 },
    { ref: codes[2], name: "Chai Break", partySize: 1 },
  ]);
  for (let i = 0; i < 2; i++) assert.equal((await client.action(api.gatehouse.syncTeams, { token: token.core })).ok, true);
  const tickets = (await gatehouse(`/api/events/${event.id}/tickets`, organiser)).filter((t) => mine.has(t.ticket.externalRef));
  assert.equal(tickets.length, 3);
  assert.doesNotMatch(JSON.stringify(tickets), /Invented [A-F]|example\.com/);
});

await check("a team sees its own pass only after it is switched on", async () => {
  assert.equal(await client.query(api.gatehouse.myPass, { token: token.team }), null);
  await client.mutation(api.gatehouse.setEnabled, { token: token.core, enabled: true });
  const pass = await client.query(api.gatehouse.myPass, { token: token.team });
  assert.match(pass.qr, /^GH1:/);
  assert.equal(pass.gate, "Main gate");
  assert.equal(await client.query(api.gatehouse.myPass, { token: token.unnamed }), null);
});

const passes = Object.fromEntries((await gatehouse(`/api/events/${event.id}/tickets`, organiser)).map((t) => [t.ticket.externalRef, t.ticket]));
const setup = await gatehouse(`/api/events/${event.id}/enrolments`, organiser, { gate: 1, label: "Check phone" });
const phone = (await gatehouse("/api/device/enrol", null, { code: setup.code })).token;
await gatehouse("/api/device/holder/take", phone, {});

await check("an admission at the door marks the team present", async () => {
  assert.equal(await present(codes[0]), false);
  for (let i = 0; i < 3; i++) assert.equal((await gatehouse("/api/device/claim", phone, { counter: 1, ticketId: passes[codes[0]].id })).verdict, "ADMIT");
  await until("attendance", () => present(codes[0]));
  assert.equal(await present(codes[1]), false);
});

await check("a repeated message cannot undo a later manual correction", async () => {
  const message = { id: randomUUID(), ref: codes[1] };
  assert.equal((await (await post(message)).json()).result, "applied");
  await client.mutation(api.teams.setAttendance, { token: token.room, teamCode: codes[1], present: false });
  assert.equal((await (await post(message)).json()).result, "repeated");
  assert.equal(await present(codes[1]), false);
  const together = { id: randomUUID(), ref: codes[1] };
  const results = await Promise.all(Array.from({ length: 10 }, async () => (await (await post(together)).json()).result));
  assert.equal(results.filter((r) => r === "applied").length, 1);
});

await check("forged, altered, old and malformed messages are refused", async () => {
  const message = { id: randomUUID(), ref: codes[2] };
  assert.equal((await post(message, { secret: "wrong" })).status, 401);
  assert.equal((await post(message, { at: Math.floor(Date.now() / 1000) - 3600 })).status, 401);
  assert.equal((await fetch(`${SITE}/gatehouse/admission`, { method: "POST", body: JSON.stringify(message) })).status, 401);
  assert.equal((await post({ id: 1 })).status, 400);
  assert.equal((await post(null)).status, 400);
  assert.equal((await (await post({ id: randomUUID(), ref: "OX-0000" })).json()).result, "unknown_team");
  assert.equal(await present(codes[2]), false);
});

await check("an admission made while switched off arrives after it is switched on", async () => {
  await client.mutation(api.gatehouse.setEnabled, { token: token.core, enabled: false });
  await gatehouse("/api/device/claim", phone, { counter: 2, ticketId: passes[codes[2]].id });
  await until("a failed delivery", async () => !!(await gatehouse(`/api/events/${event.id}/live`, organiser)).delivery.lastError);
  assert.equal(await present(codes[2]), false);
  await client.mutation(api.gatehouse.setEnabled, { token: token.core, enabled: true });
  await until("the late delivery", () => present(codes[2]), 60);
});

console.log(`${passed} checks passed, with invented teams on a local Convex and a local Gatehouse`);
if (process.env.KEEP_LOGIN) writeFileSync(process.env.KEEP_LOGIN, JSON.stringify({ email: staff.core, teamCode: codes[0], other: codes[1], password }));
