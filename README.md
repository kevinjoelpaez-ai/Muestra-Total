# Muestra Total

Sitio estático para reunir y recorrer materiales, proyectos y registros. No usa
un servidor ni una base de datos: el catálogo está en `contenido/materiales.json`
y los archivos se guardan dentro del proyecto.

## Estructura

- `index.html`: portada.
- `explorar.html` y `explorar.js`: recorridos por el catálogo.
- `documento.html` y `documento.js`: lectura y composición de documentos; el modo
  Libro 3D se activa solo para PDFs marcados en el catálogo.
- `contenido/materiales.json`: datos de cada material y sus rutas.
- `contenido/` y `assets/`: archivos que se publican.
- `Vuelta por el universo/`: proyecto interactivo incluido en el sitio.
- `scripts/preparar-publicacion.mjs`: arma la carpeta `dist/`.
- `GUIA-DOCUMENTOS.md`: pasos para sumar documentos y series.

## Preparar una publicación

Instalá las dependencias y generá el sitio:

```bash
npm ci
npm run build
```

El comando vuelve a crear `dist/` desde los archivos fuente. GitHub Pages publica
esa carpeta mediante el workflow `.github/workflows/pages.yml`.

## GitHub Pages

1. Creá un repositorio en GitHub y subí la rama `main` con los archivos del
   proyecto.
2. En **Settings → Pages**, elegí **GitHub Actions** como fuente de publicación.
3. Cada cambio que llegue a `main` compila el sitio y publica `dist/`. También
   podés iniciar la publicación manualmente desde **Actions**.

La dirección queda en el resumen de la ejecución del workflow; en un repositorio
de proyecto suele tener la forma `https://usuario.github.io/repositorio/`.
GitHub Pages deja el sitio accesible públicamente. Revisá los materiales que
incluís antes de publicar.
