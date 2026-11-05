const driftField = document.querySelector(".drift-field");
const driftWords = [...document.querySelectorAll(".drift-word")];
const contextEntry = document.querySelector("[data-context-entry]");
const contextWord = document.querySelector("[data-context-word]");
const contextResults = document.querySelector("[data-context-results]");
const driftStatus = document.querySelector("[data-drift-status]");
const indexDialog = document.querySelector("[data-index-dialog]");
const indexList = document.querySelector("[data-index-list]");
const indexNote = document.querySelector("[data-index-note]");
const recordDialog = document.querySelector("[data-record-dialog]");
const recordTitle = document.querySelector("[data-record-title]");
const recordBody = document.querySelector("[data-record-body]");
const recordBack = document.querySelector("[data-record-back]");
const recordRandom = document.querySelector("[data-random-next]");
const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

let lastFrame = performance.now();
let animationFrame;
let catalogRecords = [];
let catalogById = new Map();
let recordTrail = [];
let currentRecordId = null;
let randomModeActive = false;

const wordStates = driftWords.map((element, index) => ({
  element,
  x: 0,
  y: 0,
  vx: (index % 2 === 0 ? 1 : -1) * (16 + (index % 3) * 3.2),
  vy: (index % 3 === 0 ? -1 : 1) * (10 + (index % 4) * 2.4),
  paused: false,
}));

function placeWordsFromSeeds() {
  const bounds = driftField.getBoundingClientRect();

  wordStates.forEach((state) => {
    const width = state.element.offsetWidth;
    const height = state.element.offsetHeight;
    const seedX = Number(state.element.dataset.x) / 100;
    const seedY = Number(state.element.dataset.y) / 100;

    state.x = Math.min(bounds.width - width, Math.max(0, bounds.width * seedX));
    state.y = Math.min(bounds.height - height, Math.max(0, bounds.height * seedY));
    drawWord(state);
  });
}

function drawWord(state) {
  state.element.style.transform = `translate3d(${state.x}px, ${state.y}px, 0)`;
}

function animateWords(time) {
  const delta = Math.min((time - lastFrame) / 1000, 0.05);
  const motionScale = prefersReducedMotion.matches ? 0.28 : 1;
  const bounds = driftField.getBoundingClientRect();
  lastFrame = time;

  wordStates.forEach((state) => {
    if (!state.paused) {
      state.x += state.vx * delta * motionScale;
      state.y += state.vy * delta * motionScale;
    }

    const maxX = Math.max(0, bounds.width - state.element.offsetWidth);
    const maxY = Math.max(0, bounds.height - state.element.offsetHeight);

    if (state.x <= 0 || state.x >= maxX) {
      state.vx *= -1;
      state.x = Math.min(maxX, Math.max(0, state.x));
    }

    if (state.y <= 0 || state.y >= maxY) {
      state.vy *= -1;
      state.y = Math.min(maxY, Math.max(0, state.y));
    }

    drawWord(state);
  });

  animationFrame = requestAnimationFrame(animateWords);
}

function updateMotionPreference() {
  cancelAnimationFrame(animationFrame);
  lastFrame = performance.now();
  animationFrame = requestAnimationFrame(animateWords);
}

function selectContext(word) {
  driftWords.forEach((element) => {
    element.setAttribute("aria-pressed", String(element === word));
  });

  contextWord.textContent = word.textContent;
  renderContextResults(word.textContent);
  contextEntry.hidden = false;
  driftStatus.textContent = `Exploración contextual iniciada desde “${word.textContent}”.`;
}

function clearContext() {
  driftWords.forEach((element) => element.setAttribute("aria-pressed", "false"));
  contextResults.replaceChildren();
  contextEntry.hidden = true;
  driftStatus.textContent = "";
}

function beginDrift() {
  clearContext();

  wordStates.forEach((state) => {
    state.vx = (Math.random() - 0.5) * 44;
    state.vy = (Math.random() - 0.5) * 34;

    if (Math.abs(state.vx) < 12) state.vx = state.vx < 0 ? -12 : 12;
    if (Math.abs(state.vy) < 8) state.vy = state.vy < 0 ? -8 : 8;
  });

  const nextWord = driftWords[Math.floor(Math.random() * driftWords.length)];
  selectContext(nextWord);
  nextWord.focus({ preventScroll: true });
  driftStatus.textContent = `La deriva comienza cerca de “${nextWord.textContent}”.`;
}

function openRandomRecord({ start = false } = {}) {
  if (!catalogRecords.length) {
    driftStatus.textContent = "El catálogo todavía se está cargando.";
    return;
  }

  clearContext();
  if (indexDialog.open) indexDialog.close();

  if (start) {
    if (recordDialog.open) recordDialog.close();
    recordTrail = [];
    currentRecordId = null;
  }

  const record = catalogRecords[Math.floor(Math.random() * catalogRecords.length)];
  openRecord(record, { track: !start, mode: "random" });
  driftStatus.textContent = `Encuentro aleatorio: “${displayName(record)}”.`;
}

function fileNameFromPath(filePath) {
  const parts = filePath.split("/");
  return decodeURIComponent(parts.at(-1) || filePath).replace(/\.[^.]+$/, "");
}

function displayName(record) {
  return record.titulo || fileNameFromPath(record.archivo);
}

function normalizedWord(value) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function recordsForWord(word) {
  const normalized = normalizedWord(word);

  return catalogRecords.filter((record) =>
    record.palabras?.some((candidate) => normalizedWord(candidate) === normalized),
  );
}

function renderContextResults(word) {
  contextResults.replaceChildren();
  const records = recordsForWord(word);

  if (!records.length) {
    const empty = document.createElement("p");
    empty.className = "context-entry__empty";
    empty.textContent = catalogRecords.length
      ? "No hay registros vinculados todavía."
      : "Cargando catálogo…";
    contextResults.append(empty);
    return;
  }

  records.forEach((record) => {
    const button = document.createElement("button");
    button.className = "context-entry__result";
    button.type = "button";

    const name = document.createElement("span");
    name.textContent = displayName(record);

    const summary = document.createElement("small");
    summary.textContent = recordSummary(record);

    button.append(name, summary);
    button.addEventListener("click", () => {
      clearContext();
      openRecord(record, { mode: "drift" });
    });
    contextResults.append(button);
  });
}

function parentRelation(record) {
  return record.relaciones?.find((relation) => relation.tipo === "parte_de");
}

function groupName(record) {
  if (record.formato === "experiencia") return "Experiencias";

  const relation = parentRelation(record);
  const parent = relation ? catalogById.get(relation.destino) : null;

  if (parent) return `Materiales de ${displayName(parent)}`;
  return "Archivo";
}

function recordSummary(record) {
  const parts = [record.formato || "registro"];
  const relation = parentRelation(record);
  const parent = relation ? catalogById.get(relation.destino) : null;

  if (record.fecha) parts.push(record.fecha);
  if (parent) parts.push(`parte de ${displayName(parent)}`);

  return parts.join(" · ");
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

function createRelatedButton(record) {
  const button = document.createElement("button");
  button.className = "record-panel__related-entry";
  button.type = "button";

  const name = document.createElement("span");
  name.textContent = displayName(record);

  const summary = document.createElement("small");
  summary.textContent = recordSummary(record);

  button.append(name, summary);
  button.addEventListener("click", () => openRecord(record, { mode: "drift" }));
  return button;
}

function openRecord(record, { track = true, mode } = {}) {
  if (mode) randomModeActive = mode === "random";

  if (recordDialog.open && currentRecordId && currentRecordId !== record.id && track) {
    recordTrail.push(currentRecordId);
  } else if (!recordDialog.open && track) {
    recordTrail = [];
  }

  currentRecordId = record.id;
  recordBack.hidden = recordTrail.length === 0;
  recordRandom.hidden = !randomModeActive;
  recordTitle.textContent = displayName(record);
  recordBody.replaceChildren();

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

  if (record.palabras?.length) {
    const wordsSection = document.createElement("section");
    wordsSection.className = "record-panel__section";

    const wordsTitle = document.createElement("h3");
    wordsTitle.textContent = "Continuar por palabras";

    const words = document.createElement("div");
    words.className = "record-panel__words";

    record.palabras.forEach((word) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = word;
      button.addEventListener("click", () => {
        recordDialog.close();
        const driftWord = driftWords.find(
          (candidate) => normalizedWord(candidate.textContent) === normalizedWord(word),
        );

        if (driftWord) {
          selectContext(driftWord);
          driftWord.focus({ preventScroll: true });
        }
      });
      words.append(button);
    });

    wordsSection.append(wordsTitle, words);
    recordBody.append(wordsSection);
  }

  const related = relatedRecords(record);

  if (related.length) {
    const relatedSection = document.createElement("section");
    relatedSection.className = "record-panel__section";

    const relatedTitle = document.createElement("h3");
    relatedTitle.textContent = "Registros relacionados";

    const relatedList = document.createElement("div");
    relatedList.className = "record-panel__related";
    related.forEach((relatedRecord) => {
      relatedList.append(createRelatedButton(relatedRecord));
    });

    relatedSection.append(relatedTitle, relatedList);
    recordBody.append(relatedSection);
  }

  if (!recordDialog.open) recordDialog.showModal();
}

function createIndexEntry(record) {
  const item = document.createElement("li");
  const control = document.createElement(
    record.formato === "experiencia" ? "a" : "button",
  );

  if (control instanceof HTMLAnchorElement) {
    control.href = record.archivo;
    control.className = "index-link";
  } else {
    control.type = "button";
    control.addEventListener("click", () => {
      indexDialog.close();
      openRecord(record, { mode: "index" });
    });
  }

  const name = document.createElement("span");
  name.textContent = displayName(record);

  const summary = document.createElement("small");
  summary.textContent = recordSummary(record);

  control.append(name, summary);
  item.append(control);
  return item;
}

function renderIndex(records) {
  catalogRecords = records;
  catalogById = new Map(records.map((record) => [record.id, record]));
  const groups = new Map();

  records.forEach((record) => {
    const name = groupName(record);
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name).push(record);
  });

  indexList.replaceChildren();

  groups.forEach((groupRecords, name) => {
    const headingItem = document.createElement("li");
    headingItem.className = "index-list__group";

    const heading = document.createElement("h3");
    heading.textContent = name;
    headingItem.append(heading);
    indexList.append(headingItem);

    groupRecords.forEach((record) => {
      indexList.append(createIndexEntry(record));
    });
  });

  indexNote.textContent = `${records.length} registros disponibles.`;

  if (!contextEntry.hidden && contextWord.textContent) {
    renderContextResults(contextWord.textContent);
  }
}

async function loadCatalog() {
  try {
    const response = await fetch("contenido/materiales.json");
    if (!response.ok) throw new Error(`Catálogo no disponible: ${response.status}`);

    const records = await response.json();
    if (!Array.isArray(records)) throw new Error("El catálogo no contiene una lista.");

    renderIndex(records);
  } catch {
    indexNote.textContent = "No se pudo cargar el catálogo completo.";
  }
}

wordStates.forEach((state) => {
  state.element.setAttribute("aria-pressed", "false");

  state.element.addEventListener("pointerenter", () => {
    state.paused = true;
  });

  state.element.addEventListener("pointerleave", () => {
    state.paused = false;
  });

  state.element.addEventListener("focus", () => {
    state.paused = true;
  });

  state.element.addEventListener("blur", () => {
    state.paused = false;
  });

  state.element.addEventListener("click", () => {
    selectContext(state.element);
  });
});

document.querySelector("[data-close-context]").addEventListener("click", clearContext);
document.querySelector("[data-start-drift]").addEventListener("click", beginDrift);
document.querySelector("[data-random-record]").addEventListener("click", () => {
  openRandomRecord({ start: true });
});

document.querySelector("[data-open-index]").addEventListener("click", () => {
  indexDialog.showModal();
});

document.querySelector("[data-close-index]").addEventListener("click", () => {
  indexDialog.close();
});

document.querySelectorAll("[data-index-entry]").forEach((entry) => {
  entry.addEventListener("click", (event) => {
    indexDialog.close();
    const matchingWord = driftWords.find(
      (word) => word.textContent.trim() === event.currentTarget.dataset.indexEntry,
    );

    if (matchingWord) {
      selectContext(matchingWord);
      matchingWord.focus({ preventScroll: true });
    }
  });
});

document.querySelector("[data-close-record]").addEventListener("click", () => {
  recordDialog.close();
});

recordBack.addEventListener("click", () => {
  const previousId = recordTrail.pop();
  const previousRecord = previousId ? catalogById.get(previousId) : null;

  if (previousRecord) openRecord(previousRecord, { track: false });
  recordBack.hidden = recordTrail.length === 0;
});

recordRandom.addEventListener("click", () => {
  openRandomRecord();
});

indexDialog.addEventListener("click", (event) => {
  if (event.target === indexDialog) indexDialog.close();
});

recordDialog.addEventListener("click", (event) => {
  if (event.target === recordDialog) recordDialog.close();
});

recordDialog.addEventListener("close", () => {
  currentRecordId = null;
  recordTrail = [];
  randomModeActive = false;
  recordBack.hidden = true;
  recordRandom.hidden = true;
});

window.addEventListener("resize", placeWordsFromSeeds);
prefersReducedMotion.addEventListener("change", updateMotionPreference);

placeWordsFromSeeds();
updateMotionPreference();
loadCatalog();
