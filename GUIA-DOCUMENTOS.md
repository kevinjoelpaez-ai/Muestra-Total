# Registrar documentos con Hojear y Superponer capas

El catálogo `contenido/materiales.json` es la única fuente de información. Para
incorporar un documento no hay que modificar `documento.js` ni crear una segunda
lista.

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
