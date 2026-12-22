/* House of Wunder x W&W 2027 · Ultra Violet · slide engine. No dependencies.
   The platform (../shared/) owns the access screen, the toolbar, the keys, the overview and the PDF
   of the ticked slides: this engine hands it the slides and adds the deck's own motion.
   Every slide develops out of the dark; chapters open through a halo; inside a slide, pictures
   and words arrive one after the other, and some slides reveal their content click by click.

   Slide attributes
     id                  URL anchor
     data-transition     bloom (default) · aura · drape · fade · none
     data-steps          clicks spent inside the slide before moving on
     data-tone           dark · ivory (the cursor halo shows on the dark ones)
     data-print-each     on paper, one page per step
     data-t-label        content key for the label (toolbar, overview)
   Inside a slide
     [data-step="n"]     .on from step n, .at at step n, .past after n
     [data-only="n m"]   .on at those steps only
     [data-depth="x"]    follows the mouse a little
     [data-t="key"]      text from content/<lang>.json; ⟦rN⟧…⟦/⟧ keeps a PowerPoint run style,
                         ⟦rN@url⟧…⟦/⟧ makes it a link
     img[data-src]       loaded for the current and the next slide only                          */
(() => {
  "use strict";

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const root = document.documentElement;
  const stage = $("#stage");
  const ALL = $$(".slide", stage);
  const CFG = Object.assign({ LANG: "en", LANGS: ["en"] }, window.DECK_CONFIG);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const E = "cubic-bezier(.22,.61,.36,1)";
  const IO = "cubic-bezier(.65,0,.35,1)";
  const PRINT_MODE = new URLSearchParams(location.search).has("print"); // ?print, for the headless PDF export

  let T = {};

  /* ======================================================== Content */

  const lookup = (key) => key.split(".").reduce((o, k) => (o == null ? o : o[k]), T);
  const escHTML = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const rich = (s) =>
    escHTML(s)
      .replace(/⟦(r\d+)@([^⟧]+)⟧([\s\S]*?)⟦\/⟧/g, (_, c, u, t) => `<a class="${c}" href="${u}" target="_blank" rel="noopener">${t}</a>`)
      .replace(/⟦(r\d+)⟧([\s\S]*?)⟦\/⟧/g, '<span class="$1">$2</span>')
      .replace(/\n/g, "<br>")
      .replace(/×/g, '<span class="mul">×</span>'); // Termina Test has no ×: a sober one from Archivo
  function fill(lang) {
    root.lang = lang;
    if (T.meta && T.meta.title) document.title = T.meta.title;
    $$("[data-t]").forEach((el) => {
      const v = lookup(el.dataset.t);
      if (typeof v === "string") el.innerHTML = rich(v);
    });
    ALL.forEach((s) => {
      const v = s.dataset.tLabel && lookup(s.dataset.tLabel);
      s.dataset.label = v || s.id;
    });
    const pdf = $('.hud [data-act="pdf"]'); // the bar comes from ../shared/controls.js
    if (pdf) {
      pdf.setAttribute("href", `export/how-ultra-violet-${lang}.pdf`);
      pdf.setAttribute("download", (T.meta.hud && T.meta.hud.pdfFile) || "deck.pdf");
    }
  }
  async function loadContent() {
    const q = new URLSearchParams(location.search).get("lang");
    const lang = CFG.LANGS.includes(q) ? q : CFG.LANG;
    const res = await fetch(`content/${lang}.json`, { cache: "no-cache" });
    T = await res.json();
    fill(lang);
  }

  /* ======================================================== Images: current and next slide only */

  // For the PDF export (?print) the opaque pictures come as JPEG (assets/img/print/): the PDF stays light.
  const ALPHA = new Set(window.DECK_ALPHA || []);
  const printSrc = (src) => {
    const m = src.match(/assets\/img\/([^/]+)\.webp$/);
    return m && !ALPHA.has(m[1]) ? `assets/img/print/${m[1]}.jpg` : src;
  };
  const setSrc = (img, src) => (img.src = PRINT_MODE ? printSrc(src) : src);
  function loadImages(slide) {
    if (!slide) return;
    $$("img[data-src]", slide).forEach((img) => {
      setSrc(img, img.dataset.src);
      img.removeAttribute("data-src");
    });
  }
  if (PRINT_MODE) $$("img[src]", stage).forEach((img) => setSrc(img, img.getAttribute("src")));

  /* ======================================================== State and steps */

  const state = { list: ALL, i: 0, step: 0, end: null };
  const stepsOf = (v) => String(v ?? "").split(/[\s,]+/).filter(Boolean).map((x) => +x || 0);
  ALL.forEach((s) => {
    const nums = $$("[data-step],[data-only]", s).flatMap((e) => stepsOf(e.dataset.step ?? e.dataset.only));
    s._steps = Math.max(+s.dataset.steps || 0, 0, ...nums);
  });

  function applyStep(s, step) {
    s.style.setProperty("--step", step);
    for (let k = 1; k <= s._steps; k++) s.classList.toggle("s" + k, step >= k);
    $$("[data-step]", s).forEach((e) => {
      const k = +e.dataset.step;
      e.classList.toggle("on", step >= k);
      e.classList.toggle("at", step === k);
      e.classList.toggle("past", step > k);
    });
    $$("[data-only]", s).forEach((e) => e.classList.toggle("on", stepsOf(e.dataset.only).includes(step)));
  }

  /* ======================================================== Print: every slide at its last step,
     the slides marked data-print-each once per step (export/pages.json counts the same way). */

  let printClones = [], printing = false;
  function preparePrint() {
    if (printing) return;
    printing = true;
    ALL.forEach((s) => {
      loadImages(s);
      s.classList.add("snap");
      if (!("printEach" in s.dataset)) return applyStep(s, s._steps);
      let after = s;
      for (let k = 0; k < s._steps; k++) {
        const c = s.cloneNode(true);
        c.removeAttribute("id");
        c.classList.add("print-clone");
        c._steps = s._steps;
        applyStep(c, k);
        after.after(c);
        after = c;
        printClones.push(c);
      }
      applyStep(s, s._steps);
      after.after(s);
    });
  }
  function restoreScreen() {
    if (PRINT_MODE || !printing) return;
    printing = false;
    printClones.forEach((c) => c.remove());
    printClones = [];
    ALL.forEach((s) => stage.append(s));
    ALL.forEach((s) => {
      if (s !== state.list[state.i]) applyStep(s, 0);
      s.classList.remove("snap");
    });
    applyStep(state.list[state.i], state.step);
  }
  addEventListener("beforeprint", preparePrint);
  addEventListener("afterprint", restoreScreen);

  /* ======================================================== Transitions */

  const finish = () => state.end && state.end();

  function transition(from, to, type, back) {
    finish();
    if (reduced && type !== "none") type = "fade";
    if (back && type !== "none") type = "fade";
    if (from) {
      from.classList.remove("is-active");
      from.classList.add("is-leaving");
    }
    to.classList.add("is-active");
    if (!from || type === "none") {
      if (from) from.classList.remove("is-leaving");
      return;
    }
    const anims = [];
    const A = (el, kf, d, e = IO, delay = 0) => anims.push(el.animate(kf, { duration: d, easing: e, delay, fill: "both" }));

    if (type === "bloom") {
      // The page goes dark, the next one develops out of it: blurred, overexposed, then sharp.
      A(from, [{ opacity: 1, filter: "blur(0px) brightness(1)" }, { opacity: 0, filter: "blur(18px) brightness(.35)" }], 900, E);
      A(to, [
        { opacity: 0, filter: "blur(26px) brightness(1.7) saturate(.6)", transform: "scale(1.035)" },
        { opacity: 1, filter: "blur(0px) brightness(1) saturate(1)", transform: "scale(1)" },
      ], 1300, E, 220);
    } else if (type === "aura") {
      // A halo opens from the centre and the new page glows into place.
      A(from, [{ opacity: 1, filter: "brightness(1)" }, { opacity: 0, filter: "brightness(.2)" }], 900, E);
      A(to, [
        { "--aura": "0%", opacity: 0.2, filter: "brightness(1.6)" },
        { "--aura": "140%", opacity: 1, filter: "brightness(1)" },
      ], 1700, E, 150);
      to.classList.add("aura-in");
    } else if (type === "drape") {
      // A velvet drape draws across: the new page arrives behind a soft moving edge.
      A(from, [{ opacity: 1, filter: "brightness(1)" }, { opacity: 0.3, filter: "brightness(.4)" }], 1200, E);
      A(to, [{ "--drape": "-30%" }, { "--drape": "130%" }], 1400, IO);
      to.classList.add("drape-in");
    } else if (type === "push") {
      // The next page slides in from the right, the previous one steps back.
      A(from, [{ opacity: 1, transform: "translateX(0)" }, { opacity: 0, transform: "translateX(-14%)" }], 1000, E);
      A(to, [{ opacity: 0, transform: "translateX(18%)" }, { opacity: 1, transform: "translateX(0)" }], 1100, E, 60);
    } else if (type === "fade") {
      A(to, [{ opacity: 0 }, { opacity: 1 }], 900, E);
    }
    let ended = false;
    state.end = () => {
      if (ended) return;
      ended = true;
      anims.forEach((a) => a.cancel());
      from.classList.remove("is-leaving");
      to.classList.remove("aura-in", "drape-in");
      state.end = null;
    };
    Promise.all(anims.map((a) => a.finished)).then(() => state.end && state.end(), () => {});
  }

  /* ======================================================== Navigation */

  const current = () => $(".slide.is-active", stage);

  function go(index, step = 0, opts = {}) {
    index = Math.max(0, Math.min(state.list.length - 1, index));
    const to = state.list[index];
    finish();
    const from = current();
    if (to === from && !opts.force) return setStep(step);
    loadImages(to);
    to.classList.add("snap");
    applyStep(to, step);
    void to.offsetWidth;
    to.classList.remove("snap");
    // restart the entrance animations of the slide
    to.classList.remove("play");
    void to.offsetWidth;
    to.classList.add("play");
    const type = opts.instant ? "none" : to.dataset.transition || "bloom";
    transition(from === to ? null : from, to, type, !!opts.back);
    if (from && from !== to) setTimeout(() => from.classList.remove("play"), 1300);
    state.i = index;
    state.step = step;
    changed();
  }
  function setStep(step) {
    const s = state.list[state.i];
    state.step = Math.max(0, Math.min(s._steps, step));
    applyStep(s, state.step);
    changed();
  }
  function stepBy(d) {
    const s = state.list[state.i];
    if (d > 0 && state.step < s._steps) return setStep(state.step + 1), true;
    if (d < 0 && state.step > 0) return setStep(state.step - 1), true;
    return false;
  }
  function changed() {
    const s = state.list[state.i];
    loadImages(state.list[state.i + 1]);
    $("#live").textContent = s.dataset.label;
    root.dataset.tone = s.dataset.tone || "dark";
  }

  /* ======================================================== Input: clicks on the stage */

  let V = null;
  stage.addEventListener("click", (e) => {
    const to = e.target.closest("[data-go]");
    if (to) return V && V.goId(to.dataset.go);
    if (e.target.closest("a, button")) return;
    V && V.next();
  });

  /* ======================================================== The halo and the depth (mouse) */

  const halo = $(".aura-cursor");
  let mx = 0.5, my = 0.5, tx = 0.5, ty = 0.5, raf = 0;
  addEventListener("mousemove", (e) => {
    tx = e.clientX / innerWidth;
    ty = e.clientY / innerHeight;
    halo.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
    if (!raf && !reduced) raf = requestAnimationFrame(drift);
  });
  function drift() {
    mx += (tx - mx) * 0.08;
    my += (ty - my) * 0.08;
    const s = state.list[state.i];
    if (s && !root.classList.contains("vw-open"))
      $$("[data-depth]", s).forEach((el) => {
        const d = +el.dataset.depth;
        el.style.setProperty("--mx", `${((mx - 0.5) * d * -36).toFixed(1)}px`);
        el.style.setProperty("--my", `${((my - 0.5) * d * -24).toFixed(1)}px`);
      });
    raf = Math.abs(tx - mx) + Math.abs(ty - my) > 0.001 ? requestAnimationFrame(drift) : 0;
  }

  /* ======================================================== Language (the toolbar's button calls it) */

  function switchLang() {
    const other = CFG.LANGS.find((l) => l !== root.lang);
    if (!other) return;
    const u = new URL(location.href);
    u.searchParams.set("lang", other);
    location.href = u.href;
  }

  /* ======================================================== Start */

  const fit = () => root.style.setProperty("--scale", Math.min(innerWidth / 1920, innerHeight / 1080));
  addEventListener("resize", fit);
  fit();

  function start() {
    const [hid, hstep] = decodeURIComponent(location.hash.slice(1)).split("@");
    const want = ALL.find((s) => s.id === hid);
    if (!PRINT_MODE) {
      if (hstep) history.replaceState(null, "", location.search + "#" + hid);
      V = DeckViewer.mount({
        slides: ALL.map((s) => ({ id: s.id, label: s.dataset.label, hidden: "defaultHidden" in s.dataset })),
        show: (i, st, instant) => go(i, st === "end" ? ALL[i]._steps : st, { instant, back: i < state.i, force: V === null }),
        step: stepBy,
        thumb: (i) => {
          const c = ALL[i].cloneNode(true);
          c.removeAttribute("id");
          loadImages(c);
          applyStep(c, ALL[i]._steps);
          c.classList.add("is-active");
          c.classList.remove("play");
          return c;
        },
        lang: switchLang,
      });
      if (want && hstep) V.go(ALL.indexOf(want), +hstep);
      return;
    }
    go(Math.max(0, state.list.indexOf(want)), +hstep || 0, { instant: true, force: true });
    root.classList.add("print-mode");
    preparePrint();
    const imgs = $$("img", stage);
    Promise.all(imgs.map((i) => (i.complete ? 0 : new Promise((r) => (i.onload = i.onerror = r))))).then(
      () => (root.dataset.ready = "print"),
    );
  }
  const fontsReady = document.fonts
    ? Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1500))])
    : Promise.resolve();
  Promise.all([loadContent(), fontsReady]).then(start, (err) => {
    console.error("Deck content failed to load", err);
    start();
  });

  window.deck = {
    go: (id, step = 0) => V && V.goId(id, step),
    next: () => V && V.next(),
    prev: () => V && V.prev(),
    state,
    reduced,
  };
})();
