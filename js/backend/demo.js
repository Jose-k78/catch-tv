// Backend « mode démo » : même interface que firebase.js, mais tout reste
// dans le navigateur (localStorage). Les onglets ouverts se synchronisent entre eux.
import { feudNext } from "../feud.js";
const KEY = "ctv.demo.db";
const SKEY = "ctv.demo.uid";
const EMPTY = () => ({ accounts: {}, users: {}, history: {}, images: {}, room: [], dms: {}, msgs: {}, reads: {}, admin: "", friends: {}, feuds: {}, blocks: {}, reports: [], followed: [], wcomments: {}, notifs: {}, activity: {}, areplies: {}, polls: {}, pollvotes: {}, picks: {}, ideas: {}, banners: {}, slammy: {}, wimages: {}, hof: {}, push: {}, annonces: {} });

let DB = EMPTY();
const subs = new Set();
const authSubs = new Set();
let bc = null;

function load() { try { return Object.assign(EMPTY(), JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) { return EMPTY(); } }
function notify() { subs.forEach(f => { try { f(); } catch (e) { console.error(e); } }); }
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(DB)); }
  catch (e) { DB = load(); throw { code: "demo/quota" }; }
  if (bc) bc.postMessage("x");
  notify();
}
function watch(fn) { subs.add(fn); Promise.resolve().then(fn); return () => subs.delete(fn); }
const clone = o => JSON.parse(JSON.stringify(o));
const uidGen = () => "demo" + Math.random().toString(36).slice(2, 12);

export async function init() {
  DB = load();
  try { bc = new BroadcastChannel("ctv-demo"); bc.onmessage = () => { DB = load(); notify(); authSubs.forEach(f => f(current())); }; } catch (e) {}
  window.addEventListener("storage", e => { if (e.key === KEY) { DB = load(); notify(); } });
}
export const isDemo = true;
export function demoAdmin() { return DB.admin; }

async function hash(s) {
  if (window.crypto && crypto.subtle) {
    const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("ctv:" + s));
    return Array.from(new Uint8Array(b)).map(x => x.toString(16).padStart(2, "0")).join("");
  }
  let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return "x" + h;
}
function sess() { try { return sessionStorage.getItem(SKEY); } catch (e) { return null; } }
function setSess(v) { try { if (v) sessionStorage.setItem(SKEY, v); else sessionStorage.removeItem(SKEY); } catch (e) {} }
function current() {
  const uid = sess(); if (!uid) return null;
  const acc = Object.values(DB.accounts).find(a => a.uid === uid);
  return acc ? { uid: acc.uid, email: acc.email, providers: ["password"] } : null;
}
function fireAuth() { const u = current(); authSubs.forEach(f => f(u)); }
export function onAuth(cb) { authSubs.add(cb); Promise.resolve().then(() => cb(current())); return () => authSubs.delete(cb); }

export async function signUp(email, password, pseudo) {
  const k = email.toLowerCase();
  if (DB.accounts[k]) throw { code: "auth/email-already-in-use" };
  if (password.length < 6) throw { code: "auth/weak-password" };
  const uid = uidGen();
  DB.accounts[k] = { uid: uid, email: email, pass: await hash(password) };
  const p = String(pseudo || "Fan de catch").slice(0, 30);
  DB.users[uid] = { pseudo: p, pseudoLower: p.toLowerCase(), bio: "", favShow: "", favWrestler: "", favWrestlerF: "", photo: "", createdAt: Date.now() };
  if (!DB.admin) DB.admin = uid;
  save(); setSess(uid); fireAuth();
}
export async function signIn(email, password) {
  const a = DB.accounts[email.toLowerCase()];
  if (!a || a.pass !== await hash(password)) throw { code: "auth/invalid-credential" };
  setSess(a.uid); fireAuth();
}
export async function signInGoogle() { throw { code: "demo/google" }; }
export const googleAvailable = false;
export async function signOut() { setSess(null); fireAuth(); }
export async function resetPassword() { throw { code: "demo/reset" }; }
export async function changePassword(current, next) {
  const u = current_(); const a = DB.accounts[u.email.toLowerCase()];
  if (a.pass !== await hash(current)) throw { code: "auth/invalid-credential" };
  if (next.length < 6) throw { code: "auth/weak-password" };
  a.pass = await hash(next); save();
}
export async function changeEmail(newEmail, current) {
  const u = current_(); const k = u.email.toLowerCase(); const a = DB.accounts[k];
  if (a.pass !== await hash(current)) throw { code: "auth/invalid-credential" };
  if (DB.accounts[newEmail.toLowerCase()]) throw { code: "auth/email-already-in-use" };
  delete DB.accounts[k]; a.email = newEmail; DB.accounts[newEmail.toLowerCase()] = a; save(); fireAuth();
  return "done";
}
export async function deleteAccount(password) {
  const u = current_(), k = u.email.toLowerCase(), a = DB.accounts[k], uid = u.uid;
  if (a.pass !== await hash(password || "")) throw { code: "auth/invalid-credential" };
  delete DB.accounts[k]; delete DB.users[uid]; delete DB.history[uid]; delete DB.blocks[uid]; delete DB.reads[uid]; delete DB.notifs[uid];
  Object.keys(DB.friends).forEach(id => { if (DB.friends[id].members.indexOf(uid) >= 0) delete DB.friends[id]; });
  Object.keys(DB.feuds).forEach(id => { if (DB.feuds[id].members.indexOf(uid) >= 0) delete DB.feuds[id]; });
  Object.keys(DB.wcomments).forEach(id => { const c = DB.wcomments[id]; if (c.uid === uid) delete DB.wcomments[id]; else c.likes = c.likes.filter(x => x !== uid); });
  Object.keys(DB.activity).forEach(id => { if (DB.activity[id].uid === uid) delete DB.activity[id]; });
  delete DB.banners[uid]; delete DB.push[uid];
  ["areplies", "pollvotes", "picks", "ideas", "wimages", "slammy"].forEach(c => Object.keys(DB[c] || {}).forEach(id => { if (DB[c][id].uid === uid) delete DB[c][id]; }));
  Object.keys(DB.ideas || {}).forEach(id => { DB.ideas[id].votes = (DB.ideas[id].votes || []).filter(x => x !== uid); });
  DB.room = DB.room.filter(m => m.uid !== uid);
  Object.keys(DB.msgs).forEach(c => { DB.msgs[c] = DB.msgs[c].filter(m => m.uid !== uid); });
  if (DB.admin === uid) DB.admin = "";
  save(); setSess(null); fireAuth();
}
function current_() { const u = current(); if (!u) throw { code: "auth/no-user" }; return u; }

export function watchUser(uid, cb) { return watch(() => { const u = DB.users[uid]; cb(u ? Object.assign(clone(u), { uid: uid }) : null); }); }
export async function saveProfile(uid, patch) {
  const p = Object.assign({}, patch); if (p.pseudo != null) p.pseudoLower = p.pseudo.toLowerCase();
  DB.users[uid] = Object.assign(DB.users[uid] || {}, p); save();
}
export async function listUsers() { return Object.keys(DB.users).map(uid => Object.assign(clone(DB.users[uid]), { uid: uid })).sort((a, b) => a.pseudoLower.localeCompare(b.pseudoLower)); }

export function watchHistory(uid, cb) { return watch(() => { const h = DB.history[uid] || {}; cb(Object.keys(h).map(id => Object.assign(clone(h[id]), { id: id }))); }); }
export async function setSeen(uid, id, item) {
  DB.history[uid] = DB.history[uid] || {};
  DB.history[uid][id] = { title: item.title, k: item.k, show: item.show || "", d: item.d || "", rating: item.rating || 0, comment: item.comment || "", seenAt: Date.now() }; save();
}
export async function unsetSeen(uid, id) { if (DB.history[uid]) { delete DB.history[uid][id]; save(); } }

export function watchImages(cb) { return watch(() => cb(clone(DB.images))); }
export async function setImage(id, src) { DB.images[id] = src; save(); }
export async function removeImage(id) { delete DB.images[id]; save(); }

export function watchRoom(cb) { return watch(() => cb(clone(DB.room.slice(-60)))); }
const msgDoc = (uid, text, extra) => Object.assign({ id: uidGen(), uid: uid, text: text, at: Date.now() }, extra && extra.img ? { img: extra.img } : {}, extra && extra.gif ? { gif: extra.gif } : {}, extra && extra.card ? { card: clone(extra.card) } : {});
export async function sendRoom(uid, text, extra) { DB.room.push(msgDoc(uid, text, extra)); DB.room = DB.room.slice(-200); save(); }
export function watchConvs(uid, cb) {
  return watch(() => cb(Object.keys(DB.dms).map(id => Object.assign(clone(DB.dms[id]), { id: id }))
    .filter(c => c.members.indexOf(uid) >= 0).sort((a, b) => b.updatedAt - a.updatedAt)));
}
export async function openDM(me, other) {
  const members = [me, other].sort(), id = members.join("_");
  if (!DB.dms[id]) { const unread = {}; unread[members[0]] = 0; unread[members[1]] = 0; DB.dms[id] = { members: members, last: null, unread: unread, updatedAt: Date.now() }; save(); }
  return id;
}
export function watchMessages(convId, cb) { return watch(() => cb(clone((DB.msgs[convId] || []).slice(-100)))); }
export async function sendDM(convId, uid, other, text, extra) {
  const m = msgDoc(uid, text, extra), now = m.at;
  (DB.msgs[convId] = DB.msgs[convId] || []).push(m);
  const c = DB.dms[convId]; c.last = { text: text ? text.slice(0, 140) : extra && extra.card ? (extra.card.sp ? "🙈 Spoiler partagé" : "📎 " + String(extra.card.t || "").slice(0, 120)) : (extra && extra.gif ? "GIF" : "📷 Photo"), uid: uid, at: now }; c.updatedAt = now; c.unread[other] = (c.unread[other] || 0) + 1; save();
}
export async function markDMRead(convId, uid, seen) {
  const c = DB.dms[convId]; if (!c) return;
  if (c.unread[uid]) c.unread[uid] = 0;
  if (seen) { c.seen = c.seen || {}; c.seen[uid] = Date.now(); }
  save();
}
export async function setConvStyle(convId, patch) {
  const c = DB.dms[convId]; if (!c) return;
  if (patch.theme != null) c.theme = String(patch.theme).slice(0, 20);
  if (patch.emoji != null) c.emoji = String(patch.emoji).slice(0, 16);
  if (patch.nicks) { c.nicks = c.nicks || {}; Object.keys(patch.nicks).forEach(u => { c.nicks[u] = String(patch.nicks[u] || "").slice(0, 30); }); }
  save();
}
export async function setChatPref(uid, convId, patch) {
  const r = DB.reads[uid] = DB.reads[uid] || {}; r.cp = r.cp || {};
  r.cp[convId] = Object.assign(r.cp[convId] || {}, patch); save();
}
export async function setReadReceipts(uid, on) { const r = DB.reads[uid] = DB.reads[uid] || {}; r.rrOff = !on; save(); }
export function watchReads(uid, cb) { return watch(() => cb(clone(DB.reads[uid] || {}))); }
export async function markRoomRead(uid) { DB.reads[uid] = Object.assign(DB.reads[uid] || {}, { general: Date.now() }); save(); }
export async function ensureProfile() {}

// ---- Modération des messages ----
export async function deleteRoomMsg(id) { DB.room = DB.room.filter(m => m.id !== id); save(); }
export async function deleteDM(convId, id) { DB.msgs[convId] = (DB.msgs[convId] || []).filter(m => m.id !== id); save(); }
export async function fixLast(convId, text) { const c = DB.dms[convId]; if (c && c.last) { c.last.text = text; save(); } }

// ---- Amis ----
export function watchFriends(uid, cb) { return watch(() => cb(Object.keys(DB.friends).map(id => Object.assign(clone(DB.friends[id]), { id: id })).filter(f => f.members.indexOf(uid) >= 0))); }
export async function requestFriend(me, other) { const m = [me, other].sort(); DB.friends[m.join("_")] = { members: m, from: me, status: "pending", at: Date.now() }; save(); }
export async function acceptFriend(id) { if (DB.friends[id]) { DB.friends[id].status = "ok"; save(); } }
export async function removeFriend(id) { delete DB.friends[id]; save(); }

// ---- Feuds ----
export function watchFeuds(uid, cb) { return watch(() => cb(Object.keys(DB.feuds).map(id => Object.assign(clone(DB.feuds[id]), { id: id })).filter(f => f.members.indexOf(uid) >= 0))); }
export async function sendFeud(me, other, day) {
  const m = [me, other].sort(), id = m.join("_"), cur = DB.feuds[id] || null;
  const nx = feudNext(cur, me, other, day); if (!nx) return null;
  DB.feuds[id] = Object.assign({ members: m }, nx, { updatedAt: Date.now() }); save();
  return nx;
}

// ---- Bloqués, signalements, catcheurs suivis ----
export function watchBlocks(uid, cb) { return watch(() => cb(clone(DB.blocks[uid] || []))); }
export async function setBlocks(uid, list) { DB.blocks[uid] = list.slice(0, 500); save(); }
export async function report(by, r) { DB.reports.unshift(Object.assign({ id: uidGen(), by: by, at: Date.now() }, r)); save(); }
export function watchReports(cb) { return watch(() => cb(clone(DB.reports))); }
export async function deleteReport(id) { DB.reports = DB.reports.filter(r => r.id !== id); save(); }
export async function getFollowed() { return (DB.followed || []).slice(); }
export async function addFollowed(name) { if (DB.followed.indexOf(name) < 0) { DB.followed.push(name); save(); } }


// ---- Commentaires sur les fiches catcheurs ----
export function watchWComments(w, cb) { return watch(() => cb(Object.keys(DB.wcomments).map(id => Object.assign(clone(DB.wcomments[id]), { id: id })).filter(c => c.w === w))); }
export async function addWComment(uid, w, name, text, parent) { const id = uidGen(); DB.wcomments[id] = { w: w, name: name, uid: uid, text: text, parent: parent || "", likes: [], at: Date.now() }; save(); return id; }
export async function likeWComment(id, uid, on) {
  const c = DB.wcomments[id]; if (!c) return;
  c.likes = c.likes.filter(x => x !== uid); if (on) c.likes.push(uid); save();
}
export async function deleteWComment(id) { delete DB.wcomments[id]; save(); }

// ---- Notifications ----
export function watchNotifs(uid, cb) { return watch(() => { const n = DB.notifs[uid] || {}; cb(Object.keys(n).map(id => Object.assign(clone(n[id]), { id: id })).sort((a, b) => b.at - a.at).slice(0, 40)); }); }
export async function pushNotif(to, id, n) { (DB.notifs[to] = DB.notifs[to] || {})[id] = Object.assign({}, n, { at: Date.now() }); save(); }
export async function deleteNotif(uid, id) { if (DB.notifs[uid]) { delete DB.notifs[uid][id]; save(); } }
export async function markNotifsRead(uid) { DB.reads[uid] = Object.assign(DB.reads[uid] || {}, { notifs: Date.now() }); save(); }

// ---- Activité des membres ----
export function watchActivity(cb) { return watch(() => cb(Object.keys(DB.activity).map(id => Object.assign(clone(DB.activity[id]), { id: id })).sort((a, b) => b.at - a.at).slice(0, 40))); }
export async function setActivity(id, a) { DB.activity[id] = Object.assign({}, DB.activity[id] || {}, a, { at: Date.now() }); save(); }
export async function getActivity(id) { const a = DB.activity[id]; return a ? Object.assign(clone(a), { id: id }) : null; }
export async function reactActivity(id, uid, emo) { const a = DB.activity[id]; if (!a) return; a.rx = a.rx || {}; if (emo) a.rx[uid] = emo; else delete a.rx[uid]; save(); }
export function watchReplies(aid, cb) { return watch(() => cb(Object.keys(DB.areplies).map(id => Object.assign(clone(DB.areplies[id]), { id: id })).filter(r => r.a === aid).sort((x, y) => x.at - y.at))); }
export async function addReply(aid, uid, text) { const id = uidGen(); DB.areplies[id] = { a: aid, uid: uid, text: text, at: Date.now() }; if (DB.activity[aid]) DB.activity[aid].rn = (DB.activity[aid].rn || 0) + 1; save(); return id; }
export async function deleteReply(rid, aid) { delete DB.areplies[rid]; if (DB.activity[aid]) DB.activity[aid].rn = Math.max(0, (DB.activity[aid].rn || 1) - 1); save(); }
const all = c => Object.keys(DB[c] || {}).map(id => Object.assign(clone(DB[c][id]), { id: id }));
export function watchPolls(cb) { return watch(() => cb(all("polls"))); }
export async function savePoll(id, p) { DB.polls[id] = Object.assign({}, p, { at: Date.now() }); save(); }
export async function deletePoll(id) { delete DB.polls[id]; save(); }
export function watchPollVotes(cb) { return watch(() => cb(all("pollvotes"))); }
export async function votePoll(poll, uid, c, o) { DB.pollvotes[poll + "_" + uid] = { poll: poll, uid: uid, c: c, o: String(o || "").slice(0, 40), at: Date.now() }; save(); }
export function watchPicks(cb) { return watch(() => cb(all("picks"))); }
export async function setPick(id, p) { DB.picks[id] = Object.assign({}, p, { at: Date.now() }); save(); }
export function watchIdeas(cb) { return watch(() => cb(all("ideas"))); }
export async function addIdea(uid, text) { DB.ideas[uidGen()] = { uid: uid, text: text, votes: [], st: "", at: Date.now() }; save(); }
export async function voteIdea(id, uid, on) { const i = DB.ideas[id]; if (!i) return; i.votes = (i.votes || []).filter(x => x !== uid); if (on) i.votes.push(uid); save(); }
export async function setIdeaStatus(id, st) { if (DB.ideas[id]) { DB.ideas[id].st = st; save(); } }
export async function deleteIdea(id) { delete DB.ideas[id]; save(); }
export async function removeActivity(id) { delete DB.activity[id]; save(); }
export function watchMyActivity(uid, cb) { return watch(() => cb(all("activity").filter(a => a.uid === uid))); }
export async function getBanner(uid) { return (DB.banners[uid] || {}).src || ""; }
export async function setBanner(uid, src) { if (src) DB.banners[uid] = { src: src, at: Date.now() }; else delete DB.banners[uid]; save(); }
export async function addTrophies(uid, map) { const u = DB.users[uid]; if (!u) return; u.tro = Object.assign({}, u.tro || {}, map); save(); }
export function watchSlammys(cb) { return watch(() => cb(all("slammy"))); }
export async function giveSlammy(uid, n) { DB.slammy[uidGen()] = { uid: uid, n: String(n).slice(0, 60), at: Date.now() }; save(); }
export async function deleteSlammy(id) { delete DB.slammy[id]; save(); }
export function watchWImage(slug, cb) { return watch(() => { const d = DB.wimages[slug]; cb(d ? Object.assign(clone(d), { id: slug }) : null); }); }
export async function setWImage(slug, d) { DB.wimages[slug] = Object.assign({}, d, { at: Date.now() }); save(); }
export async function deleteWImage(slug) { delete DB.wimages[slug]; save(); }
// ---- Notifications (en démo : réglages seulement, pas d'envoi) ----
export async function idToken() { return ""; }
export async function pushToken() { throw { code: "demo/push" }; }
export async function dropPushToken() {}
export function watchPush(uid, cb) { return watch(() => cb(clone(DB.push[uid] || {}))); }
const deepMerge = (a, b) => { Object.keys(b).forEach(k => { if (b[k] && typeof b[k] === "object" && !Array.isArray(b[k])) a[k] = deepMerge(a[k] && typeof a[k] === "object" ? a[k] : {}, b[k]); else a[k] = b[k]; }); return a; };
export async function savePush(uid, patch) { DB.push[uid] = deepMerge(DB.push[uid] || {}, clone(patch)); save(); }
export async function removePushKey(uid, key) { if (DB.push[uid] && DB.push[uid].tok) { delete DB.push[uid].tok[key]; save(); } }
export function watchAnnonces(cb) { return watch(() => cb(all("annonces").sort((a, b) => b.at - a.at).slice(0, 20))); }
export async function addAnnonce(uid, a) { const id = uidGen(); DB.annonces[id] = { t: a.t, x: a.x || "", h: a.h || "", by: uid, at: Date.now() }; save(); return id; }
export async function deleteAnnonce(id) { delete DB.annonces[id]; save(); }
export function watchHof(cb) { return watch(() => cb(clone((DB.hof.babies || {}).months || {}))); }
export async function setHofMonth(month, rec) { DB.hof.babies = DB.hof.babies || { months: {} }; DB.hof.babies.months[month] = rec; save(); }

// ---- TCCCG ----
export function watchTcg(uid, cb) { return watch(() => cb(DB.tcg && DB.tcg[uid] ? clone(DB.tcg[uid]) : null)); }
export async function saveTcg(uid, d) { DB.tcg = DB.tcg || {}; DB.tcg[uid] = Object.assign({}, clone(d), { at: Date.now() }); save(); }
export async function tcgBackups(uid) { return Object.keys(DB.tcgbak || {}).filter(id => id.indexOf(uid + "_") === 0).map(id => Object.assign(clone(DB.tcgbak[id]), { _id: id })); }
export async function tcgBackupsAll() { return Object.keys(DB.tcgbak || {}).map(id => Object.assign(clone(DB.tcgbak[id]), { _id: id })); }
export async function getTcg(uid) { return DB.tcg && DB.tcg[uid] ? clone(DB.tcg[uid]) : null; }
export async function listTcg() { return Object.keys(DB.tcg || {}).map(uid => Object.assign(clone(DB.tcg[uid]), { uid: uid })); }
export function watchTcgx(cb) { return watch(() => cb(Object.keys(DB.tcgx || {}).map(id => Object.assign(clone(DB.tcgx[id]), { id: id })).sort((a, b) => b.at - a.at))); }
export async function addTcgx(d) { DB.tcgx = DB.tcgx || {}; const id = uidGen(); DB.tcgx[id] = Object.assign(clone(d), { at: Date.now() }); save(); return id; }
export async function txTcgx(id, fn) { const cur = DB.tcgx && DB.tcgx[id]; if (!cur) throw new Error("introuvable"); const patch = fn(Object.assign(clone(cur), { id: id })); if (!patch) throw new Error("plus possible"); Object.assign(cur, clone(patch)); save(); return Object.assign(clone(cur), { id: id }); }
export async function showRates(k, d) { return Object.keys(DB.activity).map(id => Object.assign(clone(DB.activity[id]), { id: id })).filter(a => a.kind === "rate" && a.k === k && a.d === d); }
// ---- Jeu « Qui suis-je ? » (21 nov.) ----
export async function qsjDays(days) { const o = {}; days.forEach(d => { if (DB.qsj && DB.qsj[d]) o[d] = clone(DB.qsj[d]); }); return o; }
export async function qsjSetDay(day, o) { DB.qsj = DB.qsj || {}; if (o) DB.qsj[day] = clone(o); else delete DB.qsj[day]; save(); }
export async function qsjGet(uid) { return DB.qsjp && DB.qsjp[uid] ? clone(DB.qsjp[uid]) : null; }
// comme Firestore : un tableau dans un tableau est refusé tout de suite (21 nov. : bug invisible en démo)
function noNested(v, inArr) { if (Array.isArray(v)) { if (inArr) throw new Error("Function setDoc() called with invalid data. Nested arrays are not supported"); v.forEach(x => noNested(x, true)); } else if (v && typeof v === "object") Object.values(v).forEach(x => noNested(x, false)); }
export function qsjSave(uid, d) { noNested(d, false); return qsjSave2(uid, d); }
async function qsjSave2(uid, d) { DB.qsjp = DB.qsjp || {}; DB.qsjp[uid] = Object.assign(clone(d), { at: Date.now() }); save(); }
export async function qsjList() { return Object.keys(DB.qsjp || {}).map(uid => { const d = DB.qsjp[uid]; return { uid: uid, name: d.name || "", pts: d.pts || 0, n: d.n || 0, g: d.g || 0 }; }).sort((a, b) => b.pts - a.pts).slice(0, 100); }
// TCC Deck (25 déc.)
export async function tdeckGet(uid) { return DB.tdeck && DB.tdeck[uid] ? clone(DB.tdeck[uid]) : null; }
export function tdeckSave(uid, d) { noNested(d, false); DB.tdeck = DB.tdeck || {}; DB.tdeck[uid] = Object.assign(clone(d), { at: Date.now() }); save(); return Promise.resolve(); }
export async function tdeckList() { return Object.keys(DB.tdeck || {}).map(uid => Object.assign(clone(DB.tdeck[uid]), { uid: uid })); }
