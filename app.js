import { vonGitHub, vomMac, ordnen, kontenVonGitHub, kontenVomMac, PHASEN, worte } from "./daten.js";

const app = document.getElementById("app");
const amMac = ["localhost", "127.0.0.1"].includes(location.hostname);
const SPEICHER = "zentrale-verbindung";
const heute = iso(new Date());
const z = { daten: null, bereich: null, tag: heute, monat: heute.slice(0, 7), projekt: null, konten: null, geldFehler: "", suche: "", quelle: "" };

function iso(d) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; }
const datum = (s) => { const [j, m, t] = s.split("-").map(Number); return new Date(j, m - 1, t); };
const lang = (s, o = { day: "numeric", month: "long" }) => datum(s).toLocaleDateString("de-DE", o);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const fein = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/`(.+?)`/g, "<code>$1</code>");

// Jeder Bereich hat ein eigenes Symbol. Es taucht überall auf, wo es um ihn geht.
const SYMBOLE = [
  // Filmkamera
  [/selbst|auftr|kunde/, `<path d="M26 3a14 14 0 1 0 0 28 14 14 0 0 0 0-28ZM57 6a12 12 0 1 0 0 24 12 12 0 0 0 0-24ZM14 35h52a6 6 0 0 1 6 6v40a6 6 0 0 1-6 6H14a6 6 0 0 1-6-6V41a6 6 0 0 1 6-6ZM76 53l18-10v38L76 71Z"/>`],
  // Instagram
  [/brand|insta|content/, `<path fill-rule="evenodd" d="M33 6h34a27 27 0 0 1 27 27v34a27 27 0 0 1-27 27H33A27 27 0 0 1 6 67V33A27 27 0 0 1 33 6Zm1 10a18 18 0 0 0-18 18v32a18 18 0 0 0 18 18h32a18 18 0 0 0 18-18V34a18 18 0 0 0-18-18ZM50 29a21 21 0 1 1 0 42 21 21 0 0 1 0-42Zm0 9a12 12 0 1 0 0 24 12 12 0 0 0 0-24Zm21-17a6 6 0 1 1 0 12 6 6 0 0 1 0-12Z"/>`],
  // T-Shirt
  [/toxo|kleid|mode|shirt/, `<path d="M35 8c3 8 8 12 15 12s12-4 15-12l29 15-11 22-12-6v53H29V39l-12 6L6 23Z"/>`],
  // Geldschein
  [/finanz|geld/, `<path fill-rule="evenodd" d="M11 22h78a7 7 0 0 1 7 7v42a7 7 0 0 1-7 7H11a7 7 0 0 1-7-7V29a7 7 0 0 1 7-7Zm39 13a15 15 0 1 0 0 30 15 15 0 0 0 0-30ZM21 45a5 5 0 1 0 0 10 5 5 0 0 0 0-10Zm58 0a5 5 0 1 0 0 10 5 5 0 0 0 0-10Z"/>`],
  // Haus mit Herz
  [/famil|privat|haus/, `<path fill-rule="evenodd" d="M50 5 95 44H83v48H17V44H5Zm0 75c-14-8-21-15-21-23a10 10 0 0 1 21-5 10 10 0 0 1 21 5c0 8-7 15-21 23Z"/>`],
  // Drei Punkte
  [/./, `<path d="M18 38a12 12 0 1 0 0 24 12 12 0 0 0 0-24Zm32 0a12 12 0 1 0 0 24 12 12 0 0 0 0-24Zm32 0a12 12 0 1 0 0 24 12 12 0 0 0 0-24Z"/>`],
];
const ZENTRALE = `<path d="M22 20h56v14L42 66h36v14H22V66l36-32H22Z"/>`;
const nr = (b) => z.daten.bereiche.indexOf(b);
const symbol = (b) => SYMBOLE.find(([muster]) => muster.test(b.id))[1];
const form = (b, k = "form") => `<svg class="${k}" viewBox="0 0 100 100" aria-hidden="true">${symbol(b)}</svg>`;
const farbe = (b) => `f${(nr(b) % 5) + 1}`;

const gruss = () => { const h = new Date().getHours(); return h < 5 ? "Gute Nacht" : h < 11 ? "Guten Morgen" : h < 18 ? "Hallo" : "Guten Abend"; };

const RASTER = `<svg class="form" viewBox="0 0 100 100" aria-hidden="true"><path d="M14 8h22a6 6 0 0 1 6 6v22a6 6 0 0 1-6 6H14a6 6 0 0 1-6-6V14a6 6 0 0 1 6-6Zm50 0h22a6 6 0 0 1 6 6v22a6 6 0 0 1-6 6H64a6 6 0 0 1-6-6V14a6 6 0 0 1 6-6ZM14 58h22a6 6 0 0 1 6 6v22a6 6 0 0 1-6 6H14a6 6 0 0 1-6-6V64a6 6 0 0 1 6-6Zm50 0h22a6 6 0 0 1 6 6v22a6 6 0 0 1-6 6H64a6 6 0 0 1-6-6V64a6 6 0 0 1 6-6Z"/></svg>`;

function leiste() {
  const knopf = (id, name, bild) => `<button data-bereich="${esc(id)}" aria-label="${esc(name)}" ${(z.bereich ?? "") === id && !z.projekt ? 'aria-current="page"' : ""}>${bild}<span>${esc(name)}</span></button>`;
  const verbindung = z.quelle === "GitHub" ? "Verbindung zu GitHub trennen" : "Mit GitHub verbinden";
  return `<nav class="leiste" aria-label="Bereiche">
    <p class="marke"><svg class="form" viewBox="0 0 100 100" aria-hidden="true">${ZENTRALE}</svg>Zentrale</p>
    <div class="pillen">${knopf("", "Übersicht", RASTER)}${z.daten.bereiche.map((b) => knopf(b.id, b.name, form(b))).join("")}</div>
    <div class="pillen unten"><button data-tun="verbindung" aria-label="${verbindung}"><svg class="form strich" viewBox="0 0 24 24" aria-hidden="true"><path d="M10 14a4 4 0 0 0 6 .4l3-3a4 4 0 0 0-5.700-5.700L12 7M14 10a4 4 0 0 0-6-.4l-3 3a4 4 0 0 0 5.700 5.700L12 17"/></svg><span>${verbindung}</span></button></div>
  </nav>`;
}

// Startseite: jeder Bereich ist ein Ordner. Am Handy liegen sie übereinander wie Karten im Wallet.
function ueberblick() {
  const zwei = (n) => String(n).padStart(2, "0");
  const wort = (k, eins, viele) => `${k} ${k === 1 ? eins : viele}`;
  return `<ul class="ordnerliste">${z.daten.bereiche.map((b) => {
    const frist = b.offen.filter((a) => a.bis).sort((x, y) => x.bis.localeCompare(y.bis))[0];
    const unten = frist ? `Frist ${lang(frist.bis)}` : b.projekte.length ? wort(b.projekte.length, "Projekt", "Projekte") : wort(b.notizen.length, "Notiz", "Notizen");
    return `<li><button class="ordner ${farbe(b)}" data-bereich="${esc(b.id)}" aria-label="${esc(b.name)}: ${b.offen.length} offen">
      <span class="bild"><small class="stapel">${zwei(b.offen.length)} offen</small>${form(b)}</span>
      <span class="mappe"><span class="titel"><b>${esc(b.name)}</b><small>${esc(b.projekte.map((p) => p.name).join(" · ") || "Noch keine Projekte")}</small></span>
      <span class="zahlen"><span><b>${zwei(b.offen.length)}</b> offen</span><small>${esc(unten)}</small></span></span></button></li>`;
  }).join("")}</ul>`;
}

const wahl = () => z.daten.bereiche.filter((b) => !z.bereich || b.id === z.bereich);

const euro = (n) => n.toLocaleString("de-DE", { style: "currency", currency: "EUR" });
const VERDECKT = "zentrale-betraege-verdeckt";

function geld() {
  const b = wahl()[0], k = z.konten, zu = localStorage.getItem(VERDECKT) === "ja";
  const stand = k?.map((x) => new Date(x.stand)).filter((d) => !isNaN(d)).sort((x, y) => x - y)[0];
  const tage = stand ? Math.floor((Date.now() - stand) / 864e5) : 0;
  const app2 = b.geldApp ? `<a class="schwarz" href="${esc(b.geldApp)}" target="_blank" rel="noopener noreferrer">Finanz-App öffnen</a>` : "";
  const innen = k?.length
    ? `<ul class="konten">${k.map((x) => `<li class="k-${/^[a-z]+$/.test(x.art) ? x.art : "privat"}"><span>${esc(x.name)}</span><b>${zu ? "•••• €" : euro(x.saldo)}</b>${x.saldo < 0 ? "<small>Im Minus</small>" : ""}</li>`).join("")}</ul>
       <p class="${tage > 2 ? "marke2 frist" : ""}">${tage > 2 ? `Seit ${tage} Tagen nicht aktualisiert. Vielleicht ist die Freigabe deiner Bank abgelaufen.` : stand ? `Stand ${stand.toLocaleString("de-DE", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })} Uhr` : ""}</p>`
    : z.geldFehler === "recht"
      ? `<p>Dein Schlüssel darf die Kontostände noch nicht lesen. So gibst du es frei:</p>
         <ol><li>Öffne <a href="https://github.com/settings/personal-access-tokens" target="_blank" rel="noopener noreferrer">deine Schlüssel bei GitHub</a>.</li><li>Wähle den Schlüssel dieses Geräts und dann „Edit“.</li><li>Nimm bei „Only select repositories“ zusätzlich <b>${esc(b.quelle.split("/")[0])}</b> dazu.</li><li>Speichern und die Zentrale neu öffnen.</li></ol>`
      : z.geldFehler ? "<p>Die Kontostände sind gerade nicht erreichbar.</p>" : k ? "<p>Keine Kontostände gefunden.</p>" : "<p>Hole deine Kontostände …</p>";
  return `<section class="karte geld"><header><h2>Deine Konten</h2>${k?.length ? `<button data-tun="verdecken">${zu ? "Beträge zeigen" : "Beträge verbergen"}</button>` : ""}</header>${innen}${app2}</section>`;
}

async function ladeKonten(v) {
  const b = z.daten.bereiche.find((x) => x.quelle);
  if (!b) return;
  try { z.konten = v ? await kontenVonGitHub(v, b.quelle) : await kontenVomMac(); z.geldFehler = ""; }
  catch (e) { z.konten = null; z.geldFehler = e.message === "recht" ? "recht" : "netz"; }
  const karte = app.querySelector(".geld");
  if (karte && z.bereich === b.id) karte.outerHTML = geld();
}

function projekte() {
  const alle = wahl().flatMap((b) => b.projekte.map((p) => ({ b, ...p })));
  if (!alle.length) return "";
  return `<section class="karte projekte"><h2>${z.bereich ? "Projekte" : "Meine Projekte"}</h2><ul>${alle.map((p) => `<li><button data-projekt="${esc(schluessel(p.b, p))}">
    <span class="knopf ${farbe(p.b)}">${form(p.b)}</span>
    <span class="was"><b>${fein(p.name)}</b><small>${p.naechstes ? fein(p.naechstes) : esc(p.b.name)}</small></span>
    <span class="phase"><small>${p.wartet ? "Wartet auf Antwort" : PHASEN[p.phase] ?? "Phase offen"}</small>${balken(p)}</span>
  </button></li>`).join("")}</ul></section>`;
}

const schluessel = (b, p) => `${b.id}/${p.name}`;
const balken = (p) => `<span class="balken ${p.wartet ? "wartet" : ""}" aria-hidden="true">${PHASEN.map((_, i) => `<i class="${i <= p.phase ? "an" : ""}"></i>`).join("")}</span>`;
const phasenText = (p) => (p.wartet ? "Wartet auf Antwort" : PHASEN[p.phase] ?? "Phase offen");
const gehoert = (p, a) => p.worte.some((w) => a.text.toLowerCase().includes(w));

// Bereichsseite: Projekte als Karten, darauf tippen öffnet das Projekt
function karten() {
  const b = wahl()[0];
  const leer = `<p>Noch keine Projekte. Sag Claude zum Beispiel: „Neues Projekt in ${esc(b.name)}: …“</p>`;
  return `<section class="karte karten"><header><h2>Projekte</h2><small>${b.projekte.length || ""}</small></header>${b.projekte.length ? `<ul>${b.projekte.map((p) => {
    const n = z.daten.bereiche.flatMap((x) => x.offen).filter((a) => gehoert(p, a)).length;
    return `<li><button data-projekt="${esc(schluessel(b, p))}" class="${farbe(b)}">
      <span class="oben">${form(b)}<small>${phasenText(p)}</small></span>
      <b>${fein(p.name)}</b><span class="kurz">${fein(p.kurz)}</span>
      <span class="unten">${balken(p)}<small>${n ? `${n} offen` : "Nichts offen"}</small></span></button></li>`;
  }).join("")}</ul>` : leer}</section>`;
}

// Aufgaben, die zu keinem Projekt passen, gehen nicht verloren
function weitere() {
  const b = wahl()[0];
  const l = b.offen.filter((a) => !b.projekte.some((p) => gehoert(p, a))).map((a) => ({ b, ...a }));
  return l.length ? `<section class="karte aufgaben"><h2>Weitere Aufgaben</h2><ul>${l.map(reihe).join("")}</ul></section>` : "";
}

const finde = () => {
  if (!z.projekt) return null;
  const i = z.projekt.indexOf("/"), b = z.daten.bereiche.find((x) => x.id === z.projekt.slice(0, i));
  const p = b?.projekte.find((x) => x.name === z.projekt.slice(i + 1));
  return p ? { b, p } : null;
};

const verlinkt = (html) => html.replace(/https:\/\/[^\s<]+/g, (u) => `<a href="${u}" target="_blank" rel="noopener noreferrer">${u.length > 48 ? `${u.slice(0, 45)}…` : u}</a>`);

function projektSeite({ b, p }) {
  const alle = z.daten.bereiche.flatMap((x) => [...x.offen, ...x.fertig].map((a) => ({ b: x, ...a }))).filter((a) => gehoert(p, a));
  const offen = alle.filter((a) => !a.fertig), fertig = alle.filter((a) => a.fertig);
  const notiz = b.notizen.filter((n) => gehoert(p, n));
  const verlauf = z.daten.tagebuch.filter((t) => gehoert(p, t)).reverse();
  const aufgabe = (a) => `<li><span class="punkt ${a.fertig ? "an" : ""}" aria-hidden="true"></span><span class="was"><b>${fein(a.text)}</b>${a.b !== b || a.bis ? `<small>${esc([a.b !== b ? a.b.name : "", a.bis ? `bis ${lang(a.bis)}` : ""].filter(Boolean).join(" · "))}</small>` : ""}</span></li>`;
  return `<button class="zurueck" data-bereich="${esc(b.id)}">‹ ${esc(b.name)}</button>
    <div class="reihe eins"><section class="karte held detail ${farbe(b)}">${form(b, "deko")}
      <p class="marken"><span>${phasenText(p)}</span></p>${balken(p)}
      <h2>Worum es geht</h2>${p.worum ? text(p.worum) : p.kurz ? `<p>${fein(p.kurz)}</p>` : "<p>Noch keine Beschreibung. Erzähl Claude, worum es geht.</p>"}
      ${p.wichtig ? `<h2>Wichtig</h2>${text(p.wichtig)}` : ""}</section>
    <section class="karte aufgaben liste"><h2>Was zu tun ist</h2>${offen.length ? `<ul>${offen.map(aufgabe).join("")}</ul>` : "<p>Gerade nichts offen.</p>"}
      ${fertig.length ? `<h3>Erledigt</h3><ul>${fertig.map(aufgabe).join("")}</ul>` : ""}</section></div>
    <div class="reihe zwei"><div>${p.links ? `<section class="karte links"><h2>Links</h2>${verlinkt(text(p.links))}</section>` : ""}
      ${notiz.length ? `<section class="karte notizen"><h2>Notizen</h2><ul>${notiz.map((x) => `<li>${fein(x.text)}<small>${lang(x.tag)}</small></li>`).join("")}</ul></section>` : ""}</div>
      <div>${verlauf.length ? `<section class="karte tagebuch"><h2>Verlauf</h2><ol class="verlauf">${verlauf.map((t) => eintrag({ ...t, text: `${lang(t.tag)}: ${t.text}` })).join("")}</ol></section>` : ""}</div></div>`;
}

function reihe(e) {
  const unter = e.art ? `${e.art} · ${e.b ? e.b.name : lang(e.tag)}` : [z.bereich ? "" : e.b.name, e.bis ? `bis ${lang(e.bis)}` : ""].filter(Boolean).join(" · ");
  const ziel = e.p ? `data-projekt="${esc(schluessel(e.b, e.p))}"` : e.b ? `data-bereich="${esc(e.b.id)}"` : `data-tag="${e.tag}"`;
  return `<li><button ${ziel}>${e.b ? `<span class="knopf ${farbe(e.b)}">${form(e.b)}</span>` : ""}<span class="was"><b>${fein(e.text)}</b>${unter ? `<small>${esc(unter)}</small>` : ""}</span></button></li>`;
}

function aufgaben() {
  const l = wahl().flatMap((b) => b.offen.map((a) => ({ b, ...a })));
  return `<section class="karte aufgaben"><h2>Offene Aufgaben</h2>${l.length ? `<ul>${l.map(reihe).join("")}</ul>` : "<p>Hier ist nichts offen.</p>"}</section>`;
}

function treffer(q) {
  const { bereiche, tagebuch, erfolge } = z.daten;
  const passt = (e) => e.text.toLowerCase().includes(q);
  const l = [
    ...bereiche.flatMap((b) => [...b.offen, ...b.fertig].filter(passt).map((a) => ({ b, text: a.text, art: a.fertig ? "Erledigt" : "Aufgabe" }))),
    ...bereiche.flatMap((b) => b.notizen.filter(passt).map((n) => ({ b, text: n.text, art: "Notiz" }))),
    ...bereiche.flatMap((b) => b.projekte.filter((p) => passt({ text: `${p.name} ${p.worum}` })).map((p) => ({ b, p, text: p.name, art: "Projekt" }))),
    ...erfolge.filter(passt).map((t) => ({ ...t, art: "Erfolg" })),
    ...tagebuch.filter(passt).map((t) => ({ ...t, art: "Tagebuch" })),
  ];
  return `<section class="karte aufgaben suchliste"><h2>${l.length} Treffer</h2>${l.length ? `<ul>${l.map(reihe).join("")}</ul>` : "<p>Nichts gefunden. Versuch ein kürzeres Wort.</p>"}</section>`;
}

function text(md) {
  let aus = "", offen = false;
  for (const zeile of md.split("\n").filter((s) => s.trim() && !/^\(Stand .*\)$/.test(s.trim()))) {
    const punkt = zeile.startsWith("- ");
    if (punkt !== offen) { aus += punkt ? "<ul>" : "</ul>"; offen = punkt; }
    aus += punkt ? `<li>${fein(zeile.slice(2).replace(/\s*\(Phase: [^)]*\)/, ""))}</li>` : `<p>${fein(zeile)}</p>`;
  }
  return aus + (offen ? "</ul>" : "");
}

function detail() {
  const b = wahl()[0];
  const leer = (t) => !t || /^Offen\.?$/.test(t);
  const am = b.stand.match(/Stand (\d{2}\.\d{2}\.\d{4})/)?.[1];
  const rest = b.stand.split("\n").filter((l) => !/^- \*\*.+?:\*\*/.test(l)).join("\n").trim();
  return `<section class="karte held detail ${farbe(b)}">${form(b, "deko")}
    <h2>Wo es steht</h2>${leer(rest) ? "<p>Noch nichts festgehalten.</p>" : text(rest)}
    <h2>Ziel</h2>${leer(b.ziel) ? "<p>Noch offen.</p>" : text(b.ziel)}
    ${am ? `<small>Stand ${am}</small>` : ""}</section>`;
}

function notizen() {
  const n = wahl()[0].notizen;
  return n.length ? `<section class="karte notizen"><h2>Notizen</h2><ul>${n.map((x) => `<li>${fein(x.text)}<small>${lang(x.tag)}</small></li>`).join("")}</ul></section>` : "";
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
  const tage = (l) => new Set(l.map((t) => t.tag));
  const voll = tage(z.daten.tagebuch), gut = tage(z.daten.erfolge);
  const frist = new Set(z.daten.bereiche.flatMap((b) => b.offen.map((a) => a.bis)));
  const start = new Date(j, m - 1, 1);
  start.setDate(1 - ((start.getDay() + 6) % 7));
  let reihen = "";
  for (const d = new Date(start); d <= new Date(j, m, 0);) {
    let felder = "", kw = woche(d);
    for (let i = 0; i < 7; i++, d.setDate(d.getDate() + 1)) {
      const s = iso(d);
      const art = frist.has(s) ? ["frist", ", Frist"] : gut.has(s) ? ["gut", ", Erfolg"] : voll.has(s) ? ["voll", ", Tagebuch"] : ["", ""];
      felder += d.getMonth() !== m - 1 ? "<td></td>" : `<td><button data-tag="${s}" class="${art[0]} ${s === heute ? "heute" : ""}" aria-pressed="${s === z.tag}" aria-label="${lang(s)}${art[1]}">${d.getDate()}</button></td>`;
    }
    reihen += `<tr><th scope="row" aria-label="Kalenderwoche ${kw}">${kw}</th>${felder}</tr>`;
  }
  return `<section class="karte kalender">
    <header><h2>${new Date(j, m - 1, 1).toLocaleDateString("de-DE", { month: "long", year: "numeric" })}</h2><span><button data-monat="-1" aria-label="Voriger Monat">‹</button><button data-monat="1" aria-label="Nächster Monat">›</button></span></header>
    <table><thead><tr><th scope="col">KW</th>${["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"].map((t) => `<th scope="col">${t}</th>`).join("")}</tr></thead><tbody>${reihen}</tbody></table>
    <p class="legende"><span><i class="gut"></i>Erfolg</span><span><i class="voll"></i>Tagebuch</span><span><i class="frist"></i>Frist</span></p></section>`;
}

function tagebuch() {
  const gut = z.daten.erfolge.filter((t) => t.tag === z.tag);
  const l = z.daten.tagebuch.filter((t) => t.tag === z.tag).reverse(); // Neuestes oben
  const bis = z.daten.bereiche.flatMap((b) => b.offen).filter((a) => a.bis === z.tag);
  return `<section class="karte tagebuch"><h2>${z.tag === heute ? "Heute" : lang(z.tag)}</h2>
    ${bis.map((a) => `<p class="marke2 frist">Frist: ${fein(a.text)}</p>`).join("")}${gut.map((e) => `<p class="marke2 gut">Erfolg: ${fein(e.text)}</p>`).join("")}
    ${l.length ? `<ol class="verlauf">${l.map(eintrag).join("")}</ol>` : "<p>Kein Eintrag im Tagebuch.</p>"}</section>`;
}

function kopf() {
  const { bereiche, name } = z.daten;
  const b = z.bereich && wahl()[0], pr = finde();
  if (pr) return `<header class="kopf"><div><h1>${fein(pr.p.name)}</h1><p>Projekt in ${esc(pr.b.name)}</p></div></header>`;
  const n = wahl().reduce((s, x) => s + x.offen.length, 0), p = wahl().reduce((s, x) => s + x.projekte.length, 0);
  const wort = (k, eins, viele) => `${k} ${k === 1 ? eins : viele}`;
  return `<header class="kopf"><div><h1>${b ? esc(b.name) : `${gruss()}${name ? `, ${esc(name)}` : ""}`}</h1>
    <p>${b ? "" : `${wort(p, "Projekt", "Projekte")} in ${wort(bereiche.filter((x) => x.projekte.length).length, "Bereich", "Bereichen")}, `}${wort(n, "Aufgabe", "Aufgaben")} offen</p></div>
    <label class="suche"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.500"/><path d="m16 16 4.500 4.500"/></svg><input type="search" aria-label="Suche" placeholder="Alles durchsuchen" value="${esc(z.suche)}"></label>
    <a class="schwarz" href="https://claude.ai/code" target="_blank" rel="noopener noreferrer">Einsprechen</a></header>`;
}

function inhalt() {
  const q = z.suche.trim().toLowerCase();
  if (q) return treffer(q);
  const pr = finde();
  if (pr) return projektSeite(pr);
  if (z.bereich && wahl()[0].quelle) return `<div class="reihe eins">${geld()}${kalender()}</div><div class="reihe zwei"><div>${detail()}${notizen()}${tagebuch()}</div><div>${aufgaben()}${projekte()}</div></div>`;
  return z.bereich
    ? `<div class="reihe eins">${karten()}${kalender()}</div><div class="reihe zwei"><div>${notizen()}${tagebuch()}</div><div>${weitere()}${detail()}</div></div>`
    : ueberblick();
}

function zeichne() {
  if (z.bereich && !wahl().length) z.bereich = null; // Bereich gibt es nicht mehr
  if (z.projekt && !finde()) z.projekt = null; // Projekt gibt es nicht mehr
  app.innerHTML = `<div class="rahmen">${leiste()}<main>${kopf()}<div id="inhalt">${inhalt()}</div></main></div>`;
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
    ladeKonten(v);
  } catch (e) {
    if (z.daten) return; // alten Stand stehen lassen, wenn das Auffrischen scheitert
    if (v) return verbinden(e.message);
    app.innerHTML = `<p class="lade">${esc(e.message)}</p>`;
  }
}

app.addEventListener("click", (e) => {
  const k = e.target.closest("button, [role=button]");
  if (!k) return;
  const d = k.dataset, seite = d.bereich !== undefined || d.projekt !== undefined;
  if (d.bereich !== undefined) { z.bereich = d.bereich || null; z.projekt = null; z.suche = ""; }
  else if (d.projekt) { z.projekt = d.projekt; z.bereich = d.projekt.split("/")[0]; z.suche = ""; }
  else if (d.tag) { z.tag = d.tag; z.monat = d.tag.slice(0, 7); z.suche = ""; z.projekt = null; }
  else if (d.monat) { const [j, m] = z.monat.split("-").map(Number); z.monat = iso(new Date(j, m - 1 + Number(d.monat), 1)).slice(0, 7); }
  else if (d.tun === "verbindung") {
    if (z.quelle !== "GitHub") return verbinden();
    if (!confirm("Verbindung trennen? Danach brauchst du den Schlüssel wieder.")) return;
    localStorage.removeItem(SPEICHER); z.daten = null; z.konten = null; return lade();
  } else if (d.tun === "verdecken") localStorage.setItem(VERDECKT, localStorage.getItem(VERDECKT) === "ja" ? "nein" : "ja");
  else if (d.tun === "zurueck") return lade();
  else return;
  const [art, wert] = Object.entries(d)[0];
  zeichne();
  if (seite) scrollTo(0, 0);
  [...app.querySelectorAll(`[data-${art}]`)].find((x) => x.dataset[art] === wert)?.focus({ preventScroll: true });
});


app.addEventListener("input", (e) => {
  if (e.target.type !== "search") return;
  z.suche = e.target.value;
  document.getElementById("inhalt").innerHTML = inhalt();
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
    ladeKonten(v);
  } catch (err) { verbinden(err.message); }
});

// Beim Zurückkehren in die App den neuesten Stand holen
document.addEventListener("visibilitychange", () => { if (!document.hidden && z.daten && !z.suche && app.querySelector(".rahmen")) lade(); });
lade();
