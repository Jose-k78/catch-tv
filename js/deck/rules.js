// TCC Deck (25 déc., demande de Jose ; méthode du skill « build-tcg-deck ») : jeu de cartes à deck, 2 tombés sur 3.
// Moteur sans écran (testable seul) : cartes, construction du deck, partie, IA. Les écrans sont dans view.js.
//
// Règles : deck de 20 cartes (8 à 16 catcheurs de sa partie TCCCG + segments et coups bas), 2 exemplaires au plus d'une carte
// (deck + banc). Hype = n° du tour (max 8) ; coût d'un catcheur = sa rareté (N 1 … LR 6). Un catcheur posé a besoin d'un tour
// avant de frapper ; 2 sur le ring au plus (tag). Dégâts = sa puissance × type (cycle TCCCG : ×1,3 / ×0,75) × clan (+15 % si son
// partenaire du ring est du même groupe) ; jauge de finisher (+35 par coup donné, +20 par coup reçu) : pleine = finisher ×2.
// Endurance (somme des stats × 1,5) à 0 → tombé « 1… 2… » : dégagement contre 2 Hype gardée, une fois par catcheur (il repart avec 20 %).
// Ring adverse vide : une attaque par tour fait avancer le décompte à l'extérieur (3 = « 10 ! » = tombé). Limite de temps : 15 tours
// chacun (le plus d'endurance en % gagne le tombé). Entre deux tombés : jusqu'à 5 échanges avec le banc.
import { defOf, statsOf, hpOf, ARCH, ARCHS, RAR, baseCards } from "../tcg/data.js";

export const DECK_N = 20, WMIN = 8, WMAX = 16, COPIES = 2, BENCH = 5, HYPE_MAX = 8, HAND_MAX = 8, RING = 2, TRAPS = 2, TLIMIT = 15, KICK = 2;
export const COST = { N: 1, R: 2, SR: 3, SSR: 4, UR: 5, LR: 6 };
// endurance = somme des stats × 1,5 (mesuré le 25 déc. : sans ça, un tombé durait 4 tours chacun ; avec, 6 à 8)
const END_X = 1.5;
export const TYPES = { Dominator: "Dominateur", Aggressor: "Agressif", Technician: "Technicien", Opportunist: "Opportuniste", Showman: "Showman" };
// cycle des types (celui du TCCCG) : le type qui « bat » frappe ×1,3, l'autre ×0,75
export const typeM = (a, b) => (ARCH[a] && ARCH[a].beats === b ? 1.3 : ARCH[b] && ARCH[b].beats === a ? 0.75 : 1);

// ---------- cartes action : segments (k "s", tout de suite) et coups bas (k "x", posés face cachée, se déclenchent seuls) ----------
export const ACARDS = {
  promo: { k: "s", n: "Promo au micro", c: 1, ic: "🎤", t: "Pioche 2 cartes." },
  pyro: { k: "s", n: "Pyrotechnie", c: 0, ic: "🎆", t: "+1 Hype tout de suite." },
  interview: { k: "s", n: "Interview en coulisses", c: 1, ic: "🎙️", t: "Prends le premier catcheur parmi les 3 cartes du dessus de ton deck." },
  medic: { k: "s", n: "Soins du médecin", c: 2, ic: "🩺", t: "Un de tes catcheurs récupère 40 % de son endurance.", tg: 1 },
  crowd: { k: "s", n: "Le public s’enflamme", c: 2, ic: "📣", t: "Tes catcheurs sur le ring : +50 à la jauge de finisher." },
  tag: { k: "s", n: "Changement de tag", c: 1, ic: "🤝", t: "Un de tes catcheurs retourne dans ta main, toute son endurance récupérée.", tg: 1 },
  contract: { k: "s", n: "Signature de contrat", c: 3, ic: "✍️", t: "Pioche le catcheur le plus cher de ton deck." },
  chair: { k: "x", n: "Chaise en acier", c: 2, ic: "🪑", t: "Quand un catcheur adverse attaque : les dégâts sont divisés par 2.", on: "atk" },
  sand: { k: "x", n: "Poussière dans les yeux", c: 3, ic: "🌪️", t: "Quand un catcheur adverse attaque : l’attaque rate.", on: "atk" },
  rope: { k: "x", n: "Pied sur la corde", c: 2, ic: "🪢", t: "Quand l’adversaire tente un tombé : tu dégages sans payer.", on: "pin" },
  low: { k: "x", n: "Coup bas", c: 2, ic: "🥊", t: "Quand l’adversaire pose un catcheur : il perd 30 % de son endurance.", on: "enter" },
  mgr: { k: "x", n: "Le manager distrait l’arbitre", c: 2, ic: "🕴️", t: "Quand l’adversaire place un finisher : il fait moitié moins de dégâts.", on: "fin" },
  runin: { k: "x", n: "Intervention", c: 4, ic: "🏃", t: "Quand l’adversaire tente un tombé : le tombé est annulé et l’attaquant perd 50 d’endurance.", on: "pin" }
};
export const AIDS = Object.keys(ACARDS);
// styles de jeu (étape 1 « le plan ») : nombre de catcheurs, cartes action conseillées, courbe visée (coût → nombre)
export const PLANS = {
  rush: { n: "Rush", d: "Des catcheurs pas chers pour frapper tout de suite et finir vite.", w: 13, act: { promo: 2, pyro: 2, low: 2, chair: 1 }, curve: { 1: 4, 2: 4, 3: 3, 4: 2 } },
  ctrl: { n: "Contrôle", d: "Beaucoup de coups bas pour casser les attaques, puis de gros catcheurs.", w: 10, act: { chair: 2, sand: 2, rope: 1, runin: 1, medic: 2, promo: 2 }, curve: { 1: 1, 2: 2, 3: 2, 4: 2, 5: 2, 6: 1 } },
  fac: { n: "Faction", d: "Des membres d’un même clan ou d’une même équipe : +15 % quand ils sont ensemble sur le ring.", w: 12, act: { crowd: 2, promo: 2, medic: 1, chair: 1, rope: 1, tag: 1 }, curve: { 1: 3, 2: 3, 3: 3, 4: 2, 5: 1 } },
  bal: { n: "Équilibré", d: "Un peu de tout : des catcheurs à tous les coûts, quelques réponses.", w: 12, act: { promo: 2, medic: 1, crowd: 1, chair: 2, rope: 1, low: 1 }, curve: { 1: 3, 2: 3, 3: 3, 4: 2, 5: 1 } }
};
// adversaires IA : niveau 1 Rookie, 2 Pro, 3 Légende (raretés des cartes, niveau des cartes, IA plus fine)
export const LEVELS = {
  1: { n: "Rookie", rar: ["N", "N", "R", "R", "SR"], lv: [1, 20], pts: 1, gim: 20 },
  2: { n: "Pro", rar: ["R", "R", "SR", "SR", "SSR"], lv: [15, 45], pts: 2, gim: 40 },
  3: { n: "Légende", rar: ["R", "SR", "SSR", "SSR", "UR", "LR"], lv: [30, 80], pts: 3, gim: 70 }
};

// ---------- hasard reproductible (mulberry32) ----------
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const R = M => { const r = rng(M.rs); const v = r(); M.rs = (M.rs + 0x6D2B79F5) >>> 0; return v; };
const shuffle = (M, a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R(M) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const hashStr = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };

// ---------- cartes ----------
export const baseOf = id => String(id || "").split(/[~@#]/)[0];
// carte catcheur d'après une carte TCCCG (c = id, r = rareté de l'exemplaire, lv, st = stats si déjà connues)
export function wCard(c, r, lv, st, iid) {
  const def = defOf(c); if (!def) return null;
  st = st && st.length === 5 ? st : statsOf({ c: c, r: r, lv: lv || 1 }, def);
  const s = st.slice().sort((a, b) => b - a), atk = Math.max(8, Math.round((s[0] + s[1]) / 2 * 1.2));
  return { k: "w", key: "w:" + (iid || c), iid: iid || "", c: c, b: baseOf(c), name: def.name, pic: def.pic || "", ty: def.arch, r: r, lv: lv || 1,
    cost: COST[r] || 1, atk: atk, end: Math.round(hpOf(st) * END_X), st: st.join(","), fn: (def.fin && def.fin.n) || "Finisher", gs: ((def.gs || {}).cur || []).slice(0, 6) };
}
export const aCard = a => (ACARDS[a] ? { k: ACARDS[a].k, key: "a:" + a, a: a, name: ACARDS[a].n, cost: ACARDS[a].c, ic: ACARDS[a].ic, t: ACARDS[a].t } : null);
// entrée enregistrée → carte : { i: iid } (exemplaire du joueur), { c, r, lv, st } (copie figée d'un deck de membre / IA), { a } (action)
export function cardOf(e, cards) {
  if (!e) return null;
  if (e.a) return aCard(e.a);
  if (e.i && cards) { const x = cards[e.i]; return x ? wCard(x.c, x.r, x.lv, statsOfInst(x), e.i) : null; }
  if (e.c) return wCard(e.c, e.r || "N", e.lv || 1, e.st ? String(e.st).split(",").map(Number) : null, e.i || "");
  return null;
}
function statsOfInst(x) { const def = defOf(x.c); return def ? statsOf(x, def) : null; }
// copie figée d'une carte (pour que les autres membres jouent contre ce deck)
export const snap = w => (w.k === "w" ? { i: w.iid || "", c: w.c, r: w.r, lv: w.lv, st: w.st } : { a: w.a });

// ---------- vérification d'un deck (étapes 2, 3, 5) ----------
export function checkDeck(list, bench) {
  bench = bench || [];
  const W = list.filter(x => x && x.k === "w"), out = [], cnt = {}, cost = {};
  [...list, ...bench].forEach(x => { if (!x) return; const k = x.k === "w" ? "w:" + x.b : x.key; cnt[k] = (cnt[k] || 0) + 1; });
  list.forEach(x => { if (x) cost[x.cost] = (cost[x.cost] || 0) + 1; });
  if (list.length !== DECK_N) out.push(list.length < DECK_N ? "Il manque " + (DECK_N - list.length) + " carte" + (DECK_N - list.length > 1 ? "s" : "") + " (20 au total)." : "Trop de cartes : " + list.length + " pour 20.");
  if (W.length < WMIN) out.push("Au moins " + WMIN + " catcheurs (tu en as " + W.length + ").");
  if (W.length > WMAX) out.push(WMAX + " catcheurs au plus (tu en as " + W.length + ").");
  if (bench.length > BENCH) out.push("Le banc a " + BENCH + " cartes au plus.");
  Object.keys(cnt).forEach(k => { if (cnt[k] > COPIES) { const x = [...list, ...bench].find(y => y && (y.k === "w" ? "w:" + y.b : y.key) === k); out.push((x ? x.name : k) + " : " + COPIES + " exemplaires au plus (deck + banc)."); } });
  const keys = new Set(); [...list, ...bench].forEach(x => { if (x && x.k === "w" && x.iid) { if (keys.has(x.iid)) out.push(x.name + " : le même exemplaire est mis deux fois."); keys.add(x.iid); } });
  const avg = list.length ? list.reduce((a, x) => a + (x ? x.cost : 0), 0) / list.length : 0, low = W.filter(x => x.cost <= 2).length;
  const warn = [];
  if (W.length >= WMIN && low < 3) warn.push("Peu de catcheurs à 1 ou 2 de Hype : tu risques de ne rien poser au début.");
  if (avg > 3.2) warn.push("Deck cher (coût moyen " + avg.toFixed(1).replace(".", ",") + ") : il démarre lentement.");
  if (!list.some(x => x && x.k === "x")) warn.push("Aucun coup bas : rien pour répondre à l’adversaire.");
  return { ok: !out.length, err: out, warn: warn, w: W.length, s: list.filter(x => x && x.k === "s").length, x: list.filter(x => x && x.k === "x").length, cost: cost, avg: avg };
}
// type principal d'un deck : le plus représenté chez les catcheurs (pondéré par le coût)
export function mainType(list) { const t = {}; list.forEach(x => { if (x && x.k === "w") t[x.ty] = (t[x.ty] || 0) + x.cost; }); return Object.keys(t).sort((a, b) => t[b] - t[a])[0] || ""; }

// ---------- deck conseillé (bouton « Deck conseillé » et decks de l'IA) ----------
// pool = cartes catcheurs possibles (avec iid pour le joueur) ; renvoie { list, bench, why }
export function suggest(pool, plan, ty, seed) {
  const P = PLANS[plan] || PLANS.bal, val = w => (w.atk * 2 + w.end / 3) / (0.6 + w.cost * 0.4) + (w.ty === ty ? 14 : 0), r = rng(seed || 1);
  let L = pool.filter(Boolean).map(w => ({ w: w, v: val(w) + r() * 3 }));
  // Faction : on part du clan le plus fourni
  let gBest = "";
  if (plan === "fac") { const g = {}; pool.forEach(w => (w.gs || []).forEach(id => { g[id] = (g[id] || 0) + 1; })); gBest = Object.keys(g).sort((a, b) => g[b] - g[a])[0] || ""; if (gBest) L.forEach(o => { if ((o.w.gs || []).indexOf(gBest) >= 0) o.v += 40; }); }
  L.sort((a, b) => b.v - a.v);
  const pick = [], used = {}, take = o => { const k = o.w.b; if ((used[k] || 0) >= COPIES || pick.indexOf(o) >= 0) return false; used[k] = (used[k] || 0) + 1; pick.push(o); return true; };
  Object.keys(P.curve).forEach(c => { let n = P.curve[c]; L.filter(o => o.w.cost === +c).forEach(o => { if (n > 0 && take(o)) n--; }); });
  L.forEach(o => { if (pick.length < P.w) take(o); });
  const W = pick.slice(0, P.w).map(o => o.w), list = W.slice();
  Object.keys(P.act).forEach(a => { for (let i = 0; i < P.act[a]; i++) list.push(aCard(a)); });
  // pas assez de catcheurs : on complète avec des promos et des chaises
  const fill = ["promo", "chair", "medic", "pyro", "rope", "low", "crowd", "sand"]; let fi = 0;
  while (list.length < DECK_N && fi < 40) { const a = fill[fi % fill.length]; if (list.filter(x => x.a === a).length < COPIES) list.push(aCard(a)); fi++; }
  const rest = L.filter(o => pick.indexOf(o) < 0).map(o => o.w), bench = [];
  const usedB = {}; W.forEach(w => { usedB[w.b] = (usedB[w.b] || 0) + 1; });
  rest.forEach(w => { if (bench.length < 3 && (usedB[w.b] || 0) < COPIES) { bench.push(w); usedB[w.b] = (usedB[w.b] || 0) + 1; } });
  ["sand", "runin"].forEach(a => { if (bench.length < BENCH && list.filter(x => x.a === a).length < COPIES) bench.push(aCard(a)); });
  const cs = W.reduce((o, w) => (o[w.cost] = (o[w.cost] || 0) + 1, o), {});
  const why = "Plan " + P.n + " : " + P.d + " " + W.length + " catcheurs (" + Object.keys(cs).sort().map(c => cs[c] + " à " + c + " Hype").join(", ") + ")" +
    (ty ? ", surtout des " + TYPES[ty] + "s" : "") + (gBest ? ", autour d’un même clan" : "") + ", et " + (list.length - W.length) + " segments et coups bas pour piocher et répondre.";
  return { list: list.slice(0, DECK_N), bench: bench, why: why };
}
// deck de l'IA (niveau 1 à 3) : catcheurs tirés dans toute la base, plan et type au hasard (reproductible)
export function aiDeck(level, seed) {
  const L = LEVELS[level] || LEVELS[1], r = rng(seed), plan = Object.keys(PLANS)[Math.floor(r() * 4)], ty = ARCHS[Math.floor(r() * ARCHS.length)];
  const B = baseCards().filter(c => c.pic && !c.custom && !c.sup && RAR.indexOf(c.r) >= 0), pool = [];
  for (let i = 0; i < 120 && B.length; i++) {
    const c = B[Math.floor(r() * B.length)], rr = L.rar[Math.floor(r() * L.rar.length)], lv = L.lv[0] + Math.floor(r() * (L.lv[1] - L.lv[0] + 1));
    if (RAR.indexOf(rr) < RAR.indexOf(c.r)) continue;
    const w = wCard(c.id, rr, lv); if (w) pool.push(w);
  }
  const s = suggest(pool, plan, ty, seed);
  return { list: s.list, bench: s.bench, plan: plan, ty: ty };
}

// ---------- partie ----------
let UID = 0;
const inst = (M, p) => Object.assign({}, p, { uid: "u" + (M.uid = (M.uid || 0) + 1) + "_" + (UID++) });
function side(o) { return { name: o.name, ai: !!o.ai, list: o.list.map(x => Object.assign({}, x)), bench: (o.bench || []).map(x => Object.assign({}, x)), deck: [], hand: [], ring: [null, null], traps: [], hype: 0, turns: 0, out: 0, swaps: 0 }; }
export function newMatch(o) {
  const M = { v: 1, rs: (o.seed >>> 0) || 1, lv: o.lv || 1, opp: o.opp || "", fall: 0, score: [0, 0], draws: 0, act: 0, first: 0, phase: "play", over: -1, pend: null, log: [], fx: null, fxn: 0, P: [side(o.me), side(o.foe)] };
  M.first = R(M) < 0.5 ? 0 : 1;
  startFall(M);
  return M;
}
export const log = (M, s, t) => { M.log.push({ s: s, t: t }); if (M.log.length > 80) M.log.splice(0, M.log.length - 80); };
const fx = (M, o) => { M.fxn++; M.fx = Object.assign({ n: M.fxn }, o); };
export function startFall(M) {
  M.fall++; M.phase = "play"; M.pend = null;
  M.P.forEach(s => { s.deck = shuffle(M, s.list.map(p => inst(M, p))); s.hand = s.deck.splice(0, 5); s.ring = [null, null]; s.traps = []; s.hype = 0; s.turns = 0; s.out = 0; s.swaps = 0; });
  M.act = M.first;
  log(M, -1, "Tombé " + M.fall + " : " + M.P[M.act].name + " commence.");
  beginTurn(M, true);
}
function draw(M, s, n) {
  const S = M.P[s];
  for (let i = 0; i < n; i++) { const c = S.deck.shift(); if (!c) break; if (S.hand.length >= HAND_MAX) { log(M, s, c.name + " est défaussée (main pleine)."); continue; } S.hand.push(c); }
}
function beginTurn(M, first) {
  const S = M.P[M.act]; S.turns++;
  S.hype = Math.min(HYPE_MAX, S.turns);
  if (!(first && S.turns === 1)) draw(M, M.act, 1);
  S.ring.forEach(w => { if (w) { w.att = false; w.sick = false; } });
}
export const foeOf = s => 1 - s;
export function canPlay(M, s, hi) {
  if (M.phase !== "play" || M.act !== s || M.pend) return "Ce n’est pas ton tour.";
  const S = M.P[s], c = S.hand[hi]; if (!c) return "Carte introuvable.";
  if (c.cost > S.hype) return "Pas assez de Hype (" + c.cost + " pour " + S.hype + ").";
  if (c.k === "w" && S.ring.every(Boolean)) return "Le ring est plein : 2 catcheurs au plus.";
  if (c.k === "x" && S.traps.length >= TRAPS) return "2 coups bas posés au plus.";
  if (c.k === "s" && ACARDS[c.a].tg && !S.ring.some(Boolean)) return "Il faut un de tes catcheurs sur le ring.";
  return "";
}
// tg = case du ring visée (Soins, Changement de tag)
export function play(M, s, hi, tg) {
  const why = canPlay(M, s, hi); if (why) return why;
  const S = M.P[s], c = S.hand.splice(hi, 1)[0];
  S.hype -= c.cost;
  if (c.k === "w") {
    const slot = S.ring[0] ? 1 : 0, w = Object.assign(c, { endMax: c.end, fin: 0, att: false, sick: true, kicked: false });
    S.ring[slot] = w; S.out = 0;
    log(M, s, w.name + " monte sur le ring !"); fx(M, { k: "enter", s: s, ri: slot });
    const t = trap(M, foeOf(s), "enter");
    if (t) { const d = Math.round(w.endMax * 0.3); w.end = Math.max(1, w.end - d); log(M, foeOf(s), "🥊 Coup bas ! " + w.name + " perd " + d + " d’endurance."); fx(M, { k: "hit", s: s, ri: slot, d: d, trap: t.a }); }
    return "";
  }
  if (c.k === "x") { S.traps.push(c); log(M, s, "Une carte est posée face cachée."); return ""; }
  const A = c.a;
  if (A === "promo") { draw(M, s, 2); log(M, s, "🎤 Promo au micro : 2 cartes piochées."); }
  else if (A === "pyro") { S.hype = Math.min(HYPE_MAX + 2, S.hype + 1); log(M, s, "🎆 Pyrotechnie : +1 Hype."); }
  else if (A === "interview") { const top = S.deck.slice(0, 3), i = top.findIndex(x => x.k === "w"); if (i >= 0) { const w = S.deck.splice(i, 1)[0]; S.hand.push(w); log(M, s, "🎙️ Interview : " + w.name + " rejoint la main."); } else log(M, s, "🎙️ Interview : aucun catcheur sur le dessus du deck."); }
  else if (A === "contract") { let bi = -1; S.deck.forEach((x, i) => { if (x.k === "w" && (bi < 0 || x.cost > S.deck[bi].cost)) bi = i; }); if (bi >= 0) { const w = S.deck.splice(bi, 1)[0]; S.hand.push(w); log(M, s, "✍️ Contrat signé : " + w.name + " arrive."); } else log(M, s, "✍️ Plus de catcheur dans le deck."); }
  else if (A === "crowd") { S.ring.forEach(w => { if (w) w.fin = Math.min(100, w.fin + 50); }); log(M, s, "📣 Le public s’enflamme : jauges de finisher +50."); }
  else if (A === "medic" || A === "tag") {
    let ri = tg != null && S.ring[tg] ? tg : S.ring[0] ? 0 : 1; const w = S.ring[ri];
    if (A === "medic") { const h = Math.round(w.endMax * 0.4); w.end = Math.min(w.endMax, w.end + h); log(M, s, "🩺 " + w.name + " récupère " + h + " d’endurance."); fx(M, { k: "heal", s: s, ri: ri, d: h }); }
    else { S.ring[ri] = null; const back = Object.assign({}, w, { end: w.endMax }); ["endMax", "fin", "att", "sick", "kicked"].forEach(k => delete back[k]); S.hand.push(back); log(M, s, "🤝 " + w.name + " sort du ring et récupère."); }
  }
  return "";
}
// coup bas de la défense pour un événement (le 1er qui correspond)
function trap(M, s, on, pref) {
  const S = M.P[s]; let i = -1;
  (pref || []).some(a => (i = S.traps.findIndex(t => t.a === a)) >= 0);
  if (i < 0) i = S.traps.findIndex(t => ACARDS[t.a].on === on);
  if (i < 0) return null;
  return S.traps.splice(i, 1)[0];
}
export function canAttack(M, s, ri) {
  if (M.phase !== "play" || M.act !== s || M.pend) return "Ce n’est pas ton tour.";
  const w = M.P[s].ring[ri]; if (!w) return "Pas de catcheur ici.";
  if (w.sick) return w.name + " vient d’entrer : il frappera au prochain tour.";
  if (w.att) return w.name + " a déjà frappé ce tour.";
  return "";
}
export const synergy = (S, w) => S.ring.some(o => o && o !== w && (o.gs || []).some(g => (w.gs || []).indexOf(g) >= 0));
export function dmgOf(M, s, w, t, finisher) { return Math.round(w.atk * typeM(w.ty, t.ty) * (synergy(M.P[s], w) ? 1.15 : 1) * (finisher ? 2 : 1)); }
// ti = case adverse ; -1 = ring adverse vide (décompte)
export function attack(M, s, ri, ti) {
  const why = canAttack(M, s, ri); if (why) return why;
  const S = M.P[s], f = foeOf(s), F = M.P[f], w = S.ring[ri];
  if (ti < 0 || !F.ring[ti]) {
    if (F.ring.some(Boolean)) return "Choisis un catcheur adverse.";
    // le décompte avance d'un seul cran par tour (mesuré : sinon un deck cher perdait par décompte avant d'avoir posé un catcheur)
    if (F.outT === S.turns + "|" + M.fall) return "Le décompte a déjà avancé ce tour.";
    w.att = true; F.out++; F.outT = S.turns + "|" + M.fall;
    log(M, s, w.name + " frappe dehors : décompte " + ["", "3…", "6…", "10 !"][Math.min(3, F.out)]); fx(M, { k: "out", s: f, n: F.out });
    if (F.out >= 3) { log(M, s, "Décompte à l’extérieur : " + w.name + " gagne le tombé !"); winFall(M, s); }
    return "";
  }
  const t = F.ring[ti], fin = w.fin >= 100;
  w.att = true;
  let d = dmgOf(M, s, w, t, fin) * (0.9 + R(M) * 0.2);
  if (fin) { w.fin = 0; log(M, s, "💥 FINISHER ! " + w.name + " place son " + w.fn + "."); }
  let tr = null;
  if (fin) tr = trap(M, f, "fin");
  if (tr) { d *= 0.5; log(M, f, "🕴️ Le manager distrait l’arbitre : finisher amorti."); }
  else { tr = trap(M, f, "atk", ["sand", "chair"]); if (tr && tr.a === "sand") d = 0; if (tr && tr.a === "chair") d *= 0.5; if (tr) log(M, f, tr.a === "sand" ? "🌪️ Poussière dans les yeux : l’attaque rate !" : "🪑 Chaise en acier : dégâts divisés par 2."); }
  d = Math.round(d);
  if (!fin) w.fin = Math.min(100, w.fin + 35);
  if (d > 0) { t.end = Math.max(0, t.end - d); t.fin = Math.min(100, t.fin + 20); }
  if (d > 0 && !fin) log(M, s, w.name + " frappe " + t.name + " : −" + d + (typeM(w.ty, t.ty) > 1 ? " (avantage de type)" : typeM(w.ty, t.ty) < 1 ? " (désavantage de type)" : "") + ".");
  else if (d > 0) log(M, s, t.name + " encaisse −" + d + ".");
  fx(M, { k: fin ? "fin" : "hit", s: f, ri: ti, d: d, by: ri, trap: tr ? tr.a : "" });
  if (t.end <= 0) pinTry(M, s, ri, ti);
  return "";
}
function pinTry(M, s, ri, ti) {
  const f = foeOf(s), F = M.P[f], t = F.ring[ti], w = M.P[s].ring[ri];
  log(M, s, "Tombé sur " + t.name + " : 1… 2…");
  const tr = trap(M, f, "pin", ["rope", "runin"]);
  if (tr && tr.a === "rope") { t.end = Math.ceil(t.endMax * 0.2); log(M, f, "🪢 Pied sur la corde ! " + t.name + " dégage."); fx(M, { k: "kick", s: f, ri: ti }); return; }
  if (tr && tr.a === "runin") { t.end = Math.ceil(t.endMax * 0.2); if (w) w.end = Math.max(1, w.end - 50); log(M, f, "🏃 Intervention ! Le tombé est annulé, " + (w ? w.name : "l’attaquant") + " perd 50 d’endurance."); fx(M, { k: "kick", s: f, ri: ti }); return; }
  if (!t.kicked && F.hype >= KICK) {
    if (F.ai) { kick(M, f, ti, true); return; }
    M.pend = { k: "kick", s: f, ri: ti, by: s }; M.phase = "pend"; return;
  }
  pinned(M, s, f, ti);
}
function kick(M, f, ti, yes) {
  const F = M.P[f], t = F.ring[ti];
  if (yes && t && !t.kicked && F.hype >= KICK) { F.hype -= KICK; t.kicked = true; t.end = Math.ceil(t.endMax * 0.2); log(M, f, t.name + " dégage à 2 ! (−2 Hype)"); fx(M, { k: "kick", s: f, ri: ti }); return true; }
  return false;
}
// réponse du joueur à « Dégager ? »
export function answerKick(M, yes) {
  const p = M.pend; if (!p || p.k !== "kick") return;
  M.pend = null; M.phase = "play";
  if (!kick(M, p.s, p.ri, yes)) pinned(M, p.by, p.s, p.ri);
}
function pinned(M, s, f, ti) {
  const t = M.P[f].ring[ti];
  log(M, s, "3 ! " + M.P[s].name + " gagne le tombé sur " + (t ? t.name : "") + ".");
  fx(M, { k: "pin", s: f, ri: ti });
  winFall(M, s);
}
function winFall(M, s) {
  M.score[s]++; M.first = foeOf(s); M.pend = null;
  if (M.score[s] >= 2) { M.over = s; M.phase = "end"; log(M, -1, M.P[s].name + " gagne le match " + M.score[s] + "–" + M.score[foeOf(s)] + " !"); return; }
  M.phase = "between"; M.P.forEach(x => { x.swaps = 0; });
}
// tombé nul (limite de temps sans vainqueur) : on rejoue ; 5 tombés au plus
function drawFall(M) {
  M.draws++; log(M, -1, "Limite de temps : égalité, le tombé est rejoué.");
  if (M.fall >= 5) { M.over = M.score[0] === M.score[1] ? 2 : M.score[0] > M.score[1] ? 0 : 1; M.phase = "end"; log(M, -1, M.over === 2 ? "Match nul." : M.P[M.over].name + " gagne aux points."); return; }
  M.phase = "between";
}
export function endTurn(M) {
  if (M.phase !== "play" || M.pend) return;
  // limite de temps : 15 tours chacun → le plus d'endurance (en %) sur le ring gagne le tombé
  if (M.P[0].turns >= TLIMIT && M.P[1].turns >= TLIMIT) {
    const pc = S => S.ring.reduce((a, w) => a + (w ? w.end / w.endMax : 0), 0), a = pc(M.P[0]), b = pc(M.P[1]);
    if (Math.abs(a - b) < 0.01) return drawFall(M);
    const w = a > b ? 0 : 1; log(M, -1, "Limite de temps ! " + M.P[w].name + " a plus d’endurance : il gagne le tombé."); return winFall(M, w);
  }
  M.act = foeOf(M.act); beginTurn(M, false);
}
// entre deux tombés : échanger une carte du deck avec une carte du banc (5 échanges au plus)
export function swap(M, s, li, bi) {
  const S = M.P[s]; if (M.phase !== "between") return "Les échanges se font entre deux tombés.";
  if (S.swaps >= BENCH) return "5 échanges au plus.";
  const a = S.list[li], b = S.bench[bi]; if (!a || !b) return "Carte introuvable.";
  const L = S.list.slice(); L[li] = b; const Bn = S.bench.slice(); Bn[bi] = a;
  const ck = checkDeck(L, Bn); if (ck.w < WMIN || ck.w > WMAX) return ck.err.find(t => /catcheurs/.test(t)) || "Échange impossible.";
  S.list = L; S.bench = Bn; S.swaps++; return "";
}
export function nextFall(M) { if (M.phase !== "between") return; if (M.P[1].ai) aiSwap(M, 1); startFall(M); }
export function forfeit(M, s) { if (M.over >= 0) return; M.over = foeOf(s); M.phase = "end"; M.forfeit = s; log(M, s, M.P[s].name + " abandonne."); }

// ---------- IA : une action à la fois (null = fin de son tour) ----------
export function aiStep(M) {
  const s = M.act, S = M.P[s], F = M.P[foeOf(s)];
  if (M.phase !== "play" || M.pend || M.over >= 0) return null;
  const smart = M.lv >= 2 || !S.ai, hand = S.hand, can = i => !canPlay(M, s, i);
  const low = S.ring.findIndex(w => w && w.end / w.endMax < 0.45);
  // 1. Pyrotechnie si elle permet de poser un catcheur de plus
  const pi = hand.findIndex((c, i) => c.a === "pyro" && can(i));
  if (pi >= 0 && hand.some(c => c.k === "w" && c.cost === S.hype + 1) && S.ring.some(x => !x)) { play(M, s, pi); return "pyro"; }
  // 2. Soins si un catcheur est en danger
  const mi = hand.findIndex((c, i) => c.a === "medic" && can(i));
  if (mi >= 0 && low >= 0) { play(M, s, mi, low); return "medic"; }
  // 3. poser le meilleur catcheur possible (avantage de type contre le ring adverse)
  if (S.ring.some(x => !x)) {
    let best = -1, bv = -1;
    hand.forEach((c, i) => { if (c.k !== "w" || !can(i)) return; let v = c.cost * 10 + c.atk / 10; if (smart) F.ring.forEach(t => { if (t) v += (typeM(c.ty, t.ty) - 1) * 30; }); if (v > bv) { bv = v; best = i; } });
    if (best >= 0) { play(M, s, best); return "w"; }
  }
  // 4. segments utiles
  const seg = (a, ok) => { const i = hand.findIndex((c, j) => c.a === a && can(j)); if (i >= 0 && ok) { play(M, s, i); return true; } return false; };
  if (seg("crowd", S.ring.some(w => w && w.fin >= 40 && !w.sick))) return "crowd";
  if (seg("interview", !hand.some(c => c.k === "w"))) return "interview";
  if (seg("contract", !hand.some(c => c.k === "w"))) return "contract";
  if (seg("promo", hand.length <= 4)) return "promo";
  // 5. attaques
  for (let ri = 0; ri < RING; ri++) {
    if (canAttack(M, s, ri)) continue;
    const w = S.ring[ri];
    if (!F.ring.some(Boolean)) { if (!attack(M, s, ri, -1)) return "atk"; continue; }
    let ti = -1, tv = -1e9;
    F.ring.forEach((t, j) => { if (!t) return; const d = dmgOf(M, s, w, t, w.fin >= 100); let v = smart ? (d >= t.end ? 1000 + t.cost * 10 : d - t.end / 4 + (typeM(w.ty, t.ty) - 1) * 40) : R(M) * 10; if (v > tv) { tv = v; ti = j; } });
    if (ti >= 0) { attack(M, s, ri, ti); return "atk"; }
  }
  // 6. coups bas avec la Hype qui reste (en gardant 2 pour dégager si un catcheur est fragile)
  const keep = smart && low >= 0 ? KICK : 0;
  const xi = hand.findIndex((c, i) => c.k === "x" && can(i) && S.hype - c.cost >= keep);
  if (xi >= 0) { play(M, s, xi); return "x"; }
  if (seg("promo", S.hype - 1 >= keep)) return "promo";
  return null;
}
// entre deux tombés, l'IA fait entrer ses meilleures cartes du banc (un catcheur plus fort contre le type adverse)
function aiSwap(M, s) {
  const S = M.P[s], ty = mainType(M.P[foeOf(s)].list);
  S.bench.forEach((b, bi) => {
    if (b.k !== "w") return;
    const li = S.list.findIndex(x => x.k === "w" && x.cost === b.cost && typeM(x.ty, ty) < typeM(b.ty, ty));
    if (li >= 0) swap(M, s, li, bi);
  });
}
// partie entière jouée par l'IA des deux côtés (tests, mesures d'équilibrage)
export function autoPlay(M, maxSteps) {
  let n = 0;
  while (M.over < 0 && n++ < (maxSteps || 5000)) {
    if (M.phase === "between") { nextFall(M); continue; }
    if (M.phase === "pend") { answerKick(M, true); continue; }
    if (!aiStep(M)) endTurn(M);
  }
  return M;
}
