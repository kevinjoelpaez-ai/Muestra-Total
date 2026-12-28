import * as THREE from "three";
import { OrbitControls } from "./vendor/three/OrbitControls.js";

const PAGE_WIDTH = 4.2;
const PAGE_HEIGHT = 5.94;
const PAGE_TEXTURE_WIDTH = 980;
const PAGE_TEXTURE_HEIGHT = 1386;
const PAGE_TURN_DURATION = 850;

export async function createBook3DViewer({ canvas, pdfDocument, onPageChange, onError }) {
  if (!canvas || !pdfDocument?.numPages) {
    throw new Error("No se pudo preparar el PDF para el visor tridimensional.");
  }

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
    });
  } catch {
    throw new Error(
      "No se pudo iniciar WebGL. Probá con un navegador que tenga aceleración 3D habilitada.",
    );
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#080807");

  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
  camera.position.set(0, 0.2, 15);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 0, 0);
  controls.enableDamping = true;
  controls.dampingFactor = 0.075;
  controls.enablePan = true;
  controls.screenSpacePanning = true;
  controls.minDistance = 8;
  controls.maxDistance = 26;
  controls.minPolarAngle = 0.08;
  controls.maxPolarAngle = Math.PI - 0.08;
  controls.update();

  scene.add(new THREE.AmbientLight(0xffffff, 1.7));
  const keyLight = new THREE.DirectionalLight(0xffedcf, 2.5);
  keyLight.position.set(-4, 8, 12);
  scene.add(keyLight);

  const book = new THREE.Group();
  scene.add(book);

  const coverMaterial = new THREE.MeshStandardMaterial({
    color: 0x49221d,
    roughness: 0.78,
    metalness: 0.02,
  });
  const pageBlockMaterial = new THREE.MeshStandardMaterial({
    color: 0xeee9dc,
    roughness: 0.95,
  });

  function addBox(geometry, material, x, y, z) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    book.add(mesh);
    return mesh;
  }

  function createPaperTexture() {
    const paper = document.createElement("canvas");
    paper.width = PAGE_TEXTURE_WIDTH;
    paper.height = PAGE_TEXTURE_HEIGHT;
    const context = paper.getContext("2d");
    if (!context) throw new Error("No se pudo preparar una página del libro.");
    context.fillStyle = "#f8f6f0";
    context.fillRect(0, 0, paper.width, paper.height);

    const texture = new THREE.CanvasTexture(paper);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
    return texture;
  }

  const blankTexture = createPaperTexture();
  const textureCache = new Map();
  const textureJobs = new Map();

  function createCover(x) {
    const coverFaceMaterial = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.78,
      metalness: 0.02,
      map: blankTexture,
    });
    const cover = new THREE.Mesh(
      new THREE.BoxGeometry(PAGE_WIDTH + 0.2, PAGE_HEIGHT + 0.22, 0.16),
      [
        coverMaterial,
        coverMaterial,
        coverMaterial,
        coverMaterial,
        coverFaceMaterial,
        coverFaceMaterial,
      ],
    );
    cover.position.set(x, 0, -0.25);
    book.add(cover);
    return coverFaceMaterial;
  }

  const backCoverMaterial = createCover(-PAGE_WIDTH / 2);
  const frontCoverMaterial = createCover(PAGE_WIDTH / 2);

  for (const x of [-PAGE_WIDTH / 2, PAGE_WIDTH / 2]) {
    addBox(
      new THREE.BoxGeometry(PAGE_WIDTH - 0.08, PAGE_HEIGHT - 0.08, 0.14),
      pageBlockMaterial,
      x,
      0,
      -0.09,
    );
  }

  addBox(
    new THREE.BoxGeometry(0.24, PAGE_HEIGHT + 0.22, 0.19),
    coverMaterial,
    0,
    0,
    -0.23,
  );

  async function renderPdfTexture(pageNumber) {
    const pdfPage = await pdfDocument.getPage(pageNumber);
    const baseViewport = pdfPage.getViewport({ scale: 1 });
    const scale = Math.min(
      PAGE_TEXTURE_WIDTH / baseViewport.width,
      PAGE_TEXTURE_HEIGHT / baseViewport.height,
    );
    const viewport = pdfPage.getViewport({ scale });
    const renderedPage = document.createElement("canvas");
    renderedPage.width = Math.ceil(viewport.width);
    renderedPage.height = Math.ceil(viewport.height);
    const renderContext = renderedPage.getContext("2d", { alpha: false });
    if (!renderContext) throw new Error(`No se pudo renderizar la página ${pageNumber}.`);

    renderContext.fillStyle = "#f8f6f0";
    renderContext.fillRect(0, 0, renderedPage.width, renderedPage.height);
    await pdfPage.render({
      canvasContext: renderContext,
      viewport,
      background: "#f8f6f0",
    }).promise;

    const pageCanvas = document.createElement("canvas");
    pageCanvas.width = PAGE_TEXTURE_WIDTH;
    pageCanvas.height = PAGE_TEXTURE_HEIGHT;
    const pageContext = pageCanvas.getContext("2d", { alpha: false });
    if (!pageContext) throw new Error(`No se pudo preparar la página ${pageNumber}.`);

    pageContext.fillStyle = "#f8f6f0";
    pageContext.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
    pageContext.drawImage(
      renderedPage,
      (pageCanvas.width - renderedPage.width) / 2,
      (pageCanvas.height - renderedPage.height) / 2,
    );
    renderedPage.width = 0;
    renderedPage.height = 0;

    const texture = new THREE.CanvasTexture(pageCanvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
    return texture;
  }

  async function getPageTexture(pageNumber) {
    if (!pageNumber || pageNumber > pdfDocument.numPages) return blankTexture;
    if (textureCache.has(pageNumber)) return textureCache.get(pageNumber);
    if (textureJobs.has(pageNumber)) return textureJobs.get(pageNumber);

    const job = renderPdfTexture(pageNumber);
    textureJobs.set(pageNumber, job);
    try {
      const texture = await job;
      textureCache.set(pageNumber, texture);
      return texture;
    } finally {
      textureJobs.delete(pageNumber);
    }
  }

  function pruneTextureCache() {
    const keep = new Set([
      1,
      pdfDocument.numPages,
      currentPage - 2,
      currentPage - 1,
      currentPage,
      currentPage + 1,
    ]);

    for (const [pageNumber, texture] of textureCache) {
      if (keep.has(pageNumber)) continue;
      texture.dispose();
      textureCache.delete(pageNumber);
    }
  }

  function createStaticPage(x) {
    const material = new THREE.MeshBasicMaterial({
      map: blankTexture,
      side: THREE.DoubleSide,
    });
    const page = new THREE.Mesh(
      new THREE.PlaneGeometry(PAGE_WIDTH, PAGE_HEIGHT),
      material,
    );
    page.position.set(x, 0, 0.01);
    book.add(page);
    return page;
  }

  function setPageTexture(page, texture) {
    page.material.map = texture;
    page.material.needsUpdate = true;
  }

  const leftPage = createStaticPage(-PAGE_WIDTH / 2);
  const rightPage = createStaticPage(PAGE_WIDTH / 2);
  let currentPage = 1;
  let active = true;
  let busy = false;
  let disposed = false;
  let activeTurn = null;
  let frameHandle = null;

  function deformPage(geometry, basePositions, progress, direction) {
    const positions = geometry.attributes.position;
    const values = positions.array;
    const curl = Math.sin(Math.PI * progress) * 0.24;

    for (let index = 0; index < values.length; index += 3) {
      const horizontal =
        (direction === "next" ? basePositions[index] : -basePositions[index]) /
        PAGE_WIDTH;
      values[index + 2] =
        basePositions[index + 2] + Math.sin(Math.PI * horizontal) * curl;
    }

    positions.needsUpdate = true;
    geometry.computeVertexNormals();
  }

  function createTurningLeaf(frontTexture, backTexture, direction) {
    const group = new THREE.Group();
    group.position.set(0, 0, 0.035);
    book.add(group);

    const frontGeometry = new THREE.PlaneGeometry(PAGE_WIDTH, PAGE_HEIGHT, 32, 2);
    const backGeometry = frontGeometry.clone();
    const pageOffset = direction === "next" ? PAGE_WIDTH / 2 : -PAGE_WIDTH / 2;
    frontGeometry.translate(pageOffset, 0, 0);
    backGeometry.translate(pageOffset, 0, 0);
    backGeometry.translate(0, 0, -0.012);
    const backIndices = backGeometry.index.array;
    for (let index = 0; index < backIndices.length; index += 3) {
      const secondIndex = backIndices[index + 1];
      backIndices[index + 1] = backIndices[index + 2];
      backIndices[index + 2] = secondIndex;
    }
    backGeometry.index.needsUpdate = true;
    const backUvs = backGeometry.attributes.uv;
    for (let index = 0; index < backUvs.count; index += 1) {
      backUvs.setX(index, 1 - backUvs.getX(index));
    }
    backUvs.needsUpdate = true;
    backGeometry.computeVertexNormals();
    const frontBase = Float32Array.from(frontGeometry.attributes.position.array);
    const backBase = Float32Array.from(backGeometry.attributes.position.array);

    const frontMaterial = new THREE.MeshBasicMaterial({
      map: frontTexture,
      side: THREE.FrontSide,
    });
    const backMaterial = new THREE.MeshBasicMaterial({
      map: backTexture,
      side: THREE.FrontSide,
    });

    const front = new THREE.Mesh(frontGeometry, frontMaterial);
    const back = new THREE.Mesh(backGeometry, backMaterial);
    group.add(front, back);

    return {
      group,
      frontGeometry,
      backGeometry,
      frontBase,
      backBase,
      frontMaterial,
      backMaterial,
    };
  }

  function disposeTurningLeaf(leaf) {
    book.remove(leaf.group);
    leaf.frontGeometry.dispose();
    leaf.backGeometry.dispose();
    leaf.frontMaterial.dispose();
    leaf.backMaterial.dispose();
  }

  function finishTurn() {
    if (!activeTurn) return;
    const turn = activeTurn;
    activeTurn = null;

    if (turn.direction === "next") {
      setPageTexture(leftPage, turn.targetLeftTexture);
    } else {
      setPageTexture(rightPage, turn.targetRightTexture);
    }

    currentPage = turn.targetPage;
    disposeTurningLeaf(turn.leaf);
    busy = false;
    controls.enabled = active;
    onPageChange(currentPage, pdfDocument.numPages, false);
    pruneTextureCache();
    turn.resolve();
  }

  async function turn(direction) {
    if (busy || disposed || !active) return;
    if (direction === "next" && currentPage >= pdfDocument.numPages) return;
    if (direction === "previous" && currentPage <= 1) return;

    busy = true;
    controls.enabled = false;
    onPageChange(currentPage, pdfDocument.numPages, true);

    const targetPage = currentPage + (direction === "next" ? 2 : -2);
    const targetLeftNumber = targetPage > 1 ? targetPage - 1 : null;
    const movingFrontNumber =
      direction === "next" ? currentPage : currentPage - 1;
    const movingBackNumber =
      direction === "next" ? currentPage + 1 : currentPage - 2;
    let leaf = null;

    try {
      const [
        targetLeftTexture,
        targetRightTexture,
        movingFrontTexture,
        movingBackTexture,
      ] = await Promise.all([
        getPageTexture(targetLeftNumber),
        getPageTexture(targetPage),
        getPageTexture(movingFrontNumber),
        getPageTexture(movingBackNumber),
      ]);

      if (!active || disposed) {
        busy = false;
        controls.enabled = active;
        onPageChange(currentPage, pdfDocument.numPages, false);
        return;
      }

      if (direction === "next") {
        setPageTexture(rightPage, targetRightTexture);
      } else {
        setPageTexture(leftPage, targetLeftTexture);
      }

      leaf = createTurningLeaf(movingFrontTexture, movingBackTexture, direction);
      const turnPromise = new Promise((resolve) => {
        activeTurn = {
          direction,
          targetPage,
          targetLeftTexture,
          targetRightTexture,
          leaf,
          startedAt: performance.now(),
          resolve,
        };
      });
      return await turnPromise;
    } catch (error) {
      if (leaf) disposeTurningLeaf(leaf);
      activeTurn = null;
      busy = false;
      controls.enabled = active;
      onPageChange(currentPage, pdfDocument.numPages, false);
      throw error;
    }
  }

  function resize() {
    const bounds = canvas.parentElement.getBoundingClientRect();
    const width = Math.floor(bounds.width);
    const height = Math.floor(bounds.height);
    if (!width || !height) return;

    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  function renderFrame(now) {
    if (!active || disposed) return;
    if (activeTurn) {
      const elapsed = now - activeTurn.startedAt;
      const progress = Math.min(1, elapsed / PAGE_TURN_DURATION);
      const eased = progress * progress * (3 - 2 * progress);
      const direction = activeTurn.direction === "next" ? -1 : 1;
      activeTurn.leaf.group.rotation.y = direction * Math.PI * eased;
      deformPage(
        activeTurn.leaf.frontGeometry,
        activeTurn.leaf.frontBase,
        progress,
        activeTurn.direction,
      );
      deformPage(
        activeTurn.leaf.backGeometry,
        activeTurn.leaf.backBase,
        progress,
        activeTurn.direction,
      );
      if (progress === 1) finishTurn();
    }

    controls.update();
    renderer.render(scene, camera);
    frameHandle = requestAnimationFrame(renderFrame);
  }

  function setActive(nextActive) {
    active = nextActive;
    if (!active) {
      if (activeTurn) finishTurn();
      controls.enabled = false;
      if (frameHandle !== null) cancelAnimationFrame(frameHandle);
      frameHandle = null;
      return;
    }

    controls.enabled = !busy;
    resize();
    if (frameHandle === null) frameHandle = requestAnimationFrame(renderFrame);
  }

  function resetView() {
    controls.reset();
  }

  function handlePointerDown(event) {
    if (event.button !== 0 || busy) return;
    const bounds = canvas.getBoundingClientRect();
    const relativeX = (event.clientX - bounds.left) / bounds.width;
    const direction =
      relativeX < 0.24
        ? "previous"
        : relativeX > 0.76
          ? "next"
          : null;
    if (!direction) return;
    if (direction === "previous" && currentPage <= 1) return;
    if (direction === "next" && currentPage >= pdfDocument.numPages) return;

    controls.enabled = false;
    canvas.setPointerCapture(event.pointerId);
    canvas.dataset.turnDirection = direction;
    canvas.dataset.turnStartX = String(event.clientX);
  }

  function handlePointerUp(event) {
    const direction = canvas.dataset.turnDirection;
    if (!direction) return;
    const startX = Number(canvas.dataset.turnStartX);
    delete canvas.dataset.turnDirection;
    delete canvas.dataset.turnStartX;
    controls.enabled = active && !busy;

    const distance = event.clientX - startX;
    const movedTowardSpine =
      direction === "next" ? distance < 18 : distance > -18;
    if (movedTowardSpine) {
      void turn(direction).catch((error) => onError(error));
    }
  }

  function handlePointerCancel() {
    delete canvas.dataset.turnDirection;
    delete canvas.dataset.turnStartX;
    controls.enabled = active && !busy;
  }

  canvas.addEventListener("pointerdown", handlePointerDown, true);
  canvas.addEventListener("pointerup", handlePointerUp, true);
  canvas.addEventListener("pointercancel", handlePointerCancel, true);
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(canvas.parentElement);

  const firstTexture = await getPageTexture(1);
  const lastTexture = await getPageTexture(pdfDocument.numPages);
  frontCoverMaterial.map = firstTexture;
  frontCoverMaterial.needsUpdate = true;
  backCoverMaterial.map = lastTexture;
  backCoverMaterial.needsUpdate = true;
  setPageTexture(rightPage, firstTexture);
  onPageChange(currentPage, pdfDocument.numPages, false);
  resize();
  setActive(true);

  return {
    turn,
    resetView,
    resize,
    setActive,
    dispose() {
      if (disposed) return;
      disposed = true;
      setActive(false);
      resizeObserver.disconnect();
      canvas.removeEventListener("pointerdown", handlePointerDown, true);
      canvas.removeEventListener("pointerup", handlePointerUp, true);
      canvas.removeEventListener("pointercancel", handlePointerCancel, true);
      controls.dispose();
      book.traverse((object) => {
        if (object.geometry) object.geometry.dispose();
        if (object.material) {
          const materials = Array.isArray(object.material)
            ? object.material
            : [object.material];
          materials.forEach((material) => material.dispose());
        }
      });
      textureCache.forEach((texture) => texture.dispose());
      textureCache.clear();
      blankTexture.dispose();
      renderer.dispose();
    },
  };
}
