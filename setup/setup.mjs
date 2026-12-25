#!/usr/bin/env node
/**
 * npm run setup – puts your own copy of the website online.
 *
 * It signs you in to Convex (database), Cloudflare (photo storage) and Vercel (website) with their official
 * tools, creates what's needed in your accounts and generates the secrets. The one thing to copy by hand is the
 * Cloudflare storage key, because Cloudflare only shows it in the browser.
 *
 * Answers and finished steps are kept in .setup.json on this computer (never uploaded), so you can stop, run it
 * again and carry on. Running it after everything is done lets you change the admin PIN and update the site.
 */
import { spawn } from "node:child_process";
import { randomBytes, randomInt, randomUUID } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";

process.chdir(fileURLToPath(new URL("..", import.meta.url)));
const FILE = ".setup.json";
const VERCEL = ["--yes", "vercel@69"];
const WRANGLER = ["--yes", "wrangler@4"];
const THEMES = ["rose", "sage", "sky", "apricot"];

const paint = (n) => (s) => (process.stdout.isTTY ? `\x1b[${n}m${s}\x1b[0m` : s);
const bold = paint(1), dim = paint(2), green = paint(32), red = paint(31);
const say = (s = "") => console.log(s);
const done = (s) => say(green("✓ ") + s);
const title = (n, s) => say(`\n${bold(`${n}/4  ${s}`)}`);
class Stop extends Error {}

// ---------- saved progress ----------
const state = existsSync(FILE) ? JSON.parse(readFileSync(FILE, "utf8")) : {};
const save = () => writeFileSync(FILE, JSON.stringify(state, null, 2) + "\n", { mode: 0o600 });

// ---------- questions ----------
function ask(question, { initial = "", secret = false } = {}) {
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    let answered = false;
    rl.question(`${question}${initial ? dim(` [${initial}]`) : ""}: `, (a) => {
      answered = true;
      rl.close();
      if (secret) say();
      resolve(a.trim() || initial);
    });
    if (secret) rl._writeToOutput = () => {}; // don't show keys on screen
    rl.on("close", () => {
      if (answered) return;
      say(`\nStopped. Run ${bold("npm run setup")} to carry on where you left off.`);
      process.exit(130);
    });
  });
}
async function askUntil(question, options, check) {
  for (;;) {
    const a = await ask(question, options);
    const problem = check(a);
    if (!problem) return a;
    say(red("  " + problem));
  }
}
async function yes(question, initial) {
  const a = await askUntil(`${question} (y/n)`, { initial: initial ? "y" : "n" }, (v) => (/^(y|yes|n|no)$/i.test(v) ? "" : "Type y or n."));
  return /^y/i.test(a);
}

// ---------- running the official tools ----------
const strip = (s) => s.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, "");

/** show: the tool talks to you directly. Otherwise its output is returned, and `input` is sent to it privately. */
function npx(args, { show = false, input = "", env = {} } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn("npx", args, {
      stdio: show ? "inherit" : ["pipe", "pipe", "pipe"],
      shell: process.platform === "win32", // npx is a .cmd file there; every argument used here is a plain word
      env: { ...process.env, WRANGLER_SEND_METRICS: "false", ...env },
    });
    let out = "", err = "";
    child.stdout?.on("data", (d) => (out += d));
    child.stderr?.on("data", (d) => (err += d));
    child.stdin?.on("error", () => {});
    child.stdin?.end(input);
    child.on("error", reject);
    child.on("close", (code) => resolve({ ok: code === 0, out: strip(out).trim(), all: strip(out + "\n" + err).trim() }));
  });
}
async function must(what, args, options) {
  const r = await npx(args, options);
  if (!r.ok) throw new Stop(`${what} didn't work.${r.all ? `\n\n${r.all}` : ""}`);
  return r;
}
async function signIn(name, check, login) {
  if (!(await check())) {
    say(`Sign in to ${name}, or create a free account, in the browser window that opens.`);
    await npx(login, { show: true });
    if (!(await check())) throw new Stop(`You're not signed in to ${name} yet.`);
  }
  done(`Signed in to ${name}`);
}
/** Lets you pick when an account has several teams. */
async function choose(what, list, label) {
  if (!list.length) throw new Stop(`No ${what} found in your account.`);
  if (list.length === 1) return list[0];
  list.forEach((x, i) => say(`  ${i + 1}. ${label(x)}`));
  const n = await askUntil(`Which ${what}?`, { initial: "1" }, (v) => (list[Number(v) - 1] ? "" : "Type one of the numbers."));
  return list[Number(n) - 1];
}

// ---------- 1. your wedding ----------
async function details() {
  title(1, "Your wedding");
  const s = state.site ?? {};
  const site = {
    COUPLE_NAMES: await askUntil("Your names, e.g. Anna & James", { initial: s.COUPLE_NAMES }, (v) => (v ? "" : "Please type your names.")),
    WEDDING_DATE: await ask("Wedding date, as it should appear", { initial: s.WEDDING_DATE }),
    THEME: await askUntil(`Colours (${THEMES.join(", ")})`, { initial: s.THEME ?? "rose" }, (v) => (THEMES.includes(v) ? "" : "Type one of the four names.")),
    REQUIRE_APPROVAL: String(await yes("Do you want to approve each photo before guests see it?", s.REQUIRE_APPROVAL === "true")),
    ADMIN_PIN: await askPin(s.ADMIN_PIN ?? String(randomInt(100000, 1000000))),
  };
  state.site = { ...s, ...site };
  state.secrets ??= { SESSION_SECRET: randomBytes(32).toString("hex"), DATABASE_SECRET: randomBytes(32).toString("hex") };
  save();
  if (!state.name) {
    const plain = site.COUPLE_NAMES.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/ı/g, "i").replace(/ø/g, "o").replace(/æ/g, "ae")
      .replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40).replace(/-+$/, "");
    say(dim("The short name becomes your web address, e.g. anna-and-james → anna-and-james.vercel.app"));
    state.name = await askName("Short name", plain.length >= 3 ? plain : "our-wedding");
    save();
  }
}
const askPin = (initial) => askUntil("PIN for your private admin page", { initial }, (v) => (v.length >= 6 ? "" : "Use at least 6 characters."));
const askName = (q, initial) =>
  askUntil(q, { initial }, (v) => (/^[a-z0-9][a-z0-9-]{1,48}[a-z0-9]$/.test(v) && !v.includes("--") ? "" : "Use 3 to 50 small letters (a-z), numbers and single dashes."));

// ---------- 2. Convex ----------
async function convex() {
  title(2, "Database (Convex)");
  if (state.convex?.ready) return done("Already set up");
  // Settings from another project on this computer must not decide where this one goes.
  const env = { CONVEX_DEPLOY_KEY: "", CONVEX_DEPLOYMENT: "" };
  const status = () => npx(["convex", "login", "status"], { env });
  await signIn("Convex", async () => (await status()).ok, ["convex", "login"]);

  if (!state.convex?.project) {
    const teams = [...(await status()).all.matchAll(/^\s*- (.*) \(([a-z0-9-]+)\)\s*$/gm)].map((m) => ({ name: m[1], slug: m[2] }));
    const team = await choose("Convex team", teams, (t) => t.name);
    const r = await must("Creating the Convex project", ["convex", "project", "create", state.name, "--team", team.slug], { env });
    const project = r.all.match(/Created project ([a-z0-9-]+) in team/)?.[1];
    if (!project) throw new Stop(`Couldn't read the new project's name from Convex:\n\n${r.all}`);
    state.convex = { project: `${team.slug}:${project}` };
    save();
  }
  const { project } = state.convex;
  if (!state.convex.created) {
    await must("Creating the database", ["convex", "deployment", "create", `${project}:production`, "--type", "prod", "--default"], { env });
    state.convex.created = true;
    save();
  }
  if (!state.secrets.CONVEX_DEPLOY_KEY) {
    const r = await must("Creating the deploy key", ["convex", "deployment", "token", "create", "website", "--deployment", `${project}:prod`], { env });
    const key = r.out.split(/\s+/).find((w) => w.startsWith("prod:") && w.includes("|"));
    if (!key) throw new Stop("Convex didn't return a deploy key. Please try again.");
    state.secrets.CONVEX_DEPLOY_KEY = key;
    save();
  }
  await must("Saving the database secret", ["convex", "env", "set", "DATABASE_SECRET", "--force"], {
    env: { ...env, CONVEX_DEPLOY_KEY: state.secrets.CONVEX_DEPLOY_KEY },
    input: state.secrets.DATABASE_SECRET,
  });
  state.convex.ready = true;
  save();
  done(`Database created (${project})`);
}

// ---------- 3. Cloudflare R2 ----------
async function storage() {
  title(3, "Photo storage (Cloudflare R2)");
  if (state.r2?.ready) return done("Already set up");
  const who = async () => {
    const r = await npx([...WRANGLER, "whoami", "--json"]);
    try { return JSON.parse(r.out.slice(r.out.indexOf("{"))); } catch { return {}; }
  };
  await signIn("Cloudflare", async () => (await who()).loggedIn === true, [...WRANGLER, "login"]);
  if (!state.r2?.account) {
    const account = await choose("Cloudflare account", (await who()).accounts ?? [], (a) => a.name);
    state.r2 = { account: account.id };
    save();
  }
  const env = { CLOUDFLARE_ACCOUNT_ID: state.r2.account };
  const page = `https://dash.cloudflare.com/${state.r2.account}/r2`;

  while (!state.r2.bucket) {
    const bucket = `${state.r2.nextName ?? state.name}-photos`;
    const r = await npx([...WRANGLER, "r2", "bucket", "create", bucket], { env });
    if (r.ok) {
      state.r2.bucket = bucket;
      save();
    } else if (/10042|enable R2/i.test(r.all)) {
      say(`R2 has to be switched on once. The first 10 GB are free, but Cloudflare asks for a payment card.\n  1. Open ${bold(page + "/overview")}\n  2. Follow the steps to activate R2`);
      await ask("Press Enter when that's done");
    } else if (/10004|already exists/i.test(r.all)) {
      // Never reuse a bucket this script didn't make: it may hold someone's files.
      say(`You already have a bucket called ${bucket}.`);
      state.r2.nextName = await askName("Another short name for the photo storage", `${state.name}-2`);
      save();
    } else throw new Stop(`Creating the photo storage didn't work.\n\n${r.all}`);
  }
  const { bucket } = state.r2;
  if (!state.r2.url) {
    const r = await must("Making photos viewable", [...WRANGLER, "r2", "bucket", "dev-url", "enable", bucket, "--force"], { env });
    state.r2.url = r.all.match(/https:\/\/pub-[a-z0-9]+\.r2\.dev/)?.[0];
    if (!state.r2.url) throw new Stop(`Couldn't read the public address from Cloudflare:\n\n${r.all}`);
    save();
  }
  await must("Allowing uploads from phones", [...WRANGLER, "r2", "bucket", "cors", "set", bucket, "--file", "setup/r2-cors.json", "--force"], { env });
  done(`Storage created (${bucket})`);

  while (!state.r2.ready) {
    say(`\nNow the one part to do by hand – a key that lets your website save photos:
  1. Open ${bold(page + "/api-tokens")}
  2. Create an ${bold("Account API token")} with ${bold("Object Read & Write")}, only for the bucket ${bold(bucket)}
  3. Copy the ${bold("Access Key ID")} and the ${bold("Secret Access Key")} here\n`);
    const id = await askUntil("Access Key ID", {}, (v) => (/^[a-f0-9]{32}$/i.test(v) ? "" : "It should be 32 letters and numbers. Did you copy the Access Key ID?"));
    const secret = await askUntil("Secret Access Key (stays hidden)", { secret: true }, (v) => (/^[a-f0-9]{64}$/i.test(v) ? "" : "It should be 64 letters and numbers. Did you copy the Secret Access Key?"));
    say(dim("Testing the key with a small file…"));
    const problem = await testStorage(id, secret);
    if (problem) {
      say(red(`That key didn't work: ${problem}`));
      continue;
    }
    Object.assign(state.secrets, { R2_ACCESS_KEY_ID: id, R2_SECRET_ACCESS_KEY: secret });
    state.r2.ready = true;
    save();
    done("The website can save photos");
  }
}

/** Saves, reads and deletes one tiny file. Returns what went wrong, or "". */
async function testStorage(accessKeyId, secretAccessKey) {
  const { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } = await import("@aws-sdk/client-s3");
  const s3 = new S3Client({
    region: "auto",
    endpoint: process.env.SETUP_TEST_R2_ENDPOINT || `https://${state.r2.account}.r2.cloudflarestorage.com`,
    forcePathStyle: true,
    credentials: { accessKeyId, secretAccessKey },
  });
  const file = { Bucket: state.r2.bucket, Key: `setup-test-${randomUUID()}.txt` };
  for (let attempt = 1; ; attempt++) {
    try {
      await s3.send(new PutObjectCommand({ ...file, Body: "ok" }));
      await (await s3.send(new GetObjectCommand(file))).Body.transformToString();
      await s3.send(new DeleteObjectCommand(file));
      return "";
    } catch (e) {
      if (attempt === 4) return e.message || e.name;
      await new Promise((r) => setTimeout(r, 2500)); // a new key can take a few seconds to start working
    }
  }
}

// ---------- 4. Vercel ----------
async function website() {
  title(4, "Website (Vercel)");
  await signIn("Vercel", async () => (await npx([...VERCEL, "whoami"])).ok, [...VERCEL, "login"]);

  while (!state.vercel?.project) {
    const name = state.vercel?.nextName ?? state.name;
    // Creating first (and never linking to an existing project) means no other site of yours can be overwritten.
    const r = await npx([...VERCEL, "project", "create", name]);
    if (r.ok) state.vercel = { project: name, sent: {} };
    else if (/already exists|conflict/i.test(r.all)) {
      say(`You already have a Vercel project called ${name}.`);
      state.vercel = { nextName: await askName("Another short name", `${name}-2`) };
    } else throw new Stop(`Creating the website didn't work.\n\n${r.all}`);
    save();
  }
  const { project } = state.vercel;

  const { CONVEX_DEPLOY_KEY, DATABASE_SECRET, SESSION_SECRET, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY } = state.secrets;
  const secret = { CONVEX_DEPLOY_KEY, DATABASE_SECRET, SESSION_SECRET, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, ADMIN_PIN: state.site.ADMIN_PIN };
  const settings = { ...state.site, ...secret, R2_ACCOUNT_ID: state.r2.account, R2_BUCKET: state.r2.bucket, R2_PUBLIC_URL: state.r2.url };
  say(dim("Saving the settings…"));
  for (const [name, value] of Object.entries(settings)) {
    if ((state.vercel.sent[name] ?? "") === value) continue;
    const target = ["--environment", "production", "--project", project];
    if (value) {
      await must(`Saving ${name}`, [...VERCEL, "env", "add", name, ...target, "--force", "--yes", name in secret ? "--sensitive" : "--no-sensitive"], { input: value });
    } else {
      await must(`Clearing ${name}`, [...VERCEL, "env", "rm", name, ...target, "--yes"]);
    }
    state.vercel.sent[name] = value;
    save();
  }
  done("Settings saved");

  say(dim("Putting the website online. This takes a minute or two…"));
  const r = await must("Putting the website online", [...VERCEL, "deploy", "--prod", "--yes", "--project", project]);
  const deployment = r.out.match(/https:\/\/[a-z0-9.-]+\.vercel\.app/)?.[0];
  if (!deployment) throw new Stop(`Couldn't read the web address from Vercel:\n\n${r.all}`);
  state.vercel.url = await publicAddress(deployment);
  save();
  done("Website is online");
}

/** Every deployment has its own long address. Guests need the short one, which stays the same after updates. */
async function publicAddress(deployment) {
  const r = await npx([...VERCEL, "inspect", deployment, "--json"]);
  const own = new URL(deployment).host;
  const hosts = [...new Set(r.out.match(/[a-z0-9-]+\.vercel\.app/g) ?? [])].filter((h) => h !== own);
  for (const host of hosts.sort((a, b) => a.length - b.length)) {
    const res = await fetch(process.env.SETUP_TEST_SITE || `https://${host}/`, { redirect: "manual" }).catch(() => null);
    if (res?.status === 200) return `https://${host}`;
  }
  throw new Stop(`The website was built, but no public address answered. Open the project on https://vercel.com to see its address and any errors.`);
}

// ---------- go ----------
async function main() {
  if (Number(process.versions.node.split(".")[0]) < 20) throw new Stop("Please install Node.js 20 or newer from https://nodejs.org");
  if (!existsSync("node_modules/convex")) throw new Stop("Run npm install first.");
  say(bold("\nLet's put your wedding photo website online."));
  say("It takes about 15 minutes. You need a computer with a browser, and a payment card for Cloudflare\n(photo storage is free up to 10 GB). You can stop any time and run this again to continue.");

  if (state.vercel?.url) {
    // Once online, names, date and colours are edited in /admin, which replaces what was typed here.
    say(`\nTo change names, date, greeting or colours, go to ${bold(state.vercel.url + "/admin")}. Here you can change the PIN and update the website.`);
    if (await yes("Change your admin PIN?", false)) {
      state.site.ADMIN_PIN = await askPin(state.site.ADMIN_PIN);
      save();
    }
  } else if (!state.site || !state.name || (await yes("\nChange your wedding details?", false))) await details();
  await convex();
  await storage();
  await website();

  const { url } = state.vercel;
  say(`\n${green(bold("Your website is ready!"))}

  Guest page   ${bold(url)}
  Admin page   ${bold(url + "/admin")}   PIN: ${bold(state.site.ADMIN_PIN)}
  QR cards     ${bold(url + "/admin/qr")}
  Slideshow    ${bold(url + "/slideshow")}

Before you print the cards, share a photo from your own phone and check that it shows up.
Your answers and keys are in ${bold(FILE)} on this computer. Keep that file private.
To change names, date, greeting or colours, use the admin page. To change the PIN, run ${bold("npm run setup")} again.\n`);
}

main().catch((e) => {
  if (e instanceof Stop) say(`\n${red("✗ ")}${e.message}\n\nNothing is lost. Run ${bold("npm run setup")} to carry on from here.\n`);
  else console.error(e);
  process.exitCode = 1;
});
