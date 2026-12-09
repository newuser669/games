"use strict";
/* gamesinclass.
   Loads data/games.json once, then renders cards in batches so the page
   never builds the whole library in the DOM at once. Cover images use
   native lazy loading. No third-party requests of any kind. */

const BATCH_SIZE = 48;

const grid = document.getElementById("game-grid");
const loadMoreBtn = document.getElementById("load-more");
const noResultsEl = document.getElementById("no-results");
const searchInput = document.getElementById("search");

let allGames = [];
let filtered = [];
let shown = 0;

function cardFor(game) {
  const a = document.createElement("a");
  a.className = "card";
  a.href = game.path;

  if (game.cover) {
    const img = document.createElement("img");
    img.className = "cover";
    img.src = game.cover;
    img.alt = "";
    img.loading = "lazy";
    img.decoding = "async";
    img.addEventListener("error", () => {
      const fallback = document.createElement("div");
      fallback.className = "cover cover-fallback";
      fallback.textContent = game.name;
      img.replaceWith(fallback);
    });
    a.appendChild(img);
  } else {
    const fallback = document.createElement("div");
    fallback.className = "cover cover-fallback";
    fallback.textContent = game.name;
    a.appendChild(fallback);
  }

  const title = document.createElement("h3");
  title.textContent = game.name;
  a.appendChild(title);
  return a;
}

function renderBatch() {
  const next = filtered.slice(shown, shown + BATCH_SIZE);
  const fragment = document.createDocumentFragment();
  for (const game of next) fragment.appendChild(cardFor(game));
  grid.appendChild(fragment);
  shown += next.length;
  loadMoreBtn.hidden = shown >= filtered.length;
  noResultsEl.hidden = filtered.length !== 0;
}

function applyFilter() {
  const q = searchInput.value.trim().toLowerCase();
  filtered = q
    ? allGames.filter((g) => g.name.toLowerCase().includes(q))
    : allGames.slice();
  shown = 0;
  grid.textContent = "";
  renderBatch();
}

let searchTimer = null;
searchInput.addEventListener("input", () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(applyFilter, 120);
});
loadMoreBtn.addEventListener("click", renderBatch);

/* Auto-load the next batch when the button scrolls into view, too. */
if ("IntersectionObserver" in window) {
  const observer = new IntersectionObserver((entries) => {
    if (entries.some((e) => e.isIntersecting) && !loadMoreBtn.hidden) {
      renderBatch();
    }
  });
  observer.observe(loadMoreBtn);
}

/* On computers (fine pointer — mouse/trackpad), focus the search box on
   load so typing filters instantly. Skipped on touch devices, where
   autofocus would pop the keyboard open uninvited. */
if (window.matchMedia("(pointer: fine)").matches) {
  searchInput.focus({ preventScroll: true });
}

/* Load-in intro release: the inline script in index.html parked the logo
   centre-screen before first paint; glide it home now (~0.65s,
   transform-only) while the rest of the page fades in. */
if (window.__introArmed) {
  clearTimeout(window.__introFallback);
  const logo = document.querySelector(".logo");
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      document.body.classList.add("intro-on");
      logo.style.transition = "transform 0.65s cubic-bezier(0.22, 0.9, 0.26, 1)";
      logo.style.transform = "";
      setTimeout(() => {
        document.body.classList.remove("intro", "intro-on");
        logo.style.transition = "";
      }, 950);
    });
  });
}

/* Background: the 404 page's pipes, tuned for a page people linger on —
   about half the pipes, capped near 30fps, and the animation freezes
   after 18s, leaving a static backdrop at zero ongoing cost. Browsers
   pause requestAnimationFrame in hidden tabs on their own.
   prefers-reduced-motion gets a single still frame instead. */
(function background() {
  const canvas = document.getElementById("bg-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const reduceMotion = window
    .matchMedia("(prefers-reduced-motion: reduce)")
    .matches;
  const PIPE_COUNT = 26;
  const RUN_MS = 18000;

  class Pipe {
    constructor() {
      this.reset();
    }
    reset() {
      this.x = Math.random() * canvas.width;
      this.y = Math.random() * canvas.height;
      this.z = 0;
      this.direction = Math.floor(Math.random() * 6);
      this.color = `hsl(${Math.random() * 360}, 50%, 50%)`;
      this.length = 0;
      this.maxLength = Math.random() * 50 + 50;
      this.size = Math.random() * 10 + 5;
    }
    update() {
      const speed = 2;
      switch (this.direction) {
        case 0: this.x += speed; break;
        case 1: this.x -= speed; break;
        case 2: this.y += speed; break;
        case 3: this.y -= speed; break;
        case 4: this.z += speed; break;
        case 5: this.z -= speed; break;
      }
      this.length += speed;
      if (
        this.length > this.maxLength ||
        this.x < 0 || this.x > canvas.width ||
        this.y < 0 || this.y > canvas.height
      ) {
        this.reset();
      }
    }
    draw() {
      const perspective = 1000;
      const scale = perspective / (perspective + this.z);
      ctx.beginPath();
      ctx.strokeStyle = this.color;
      ctx.lineWidth = this.size * scale;
      ctx.lineCap = "round";
      const startX = this.x * scale;
      const startY = this.y * scale;
      let endX = startX;
      let endY = startY;
      switch (this.direction) {
        case 0: endX = (this.x - this.length) * scale; break;
        case 1: endX = (this.x + this.length) * scale; break;
        case 2: endY = (this.y - this.length) * scale; break;
        case 3: endY = (this.y + this.length) * scale; break;
      }
      ctx.moveTo(startX, startY);
      ctx.lineTo(endX, endY);
      ctx.stroke();
    }
  }

  let pipes = [];
  let frozen = false;

  function paint(step) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#0e1116";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.globalAlpha = 0.18;
    for (const pipe of pipes) {
      if (step) pipe.update();
      pipe.draw();
    }
    ctx.globalAlpha = 1;
  }

  function sizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    pipes = Array.from({ length: PIPE_COUNT }, () => new Pipe());
    if (frozen || reduceMotion) {
      for (let i = 0; i < 45; i++) paint(true); /* build up a still tangle */
      paint(false);
    }
  }

  window.addEventListener("resize", sizeCanvas);
  sizeCanvas();

  if (reduceMotion) return;

  let start = 0;
  let last = 0;
  function frame(ts) {
    if (!start) start = ts;
    if (ts - start >= RUN_MS) {
      frozen = true;
      paint(true); /* one last frame, then stop for good */
      return;
    }
    requestAnimationFrame(frame);
    if (ts - last < 33) return; /* ~30fps cap */
    last = ts;
    paint(true);
  }
  requestAnimationFrame(frame);
})();

fetch("data/games.json")
  .then((res) => {
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  })
  .then((games) => {
    allGames = games;
    applyFilter();
  })
  .catch((err) => {
    console.error("Failed to load games index:", err);
    noResultsEl.hidden = false;
    noResultsEl.textContent =
      "Could not load data/games.json — is this page being served over HTTP?";
  });
