const modeTitle = document.querySelector("[data-mode-title]");
const backButton = document.querySelector("[data-explore-back]");
const randomButton = document.querySelector("[data-explore-random]");
const contextView = document.querySelector("[data-context-view]");
const contextTitle = document.querySelector("[data-context-title]");
const contextResults = document.querySelector("[data-context-results]");
const recordView = document.querySelector("[data-record-view]");
const recordTitle = document.querySelector("[data-record-title]");
const recordBody = document.querySelector("[data-record-body]");
const status = document.querySelector("[data-explore-status]");

let catalogRecords = [];
let catalogById = new Map();
let currentView = null;
const trail = [];

function fileNameFromPath(filePath) {
  const parts = filePath.split("/");
  return decodeURIComponent(parts.at(-1) || filePath).replace(/\.[^.]+$/, "");
}

function displayName(record) {
  return record.titulo || fileNameFromPath(record.archivo);
}

function hasDocumentViewer(record) {
  return Boolean(record.visualizacion?.hojear || record.visualizacion?.superponer);
}

function openDocumentViewer(record, mode) {
  const url = new URL("documento.html", window.location.href);
  url.searchParams.set("id", record.id);
  url.searchParams.set("origen", mode);
  window.location.assign(url);
}

function normalizedWord(value) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function parentRelation(record) {
  return record.relaciones?.find((relation) => relation.tipo === "parte_de");
}

function recordSummary(record) {
  const parts = [record.formato || "registro"];
  const relation = parentRelation(record);
  const parent = relation ? catalogById.get(relation.destino) : null;

  if (record.fecha) parts.push(record.fecha);
  if (parent) parts.push(`parte de ${displayName(parent)}`);

  return parts.join(" · ");
}

function recordsForWord(word) {
  const normalized = normalizedWord(word);

  return catalogRecords.filter((record) =>
    record.palabras?.some((candidate) => normalizedWord(candidate) === normalized),
  );
}

function relatedRecords(record) {
  const relatedIds = new Set();

  record.relaciones?.forEach((relation) => {
    if (catalogById.has(relation.destino)) relatedIds.add(relation.destino);
  });

  const recordWords = new Set((record.palabras || []).map(normalizedWord));

  catalogRecords.forEach((candidate) => {
    if (candidate.id === record.id) return;

    if (candidate.relaciones?.some((relation) => relation.destino === record.id)) {
      relatedIds.add(candidate.id);
    }

    if (
      recordWords.size &&
      candidate.palabras?.some((word) => recordWords.has(normalizedWord(word)))
    ) {
      relatedIds.add(candidate.id);
    }
  });

  return [...relatedIds]
    .map((id) => catalogById.get(id))
    .filter(Boolean);
}

function randomRecord() {
  return catalogRecords[Math.floor(Math.random() * catalogRecords.length)];
}

function randomCatalogWord() {
  const words = [
    ...new Map(
      catalogRecords
        .flatMap((record) => record.palabras || [])
        .map((word) => [normalizedWord(word), word]),
    ).values(),
  ];

  return words[Math.floor(Math.random() * words.length)] || "archivo";
}

function setUrl(view) {
  const url = new URL(window.location.href);
  url.search = "";
  url.searchParams.set("modo", view.mode);

  if (view.type === "word") url.searchParams.set("palabra", view.word);
  if (view.type === "record") url.searchParams.set("registro", view.id);

  window.history.replaceState(null, "", url);
}

function showOnly(view) {
  contextView.hidden = view !== "context";
  recordView.hidden = view !== "record";
}

function navigate(nextView, { track = true } = {}) {
  if (track && currentView) trail.push({ ...currentView });
  currentView = { ...nextView };
  renderCurrentView();
}

function createRecordButton(record) {
  const button = document.createElement("button");
  button.className = "explore-context__result";
  button.type = "button";

  const name = document.createElement("span");
  name.textContent = displayName(record);

  const summary = document.createElement("small");
  summary.textContent = recordSummary(record);

  button.append(name, summary);
  button.addEventListener("click", () => {
    if (hasDocumentViewer(record)) {
      openDocumentViewer(record, "deriva");
      return;
    }

    navigate({ type: "record", id: record.id, mode: "deriva" });
  });

  return button;
}

function renderWordView(view) {
  const records = recordsForWord(view.word);
  showOnly("context");
  contextTitle.textContent = view.word;
  contextResults.replaceChildren();

  if (!records.length) {
    const empty = document.createElement("p");
    empty.className = "explore-context__empty";
    empty.textContent = "No hay registros vinculados todavía.";
    contextResults.append(empty);
  } else {
    records.forEach((record) => contextResults.append(createRecordButton(record)));
  }

  status.textContent = `${records.length} ${records.length === 1 ? "registro vinculado" : "registros vinculados"}.`;
}

function createRelatedButton(record) {
  const button = document.createElement("button");
  button.className = "record-panel__related-entry";
  button.type = "button";

  const name = document.createElement("span");
  name.textContent = displayName(record);

  const summary = document.createElement("small");
  summary.textContent = recordSummary(record);

  button.append(name, summary);
  button.addEventListener("click", () => {
    if (hasDocumentViewer(record)) {
      openDocumentViewer(record, "deriva");
      return;
    }

    navigate({ type: "record", id: record.id, mode: "deriva" });
  });

  return button;
}

function appendRecordMedia(record) {
  if (record.formato === "experiencia") {
    const experienceLink = document.createElement("a");
    experienceLink.className = "record-panel__experience";
    experienceLink.href = record.archivo;
    experienceLink.textContent = `Entrar en ${displayName(record)}`;
    recordBody.append(experienceLink);
  }

  if (record.formato === "imagen") {
    const image = document.createElement("img");
    image.className = "record-panel__media";
    image.src = record.archivo;
    image.alt = record.titulo
      ? record.titulo
      : `Registro visual: ${displayName(record)}`;
    image.decoding = "async";
    recordBody.append(image);
  }
}

function appendRecordInformation(record) {
  const information = document.createElement("div");
  information.className = "record-panel__information";

  const technicalName = document.createElement("span");
  technicalName.className = "record-panel__filename";
  technicalName.textContent = fileNameFromPath(record.archivo);
  information.append(technicalName);

  const relation = parentRelation(record);
  const parent = relation ? catalogById.get(relation.destino) : null;

  if (parent) {
    const parentLink = document.createElement("a");
    parentLink.className = "record-panel__parent";
    parentLink.href = parent.archivo;
    parentLink.textContent = `Entrar en ${displayName(parent)}`;
    information.append(parentLink);
  }

  recordBody.append(information);
}

function appendRecordWords(record) {
  if (!record.palabras?.length) return;

  const section = document.createElement("section");
  section.className = "record-panel__section";

  const title = document.createElement("h2");
  title.textContent = "Continuar por palabras";

  const words = document.createElement("div");
  words.className = "record-panel__words";

  record.palabras.forEach((word) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = word;
    button.addEventListener("click", () => {
      navigate({ type: "word", word, mode: "deriva" });
    });
    words.append(button);
  });

  section.append(title, words);
  recordBody.append(section);
}

function appendRelatedRecords(record) {
  const related = relatedRecords(record);
  if (!related.length) return;

  const section = document.createElement("section");
  section.className = "record-panel__section";

  const title = document.createElement("h2");
  title.textContent = "Registros relacionados";

  const list = document.createElement("div");
  list.className = "record-panel__related";
  related.forEach((relatedRecord) => list.append(createRelatedButton(relatedRecord)));

  section.append(title, list);
  recordBody.append(section);
}

function renderRecordView(view) {
  const record = catalogById.get(view.id);

  if (!record) {
    navigate({ type: "word", word: randomCatalogWord(), mode: "deriva" }, { track: false });
    return;
  }

  if (hasDocumentViewer(record)) {
    openDocumentViewer(record, view.mode);
    return;
  }

  showOnly("record");
  recordTitle.textContent = displayName(record);
  recordBody.replaceChildren();

  appendRecordMedia(record);
  appendRecordInformation(record);
  appendRecordWords(record);
  appendRelatedRecords(record);

  status.textContent = view.mode === "aleatorio"
    ? `Encuentro aleatorio: ${displayName(record)}.`
    : `Registro: ${displayName(record)}.`;
}

function renderCurrentView() {
  const isRandom = currentView.mode === "aleatorio";
  document.body.dataset.mode = currentView.mode;
  modeTitle.textContent = isRandom ? "Aleatorio" : "Deriva";
  randomButton.hidden = !isRandom;
  backButton.hidden = trail.length === 0;
  setUrl(currentView);

  if (currentView.type === "word") renderWordView(currentView);
  if (currentView.type === "record") renderRecordView(currentView);

  window.scrollTo({ top: 0, behavior: "instant" });
}

function initialView() {
  const params = new URLSearchParams(window.location.search);
  const mode = params.get("modo") === "aleatorio" ? "aleatorio" : "deriva";
  const recordId = params.get("registro");
  const word = params.get("palabra");

  if (recordId && catalogById.has(recordId)) {
    return { type: "record", id: recordId, mode };
  }

  if (mode === "aleatorio") {
    return { type: "record", id: randomRecord().id, mode };
  }

  return { type: "word", word: word || randomCatalogWord(), mode };
}

async function loadCatalog() {
  try {
    const response = await fetch("contenido/materiales.json");
    if (!response.ok) throw new Error(`Catálogo no disponible: ${response.status}`);

    const records = await response.json();
    if (!Array.isArray(records) || !records.length) {
      throw new Error("El catálogo no contiene registros.");
    }

    catalogRecords = records;
    catalogById = new Map(records.map((record) => [record.id, record]));
    navigate(initialView(), { track: false });
  } catch {
    showOnly(null);
    modeTitle.textContent = "Explorar";
    status.textContent = "No se pudo cargar el catálogo.";
  }
}

backButton.addEventListener("click", () => {
  const previous = trail.pop();
  if (previous) navigate(previous, { track: false });
});

randomButton.addEventListener("click", () => {
  if (!catalogRecords.length) return;
  navigate({ type: "record", id: randomRecord().id, mode: "aleatorio" });
});

loadCatalog();
