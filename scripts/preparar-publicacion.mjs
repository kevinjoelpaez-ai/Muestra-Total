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
  "documento.html",
  "styles.css",
  "script.js",
  "explorar.js",
  "documento.js",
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

const pdfjsSource = path.join(projectDirectory, "node_modules", "pdfjs-dist");
const pdfjsDestination = path.join(outputDirectory, "vendor", "pdfjs");

if (!existsSync(pdfjsSource)) {
  throw new Error("Falta PDF.js. Ejecutá npm install antes de preparar la publicación.");
}

await mkdir(pdfjsDestination, { recursive: true });
await cp(
  path.join(pdfjsSource, "build", "pdf.min.mjs"),
  path.join(pdfjsDestination, "pdf.mjs"),
);
await cp(
  path.join(pdfjsSource, "build", "pdf.worker.min.mjs"),
  path.join(pdfjsDestination, "pdf.worker.mjs"),
);

for (const directory of ["cmaps", "standard_fonts", "wasm", "iccs"]) {
  await cp(path.join(pdfjsSource, directory), path.join(pdfjsDestination, directory), {
    recursive: true,
  });
}

console.log("Publicación preparada en dist/");
