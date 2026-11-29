// Skins sold via pickle jars (not direct catalog purchase).
// Equipping a skin recolors the 3D character model (torso + legs) everywhere.
// Rarities: common, rare, epic, legendary, mythic, secret
window.PP_SKINS = [
  // Common
  { id: "green", name: "Classic Green", color: "#6a9a3a", rarity: "common" },
  { id: "blue", name: "Blue", color: "#3496df", rarity: "common" },
  { id: "red", name: "Red", color: "#e34c43", rarity: "common" },
  { id: "orange", name: "Orange", color: "#e67e22", rarity: "common" },
  { id: "yellow", name: "Yellow", color: "#f1c40f", rarity: "common" },
  { id: "pink", name: "Pink", color: "#e91e8c", rarity: "common" },
  { id: "brown", name: "Brown", color: "#8b6914", rarity: "common" },
  { id: "coral", name: "Coral", color: "#ff6f61", rarity: "common" },
  { id: "mint", name: "Mint", color: "#98d8c8", rarity: "common" },
  { id: "ivory", name: "Ivory", color: "#fff8e7", rarity: "common" },
  { id: "slate", name: "Slate", color: "#708090", rarity: "common" },
  { id: "peach", name: "Peach", color: "#ffcba4", rarity: "common" },
  // Rare
  { id: "purple", name: "Purple", color: "#9a58cf", rarity: "rare" },
  { id: "teal", name: "Teal", color: "#16a085", rarity: "rare" },
  { id: "lime", name: "Lime", color: "#a8e10c", rarity: "rare" },
  { id: "magenta", name: "Magenta", color: "#c0392b", rarity: "rare" },
  { id: "sky", name: "Sky Blue", color: "#5dade2", rarity: "rare" },
  { id: "indigo", name: "Indigo", color: "#3f51b5", rarity: "rare" },
  { id: "rose", name: "Rose", color: "#e91e63", rarity: "rare" },
  { id: "crimson", name: "Crimson", color: "#9b1b30", rarity: "rare" },
  { id: "olive", name: "Olive", color: "#6b8e23", rarity: "rare" },
  { id: "sapphire", name: "Sapphire", color: "#0f52ba", rarity: "rare" },
  // Epic
  { id: "gold", name: "Gold", color: "#e9b72c", rarity: "epic" },
  { id: "watermelon", name: "Watermelon", color: "#e75b68", rarity: "epic" },
  { id: "midnight", name: "Midnight", color: "#2c3e50", rarity: "epic" },
  { id: "lavender", name: "Lavender", color: "#a569bd", rarity: "epic" },
  { id: "silver", name: "Silver", color: "#c0c7d1", rarity: "epic" },
  { id: "neon", name: "Neon Green", color: "#39ff14", rarity: "epic" },
  { id: "copper", name: "Copper", color: "#b87333", rarity: "epic" },
  { id: "toxic", name: "Toxic", color: "#b8ff00", rarity: "epic" },
  { id: "glacier", name: "Glacier", color: "#a8d8ea", rarity: "epic" },
  // Legendary
  { id: "diamond", name: "Diamond", color: "#7fdbff", rarity: "legendary" },
  { id: "ember", name: "Ember", color: "#ff6b35", rarity: "legendary" },
  { id: "void", name: "Void", color: "#1a0033", rarity: "legendary" },
  { id: "phoenix", name: "Phoenix", color: "#ff4500", rarity: "legendary" },
  { id: "obsidian", name: "Obsidian", color: "#0b0b0f", rarity: "legendary" },
  { id: "royal", name: "Royal", color: "#4169e1", rarity: "legendary" },
  // Mythic
  { id: "rainbow", name: "Rainbow", color: "rainbow", rarity: "mythic", gradient: true },
  { id: "galaxy", name: "Galaxy", color: "#4a148c", rarity: "mythic" },
  { id: "solar", name: "Solar Flare", color: "#ff6d00", rarity: "mythic" },
  { id: "aurora", name: "Aurora", color: "#00e5a8", rarity: "mythic" },
  { id: "plasma", name: "Plasma", color: "#d500f9", rarity: "mythic" },
  { id: "voidstorm", name: "Voidstorm", color: "#0d1b2a", rarity: "mythic" },
  { id: "comet", name: "Comet", color: "#b3e5fc", rarity: "mythic" },
  { id: "nebula", name: "Nebula", color: "#e040fb", rarity: "mythic" },
  { id: "chronos", name: "Chronos", color: "#ffd54f", rarity: "mythic" },
  // Secret (0.5% from jars)
  { id: "lightning", name: "Lightning", color: "#ffe566", rarity: "secret" },
  { id: "blackhole", name: "Blackhole", color: "#0a0a12", rarity: "secret" },
  { id: "frost", name: "Frost", color: "#80d8ff", rarity: "secret" },
  { id: "meteor", name: "Meteor", color: "#bf360c", rarity: "secret" },
  { id: "prism", name: "Prism", color: "#e1bee7", rarity: "secret" },
  { id: "shadow", name: "Shadow", color: "#212121", rarity: "secret" },
  { id: "nova", name: "Nova", color: "#fff59d", rarity: "secret" },
  { id: "cyan", name: "Cyan", color: "#1abc9c", rarity: "secret", noJar: true },
  {
    id: "chime", name: "Chime", color: "#f4f6ff", rarity: "secret", noJar: true,
    swatch: "radial-gradient(circle at 27% 30%,#e53935 0 20%,transparent 21%),radial-gradient(circle at 72% 62%,#1e5eff 0 24%,transparent 25%),radial-gradient(circle at 30% 78%,#1e5eff 0 13%,transparent 14%),radial-gradient(circle at 76% 22%,#e53935 0 13%,transparent 14%),#f4f6ff",
  },
  {
    id: "firstcode", name: "First Code", color: "#0f6b3a", rarity: "secret", noJar: true,
    swatch: "repeating-linear-gradient(0deg,#00ff6a 0 2px,#052a14 2px 7px)",
  },
  {
    id: "cobclan", name: "Cob Clan Member", color: "#f6c944", rarity: "secret", noJar: true,
    swatch: "radial-gradient(circle at 30% 30%,#fff0a0 0 12%,transparent 13%),radial-gradient(circle at 70% 60%,#fff0a0 0 12%,transparent 13%),repeating-linear-gradient(0deg,#f6c944 0 6px,#d9a521 6px 8px),#f6c944",
  },
  {
    id: "glitch", name: "Glitch", color: "#5b4bdb", rarity: "secret",
    swatch: "linear-gradient(135deg,#00e5ff 0 33%,#5b4bdb 33% 66%,#ff2bd6 66%)",
  },
  {
    id: "quake", name: "Quake", color: "#a0703c", rarity: "secret",
    swatch: "linear-gradient(135deg,#6d4c41 0 45%,#ff8a1f 46% 55%,#a0703c 56%)",
  },
  {
    id: "bloom", name: "Bloom", color: "#ff80ab", rarity: "secret",
    swatch: "radial-gradient(circle at 50% 50%,#ffe082 0 14%,#fff0f5 15% 34%,#ff80ab 35% 62%,#ec407a 63%)",
  },
];

// Skins flagged noJar are never rolled by pickle jars (and are left out of the odds list).
// They are unlocked another way, e.g. by redeeming a code on the Codes page.

window.PP_JARS = [
  {
    id: "jar-gold",
    name: "Gold Pickle Jar",
    price: 100,
    desc: "Open for a random skin. Better odds than free, favours common & rare.",
    tier: "gold",
    color: "#e9b72c",
  },
  {
    id: "jar-diamond",
    name: "Diamond Pickle Jar",
    price: 200,
    desc: "Open for a random skin. Strong chance of rare and epic.",
    tier: "diamond",
    color: "#7fdbff",
  },
  {
    id: "jar-rainbow",
    name: "Rainbow Pickle Jar",
    price: 500,
    desc: "Open for a random skin. Best odds for legendary and mythic.",
    tier: "rainbow",
    color: "rainbow",
  },
];

// Drop weight tables by jar tier. Higher weight = more common for that jar.
window.PP_JAR_WEIGHTS = {
  // secret is ~0.5% overall on every jar
  gold:    { common: 54.7, rare: 30, epic: 12, legendary: 2.5, mythic: 0.5, secret: 0.5 },
  diamond: { common: 24.5, rare: 35, epic: 28, legendary: 10, mythic: 2, secret: 0.5 },
  rainbow: { common: 7.5,  rare: 18, epic: 32, legendary: 30, mythic: 12, secret: 0.5 },
};
