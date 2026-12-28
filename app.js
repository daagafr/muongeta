(function () {
  const dades = globalThis.MUONGETA;
  const { ENCAIXA, vigents, encaix, reparteix, paraules } = globalThis.Seleccio;
  const Temes = globalThis.Temes;
  const Aparell = globalThis.Aparell; // només hi és dins de l'app d'Android
  const CLAU = "muongeta";
  const DIES = ["diumenge", "dilluns", "dimarts", "dimecres", "dijous", "divendres", "dissabte"];
  const CURTS = ["dg", "dl", "dt", "dc", "dj", "dv", "ds"];
  const MESOS = ["de gener", "de febrer", "de març", "d’abril", "de maig", "de juny", "de juliol", "d’agost",
    "de setembre", "d’octubre", "de novembre", "de desembre"];
  const MASSA_DIES = 4;
  const COLORS = 16; // els --m0, --m1... d'estil.css
  const AUTORS = 10; // els que es veuen en obrir un article

  const $ = (id) => document.getElementById(id);

  // ---- El que recorda el navegador

  const buit = () => ({ triats: [], llegits: {}, desats: {}, amagaLlegits: false, meus: [], autors: [] });
  let memoria = buit();
  let potDesar = true;

  function recorda() {
    try {
      memoria = { ...buit(), ...JSON.parse(localStorage.getItem(CLAU)) };
    } catch {
      potDesar = false;
    }
  }

  // Torna a llegir abans d'escriure: hi pot haver una altra pestanya oberta.
  function canvia(fes) {
    if (potDesar) recorda();
    fes(memoria);
    try {
      localStorage.setItem(CLAU, JSON.stringify(memoria));
    } catch {
      potDesar = false;
      avisos();
    }
  }

  // ---- Els temes: els de la pàgina i els que s'ha fet qui la llegeix

  const temes = () => [...dades.temes, ...memoria.meus];
  const triats = () => vigents(temes(), memoria.triats);
  const nomDe = (id) => id === "autors" ? "Autors que segueixes" : temes().find((t) => t.id === id)?.nom ?? id;
  // Els de la pàgina, pel seu lloc a temes.toml. Els autors, amb tinta; el que no és de cap tema, gris.
  function colorDe(id) {
    if (id === "autors") return "var(--tinta)";
    const i = dades.temes.findIndex((t) => t.id === id);
    const n = i < 0 ? memoria.meus.find((t) => t.id === id)?.color : i % COLORS;
    return n === undefined ? "var(--fluix)" : `var(--m${n})`;
  }
  function colorLliure() {
    const usos = Array(COLORS).fill(0);
    dades.temes.forEach((_, i) => usos[i % COLORS]++);
    for (const t of memoria.meus) usos[t.color]++;
    return usos.indexOf(Math.min(...usos));
  }

  // Per què encaixa cada article. Es calcula quan s'ha de veure, i torna a començar si canvien els temes.
  let preparats = null;
  let fets = new WeakMap();
  const plans = new WeakMap();
  const pla = (a) => plans.get(a) ?? plans.set(a, Temes.aPunt(a)).get(a);
  const prepara = (t) => Temes.prepara({ ...t, categories: t.categories.length ? t.categories : dades.categories });

  function puntua(articles) {
    preparats ??= temes().map(prepara);
    for (const a of articles) {
      if (!fets.has(a)) {
        const encaixos = preparats.map((t) => [t.id, Temes.encaixa(t, pla(a))]);
        encaixos.push(["autors", Temes.encaixaAutors(memoria.autors, a)]);
        fets.set(a, Object.fromEntries(encaixos.filter(([, e]) => e)));
      }
      a.temes = fets.get(a);
    }
    return articles;
  }

  // El que l'avís del matí ha de saber quan la pàgina no és oberta.
  function regles() {
    const ids = triats();
    Aparell?.regles(JSON.stringify({
      temes: temes().filter((t) => !ids.length || ids.includes(t.id))
        .map((t) => ({ nom: t.nom, paraules: t.paraules, categories: t.categories.length ? t.categories : dades.categories })),
      autors: memoria.autors,
      vist: dades.dies[0] ?? "",
    }));
  }

  function canviaTemes(fes) {
    canvia(fes);
    preparats = null;
    fets = new WeakMap();
    regles();
  }

  let vista = dades.dies[0] ?? "setmana";

  // ---- Peces

  function el(nom, props = {}, ...fills) {
    const e = Object.assign(document.createElement(nom), props);
    for (const [k, v] of Object.entries(props)) if (k.startsWith("aria-")) e.setAttribute(k, v);
    e.append(...fills.filter((f) => f !== null));
    return e;
  }

  function mongeta(color) {
    const caixa = el("span");
    caixa.innerHTML = '<svg class="mongeta" aria-hidden="true"><use href="#mongeta"/></svg>';
    if (color) caixa.firstChild.style.setProperty("--color", color);
    return caixa.firstChild;
  }

  function ambFormules(e, text) {
    for (const tros of text.split(/(\$[^$]+\$)/)) {
      if (tros.length > 2 && tros.startsWith("$") && tros.endsWith("$")) {
        const span = el("span");
        katex.render(tros.slice(1, -1), span, { throwOnError: false, errorColor: "inherit", strict: false });
        e.append(span);
      } else {
        e.append(tros);
      }
    }
    return e;
  }

  const data = (iso) => new Date(iso + "T12:00:00");
  const diaIMes = (iso) => `${data(iso).getDate()} ${MESOS[data(iso).getMonth()]}`;
  const dataLlarga = (iso) => `${DIES[data(iso).getDay()]} ${diaIMes(iso)}`;
  const periode = (de, a) => `Del ${de.slice(0, 7) === a.slice(0, 7) ? data(de).getDate() : diaIMes(de)} al ${diaIMes(a)}`;
  const majuscula = (s) => s[0].toUpperCase() + s.slice(1);


  // Els autors d'un article. Tocar-ne un és seguir-lo o deixar-lo de seguir.
  const segueix = (nom) => memoria.autors.some((s) => Temes.mateix(s, nom));
  function signen(a) {
    const surten = a.autors.filter((nom, i) => i < AUTORS || segueix(nom));
    const mes = a.autors.length + a.mesAutors - surten.length;
    const noms = surten.map((nom) => {
      const b = el("button", { type: "button", title: "Segueix-lo o deixa de seguir-lo", "aria-pressed": segueix(nom) }, nom);
      b.onclick = () => {
        const ja = segueix(nom);
        canviaTemes((m) => { m.autors = ja ? m.autors.filter((s) => !Temes.mateix(s, nom)) : [...m.autors, nom]; });
        b.setAttribute("aria-pressed", !ja);
        autors();
      };
      return b;
    });
    return el("p", { className: "fitxa autors" }, ...noms.flatMap((b, i) => i ? [", ", b] : [b]), mes ? ` i ${mes} més` : "");
  }

  // ---- Un article

  // Plegat, les paraules que l'han fet sortir. Obert, de quin tema és cadascuna.
  const perQue = (motius, obert) => obert
    ? motius.map((m) => `${nomDe(m.tema)}: ${paraules([m], Infinity).join(", ")}`).join(". ")
    : paraules(motius).join(", ");

  function fila({ article: a, motius }) {
    const menja = el("button", { type: "button", className: "menja", "aria-label": "Per llegir" },
      mongeta(colorDe(motius[0]?.tema)));
    const titol = ambFormules(el("button", { type: "button", "aria-expanded": "false" }), a.titol);
    const motiu = motius.length ? el("p", { className: "motius" }, perQue(motius, false)) : null;
    const li = el("li", { className: "article" }, menja, el("div", {}, el("h3", {}, titol), motiu));

    const llegit = (si) => {
      canvia((m) => { if (si) m.llegits[a.id] = a.dia; else delete m.llegits[a.id]; });
      pinta();
    };
    const pinta = () => {
      const si = Boolean(memoria.llegits[a.id]);
      li.classList.toggle("llegit", si);
      menja.setAttribute("aria-pressed", !si);
      menja.title = si ? "Marca com a no llegit" : "Marca com a llegit";
    };

    let detall = null;
    titol.onclick = () => {
      const obre = titol.getAttribute("aria-expanded") === "false";
      if (obre && !detall) li.append(detall = detalls(a));
      if (detall) detall.hidden = !obre;
      if (motiu) motiu.textContent = perQue(motius, obre);
      titol.setAttribute("aria-expanded", obre);
      if (obre) llegit(true);
    };
    menja.onclick = () => llegit(!memoria.llegits[a.id]);
    pinta();
    return li;
  }

  function detalls(a) {
    const desa = el("button", { type: "button" });
    const pinta = () => { desa.textContent = memoria.desats[a.id] ? "Treu dels desats" : "Desa"; };
    desa.onclick = () => {
      const { temes: _, ...article } = a;
      canvia((m) => { if (m.desats[a.id]) delete m.desats[a.id]; else m.desats[a.id] = { ...article, desat: Date.now() }; });
      pinta();
      menu();
    };
    pinta();
    return el("div", { className: "detall" },
      ambFormules(el("p", { lang: "en" }), a.resum),
      signen(a),
      el("p", { className: "fitxa" }, `${majuscula(dataLlarga(a.dia))}, ${a.categories.join(", ")}`),
      el("div", { className: "accions" },
        el("a", { href: `https://arxiv.org/abs/${a.id}`, target: "_blank", rel: "noopener" }, "Obre’l a l’arXiv"), desa));
  }

  const files = (xs) => el("ol", { className: "articles" }, ...xs.map(fila));

  // Les files d'un plec no es fan fins que s'obre: poden ser centenars.
  function plec(xs) {
    if (!xs.length) return null;
    const d = el("details", {}, el("summary", {}, xs.length === 1 ? "1 article més" : `${xs.length} articles més`));
    d.addEventListener("toggle", () => d.append(files(xs)), { once: true });
    return d;
  }

  const buida = (text) => el("div", { className: "buida" }, mongeta(), el("p", {}, text));

  // ---- La pantalla

  function avisos() {
    const fa = dades.actualitzat && Math.floor((Date.now() - data(dades.actualitzat)) / 864e5);
    $("avisos").replaceChildren(...[
      dades.privada ? "Versió privada, amb temes que no són a la pàgina compartida. No la publiquis." : null,
      fa > MASSA_DIES ? `Fa ${fa} dies que no arriben articles nous. L’última vegada va ser ${dataLlarga(dades.actualitzat)}.` : null,
      potDesar ? null : "Aquest navegador no deixa desar res: quan tanquis la pàgina es perdrà el que hagis triat, llegit i desat.",
    ].filter(Boolean).map((t) => el("p", {}, t)));
  }

  function menu() {
    const n = Object.keys(memoria.desats).length;
    $("quants-desats").textContent = n || "";
    document.querySelector("header button").hidden = !n && vista !== "desats";
    for (const b of document.querySelectorAll("[data-vista]"))
      b.setAttribute("aria-pressed", b.dataset.vista === vista || (vista === "setmana" && dades.dies.includes(b.dataset.vista)));
  }

  function filtre() {
    const ids = triats();
    const noms = ids.map(nomDe);
    $("triats").textContent = !ids.length ? "Tots els temes" : ids.length > 2 ? `${noms[0]} i ${ids.length - 1} més` : noms.join(" i ");
    $("temes").classList.toggle("tots", !ids.length);
    for (const b of $("temes").querySelectorAll("[data-tema]")) b.setAttribute("aria-pressed", ids.includes(b.dataset.tema));
    $("amaga").textContent = memoria.amagaLlegits ? "Ensenya els llegits" : "Amaga els llegits";
  }

  function botons() {
    const boto = (t) => {
      const b = el("button", { type: "button" }, mongeta(colorDe(t.id)), t.nom);
      b.dataset.tema = t.id;
      return b;
    };
    $("temes").replaceChildren(...dades.temes.map(boto), ...memoria.meus.map((t) =>
      el("div", {}, boto(t), el("button", { type: "button", className: "edita", onclick: () => edita(t), "aria-label": `Edita ${t.nom}` }, "Edita"))));
  }

  function autors() {
    $("autors").replaceChildren(...memoria.autors.map((nom) => el("li", {}, mongeta(colorDe("autors")), el("span", {}, nom),
      el("button", { type: "button", className: "edita", "aria-label": `Deixa de seguir ${nom}`, onclick: () => {
        canviaTemes((m) => { m.autors = m.autors.filter((s) => s !== nom); });
        tot();
      } }, "Treu"))));
  }

  function llista() {
    const desats = vista === "desats";
    $("filtre").hidden = desats;
    $("titol").classList.toggle("amagat", !desats);
    $("titol").textContent = desats ? "Desats" : vista !== "setmana" ? majuscula(dataLlarga(vista))
      : dades.dies.length ? periode(dades.dies.at(-1), dades.dies[0]) : "Setmana";
    if (desats) {
      const xs = Object.values(memoria.desats).sort((a, b) => b.desat - a.desat);
      $("llista").replaceChildren(...xs.length
        ? [files(puntua(xs).map((a) => encaix(a, []))), el("button", { type: "button", id: "bibtex", onclick: exporta }, "Exporta’ls en BibTeX")]
        : [buida("No tens cap article desat")]);
      return;
    }
    const { encaixen, altres, amagats } = reparteix(puntua(vista === "setmana" ? dades.articles : dades.articles.filter((a) => a.dia === vista)),
      { vista, triats: triats(), llegits: memoria.llegits, amagaLlegits: memoria.amagaLlegits });
    $("compte").textContent = encaixen.length === 1 ? "1 article" : `${encaixen.length} articles`;
    $("llista").replaceChildren(...[
      encaixen.length ? files(encaixen)
        : buida(!dades.dies.length ? "Encara no s’ha baixat cap article" : amagats ? "Ja els has llegit tots" : "No n’hi ha cap que hi encaixi bé"),
      plec(altres),
    ].filter(Boolean));
  }

  function tot() {
    menu();
    botons();
    autors();
    filtre();
    llista();
  }

  // ---- Fer-se un tema

  const editor = $("editor");
  const camps = editor.querySelector("form").elements;
  let editant = null;

  function edita(t) {
    editant = memoria.meus.some((x) => x.id === t?.id) ? t : null;
    $("editor-titol").textContent = editant ? "Edita el tema" : "Tema nou";
    $("esborra").hidden = !editant;
    omple(t ?? { nom: "", paraules: [], categories: [] });
    if (!editor.open) editor.showModal();
  }
  function omple(t) {
    camps.nom.value = t.nom;
    camps.paraules.value = t.paraules.join(", ");
    for (const b of $("categories").children) b.setAttribute("aria-pressed", t.categories.includes(b.textContent));
    prova();
  }
  const escrit = () => ({
    nom: camps.nom.value.trim(),
    paraules: Temes.llista(camps.paraules.value),
    categories: [...$("categories").querySelectorAll('[aria-pressed="true"]')].map((b) => b.textContent),
  });

  // Mentre s'escriu, què en sortiria: així es veu si les paraules són massa amples o massa estretes.
  function prova() {
    const t = escrit();
    const tema = prepara(t);
    const surten = tema.paraules.length ? dades.articles.filter((a) => Temes.encaixa(tema, pla(a))?.punts >= ENCAIXA) : [];
    $("prova").replaceChildren(...!t.paraules.length ? [] : [
      el("p", {}, !surten.length ? "Aquesta setmana no n’hi hauria cap." : surten.length === 1 ? "Aquesta setmana n’hi hauria 1:" : `Aquesta setmana n’hi hauria ${surten.length}:`),
      el("ul", {}, ...surten.slice(0, 3).map((a) => ambFormules(el("li", {}), a.titol))),
    ]);
  }

  let espera;
  editor.addEventListener("input", () => { clearTimeout(espera); espera = setTimeout(prova, 200); });
  editor.addEventListener("paste", (e) => {
    const t = Temes.llegeix(e.clipboardData.getData("text"));
    if (t) { e.preventDefault(); omple(t); }
  });
  $("categories").append(...dades.categories.map((c) => el("button", { type: "button", "aria-pressed": "false" }, c)));
  $("categories").onclick = (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    b.setAttribute("aria-pressed", b.getAttribute("aria-pressed") !== "true");
    prova();
  };
  editor.querySelector("form").onsubmit = (e) => {
    const t = escrit();
    if (!t.nom || !prepara(t).paraules.length) return e.preventDefault();
    canviaTemes((m) => {
      if (editant) m.meus = m.meus.map((x) => x.id === editant.id ? { ...x, ...t } : x);
      else {
        const nou = { id: `meu-${Date.now().toString(36)}`, color: colorLliure(), ...t };
        m.meus = [...m.meus, nou];
        if (m.triats.length) m.triats = [...m.triats, nou.id];
      }
    });
    tot();
  };
  $("esborra").onclick = () => {
    canviaTemes((m) => {
      m.meus = m.meus.filter((x) => x.id !== editant.id);
      m.triats = m.triats.filter((id) => id !== editant.id);
    });
    editor.close();
    tot();
  };
  $("tanca").onclick = () => editor.close();
  $("comparteix").onclick = async () => {
    const t = escrit();
    if (t.nom && t.paraules.length) $("comparteix").textContent = await passa(Temes.escriu(t)) ? "Copiat" : "Comparteix";
  };

  // ---- Treure coses de la pàgina

  // Torna cert si ho ha deixat al porta-retalls, que és on no es veu que hagi passat res.
  async function passa(text) {
    if (Aparell) return Aparell.comparteix(text), false;
    if (navigator.share) return navigator.share({ text }).catch(() => {}), false;
    return navigator.clipboard.writeText(text).then(() => true, () => false);
  }

  function exporta() {
    const text = globalThis.BibTeX.escriu(Object.values(memoria.desats).sort((a, b) => b.desat - a.desat));
    if (Aparell) return Aparell.comparteix(text);
    const a = el("a", { download: "muongeta.bib", href: URL.createObjectURL(new Blob([text], { type: "application/x-bibtex" })) });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  // ---- Engega

  recorda();
  $("dies").append(...[...dades.dies].reverse().map((d) => {
    const b = el("button", { type: "button", "aria-label": dataLlarga(d) }, mongeta(),
      el("span", {}, `${CURTS[data(d).getDay()]} ${data(d).getDate()}`));
    b.dataset.vista = d;
    return b;
  }));
  $("temes").onclick = (e) => {
    const id = e.target.closest("button")?.dataset.tema;
    if (!id) return;
    canvia((m) => {
      const ara = vigents(temes(), m.triats);
      m.triats = ara.includes(id) ? ara.filter((x) => x !== id) : [...ara, id];
    });
    regles();
    tot();
  };
  $("afegeix").onclick = () => edita(null);
  $("segueix").onsubmit = (e) => {
    e.preventDefault();
    const nom = $("autor").value.trim().replace(/\s+/g, " ");
    if (nom && !segueix(nom)) canviaTemes((m) => { m.autors = [...m.autors, nom]; });
    $("autor").value = "";
    tot();
  };
  $("amaga").onclick = () => { canvia((m) => { m.amagaLlegits = !m.amagaLlegits; }); tot(); };
  document.body.addEventListener("click", (e) => {
    const b = e.target.closest("[data-vista]");
    if (!b) return;
    vista = b.dataset.vista;
    tot();
  });

  // ---- Dins de l'app

  if (Aparell) {
    const [boto, hora] = $("avis").children;
    const pinta = () => {
      const quan = Aparell.avis();
      boto.setAttribute("aria-pressed", Boolean(quan));
      hora.hidden = !quan;
      if (quan) hora.value = quan;
    };
    $("avis").hidden = false;
    boto.onclick = () => { Aparell.avisa(Aparell.avis() ? "" : "08:00"); pinta(); };
    hora.onchange = () => { if (hora.value) Aparell.avisa(hora.value); };
    // L'app ho crida quan algú hi comparteix un tema, i quan Android contesta si deixa enviar avisos.
    globalThis.rebut = () => {
      const t = Temes.llegeix(Aparell.arribat());
      if (t) edita(t);
      pinta();
    };
    // El botó d'enrere: tanca el que hi hagi obert, i si no hi ha res, surt.
    globalThis.enrere = () => {
      if (editor.open) editor.close();
      else if (vista === "desats") { vista = dades.dies[0] ?? "setmana"; tot(); }
      else return false;
      return true;
    };
  }

  avisos();
  tot();
  regles();
  globalThis.rebut?.();
})();
