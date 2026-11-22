// The panorama extends below the introduction. The canyon and its transparent
// ledge overlap that extension. Absolute scroll progress keeps all three layers
// registered when a visitor reverses direction or jumps directly to an anchor.
(() => {
  const hero = document.querySelector(".vegas");
  if (!hero) return;
  const panorama = hero.querySelector(".vegas-view");
  const canyon = document.querySelector(".rock-canyon");
  const ledge = document.querySelector(".rock-ledge");
  const overlook = document.querySelector(".overlook");
  const menu = document.querySelector(".journey-menu");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const chapterLinks = [...document.querySelectorAll('.journey-header a[href^="#"],.route-strip a[href^="#"]')];
  const stops = [...new Set(chapterLinks.map(link => link.hash))].map(hash => document.querySelector(hash));
  const clamp = n => Math.max(0, Math.min(1, n));
  let positions = [], frame = 0, previousStop, previousCity, previousLake;
  let heroTop = 0, heroHeight = 1, lakeHeight = 1, viewport = 1, bottom = 0;

  function render() {
    frame = 0;
    const y = window.scrollY;
    const city = clamp((y - heroTop) / heroHeight);
    const lake = clamp((y - heroTop - heroHeight + viewport) / (lakeHeight + viewport));
    if (!reduced.matches) {
      if (city !== previousCity) {
        panorama.style.transform = 'translateY(' + (city * 65) + 'px) scale(' + (1.025 - city * .025) + ')';
      }
      if (lake !== previousLake) {
        if (canyon) canyon.style.transform = 'translateY(' + ((1 - lake) * 28) + 'px)';
        if (ledge) ledge.style.transform = 'translateY(' + ((1 - lake) * 9) + 'px)';
      }
    }
    previousCity = city;
    previousLake = lake;
    const readingLine = y + Math.min(180, viewport * .25);
    const active = y >= bottom - 2 ? positions.at(-1) :
      positions.filter(stop => stop.top <= readingLine).at(-1) || positions[0];
    if (active !== previousStop) {
      previousStop = active;
      const chapter = ["experience", "certifications"].includes(active.id) ? "experience" :
        active.id === "las-vegas" ? "las-vegas" : "projects";
      for (const link of chapterLinks) {
        const selected = link.hash === "#" + (link.closest(".route-strip") ? chapter : active.id);
        if (selected) link.setAttribute("aria-current","location");
        else link.removeAttribute("aria-current");
      }
    }
  }
  function queueRender() {
    if (!frame) frame = requestAnimationFrame(render);
  }
  function measure() {
    viewport = window.innerHeight;
    bottom = document.documentElement.scrollHeight - viewport;
    heroTop = window.scrollY + hero.getBoundingClientRect().top;
    heroHeight = hero.offsetHeight;
    lakeHeight = overlook.offsetHeight;
    positions = stops.map(el => ({id: el.id, top: el.getBoundingClientRect().top + window.scrollY})).sort((a,b) => a.top - b.top);
    queueRender();
  }
  reduced.addEventListener("change", () => {
    for (const layer of [panorama, canyon, ledge]) layer?.style.removeProperty("transform");
    previousCity = previousLake = undefined;
    queueRender();
  });
  window.addEventListener("scroll", queueRender, {passive:true});
  window.addEventListener("resize", measure);
  document.fonts?.ready.then(measure);
  if ("ResizeObserver" in window) new ResizeObserver(measure).observe(document.body);
  menu.addEventListener("click", event => {
    if (event.target.closest("a")) menu.open = false;
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && menu.open) {
      menu.open = false;
      menu.querySelector("summary").focus();
    }
  });
  measure();

  const coins = [...document.querySelectorAll("[data-coin]")];
  const reveal = "IntersectionObserver" in window && new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        entry.target.classList.add("arrived");
        reveal.unobserve(entry.target);
      }
    }
  }, {threshold:.45});
  for (const item of coins) {
    enableCoin(item);
    if (reveal) reveal.observe(item);
  }
  document.querySelector(".trail-hint").hidden = false;

  function enableCoin(item) {
    const stage = item.querySelector(".coin-stage");
    const handle = item.querySelector(".coin-hit");
    const flip = item.querySelector("[data-flip]");
    const label = item.dataset.label;
    let x = 9, y = -15, gesture, suppressClick = false;

    stage.removeAttribute("aria-hidden");
    handle.hidden = false;
    item.querySelector(".coin-actions").hidden = false;

    function isReversed() {
      return Math.cos(x * Math.PI / 180) * Math.cos(y * Math.PI / 180) < 0;
    }
    function draw(animate = false) {
      stage.classList.toggle("setting-view", animate);
      stage.style.setProperty("--tilt", x + "deg");
      stage.style.setProperty("--turn", y + "deg");
      const caption = isReversed() ? "Show front" : "Show reverse";
      flip.textContent = caption;
      flip.setAttribute("aria-label", caption + " of " + label);
      handle.setAttribute("aria-pressed", String(isReversed()));
    }
    function turnOver() {
      const reverse = !isReversed();
      x = 0;
      const target = reverse ? 180 : 0;
      y = target + 360 * Math.round((y - target) / 360);
      draw(true);
    }
    flip.addEventListener("click", turnOver);
    item.querySelector("[data-reset]").addEventListener("click", () => {
      x = 9; y = -15; draw(true);
    });
    handle.addEventListener("click", event => {
      if (!suppressClick || event.detail === 0) turnOver();
      suppressClick = false;
    });
    handle.addEventListener("keydown", event => {
      const steps = {ArrowUp:[-15,0],ArrowDown:[15,0],ArrowLeft:[0,-15],ArrowRight:[0,15]};
      const step = steps[event.key];
      if (!step) return;
      event.preventDefault();
      x += step[0]; y += step[1]; draw();
    });
    handle.addEventListener("pointerdown", event => {
      if (!event.isPrimary || event.button !== 0) return;
      suppressClick = false;
      gesture = {id:event.pointerId, px:event.clientX, py:event.clientY, x, y, dragging:false};
    });
    handle.addEventListener("pointermove", event => {
      if (gesture?.id !== event.pointerId) return;
      const dx = event.clientX - gesture.px, dy = event.clientY - gesture.py;
      if (!gesture.dragging) {
        if (Math.abs(dx) + Math.abs(dy) < 6) return;
        if (event.pointerType === "touch" && Math.abs(dy) > Math.abs(dx)) {
          gesture = null;
          suppressClick = true;
          return;
        }
        gesture.dragging = true;
        suppressClick = true;
        handle.setPointerCapture(event.pointerId);
      }
      x = gesture.x - dy * .85;
      y = gesture.y + dx * 1.4;
      draw();
    });
    function finish(event) {
      if (gesture?.id === event.pointerId) gesture = null;
    }
    handle.addEventListener("pointerup", finish);
    handle.addEventListener("pointercancel", finish);
    handle.addEventListener("lostpointercapture", finish);
    handle.addEventListener("pointerleave", event => {
      if (!gesture?.dragging) finish(event);
    });
    draw();
  }
})();
