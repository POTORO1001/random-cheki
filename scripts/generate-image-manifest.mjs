import { readdir, writeFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";

const imageDirectoryUrl = new URL("../img/", import.meta.url);
const imageDirectory = fileURLToPath(imageDirectoryUrl);
const supportedExtensions = new Set([".avif", ".gif", ".jpg", ".jpeg", ".png", ".webp"]);

const entries = await readdir(imageDirectory, { withFileTypes: true });
const images = entries
  .filter((entry) => entry.isFile() && supportedExtensions.has(extname(entry.name).toLowerCase()))
  .map((entry) => entry.name)
  .sort((left, right) => left.localeCompare(right, "ja", { numeric: true }));

await writeFile(
  join(imageDirectory, "images.json"),
  `${JSON.stringify({ images }, null, 2)}\n`,
  "utf8"
);

console.log(`${images.length}件の画像を img/images.json に登録しました。`);
