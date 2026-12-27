# Registrar documentos con Hojear y Superponer capas

El catálogo `contenido/materiales.json` es la única fuente de información. Para
incorporar un documento no hay que modificar `documento.js` ni crear una segunda
lista.

## Visor Libro 3D

Los registros con `"visualizacion": { "hojear": true }` se abren como un libro:
los botones, las flechas del teclado y los gestos táctiles pasan las páginas con
un efecto 3D. El visor admite PDFs y series de imágenes; en una serie, el orden
de `paginas` es el orden del libro.

Muestra Total se publica como un sitio estático en GitHub Pages. No hay un
formulario web que guarde archivos nuevos: agregá los PDFs o imágenes al
repositorio, registralos en `contenido/materiales.json` y subí los cambios para
publicarlos.

## PDF

1. Guardá el archivo dentro del proyecto, por ejemplo en
   `contenido/documentos/bitacora-pintura.pdf`.
2. Añadí una entrada al catálogo:

```json
{
  "id": "bitacora-pintura",
  "titulo": "Bitácora de pintura",
  "archivo": "contenido/documentos/bitacora-pintura.pdf",
  "formato": "pdf",
  "fecha": "2026",
  "palabras": ["pintura", "bitácora", "proceso", "archivo"],
  "visualizacion": {
    "hojear": true,
    "superponer": true
  }
}
```

## Serie formada por imágenes del catálogo

Registrá primero cada imagen como un material normal. Después creá una entrada
de serie que las referencie por sus IDs:

```json
{
  "id": "serie-cuaderno-2026",
  "titulo": "Cuaderno 2026",
  "archivo": "contenido/media/2026/cuaderno/",
  "formato": "serie",
  "paginas": [
    "cuaderno-2026-01",
    "cuaderno-2026-02",
    "cuaderno-2026-03"
  ],
  "palabras": ["cuaderno", "dibujo", "proceso"],
  "visualizacion": {
    "hojear": true,
    "superponer": false
  }
}
```

`paginas` determina el orden. Referenciar IDs evita duplicar rutas y mantiene
cada imagen disponible individualmente en Muestra Total.

## Elegir modos

- Solo Hojear: `"hojear": true, "superponer": false`.
- Solo Superponer: `"hojear": false, "superponer": true`.
- Ambos: los dos valores en `true`; el visor muestra el selector interno.
- Ninguno: omití `visualizacion`; el registro se abre con la vista normal del
  catálogo.

Los visitantes nunca pueden subir archivos. Los nuevos documentos aparecen en
Índice, Deriva y Aleatorio mediante sus metadatos habituales.
