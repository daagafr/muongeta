// Com encaixa un article amb un tema o amb un autor, i els temes escrits com a text. Sense pantalla.
// L'app d'Android en té una còpia per a l'avís del matí (Filtre.java): si això canvia, allò també.
(function () {
  const PUNTS_TITOL = 3, PUNTS_RESUM = 1, PUNTS_AUTOR = 5;
  const GREC = {
    "α": "alpha", "β": "beta", "γ": "gamma", "δ": "delta", "ε": "epsilon", "ζ": "zeta", "η": "eta",
    "θ": "theta", "κ": "kappa", "λ": "lambda", "μ": "mu", "µ": "mu", "ν": "nu", "ξ": "xi", "π": "pi",
    "ρ": "rho", "σ": "sigma", "τ": "tau", "φ": "phi", "ϕ": "phi", "χ": "chi", "ψ": "psi", "ω": "omega",
    "Γ": "Gamma", "Δ": "Delta", "Θ": "Theta", "Λ": "Lambda", "Ξ": "Xi", "Π": "Pi", "Σ": "Sigma",
    "Φ": "Phi", "Ψ": "Psi", "Ω": "Omega",
  };

  // Sense fórmules ni guions, per buscar-hi paraules.
  const pla = (s) => s
    .replace(/\\(?:text[a-z]*|math[a-z]*|rm|it|bf|cal|left|right)(?![A-Za-z])/g, "")
    .replace(/\\([A-Za-z]+)\s*/g, "$1")
    .replace(/\\.|[$_^{}]/g, "")
    .replace(/[\u0370-\u03ffµ]/g, (c) => GREC[c] ?? c)
    .replace(/[-\u2010-\u2015\s~]+/g, " ").trim();

  // Una manera d'escriure una paraula clau. Guió i espai són el mateix, el plural hi entra sol, i un `*`
  // al final vol dir «i tot el que continuï així». Les sigles en majúscules (MAGIC, CTA) les distingeixen.
  function forma(text) {
    const obert = text.endsWith("*");
    const plana = pla(obert ? text.slice(0, -1) : text);
    if (!/[\p{L}\p{N}]/u.test(plana)) return null;
    const sigla = plana === plana.toUpperCase() && (plana.match(/\p{L}/gu) ?? []).length > 1;
    const arrel = sigla ? plana : plana.toLowerCase();
    const lletra = "[\\p{L}\\p{N}_]";
    const patro = new RegExp(`(?<!${lletra})${arrel.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")}`
      + (obert ? `${lletra}*` : `(?:e?s)?(?!${lletra})`), "u");
    return { text, obert, sigla, arrel, patro };
  }

  // Un tema, a punt per comparar. Els sinònims, separats per `|`, compten com una sola paraula.
  const prepara = (tema) => ({
    id: tema.id,
    categories: new Set(tema.categories),
    paraules: [...new Set(tema.paraules)]
      .map((p) => p.split("|").map((f) => forma(f.trim())).filter(Boolean)).filter((formes) => formes.length),
  });

  const aPunt = (article) => {
    const [titol, resum] = [pla(article.titol), pla(article.resum)];
    return { titol, resum, titolMin: titol.toLowerCase(), resumMin: resum.toLowerCase(), categories: article.categories };
  };

  function troba(formes, text, minuscules) {
    for (const f of formes) {
      const on = f.sigla ? text : minuscules;
      const m = on.includes(f.arrel) && f.patro.exec(on);
      if (m) return { forma: f, mostra: f.obert ? m[0] : f.text };
    }
    return null;
  }

  // «gamma-ray burst» ja porta «gamma-ray» a dins: no suma dos cops.
  function senseIncloses(trobades, totes) {
    const dins = (f, g) => f.text !== g.text && ` ${g.arrel.toLowerCase()} `.includes(` ${f.arrel.toLowerCase()} `);
    return trobades.filter((t) => !totes.some((u) => dins(t.forma, u.forma))).map((t) => t.mostra);
  }

  // Per què encaixa l'article amb el tema, o null. Cada paraula compta un sol cop; si és al títol, el del títol.
  function encaixa(tema, a) {
    if (!a.categories.some((c) => tema.categories.has(c))) return null;
    const alTitol = [], alResum = [];
    for (const formes of tema.paraules) {
      const t = troba(formes, a.titol, a.titolMin);
      if (t) { alTitol.push(t); continue; }
      const r = troba(formes, a.resum, a.resumMin);
      if (r) alResum.push(r);
    }
    const titol = senseIncloses(alTitol, alTitol), resum = senseIncloses(alResum, [...alTitol, ...alResum]);
    return titol.length || resum.length ? { punts: PUNTS_TITOL * titol.length + PUNTS_RESUM * resum.length, titol, resum } : null;
  }

  // ---- Autors

  const trossos = (nom) => nom.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().split(/[\s.\-‐–’']+/).filter(Boolean);

  // El mateix cognom i un nom compatible: «J. Garcia» i «Joan Garcia», sí; «Joan Garcia» i «Jordi Garcia», no.
  function mateix(a, b) {
    const [x, y] = [trossos(a), trossos(b)];
    if (!x.length || !y.length || x.at(-1) !== y.at(-1)) return false;
    if (x.length === 1 || y.length === 1) return x.length === y.length;
    const [curt, llarg] = x[0].length < y[0].length ? [x[0], y[0]] : [y[0], x[0]];
    return curt === llarg || (curt.length === 1 && llarg.startsWith(curt));
  }

  function encaixaAutors(seguits, article) {
    const seus = article.autors.filter((a) => seguits.some((s) => mateix(s, a)));
    return seus.length ? { punts: PUNTS_AUTOR * seus.length, titol: seus, resum: [] } : null;
  }

  // ---- Un tema escrit com a text, per passar-lo a algú

  const llista = (s) => [...new Set(s.split(/[,;\n]/).map((x) => x.trim().replace(/\s+/g, " ")).filter(Boolean))];
  const escriu = (t) => `Tema: ${t.nom}\nCategories: ${t.categories.join(", ")}\nParaules: ${t.paraules.join(", ")}\n`;

  function llegeix(text) {
    const m = /^\s*Tema:[ \t]*(.+)\r?\n\s*Categories:[ \t]*(.*)\r?\n\s*Paraules:\s*([\s\S]+)$/i.exec(text);
    if (!m) return null;
    const paraules = llista(m[3]);
    return paraules.length ? { nom: m[1].trim(), categories: llista(m[2]), paraules } : null;
  }

  globalThis.Temes = { pla, prepara, aPunt, encaixa, mateix, encaixaAutors, llista, escriu, llegeix };
})();
