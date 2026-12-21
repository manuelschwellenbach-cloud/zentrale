// Holt die Textdateien und macht daraus Bereiche, Aufgaben und Tagebuch. Liest nur, ändert nichts.
const API = "https://api.github.com";
const GEBRAUCHT = /^(bereiche\/[^/]+\/((CONTEXT|aufgaben|notizen|konten)|projekte\/[^/]+)\.md|diary\/(\d{4}-\d{2}|erfolge)\.md|brain\/me\.md)$/;

export async function vonGitHub({ repo, key }, hole = fetch) {
  const frage = async (pfad, accept) => {
    const r = await hole(`${API}/repos/${repo}/${pfad}`, {
      cache: "no-store",
      headers: { Authorization: `Bearer ${key}`, Accept: accept, "X-GitHub-Api-Version": "2022-11-28" },
    });
    if (r.status === 401) throw new Error("GitHub nimmt den Schlüssel nicht an. Er ist falsch oder abgelaufen.");
    if (r.status === 404) throw new Error("Ordner nicht gefunden. Prüfe den Namen und ob der Schlüssel für diesen Ordner gilt.");
    if (!r.ok) throw new Error(`GitHub antwortet gerade nicht richtig (${r.status}). Versuch es gleich noch einmal.`);
    return r;
  };
  const baum = await (await frage("git/trees/main?recursive=1", "application/vnd.github+json")).json();
  const treffer = baum.tree.filter((e) => e.type === "blob" && GEBRAUCHT.test(e.path));
  const paare = await Promise.all(
    treffer.map(async (e) => [e.path, await (await frage(`git/blobs/${e.sha}`, "application/vnd.github.raw+json")).text()])
  );
  return Object.fromEntries(paare);
}

// Kontostände liegen in einem eigenen privaten Ordner. Sie werden nur angezeigt, nie gespeichert.
export async function kontenVonGitHub({ repo, key }, quelle, hole = fetch) {
  const [ordner, ...pfad] = quelle.split("/");
  const r = await hole(`${API}/repos/${repo.split("/")[0]}/${ordner}/contents/${pfad.join("/")}`, {
    cache: "no-store",
    headers: { Authorization: `Bearer ${key}`, Accept: "application/vnd.github.raw+json", "X-GitHub-Api-Version": "2022-11-28" },
  });
  if (r.status === 403 || r.status === 404) throw new Error("recht");
  if (!r.ok) throw new Error("netz");
  return konten(await r.text());
}

export async function kontenVomMac() {
  const r = await fetch("lokal/salden.csv", { cache: "no-store" });
  if (!r.ok) throw new Error("netz");
  return konten(await r.text());
}

export function konten(csv) {
  const felder = (l) => [...l.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/g)].map((m) => m[1]?.replace(/""/g, '"') ?? m[2]);
  const [kopf, ...zeilen] = csv.trim().split(/\r?\n/).map(felder);
  return zeilen
    .map((l) => Object.fromEntries(kopf.map((k, i) => [k, l[i]])))
    .map((k) => ({ name: k.konto, saldo: k.saldo ? Number(k.saldo) : NaN, stand: k.stand, art: k.bereich }))
    .filter((k) => k.name && Number.isFinite(k.saldo));
}

export async function vomMac() {
  const r = await fetch("lokal/stand.json", { cache: "no-store" });
  if (!r.ok) throw new Error("Der Ordner auf dem Mac ist nicht erreichbar.");
  return r.json();
}

const abschnitt = (text, name) => {
  const teil = text.split(/^## /m).find((t) => t.startsWith(name + "\n"));
  return teil ? teil.slice(name.length + 1).trim() : "";
};

function aufgabe(zeile) {
  const m = zeile.match(/^- \[( |x)\] (.*)$/i);
  if (!m) return null;
  const notiert = m[2].match(/notiert (\d{4}-\d{2}-\d{2})/)?.[1] ?? null;
  const bis = m[2].match(/\(bis (\d{4}-\d{2}-\d{2})/)?.[1] ?? null;
  const text = m[2].replace(/\s*\((?:bis \d{4}-\d{2}-\d{2})?(?:, )?(?:notiert \d{4}-\d{2}-\d{2})?\)\s*$/, "");
  return { text, notiert, bis, fertig: m[1] !== " " };
}

const eintraege = (text) =>
  [...text.matchAll(/^- (\d{4}-\d{2}-\d{2}) · (.*)$/gm)].map((m) => ({ tag: m[1], text: m[2] }));

export const PHASEN = ["Idee", "Planung", "Umsetzung", "Abschluss"];

// Füllwörter zählen nicht, wenn Aufgaben einem Projekt zugeordnet werden
const LEER = new Set(["und", "der", "die", "das", "mit", "für", "von", "erste", "erster", "neue", "neuer", "projekt"]);
export const worte = (s) => s.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 2 && !LEER.has(w));

// Projektdatei: # Titel, darunter ## Worum es geht, ## Wichtig, ## Links
const projektDatei = (text) => ({
  titel: text.match(/^# (.+)$/m)?.[1].trim() ?? "",
  worum: abschnitt(text, "Worum es geht"),
  wichtig: abschnitt(text, "Wichtig"),
  links: abschnitt(text, "Links"),
});

// Projekte stehen im Abschnitt „Stand“: - **Name:** Text (Phase: Planung, wartet)
const projekte = (stand, offen, dateien) =>
  [...stand.matchAll(/^- \*\*(.+?):\*\* (.*)$/gm)].map(([, name, rest]) => {
    const p = rest.match(/\(Phase: (\p{L}+)(, wartet)?\)/u);
    const w = worte(name);
    const datei = dateien.find((d) => d.titel === name);
    return {
      name,
      kurz: rest.replace(/\s*\(Phase: [^)]*\)/, "").trim(),
      phase: PHASEN.indexOf(p?.[1]),
      wartet: Boolean(p?.[2]),
      worte: w,
      worum: datei?.worum ?? "",
      wichtig: datei?.wichtig ?? "",
      links: datei?.links ?? "",
      naechstes: offen.find((a) => w.some((x) => a.text.toLowerCase().includes(x)))?.text.replace(/^[^:]{1,30}: /, "") ?? "",
    };
  });

export function ordnen(dateien) {
  const ordner = [...new Set(Object.keys(dateien).filter((p) => p.startsWith("bereiche/")).map((p) => p.split("/")[1]))].sort();
  const bereiche = ordner.map((id) => {
    const lies = (n) => dateien[`bereiche/${id}/${n}.md`] ?? "";
    const kontext = lies("CONTEXT");
    const alle = lies("aufgaben").split("\n").map(aufgabe).filter(Boolean);
    const offen = alle.filter((a) => !a.fertig);
    const stand = abschnitt(kontext, "Stand");
    const pdateien = Object.keys(dateien).filter((p) => p.startsWith(`bereiche/${id}/projekte/`)).map((p) => projektDatei(dateien[p]));
    return {
      id,
      name: kontext.match(/^# (.+)$/m)?.[1] ?? id,
      stand,
      projekte: projekte(stand, offen, pdateien),
      versteckt: /^\*\*In der Zentrale:\*\* ausblenden/m.test(kontext),
      ziel: abschnitt(kontext, "Ziel"),
      offen,
      fertig: alle.filter((a) => a.fertig),
      notizen: eintraege(lies("notizen")),
      quelle: lies("konten").match(/^- Quelle: ([\w-]+(?:\/[\w-]+)+\.csv)$/m)?.[1] ?? "",
      geldApp: lies("konten").match(/^- App: (https:\/\/claude\.ai\/\S+)$/m)?.[1] ?? "",
    };
  });
  const tagebuch = Object.keys(dateien).filter((p) => /^diary\/\d/.test(p)).sort().flatMap((p) => eintraege(dateien[p]));
  const name = (dateien["brain/me.md"] ?? "").match(/^- (\p{L}+)/mu)?.[1] ?? "";
  const erfolge = eintraege(dateien["diary/erfolge.md"] ?? "").reverse(); // Neuestes oben
  return { bereiche: bereiche.filter((b) => !b.versteckt), tagebuch, erfolge, name };
}
