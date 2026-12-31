const { cpSync, mkdirSync, rmSync } = require("node:fs");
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
  "cinema",
  "flags",
  "avtar",
  "uploads/indflixs-logo-video.mp4",
  "uploads/indflixs-logo-video-360p.mp4",
  "uploads/indflixs-logo-portrait.mp4",
  "uploads/indflixs-intro-en.vtt",
];

rmSync(output, { recursive: true, force: true });

for (const relativePath of publicPaths) {
  const target = path.join(output, relativePath);
  mkdirSync(path.dirname(target), { recursive: true });
  cpSync(path.join(root, relativePath), target, { recursive: true });
}
