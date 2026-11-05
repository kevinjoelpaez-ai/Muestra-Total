import { cp, mkdir, rm } from "node:fs/promises";
import { existsSync } from "node:fs";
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

const publicFiles = [
  "index.html",
  "explorar.html",
  "styles.css",
  "script.js",
  "explorar.js",
];
const publicDirectories = ["contenido", "assets"];
const publicProjects = [
  {
    source: "Vuelta por el universo",
    destination: path.join("proyectos", "vuelta-por-el-universo"),
  },
];

await rm(outputDirectory, { recursive: true, force: true });
await mkdir(outputDirectory, { recursive: true });

for (const file of publicFiles) {
  await cp(path.join(projectDirectory, file), path.join(outputDirectory, file));
}

for (const directory of publicDirectories) {
  const sourceDirectory = path.join(projectDirectory, directory);

  if (!existsSync(sourceDirectory)) continue;

  await cp(sourceDirectory, path.join(outputDirectory, directory), {
    recursive: true,
  });
}

for (const project of publicProjects) {
  await cp(
    path.join(projectDirectory, project.source),
    path.join(outputDirectory, project.destination),
    { recursive: true },
  );
}

console.log("Publicación preparada en dist/");
