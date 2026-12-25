// Backend Firebase (Authentication + Cloud Firestore), chargé depuis le CDN officiel.
import { feudNext } from "../feud.js";
const V = "10.14.1";
const BASE = "https://www.gstatic.com/firebasejs/" + V + "/";

let A, F, auth, db, app0;

const ms = v => (v && typeof v.toMillis === "function") ? v.toMillis() : (typeof v === "number" ? v : 0);
const data = s => s.data({ serverTimestamps: "estimate" });

export async function init(config) {
  const appMod = await import(BASE + "firebase-app.js");
  A = await import(BASE + "firebase-auth.js");
  F = await import(BASE + "firebase-firestore.js");
  const app = appMod.initializeApp(config); app0 = app;
  auth = A.getAuth(app);
  auth.languageCode = "fr";
  db = F.getFirestore(app);
}

function mapUser(u) {
  if (!u) return null;
  return { uid: u.uid, email: u.email || "", providers: (u.providerData || []).map(p => p.providerId) };
}
export function onAuth(cb) { return A.onAuthStateChanged(auth, u => cb(mapUser(u))); }

export async function ensureProfile(user, pseudo) {
  const ref = F.doc(db, "users", user.uid);
  const s = await F.getDoc(ref);
  if (!s.exists()) {
    const p = String(pseudo || "Fan de catch").slice(0, 30);
    await F.setDoc(ref, { pseudo: p, pseudoLower: p.toLowerCase(), bio: "", favShow: "", favWrestler: "", favWrestlerF: "", photo: "", createdAt: F.serverTimestamp() });
  }
}
export async function signUp(email, password, pseudo) {
  const c = await A.createUserWithEmailAndPassword(auth, email, password);
  await ensureProfile(c.user, pseudo);
}
export async function signIn(email, password) {
  const c = await A.signInWithEmailAndPassword(auth, email, password);
  await ensureProfile(c.user, email.split("@")[0]);
}
export async function signInGoogle() {
  const c = await A.signInWithPopup(auth, new A.GoogleAuthProvider());
  await ensureProfile(c.user, c.user.displayName || "Fan de catch");
}
export const googleAvailable = true;
export function signOut() { return A.signOut(auth); }
export function resetPassword(email) { return A.sendPasswordResetEmail(auth, email); }
async function reauth(current) {
  const u = auth.currentUser;
  await A.reauthenticateWithCredential(u, A.EmailAuthProvider.credential(u.email, current));
  return u;
}
// Suppression définitive du compte et de toutes ses données
export async function deleteAccount(password) {
  const u = auth.currentUser, uid = u.uid;
  if ((u.providerData || []).some(p => p.providerId === "password")) await A.reauthenticateWithCredential(u, A.EmailAuthProvider.credential(u.email, password));
  else await A.reauthenticateWithPopup(u, new A.GoogleAuthProvider());
  const wipe = async q => { const r = await F.getDocs(q); for (const d of r.docs) await F.deleteDoc(d.ref).catch(() => {}); };
  const C = (...p) => F.collection(db, ...p), W = (c, f, op, v) => F.query(c, F.where(f, op, v));
  await wipe(C("users", uid, "history"));
  await wipe(W(C("friends"), "members", "array-contains", uid));
  await wipe(W(C("feuds"), "members", "array-contains", uid));
  await wipe(W(C("wcomments"), "uid", "==", uid));
  await wipe(W(C("activity"), "uid", "==", uid));
  await wipe(C("notifs", uid, "items"));
  await wipe(W(C("rooms", "general", "messages"), "uid", "==", uid));
  const dms = await F.getDocs(W(C("dms"), "members", "array-contains", uid));
  for (const d of dms.docs) await wipe(W(C("dms", d.id, "messages"), "uid", "==", uid)).catch(() => {});
  const liked = await F.getDocs(W(C("wcomments"), "likes", "array-contains", uid));
  for (const d of liked.docs) await F.updateDoc(d.ref, { likes: F.arrayRemove(uid) }).catch(() => {});
  await wipe(W(C("areplies"), "uid", "==", uid)).catch(() => {});
  await wipe(W(C("pollvotes"), "uid", "==", uid)).catch(() => {});
  await F.deleteDoc(F.doc(db, "tcg", uid)).catch(() => {});
  await wipe(W(C("picks"), "uid", "==", uid)).catch(() => {});
  await wipe(W(C("ideas"), "uid", "==", uid)).catch(() => {});
  const voted = await F.getDocs(W(C("ideas"), "votes", "array-contains", uid)).catch(() => ({ docs: [] }));
  for (const d of voted.docs) await F.updateDoc(d.ref, { votes: F.arrayRemove(uid) }).catch(() => {});
  await wipe(W(C("wimages"), "uid", "==", uid)).catch(() => {});
  await wipe(W(C("slammy"), "uid", "==", uid)).catch(() => {});
  await F.deleteDoc(F.doc(db, "banners", uid)).catch(() => {});
  await F.deleteDoc(F.doc(db, "push", uid)).catch(() => {});
  await F.deleteDoc(F.doc(db, "blocks", uid)).catch(() => {});
  await F.deleteDoc(F.doc(db, "reads", uid)).catch(() => {});
  await F.deleteDoc(F.doc(db, "users", uid));
  await A.deleteUser(u);
}
export async function changePassword(current, next) { const u = await reauth(current); await A.updatePassword(u, next); }
export async function changeEmail(newEmail, current) { const u = await reauth(current); await A.verifyBeforeUpdateEmail(u, newEmail); return "verify"; }

// ---- Profils ----
export function watchUser(uid, cb) {
  return F.onSnapshot(F.doc(db, "users", uid), s => {
    if (!s.exists()) return cb(null);
    const d = data(s); d.uid = uid; d.createdAt = ms(d.createdAt); cb(d);
  }, () => cb(null));
}
export function saveProfile(uid, patch) {
  const p = Object.assign({}, patch);
  if (p.pseudo != null) p.pseudoLower = p.pseudo.toLowerCase();
  return F.updateDoc(F.doc(db, "users", uid), p);
}
export async function listUsers() {
  const q = F.query(F.collection(db, "users"), F.orderBy("pseudoLower"), F.limit(300));
  const r = await F.getDocs(q);
  return r.docs.map(s => { const d = data(s); d.uid = s.id; d.createdAt = ms(d.createdAt); return d; });
}

// ---- Historique « déjà vu » ----
export function watchHistory(uid, cb) {
  return F.onSnapshot(F.collection(db, "users", uid, "history"), r => {
    cb(r.docs.map(s => { const d = data(s); d.id = s.id; d.seenAt = ms(d.seenAt) || Date.now(); return d; }));
  }, () => cb([]));
}
export function setSeen(uid, id, item) {
  return F.setDoc(F.doc(db, "users", uid, "history", id), {
    title: item.title, k: item.k, show: item.show || "", d: item.d || "", rating: item.rating || 0, comment: item.comment || "", seenAt: F.serverTimestamp()
  });
}
export function unsetSeen(uid, id) { return F.deleteDoc(F.doc(db, "users", uid, "history", id)); }

// ---- Images des vignettes (admin) ----
export function watchImages(cb) {
  return F.onSnapshot(F.collection(db, "images"), r => {
    const m = {}; r.docs.forEach(s => { m[s.id] = s.data().src; }); cb(m);
  }, () => cb({}));
}
export function setImage(id, src, uid) { return F.setDoc(F.doc(db, "images", id), { src: src, by: uid, at: F.serverTimestamp() }); }
export function removeImage(id) { return F.deleteDoc(F.doc(db, "images", id)); }

// ---- Messagerie ----
const mapMsg = s => { const d = data(s); return { id: s.id, uid: d.uid, text: d.text || "", img: d.img || "", gif: d.gif || "", card: d.card && typeof d.card === "object" ? d.card : null, at: ms(d.at) || Date.now() }; };
// message : texte + éventuellement une image (data URL compressée) ou un GIF (lien)
function msgDoc(uid, text, extra) {
  const d = { uid: uid, text: text, at: F.serverTimestamp() };
  if (extra && extra.img) d.img = extra.img;
  if (extra && extra.gif) d.gif = extra.gif;
  if (extra && extra.card) d.card = cardDoc(extra.card);
  return d;
}
// carte partagée : seulement les champs permis par les règles
function cardDoc(c) {
  const o = { ty: String(c.ty || "").slice(0, 10), t: String(c.t || "").slice(0, 160) };
  ["s", "h", "u", "id", "k"].forEach(f => { if (c[f]) o[f] = String(c[f]).slice(0, f === "u" ? 600 : f === "h" ? 300 : f === "id" ? 11 : f === "k" ? 30 : 120); });
  if (c.sp) o.sp = true;
  return o;
}
export const lastText = (text, extra) => text ? text.slice(0, 140) : extra && extra.card ? (extra.card.sp ? "🙈 Spoiler partagé" : "📎 " + String(extra.card.t || "").slice(0, 120)) : (extra && extra.gif ? "GIF" : "📷 Photo");

export function watchRoom(cb) {
  const q = F.query(F.collection(db, "rooms", "general", "messages"), F.orderBy("at", "desc"), F.limit(60));
  return F.onSnapshot(q, r => cb(r.docs.map(mapMsg).reverse()), () => cb([]));
}
export function sendRoom(uid, text, extra) {
  return F.addDoc(F.collection(db, "rooms", "general", "messages"), msgDoc(uid, text, extra));
}
export function watchConvs(uid, cb) {
  const q = F.query(F.collection(db, "dms"), F.where("members", "array-contains", uid));
  return F.onSnapshot(q, r => {
    cb(r.docs.map(s => {
      const d = data(s);
      const seen = {}; Object.keys(d.seen || {}).forEach(u => { seen[u] = ms(d.seen[u]); });
      return { id: s.id, members: d.members || [], unread: d.unread || {}, updatedAt: ms(d.updatedAt),
        last: d.last ? { text: d.last.text, uid: d.last.uid, at: ms(d.last.at) } : null,
        theme: d.theme || "", emoji: d.emoji || "", nicks: d.nicks || {}, seen: seen };
    }).sort((a, b) => b.updatedAt - a.updatedAt));
  }, () => cb([]));
}
export async function openDM(me, other) {
  const members = [me, other].sort();
  const id = members.join("_");
  const ref = F.doc(db, "dms", id);
  const s = await F.getDoc(ref);
  if (!s.exists()) {
    const unread = {}; unread[members[0]] = 0; unread[members[1]] = 0;
    await F.setDoc(ref, { members: members, last: null, unread: unread, updatedAt: F.serverTimestamp() });
  }
  return id;
}
export function watchMessages(convId, cb) {
  const q = F.query(F.collection(db, "dms", convId, "messages"), F.orderBy("at", "desc"), F.limit(100));
  return F.onSnapshot(q, r => cb(r.docs.map(mapMsg).reverse()), () => cb([]));
}
export async function sendDM(convId, uid, other, text, extra) {
  const b = F.writeBatch(db);
  b.set(F.doc(F.collection(db, "dms", convId, "messages")), msgDoc(uid, text, extra));
  const patch = { last: { text: lastText(text, extra), uid: uid, at: F.serverTimestamp() }, updatedAt: F.serverTimestamp() };
  patch["unread." + other] = F.increment(1);
  b.update(F.doc(db, "dms", convId), patch);
  await b.commit();
}
// seen = true : on envoie aussi « Vu » à l'autre membre
export function markDMRead(convId, uid, seen) {
  const p = {}; p["unread." + uid] = 0;
  if (seen) p["seen." + uid] = F.serverTimestamp();
  return F.updateDoc(F.doc(db, "dms", convId), p);
}
// Réglages partagés d'une conversation privée : couleur, emoji rapide, surnoms
export function setConvStyle(convId, patch) {
  const p = {};
  if (patch.theme != null) p.theme = String(patch.theme).slice(0, 20);
  if (patch.emoji != null) p.emoji = String(patch.emoji).slice(0, 16);
  if (patch.nicks) Object.keys(patch.nicks).forEach(u => { p["nicks." + u] = String(patch.nicks[u] || "").slice(0, 30); });
  return F.updateDoc(F.doc(db, "dms", convId), p);
}
export function watchReads(uid, cb) {
  return F.onSnapshot(F.doc(db, "reads", uid), s => {
    const d = s.exists() ? data(s) : {}; cb({ general: ms(d.general), notifs: ms(d.notifs), cp: d.cp || {}, rrOff: !!d.rrOff });
  }, () => cb({}));
}
// Réglages personnels d'une discussion (épinglée, sourdine, archivée, supprimée de son côté, non lue…)
export function setChatPref(uid, convId, patch) { const cp = {}; cp[convId] = patch; return F.setDoc(F.doc(db, "reads", uid), { cp: cp }, { merge: true }); }
export function setReadReceipts(uid, on) { return F.setDoc(F.doc(db, "reads", uid), { rrOff: !on }, { merge: true }); }
export function markRoomRead(uid) { return F.setDoc(F.doc(db, "reads", uid), { general: F.serverTimestamp() }, { merge: true }); }

// ---- Modération des messages ----
export function deleteRoomMsg(id) { return F.deleteDoc(F.doc(db, "rooms", "general", "messages", id)); }
export function deleteDM(convId, id) { return F.deleteDoc(F.doc(db, "dms", convId, "messages", id)); }
export function fixLast(convId, text) { return F.updateDoc(F.doc(db, "dms", convId), { "last.text": text }); }

// ---- Amis ----
const mapFriend = s => { const d = data(s); return { id: s.id, members: d.members || [], from: d.from || "", status: d.status || "pending", at: ms(d.at) }; };
export function watchFriends(uid, cb) {
  const q = F.query(F.collection(db, "friends"), F.where("members", "array-contains", uid));
  return F.onSnapshot(q, r => cb(r.docs.map(mapFriend)), () => cb([]));
}
export function requestFriend(me, other) {
  const members = [me, other].sort();
  return F.setDoc(F.doc(db, "friends", members.join("_")), { members: members, from: me, status: "pending", at: F.serverTimestamp() });
}
export function acceptFriend(id) { return F.updateDoc(F.doc(db, "friends", id), { status: "ok", okAt: F.serverTimestamp() }); }
export function removeFriend(id) { return F.deleteDoc(F.doc(db, "friends", id)); }

// ---- Feuds ----
export function watchFeuds(uid, cb) {
  const q = F.query(F.collection(db, "feuds"), F.where("members", "array-contains", uid));
  return F.onSnapshot(q, r => cb(r.docs.map(s => { const d = data(s); return { id: s.id, members: d.members || [], days: d.days || {}, count: d.count || 0, countDay: d.countDay || "", best: d.best || 0, updatedAt: ms(d.updatedAt) }; })), () => cb([]));
}
export function sendFeud(me, other, day) {
  const members = [me, other].sort(), ref = F.doc(db, "feuds", members.join("_"));
  return F.runTransaction(db, async tx => {
    const s = await tx.get(ref);
    const cur = s.exists() ? s.data() : null;
    const nx = feudNext(cur, me, other, day);
    if (!nx) return null;
    const docData = { days: nx.days, count: nx.count, countDay: nx.countDay, best: nx.best, updatedAt: F.serverTimestamp() };
    if (cur) tx.update(ref, docData); else tx.set(ref, Object.assign({ members: members }, docData));
    return nx;
  });
}

// ---- Membres bloqués (liste privée) ----
export function watchBlocks(uid, cb) { return F.onSnapshot(F.doc(db, "blocks", uid), s => cb(s.exists() ? (s.data().list || []) : []), () => cb([])); }
export function setBlocks(uid, list) { return F.setDoc(F.doc(db, "blocks", uid), { list: list.slice(0, 500) }); }

// ---- Signalements (lus par l'admin seulement) ----
export function report(by, r) {
  return F.addDoc(F.collection(db, "reports"), { by: by, target: r.target || "", reason: r.reason || "", text: r.text || "", conv: r.conv || "", msg: r.msg || "", msgText: r.msgText || "", at: F.serverTimestamp() });
}
export function watchReports(cb) {
  const q = F.query(F.collection(db, "reports"), F.orderBy("at", "desc"), F.limit(100));
  return F.onSnapshot(q, r => cb(r.docs.map(s => { const d = data(s); d.id = s.id; d.at = ms(d.at); return d; })), () => cb([]));
}
export function deleteReport(id) { return F.deleteDoc(F.doc(db, "reports", id)); }

// ---- Catcheurs suivis par les membres (lu par la mise à jour quotidienne) ----
export async function getFollowed() { const s = await F.getDoc(F.doc(db, "followed", "list")); return s.exists() ? ((s.data() || {}).names || []) : []; }
export function addFollowed(name) { return F.setDoc(F.doc(db, "followed", "list"), { names: F.arrayUnion(String(name).slice(0, 40)) }, { merge: true }); }


// ---- Commentaires sur les fiches catcheurs (likes + réponses) ----
const mapCom = s => { const d = data(s); return { id: s.id, w: d.w, name: d.name || "", uid: d.uid, text: d.text || "", parent: d.parent || "", likes: d.likes || [], at: ms(d.at) || Date.now() }; };
export function watchWComments(w, cb) {
  const q = F.query(F.collection(db, "wcomments"), F.where("w", "==", w), F.limit(300));
  return F.onSnapshot(q, r => cb(r.docs.map(mapCom)), () => cb([]));
}
export async function addWComment(uid, w, name, text, parent) {
  const ref = await F.addDoc(F.collection(db, "wcomments"), { w: w, name: name, uid: uid, text: text, parent: parent || "", likes: [], at: F.serverTimestamp() });
  return ref.id;
}
export function likeWComment(id, uid, on) { return F.updateDoc(F.doc(db, "wcomments", id), { likes: on ? F.arrayUnion(uid) : F.arrayRemove(uid) }); }
export function deleteWComment(id) { return F.deleteDoc(F.doc(db, "wcomments", id)); }

// ---- Notifications (likes, réponses) ----
export function watchNotifs(uid, cb) {
  const q = F.query(F.collection(db, "notifs", uid, "items"), F.orderBy("at", "desc"), F.limit(40));
  return F.onSnapshot(q, r => cb(r.docs.map(s => { const d = data(s); d.id = s.id; d.at = ms(d.at) || Date.now(); return d; })), () => cb([]));
}
export function pushNotif(to, id, n) { return F.setDoc(F.doc(db, "notifs", to, "items", id), Object.assign({}, n, { at: F.serverTimestamp() })); }
export function deleteNotif(uid, id) { return F.deleteDoc(F.doc(db, "notifs", uid, "items", id)); }
export function markNotifsRead(uid) { return F.setDoc(F.doc(db, "reads", uid), { notifs: F.serverTimestamp() }, { merge: true }); }

// ---- Activité des membres (notes, commentaires) ----
export function watchActivity(cb) {
  const q = F.query(F.collection(db, "activity"), F.orderBy("at", "desc"), F.limit(40));
  return F.onSnapshot(q, r => cb(r.docs.map(s => { const d = data(s); d.id = s.id; d.at = ms(d.at) || Date.now(); return d; })), () => cb([]));
}
// merge : garde les réactions (rx) et le nombre de réponses (rn) des autres membres
export function setActivity(id, a) { return F.setDoc(F.doc(db, "activity", id), Object.assign({}, a, { at: F.serverTimestamp() }), { merge: true }); }
export async function getActivity(id) { const s = await F.getDoc(F.doc(db, "activity", id)); if (!s.exists()) return null; const d = data(s); d.id = s.id; d.at = ms(d.at) || Date.now(); return d; }
// Réactions (une par membre) et réponses sous une note ou un commentaire
export function reactActivity(id, uid, emo) { const p = {}; p["rx." + uid] = emo ? String(emo).slice(0, 8) : F.deleteField(); return F.updateDoc(F.doc(db, "activity", id), p); }
export function watchReplies(aid, cb) {
  const q = F.query(F.collection(db, "areplies"), F.where("a", "==", aid), F.limit(300));
  return F.onSnapshot(q, r => cb(r.docs.map(s => { const d = data(s); return { id: s.id, a: d.a, uid: d.uid, text: d.text || "", at: ms(d.at) || Date.now() }; }).sort((x, y) => x.at - y.at)), () => cb([]));
}
export async function addReply(aid, uid, text) {
  const ref = await F.addDoc(F.collection(db, "areplies"), { a: aid, uid: uid, text: text, at: F.serverTimestamp() });
  await F.updateDoc(F.doc(db, "activity", aid), { rn: F.increment(1) }).catch(() => {});
  return ref.id;
}
export async function deleteReply(rid, aid) { await F.deleteDoc(F.doc(db, "areplies", rid)); await F.updateDoc(F.doc(db, "activity", aid), { rn: F.increment(-1) }).catch(() => {}); }

// ---- Sondages (ceux de l'admin ; ceux de la mise à jour sont dans data/polls.json) et votes ----
const list = (c, cb, lim) => F.onSnapshot(F.query(F.collection(db, c), F.limit(lim || 3000)), r => cb(r.docs.map(s => { const d = data(s); d.id = s.id; d.at = ms(d.at) || 0; return d; })), () => cb([]));
export function watchPolls(cb) { return list("polls", cb, 200); }
export function savePoll(id, p) { return F.setDoc(F.doc(db, "polls", id), Object.assign({}, p, { at: F.serverTimestamp() })); }
export function deletePoll(id) { return F.deleteDoc(F.doc(db, "polls", id)); }
export function watchPollVotes(cb) { return list("pollvotes", cb); }
export function votePoll(poll, uid, c, o) { return F.setDoc(F.doc(db, "pollvotes", poll + "_" + uid), { poll: poll, uid: uid, c: c, o: String(o || "").slice(0, 40), at: F.serverTimestamp() }); }

// ---- Pronostics ----
export function watchPicks(cb) { return list("picks", cb); }
export function setPick(id, p) { return F.setDoc(F.doc(db, "picks", id), Object.assign({}, p, { at: F.serverTimestamp() })); }

// ---- Idées des membres ----
export function watchIdeas(cb) { return list("ideas", cb, 500); }
export function addIdea(uid, text) { return F.addDoc(F.collection(db, "ideas"), { uid: uid, text: text, votes: [], st: "", at: F.serverTimestamp() }); }
export function voteIdea(id, uid, on) { return F.updateDoc(F.doc(db, "ideas", id), { votes: on ? F.arrayUnion(uid) : F.arrayRemove(uid) }); }
export function setIdeaStatus(id, st) { return F.updateDoc(F.doc(db, "ideas", id), { st: st }); }
export function deleteIdea(id) { return F.deleteDoc(F.doc(db, "ideas", id)); }
export function removeActivity(id) { return F.deleteDoc(F.doc(db, "activity", id)); }
// Mes notes et commentaires (réactions et réponses reçues, pour le trophée Populaire)
export function watchMyActivity(uid, cb) {
  const q = F.query(F.collection(db, "activity"), F.where("uid", "==", uid), F.limit(1000));
  return F.onSnapshot(q, r => cb(r.docs.map(s => { const d = data(s); d.id = s.id; return d; })), () => cb([]));
}

// ---- Bannière du profil (document à part : elle n'alourdit pas la liste des membres) ----
export async function getBanner(uid) { const s = await F.getDoc(F.doc(db, "banners", uid)); return s.exists() ? (data(s).src || "") : ""; }
export function setBanner(uid, src) { return src ? F.setDoc(F.doc(db, "banners", uid), { src: src, at: F.serverTimestamp() }) : F.deleteDoc(F.doc(db, "banners", uid)); }

// ---- Trophées gagnés (gardés dans le profil : id du palier -> date) ----
export function addTrophies(uid, map) {
  const p = {}; Object.keys(map).forEach(k => { p["tro." + k] = String(map[k]).slice(0, 10); });
  return F.updateDoc(F.doc(db, "users", uid), p);
}
// Slammy : trophée spécial donné par l'admin
export function watchSlammys(cb) { return list("slammy", cb, 500); }
export function giveSlammy(uid, n) { return F.addDoc(F.collection(db, "slammy"), { uid: uid, n: String(n).slice(0, 60), at: F.serverTimestamp() }); }
export function deleteSlammy(id) { return F.deleteDoc(F.doc(db, "slammy", id)); }

// ---- Image d'une fiche catcheur (ajoutée par un membre) ----
export function watchWImage(slug, cb) { return F.onSnapshot(F.doc(db, "wimages", slug), s => { if (!s.exists()) return cb(null); const d = data(s); d.id = s.id; d.at = ms(d.at) || 0; cb(d); }, () => cb(null)); }
export function setWImage(slug, d) { return F.setDoc(F.doc(db, "wimages", slug), Object.assign({}, d, { at: F.serverTimestamp() })); }
export function deleteWImage(slug) { return F.deleteDoc(F.doc(db, "wimages", slug)); }

// ---- Notifications sur le téléphone (Firebase Cloud Messaging) ----
export async function idToken() { return auth.currentUser ? auth.currentUser.getIdToken() : ""; }
let M = null, messaging = null;
async function msgMod() { if (!M) M = await import(BASE + "firebase-messaging.js"); if (!messaging) { if (M.isSupported && !(await M.isSupported())) throw new Error("navigateur non compatible"); messaging = M.getMessaging(app0); } return M; }
export async function pushToken(vapidKey, reg) { const m = await msgMod(); return m.getToken(messaging, { vapidKey: vapidKey, serviceWorkerRegistration: reg }); }
export async function dropPushToken() { const m = await msgMod(); return m.deleteToken(messaging); }
// réglages et jetons de ce membre : push/{uid} = { tok: { clé: { t, at, ua } }, on: { dm, info, fav, feud, ann, prev }, promos: [], quiet }
export function watchPush(uid, cb) { return F.onSnapshot(F.doc(db, "push", uid), s => cb(s.exists() ? data(s) : {}), e => cb(e && e.code === "permission-denied" ? { err: "rules" } : {})); }
export function savePush(uid, patch) { return F.setDoc(F.doc(db, "push", uid), patch, { merge: true }); }
export function removePushKey(uid, key) { const p = {}; p["tok." + key] = F.deleteField(); return F.updateDoc(F.doc(db, "push", uid), p); }
// ---- Annonces du modérateur ----
export function watchAnnonces(cb) { return F.onSnapshot(F.query(F.collection(db, "annonces"), F.orderBy("at", "desc"), F.limit(20)), r => cb(r.docs.map(s => { const d = data(s); d.id = s.id; d.at = ms(d.at) || Date.now(); return d; })), () => cb([])); }
export async function addAnnonce(uid, a) { const ref = await F.addDoc(F.collection(db, "annonces"), { t: a.t, x: a.x || "", h: a.h || "", by: uid, at: F.serverTimestamp() }); return ref.id; }
export function deleteAnnonce(id) { return F.deleteDoc(F.doc(db, "annonces", id)); }

// ---- Hall of Fame : gagnantes de la Babies du mois ----
export function watchHof(cb) { return F.onSnapshot(F.doc(db, "hof", "babies"), s => cb(s.exists() ? (data(s).months || {}) : {}), () => cb({})); }
export function setHofMonth(month, rec) { const p = {}; p["months." + month] = rec; return F.setDoc(F.doc(db, "hof", "babies"), { months: {} }, { merge: true }).then(() => F.updateDoc(F.doc(db, "hof", "babies"), p)); }

// ---- TCCCG : partie de chaque joueur (cartes, ressources, niveau) ----
// partie TCCCG : on ignore un « pas de partie » qui vient seulement du cache (hors ligne) ; une erreur ne vide plus la partie
// (avant, la partie vide affichée pouvait être enregistrée par-dessus la vraie : 11 nov.)
export function watchTcg(uid, cb) { return F.onSnapshot(F.doc(db, "tcg", uid), s => { if (!s.exists() && s.metadata.fromCache) return; cb(s.exists() ? data(s) : null, true); }, e => cb(undefined, false, e)); }
// copies de sécurité faites par le robot (tcgbak/{uid}_max = la plus avancée, _j0…_j6 = une par jour de la semaine)
export async function tcgBackups(uid) {
  const ids = [uid + "_max"].concat([0, 1, 2, 3, 4, 5, 6].map(i => uid + "_j" + i));
  const R = await Promise.all(ids.map(id => F.getDoc(F.doc(db, "tcgbak", id)).then(s => s.exists() ? Object.assign(data(s), { _id: id }) : null).catch(() => null)));
  return R.filter(Boolean).map(d => { d.at = ms(d.at); return d; });
}
export async function tcgBackupsAll() { const r = await F.getDocs(F.collection(db, "tcgbak")); return r.docs.map(s => { const d = data(s); d._id = s.id; d.at = ms(d.at); return d; }); }
export function saveTcg(uid, d) { return F.setDoc(F.doc(db, "tcg", uid), Object.assign({}, d, { at: F.serverTimestamp() })); }
// ---- TCCCG entre membres : parties des autres (rosters), échanges, enchères, défis (collection tcgx) ----
export async function getTcg(uid) { const s = await F.getDoc(F.doc(db, "tcg", uid)); return s.exists() ? data(s) : null; }
export async function listTcg() { const r = await F.getDocs(F.query(F.collection(db, "tcg"), F.limit(300))); return r.docs.map(s => { const d = data(s); d.uid = s.id; d.at = ms(d.at); return d; }); }
export function watchTcgx(cb) { return F.onSnapshot(F.query(F.collection(db, "tcgx"), F.orderBy("at", "desc"), F.limit(300)), r => cb(r.docs.map(s => { const d = data(s); d.id = s.id; d.at = ms(d.at) || Date.now(); return d; })), () => cb([])); }
export async function addTcgx(d) { const r = await F.addDoc(F.collection(db, "tcgx"), Object.assign({}, d, { at: F.serverTimestamp() })); return r.id; }
// change un document seulement s'il est encore dans l'état attendu (fn renvoie les champs à changer, ou null = refusé)
export function txTcgx(id, fn) {
  const ref = F.doc(db, "tcgx", id);
  return F.runTransaction(db, async tx => { const s = await tx.get(ref); if (!s.exists()) throw new Error("introuvable"); const cur = s.data(); cur.id = id; cur.at = ms(cur.at); const patch = fn(cur); if (!patch) throw new Error("plus possible"); tx.update(ref, patch); return Object.assign(cur, patch); });
}
// toutes les notes des membres pour un show (page d'un show déjà sorti)
export async function showRates(k, d) { const r = await F.getDocs(F.query(F.collection(db, "activity"), F.where("k", "==", k), F.where("d", "==", d), F.limit(200))); return r.docs.map(s => { const x = data(s); x.id = s.id; x.at = ms(x.at); return x; }).filter(x => x.kind === "rate"); }

// ---- Jeu « Qui suis-je ? » (21 nov.) : qsj/{AAAA-MM-JJ} = choix du modo pour ce jour ; qsjp/{uid} = partie de chaque joueur ----
export async function qsjDays(days) { const R = await Promise.all(days.map(d => F.getDoc(F.doc(db, "qsj", d)).then(s => s.exists() ? [d, data(s)] : null).catch(() => null))); const o = {}; R.forEach(x => { if (x) o[x[0]] = x[1]; }); return o; }
export function qsjSetDay(day, o) { return o ? F.setDoc(F.doc(db, "qsj", day), o) : F.deleteDoc(F.doc(db, "qsj", day)); }
export async function qsjGet(uid) { const s = await F.getDoc(F.doc(db, "qsjp", uid)); return s.exists() ? data(s) : null; }
export function qsjSave(uid, d) { return F.setDoc(F.doc(db, "qsjp", uid), Object.assign({}, d, { at: F.serverTimestamp() })); }
export async function qsjList() { const r = await F.getDocs(F.query(F.collection(db, "qsjp"), F.orderBy("pts", "desc"), F.limit(100))); return r.docs.map(s => { const d = data(s); return { uid: s.id, name: d.name || "", pts: d.pts || 0, n: d.n || 0, g: d.g || 0 }; }); }
// ---- TCC Deck (25 déc.) : tdeck/{uid} = deck du joueur (copie figée des cartes pour que les autres jouent contre), classement de la semaine ----
export async function tdeckGet(uid) { const s = await F.getDoc(F.doc(db, "tdeck", uid)); return s.exists() ? data(s) : null; }
export function tdeckSave(uid, d) { return F.setDoc(F.doc(db, "tdeck", uid), Object.assign({}, d, { at: F.serverTimestamp() })); }
export async function tdeckList() { const r = await F.getDocs(F.query(F.collection(db, "tdeck"), F.limit(300))); return r.docs.map(s => Object.assign(data(s), { uid: s.id })); }
