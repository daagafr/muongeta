// Quins articles es veuen i en quin ordre. Sense pantalla ni navegador, perquè es pugui provar amb Node.
(function () {
  const ENCAIXA = 3; // com una paraula del tema al títol

  const vigents = (temes, triats) => triats.filter((id) => temes.some((t) => t.id === id));

  // Sense cap tema triat, hi compten tots. Els autors que segueixes, sempre.
  function encaix(article, triats) {
    const motius = Object.entries(article.temes)
      .filter(([id]) => !triats.length || triats.includes(id) || id === "autors")
      .map(([tema, e]) => ({ tema, ...e }))
      .sort((a, b) => b.punts - a.punts);
    return { article, motius, punts: motius.reduce((s, m) => s + m.punts, 0) };
  }

  const deLaVista = (articles, vista) =>
    vista === "setmana" ? articles : articles.filter((a) => a.dia === vista);

  function reparteix(articles, { vista, triats, llegits, amagaLlegits }) {
    const candidats = deLaVista(articles, vista);
    const visibles = amagaLlegits ? candidats.filter((a) => !llegits[a.id]) : candidats;
    const ordenats = visibles
      .map((a) => encaix(a, triats))
      .sort((a, b) =>
        b.punts - a.punts || b.article.dia.localeCompare(a.article.dia) || b.article.id.localeCompare(a.article.id));
    return {
      encaixen: ordenats.filter((x) => x.punts >= ENCAIXA),
      altres: ordenats.filter((x) => x.punts < ENCAIXA),
      amagats: candidats.length - visibles.length,
    };
  }

  // Per què surt un article, en una línia: primer les paraules del títol, sense repetir-ne cap
  // ni posar «black hole» si ja hi ha «primordial black hole».
  function paraules(motius, maxim = 4) {
    const totes = [...new Set([...motius.flatMap((m) => m.titol), ...motius.flatMap((m) => m.resum)])];
    const dins = (p) => totes.some((q) => q !== p && q.toLowerCase().includes(p.toLowerCase()));
    return totes.filter((p) => !dins(p)).slice(0, maxim);
  }

  globalThis.Seleccio = { ENCAIXA, vigents, encaix, reparteix, paraules };
})();
