"use strict";

// Source IDs for scenes with all four images and all three reconstructions.
const scenes = ["0010", "0011", "0013"];
const modalities = [
  ["input", "Oblique RGB", "Input", "#647c88"],
  ["rgb", "Aerial RGB", "Prediction", "#457c69"],
  ["depth", "Depth map", "Prediction", "#868c9d"],
  ["semantic", "Semantic layout", "Prediction", "#ab974f"]
];
const $ = id => document.getElementById(id);
const asset = (scene, kind) => "assets/scenes/" + scene + "/" + kind + ".webp";

function enlarge(src, description) {
  $("light-caption").textContent = description;
  $("light-image").src = src;
  $("light-image").alt = description;
  $("lightbox").showModal();
}
$("close-light").onclick = () => $("lightbox").close();
$("lightbox").addEventListener("click", event => {
  if (event.target !== $("lightbox")) return;
  const box = $("lightbox").getBoundingClientRect();
  if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) $("lightbox").close();
});
document.querySelectorAll("[data-full]").forEach(button => {
  button.onclick = () => enlarge(button.dataset.full, button.dataset.caption);
});

scenes.forEach((scene, index) => {
  const number = index + 1;
  const group = document.createElement("section");
  group.className = "scene-group";
  const heading = document.createElement("h3");
  heading.id = "scene-" + number;
  heading.textContent = "Scene " + number;
  group.setAttribute("aria-labelledby", heading.id);
  const grid = document.createElement("div");
  grid.className = "scene-grid";
  grid.append(...modalities.map(([key, label, role, color]) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "tile";
    button.setAttribute("aria-label", "Enlarge " + label + ", scene " + number);
    button.innerHTML = '<img loading="lazy" width="768" height="768" alt=""><span class="tile-foot"><i class="swatch"></i><strong></strong><small></small></span>';
    button.querySelector("img").src = asset(scene, key);
    button.querySelector(".swatch").style.background = color;
    button.querySelector("strong").textContent = label;
    button.querySelector("small").textContent = role;
    button.onclick = () => enlarge(asset(scene, key), "Scene " + number + " · " + label);
    return button;
  }));
  group.append(heading, grid);
  $("scene-list").append(group);
});

const resultSets = [
  { title: "Aerial RGB", columns: ["Method", "PSNR ↑", "SSIM ↑", "LPIPS ↓", "CLIP ↑", "KID ↓"], rows: [
    "SVC|11.89|0.127|0.568|0.877|0.059", "Sharp|11.16|0.197|0.652|0.849|0.071",
    "SkyDiffusion|12.04|0.103|0.703|0.706|0.143", "SkyDiffusion*|12.54|0.227|0.577|0.862|0.051",
    "GPT-image-2|12.05|0.162|0.767|0.885|0.041", "AerialDiffusion|11.88|0.140|0.669|0.716|0.179",
    "LVSM|13.86|0.163|0.793|0.625|0.466", "LVSM*|15.42|0.212|0.535|0.808|0.086",
    "LagerNVS|14.90|0.385|0.989|0.633|0.518", "LagerNVS*|16.13|0.408|0.790|0.728|0.260",
    "OASIS|26.05|0.908|0.136|0.935|0.033", "OASIS (w/ pose)|26.81|0.889|0.115|0.967|0.004"
  ], note: "Main paper, Table 1. An asterisk marks a fine-tuned baseline. Both OASIS rows use the same checkpoint. Only the second receives pose at inference." },
  { title: "Depth", columns: ["Method", "Input", "RMSE (m) ↓", "Abs-Rel ↓"], rows: [
    "Depth Anything V2|Ground-truth aerial RGB|6.56|0.684", "GPT-image-2|Ground-truth aerial RGB|6.47|0.629", "OASIS (FULL)|Oblique RGB|2.27|0.070"
  ], note: "Main paper, Table 2. OASIS uses the oblique image without camera pose. Depth errors use the OSM-derived reference." },
  { title: "Semantics", columns: ["Method", "Input", "mIoU ↑", "OA ↑"], rows: [
    "SAM3|Ground-truth aerial RGB|0.2481|0.5649", "GPT-image-2|Ground-truth aerial RGB|0.2479|0.5233", "OASIS (FULL)|Oblique RGB|0.5070|0.8910"
  ], note: "Main paper, Table 2. Semantic evaluation covers roads, buildings, green spaces, construction sites and water." },
  { title: "Ablations", columns: ["Variant", "PSNR ↑", "SSIM ↑", "RMSE ↓", "Abs-Rel ↓", "mIoU ↑", "OA ↑"], rows: [
    "w/o LSU|14.86|0.383|64.881|1.581|0.002|0.137", "w/o Plücker|19.75|0.473|20.939|0.307|0.013|0.327",
    "w/o consistency loss|19.15|0.456|25.227|0.432|0.011|0.294", "w/o cross-attention|16.56|0.400|174.623|7.996|0.001|0.144",
    "DPT only|24.12|0.811|9.071|0.144|0.054|0.602", "Diffusion only|9.41|0.090|121.308|5.761|0.002|0.163",
    "FULL|26.05|0.908|4.333|0.070|0.507|0.891", "OASIS (w/ pose)|26.81|0.889|2.347|0.258|0.981|0.989"
  ], note: "Main paper, Table 3. The manuscript reports FULL RMSE as 4.333 in this ablation and 2.27 in Table 2. Each view preserves its source table." }
];
resultSets.forEach((data, index) => {
  const group = document.createElement("section");
  group.className = "result-group";
  const heading = document.createElement("h3");
  heading.id = "result-" + (index + 1);
  heading.textContent = data.title;
  group.setAttribute("aria-labelledby", heading.id);
  const scroll = document.createElement("div");
  scroll.className = "table-scroll";
  const table = document.createElement("table");
  table.setAttribute("aria-label", data.title + " evaluation results");
  const header = table.createTHead().insertRow();
  data.columns.forEach(text => {
    const cell = document.createElement("th"); cell.scope = "col"; cell.textContent = text; header.append(cell);
  });
  const body = table.createTBody();
  data.rows.forEach(line => {
    const values = line.split("|");
    const row = body.insertRow();
    if (values[0].startsWith("OASIS") || values[0] === "FULL") row.className = "ours";
    values.forEach((value, i) => {
      const cell = document.createElement(i ? "td" : "th");
      if (!i) cell.scope = "row";
      cell.textContent = value; row.append(cell);
    });
  });
  scroll.append(table);
  const note = document.createElement("p");
  note.className = "note";
  note.textContent = data.note;
  group.append(heading, scroll, note);
  $("result-list").append(group);
});

const comparisons = {
  overview: ["comparisons", "Main paper, Figure 3", "RGB, depth and semantic comparisons. The depth and semantic baselines receive ground-truth aerial RGB."],
  rgb: ["supp-rgb", "Supplement, page 8", "First three rows. Compare the oblique input, aerial reference and RGB baselines with the three OASIS outputs.", 8],
  depth: ["supp-depth", "Supplement, page 11", "First three rows. Depth appears on the left and semantics on the right. FULL uses the oblique image without pose. DA denotes Depth Anything V2.", 11],
  geometry: ["supp-3d", "Supplement, page 7", "First three rows. Each group pairs the oblique input and OASIS outputs with Hi3DGen and CityCraft reconstructions. Insets show the oblique-only condition.", 7]
};
const comparisonTitles = {
  overview: "Main paper · Synthesis results",
  rgb: "Supplement · RGB synthesis",
  depth: "Supplement · Depth & semantics",
  geometry: "Supplement · 3D reconstruction"
};
Object.entries(comparisons).forEach(([key, [file, title, caption, page]]) => {
  const group = document.createElement("section");
  group.className = "comparison-group";
  const heading = document.createElement("h4");
  heading.id = "comparison-" + key;
  heading.textContent = comparisonTitles[key];
  group.setAttribute("aria-labelledby", heading.id);
  const button = document.createElement("button");
  button.type = "button";
  button.className = "figure-button";
  button.setAttribute("aria-label", "Enlarge " + comparisonTitles[key]);
  const image = document.createElement("img");
  image.loading = "lazy";
  image.src = "assets/figures/" + file + ".webp"; image.alt = title + ". " + caption;
  button.append(image);
  button.onclick = () => enlarge(image.src, title);
  const note = document.createElement("p");
  note.className = "note";
  note.textContent = title + ". " + caption;
  if (page) {
    const source = document.createElement("a");
    source.href = "supp.pdf#page=" + page;
    source.target = "_blank";
    source.rel = "noopener";
    source.textContent = "Open source page";
    note.append(" ", source);
  }
  group.append(heading, button, note);
  $("comparison-list").append(group);
});

const modelTypes = [
  {key: "oblique", title: "Oblique RGB input", subtitle: "Original input image"},
  {key: "aerial", title: "Aerial RGB input", subtitle: "OASIS aerial prediction"},
  {key: "citycraft", title: "CityCraft", subtitle: "OASIS semantic layout"}
];
const reconstructionGroups = scenes.map((id, index) => {
  const number = index + 1;
  const group = document.createElement("section");
  group.className = "reconstruction-group";
  const heading = document.createElement("h3");
  heading.id = "reconstruction-scene-" + number;
  heading.textContent = "Scene " + number;
  group.setAttribute("aria-labelledby", heading.id);
  const grid = document.createElement("div");
  grid.className = "recon-grid";
  grid.dataset.scene = id;
  const cards = modelTypes.map(({key, title, subtitle}) => {
    const card = $("model-panel").content.firstElementChild.cloneNode(true);
    card.dataset.model = key;
    card.dataset.scene = id;
    card.querySelector("h4").textContent = title;
    card.querySelector(".model-subtitle").textContent = subtitle;
    const canvas = card.querySelector("canvas");
    canvas.setAttribute("aria-label", "Scene " + number + ": " + title + " reconstruction. Drag or use arrow keys to rotate. Use plus and minus to zoom.");
    canvas.tabIndex = -1;
    card.querySelector(".reset-view").disabled = true;
    card.querySelector(".mesh-message").textContent = "3D preview loads when this scene is in view.";
    const action = card.querySelector(".model-action");
    if (key === "citycraft") {
      const link = document.createElement("a");
      link.href = "assets/citycraft/" + id + ".glb"; link.download = "CityCraft-Scene-" + number + ".glb";
      link.textContent = "Download GLB"; action.append(link);
    } else {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = "Source render";
      button.onclick = () => enlarge(asset(id, key === "oblique" ? "mesh-front" : "mesh-rgb"), "Scene " + number + " · " + key + " input");
      action.append(button);
    }
    grid.append(card);
    return {key, card};
  });
  group.append(heading, grid);
  $("reconstruction-list").append(group);
  return {id, grid, cards, initialized: false};
});
function initializeReconstruction(group) {
  if (group.initialized) return;
  group.initialized = true;
  group.cards.forEach(({key, card}) => window.createOasisViewer(card, key).load(group.id));
}
if ("IntersectionObserver" in window) {
  const groupsByGrid = new Map(reconstructionGroups.map(group => [group.grid, group]));
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      observer.unobserve(entry.target);
      initializeReconstruction(groupsByGrid.get(entry.target));
    });
  }, {rootMargin: "200px"});
  reconstructionGroups.forEach(({grid}) => observer.observe(grid));
} else {
  reconstructionGroups.forEach(initializeReconstruction);
}

// Enlarge a dataset crop while reusing the same shared image atlas.
(() => {
  const dialog = document.getElementById("lightbox");
  const image = document.getElementById("light-image");
  let preview;
  document.querySelectorAll("#dataset [data-dataset-example]").forEach(button => {
    button.addEventListener("click", () => {
      preview?.remove();
      preview = button.querySelector(".dataset-example-visual").cloneNode(true);
      preview.className = "dataset-enlarged-preview";
      const svg = preview.querySelector("svg");
      svg.removeAttribute("aria-hidden");
      svg.setAttribute("role", "img");
      svg.setAttribute("aria-label", button.dataset.caption);
      document.getElementById("light-caption").textContent = button.dataset.caption;
      image.hidden = true;
      dialog.append(preview);
      dialog.showModal();
    });
  });
  dialog.addEventListener("close", () => {
    preview?.remove();
    preview = null;
    image.hidden = false;
  });
})();
