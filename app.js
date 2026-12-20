import { vonGitHub, vomMac, ordnen, kontenVonGitHub, kontenVomMac, PHASEN } from "./daten.js";

const app = document.getElementById("app");
const amMac = ["localhost", "127.0.0.1"].includes(location.hostname);
const SPEICHER = "zentrale-verbindung";
const heute = iso(new Date());
const schmal = matchMedia("(max-width: 820px)");
const z = { daten: null, bereich: null, tag: heute, monat: heute.slice(0, 7), post: null, konten: null, geldFehler: "", suche: "", quelle: "" };

function iso(d) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; }
const datum = (s) => { const [j, m, t] = s.split("-").map(Number); return new Date(j, m - 1, t); };
const lang = (s, o = { day: "numeric", month: "long" }) => datum(s).toLocaleDateString("de-DE", o);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const fein = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/`(.+?)`/g, "<code>$1</code>");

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

const RASTER = `<svg class="form" viewBox="0 0 100 100" aria-hidden="true"><path d="M50 6 92 42v46a6 6 0 0 1-6 6H62V66H38v28H14a6 6 0 0 1-6-6V42z"/></svg>`;

function leiste() {
  const knopf = (id, name, bild) => `<button data-bereich="${esc(id)}" aria-label="${esc(name)}" ${(z.bereich ?? "") === id ? 'aria-current="page"' : ""}>${bild}<span>${esc(name)}</span></button>`;
  const verbindung = z.quelle === "GitHub" ? "Verbindung zu GitHub trennen" : "Mit GitHub verbinden";
  return `<nav class="leiste" aria-label="Bereiche">
    <p class="marke"><svg class="form" viewBox="0 0 100 100" aria-hidden="true">${FORMEN[2]}</svg>Zentrale</p>
    <div class="pillen">${knopf("", "Übersicht", RASTER)}${z.daten.bereiche.map((b) => knopf(b.id, b.name, form(b))).join("")}</div>
    <div class="pillen unten"><button data-tun="verbindung" aria-label="${verbindung}"><svg class="form strich" viewBox="0 0 24 24" aria-hidden="true"><path d="M10 14a4 4 0 0 0 6 .4l3-3a4 4 0 0 0-5.700-5.700L12 7M14 10a4 4 0 0 0-6-.4l-3 3a4 4 0 0 0 5.700 5.700L12 17"/></svg><span>${verbindung}</span></button></div>
  </nav>`;
}

// Legt Kreise so dicht wie möglich nebeneinander, der größte liegt in der Mitte
function packe(kreise, breit, hoch) {
  const fertig = [];
  for (const k of [...kreise].sort((a, b) => b.r - a.r)) {
    let best = fertig.length ? null : { x: 0, y: 0 };
    for (const n of fertig) for (let w = 0; w < 360; w += 5) {
      const a = (w * Math.PI) / 180, x = n.x + (n.r + k.r - 7) * Math.cos(a), y = n.y + (n.r + k.r - 7) * Math.sin(a);
      if (fertig.some((m) => Math.hypot(m.x - x, m.y - y) < m.r + k.r - 7.01)) continue;
      const wert = (x / breit) ** 2 + (y / hoch) ** 2;
      if (!best || wert < best.wert) best = { x, y, wert };
    }
    fertig.push({ ...k, ...best });
  }
  return fertig;
}

// Je mehr offen ist, desto größer der Kreis
function blasen() {
  const [breit, hoch] = schmal.matches ? [310, 320] : [390, 255];
  const k = packe(z.daten.bereiche.map((b) => ({ b, r: Math.min(96, b.offen.length ? 30 + 25 * Math.sqrt(b.offen.length) : 34) })), breit, hoch);
  const rand = 14;
  const x0 = Math.min(...k.map((c) => c.x - c.r)) - rand, x1 = Math.max(...k.map((c) => c.x + c.r)) + rand;
  const y0 = Math.min(...k.map((c) => c.y - c.r)) - rand, y1 = Math.max(...k.map((c) => c.y + c.r)) + rand;
  const b = Math.max(breit, x1 - x0), h = Math.max(hoch, y1 - y0);
  const huelle = (plus, k2) => `<g class="${k2}" filter="url(#fluss)">${k.map((c) => `<circle cx="${c.x}" cy="${c.y}" r="${c.r + plus}"/>`).join("")}</g>`;
  return `<svg class="blasen" viewBox="${(x0 + x1 - b) / 2} ${(y0 + y1 - h) / 2} ${b} ${h}" role="group" aria-label="Offene Aufgaben je Bereich">
    <defs><filter id="fluss" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="9"/><feColorMatrix values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 24 -11"/></filter>
    ${[1, 2, 3, 4, 5].map((n) => `<radialGradient id="g${n}" class="f${n}"><stop offset=".55"/><stop offset="1" class="aus"/></radialGradient>`).join("")}</defs>
    ${huelle(8, "aussen")}${huelle(6.8, "innen")}
    ${k.map(({ b, x, y, r }) => {
      const worte = b.name.split(" ").reduce((w, t) => (w.length && (w.at(-1) + t).length < 9 ? [...w.slice(0, -1), `${w.at(-1)} ${t}`] : [...w, t]), []);
      const gr = Math.min(13, (r * 1.75) / (Math.max(...worte.map((t) => t.length)) * 0.56));
      const oben = y - ((worte.length - 1) * gr * 1.15) / 2;
      return `<g class="blase ${farbe(b)}" role="button" tabindex="0" data-bereich="${esc(b.id)}" aria-label="${esc(b.name)}: ${b.offen.length} offen">
        <circle cx="${x}" cy="${y}" r="${r}" fill="url(#g${(nr(b) % 5) + 1})"/>
        <text x="${x}" y="${oben}" class="gross">${b.offen.length}</text>
        ${worte.map((t, i) => `<text x="${x}" y="${oben + 17 + i * gr * 1.15}" font-size="${gr}">${esc(t)}</text>`).join("")}</g>`;
    }).join("")}</svg>`;
}

function ueberblick() {
  const alle = z.daten.bereiche.flatMap((b) => b.offen);
  const frist = alle.filter((a) => a.bis).sort((a, b) => a.bis.localeCompare(b.bis))[0];
  return `<section class="karte held"><div><h2>Was gerade <br>offen ist</h2>
    <p>${frist ? `Nächste Frist am ${lang(frist.bis)}: ${fein(frist.text)}` : alle.length ? "Noch hat keine Aufgabe eine Frist." : "Alles erledigt."}</p></div>${blasen()}</section>`;
}

const naechsterPost = (b) => { const x = b.posts.find((p) => p.tag >= heute); return `Nächster Post am ${lang(x.tag)}: ${fein(x.text)}`; };
const wahl = () => z.daten.bereiche.filter((b) => !z.bereich || b.id === z.bereich);

const allePosts = () => z.daten.bereiche.flatMap((b) => b.posts);

function content() {
  const l = wahl()[0].posts;
  const p = l.find((x) => x.text === z.post) ?? l.find((x) => x.tag >= heute) ?? l[0];
  const art = [...new Set(l.map((x) => x.strang.split(" / ")[0]))];
  const feld = (name, t) => (t ? `<dt>${name}</dt><dd>${fein(t)}</dd>` : "");
  return `<section class="karte content"><header><h2>Geplante Posts</h2><small>${l.length} ${l.length === 1 ? "Idee" : "Ideen"}</small></header>
    <ul class="streifen">${l.map((x) => `<li><button data-post="${esc(x.text)}" aria-pressed="${x === p}" class="f${(art.indexOf(x.strang.split(" / ")[0]) % 5) + 1}">
      <small>${lang(x.tag, { weekday: "short", day: "numeric", month: "numeric" })}</small><b>${fein(x.text)}</b><small>${x.bereit ? "Bereit" : esc(x.format.split(" / ").at(-1))}</small></button></li>`).join("")}</ul>
    <div class="post"><div><h3>${fein(p.text)}</h3>
      <p class="marken"><span>${lang(p.tag, { weekday: "long", day: "numeric", month: "long" })}</span><span>${esc(p.format)}</span><span>${p.bereit ? "Bereit" : esc(p.status.replace(/ \(.*/, ""))}</span></p>
      <dl>${feld("So drehst du es", p.material)}${feld("Thema", p.strang)}${feld("Überleitung zum nächsten Post", p.bruecke)}${feld("Vorbild", p.vorbild)}</dl>
      ${p.skript ? `<a class="schwarz" href="${esc(p.skript)}" target="_blank" rel="noopener noreferrer">Skript öffnen</a>` : ""}</div>
      ${p.reel ? `<iframe title="Vorbild bei Instagram" src="https://www.instagram.com/reel/${p.reel}/embed/" loading="lazy" referrerpolicy="no-referrer" sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox" allowfullscreen></iframe>` : ""}</div></section>`;
}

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
  return `<section class="karte projekte"><h2>${z.bereich ? "Projekte" : "Meine Projekte"}</h2><ul>${alle.map((p) => `<li><button data-bereich="${esc(p.b.id)}">
    <span class="knopf ${farbe(p.b)}">${form(p.b)}</span>
    <span class="was"><b>${fein(p.name)}</b><small>${p.name === "Contentplan" && p.b.posts.some((x) => x.tag >= heute) ? naechsterPost(p.b) : p.naechstes ? fein(p.naechstes) : esc(p.b.name)}</small></span>
    <span class="phase"><small>${p.wartet ? "Wartet auf Antwort" : PHASEN[p.phase] ?? "Phase offen"}</small><span class="balken ${p.wartet ? "wartet" : ""}" aria-hidden="true">${PHASEN.map((_, i) => `<i class="${i <= p.phase ? "an" : ""}"></i>`).join("")}</span></span>
  </button></li>`).join("")}</ul></section>`;
}

function fortschritt() {
  const alle = wahl(), fertig = alle.reduce((s, b) => s + b.fertig.length, 0), gesamt = fertig + alle.reduce((s, b) => s + b.offen.length, 0);
  const bogen = 'd="M25.300 94.700a42 42 0 1 1 49.400 0" pathLength="100"';
  return `<section class="karte fortschritt"><div><h2>Erledigt</h2><p>${gesamt ? `${fertig} von ${gesamt} Aufgaben` : "Noch keine Aufgaben"}</p></div>
    <svg viewBox="0 12 100 90" aria-hidden="true"><path class="spur" ${bogen}/>${fertig ? `<path class="weg" ${bogen} stroke-dasharray="${(100 * fertig) / gesamt} 200"/>` : ""}<text x="50" y="68">${gesamt ? Math.round((100 * fertig) / gesamt) : 0} %</text></svg></section>`;
}

function erfolge() {
  const e = z.daten.erfolge;
  return `<section class="karte erfolge"><header><h2>Erfolge</h2><b>${e.length}</b></header>
    ${e.length ? `<ul>${e.slice(0, 4).map((x) => `<li><b>${fein(x.text)}</b><small>${lang(x.tag)}</small></li>`).join("")}</ul>` : "<p>Sag Claude „Das habe ich geschafft“, dann steht es hier.</p>"}</section>`;
}

function reihe(e) {
  const unter = e.art ? `${e.art} · ${e.b ? e.b.name : lang(e.tag)}` : [z.bereich ? "" : e.b.name, e.bis ? `bis ${lang(e.bis)}` : ""].filter(Boolean).join(" · ");
  const ziel = e.b ? `data-bereich="${esc(e.b.id)}"` : `data-tag="${e.tag}"`;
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
    ...bereiche.flatMap((b) => b.posts.filter(passt).map((p) => ({ b, text: p.text, art: "Post" }))),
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
  return `<section class="karte held detail ${farbe(b)}">${form(b, "deko")}
    <h2>Wo es steht</h2>${leer(b.stand) ? "<p>Noch nichts festgehalten.</p>" : text(b.stand)}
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
  const voll = tage(z.daten.tagebuch), gut = tage(z.daten.erfolge), plan = tage(allePosts());
  const frist = new Set(z.daten.bereiche.flatMap((b) => b.offen.map((a) => a.bis)));
  const start = new Date(j, m - 1, 1);
  start.setDate(1 - ((start.getDay() + 6) % 7));
  let reihen = "";
  for (const d = new Date(start); d <= new Date(j, m, 0);) {
    let felder = "", kw = woche(d);
    for (let i = 0; i < 7; i++, d.setDate(d.getDate() + 1)) {
      const s = iso(d);
      const art = frist.has(s) ? ["frist", ", Frist"] : gut.has(s) ? ["gut", ", Erfolg"] : plan.has(s) ? ["plan", ", geplanter Post"] : voll.has(s) ? ["voll", ", Tagebuch"] : ["", ""];
      felder += d.getMonth() !== m - 1 ? "<td></td>" : `<td><button data-tag="${s}" class="${art[0]} ${s === heute ? "heute" : ""}" aria-pressed="${s === z.tag}" aria-label="${lang(s)}${art[1]}">${d.getDate()}</button></td>`;
    }
    reihen += `<tr><th scope="row" aria-label="Kalenderwoche ${kw}">${kw}</th>${felder}</tr>`;
  }
  return `<section class="karte kalender">
    <header><h2>${new Date(j, m - 1, 1).toLocaleDateString("de-DE", { month: "long", year: "numeric" })}</h2><span><button data-monat="-1" aria-label="Voriger Monat">‹</button><button data-monat="1" aria-label="Nächster Monat">›</button></span></header>
    <table><thead><tr><th scope="col">KW</th>${["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"].map((t) => `<th scope="col">${t}</th>`).join("")}</tr></thead><tbody>${reihen}</tbody></table>
    <p class="legende"><span><i class="gut"></i>Erfolg</span><span><i class="voll"></i>Tagebuch</span><span><i class="frist"></i>Frist</span>${plan.size ? '<span><i class="plan"></i>Post</span>' : ""}</p></section>`;
}

function tagebuch() {
  const gut = z.daten.erfolge.filter((t) => t.tag === z.tag);
  const l = z.daten.tagebuch.filter((t) => t.tag === z.tag).reverse(); // Neuestes oben
  const bis = z.daten.bereiche.flatMap((b) => b.offen).filter((a) => a.bis === z.tag);
  return `<section class="karte tagebuch"><h2>${z.tag === heute ? "Heute" : lang(z.tag)}</h2>
    ${bis.map((a) => `<p class="marke2 frist">Frist: ${fein(a.text)}</p>`).join("")}${allePosts().filter((x) => x.tag === z.tag).map((x) => `<p class="marke2 plan">Post: ${fein(x.text)}</p>`).join("")}${gut.map((e) => `<p class="marke2 gut">Erfolg: ${fein(e.text)}</p>`).join("")}
    ${l.length ? `<ol class="verlauf">${l.map(eintrag).join("")}</ol>` : "<p>Kein Eintrag im Tagebuch.</p>"}</section>`;
}

function kopf() {
  const { bereiche, name } = z.daten;
  const b = z.bereich && wahl()[0];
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
  if (z.bereich && wahl()[0].posts.length) return `<div class="reihe eins">${content()}<div class="spalte">${kalender()}${detail()}</div></div><div class="reihe zwei"><div>${fortschritt()}${notizen()}${tagebuch()}</div><div>${projekte()}${aufgaben()}</div></div>`;
  if (z.bereich && wahl()[0].quelle) return `<div class="reihe eins">${geld()}${kalender()}</div><div class="reihe zwei"><div>${fortschritt()}${detail()}${notizen()}${tagebuch()}</div><div>${aufgaben()}${projekte()}</div></div>`;
  return z.bereich
    ? `<div class="reihe eins">${detail()}${kalender()}</div><div class="reihe zwei"><div>${fortschritt()}${notizen()}${tagebuch()}</div><div>${projekte()}${aufgaben()}</div></div>`
    : `<div class="reihe eins">${ueberblick()}${kalender()}</div><div class="reihe zwei"><div>${fortschritt()}${erfolge()}${tagebuch()}</div><div>${projekte()}${aufgaben()}</div></div>`;
}

function zeichne() {
  if (z.bereich && !wahl().length) z.bereich = null; // Bereich gibt es nicht mehr
  const seitlich = app.querySelector(".streifen")?.scrollLeft ?? 0;
  app.innerHTML = `<div class="rahmen">${leiste()}<main>${kopf()}<div id="inhalt">${inhalt()}</div></main></div>`;
  // Ausgewählten Post in der Leiste sichtbar halten
  const leisteNeu = app.querySelector(".streifen"), k = leisteNeu?.querySelector("[aria-pressed=true]");
  if (!k) return;
  const links = k.getBoundingClientRect().left - leisteNeu.getBoundingClientRect().left;
  leisteNeu.scrollLeft = Math.min(Math.max(seitlich, links + k.offsetWidth + 28 - leisteNeu.clientWidth), links - 28);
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
  const d = k.dataset, seite = d.bereich !== undefined;
  if (seite) { z.bereich = d.bereich || null; z.suche = ""; }
  else if (d.tag) { z.tag = d.tag; z.monat = d.tag.slice(0, 7); z.suche = ""; z.post = allePosts().find((p) => p.tag === d.tag)?.text ?? z.post; }
  else if (d.post) z.post = d.post;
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

// Die Kreise sind keine echten Knöpfe, deshalb Tastatur von Hand
app.addEventListener("keydown", (e) => {
  if (e.target.matches("g[role=button]") && ["Enter", " "].includes(e.key)) { e.preventDefault(); e.target.dispatchEvent(new MouseEvent("click", { bubbles: true })); }
});

app.addEventListener("input", (e) => {
  if (e.target.type !== "search") return;
  z.suche = e.target.value;
  document.getElementById("inhalt").innerHTML = inhalt();
});

schmal.addEventListener("change", () => { if (z.daten && app.querySelector(".rahmen")) zeichne(); });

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
