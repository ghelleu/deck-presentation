/* Moteur du deck HOW · Ultra Violet. La plateforme (../shared/) gère l'accès, la barre, les touches,
   les vignettes et le PDF. Ce fichier confie les slides au lecteur et ajoute un seul comportement propre :
   au survol d'un numéro, d'une zone ou d'une ligne de légende, la zone correspondante s'allume sur le plan. */
(async function () {
  const root = document.documentElement;
  const stage = document.getElementById("stage");
  const slides = [...stage.querySelectorAll(".slide")];
  await window.DECK_I18N;

  // plans : survol des zones (souris seulement, aucune touche)
  slides.forEach((s) => {
    const items = [...s.querySelectorAll("[data-zone]")];
    if (!items.length) return;
    const light = (z) => items.forEach((el) => el.classList.toggle("hot", el.dataset.zone === z));
    items.forEach((el) => {
      el.addEventListener("mouseenter", () => light(el.dataset.zone));
      el.addEventListener("mouseleave", () => light(null));
    });
  });

  if (new URLSearchParams(location.search).has("print")) {
    root.classList.add("print");
    slides.forEach((s) => s.classList.add("all-steps"));
    return;
  }

  let cur = 0;
  const nSteps = (s) => { const e = s.querySelector("[data-steps]"); return e ? +e.dataset.steps : 0; };
  const setStep = (s, k) => { s.dataset.step = k; for (let j = 1; j <= 4; j++) s.classList.toggle("s" + j, k >= j); };
  // un clic sur une slide a etapes fait avancer l'etape
  slides.forEach((s) => { if (nSteps(s)) s.addEventListener("click", () => { const n = nSteps(s), k = +(s.dataset.step || 0); setStep(s, k >= n ? 0 : k + 1); }); });

  const fit = () => stage.style.setProperty("--k", Math.min(innerWidth / 1920, innerHeight / 1080));
  addEventListener("resize", fit);
  fit();

  DeckViewer.mount({
    stage,
    slides: slides.map((s) => ({ id: s.id, label: s.dataset.label || s.id })),
    show(i, step, instant) {
      cur = i;
      slides.forEach((s, k) => s.classList.toggle("on", k === i));
      const n = nSteps(slides[i]);
      setStep(slides[i], step === "end" ? n : Math.min(step || 0, n));
    },
    step(d) {
      const s = slides[cur], n = nSteps(s), k = +(s.dataset.step || 0) + d;
      if (!n || k < 0 || k > n) return false;
      setStep(s, k);
      return true;
    },
    thumb(i) {
      const c = slides[i].cloneNode(true);
      c.classList.add("on", "all-steps");
      return c;
    },
  });
})();
