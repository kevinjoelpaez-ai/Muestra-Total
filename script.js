const driftField = document.querySelector(".drift-field");
const driftWords = [...document.querySelectorAll(".drift-word")];
const contextEntry = document.querySelector("[data-context-entry]");
const contextWord = document.querySelector("[data-context-word]");
const driftStatus = document.querySelector("[data-drift-status]");
const indexDialog = document.querySelector("[data-index-dialog]");
const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

let lastFrame = performance.now();
let animationFrame;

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
  contextEntry.hidden = false;
  driftStatus.textContent = `Exploración contextual iniciada desde “${word.textContent}”.`;
}

function clearContext() {
  driftWords.forEach((element) => element.setAttribute("aria-pressed", "false"));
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
  nextWord.focus({ preventScroll: true });
  driftStatus.textContent = `La deriva comienza cerca de “${nextWord.textContent}”.`;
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
    if (state.element.dataset.projectUrl) {
      window.location.assign(state.element.dataset.projectUrl);
      return;
    }

    selectContext(state.element);
  });
});

document.querySelector("[data-close-context]").addEventListener("click", clearContext);
document.querySelector("[data-start-drift]").addEventListener("click", beginDrift);

document.querySelector("[data-open-index]").addEventListener("click", () => {
  indexDialog.showModal();
});

document.querySelector("[data-close-index]").addEventListener("click", () => {
  indexDialog.close();
});

document.querySelector("[data-index-entry]").addEventListener("click", (event) => {
  indexDialog.close();
  const matchingWord = driftWords.find(
    (word) => word.textContent.trim() === event.currentTarget.dataset.indexEntry,
  );

  if (matchingWord) {
    selectContext(matchingWord);
    matchingWord.focus({ preventScroll: true });
  }
});

indexDialog.addEventListener("click", (event) => {
  if (event.target === indexDialog) indexDialog.close();
});

window.addEventListener("resize", placeWordsFromSeeds);
prefersReducedMotion.addEventListener("change", updateMotionPreference);

placeWordsFromSeeds();
updateMotionPreference();
