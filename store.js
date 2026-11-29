const fs = require("fs");
const path = require("path");
const vm = require("vm");

const FILE = process.env.BOUNDED_DB || path.join(__dirname, "data", "db.json");
const TABLES = [
  "accounts",
  "profiles",
  "friendships",
  "messages",
  "faces",
  "user_badges",
  "wallets",
  "bans",
  "bond_tx",
  "daily_rewards",
  "game_rewards",
  "games",
  "item_overrides",
  "access",
  "pendingCreations",
];

function fresh() {
  const db = { sessions: {}, seeded: 0 };
  TABLES.forEach((name) => (db[name] = []));
  return db;
}

function load() {
  let db;
  try {
    db = JSON.parse(fs.readFileSync(FILE, "utf8"));
  } catch (error) {
    db = fresh();
  }
  TABLES.forEach((name) => {
    if (!Array.isArray(db[name])) db[name] = [];
  });
  if (!db.sessions || typeof db.sessions !== "object") db.sessions = {};
  return db;
}

const db = load();
let timer = null;

function writeNow() {
  clearTimeout(timer);
  timer = null;
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  const tmp = FILE + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(db));
  fs.renameSync(tmp, FILE);
}

function save() {
  if (!timer) timer = setTimeout(writeNow, 150);
}

function flush() {
  if (timer) writeNow();
}

function applySeed() {
  const file = path.join(__dirname, "..", "js", "seed.js");
  if (!fs.existsSync(file)) return;
  const sandbox = { window: {} };
  vm.runInNewContext(fs.readFileSync(file, "utf8"), sandbox);
  const seed = sandbox.window.BOUNDED_SEED;
  if (!seed || db.seeded === seed.version) return;
  const nextNum = () => Math.max(0, ...db.profiles.map((row) => +row.num || 0)) + 1;
  const nextFace = () => Math.max(0, ...db.faces.map((row) => +row.id || 0)) + 1;
  const OLD_IDS = ["5aac0b1c-3852-44c1-b1a5-fadca2cd44b0", "371f215c-a816-4c42-bfea-1c2a61aaae4b"];
  db.profiles = db.profiles.filter((row) => !OLD_IDS.includes(row.id));
  db.accounts = db.accounts.filter((row) => !OLD_IDS.includes(row.id));
  db.wallets = db.wallets.filter((row) => !OLD_IDS.includes(row.uid));
  const taken = new Set(db.profiles.map((row) => String(row.lc || row.username).toLowerCase()));
  seed.profiles.forEach((row) => {
    if (taken.has(row.lc) || db.profiles.some((saved) => saved.id === row.id)) return;
    db.profiles.push({
      ...row,
      num: db.profiles.some((saved) => saved.num === row.num) ? nextNum() : row.num,
    });
    seed.accounts
      .filter((account) => account.id === row.id)
      .forEach((account) => db.accounts.push({ ...account }));
    seed.wallets
      .filter((wallet) => wallet.uid === row.id)
      .forEach((wallet) => db.wallets.push({ ...wallet }));
  });
  seed.faces.forEach((row) => {
    const had = db.faces.find(
      (saved) =>
        saved.name === row.name && (saved.uploader === row.uploader || saved.uploader === "Bounded"),
    );
    if (had) {
      had.uploader = row.uploader;
      return;
    }
    db.faces.push({
      ...row,
      id: db.faces.some((saved) => saved.id === row.id) ? nextFace() : row.id,
    });
  });
  db.seeded = seed.version;
  writeNow();
}

applySeed();

["SIGINT", "SIGTERM"].forEach((signal) =>
  process.on(signal, () => {
    flush();
    process.exit(0);
  }),
);
process.on("exit", flush);

module.exports = { db, save, flush, FILE };
