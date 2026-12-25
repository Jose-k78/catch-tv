// TCC Deck — écrans (25 déc., demande de Jose ; modo seulement au début : S.realAdmin, comme le mode Univers).
// #/deck (accueil du mode) · #/deck/deck/<plan|coeur|courbe|banc> (construction) · #/deck/match · #/deck/meta · #/deck/regles
// Deck enregistré dans Firestore tdeck/{uid} (règles v14) ; match en cours gardé sur le téléphone (ctv.deck.m.<uid>).
// Récompenses : gimmicks / médailles / objets dans la partie TCCCG (5 victoires récompensées par jour) + points du classement de la semaine.
import { S, B, ACT, changed, nameOf } from "../state.js";
import { esc, toast, lsGet, lsSet } from "../util.js";
import { parisDay } from "../time.js";
import { me, commit } from "../tcg/store.js";
import { defOf, ARCH, ARCHS } from "../tcg/data.js";
import { groupById } from "../assets.js";
import * as D from "./rules.js";

const TY = D.TYPES, RW_MAX = 5;
const st0 = () => ({ st: "", me: null, list: [], at: 0, edit: null, M: null, sel: null, q: "", tab: "w", fxShown: 0, log: false });
const DK = () => { if (!S.dk || (S.user && S.dk.uid && S.dk.uid !== S.user.uid)) S.dk = Object.assign(st0(), { uid: S.user ? S.user.uid : "" }); return S.dk; };
const mk = () => "ctv.deck.m." + (S.user ? S.user.uid : "x");
// semaine (lundi → dimanche, Paris) : « 2026-12-21 » = date du lundi
export function weekId(day) { const d = new Date((day || parisDay()) + "T12:00:00Z"), wd = (d.getUTCDay() + 6) % 7; d.setUTCDate(d.getUTCDate() - wd); return d.toISOString().slice(0, 10); }

// ---------- chargement ----------
export function dkLoad(force) {
  const K = DK(); if (!S.user || !B || !B.tdeckGet) return;
  if (K.busy || (!force && K.st === "ok" && Date.now() - K.at < 60000)) return;
  K.busy = true; if (K.st !== "ok") K.st = "load";
  Promise.all([B.tdeckGet(S.user.uid), B.tdeckList().catch(() => [])]).then(r => { K.me = r[0]; K.list = r[1] || []; K.st = "ok"; K.at = Date.now(); K.busy = false; changed("tdeck"); })
    .catch(e => { K.busy = false; if (K.st !== "ok") { K.st = "err"; K.err = (e && e.message) || "erreur"; } changed("tdeck"); });
  if (!K.M) { try { const m = JSON.parse(lsGet(mk()) || "null"); if (m && m.v === 1 && m.over < 0) K.M = m; } catch (e) {} }
}
const blank = () => ({ name: S.user ? nameOf(S.user.uid).slice(0, 40) : "", deck: {}, wk: {}, tot: { w: 0, l: 0 }, rw: {} });
function saveDoc(doc) { const K = DK(); K.me = doc; const o = { name: doc.name || blank().name, deck: doc.deck || {}, wk: doc.wk || {}, tot: doc.tot || { w: 0, l: 0 }, rw: doc.rw || {} }; return B.tdeckSave(S.user.uid, o).then(() => { K.at = 0; }).catch(e => toast("Enregistrement impossible : " + ((e && e.message) || "erreur"))); }

// ---------- mes cartes (partie TCCCG) ----------
function myW() { if (!S.tcgReady) return []; const d = me(); return Object.keys(d.cards || {}).map(iid => { const x = d.cards[iid]; return x && defOf(x.c) ? D.wCard(x.c, x.r, x.lv, null, iid) : null; }).filter(Boolean).sort((a, b) => b.cost - a.cost || b.atk - a.atk); }
const myCardsMap = () => (S.tcgReady ? me().cards || {} : {});
// deck enregistré → cartes (les exemplaires disparus de la partie TCCCG sont retirés)
function deckOf(doc) {
  const dk = doc && doc.deck; if (!dk || !Array.isArray(dk.c) || !dk.c.length) return null;
  const C = myCardsMap(), map = e => (e.i && !dk.loan ? D.cardOf({ i: e.i }, C) : D.cardOf(e));
  return { n: dk.n || "Mon deck", p: dk.p || "bal", ty: dk.ty || "", loan: !!dk.loan, list: dk.c.map(map).filter(Boolean), bench: (dk.b || []).map(map).filter(Boolean) };
}
const loanDeck = () => { const a = D.aiDeck(1, D.hashStr(S.user ? S.user.uid : "x")); return { n: "Deck de prêt", p: a.plan, ty: a.ty, loan: true, list: a.list, bench: a.bench }; };

// ---------- petites cartes ----------
const tyC = ty => (ARCH[ty] || {}).c || "#888";
function cardH(c, o) {
  o = o || {};
  if (!c) return '<div class="dkc dkslot"' + (o.act ? ' data-act="' + o.act + '"' : "") + (o.i != null ? ' data-i="' + o.i + '"' : "") + (o.s != null ? ' data-s="' + o.s + '"' : "") + "></div>";
  const attrs = (o.act ? ' data-act="' + o.act + '"' : "") + (o.i != null ? ' data-i="' + o.i + '"' : "") + (o.s != null ? ' data-s="' + o.s + '"' : "");
  if (c.k !== "w") return '<div class="dkc act ' + (c.k === "x" ? "dklow" : "dkseg") + (o.on ? " on" : "") + (o.dim ? " dim" : "") + '"' + attrs + '><span class="dkcost">' + c.cost + '</span><span class="dkic">' + c.ic + '</span><b class="dkn">' + esc(c.name) + "</b>" + (o.small ? "" : '<small class="dkt">' + esc(c.t) + "</small>") + "</div>";
  const live = c.endMax != null, pc = live ? Math.max(0, c.end / c.endMax) : 1;
  return '<div class="dkc w' + (o.on ? " on" : "") + (o.dim ? " dim" : "") + (c.sick ? " sick" : "") + (o.tgt ? " tgt" : "") + '" style="--ty:' + tyC(c.ty) + '"' + attrs + ">" +
    '<span class="dkph"' + (c.pic ? ' style="background-image:url(\'' + esc(c.pic) + '\')"' : "") + "></span>" +
    '<span class="dkcost">' + c.cost + '</span><span class="dkty" title="' + esc(TY[c.ty] || "") + '">' + esc((TY[c.ty] || "?").slice(0, 3)) + "</span>" +
    (c.sick ? '<span class="dkzz" title="Vient d’entrer">💤</span>' : "") + (c.kicked ? '<span class="dkkd" title="A déjà dégagé">↩</span>' : "") +
    '<b class="dkn">' + esc(c.name) + "</b>" +
    '<span class="dkst"><span>⚔ ' + c.atk + "</span><span>♥ " + (live ? c.end + "/" + c.endMax : c.end) + "</span></span>" +
    (live ? '<span class="dkbar"><i style="width:' + Math.round(pc * 100) + '%"></i></span><span class="dkfin' + (c.fin >= 100 ? " full" : "") + '"><i style="width:' + Math.min(100, c.fin) + '%"></i></span>' : "") +
    (o.fx || "") + "</div>";
}
const rowH = (c, o) => '<div class="dkrow" style="--ty:' + (c.k === "w" ? tyC(c.ty) : c.k === "x" ? "#8b5cf6" : "#14b8a6") + '"><span class="dkcost">' + c.cost + "</span>" +
  (c.k === "w" ? '<span class="dkav"' + (c.pic ? ' style="background-image:url(\'' + esc(c.pic) + '\')"' : "") + "></span>" : '<span class="dkav ic">' + c.ic + "</span>") +
  '<span class="dkrl"><b>' + esc(c.name) + "</b><small>" + (c.k === "w" ? esc(TY[c.ty] || "") + " · " + c.r + " niv. " + c.lv + " · ⚔ " + c.atk + " · ♥ " + c.end : esc(c.t)) + "</small></span>" + (o || "") + "</div>";

// ---------- accueil du mode ----------
export function deckView(a, b) {
  const K = DK();
  if (!S.realAdmin) return '<section class="dk"><a class="back" href="#/jeux">‹ Jeux</a><h1 class="dkh1">TCC Deck</h1><p class="note">Bientôt : le nouveau jeu de cartes à deck arrive.</p></section>';
  if (!S.user) return '<section class="dk"><h1 class="dkh1">TCC Deck</h1><p class="note">Connecte-toi pour jouer.</p><a class="btn" href="#/connexion">Se connecter</a></section>';
  dkLoad();
  if (a === "deck") return buildView(b || "plan");
  if (a === "match") return matchView();
  if (a === "meta") return metaView();
  if (a === "regles") return rulesView();
  return hubView();
}
const top = (back, title, sub) => '<header class="dkhead"><a class="dkback" href="' + back + '" aria-label="Retour">‹</a><div><h1 class="dkh1">' + title + "</h1>" + (sub ? "<p>" + sub + "</p>" : "") + "</div></header>";
function hubView() {
  const K = DK(), doc = K.me, dk = deckOf(doc), W = myW(), canBuild = W.length >= D.WMIN;
  const ck = dk ? D.checkDeck(dk.list, dk.bench) : null, day = parisDay(), rw = doc && doc.rw && doc.rw.d === day ? doc.rw : { n: 0 };
  let h = '<section class="dk">' + top("#/jeux", "TCC Deck", "Construis ton deck de 20 cartes et gagne 2 tombés sur 3.");
  if (K.st === "load" && !doc) h += '<p class="note">Chargement…</p>';
  if (!S.tcgReady) h += '<p class="note">Ta partie TCCCG se charge : tes cartes arrivent.</p>';
  // mon deck
  h += '<div class="dkbox"><h2>Mon deck</h2>';
  if (dk) {
    h += '<p class="dkdeck"><b>' + esc(dk.n) + "</b>" + (dk.loan ? ' <span class="dkpill">prêt</span>' : "") + '<span>Plan ' + esc((D.PLANS[dk.p] || {}).n || "") + (dk.ty ? " · " + esc(TY[dk.ty]) : "") + " · " + ck.w + " catcheurs, " + ck.s + " segments, " + ck.x + " coups bas</span></p>";
    if (!ck.ok) h += '<p class="dkerr">' + ck.err.map(esc).join("<br>") + "</p>";
    h += '<div class="dkbtns"><a class="btn" href="#/deck/deck/coeur">Modifier mon deck</a></div>';
  } else {
    h += '<p class="note">Tu n’as pas encore de deck.' + (canBuild ? "" : " Il te faut au moins " + D.WMIN + " catcheurs dans ta partie TCCCG (tu en as " + W.length + ") : en attendant, prends le deck de prêt.") + "</p>" +
      '<div class="dkbtns">' + (canBuild ? '<a class="btn" href="#/deck/deck/plan">Créer mon deck</a>' : "") + (!canBuild ? '<button class="btn" data-act="dkloan">Prendre le deck de prêt</button>' : "") + "</div>";
  }
  h += "</div>";
  if (K.M && K.M.over < 0) h += '<a class="dkresume" href="#/deck/match">▶ Reprendre le match contre ' + esc(K.M.P[1].name) + " (" + K.M.score[0] + "–" + K.M.score[1] + ")</a>";
  // jouer
  const ok = dk && ck.ok;
  h += '<div class="dkbox"><h2>Jouer</h2><p class="dksub">Récompenses TCCCG aujourd’hui : ' + Math.min(rw.n || 0, RW_MAX) + " / " + RW_MAX + " victoires</p>" + '<div class="dkopps">' +
    [1, 2, 3].map(l => { const L = D.LEVELS[l]; return '<button class="dkopp l' + l + '" data-act="dkplay" data-o="ia' + l + '"' + (ok ? "" : " disabled") + "><b>" + L.n + "</b><small>+" + L.gim + " 🎟️ · " + L.pts + " pt" + (L.pts > 1 ? "s" : "") + (l >= 2 ? " · médaille" : "") + "</small></button>"; }).join("") + "</div>";
  const others = (K.list || []).filter(x => x.uid !== S.user.uid && x.deck && Array.isArray(x.deck.c) && x.deck.c.length === D.DECK_N);
  if (others.length) h += "<h3>Decks des membres</h3><div class=\"list\">" + others.slice(0, 20).map(x => '<button class="item" data-act="dkplay" data-o="m:' + esc(x.uid) + '"' + (ok ? "" : " disabled") + '><span class="lbl"><b>' + esc(x.name || "Membre") + "</b><small>" + esc((D.PLANS[x.deck.p] || {}).n || "") + (x.deck.ty ? " · " + esc(TY[x.deck.ty]) : "") + " · " + ((x.tot || {}).w || 0) + " V – " + ((x.tot || {}).l || 0) + ' D · +70 🎟️ · 3 pts</small></span><span class="chev">›</span></button>').join("") + "</div>";
  else h += '<p class="dksub">Quand d’autres membres auront un deck, tu pourras jouer contre (l’IA le joue pour eux).</p>';
  if (!ok) h += '<p class="dksub">' + (dk ? "Corrige ton deck pour jouer." : "Il te faut un deck pour jouer.") + "</p>";
  h += "</div>";
  // classement
  const wk = weekId(), L = (K.list || []).map(x => ({ uid: x.uid, n: x.name || "Membre", p: x.wk && x.wk.id === wk ? x.wk.pts || 0 : 0, w: x.wk && x.wk.id === wk ? x.wk.w || 0 : 0 })).filter(x => x.p > 0 || x.w > 0).sort((a, b) => b.p - a.p).slice(0, 10);
  h += '<div class="dkbox"><h2>Classement de la semaine</h2>' + (L.length ? '<ol class="dkrank">' + L.map(x => '<li' + (x.uid === S.user.uid ? ' class="me"' : "") + "><span>" + esc(x.n) + "</span><b>" + x.p + " pt" + (x.p > 1 ? "s" : "") + "</b></li>").join("") + "</ol>" : '<p class="dksub">Personne n’a encore marqué cette semaine.</p>') +
    '<div class="dkbtns"><a class="btn ghost" href="#/deck/meta">Méta de la semaine</a><a class="btn ghost" href="#/deck/regles">Comment jouer ?</a></div></div>';
  return h + "</section>";
}
ACT.dkloan = () => { const L = loanDeck(); saveDoc(Object.assign(blank(), DK().me || {}, { deck: { n: L.n, p: L.p, ty: L.ty, loan: 1, c: L.list.map(D.snap), b: L.bench.map(D.snap) } })).then(() => { toast("Deck de prêt prêt à jouer !"); changed("tdeck"); }); };

// ---------- construction du deck ----------
const STEPS = [["plan", "1. Plan"], ["coeur", "2. Cœur"], ["courbe", "3. Courbe"], ["banc", "4. Banc"]];
function edit() {
  const K = DK(); if (K.edit) return K.edit;
  const dk = deckOf(K.me);
  K.edit = dk && !dk.loan ? { n: dk.n, p: dk.p, ty: dk.ty, list: dk.list.slice(), bench: dk.bench.slice(), why: "" } : { n: "Deck de " + (S.user ? nameOf(S.user.uid) : "moi").slice(0, 20), p: "bal", ty: "", list: [], bench: [], why: "" };
  return K.edit;
}
function buildView(step) {
  const K = DK(), E = edit(), W = myW(), ck = D.checkDeck(E.list, E.bench);
  let h = '<section class="dk dkb">' + top("#/deck", "Mon deck", "Les 4 étapes : le plan, le cœur, la courbe, le banc.") +
    '<nav class="dksteps">' + STEPS.map(s => '<a href="#/deck/deck/' + s[0] + '"' + (s[0] === step ? ' class="on"' : "") + ">" + s[1] + "</a>").join("") + "</nav>";
  if (!S.tcgReady) h += '<p class="note">Ta partie TCCCG se charge : tes cartes arrivent.</p>';
  if (step === "plan") {
    h += '<div class="dkbox"><h2>Nom du deck</h2><input class="dkin" data-dkname maxlength="30" value="' + esc(E.n) + '"></div>' +
      '<div class="dkbox"><h2>Type principal</h2><p class="dksub">Le cycle du TCCCG : chaque type frappe plus fort (×1,3) celui qu’il bat.</p><div class="dkchips">' +
      ['<button class="chip' + (!E.ty ? " on" : "") + '" data-act="dkty" data-t="">Peu importe</button>'].concat(ARCHS.map(t => '<button class="chip' + (E.ty === t ? " on" : "") + '" style="--ty:' + tyC(t) + '" data-act="dkty" data-t="' + t + '">' + esc(TY[t]) + " <small>bat " + esc(TY[ARCH[t].beats]) + "</small></button>")).join("") + "</div></div>" +
      '<div class="dkbox"><h2>Style de jeu</h2><div class="dkplans">' + Object.keys(D.PLANS).map(p => '<button class="dkplan' + (E.p === p ? " on" : "") + '" data-act="dkplan" data-p="' + p + '"><b>' + D.PLANS[p].n + "</b><small>" + esc(D.PLANS[p].d) + "</small></button>").join("") + "</div></div>" +
      '<div class="dkbox"><h2>Deck conseillé</h2><p class="dksub">L’app choisit 20 cartes parmi les tiennes d’après ton plan, et 3 à 5 cartes de banc.</p><button class="btn" data-act="dksug"' + (W.length < D.WMIN ? " disabled" : "") + ">Faire un deck conseillé</button>" + (E.why ? '<p class="dkwhy">' + esc(E.why) + "</p>" : "") + "</div>";
  } else if (step === "coeur" || step === "banc") {
    const L = step === "banc" ? E.bench : E.list, tgt = step === "banc" ? "b" : "l";
    const grp = (k, t) => { const X = L.map((c, i) => [c, i]).filter(x => x[0].k === k); return X.length ? "<h3>" + t + " (" + X.length + ')</h3><div class="dklist">' + X.map(x => rowH(x[0], '<button class="dkpm" data-act="dkrm" data-l="' + tgt + '" data-i="' + x[1] + '" aria-label="Retirer">−</button>')).join("") + "</div>" : ""; };
    h += '<div class="dkbox"><h2>' + (step === "banc" ? "Banc : " + E.bench.length + " / " + D.BENCH : "Deck : " + E.list.length + " / " + D.DECK_N) + "</h2>" +
      (step === "banc" ? '<p class="dksub">Entre deux tombés, tu peux échanger jusqu’à 5 cartes du deck avec celles-ci pour contrer l’adversaire.</p>' : '<p class="dksub">' + D.WMIN + " à " + D.WMAX + " catcheurs, 2 exemplaires d’une carte au plus (deck + banc).</p>") +
      (L.length ? grp("w", "Catcheurs") + grp("s", "Segments") + grp("x", "Coups bas") : '<p class="dksub">Vide pour l’instant : ajoute des cartes ci-dessous.</p>') + "</div>";
    h += '<div class="dkbox"><h2>Ajouter</h2><nav class="dktabs">' + [["w", "Mes catcheurs"], ["s", "Segments"], ["x", "Coups bas"]].map(t => '<button class="' + (K.tab === t[0] ? "on" : "") + '" data-act="dktab" data-t="' + t[0] + '">' + t[1] + "</button>").join("") + "</nav>" +
      (K.tab === "w" ? '<input class="dkin" type="search" data-dkq placeholder="Chercher un catcheur…" value="' + esc(K.q) + '">' : "") + '<div class="dklist" id="dkpool">' + poolH(E, tgt, W) + "</div></div>";
  } else {
    const max = Math.max(1, ...[0, 1, 2, 3, 4, 5, 6].map(c => ck.cost[c] || 0));
    h += '<div class="dkbox"><h2>Courbe de Hype</h2><p class="dksub">Nombre de cartes par coût. Au tour 1 tu as 1 Hype, au tour 2 deux… (8 au plus).</p><div class="dkcurve">' +
      [0, 1, 2, 3, 4, 5, 6].map(c => { const ws = E.list.filter(x => x.cost === c && x.k === "w").length, as = (ck.cost[c] || 0) - ws; return '<div class="dkcol"><span class="dkcn">' + (ck.cost[c] || 0) + '</span><span class="dkbars"><i class="w" style="height:' + Math.round(ws / max * 100) + '%"></i><i class="a" style="height:' + Math.round(as / max * 100) + '%"></i></span><b>' + c + "</b></div>"; }).join("") +
      '</div><p class="dklegend"><span class="w"></span> catcheurs <span class="a"></span> segments et coups bas · coût moyen ' + ck.avg.toFixed(1).replace(".", ",") + "</p></div>" +
      '<div class="dkbox"><h2>Bilan</h2><p>' + ck.w + " catcheurs · " + ck.s + " segments · " + ck.x + " coups bas · banc : " + E.bench.length + "</p>" +
      (ck.err.length ? '<p class="dkerr">' + ck.err.map(esc).join("<br>") + "</p>" : '<p class="dkok">Deck valable ✓</p>') + (ck.warn.length ? '<p class="dkwarn">' + ck.warn.map(esc).join("<br>") + "</p>" : "") + "</div>";
  }
  h += '<div class="dkfoot"><span>' + E.list.length + " / " + D.DECK_N + (ck.ok ? " ✓" : "") + '</span><button class="btn" data-act="dksave">Enregistrer</button></div>';
  return h + "</section>";
}
function poolH(E, tgt, W) {
  const K = DK(), all = E.list.concat(E.bench), used = {}, usedI = new Set();
  all.forEach(c => { const k = c.k === "w" ? "w:" + c.b : c.key; used[k] = (used[k] || 0) + 1; if (c.iid) usedI.add(c.iid); });
  if (K.tab === "w") {
    const q = K.q.trim().toLowerCase(), L = W.filter(w => !usedI.has(w.iid) && (!q || w.name.toLowerCase().indexOf(q) >= 0)).slice(0, 80);
    if (!W.length) return '<p class="dksub">Aucune carte dans ta partie TCCCG pour l’instant.</p>';
    return L.map(w => rowH(w, '<button class="dkpm add" data-act="dkadd" data-l="' + tgt + '" data-k="' + esc(w.iid) + '"' + ((used["w:" + w.b] || 0) >= D.COPIES ? " disabled" : "") + ' aria-label="Ajouter">+</button>')).join("") || '<p class="dksub">Rien ne correspond.</p>';
  }
  return D.AIDS.filter(a => D.ACARDS[a].k === K.tab).map(a => { const c = D.aCard(a); return rowH(c, '<span class="dkqty">' + (used[c.key] || 0) + '/2</span><button class="dkpm add" data-act="dkadd" data-l="' + tgt + '" data-a="' + a + '"' + ((used[c.key] || 0) >= D.COPIES ? " disabled" : "") + ' aria-label="Ajouter">+</button>'); }).join("");
}
ACT.dkty = el => { edit().ty = el.dataset.t; changed("tdeck"); };
ACT.dkplan = el => { edit().p = el.dataset.p; changed("tdeck"); };
ACT.dktab = el => { DK().tab = el.dataset.t; changed("tdeck"); };
ACT.dksug = () => { const E = edit(), s = D.suggest(myW(), E.p, E.ty, Date.now() % 100000); E.list = s.list; E.bench = s.bench; E.why = s.why; toast("Deck conseillé prêt : regarde la courbe, puis enregistre."); changed("tdeck"); };
ACT.dkrm = el => { const E = edit(), L = el.dataset.l === "b" ? E.bench : E.list; L.splice(+el.dataset.i, 1); changed("tdeck"); };
ACT.dkadd = el => {
  const E = edit(), L = el.dataset.l === "b" ? E.bench : E.list, max = el.dataset.l === "b" ? D.BENCH : D.DECK_N;
  if (L.length >= max) return toast(el.dataset.l === "b" ? "Le banc est plein (5 cartes)." : "Le deck est plein (20 cartes).");
  const c = el.dataset.a ? D.aCard(el.dataset.a) : myW().find(w => w.iid === el.dataset.k); if (!c) return;
  L.push(c); changed("tdeck");
};
ACT.dksave = () => {
  const E = edit(), ck = D.checkDeck(E.list, E.bench);
  if (!ck.ok) return toast(ck.err[0]);
  const nm = document.querySelector("[data-dkname]"); if (nm) E.n = (nm.value || "").trim().slice(0, 30) || "Mon deck";
  const doc = Object.assign(blank(), DK().me || {}, { deck: { n: E.n, p: E.p, ty: E.ty || D.mainType(E.list), c: E.list.map(D.snap), b: E.bench.map(D.snap) } });
  saveDoc(doc).then(() => { DK().edit = null; toast("Deck enregistré ✓"); location.hash = "#/deck"; });
};
document.addEventListener("input", e => {
  const t = e.target;
  if (t.matches && t.matches("[data-dkq]")) { const K = DK(); K.q = t.value || ""; const box = document.getElementById("dkpool"); if (box) box.innerHTML = poolH(edit(), location.hash.indexOf("/banc") > 0 ? "b" : "l", myW()); }
  if (t.matches && t.matches("[data-dkname]")) { edit().n = t.value || ""; }
});

// ---------- match ----------
function persist() { const K = DK(); if (K.M) lsSet(mk(), K.M.over >= 0 && K.M.paid ? null : JSON.stringify(K.M)); }
ACT.dkplay = el => {
  const K = DK(), dk = deckOf(K.me); if (!dk || !D.checkDeck(dk.list, dk.bench).ok) return toast("Ton deck n’est pas prêt.");
  if (K.M && K.M.over < 0 && !confirm("Un match est en cours : l’abandonner pour en commencer un autre ?")) return;
  const o = el.dataset.o, seed = (Date.now() % 1e9) >>> 0; let foe, lv = 1, nm = "";
  if (o.indexOf("m:") === 0) { const x = (K.list || []).find(y => y.uid === o.slice(2)); const fd = x && deckOf(Object.assign({}, x, { deck: Object.assign({}, x.deck, { loan: 1 }) })); if (!fd) return toast("Deck introuvable."); foe = fd; lv = 3; nm = x.name || "Membre"; }
  else { lv = +o.slice(2) || 1; foe = D.aiDeck(lv, seed); nm = "IA " + D.LEVELS[lv].n; }
  K.M = D.newMatch({ seed: seed, lv: lv, opp: o, me: { name: nameOf(S.user.uid) || "Moi", list: dk.list, bench: dk.bench }, foe: { name: nm, list: foe.list, bench: foe.bench, ai: true } });
  K.sel = null; K.fxShown = 0; persist();
  location.hash = "#/deck/match"; setTimeout(aiRun, 900);
};
// tour de l'IA : une action toutes les 0,7 s
function aiRun() {
  const K = DK(), M = K.M; if (!M || K.aiT) return;
  if (M.over >= 0) { pay(M); return; }
  if (M.phase !== "play" || !M.P[M.act].ai || M.pend) return;
  K.aiT = setTimeout(() => {
    K.aiT = null; const M2 = DK().M; if (M2 !== M || location.hash.indexOf("#/deck/match") !== 0) return;
    const step = D.aiStep(M); if (!step && M.phase === "play" && !M.pend) D.endTurn(M);
    persist(); changed("tdeck");
    if (M.over >= 0) pay(M); else aiRun();
  }, 700);
}
function pay(M) {
  if (!M || M.paid || M.over < 0) return; M.paid = 1;
  const K = DK(), win = M.over === 0, mem = String(M.opp).indexOf("m:") === 0, L = D.LEVELS[M.lv] || D.LEVELS[1], day = parisDay(), wk = weekId();
  const doc = Object.assign(blank(), K.me || {}); doc.wk = doc.wk && doc.wk.id === wk ? Object.assign({}, doc.wk) : { id: wk, pts: 0, w: 0, l: 0 };
  doc.rw = doc.rw && doc.rw.d === day ? Object.assign({}, doc.rw) : { d: day, n: 0, l: 0 }; doc.tot = Object.assign({ w: 0, l: 0 }, doc.tot || {});
  const rew = { gim: 0, pts: 0, med: "", item: "" };
  if (M.over === 2) { /* nul : rien */ }
  else if (win) {
    rew.pts = mem ? 3 : L.pts; doc.wk.pts += rew.pts; doc.wk.w++; doc.tot.w++;
    if (doc.rw.n < RW_MAX) {
      doc.rw.n++; rew.gim = mem ? 70 : L.gim;
      const foes = M.P[1].list.filter(c => c.k === "w");
      if ((mem || M.lv >= 2) && foes.length) rew.med = foes[Math.floor(Math.random() * foes.length)].name;
      if ((mem || M.lv >= 3) && Math.random() < 0.3) rew.item = Math.random() < 0.6 ? "c-bandes" : "r-genou";
    }
  } else {
    doc.wk.l++; doc.tot.l++;
    if (M.forfeit == null && (doc.rw.l || 0) < RW_MAX) { doc.rw.l = (doc.rw.l || 0) + 1; rew.gim = 5; }
  }
  M.rew = rew;
  if (rew.gim || rew.med || rew.item) commit(d => { d.res.gim = (d.res.gim || 0) + rew.gim; if (rew.med) { d.medals = d.medals || {}; d.medals[rew.med] = (d.medals[rew.med] || 0) + 1; } if (rew.item) d.items[rew.item] = (d.items[rew.item] || 0) + 1; });
  saveDoc(doc); lsSet(mk(), null); changed("tdeck");
}
const bar = n => '<span class="dkhype">' + Array.from({ length: D.HYPE_MAX }, (_, i) => '<i class="' + (i < n ? "on" : "") + '"></i>').join("") + (n > D.HYPE_MAX ? "<b>+" + (n - D.HYPE_MAX) + "</b>" : "") + "</span>";
function matchView() {
  const K = DK(), M = K.M;
  if (!M) return '<section class="dk">' + top("#/deck", "TCC Deck", "") + '<p class="note">Pas de match en cours.</p><a class="btn" href="#/deck">Retour</a></section>';
  // retour sur l'écran (ou page rechargée) : l'IA reprend son tour ; un match fini mais pas encore payé est payé
  if (M.over >= 0 && !M.paid) setTimeout(() => pay(M), 0);
  else if (M.phase === "play" && M.P[M.act].ai && !M.pend && !K.aiT) setTimeout(aiRun, 300);
  if (M.phase === "end") return endView(M);
  if (M.phase === "between") return betweenView(M);
  const me0 = M.P[0], fo = M.P[1], mine = M.act === 0 && M.phase === "play" && !M.pend, sel = K.sel || {};
  const fxShow = M.fx && M.fx.n > K.fxShown ? M.fx : null; if (fxShow) K.fxShown = M.fx.n;
  const fxOf = (s, ri) => fxShow && fxShow.s === s && fxShow.ri === ri ? '<span class="dkfx ' + fxShow.k + '">' + (fxShow.k === "heal" ? "+" + fxShow.d : fxShow.k === "kick" ? "Dégage !" : fxShow.k === "pin" ? "3 !" : fxShow.k === "enter" ? "" : fxShow.d > 0 ? "−" + fxShow.d : "Raté") + "</span>" : "";
  const attacker = sel.r != null ? me0.ring[sel.r] : null;
  let h = '<section class="dk dkm">' +
    '<div class="dkbar0"><a class="dkback" href="#/deck" aria-label="Quitter (le match est gardé)">‹</a><span class="dkscore"><b>' + M.score[0] + "</b> – <b>" + M.score[1] + '</b></span><span class="dkfall">Tombé ' + M.fall + "</span>" +
    '<button class="dklogb" data-act="dklog">Journal</button></div>';
  // adversaire
  h += '<div class="dkside foe"><div class="dkpl"><b>' + esc(fo.name) + "</b>" + bar(fo.hype) + '<span class="dkcnt">🂠 ' + fo.hand.length + " · deck " + fo.deck.length + (fo.out ? ' · <b class="dkout">décompte ' + ["", "3", "6", "10"][fo.out] + "</b>" : "") + "</span></div>" +
    '<div class="dktraps">' + fo.traps.map(() => '<span class="dkback0" title="Coup bas caché">?</span>').join("") + "</div>" +
    '<div class="dkring">' + fo.ring.map((w, i) => cardH(w, { act: attacker && w ? "dktgt" : "dkinfo", s: 1, i: i, tgt: !!(attacker && w), fx: fxOf(1, i) })).join("") + "</div></div>";
  const last = M.log.slice(-2).map(l => "<p>" + esc(l.t) + "</p>").join("");
  h += '<div class="dkmid' + (mine ? " mine" : "") + '">' + (M.pend && M.pend.s === 0 ? "" : mine ? "<b>À toi de jouer</b>" : '<b class="dkwait">' + esc(fo.name) + " joue…</b>") + last + "</div>";
  // moi
  h += '<div class="dkside me"><div class="dkring">' + me0.ring.map((w, i) => cardH(w, { act: "dkmine", s: 0, i: i, on: sel.r === i, dim: w && (w.sick || w.att), fx: fxOf(0, i) })).join("") + "</div>" +
    '<div class="dktraps">' + me0.traps.map((t, i) => '<span class="dkback0 mine" data-act="dktrap" data-i="' + i + '" title="' + esc(t.name) + '">' + t.ic + "</span>").join("") + "</div>" +
    '<div class="dkpl"><b>Moi</b>' + bar(me0.hype) + '<span class="dkcnt">deck ' + me0.deck.length + (me0.out ? ' · <b class="dkout">décompte ' + ["", "3", "6", "10"][me0.out] + "</b>" : "") + "</span></div></div>";
  h += '<div class="dkhand">' + me0.hand.map((c, i) => cardH(c, { act: "dkhand", i: i, on: sel.h === i, dim: c.cost > me0.hype, small: true })).join("") + "</div>";
  // barre d'action
  let info = "";
  if (sel.h != null && me0.hand[sel.h]) {
    const c = me0.hand[sel.h], why = D.canPlay(M, 0, sel.h), A = c.k === "w" ? "Poser" : c.k === "x" ? "Poser face cachée" : "Jouer";
    info = '<div class="dkinfo"><span><b>' + esc(c.name) + "</b> · " + c.cost + " Hype<small>" + (c.k === "w" ? esc(TY[c.ty]) + " · ⚔ " + c.atk + " · ♥ " + c.end + " · finisher : " + esc(c.fn) : esc(c.t)) + "</small></span>" +
      (c.k === "s" && D.ACARDS[c.a].tg && !why ? '<small class="dkhint">Touche ton catcheur visé</small>' : '<button class="btn" data-act="dkdo"' + (why ? " disabled title=\"" + esc(why) + '"' : "") + ">" + A + "</button>") + "</div>" + (why ? '<p class="dkwhy0">' + esc(why) + "</p>" : "");
  } else if (attacker) {
    const empty = !fo.ring.some(Boolean);
    info = '<div class="dkinfo"><span><b>' + esc(attacker.name) + "</b> va frapper" + (attacker.fin >= 100 ? " son <b>finisher</b> (" + esc(attacker.fn) + ")" : "") + "<small>" + (empty ? "Le ring adverse est vide : le décompte avance." : "Touche le catcheur adverse à frapper.") + "</small></span>" + (empty ? '<button class="btn" data-act="dkout">Frapper dehors</button>' : "") + "</div>";
  }
  h += '<div class="dkact">' + (info || '<p class="dkhint">' + (mine ? "Touche une carte de ta main pour la jouer, ou un de tes catcheurs pour frapper." : "Attends ton tour.") + "</p>") +
    '<div class="dkbtns2"><button class="btn ghost small" data-act="dkff">Abandonner</button><button class="btn" data-act="dkend"' + (mine ? "" : " disabled") + ">Fin du tour</button></div></div>";
  // dégagement
  if (M.pend && M.pend.k === "kick" && M.pend.s === 0) { const t = me0.ring[M.pend.ri]; h += '<div class="dkpin"><div><p class="dkcount">1… 2…</p><p>' + esc(t ? t.name : "") + " va perdre le tombé !</p><p class=\"dksub\">Dégager coûte 2 Hype (il te reste " + me0.hype + ") : une fois par catcheur, il repart avec 20 % d’endurance.</p>" + '<div class="dkbtns2"><button class="btn ghost" data-act="dkkick" data-y="0">Laisser le tombé</button><button class="btn" data-act="dkkick" data-y="1">Dégager !</button></div></div></div>'; }
  if (K.log) h += '<div class="dkjournal" data-act="dklog"><div>' + M.log.slice().reverse().map(l => '<p class="s' + l.s + '">' + esc(l.t) + "</p>").join("") + "</div></div>";
  return h + "</section>";
}
const after = () => { const M = DK().M; persist(); changed("tdeck"); if (M && M.over >= 0) pay(M); else aiRun(); };
ACT.dkhand = el => { const K = DK(), i = +el.dataset.i; K.sel = K.sel && K.sel.h === i ? null : { h: i }; changed("tdeck"); };
ACT.dkdo = () => {
  const K = DK(), M = K.M, sel = K.sel || {}; if (!M || sel.h == null) return;
  const r = D.play(M, 0, sel.h); if (r) return toast(r);
  K.sel = null; after();
};
ACT.dkmine = el => {
  const K = DK(), M = K.M, i = +el.dataset.i, sel = K.sel || {}; if (!M) return;
  const c = sel.h != null ? M.P[0].hand[sel.h] : null;
  if (c && c.k === "s" && D.ACARDS[c.a].tg) { if (!M.P[0].ring[i]) return; const r = D.play(M, 0, sel.h, i); if (r) return toast(r); K.sel = null; return after(); }
  const why = D.canAttack(M, 0, i); if (why) { if (M.P[0].ring[i]) toast(why); return; }
  K.sel = sel.r === i ? null : { r: i }; changed("tdeck");
};
ACT.dktgt = el => { const K = DK(), M = K.M, sel = K.sel || {}; if (!M || sel.r == null) return; const r = D.attack(M, 0, sel.r, +el.dataset.i); if (r) return toast(r); K.sel = null; after(); };
ACT.dkout = () => { const K = DK(), M = K.M, sel = K.sel || {}; if (!M || sel.r == null) return; const r = D.attack(M, 0, sel.r, -1); if (r) return toast(r); K.sel = null; after(); };
ACT.dkinfo = el => { const M = DK().M, w = M && M.P[+el.dataset.s].ring[+el.dataset.i]; if (w) toast(w.name + " · " + TY[w.ty] + " · ⚔ " + w.atk + " · ♥ " + w.end + "/" + w.endMax + " · finisher " + w.fn + (w.fin >= 100 ? " (prêt !)" : " " + w.fin + " %")); };
ACT.dktrap = el => { const M = DK().M, t = M && M.P[0].traps[+el.dataset.i]; if (t) toast(t.ic + " " + t.name + " : " + t.t); };
ACT.dkend = () => { const K = DK(), M = K.M; if (!M || M.act !== 0) return; K.sel = null; D.endTurn(M); after(); };
ACT.dkkick = el => { const M = DK().M; if (!M) return; D.answerKick(M, el.dataset.y === "1"); after(); };
ACT.dklog = () => { const K = DK(); K.log = !K.log; changed("tdeck"); };
ACT.dkff = () => { const M = DK().M; if (!M || !confirm("Abandonner le match ? Il compte comme une défaite, sans récompense.")) return; D.forfeit(M, 0); after(); };
// entre deux tombés : le banc
function betweenView(M) {
  const K = DK(), S0 = M.P[0], sel = K.sel || {};
  let h = '<section class="dk">' + top("#/deck", "Entre deux tombés", M.score[0] + " – " + M.score[1] + " · prochain : tombé " + (M.fall + 1)) +
    '<div class="dkbox"><p class="dksub">' + esc(M.log.slice(-1)[0] ? M.log.slice(-1)[0].t : "") + "</p><h2>Ton banc (" + S0.swaps + " / " + D.BENCH + " échanges)</h2>" +
    (S0.bench.length ? '<p class="dksub">Touche une carte du banc, puis la carte du deck qu’elle remplace.</p><div class="dklist">' + S0.bench.map((c, i) => '<div class="dksel' + (sel.b === i ? " on" : "") + '" data-act="dkbsel" data-i="' + i + '">' + rowH(c) + "</div>").join("") + "</div>" : '<p class="dksub">Ton banc est vide : rien à échanger.</p>') + "</div>";
  if (sel.b != null) h += '<div class="dkbox"><h2>Remplacer quelle carte ?</h2><div class="dklist">' + S0.list.map((c, i) => '<div class="dksel" data-act="dkswap" data-i="' + i + '">' + rowH(c) + "</div>").join("") + "</div></div>";
  return h + '<div class="dkfoot"><span></span><button class="btn" data-act="dknext">Tombé suivant</button></div></section>';
}
ACT.dkbsel = el => { const K = DK(), i = +el.dataset.i; K.sel = K.sel && K.sel.b === i ? null : { b: i }; changed("tdeck"); };
ACT.dkswap = el => { const K = DK(), M = K.M, sel = K.sel || {}; if (!M || sel.b == null) return; const r = D.swap(M, 0, +el.dataset.i, sel.b); if (r) return toast(r); toast("Échange fait ✓"); K.sel = null; persist(); changed("tdeck"); };
ACT.dknext = () => { const K = DK(), M = K.M; if (!M) return; K.sel = null; D.nextFall(M); persist(); changed("tdeck"); aiRun(); };
function endView(M) {
  const win = M.over === 0, r = M.rew || {};
  return '<section class="dk">' + top("#/deck", win ? "Victoire !" : M.over === 2 ? "Match nul" : "Défaite", M.score[0] + " – " + M.score[1] + " contre " + esc(M.P[1].name)) +
    '<div class="dkbox dkend ' + (win ? "win" : "lose") + '"><p class="dkbig">' + (win ? "🏆" : M.over === 2 ? "🤝" : "💢") + "</p>" +
    (r.pts ? "<p><b>+" + r.pts + " pt" + (r.pts > 1 ? "s" : "") + "</b> au classement de la semaine</p>" : "") + (r.gim ? "<p><b>+" + r.gim + " 🎟️</b> gimmicks dans ta partie TCCCG</p>" : "") +
    (r.med ? "<p>🏅 Médaille de <b>" + esc(r.med) + "</b></p>" : "") + (r.item ? "<p>🎁 Objet d’éveil : <b>" + (r.item === "c-bandes" ? "Bandes de poignet" : "Genouillères") + "</b></p>" : "") +
    (win && !r.gim ? '<p class="dksub">Les 5 victoires récompensées du jour sont déjà gagnées : demain, ça recommence.</p>' : "") + "</div>" +
    '<div class="dkbox"><h2>Le match</h2><div class="dkjl">' + M.log.slice(-12).map(l => "<p>" + esc(l.t) + "</p>").join("") + "</div></div>" +
    '<div class="dkbtns"><button class="btn" data-act="dkplay" data-o="' + esc(M.opp) + '">Rejouer</button><a class="btn ghost" href="#/deck">Retour</a></div></section>';
}

// ---------- méta de la semaine (étape 4) ----------
function metaView() {
  const K = DK(), my = deckOf(K.me), myTy = my ? my.ty || D.mainType(my.list) : "", G = {};
  (K.list || []).forEach(x => { const d = x.deck; if (!d || !Array.isArray(d.c) || d.c.length !== D.DECK_N) return; const k = (d.ty || "") + "|" + (d.p || "bal"); const g = G[k] = G[k] || { ty: d.ty || "", p: d.p || "bal", n: 0, w: 0, l: 0 }; g.n++; g.w += (x.tot || {}).w || 0; g.l += (x.tot || {}).l || 0; });
  const L = Object.values(G).sort((a, b) => b.n - a.n || b.w - a.w).slice(0, 5);
  let h = '<section class="dk">' + top("#/deck", "Méta de la semaine", "Les decks les plus joués par les membres, et comment le tien s’en sort sur le papier.");
  if (!L.length) h += '<p class="note">Pas encore assez de decks pour une méta.</p>';
  else h += '<div class="dkbox"><div class="dklist">' + L.map(g => {
    const m = myTy && g.ty ? D.typeM(myTy, g.ty) : 1, tag = m > 1 ? ["mfav", "Favorable", "tes " + TY[myTy] + "s battent les " + TY[g.ty] + "s"] : m < 1 ? ["mdef", "Défavorable", "les " + TY[g.ty] + "s battent tes " + TY[myTy] + "s"] : ["meq", "Égal", "pas d’avantage de type"];
    const wr = g.w + g.l ? Math.round(g.w / (g.w + g.l) * 100) + " % de victoires" : "pas encore de match";
    return '<div class="dkrow" style="--ty:' + tyC(g.ty) + '"><span class="dkcost">' + g.n + '</span><span class="dkrl"><b>' + esc(g.ty ? TY[g.ty] : "Mixte") + " · " + esc((D.PLANS[g.p] || {}).n || "") + "</b><small>" + g.n + " deck" + (g.n > 1 ? "s" : "") + " · " + wr + (myTy ? " · " + tag[2] : "") + "</small></span>" + (myTy ? '<span class="dkmu ' + tag[0] + '">' + tag[1] + "</span>" : "") + "</div>";
  }).join("") + "</div></div>";
  h += '<p class="dksub">Le « favorable / défavorable » vient du cycle des types ; le pourcentage, des vrais matchs des membres. ' + (myTy ? "" : "Enregistre un deck pour voir tes match-ups.") + "</p>";
  return h + "</section>";
}
// ---------- règles ----------
function rulesView() {
  const P = t => "<p>" + t + "</p>";
  return '<section class="dk dkrules">' + top("#/deck", "Comment jouer ?", "Un match = 2 tombés sur 3.") +
    '<div class="dkbox"><h2>Le deck</h2>' + P("20 cartes : " + D.WMIN + " à " + D.WMAX + " catcheurs de ta partie TCCCG, plus des segments et des coups bas. 2 exemplaires d’une même carte au plus. Un banc de 5 cartes en plus.") + "</div>" +
    '<div class="dkbox"><h2>Un tour</h2><ol><li><b>Piocher</b> 1 carte (5 au début du tombé).</li><li><b>La Hype</b> : autant que le numéro du tour (1, 2, 3… jusqu’à 8).</li><li><b>Poser</b> : un catcheur coûte sa rareté (N 1, R 2, SR 3, SSR 4, UR 5, LR 6) ; 2 sur le ring au plus. Il frappe au tour suivant.</li><li><b>Jouer</b> des segments (effet tout de suite) et poser des coups bas face cachée (ils se déclenchent seuls).</li><li><b>Frapper</b> : chaque catcheur frappe une fois. Le type qui bat l’autre frappe ×1,3 (et ×0,75 dans l’autre sens). Deux membres du même clan sur le ring : +15 %.</li></ol></div>' +
    '<div class="dkbox"><h2>Le finisher</h2>' + P("Chaque coup donné remplit la jauge rouge (+35), chaque coup reçu aussi (+20). Pleine, le prochain coup est le finisher : dégâts ×2.") + "</div>" +
    '<div class="dkbox"><h2>Le tombé</h2>' + P("Quand l’endurance d’un catcheur tombe à 0 : « 1… 2… ». Pour dégager, son camp paie 2 Hype gardée (une fois par catcheur ; il repart avec 20 %). Sinon, c’est 3 : le tombé est gagné.") + P("Ring vide : chaque tour où l’adversaire frappe dehors, le décompte avance (3, 6, 10 !). À 10, il gagne le tombé.") + P("Limite de temps : après 15 tours chacun, le plus d’endurance sur le ring gagne le tombé.") + "</div>" +
    '<div class="dkbox"><h2>Entre deux tombés</h2>' + P("Tu peux échanger jusqu’à 5 cartes de ton deck avec ton banc, pour contrer ce que l’adversaire a montré.") + "</div>" +
    '<div class="dkbox"><h2>Les cartes action</h2><div class="dklist">' + D.AIDS.map(a => rowH(D.aCard(a))).join("") + "</div></div>" +
    '<div class="dkbox"><h2>Récompenses</h2>' + P("Victoire : gimmicks dans ta partie TCCCG (Rookie 20, Pro 40, Légende ou deck d’un membre 70), une médaille d’un catcheur adverse dès le niveau Pro, parfois un objet d’éveil. 5 victoires récompensées par jour ; une défaite rapporte 5 gimmicks. Points du classement de la semaine : Rookie 1, Pro 2, Légende et membres 3.") + "</div></section>";
}
