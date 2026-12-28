// Els articles desats, en BibTeX. Sense pantalla.
(function () {
  const especial = { "%": "\\%", "&": "\\&", "#": "\\#", "_": "\\_" };
  // Les fórmules es queden com són; a fora, el que LaTeX no entén tot sol.
  const net = (s) => s.split(/(\$[^$]+\$)/)
    .map((t, i) => i % 2 ? t : t.replace(/(?<!\\)[%&#_]/g, (c) => especial[c])).join("");
  const autor = (nom) => /collaboration|consortium|team\b/i.test(nom) ? `{${net(nom)}}` : net(nom);

  function fitxa(a) {
    const cognom = (a.autors[0] ?? "arXiv").normalize("NFD").replace(/\p{M}/gu, "").split(/\s+/).at(-1).replace(/[^A-Za-z]/g, "");
    const antic = a.id.includes("/");   // hep-ph/9901001
    const any = (antic ? a.id.split("/")[1] : a.id).slice(0, 2);
    const camps = {
      title: `{${net(a.titol)}}`,
      author: [...a.autors.map(autor), ...(a.mesAutors ? ["others"] : [])].join(" and "),
      year: (Number(any) > 90 ? "19" : "20") + any,
      eprint: a.id,
      archivePrefix: "arXiv",
      primaryClass: a.categories[0],
      url: `https://arxiv.org/abs/${a.id}`,
    };
    return `@misc{${cognom || "arXiv"}:${a.id.replace("/", "-")},\n`
      + Object.entries(camps).map(([k, v]) => `  ${k} = {${v}}`).join(",\n") + "\n}\n";
  }

  globalThis.BibTeX = { escriu: (articles) => articles.map(fitxa).join("\n") };
})();
