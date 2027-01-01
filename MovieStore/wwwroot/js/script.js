const PAGE_SIZE = 20;

const $ = (id) => document.getElementById(id);

const elements = {
  tableView: $("table-view"),
  galleryView: $("gallery-view"),
  tableRows: $("table-rows"),
  galleryGrid: $("gallery-grid"),
  sentinel: $("scroll-sentinel"),
  previousButton: $("prev"),
  nextButton: $("next"),
  pageLabel: $("page"),
  tableButton: $("table-btn"),
  galleryButton: $("gallery-btn"),
  likes: $("likes"),
  reviews: $("reviews"),
  seed: $("seed"),
  randomSeed: $("rnd"),
  language: $("lang"),
};

const state = {
  viewMode: "table",
  tablePage: 1,
  galleryPage: 0,
  loadingGallery: false,
  tableDirty: true,
  galleryDirty: true,
};

let tableAbort = null;
let galleryAbort = null;
let detailSequence = 0;

function createElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function createTrailer(title) {
  const trailer = createElement("div", "trailer");
  const label = createElement("span", "", "Trailer Preview");
  const play = createElement("button", "", "▶");
  play.type = "button";
  play.setAttribute("aria-label", `Play trailer for ${title}`);
  const name = createElement("strong", "", title);
  trailer.append(label, play, name);
  return trailer;
}

function createReviews(movie) {
  const reviews = createElement("div", "reviews");
  const heading = createElement("div", "reviews-heading");
  heading.append(
    createElement("b", "", `Reviews (${movie.reviews.length})`),
    createElement("span", "", `❤️ ${movie.likes} likes`)
  );

  const list = createElement("div", "review-list");
  if (movie.reviews.length === 0) {
    list.append(createElement("p", "", "No reviews for this movie."));
  } else {
    movie.reviews.forEach((review) => {
      const item = createElement("div");
      item.append(
        createElement("b", "", review.author),
        createElement("p", "", review.text)
      );
      list.append(item);
    });
  }

  reviews.append(heading, list);
  return reviews;
}

function createExpandButton(targetId) {
  const button = createElement("button", "exp");
  button.type = "button";
  button.dataset.target = targetId;
  button.setAttribute("aria-expanded", "false");
  button.setAttribute("aria-controls", targetId);
  button.setAttribute("aria-label", "Toggle details");
  return button;
}

function createDetails(movie, prefix, includeTrailer = true) {
  const details = createElement("div", "detail");
  details.id = `${prefix}-${++detailSequence}`;
  details.hidden = true;
  const content = createElement("div", includeTrailer ? "detail-grid" : "");
  if (includeTrailer) content.append(createTrailer(movie.title));
  content.append(createReviews(movie));
  details.append(content);
  return details;
}

function createTableRow(movie) {
  const row = createElement("article", "movie-row");
  const summary = createElement("div", "movie-summary");
  summary.append(
    createElement("span", "", movie.index),
    createElement("strong", "", movie.title),
    createElement("span", "", movie.actors.join(", ")),
    createElement("span", "", movie.year),
    createElement("span", "", movie.genre)
  );

  const details = createDetails(movie, "table-drawer");
  row.append(summary, createExpandButton(details.id), details);
  return row;
}

function createGalleryCard(movie) {
  const card = createElement("article", "movie-card");
  const header = createElement("div", "card-header");
  header.append(
    createElement("span", "", movie.index),
    createElement("strong", "", movie.title),
    createElement("span", "", movie.actors.join(", ")),
    createElement("span", "", movie.year),
    createElement("span", "", movie.genre)
  );

  const trailerWrap = createElement("div", "card-trailer-wrap");
  trailerWrap.append(createTrailer(movie.title));
  const details = createDetails(movie, "gallery-drawer", false);
  card.append(header, trailerWrap, createExpandButton(details.id), details);
  return card;
}

async function fetchPage(page, signal) {
  const params = new URLSearchParams({
    localization: elements.language.value,
    seed: elements.seed.value.trim() || "0",
    likes: elements.likes.value || "0",
    reviews: elements.reviews.value || "0",
    page: String(page),
    pageSize: String(PAGE_SIZE),
  });

  const response = await fetch(`/api/movies?${params}`, { signal });
  if (!response.ok) throw new Error(`Movie request failed: ${response.status}`);
  return response.json();
}

async function loadTablePage(page) {
  tableAbort?.abort();
  tableAbort = new AbortController();

  state.tablePage = Math.max(1, page);
  elements.pageLabel.textContent = String(state.tablePage);
  elements.previousButton.disabled = state.tablePage <= 1;

  try {
    const movies = await fetchPage(state.tablePage, tableAbort.signal);
    elements.tableRows.replaceChildren(...movies.map(createTableRow));
    elements.nextButton.disabled = movies.length < PAGE_SIZE;
    state.tableDirty = false;
  } catch (error) {
    if (error.name !== "AbortError") console.error(error);
  }
}

async function loadNextGalleryBatch() {
  if (state.loadingGallery || state.viewMode !== "gallery") return;

  state.loadingGallery = true;
  elements.sentinel.textContent = "Loading more movies...";
  galleryAbort?.abort();
  galleryAbort = new AbortController();
  const nextPage = state.galleryPage + 1;

  try {
    const movies = await fetchPage(nextPage, galleryAbort.signal);
    elements.galleryGrid.append(...movies.map(createGalleryCard));
    state.galleryPage = nextPage;
    state.galleryDirty = false;
    elements.sentinel.textContent = "Scroll down to load more";
  } catch (error) {
    if (error.name !== "AbortError") console.error(error);
  } finally {
    state.loadingGallery = false;
  }
}

function resetAndReload() {
  tableAbort?.abort();
  galleryAbort?.abort();
  state.tablePage = 1;
  state.galleryPage = 0;
  state.loadingGallery = false;
  state.tableDirty = true;
  state.galleryDirty = true;
  elements.galleryGrid.replaceChildren();
  window.scrollTo({ top: 0, behavior: "instant" });

  if (state.viewMode === "table") loadTablePage(1);
  else loadNextGalleryBatch();
}

function debounce(callback, delay) {
  let timeout;
  return (...args) => {
    clearTimeout(timeout);
    timeout = setTimeout(() => callback(...args), delay);
  };
}

const debouncedReset = debounce(resetAndReload, 150);

function setViewMode(mode) {
  state.viewMode = mode;
  const showTable = mode === "table";
  elements.tableView.hidden = !showTable;
  elements.galleryView.hidden = showTable;
  elements.tableButton.classList.toggle("active", showTable);
  elements.galleryButton.classList.toggle("active", !showTable);
  elements.tableButton.setAttribute("aria-pressed", String(showTable));
  elements.galleryButton.setAttribute("aria-pressed", String(!showTable));

  if (showTable && state.tableDirty) loadTablePage(state.tablePage);
  if (!showTable && state.galleryDirty) loadNextGalleryBatch();
}

const scrollObserver = new IntersectionObserver(
  (entries) => {
    if (entries[0].isIntersecting) loadNextGalleryBatch();
  },
  { rootMargin: "300px" }
);
scrollObserver.observe(elements.sentinel);

elements.tableButton.addEventListener("click", () => setViewMode("table"));
elements.galleryButton.addEventListener("click", () => setViewMode("gallery"));
elements.previousButton.addEventListener("click", () => loadTablePage(state.tablePage - 1));
elements.nextButton.addEventListener("click", () => loadTablePage(state.tablePage + 1));

document.addEventListener("click", (event) => {
  const button = event.target.closest(".exp");
  if (!button) return;
  const details = $(button.dataset.target);
  const isOpen = !details.hidden;
  details.hidden = isOpen;
  button.classList.toggle("open", !isOpen);
  button.setAttribute("aria-expanded", String(!isOpen));
});

[elements.likes, elements.reviews, elements.seed].forEach((element) => {
  element.addEventListener("input", debouncedReset);
});
elements.language.addEventListener("change", resetAndReload);

elements.randomSeed.addEventListener("click", () => {
  const bytes = new Uint32Array(2);
  crypto.getRandomValues(bytes);
  elements.seed.value = ((BigInt(bytes[0]) << 32n) | BigInt(bytes[1])).toString();
  resetAndReload();
});

async function initialize() {
  try {
    const response = await fetch("/api/localizations");
    if (!response.ok) throw new Error(`Language request failed: ${response.status}`);
    const localizations = await response.json();
    elements.language.replaceChildren(
      ...localizations.map((localization) => {
        const option = createElement("option", "", localization.regionName);
        option.value = localization.region;
        return option;
      })
    );
  } catch (error) {
    console.error(error);
  }
  resetAndReload();
}

initialize();
