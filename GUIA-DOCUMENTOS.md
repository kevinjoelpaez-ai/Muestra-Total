# Registrar documentos y bitácoras

El catálogo `contenido/materiales.json` es la única fuente de información. Para
incorporar un documento no hay que modificar `documento.js` ni crear una segunda
lista.

## Bitácoras en Libro 3D

El visor 3D real está reservado para PDFs marcados explícitamente con
`"libro3d": true`. Permite orbitar y acercar el libro, mover la vista y pasar las
páginas con los controles o arrastrando desde los bordes. No se habilita para
pinturas ni series de imágenes.

Muestra Total se publica como un sitio estático en GitHub Pages. No hay un
formulario web que guarde archivos nuevos: agregá el PDF al repositorio,
registralo en `contenido/materiales.json` y subí los cambios para publicarlo.

1. Guardá el archivo dentro del proyecto, por ejemplo en
   `contenido/documentos/bitacoras/bitacora-pintura.pdf`.
2. Añadí una entrada al catálogo:

```json
{
  "id": "bitacora-pintura",
  "titulo": "Bitácora de pintura",
  "archivo": "contenido/documentos/bitacoras/bitacora-pintura.pdf",
  "formato": "pdf",
  "fecha": "2026",
  "palabras": ["pintura", "bitácora", "proceso", "archivo"],
  "visualizacion": {
    "libro3d": true
  }
}
```

Las visualizaciones `hojear` y `superponer` siguen disponibles por separado.
Omití `libro3d` para los PDFs que no quieras presentar como libros.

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

## Elegir visualizaciones

- Hojear en 2D: `"hojear": true`.
- Componer capas: `"superponer": true`.
- Libro 3D: `"libro3d": true`, solo para entradas `formato: "pdf"`.
- Ninguna: omití `visualizacion`; el registro se abre con la vista normal del
  catálogo.

Los nuevos documentos aparecen en Índice, Deriva y Aleatorio mediante sus
metadatos habituales.
