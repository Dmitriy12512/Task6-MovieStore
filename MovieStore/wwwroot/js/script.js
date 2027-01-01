const $ = (id) => document.getElementById(id);

const elements = {
  tableView: $("table-view"),
  galleryView: $("gallery-view"),
  tableRows: $("table-rows"),
  galleryGrid: $("gallery-grid"),
  tableButton: $("table-btn"),
  galleryButton: $("gallery-btn"),
  likes: $("likes"),
  reviews: $("reviews"),
  seed: $("seed"),
  randomSeed: $("rnd"),
  language: $("lang"),
};

let abortController;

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
  details.id = `${prefix}-${movie.index}`;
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

function renderMovies(movies) {
  elements.tableRows.replaceChildren(...movies.map(createTableRow));
  elements.galleryGrid.replaceChildren(...movies.map(createGalleryCard));
}

async function loadMovies() {
  abortController?.abort();
  abortController = new AbortController();

  const params = new URLSearchParams({
    localization: elements.language.value,
    seed: elements.seed.value.trim() || "0",
    likes: elements.likes.value || "0",
    reviews: elements.reviews.value || "0",
    count: "20",
  });

  try {
    const response = await fetch(`/api/movies?${params}`, {
      signal: abortController.signal,
    });
    if (!response.ok) throw new Error(`Movie request failed: ${response.status}`);
    renderMovies(await response.json());
  } catch (error) {
    if (error.name !== "AbortError") console.error(error);
  }
}

function show(mode) {
  const showTable = mode === "table";
  elements.tableView.hidden = !showTable;
  elements.galleryView.hidden = showTable;
  elements.tableButton.classList.toggle("active", showTable);
  elements.galleryButton.classList.toggle("active", !showTable);
  elements.tableButton.setAttribute("aria-pressed", String(showTable));
  elements.galleryButton.setAttribute("aria-pressed", String(!showTable));
}

elements.tableButton.addEventListener("click", () => show("table"));
elements.galleryButton.addEventListener("click", () => show("gallery"));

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
  element.addEventListener("input", loadMovies);
});
elements.language.addEventListener("change", loadMovies);

elements.randomSeed.addEventListener("click", () => {
  const bytes = new Uint32Array(2);
  crypto.getRandomValues(bytes);
  elements.seed.value = ((BigInt(bytes[0]) << 32n) | BigInt(bytes[1])).toString();
  loadMovies();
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
  await loadMovies();
}

initialize();
