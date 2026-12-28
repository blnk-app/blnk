// Страница 404: язык по адресу или браузеру и выделение на тёмном поле, как в BLNK.
// Без скрипта видна английская версия со ссылками — выделение лишь бонус.

(function () {
  const root = document.documentElement;
  const blocks = [...document.querySelectorAll(".nf-text")];
  const codes = blocks.map((b) => b.dataset.lang);
  const fromPath = location.pathname.split("/").filter(Boolean)[0];
  const fromBrowser = (navigator.languages || [navigator.language || ""])
    .map((l) => l.slice(0, 2).toLowerCase())
    .find((l) => codes.includes(l) && !(l === "ru" && root.classList.contains("no-ru")));
  const lang = codes.includes(fromPath) ? fromPath : fromBrowser || "en";
  const block = blocks.find((b) => b.dataset.lang === lang) || blocks[0];
  for (const b of blocks) b.classList.toggle("shown", b === block);
  root.lang = block.dataset.lang;
  document.title = block.dataset.title;
  const brand = document.querySelector(".brand");
  const home = block.querySelector(".nf-links a");
  if (brand && home) brand.href = home.getAttribute("href");

  const stage = document.querySelector(".nf-stage");
  const sel = stage.querySelector(".nf-sel");
  const size = stage.querySelector(".nf-size");
  const done = block.querySelector(".nf-done");
  const hint = block.querySelector(".nf-hint");
  const again = block.querySelector(".nf-again");
  let start = null;

  const point = (event) => {
    const r = stage.getBoundingClientRect();
    return [Math.max(0, Math.min(r.width, event.clientX - r.left)), Math.max(0, Math.min(r.height, event.clientY - r.top))];
  };
  const draw = (event) => {
    const [x, y] = point(event);
    const [x0, y0] = start;
    const w = Math.abs(x - x0);
    const h = Math.abs(y - y0);
    Object.assign(sel.style, { left: `${Math.min(x, x0)}px`, top: `${Math.min(y, y0)}px`, width: `${w}px`, height: `${h}px` });
    const dpr = devicePixelRatio || 1;
    size.textContent = `${Math.round(w * dpr)} × ${Math.round(h * dpr)}`;
  };
  const reset = () => {
    root.classList.remove("nf-selecting", "nf-captured");
    done.hidden = true;
    again.hidden = true;
    hint.hidden = false;
  };

  stage.addEventListener("pointerdown", (event) => {
    if (root.classList.contains("nf-captured")) return;
    start = point(event);
    root.classList.add("nf-selecting");
    draw(event);
    stage.setPointerCapture(event.pointerId);
  });
  stage.addEventListener("pointermove", (event) => start && draw(event));
  stage.addEventListener("pointerup", () => {
    if (!start) return;
    start = null;
    if (sel.offsetWidth < 12 || sel.offsetHeight < 12) {
      root.classList.remove("nf-selecting");
      return;
    }
    root.classList.remove("nf-selecting");
    root.classList.add("nf-captured");
    hint.hidden = true;
    done.hidden = false;
    again.hidden = false;
    block.querySelector(".nf-links a").focus({ preventScroll: true });
  });
  again.addEventListener("click", reset);
})();
