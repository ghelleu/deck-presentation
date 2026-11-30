/* A. Lange & Söhne · Geneva Grand Opening 2027 · slide engine. No dependencies.
   One 1920 × 1080 stage scaled by --scale; slides move under the platform's viewer (../shared/viewer.js).
     data-transition   pan (default) · fade · dissolve · clock · rewind · zoomin · none
     [data-step="n"]   .on from step n, .at at step n, .past after n
     img[data-src], video[data-vsrc]   loaded for the current and the next slide only */
(() => {
  "use strict";
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const root = document.documentElement;
  const stage = $("#stage");
  const ALL = $$(".slide", stage);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const PRINT = new URLSearchParams(location.search).has("print");
  const E = "cubic-bezier(.22,.61,.36,1)";
  const IO = "cubic-bezier(.65,0,.35,1)";
  const state = { i: 0, step: 0, end: null };
  DeckDial.mount(ALL);

  function loadImages(s) {
    if (!s) return;
    $$("img[data-src]", s).forEach((im) => {
      im.src = im.dataset.src;
      im.removeAttribute("data-src");
    });
  }
  function loadFilm(s) {
    if (!s) return;
    $$("video[data-vsrc]", s).forEach((v) => {
      v.src = v.dataset.vsrc;
      v.preload = "auto";
      v.removeAttribute("data-vsrc");
    });
  }

  /* Films: they start from the top when their slide arrives, and rest on their last image. */
  const films = (s) => $$("video", s);
  let filmTimer = 0;
  function play(s) {
    clearTimeout(filmTimer);
    films(s).forEach((v) => {
      v.classList.remove("rolling");
      v.pause();
      try { v.currentTime = 0; } catch (e) { /* not loaded yet */ }
      filmTimer = setTimeout(() => {
        const p = v.play();
        if (p) p.catch(() => {});
      }, 700);
      v.onplaying = () => v.classList.add("rolling");
    });
  }
  const stop = (s) => s && films(s).forEach((v) => v.pause());

  /* The year runs back from 2027 to 1927 (slide 1927, arrived at from slide 2027): the boutique flies past,
     archive pictures stream by while the year counts down, fast then slowing, and the gazette lands. */
  const rewind = { play: null, stop: () => {} };
  const rw = $(".rw", stage);
  if (rw) {
    const FROM = 2027, TO = 1927, FAR = -3800, NEAR = 900, GAP = 190, SIZES = [300, 230, 340];
    const pose = (x, y, z) => `perspective(1400px) translate3d(${x}px, ${y}px, ${z}px)`;
    let j = 0;
    const items = $$("img", rw).map((img) => {
      const el = document.createElement("div"), frame = document.createElement("div"), role = img.dataset.role || "pass";
      const it = { el, role };
      el.className = "fl-item rw-" + role;
      frame.className = "fl-frame";
      if (role === "start") Object.assign(it, { x: 0, y: -40, w: 1180 });
      else if (role === "end") Object.assign(it, { x: 0, y: -10, w: 600 });
      else {
        const a = j * 2.39996, r = 420 + (j % 3) * 120;
        Object.assign(it, { x: Math.round(Math.cos(a) * r * 1.5), y: Math.round(Math.sin(a) * r * 0.78), w: SIZES[j % 3] });
        j++;
      }
      frame.style.width = it.w + "px";
      el.style.zIndex = role === "pass" ? 100 - j : 150;
      img.replaceWith(el);
      frame.append(img);
      if (img.dataset.year) frame.append(Object.assign(document.createElement("span"), { className: "rw-tag", textContent: img.dataset.year }));
      el.append(frame);
      return it;
    });
    const start = items.find((i) => i.role === "start"), end = items.find((i) => i.role === "end"), pass = items.filter((i) => i.role === "pass");
    const year = $(".rw-year", rw), ease = (f) => 1 - Math.pow(1 - f, 3);
    let raf = 0, timers = [];
    rewind.stop = () => {
      cancelAnimationFrame(raf);
      timers.forEach(clearTimeout);
      timers = [];
      items.forEach((it) => it.el.getAnimations().forEach((a) => a.cancel()));
      rw.classList.remove("run", "land");
      year.textContent = "";
    };
    rewind.play = () => {
      rewind.stop();
      if (reduced) return;
      rw.classList.add("run");
      year.textContent = FROM;
      year.animate([{ top: "880px" }, { top: "540px" }], { duration: 1100, easing: E });
      start.el.animate([{ transform: pose(start.x, start.y, 0), opacity: 1 }, { opacity: 1, offset: 0.4 }, { transform: pose(start.x, start.y, NEAR), opacity: 0 }], { duration: 1100, delay: 250, easing: "cubic-bezier(.5,0,.9,.6)", fill: "both" });
      pass.forEach((it, i) => it.el.animate([{ transform: pose(it.x, it.y, FAR), opacity: 0 }, { opacity: 1, offset: 0.14 }, { opacity: 1, offset: 0.82 }, { transform: pose(it.x, it.y, NEAR), opacity: 0 }], { duration: 2500, delay: 600 + i * GAP, fill: "both" }));
      const land = 600 + pass.length * GAP + 300, total = land + 1500, t0 = performance.now();
      end.el.animate([{ transform: pose(end.x, end.y, FAR), opacity: 0 }, { opacity: 1, offset: 0.25 }, { transform: pose(end.x, end.y, 0), opacity: 1 }], { duration: 2300, delay: land, easing: "cubic-bezier(.16,1,.3,1)", fill: "both" });
      const tick = (now) => {
        const f = Math.min(1, Math.max(0, (now - t0 - 300) / total));
        year.textContent = Math.round(FROM + (TO - FROM) * ease(f));
        if (f < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
      timers.push(setTimeout(() => rw.classList.add("land"), land + 2100), setTimeout(rewind.stop, land + 3000));
    };
  }

  ALL.forEach((s) => {
    s._steps = Math.max(0, ...$$("[data-step]", s).map((e) => +e.dataset.step));
  });
  function applyStep(s, step) {
    s.classList.toggle("s1", step >= 1);
    $$("[data-step]", s).forEach((e) => {
      const k = +e.dataset.step;
      e.classList.toggle("on", step >= k);
      e.classList.toggle("at", step === k);
      e.classList.toggle("past", step > k);
    });
  }

  /* ---------------------------------------------------------------- Transitions */
  const finish = () => state.end && state.end();
  function transition(from, to, type, back) {
    finish();
    if (reduced && type !== "none") type = "fade";
    if (back && !["pan", "none", "dissolve"].includes(type)) type = "fade";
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
    if (type === "pan") {
      const dir = back ? -1 : 1;
      A(from, [{ transform: "none" }, { transform: `translateX(${-100 * dir}%)` }], 1100);
      A(to, [{ transform: `translateX(${100 * dir}%)` }, { transform: "none" }], 1100);
    } else if (type === "dissolve") {
      A(to, [{ opacity: 0 }, { opacity: 1 }], 1300, IO);
    } else if (type === "rewind") {
      // 2027 back to 1927: the rewind itself is played by rewind.play()
      A(to, [{ opacity: 0 }, { opacity: 1 }], 350, E);
    } else if (type === "zoomin") {
      // the newspaper lying on slide 1927 comes forward until its page fills the screen
      const o = { transformOrigin: "0 0" };
      A(to, [{ opacity: 0 }, { opacity: 1 }], 450, E);
      A($(".gz-page", to), [{ ...o, transform: "translate(713px, 145px) scale(0.2575)" }, { ...o, transform: "none" }], 2300, IO);
    } else {
      A(to, [{ opacity: 0 }, { opacity: 1 }], 900, E); // fade, clock (the dial: dial.js)
    }
    let ended = false;
    state.end = () => {
      if (ended) return;
      ended = true;
      anims.forEach((a) => a.cancel());
      from.classList.remove("is-leaving");
      state.end = null;
    };
    Promise.all(anims.map((a) => a.finished)).then(() => state.end && state.end(), () => {});
  }

  /* ---------------------------------------------------------------- Navigation */
  function go(index, step, opts) {
    const to = ALL[index];
    finish();
    const from = $(".slide.is-active", stage);
    if (to === from && !opts.force) return setStep(step);
    loadImages(to);
    loadFilm(to);
    to.classList.add("snap");
    applyStep(to, step);
    void to.offsetWidth;
    to.classList.remove("snap");
    transition(from === to ? null : from, to, opts.instant ? "none" : to.dataset.transition || "pan", opts.back);
    stop(from);
    if (rewind.play) {
      const runs = to.id === "1927" && from && from.id === "2027" && !opts.instant && !opts.back;
      runs ? rewind.play() : rewind.stop();
    }
    if (to.dataset.act && !reduced && !opts.instant && !opts.back) DeckDial.open(to);
    // Slide 2027 leaves by itself: the year starts running back (never when coming back to it).
    clearTimeout(state.auto);
    if (to.classList.contains("auto") && !opts.back && !reduced && !PRINT) {
      const leave = () => {
        if (ALL[state.i] !== to || !V) return;
        const grid = $(".vw-grid");
        if (root.classList.contains("gated") || document.hidden || (grid && getComputedStyle(grid).display !== "none" && getComputedStyle(grid).visibility !== "hidden")) {
          state.auto = setTimeout(leave, 800);
          return;
        }
        V.next();
      };
      state.auto = setTimeout(leave, 2200);
    }
    state.i = index;
    state.step = step;
    play(to);
    loadImages(ALL[index + 1]);
    loadFilm(ALL[index + 1]);
    loadImages(ALL[index - 1]);
    $("#live").textContent = to.dataset.label;
  }
  function setStep(step) {
    const s = ALL[state.i];
    state.step = Math.max(0, Math.min(s._steps, step));
    applyStep(s, state.step);
  }
  function stepBy(d) {
    const s = ALL[state.i];
    if (d > 0 && state.step < s._steps) return setStep(state.step + 1), true;
    if (d < 0 && state.step > 0) return setStep(state.step - 1), true;
    return false;
  }

  /* ---------------------------------------------------------------- Print: every slide at its last step */
  function preparePrint() {
    ALL.forEach((s) => {
      loadImages(s);
      s.classList.add("snap");
      applyStep(s, s._steps);
    });
  }
  addEventListener("beforeprint", preparePrint);
  addEventListener("afterprint", () =>
    ALL.forEach((s, i) => {
      applyStep(s, i === state.i ? state.step : 0);
      s.classList.remove("snap");
    }),
  );

  // The small seconds beat once a second on the chapter page on screen.
  if (!reduced && !PRINT) setInterval(() => ALL[state.i].dataset.act && DeckDial.beat(ALL[state.i]), 1000);

  const fit = () => root.style.setProperty("--scale", Math.min(innerWidth / 1920, innerHeight / 1080));
  addEventListener("resize", fit);
  fit();

  let V = null;
  function start() {
    if (PRINT) {
      ALL[0].classList.add("is-active");
      preparePrint();
      Promise.all($$("img", stage).map((i) => (i.complete ? 0 : new Promise((r) => (i.onload = i.onerror = r))))).then(
        () => (root.dataset.ready = "print"),
      );
      return;
    }
    const [hid, hstep] = decodeURIComponent(location.hash.slice(1)).split("@"); // #id or #id@step
    if (hstep) history.replaceState(null, "", location.search + "#" + hid);
    V = DeckViewer.mount({
      slides: ALL.map((s) => ({ id: s.id, label: s.dataset.label })),
      show: (i, st, instant) => go(i, st === "end" ? ALL[i]._steps : st, { instant, back: i < state.i, force: V === null }),
      step: stepBy,
      stage,
      thumb: (i) => {
        const c = ALL[i].cloneNode(true);
        loadImages(c);
        $$("video", c).forEach((v) => v.remove());
        applyStep(c, ALL[i]._steps);
        c.classList.remove("is-leaving");
        c.classList.add("is-active", "snap", "still");
        return c;
      },
    });
    const k = ALL.findIndex((s) => s.id === hid);
    if (k >= 0 && hstep) V.go(k, +hstep);
  }
  (document.fonts ? Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1500))]) : Promise.resolve()).then(start);
  window.deck = { go: (id, st = 0) => V && V.goId(id, st), state };
})();
