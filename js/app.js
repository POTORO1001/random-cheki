const REPOSITORY = "POTORO1001/random-cheki";
const BRANCH = "main";
const SUPPORTED_IMAGE = /\.(avif|gif|jpe?g|png|webp)$/i;

const elements = {
  drawButton: document.querySelector("#drawButton"),
  buttonLabel: document.querySelector("#buttonLabel"),
  imageCount: document.querySelector("#imageCount"),
  polaroid: document.querySelector("#polaroid"),
  photoA: document.querySelector("#photoA"),
  photoB: document.querySelector("#photoB"),
  emptyState: document.querySelector("#emptyState"),
  emptyTitle: document.querySelector("#emptyTitle"),
  emptyCopy: document.querySelector("#emptyCopy"),
  rollingOverlay: document.querySelector("#rollingOverlay"),
  resultKicker: document.querySelector("#resultKicker"),
  resultTitle: document.querySelector("#resultTitle"),
  filmNumber: document.querySelector("#filmNumber"),
  statusChip: document.querySelector("#statusChip"),
  statusText: document.querySelector("#statusText"),
  flash: document.querySelector("#flash"),
  particles: document.querySelector("#particles"),
  drumrollSound: document.querySelector("#drumrollSound"),
  revealSound: document.querySelector("#revealSound")
};

let chekiList = [];
let isDrawing = false;
let lastWinnerPath = null;
let activePhoto = elements.photoA;
let inactivePhoto = elements.photoB;

function setStatus(type, text) {
  elements.statusChip.className = `status-chip is-${type}`;
  elements.statusText.textContent = text;
}

function normalizeManifest(data) {
  const entries = Array.isArray(data) ? data : data.images;
  if (!Array.isArray(entries)) return [];

  return entries
    .map((entry) => typeof entry === "string" ? { path: entry } : entry)
    .filter((entry) => entry?.path && SUPPORTED_IMAGE.test(entry.path))
    .map((entry) => ({
      path: entry.path.startsWith("img/") ? entry.path : `img/${entry.path}`,
      name: entry.name || entry.path.split("/").pop()
    }));
}

async function loadLocalManifest() {
  const response = await fetch("img/images.json", { cache: "no-store" });
  if (!response.ok) throw new Error("ローカル画像一覧がありません");
  return normalizeManifest(await response.json());
}

async function loadGithubImages() {
  const endpoint = `https://api.github.com/repos/${REPOSITORY}/contents/img?ref=${BRANCH}`;
  const response = await fetch(endpoint, {
    headers: { Accept: "application/vnd.github+json" },
    cache: "no-store"
  });

  if (response.status === 404) return [];
  if (!response.ok) throw new Error(`GitHub API: ${response.status}`);

  const files = await response.json();
  return files
    .filter((file) => file.type === "file" && SUPPORTED_IMAGE.test(file.name))
    .map((file) => ({ path: file.path, name: file.name }));
}

async function discoverImages() {
  const isGithubPages = location.hostname.endsWith("github.io");
  const loaders = isGithubPages
    ? [loadGithubImages, loadLocalManifest]
    : [loadLocalManifest, loadGithubImages];

  let lastError;
  for (const loader of loaders) {
    try {
      return await loader();
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError;
}

function preloadImages(items) {
  items.forEach(({ path }) => {
    const image = new Image();
    image.src = path;
  });
}

function showEmptyCollection() {
  elements.imageCount.textContent = "全0種";
  elements.emptyTitle.textContent = "チェキを追加してください";
  elements.emptyCopy.textContent = "imgフォルダに画像を入れると、自動で抽選対象になります。";
  elements.resultKicker.textContent = "NO PHOTOS YET";
  elements.resultTitle.textContent = "画像を待っています";
  setStatus("error", "画像がありません");
}

async function initialize() {
  try {
    chekiList = await discoverImages();
    elements.imageCount.textContent = `全${chekiList.length}種`;

    if (!chekiList.length) {
      showEmptyCollection();
      return;
    }

    preloadImages(chekiList);
    elements.emptyTitle.textContent = "準備できました";
    elements.emptyCopy.textContent = `${chekiList.length}枚の中から、今日の一枚を選びます。`;
    elements.resultKicker.textContent = "READY WHEN YOU ARE";
    elements.resultTitle.textContent = "シャッターを押してね";
    elements.filmNumber.textContent = `— / ${String(chekiList.length).padStart(2, "0")}`;
    elements.drawButton.disabled = false;
    setStatus("ready", "準備完了");
  } catch (error) {
    console.error("画像一覧を読み込めませんでした。", error);
    elements.imageCount.textContent = "読込エラー";
    elements.emptyTitle.textContent = "画像を読み込めませんでした";
    elements.emptyCopy.textContent = "通信状態を確認して、ページを再読み込みしてください。";
    elements.resultKicker.textContent = "CONNECTION ERROR";
    elements.resultTitle.textContent = "再読み込みしてください";
    setStatus("error", "読み込みエラー");
  }
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function randomItem(items) {
  return items[Math.floor(Math.random() * items.length)];
}

function showImage(item) {
  inactivePhoto.src = item.path;
  inactivePhoto.alt = `抽選チェキ ${item.name}`;
  inactivePhoto.classList.add("is-visible");
  activePhoto.classList.remove("is-visible");
  [activePhoto, inactivePhoto] = [inactivePhoto, activePhoto];
}

function playAudio(audio, { loop = false } = {}) {
  if (!audio) return;
  audio.pause();
  audio.currentTime = 0;
  audio.loop = loop;
  audio.play().catch(() => {});
}

function stopAudio(audio) {
  if (!audio) return;
  audio.pause();
  audio.currentTime = 0;
}

function triggerCelebration() {
  elements.flash.classList.remove("is-active");
  void elements.flash.offsetWidth;
  elements.flash.classList.add("is-active");
  elements.particles.replaceChildren();

  for (let index = 0; index < 18; index += 1) {
    const particle = document.createElement("i");
    particle.className = "particle";
    const angle = Math.random() * Math.PI * 2;
    const distance = 55 + Math.random() * 110;
    particle.style.left = `${46 + Math.random() * 8}%`;
    particle.style.top = `${46 + Math.random() * 8}%`;
    particle.style.setProperty("--x", `${Math.cos(angle) * distance}px`);
    particle.style.setProperty("--y", `${Math.sin(angle) * distance}px`);
    particle.style.animationDelay = `${Math.random() * .12}s`;
    elements.particles.appendChild(particle);
  }
}

async function draw() {
  if (isDrawing || !chekiList.length) return;

  isDrawing = true;
  elements.drawButton.disabled = true;
  elements.buttonLabel.textContent = "選んでいます…";
  elements.emptyState.style.display = "none";
  elements.rollingOverlay.classList.add("is-active");
  elements.polaroid.classList.remove("is-revealing");
  elements.polaroid.classList.add("is-rolling");
  elements.resultKicker.textContent = "FINDING YOUR MOMENT";
  elements.resultTitle.textContent = "今日の一枚を選んでいます";
  setStatus("rolling", "抽選中");
  playAudio(elements.drumrollSound, { loop: true });

  let previousPath;
  for (let frame = 0; frame < 26; frame += 1) {
    let preview;
    do {
      preview = randomItem(chekiList);
    } while (chekiList.length > 1 && preview.path === previousPath);
    previousPath = preview.path;
    showImage(preview);
    await wait(frame < 14 ? 75 : frame < 22 ? 130 : 230);
  }

  const candidates = chekiList.length > 1
    ? chekiList.filter((item) => item.path !== lastWinnerPath)
    : chekiList;
  const winner = randomItem(candidates);
  showImage(winner);
  lastWinnerPath = winner.path;

  stopAudio(elements.drumrollSound);
  playAudio(elements.revealSound);
  elements.rollingOverlay.classList.remove("is-active");
  elements.polaroid.classList.remove("is-rolling");
  elements.polaroid.classList.add("is-revealing");
  elements.resultKicker.textContent = "YOUR CHEKI IS HERE";
  elements.resultTitle.textContent = "今日の一枚はこちら！";
  elements.filmNumber.textContent = `${String(chekiList.indexOf(winner) + 1).padStart(2, "0")} / ${String(chekiList.length).padStart(2, "0")}`;
  setStatus("ready", "抽選完了");
  triggerCelebration();

  await wait(700);
  elements.buttonLabel.textContent = "もう一度ひく";
  elements.drawButton.disabled = false;
  isDrawing = false;
}

elements.drawButton.addEventListener("click", draw);
initialize();
