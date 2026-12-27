const backButton = document.querySelector("[data-document-back]");
const documentTitle = document.querySelector("[data-document-title]");
const modeNavigation = document.querySelector("[data-document-modes]");
const modeButtons = [...document.querySelectorAll("[data-document-mode]")];
const reader = document.querySelector("[data-reader]");
const readerViewport = document.querySelector("[data-reader-viewport]");
const readerStage = document.querySelector("[data-reader-page-stage]");
const readerPage = document.querySelector("[data-reader-page]");
const previousButton = document.querySelector("[data-reader-previous]");
const nextButton = document.querySelector("[data-reader-next]");
const zoomOutButton = document.querySelector("[data-reader-zoom-out]");
const zoomResetButton = document.querySelector("[data-reader-zoom-reset]");
const zoomInButton = document.querySelector("[data-reader-zoom-in]");
const thumbnailsButton = document.querySelector("[data-reader-thumbnails]");
const thumbnailsPanel = document.querySelector("[data-reader-thumbnails-panel]");
const layersView = document.querySelector("[data-layers]");
const layersLibrary = document.querySelector("[data-layers-library]");
const layersWorkspace = document.querySelector("[data-layers-workspace]");
const layersHint = document.querySelector("[data-layers-hint]");
const layersStack = document.querySelector("[data-layers-stack]");
const layersReset = document.querySelector("[data-layers-reset]");
const layerControls = document.querySelector("[data-layer-controls]");
const layerSelected = document.querySelector("[data-layer-selected]");
const layerOpacity = document.querySelector("[data-layer-opacity]");
const layerBlend = document.querySelector("[data-layer-blend]");
const layerToggle = document.querySelector("[data-layer-toggle]");
const layerForward = document.querySelector("[data-layer-forward]");
const layerBackward = document.querySelector("[data-layer-backward]");
const layerRemove = document.querySelector("[data-layer-remove]");
const status = document.querySelector("[data-document-status]");

let catalogRecords = [];
let catalogById = new Map();
let record = null;
let pages = [];
let pdfjs = null;
let pdfDocument = null;
let activeRenderTask = null;
let renderSequence = 0;
let currentPageIndex = 0;
let zoom = 1;
let currentMode = null;
let thumbnailsCreated = false;
let layerCounter = 0;
let layers = [];
let selectedLayerId = null;
let layersInitialized = false;
const pageImageCache = new Map();
const generatedObjectUrls = [];

function fileNameFromPath(filePath = "") {
  const parts = filePath.split("/");
  return decodeURIComponent(parts.at(-1) || filePath).replace(/\.[^.]+$/, "");
}

function displayName(item) {
  return item.titulo || fileNameFromPath(item.archivo) || item.id;
}

function isPdfRecord(item) {
  return item.formato === "pdf" || item.archivo?.toLowerCase().endsWith(".pdf");
}

function enabledModes(item) {
  return [
    item.visualizacion?.hojear && "hojear",
    item.visualizacion?.superponer && "superponer",
  ].filter(Boolean);
}

function setStatus(message) {
  status.textContent = message;
}

function pageLabel(index) {
  return pages[index]?.title || `Página ${index + 1}`;
}

async function loadPdf(item) {
  pdfjs = await import("./vendor/pdfjs/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    "./vendor/pdfjs/pdf.worker.mjs",
    import.meta.url,
  ).href;

  const loadingTask = pdfjs.getDocument({
    url: item.archivo,
    cMapUrl: "./vendor/pdfjs/cmaps/",
    cMapPacked: true,
    standardFontDataUrl: "./vendor/pdfjs/standard_fonts/",
    wasmUrl: "./vendor/pdfjs/wasm/",
    iccUrl: "./vendor/pdfjs/iccs/",
  });

  pdfDocument = await loadingTask.promise;
  pages = Array.from({ length: pdfDocument.numPages }, (_, index) => ({
    kind: "pdf",
    pdfPageNumber: index + 1,
    title: `Página ${index + 1}`,
  }));
}

function resolveImagePages(item) {
  const references = item.paginas?.length ? item.paginas : [item.id];

  pages = references
    .map((reference, index) => {
      if (typeof reference === "string") {
        const referencedRecord = catalogById.get(reference);

        if (referencedRecord?.archivo) {
          return {
            kind: "image",
            src: referencedRecord.archivo,
            recordId: referencedRecord.id,
            title: referencedRecord.titulo || `Página ${index + 1}`,
          };
        }

        return {
          kind: "image",
          src: reference,
          title: `Página ${index + 1}`,
        };
      }

      const referencedRecord = reference.registro
        ? catalogById.get(reference.registro)
        : null;
      const source = referencedRecord?.archivo || reference.archivo;
      if (!source) return null;

      return {
        kind: "image",
        src: source,
        recordId: referencedRecord?.id,
        title: reference.titulo || referencedRecord?.titulo || `Página ${index + 1}`,
      };
    })
    .filter(Boolean);
}

async function preparePages(item) {
  if (isPdfRecord(item)) {
    await loadPdf(item);
  } else {
    resolveImagePages(item);
  }

  if (!pages.length) throw new Error("El registro no contiene páginas disponibles.");
}

function updateReaderControls() {
  readerPage.textContent = `${currentPageIndex + 1} / ${pages.length}`;
  previousButton.disabled = currentPageIndex === 0;
  nextButton.disabled = currentPageIndex === pages.length - 1;
  zoomResetButton.textContent = `${Math.round(zoom * 100)}%`;

  thumbnailsPanel.querySelectorAll("[data-thumbnail-index]").forEach((button) => {
    button.classList.toggle(
      "is-active",
      Number(button.dataset.thumbnailIndex) === currentPageIndex,
    );
  });
}

function createLoadingPage() {
  const loading = document.createElement("p");
  loading.className = "reader-page__loading";
  loading.textContent = "Preparando página…";
  return loading;
}

function createTurningSheet(direction) {
  const currentPage = readerStage.querySelector(
    ".reader-page__image, .reader-page__canvas",
  );
  if (!currentPage) return null;

  const bounds = currentPage.getBoundingClientRect();
  if (!bounds.width || !bounds.height) return null;

  const sheet = document.createElement("div");
  sheet.className = `reader-page__turning-sheet reader-page__turning-sheet--${direction}`;
  sheet.style.width = `${bounds.width}px`;
  sheet.style.height = `${bounds.height}px`;
  sheet.setAttribute("aria-hidden", "true");

  const front = document.createElement("div");
  front.className = "reader-page__turning-front";
  const snapshot = currentPage.cloneNode(false);
  snapshot.className = "reader-page__turning-media";
  snapshot.style.width = "100%";
  snapshot.style.height = "100%";

  if (currentPage instanceof HTMLCanvasElement) {
    snapshot.width = currentPage.width;
    snapshot.height = currentPage.height;
    const context = snapshot.getContext("2d");
    if (!context) throw new Error("No se pudo preparar la animación de página.");
    context.drawImage(currentPage, 0, 0);
  } else {
    snapshot.alt = "";
  }

  front.append(snapshot);
  sheet.append(front);
  return sheet;
}

function animatePageTurn(sheet) {
  if (!sheet) return;
  readerStage.append(sheet);
  sheet.addEventListener("animationend", () => sheet.remove(), { once: true });
  requestAnimationFrame(() => sheet.classList.add("is-turning"));
}

async function renderPdfPage(pageDescriptor, sequence) {
  const page = await pdfDocument.getPage(pageDescriptor.pdfPageNumber);
  if (sequence !== renderSequence) return;

  const baseViewport = page.getViewport({ scale: 1 });
  const availableWidth = Math.max(120, readerViewport.clientWidth - 32);
  const availableHeight = Math.max(120, readerViewport.clientHeight - 32);
  const fitScale = Math.min(
    availableWidth / baseViewport.width,
    availableHeight / baseViewport.height,
  );
  const cssScale = fitScale * zoom;
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  const renderViewport = page.getViewport({ scale: cssScale * pixelRatio });

  const canvas = document.createElement("canvas");
  canvas.className = "reader-page__canvas";
  canvas.width = Math.round(renderViewport.width);
  canvas.height = Math.round(renderViewport.height);
  canvas.style.width = `${renderViewport.width / pixelRatio}px`;
  canvas.style.height = `${renderViewport.height / pixelRatio}px`;

  readerStage.replaceChildren(canvas);
  activeRenderTask?.cancel();
  activeRenderTask = page.render({
    canvasContext: canvas.getContext("2d", { alpha: false }),
    viewport: renderViewport,
  });

  try {
    await activeRenderTask.promise;
  } catch (error) {
    if (error?.name !== "RenderingCancelledException") throw error;
  }
}

async function renderImagePage(pageDescriptor, sequence) {
  const image = new Image();
  image.className = "reader-page__image";
  image.alt = pageDescriptor.title;
  image.src = pageDescriptor.src;
  await image.decode();
  if (sequence !== renderSequence) return;

  const availableWidth = Math.max(120, readerViewport.clientWidth - 32);
  const availableHeight = Math.max(120, readerViewport.clientHeight - 32);
  const fitScale = Math.min(
    availableWidth / image.naturalWidth,
    availableHeight / image.naturalHeight,
  );
  const displayScale = fitScale * zoom;
  image.style.width = `${image.naturalWidth * displayScale}px`;
  image.style.height = `${image.naturalHeight * displayScale}px`;
  readerStage.replaceChildren(image);
}

async function renderReaderPage(turnDirection = null) {
  if (!pages.length || currentMode !== "hojear") return;
  const turningSheet = turnDirection
    ? createTurningSheet(turnDirection)
    : null;
  const sequence = ++renderSequence;
  readerStage.replaceChildren(createLoadingPage());
  updateReaderControls();
  setStatus(`${displayName(record)} · ${pageLabel(currentPageIndex)}`);

  try {
    const pageDescriptor = pages[currentPageIndex];
    if (pageDescriptor.kind === "pdf") {
      await renderPdfPage(pageDescriptor, sequence);
    } else {
      await renderImagePage(pageDescriptor, sequence);
    }
    if (sequence === renderSequence) animatePageTurn(turningSheet);
  } catch {
    if (sequence !== renderSequence) return;
    const error = document.createElement("p");
    error.className = "reader-page__loading";
    error.textContent = "No se pudo mostrar esta página.";
    readerStage.replaceChildren(error);
  }
}

function goToPage(index) {
  const nextIndex = Math.min(pages.length - 1, Math.max(0, index));
  if (nextIndex === currentPageIndex) return;
  const turnDirection =
    Math.abs(nextIndex - currentPageIndex) === 1
      ? nextIndex > currentPageIndex
        ? "next"
        : "previous"
      : null;
  currentPageIndex = nextIndex;
  readerViewport.scrollTo({ top: 0, left: 0 });
  renderReaderPage(turnDirection);
}

function setZoom(nextZoom) {
  zoom = Math.min(3, Math.max(0.5, nextZoom));
  renderReaderPage();
}

async function renderPdfThumbnail(index, preview) {
  const page = await pdfDocument.getPage(index + 1);
  const baseViewport = page.getViewport({ scale: 1 });
  const scale = 104 / baseViewport.width;
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(viewport.width);
  canvas.height = Math.round(viewport.height);
  preview.replaceChildren(canvas);
  await page.render({ canvasContext: canvas.getContext("2d"), viewport }).promise;
}

async function createThumbnails() {
  if (thumbnailsCreated) return;
  thumbnailsCreated = true;
  const pdfThumbnailJobs = [];

  pages.forEach((page, index) => {
    const button = document.createElement("button");
    button.className = "reader-thumbnail";
    button.type = "button";
    button.dataset.thumbnailIndex = String(index);
    button.setAttribute("aria-label", `Ir a la página ${index + 1}`);

    const preview = document.createElement("span");
    preview.className = "reader-thumbnail__preview";

    if (page.kind === "image") {
      const image = document.createElement("img");
      image.src = page.src;
      image.alt = "";
      image.loading = "lazy";
      preview.append(image);
    } else {
      pdfThumbnailJobs.push(() => renderPdfThumbnail(index, preview));
    }

    const number = document.createElement("span");
    number.className = "reader-thumbnail__number";
    number.textContent = String(index + 1);
    button.append(preview, number);
    button.addEventListener("click", () => goToPage(index));
    thumbnailsPanel.append(button);
  });

  updateReaderControls();

  for (const renderThumbnail of pdfThumbnailJobs) {
    await renderThumbnail();
  }
}

async function pageImageUrl(index) {
  if (pageImageCache.has(index)) return pageImageCache.get(index);
  const pageDescriptor = pages[index];

  if (pageDescriptor.kind === "image") {
    pageImageCache.set(index, pageDescriptor.src);
    return pageDescriptor.src;
  }

  const promise = (async () => {
    const page = await pdfDocument.getPage(pageDescriptor.pdfPageNumber);
    const baseViewport = page.getViewport({ scale: 1 });
    const scale = Math.min(1.6, 1600 / Math.max(baseViewport.width, baseViewport.height));
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    await page.render({ canvasContext: canvas.getContext("2d"), viewport }).promise;

    const blob = await new Promise((resolve, reject) => {
      canvas.toBlob((value) => (value ? resolve(value) : reject(new Error("Sin imagen"))), "image/png");
    });
    const url = URL.createObjectURL(blob);
    generatedObjectUrls.push(url);
    return url;
  })();

  pageImageCache.set(index, promise);
  return promise;
}

function selectedLayer() {
  return layers.find((layer) => layer.id === selectedLayerId) || null;
}

function updateLayerInspector() {
  const layer = selectedLayer();
  layerControls.hidden = !layer;

  if (!layer) return;
  layerSelected.textContent = pageLabel(layer.pageIndex);
  layerOpacity.value = String(Math.round(layer.opacity * 100));
  layerBlend.value = layer.blend;
  layerToggle.textContent = layer.visible ? "Ocultar" : "Mostrar";
}

function updateLayerLibrary() {
  const activePages = new Set(layers.map((layer) => layer.pageIndex));
  layersLibrary.querySelectorAll("[data-add-page]").forEach((button) => {
    const pageIndex = Number(button.dataset.addPage);
    const active = activePages.has(pageIndex);
    button.disabled = active;
    button.textContent = active ? "Añadida" : "Añadir";
  });
}

function selectLayer(layerId) {
  selectedLayerId = layerId;
  renderLayers();
}

function attachLayerDrag(element, layer) {
  element.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    selectedLayerId = layer.id;
    element.classList.add("is-selected");
    element.setPointerCapture(event.pointerId);
    const startX = event.clientX;
    const startY = event.clientY;
    const initialX = layer.x;
    const initialY = layer.y;

    const move = (moveEvent) => {
      const width = Math.max(1, layersWorkspace.clientWidth);
      const height = Math.max(1, layersWorkspace.clientHeight);
      layer.x = Math.min(95, Math.max(-45, initialX + ((moveEvent.clientX - startX) / width) * 100));
      layer.y = Math.min(95, Math.max(-45, initialY + ((moveEvent.clientY - startY) / height) * 100));
      element.style.left = `${layer.x}%`;
      element.style.top = `${layer.y}%`;
    };

    const stop = () => {
      element.removeEventListener("pointermove", move);
      element.removeEventListener("pointerup", stop);
      element.removeEventListener("pointercancel", stop);
      renderLayers();
    };

    element.addEventListener("pointermove", move);
    element.addEventListener("pointerup", stop);
    element.addEventListener("pointercancel", stop);
  });
}

function renderLayers() {
  layersWorkspace.querySelectorAll(".layer-sheet").forEach((element) => element.remove());
  layersHint.hidden = layers.length > 0;

  layers.forEach((layer, index) => {
    const element = document.createElement("div");
    element.className = "layer-sheet";
    element.classList.toggle("is-selected", layer.id === selectedLayerId);
    element.style.left = `${layer.x}%`;
    element.style.top = `${layer.y}%`;
    element.style.width = `${layer.width}%`;
    element.style.zIndex = String(index + 1);
    element.style.opacity = String(layer.opacity);
    element.style.mixBlendMode = layer.blend;
    element.hidden = !layer.visible;
    element.setAttribute("role", "button");
    element.setAttribute("aria-label", `${pageLabel(layer.pageIndex)}, capa movible`);

    const image = document.createElement("img");
    image.alt = pageLabel(layer.pageIndex);
    image.draggable = false;
    element.append(image);
    pageImageUrl(layer.pageIndex)
      .then((url) => {
        if (layers.some((candidate) => candidate.id === layer.id)) image.src = url;
      })
      .catch(() => {
        image.alt = "No se pudo preparar esta capa.";
      });

    element.addEventListener("click", () => selectLayer(layer.id));
    attachLayerDrag(element, layer);
    layersWorkspace.append(element);
  });

  layersStack.replaceChildren();
  [...layers].reverse().forEach((layer) => {
    const row = document.createElement("div");
    row.className = "layers-stack__entry";
    row.classList.toggle("is-active", layer.id === selectedLayerId);

    const select = document.createElement("button");
    select.type = "button";
    select.textContent = pageLabel(layer.pageIndex);
    select.addEventListener("click", () => selectLayer(layer.id));

    const visibility = document.createElement("button");
    visibility.type = "button";
    visibility.textContent = layer.visible ? "Visible" : "Oculta";
    visibility.addEventListener("click", () => {
      layer.visible = !layer.visible;
      renderLayers();
    });

    row.append(select, visibility);
    layersStack.append(row);
  });

  updateLayerLibrary();
  updateLayerInspector();
}

function addLayer(pageIndex, { initial = false } = {}) {
  if (layers.some((layer) => layer.pageIndex === pageIndex)) return;
  const offset = layers.length * 4;
  const layer = {
    id: `layer-${++layerCounter}`,
    pageIndex,
    x: initial ? 25 : 10 + (offset % 24),
    y: initial ? 8 : 10 + (offset % 20),
    width: 50,
    opacity: 1,
    blend: "normal",
    visible: true,
  };
  layers.push(layer);
  selectedLayerId = layer.id;
  renderLayers();
}

function resetLayers() {
  layers = [];
  selectedLayerId = null;
  if (pages.length) addLayer(0, { initial: true });
}

function createLayerLibrary() {
  layersLibrary.replaceChildren();
  pages.forEach((page, index) => {
    const entry = document.createElement("div");
    entry.className = "layers-library__entry";

    const label = document.createElement("span");
    label.textContent = page.title;

    const add = document.createElement("button");
    add.type = "button";
    add.dataset.addPage = String(index);
    add.textContent = "Añadir";
    add.addEventListener("click", () => addLayer(index));
    entry.append(label, add);
    layersLibrary.append(entry);
  });
}

function switchMode(nextMode) {
  const available = enabledModes(record);
  if (!available.includes(nextMode)) return;
  currentMode = nextMode;
  reader.hidden = nextMode !== "hojear";
  layersView.hidden = nextMode !== "superponer";

  modeButtons.forEach((button) => {
    const active = button.dataset.documentMode === nextMode;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", String(active));
  });

  const url = new URL(window.location.href);
  url.searchParams.set("vista", nextMode);
  window.history.replaceState(null, "", url);

  if (nextMode === "hojear") {
    requestAnimationFrame(renderReaderPage);
  } else {
    if (!layersInitialized) {
      createLayerLibrary();
      layersInitialized = true;
      requestAnimationFrame(resetLayers);
    } else {
      requestAnimationFrame(renderLayers);
    }
    setStatus(`${displayName(record)} · composición por capas`);
  }
}

function moveSelectedLayer(direction) {
  const index = layers.findIndex((layer) => layer.id === selectedLayerId);
  if (index < 0) return;
  const target = Math.min(layers.length - 1, Math.max(0, index + direction));
  if (target === index) return;
  [layers[index], layers[target]] = [layers[target], layers[index]];
  renderLayers();
}

async function loadDocument() {
  try {
    const params = new URLSearchParams(window.location.search);
    const recordId = params.get("id");
    if (!recordId) throw new Error("Falta el identificador del documento.");

    const response = await fetch("contenido/materiales.json");
    if (!response.ok) throw new Error("No se pudo abrir el catálogo.");
    catalogRecords = await response.json();
    catalogById = new Map(catalogRecords.map((item) => [item.id, item]));
    record = catalogById.get(recordId);

    if (!record || !enabledModes(record).length) {
      throw new Error("Este registro no tiene un visualizador habilitado.");
    }

    documentTitle.textContent = displayName(record);
    document.title = `${displayName(record)} — Muestra Total`;
    setStatus("Preparando páginas…");
    await preparePages(record);

    const available = enabledModes(record);
    modeNavigation.hidden = available.length < 2;
    modeButtons.forEach((button) => {
      button.hidden = !available.includes(button.dataset.documentMode);
    });

    const requestedMode = params.get("vista");
    switchMode(available.includes(requestedMode) ? requestedMode : available[0]);
  } catch (error) {
    documentTitle.textContent = "Documento no disponible";
    modeNavigation.hidden = true;
    reader.hidden = true;
    layersView.hidden = true;
    setStatus(error.message || "No se pudo cargar el documento.");
  }
}

previousButton.addEventListener("click", () => goToPage(currentPageIndex - 1));
nextButton.addEventListener("click", () => goToPage(currentPageIndex + 1));
zoomOutButton.addEventListener("click", () => setZoom(zoom - 0.25));
zoomResetButton.addEventListener("click", () => setZoom(1));
zoomInButton.addEventListener("click", () => setZoom(zoom + 0.25));

thumbnailsButton.addEventListener("click", async () => {
  thumbnailsPanel.hidden = !thumbnailsPanel.hidden;
  thumbnailsButton.classList.toggle("is-active", !thumbnailsPanel.hidden);
  if (!thumbnailsPanel.hidden) await createThumbnails();
});

let swipeStart = null;
readerViewport.addEventListener("pointerdown", (event) => {
  if (event.pointerType === "touch" && zoom === 1) {
    swipeStart = { x: event.clientX, y: event.clientY };
  }
});
readerViewport.addEventListener("pointerup", (event) => {
  if (!swipeStart) return;
  const deltaX = event.clientX - swipeStart.x;
  const deltaY = event.clientY - swipeStart.y;
  swipeStart = null;
  if (Math.abs(deltaX) < 55 || Math.abs(deltaX) < Math.abs(deltaY)) return;
  goToPage(currentPageIndex + (deltaX < 0 ? 1 : -1));
});

modeButtons.forEach((button) => {
  button.addEventListener("click", () => switchMode(button.dataset.documentMode));
});

backButton.addEventListener("click", () => {
  let sameOriginReferrer = false;
  try {
    sameOriginReferrer = Boolean(document.referrer) && new URL(document.referrer).origin === window.location.origin;
  } catch {
    sameOriginReferrer = false;
  }

  if (sameOriginReferrer) window.history.back();
  else window.location.assign("./");
});

layersReset.addEventListener("click", resetLayers);
layerOpacity.addEventListener("input", () => {
  const layer = selectedLayer();
  if (!layer) return;
  layer.opacity = Number(layerOpacity.value) / 100;
  renderLayers();
});
layerBlend.addEventListener("change", () => {
  const layer = selectedLayer();
  if (!layer) return;
  layer.blend = layerBlend.value;
  renderLayers();
});
layerToggle.addEventListener("click", () => {
  const layer = selectedLayer();
  if (!layer) return;
  layer.visible = !layer.visible;
  renderLayers();
});
layerForward.addEventListener("click", () => moveSelectedLayer(1));
layerBackward.addEventListener("click", () => moveSelectedLayer(-1));
layerRemove.addEventListener("click", () => {
  layers = layers.filter((layer) => layer.id !== selectedLayerId);
  selectedLayerId = layers.at(-1)?.id || null;
  renderLayers();
});

window.addEventListener("keydown", (event) => {
  if (event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement) return;
  if (currentMode !== "hojear") return;
  if (event.key === "ArrowLeft") goToPage(currentPageIndex - 1);
  if (event.key === "ArrowRight") goToPage(currentPageIndex + 1);
  if (event.key === "+" || event.key === "=") setZoom(zoom + 0.25);
  if (event.key === "-") setZoom(zoom - 0.25);
});

let resizeFrame;
window.addEventListener("resize", () => {
  cancelAnimationFrame(resizeFrame);
  resizeFrame = requestAnimationFrame(() => {
    if (currentMode === "hojear") renderReaderPage();
  });
});

window.addEventListener("pagehide", () => {
  generatedObjectUrls.forEach((url) => URL.revokeObjectURL(url));
});

loadDocument();
