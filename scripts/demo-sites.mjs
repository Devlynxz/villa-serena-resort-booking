// Runs the three demo businesses side by side, each with its own database:
//
//   resort  http://resort.localhost:3001
//   court   http://court.localhost:3002
//   salon   http://salon.localhost:3003
//
// Usage (after `npm run build`):
//   node scripts/demo-sites.mjs           start all three (creates + seeds missing databases)
//   node scripts/demo-sites.mjs --reseed  wipe and reseed all three first
//
// Local development only. Each site gets its own *.localhost host name, not just its own
// port, because browsers share cookies across ports: separate hosts keep the three admin
// sign-ins apart. Needs the local Postgres from .env (DATABASE_URL) to be running.

import { execFileSync, spawn } from "node:child_process";
import { config } from "dotenv";
import pg from "pg";

config({ quiet: true });

const SITES = [
  { preset: "resort", port: 3001 },
  { preset: "court", port: 3002 },
  { preset: "salon", port: 3003 },
];

const base = process.env.DATABASE_URL;
if (!base) throw new Error("Set DATABASE_URL in .env (the local Postgres server).");
const reseed = process.argv.includes("--reseed");
const windows = process.platform === "win32";

const urlFor = (db) => {
  const u = new URL(base);
  u.pathname = `/${db}`;
  return u.toString();
};

async function ensureDatabase(name) {
  const admin = new pg.Client({ connectionString: urlFor("postgres") });
  await admin.connect();
  try {
    const { rowCount } = await admin.query("SELECT 1 FROM pg_database WHERE datname = $1", [name]);
    if (rowCount) return false;
    await admin.query(`CREATE DATABASE ${admin.escapeIdentifier(name)}`);
    return true;
  } finally {
    await admin.end();
  }
}

async function hasSettings(url) {
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    const { rows } = await client.query("SELECT to_regclass('public.settings') IS NOT NULL AS ok");
    if (!rows[0].ok) return false;
    return (await client.query("SELECT 1 FROM settings")).rowCount > 0;
  } finally {
    await client.end();
  }
}

const run = (args, env) =>
  execFileSync("npx", args, { env: { ...process.env, ...env }, stdio: ["ignore", "ignore", "inherit"], shell: windows });

for (const site of SITES) {
  const db = `reserva_${site.preset}`;
  const url = urlFor(db);
  const created = await ensureDatabase(db);
  run(["prisma", "migrate", "deploy"], { DATABASE_URL: url, DATABASE_URL_UNPOOLED: url });
  if (reseed || created || !(await hasSettings(url))) {
    console.log(`[demo] seeding ${site.preset}…`);
    run(["tsx", "prisma/seed.ts"], { DATABASE_URL: url, DATABASE_URL_UNPOOLED: url, SEED_PRESET: site.preset });
  }
}

for (const site of SITES) {
  const url = urlFor(`reserva_${site.preset}`);
  const origin = `http://${site.preset}.localhost:${site.port}`;
  const child = spawn("npx", ["next", "start", "-p", String(site.port)], {
    env: { ...process.env, DATABASE_URL: url, DATABASE_URL_UNPOOLED: url, BETTER_AUTH_URL: origin, NEXT_PUBLIC_APP_URL: origin },
    stdio: ["ignore", "pipe", "pipe"],
    shell: windows,
  });
  const tag = `[${site.preset}]`;
  child.stdout.on("data", (d) => process.stdout.write(`${tag} ${d}`));
  child.stderr.on("data", (d) => process.stderr.write(`${tag} ${d}`));
  child.on("exit", (code) => console.log(`${tag} stopped (${code})`));
  console.log(`${tag} ${origin}`);
}
