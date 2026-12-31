const $ = (id) => document.getElementById(id);

const show = (mode) => {
  $("table-view").hidden = mode !== "table";
  $("gallery-view").hidden = mode !== "gallery";
  $("table-btn").classList.toggle("active", mode === "table");
  $("gallery-btn").classList.toggle("active", mode === "gallery");
};

$("table-btn").onclick = () => show("table");
$("gallery-btn").onclick = () => show("gallery");

document.onclick = (e) => {
  const btn = e.target.closest(".exp");
  if (!btn) return;
  const box = $(btn.dataset.target);
  box.hidden = !box.hidden;
  btn.classList.toggle("open", !box.hidden);
};

$("rnd").onclick = () => {
  const n = new Uint32Array(2);
  crypto.getRandomValues(n);
  $("seed").value = (BigInt(n[0]) << 32n | BigInt(n[1])).toString();
};
