import { cp, mkdir, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const projectDirectory = path.resolve(scriptDirectory, "..");
const outputDirectory = path.join(projectDirectory, "dist");

if (
  path.dirname(outputDirectory) !== projectDirectory ||
  path.basename(outputDirectory) !== "dist"
) {
  throw new Error("La carpeta de salida no es segura.");
}

const publicFiles = ["index.html", "styles.css", "script.js"];
const publicDirectories = ["contenido", "assets"];

await rm(outputDirectory, { recursive: true, force: true });
await mkdir(outputDirectory, { recursive: true });

for (const file of publicFiles) {
  await cp(path.join(projectDirectory, file), path.join(outputDirectory, file));
}

for (const directory of publicDirectories) {
  await cp(path.join(projectDirectory, directory), path.join(outputDirectory, directory), {
    recursive: true,
  });
}

console.log("Publicación preparada en dist/");
