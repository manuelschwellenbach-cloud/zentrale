import { vonGitHub, vomMac, ordnen } from "./daten.js";

const app = document.getElementById("app");
const amMac = ["localhost", "127.0.0.1"].includes(location.hostname);
const SPEICHER = "zentrale-verbindung";
const heute = iso(new Date());
const z = { daten: null, bereich: null, detail: null, tag: heute, monat: heute.slice(0, 7), suche: "", quelle: "" };

function iso(d) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; }
const datum = (s) => { const [j, m, t] = s.split("-").map(Number); return new Date(j, m - 1, t); };
const lang = (s, o = { day: "numeric", month: "long" }) => datum(s).toLocaleDateString("de-DE", o);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const fein = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/`(.+?)`/g, "<code>$1</code>");
const offenText = (n) => (n === 0 ? "nichts offen" : `${n} offen`);

// Jeder Bereich hat eine eigene Form. Sie taucht überall auf, wo es um ihn geht.
const stern = (n, innen) => Array.from({ length: n * 2 }, (_, i) => {
  const r = i % 2 ? innen : 48, w = (i * Math.PI) / n - Math.PI / 2;
  return `${(50 + r * Math.cos(w)).toFixed(1)},${(50 + r * Math.sin(w)).toFixed(1)}`;
}).join(" ");
const FORMEN = [
  // Blende
  `<path fill-rule="evenodd" d="M50 2a48 48 0 1 0 0 96 48 48 0 0 0 0-96Zm-11 29h22l11 19-11 19H39L28 50Z"/><path class="fuge" d="M39 31 66 5M61 31l36 10M72 50 81 87M61 69 34 95M39 69 3 59M28 50 19 13"/>`,
  // Strahlen
  `<polygon points="${stern(9, 29)}"/>`,
  // Stechginster, galicisch: toxo
  `<path d="M50 98 2 46l27 17L15 12l25 41L50 0l10 53 25-41-14 51 27-17z"/>`,
  // Münzstapel
  `<path d="M4 48a46 46 0 0 1 92 0zM4 98a46 46 0 0 1 92 0z"/>`,
  // Kreuz
  `<path d="M33 3h34v30h30v34H67v30H33V67H3V33h30z"/>`,
];
const nr = (b) => z.daten.bereiche.indexOf(b);
const form = (b, k = "form") => `<svg class="${k}" viewBox="0 0 100 100" aria-hidden="true">${FORMEN[nr(b) % 5]}</svg>`;
const farbe = (b) => `f${(nr(b) % 5) + 1}`;

const gruss = () => { const h = new Date().getHours(); return h < 5 ? "Gute Nacht" : h < 11 ? "Guten Morgen" : h < 18 ? "Hallo" : "Guten Abend"; };

function leiste() {
  const { bereiche } = z.daten;
  return `<nav class="leiste" aria-label="Bereiche">
    <p class="marke">Zentrale</p>
    <button data-bereich="" ${z.bereich ? "" : 'aria-current="page"'}><svg class="form" viewBox="0 0 100 100" aria-hidden="true"><path d="M6 6h38v38H6zM56 6h38v38H56zM6 56h38v38H6zM56 56h38v38H56z"/></svg><span>Übersicht</span></button>
    <p class="gruppe">Bereiche</p>
    ${bereiche.map((b) => `<button class="${farbe(b)}" data-bereich="${esc(b.id)}" ${z.bereich === b.id ? 'aria-current="page"' : ""}>${form(b)}<span>${esc(b.name)}</span></button>`).join("")}
    <div class="unten">
      <p><i></i>${z.quelle === "GitHub" ? "Verbunden mit GitHub" : "Liest vom Mac"}</p>
      <button data-tun="verbindung">${z.quelle === "GitHub" ? "Verbindung trennen" : "Mit GitHub verbinden"}</button>
    </div>
  </nav>`;
}

function karte(b) {
  const punkte = [...b.fertig.map(() => '<i class="zu"></i>'), ...b.offen.map(() => "<i></i>")].join("");
  return `<button class="karte ${farbe(b)}" data-bereich="${esc(b.id)}" aria-pressed="${z.bereich === b.id}">
    ${form(b, "deko")}
    <strong>${esc(b.name)}</strong>
    <span class="zahl">${offenText(b.offen.length)}</span>
    <span class="naechste">${b.offen[0] ? fein(b.offen[0].text) : "Sprich etwas ein, dann steht es hier."}</span>
    <span class="punkte" aria-hidden="true">${punkte}</span>
  </button>`;
}

function zeilen() {
  const { bereiche, tagebuch } = z.daten;
  const q = z.suche.trim().toLowerCase();
  const passt = (t) => t.toLowerCase().includes(q);
  if (q) {
    const treffer = [
      ...bereiche.flatMap((b) => [...b.offen, ...b.fertig].filter((a) => passt(a.text)).map((a) => ({ b, text: a.text, art: a.fertig ? "Erledigt" : "Aufgabe" }))),
      ...bereiche.flatMap((b) => b.notizen.filter((n) => passt(n.text)).map((n) => ({ b, text: n.text, art: "Notiz" }))),
      ...tagebuch.filter((t) => passt(t.text)).map((t) => ({ tag: t.tag, text: t.text, art: "Tagebuch" })),
    ];
    return { titel: `${treffer.length} Treffer`, liste: treffer, leer: "Nichts gefunden. Versuch ein kürzeres Wort." };
  }
  const wahl = bereiche.filter((b) => !z.bereich || b.id === z.bereich);
  return { titel: "Offene Aufgaben", liste: wahl.flatMap((b) => b.offen.map((a) => ({ b, ...a }))), leer: "Hier ist nichts offen." };
}

function liste() {
  const { titel, liste, leer } = zeilen();
  const d = gezeigt();
  return `<section class="aufgaben" aria-label="${titel}"><h2>${titel}</h2>
    ${liste.length ? `<ul>${liste.map((e) => {
      const unter = e.art ? (e.b ? `${e.art} · ${e.b.name}` : `${e.art} · ${lang(e.tag)}`) : e.bis ? `bis ${lang(e.bis)}` : e.b.name;
      const ziel = e.b ? `data-detail="${esc(e.b.id)}"` : `data-tag="${e.tag}"`;
      return `<li><button ${ziel} class="${e.b ? farbe(e.b) : ""} ${!z.suche && e.b === d ? "aktiv" : ""}"><span class="knopf">${e.b ? form(e.b) : ""}</span><span><b>${fein(e.text)}</b><small>${esc(unter)}</small></span></button></li>`;
    }).join("")}</ul>` : `<p class="leer">${leer}</p>`}</section>`;
}

function text(md) {
  let aus = "", offen = false;
  for (const zeile of md.split("\n").filter((s) => s.trim() && !/^\(Stand .*\)$/.test(s.trim()))) {
    const punkt = zeile.startsWith("- ");
    if (punkt !== offen) { aus += punkt ? "<ul>" : "</ul>"; offen = punkt; }
    aus += punkt ? `<li>${fein(zeile.slice(2))}</li>` : `<p>${fein(zeile)}</p>`;
  }
  return aus + (offen ? "</ul>" : "");
}

const gezeigt = () => z.daten.bereiche.find((b) => b.id === (z.detail ?? z.bereich)) ?? z.daten.bereiche[0];

function detail() {
  const b = gezeigt();
  const leer = (t) => !t || /^Offen\.?$/.test(t);
  const am = b.stand.match(/Stand (\d{2}\.\d{2}\.\d{4})/)?.[1];
  return `<section class="detail ${farbe(b)}" aria-label="Details zu ${esc(b.name)}">
    <header><h2>${esc(b.name)}</h2>${am ? `<span class="pille">Stand ${am}</span>` : ""}</header>
    <h3>Wo es steht</h3>${leer(b.stand) ? "<p>Noch nichts festgehalten.</p>" : text(b.stand)}
    <h3>Ziel</h3>${leer(b.ziel) ? "<p>Noch offen.</p>" : text(b.ziel)}
    ${b.notizen.length ? `<h3>Notizen</h3><ul>${b.notizen.map((n) => `<li>${fein(n.text)}</li>`).join("")}</ul>` : ""}
  </section>`;
}

function woche(d) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
  return Math.ceil(((t - Date.UTC(t.getUTCFullYear(), 0, 1)) / 864e5 + 1) / 7);
}

// Lange Einträge: erster Satz sichtbar, der Rest klappt auf
function eintrag(e) {
  const [, kurz, rest] = e.text.match(/^(.{20,}?\.)\s+(?=[A-ZÄÖÜ*])(.+)$/) ?? [null, e.text, ""];
  return rest ? `<li><details><summary>${fein(kurz)}</summary>${fein(rest)}</details></li>` : `<li>${fein(kurz)}</li>`;
}

function kalender() {
  const [j, m] = z.monat.split("-").map(Number);
  const mitEintrag = new Set(z.daten.tagebuch.map((t) => t.tag));
  const start = new Date(j, m - 1, 1);
  start.setDate(1 - ((start.getDay() + 6) % 7));
  let reihen = "";
  for (const d = new Date(start); d <= new Date(j, m, 0);) {
    let tage = "", kw = woche(d);
    for (let i = 0; i < 7; i++, d.setDate(d.getDate() + 1)) {
      const s = iso(d);
      tage += d.getMonth() !== m - 1 ? "<td></td>" : `<td><button data-tag="${s}" class="${s === heute ? "heute" : ""} ${mitEintrag.has(s) ? "voll" : ""}" aria-pressed="${s === z.tag}" aria-label="${lang(s)}${mitEintrag.has(s) ? ", mit Einträgen" : ""}">${d.getDate()}</button></td>`;
    }
    reihen += `<tr>${tage}<th scope="row">KW ${kw}</th></tr>`;
  }
  const eintraege = z.daten.tagebuch.filter((t) => t.tag === z.tag).reverse(); // Neuestes oben
  return `<aside class="rechts">
    <div class="monat"><button data-monat="-1" aria-label="Voriger Monat">←</button><span class="pille">${new Date(j, m - 1, 1).toLocaleDateString("de-DE", { month: "long", year: "numeric" })}</span><button data-monat="1" aria-label="Nächster Monat">→</button></div>
    <table><thead><tr>${["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"].map((t) => `<th scope="col">${t}</th>`).join("")}<td></td></tr></thead><tbody>${reihen}</tbody></table>
    <a class="schwarz" href="https://claude.ai/code" target="_blank" rel="noopener noreferrer">Gedanken einsprechen</a>
    <h2>${z.tag === heute ? "Heute" : lang(z.tag)}</h2>
    ${eintraege.length ? `<ol class="verlauf">${eintraege.map(eintrag).join("")}</ol>` : '<p class="leer">Kein Eintrag im Tagebuch.</p>'}
  </aside>`;
}

function kopf() {
  const { bereiche, name } = z.daten;
  const n = bereiche.reduce((s, b) => s + b.offen.length, 0);
  const mit = bereiche.filter((b) => b.offen.length).length;
  const frist = bereiche.flatMap((b) => b.offen).filter((a) => a.bis).sort((a, b) => a.bis.localeCompare(b.bis))[0];
  return `<h1>${gruss()}${name ? `, ${esc(name)}` : ""}</h1>
    <p class="satz">${n ? `${n} ${n === 1 ? "Aufgabe ist" : "Aufgaben sind"} offen, verteilt auf ${mit} ${mit === 1 ? "Bereich" : "Bereiche"}.` : "Alles erledigt."} ${frist ? `Die nächste Frist ist am ${lang(frist.bis)}: ${fein(frist.text)}.` : n ? "Noch hat keine davon eine Frist." : ""}</p>`;
}

function zeichne() {
  app.innerHTML = `<div class="rahmen ${z.bereich ? "einzeln" : ""}">${leiste()}<main>
    <label class="suche"><span>Suche</span><input type="search" placeholder="Aufgaben, Notizen und Tagebuch durchsuchen" value="${esc(z.suche)}"></label>
    ${kopf()}
    <div class="karten">${z.daten.bereiche.map(karte).join("")}</div>
    <div class="unterteil">${liste()}${detail()}</div></main>${kalender()}</div>`;
}

function verbinden(fehler = "") {
  app.innerHTML = `<form class="verbinden"><h1>Mit GitHub verbinden</h1>
    <p>Die Zentrale liest deine Notizen direkt aus deinem privaten Ordner bei GitHub. Dafür braucht sie einen Schlüssel, der nur lesen darf.</p>
    <ol><li>Öffne <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener noreferrer">GitHub: neuer Schlüssel</a>.</li>
    <li>Wähle „Only select repositories“ und dort nur deinen Ordner.</li>
    <li>Gib bei „Contents“ das Recht „Read-only“.</li>
    <li>Kopiere den Schlüssel hier hinein.</li></ol>
    <label>Ordner bei GitHub<input name="repo" required pattern="[\\w.\\-]+/[\\w.\\-]+" placeholder="konto/ordner" autocapitalize="off" autocomplete="off"></label>
    <label>Schlüssel<input name="key" type="password" required autocomplete="off"></label>
    ${fehler ? `<p class="fehler" role="alert">${esc(fehler)}</p>` : ""}
    <button class="schwarz">Verbinden</button>${amMac ? '<button type="button" class="leise" data-tun="zurueck">Weiter vom Mac lesen</button>' : ""}
    <p class="klein">Der Schlüssel bleibt in diesem Browser und geht nur an GitHub.</p></form>`;
}

async function lade() {
  let v = null;
  try { v = JSON.parse(localStorage.getItem(SPEICHER)); } catch { /* kaputter Eintrag zählt als nicht verbunden */ }
  if (!v && !amMac) return verbinden();
  try {
    z.daten = ordnen(v ? await vonGitHub(v) : await vomMac());
    z.quelle = v ? "GitHub" : "Mac";
    zeichne();
  } catch (e) {
    if (z.daten) return; // alten Stand stehen lassen, wenn das Auffrischen scheitert
    if (v) return verbinden(e.message);
    app.innerHTML = `<p class="lade">${esc(e.message)}</p>`;
  }
}

app.addEventListener("click", (e) => {
  const k = e.target.closest("button");
  if (!k) return;
  const d = k.dataset;
  if (d.bereich !== undefined) { z.bereich = d.bereich || null; z.detail = null; z.suche = ""; }
  else if (d.detail) z.detail = d.detail;
  else if (d.tag) { z.tag = d.tag; z.monat = d.tag.slice(0, 7); }
  else if (d.monat) { const [j, m] = z.monat.split("-").map(Number); z.monat = iso(new Date(j, m - 1 + Number(d.monat), 1)).slice(0, 7); }
  else if (d.tun === "verbindung") {
    if (z.quelle !== "GitHub") return verbinden();
    localStorage.removeItem(SPEICHER); z.daten = null; return lade();
  } else if (d.tun === "zurueck") return lade();
  else return;
  const merk = Object.entries(d)[0];
  zeichne();
  if (k.closest("nav")) scrollTo(0, 0);
  const wieder = [...app.querySelectorAll(`[data-${merk[0]}]`)].filter((x) => x.dataset[merk[0]] === merk[1] && x.className.split(" ")[0] === k.className.split(" ")[0]);
  (wieder.find((x) => x.closest("nav") === k.closest("nav")) ?? wieder[0])?.focus({ preventScroll: true });
});

app.addEventListener("input", (e) => {
  if (e.target.type !== "search") return;
  z.suche = e.target.value;
  app.querySelector(".aufgaben").outerHTML = liste();
});

app.addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = new FormData(e.target);
  const v = { repo: f.get("repo").trim(), key: f.get("key").trim() };
  try {
    z.daten = ordnen(await vonGitHub(v));
    localStorage.setItem(SPEICHER, JSON.stringify(v));
    z.quelle = "GitHub";
    zeichne();
  } catch (err) { verbinden(err.message); }
});

// Beim Zurückkehren in die App den neuesten Stand holen
document.addEventListener("visibilitychange", () => { if (!document.hidden && z.daten && !z.suche && app.querySelector(".rahmen")) lade(); });
lade();
