const { cpSync, mkdirSync } = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const output = path.join(root, "dist");
const publicPaths = [
  "index.html",
  "robots.txt",
  "sitemap.xml",
  "googlea0d496c898a1a9ad.html",
  "script.js",
  "style.css",
  "indflixs-logo.png",
  "indflixs-logo.jpg",
  "settings-icon.png",
  "v-logo-transparent.png",
  "company logo.png",
  "flags",
  "avtar",
  "new logo",
  "uploads/indflixs-entertainment-intro-web.mp4",
  "uploads/vglopixs-logo-optimized.mp4",
  "uploads/thumbnails/vglopixs-logo-optimized.jpg",
  "uploads/thumbnails/logo video 1 10 sec (1).jpg",
  "logo video 1 10 sec (1).mp4",
];

for (const relativePath of publicPaths) {
  const target = path.join(output, relativePath);
  mkdirSync(path.dirname(target), { recursive: true });
  cpSync(path.join(root, relativePath), target, { recursive: true });
}
