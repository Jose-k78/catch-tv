// Point d'entrée : chargement, navigation, abonnements temps réel, en-tête, notifications
import "./intro.js"; // en premier : l'intro démarre pendant que le reste se charge
import { firebaseConfig, ADMIN_UID } from "./config.js";
import { S, setBackend, B, ACT, FORM, onChange, changed, prof, avatar, need, nameOf } from "./state.js";
import { loadContent } from "./content.js";
import { TPLAY_ICON } from "./links.js";
import { tournoisView, serieView, tournoiView } from "./views/tournois.js";
import { ICON, toast, lsGet, lsSet } from "./util.js";
import { homeView, promoView, showView, tabsView, evPageView, autreView, joshiAutreView, pastView } from "./views/catalog.js";
import { matchesView } from "./views/matches.js";
import { titlesView, titleView, beltView } from "./views/titles.js";
import { groupView } from "./views/groups.js";
import { gslug } from "./views/wimage.js";
import { groupLogo } from "./assets.js";
import { pnNew } from "./views/patchnotes.js";
import { tccgView, tccgTop, TICON, TNAV, navTab } from "./views/tccg.js";
import "./redir.js";
import { settle as tcgSettle, pendingCount as tcgPending } from "./tcg/trade.js";
import { keepLocal as tcgKeep, flushWait as tcgFlush } from "./tcg/store.js";
import { playerView } from "./views/player.js";
import { searchView, wrestlerView, fillWiki, afterSearch } from "./views/search.js";
import { eventView, fillEvent } from "./views/event.js";
import { syncFollowed } from "./views/admin.js";
import { authView, settingsView, profileView, editProfileView, applyTheme } from "./views/account.js";
import { chatListView, newChatView, convView, renderMsgs, setupComposer, loadUsers, validConv, chatBadge, isMuted, convInfoView, afterConvInfo, applyTheme as applyChatTheme, refreshQuickEmoji } from "./views/chat.js";
import "./modals.js";
import "./applinks.js";
import * as demoBackend from "./backend/demo.js";
import { membersView, loadMembers } from "./views/members.js";
import { favsView } from "./views/favs.js";
import { hlView } from "./views/highlights.js";
import { liveNow } from "./views/catalog.js";
import { onFriends, onFeuds, resetSocial, socialBadge } from "./social.js";
import { parisDay, parisHour } from "./time.js";
import { notifsView, notifUnread, popNotif, markNotifsSeen } from "./views/notifs.js";
import { activityView } from "./views/activity.js";
import { storylineView } from "./views/storyline.js";
import { renderWComments, wslug } from "./views/comments.js";
import { rosterView } from "./views/roster.js";
import { pollsView, syncBabies } from "./views/polls.js";
import { picksView, pickView } from "./views/picks.js";
import { ideasView } from "./views/ideas.js";
import { loadThread } from "./views/activity.js";
import { mountBg, armMusic, refreshMedia, updateMusicBtn } from "./media.js";
import { trophiesView, checkTrophies } from "./views/trophies.js";
import { mountTicker } from "./views/ticker.js";
import { renderWImage } from "./views/wimage.js";
import { loadPushCfg, syncPush, resetPushSync } from "./push.js";
import "./share.js";
import { wantView, syncWants } from "./want.js";
import { jeuxView, GAMES_ICON } from "./views/jeux.js";
import { qsjView } from "./views/qsj.js";
import { deckView } from "./deck/view.js";
import { universView, univOn } from "./views/univers.js";

let route = { name: "home" }, routeSubs = [], userSubs = [], dirty = false, searchFocused = false;
const NEEDS_USER = { settings: 1, editprofile: 1, chat: 1, newchat: 1, conv: 1, convinfo: 1, profile: 1, members: 1, favs: 1, notifs: 1, activity: 1, ideas: 1, trophies: 1 };
const FORM_VIEWS = { auth: 1, settings: 1, editprofile: 1 };
const REL = {
  home: ["content", "images", "history", "auth", "tick", "profile", "spoil", "activity", "polls", "pollVotes", "picks", "hof", "push", "ann"], promo: ["content", "images", "history", "auth", "tick", "spoil", "polls"],
  profile: ["profile", "profiles", "tcg", "history", "otherHistory", "auth", "friends", "feuds", "blocks", "memberFriends", "tick", "slammys", "myact", "pollVotes", "ideas"], chat: ["room", "convs", "reads", "profiles", "auth", "blocks"],
  convinfo: ["convs", "reads", "profiles", "auth", "blocks", "room", "msgs"], newchat: ["users", "auth"], settings: ["auth", "history", "profile", "route", "reports", "blocks", "profiles", "images", "media", "ideas", "push", "ann", "content"], editprofile: ["profile", "auth", "profiles"], auth: ["auth"],
  matches: ["route", "history", "auth", "content"], wrestler: ["profile", "spoil", "history", "auth", "content"], search: [], titles: ["history", "spoil", "content"], title: ["history", "spoil", "content"], belt: ["content"], group: ["content", "auth"], tccg: ["auth", "profile", "content", "tcg", "history"], player: ["content"], autre: ["content"], passes: ["content", "history", "tick"], tournois: ["content"], serie: ["content"], tournoi: ["content", "auth"],
  notifs: ["notifs", "profiles", "reads", "blocks", "ann"], activity: ["activity", "profiles", "blocks", "areplies"], storyline: ["content", "history", "auth"], roster: ["profile", "content"],
  members: ["activity", "areplies", "polls", "pollVotes", "picks", "content", "history", "users", "friends", "feuds", "blocks", "profiles", "auth", "tick"], favs: ["profile", "profiles", "friends", "auth", "content"], hl: ["history", "spoil", "content"],
  event: ["event", "history", "auth", "activity", "links", "profiles", "content"], want: ["history", "auth", "content", "tick"], cal: ["content", "history", "auth", "images", "spoil", "tick", "picks"],
  polls: ["polls", "pollVotes", "auth", "blocks", "hof", "content", "profiles"], picks: ["content", "picks", "profiles", "auth", "blocks", "tick"], pick: ["content", "picks", "profiles", "auth", "blocks", "tick"],
  ideas: ["ideas", "profiles", "auth", "blocks"], jeux: ["auth", "qsj"], univers: ["univ", "auth"], qsj: ["auth", "qsj", "content", "profile"], deck: ["auth", "tdeck", "tcg", "content", "profile"],
  trophies: ["profile", "profiles", "history", "pollVotes", "picks", "friends", "feuds", "ideas", "myact", "slammys", "auth", "content"],
};

// ---------- navigation ----------
function parse() {
  const parts = (location.hash || "").replace(/^#\/?/, "").split("/").filter(Boolean).map(s => { try { return decodeURIComponent(s); } catch (e) { return s; } });
  switch (parts[0]) {
    case undefined: return { name: "home" };
    case "p": return parts[1] === "Joshi" ? { name: "promo", k: "Joshi", n: "Autre" } : S.P[parts[1]] ? { name: "promo", k: parts[1], n: parts[2] || "" } : { name: "home" };
    case "connexion": case "inscription": case "oubli": return { name: "auth", mode: parts[0] };
    case "parametres": return { name: "settings", sub: parts[1] || "", x: parts[2] || "" };
    case "profil": return { name: "profile", uid: parts[1] || "" };
    case "profil-modifier": return { name: "editprofile" };
    case "chat": return parts[1] === "nouveau" ? { name: "newchat" } : parts[1] ? (parts[2] === "infos" ? { name: "convinfo", id: parts[1] } : { name: "conv", id: parts[1] }) : { name: "chat" };
    case "recherche": return { name: "search", q: parts.slice(1).join("/") };
    case "catcheur": return parts[1] ? { name: "wrestler", q: parts[1].slice(0, 60), wt: parts[2] === "w" ? parts.slice(3).join("/").slice(0, 120) : "" } : { name: "search", q: "" };
    case "matchs": return { name: "matches" };
    case "titres": return S.P[parts[1]] ? { name: "titles", k: parts[1], n: parts[2] || "" } : { name: "home" };
    case "titre": return { name: "title", id: parts[1] || "" };
    case "ceinture": return { name: "belt", key: (parts.slice(1).join("/") || "").slice(0, 80) };
    case "groupe": return parts[1] ? { name: "group", id: parts[1].slice(0, 80) } : { name: "search", q: "" };
    case "tccg": return { name: "tccg", tab: parts[1] || "", sub: parts[2] || "", id: parts[3] || "" };
    case "autre": return { name: "autre" };
    case "jeux": return { name: "jeux" };
    case "qsj": return { name: "qsj", tab: parts[1] || "" };
    case "deck": return { name: "deck", a: parts[1] || "", b: parts[2] || "" };
    case "univers": return { name: "univers", a: parts[1] || "", b: parts[2] || "", c: parts[3] || "" };
    case "passes": return { name: "passes", k: parts[1] || "", n: parts[2] || "" };
    case "tournois": return parts[1] ? { name: "serie", id: parts[1] } : { name: "tournois" };
    case "tournoi": return { name: "tournoi", id: parts[1] || "" };
    case "player": return { name: "player", a: parts[1] || "", b: parts[2] || "", c: parts[3] || "" };
    case "membres": return { name: "members", tab: parts[1] || "" };
    case "favoris": return { name: "favs" };
    case "notifs": return { name: "notifs" };
    case "activite": return { name: "activity", id: parts[1] || "" };
    case "sondages": return { name: "polls" };
    case "pronostics": return { name: "picks" };
    case "pronostic": return S.P[parts[1]] && parts[2] ? { name: "pick", k: parts[1], d: parts[2] } : { name: "picks" };
    case "idees": return { name: "ideas" };
    case "trophees": return { name: "trophies", uid: parts[1] || "" };
    case "aregarder": return { name: "want" };
    case "storyline": return { name: "storyline", id: parts[1] || "" };
    case "roster": return S.P[parts[1]] || (S.rosters || {})[parts[1]] ? { name: "roster", k: parts[1], g: parts[2] || "" } : { name: "home" };
    case "hl": return S.P[parts[1]] ? { name: "hl", k: parts[1], show: parts[2] || "PLE", d: parts[3] || "" } : { name: "home" };
    case "evenement": return parts[1] ? { name: "event", ref: parts.slice(1).join("/").slice(0, 160) } : { name: "search", q: "" };
    case "ev": return S.P[parts[1]] ? { name: "cal", k: parts[1], show: parts[2] || "PLE", d: parts[3] || "", t: parts[3] === "-" ? (parts[4] || "") : "" } : { name: "home" };
    default: return { name: "home" };
  }
}

// mode TCCCG « collant » : on reste en noir et doré en passant par le profil, les paramètres ou les trophées
let tgMode = false;
const TG_KEEP = { profile: 1, settings: 1, editprofile: 1, trophies: 1 };
// TCC Deck (25 déc., 2e version) : dans le cadre du TCCCG (en-tête avec les ressources, barre du bas du TCCCG), seulement pour le modo
const deckTg = () => route.name === "deck" && !!S.realAdmin;
const tgOn = () => !!S.user && (route.name === "tccg" || deckTg() || (tgMode && !!TG_KEEP[route.name] && (!route.uid || !S.user || route.uid === S.user.uid)));
ACT.editmode = () => {
  if (!S.realAdmin) return;
  S.isAdmin = !S.isAdmin; lsSet("ctv.edit", S.isAdmin ? "1" : null);
  document.body.classList.toggle("editing", S.isAdmin);
  toast(S.isAdmin ? "✏️ Mode modification activé : toutes les options du modo sont visibles" : "Mode modification coupé : tu vois l’app comme un membre", { ms: 3500 });
  render(); updateHeader();
};
function onRoute() {
  routeSubs.forEach(u => u()); routeSubs = []; dirty = false;
  const prevName = route.name;
  route = parse();
  if (route.name === "tccg" || route.name === "deck") tgMode = true; else if (!TG_KEEP[route.name]) tgMode = false;
  if (route.name !== "search" || prevName !== "search") searchFocused = false;
  if (NEEDS_USER[route.name] && !S.user) {
    if (S.authReady) { if (route.name === "chat" || route.name === "conv") toast("Connecte-toi pour discuter"); location.replace("#/connexion"); return; }
  }
  if (route.name === "auth" && S.user) { location.replace("#/profil"); return; }
  if (route.name === "profile" && S.user) {
    if (!route.uid) route.uid = S.user.uid;
    if (route.uid !== S.user.uid) {
      need(route.uid);
      const id = route.uid;
      routeSubs.push(B.watchHistory(id, list => { S.otherHistory[id] = list; changed("otherHistory"); }));
      routeSubs.push(B.watchFriends(id, list => { S.memberFriends[id] = list; list.forEach(f => f.members.forEach(need)); changed("memberFriends"); }));
    }
  }
  if ((route.name === "profile" || route.name === "editprofile") && S.user) {
    const bu = route.name === "profile" ? route.uid : S.user.uid;
    if (S.banners[bu] === undefined) B.getBanner(bu).then(src => { S.banners[bu] = src || ""; changed("profiles"); }).catch(() => { S.banners[bu] = ""; });
  }
  if ((route.name === "conv" || route.name === "convinfo") && S.user) {
    if (!validConv(route.id)) { location.replace("#/chat"); return; }
    if (route.id !== "general") {
      const id = route.id;
      routeSubs.push(B.watchMessages(id, list => { S.convMsgs[id] = list; list.forEach(m => need(m.uid)); changed("msgs"); }));
    }
  }
  if (route.name === "activity" && route.id && S.user) {
    const id = route.id;
    routeSubs.push(B.watchReplies(id, list => { S.areplies[id] = list; changed("areplies"); }));
    loadThread(id);
  }
  if (route.name === "newchat" && S.user) loadUsers();
  if (route.name === "members" && S.user) loadMembers(true);
  if (route.name === "wrestler") {
    const w = wslug(route.q);
    routeSubs.push(B.watchWComments(w, list => { S.wcomments[w] = list; list.forEach(c => need(c.uid)); renderWComments(); }));
    routeSubs.push(B.watchWImage(w, d => { S.wimg = S.wimg || {}; S.wimg[w] = d; renderWImage(); }));
  }
  // commentaires d'une vidéo du TCC Play
  if (route.name === "player" && route.a === "v") {
    const w = wslug("video " + route.b);
    routeSubs.push(B.watchWComments(w, list => { S.wcomments[w] = list; list.forEach(c => need(c.uid)); renderWComments(); }));
  }
  // logo d'un groupe ajouté par un membre (seulement s'il n'a pas de logo dans le dossier de l'admin)
  if (route.name === "group" && !groupLogo(route.id) && S.user) {
    const w = gslug(route.id);
    routeSubs.push(B.watchWImage(w, d => { S.wimg = S.wimg || {}; S.wimg[w] = d; renderWImage(); }));
  }
  render();
  if (route.name !== "conv") window.scrollTo(0, 0);
}

// ---------- affichage ----------
function render() {
  const app = document.getElementById("app"), tabs = document.getElementById("tabs");
  document.body.classList.toggle("inconv", route.name === "conv");
  tabs.innerHTML = (route.name === "home" || route.name === "promo" || route.name === "autre") ? tabsView(route) : "";
  mountBg(route);
  mountTicker(route);
  document.body.classList.toggle("wide", route.name === "home");
  document.body.classList.toggle("tccg", tgOn());
  document.body.classList.toggle("univ", route.name === "univers" && univOn()); // mode Univers : plein écran, sa propre barre latérale
  document.body.classList.toggle("tgfull", (route.name === "tccg" && route.tab === "combat") || (route.name === "deck" && route.a === "match" && !!S.dk && !!S.dk.M && (S.dk.M.phase === "play" || S.dk.M.phase === "pend")) || !!document.querySelector(".tsum2, .ttrain")); // combat : barres cachées
  document.body.classList.toggle("tdeck", route.name === "deck"); // TCC Deck (25 déc.)
  let h = "";
  const waiting = NEEDS_USER[route.name] && !S.user;
  if (waiting) h = '<p class="empty">Chargement…</p>';
  else switch (route.name) {
    case "home": h = homeView(); break;
    case "promo": h = route.k === "Joshi" ? joshiAutreView() : route.n ? showView(route.k, route.n) : promoView(route.k); break;
    case "auth": h = authView(route.mode); break;
    case "settings": h = settingsView(route.sub, route.x); break;
    case "profile": h = profileView(route.uid); break;
    case "editprofile": h = editProfileView(); break;
    case "chat": h = chatListView(); break;
    case "newchat": h = newChatView(); break;
    case "conv": h = convView(route.id); break;
    case "convinfo": h = convInfoView(route.id); break;
    case "search": h = searchView(route.q); break;
    case "wrestler": h = wrestlerView(route.q); break;
    case "matches": h = matchesView(); break;
    case "titles": h = titlesView(route.k, route.n); break;
    case "title": h = titleView(route.id); break;
    case "belt": h = beltView(route.key); break;
    case "group": h = groupView(route.id); break;
    case "tccg": h = tccgView(route.tab, route.sub, route.id); break;
    case "autre": h = autreView(); break;
    case "jeux": h = jeuxView(); break;
    case "qsj": h = qsjView(route.tab); break;
    case "deck": h = deckView(route.a, route.b); break;
    case "univers": h = universView(route.a, route.b, route.c); break;
    case "passes": h = pastView(route.k, route.n); break;
    case "tournois": h = tournoisView(); break;
    case "serie": h = serieView(route.id); break;
    case "tournoi": h = tournoiView(route.id); break;
    case "player": h = playerView(route.a, route.b, route.c); break;
    case "members": h = membersView(route.tab); break;
    case "favs": h = favsView(); break;
    case "hl": h = hlView(route.k, route.show, route.d); break;
    case "notifs": h = notifsView(); break;
    case "activity": h = activityView(route.id); break;
    case "polls": h = pollsView(); break;
    case "picks": h = picksView(); break;
    case "pick": h = pickView(route.k, route.d); break;
    case "ideas": h = ideasView(); break;
    case "trophies": h = trophiesView(route.uid); break;
    case "want": h = wantView(); break;
    case "storyline": h = storylineView(route.id); break;
    case "roster": h = rosterView(route.k, route.g); break;
    case "event": h = eventView(route.ref); break;
    case "cal": h = evPageView(route.k, route.show, route.d, route.t); break;
  }
  app.innerHTML = h;
  if (route.name !== "conv") applyChatTheme("");
  if (route.name === "conv" && !waiting) { renderMsgs(route.id, true); setupComposer(); markRead(); }
  if (route.name === "convinfo" && !waiting) afterConvInfo(route.id);
  if (route.name === "wrestler") { fillWiki(route.q, route.wt); renderWComments(); renderWImage(); }
  if (route.name === "group") renderWImage();
  if (route.name === "player" && route.a === "v") renderWComments();
  if (route.name === "event") fillEvent(route.ref);
  if (route.name === "search") afterSearch();
  if (route.name === "notifs") markNotifsSeen();
  if (route.name === "search" && !searchFocused) { searchFocused = true; const q = document.getElementById("q"); if (q) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); } }
  const foot = document.getElementById("foot");
  foot.innerHTML = (S.demo ? '<div class="demo">' + (S.fbError ? "<b>Connexion à Firebase impossible</b> (vérifie js/config.js). " : "") +
    "Mode démo : les comptes, messages et notes sont enregistrés seulement dans ce navigateur. Pour que tout le monde puisse s’inscrire et discuter, suis le guide d’installation Firebase.</div>" : "") +
    "<footer>Calendrier, articles et résumés mis à jour automatiquement. Dates susceptibles de changer.</footer>";
  updateHeader();
}

// Barre de navigation du bas : Accueil · Recherche · Membres · Messages · Profil
const NAV = [["home", "#/", "Accueil", "home"], ["player", "#/player", "TCC Play", "tplay"], ["jeux", "#/jeux", "Jeux", "games"], ["members", "#/membres", "Membres", "globe"], ["chat", "#/chat", "Messages", "chat"], ["me", "#/profil", "Profil", "user"]];
function navOn(id) {
  const r = route.name;
  if (id === "home") return r === "home" || r === "promo" || r === "titles" || r === "title" || r === "matches" || r === "hl" || r === "polls" || r === "picks" || r === "pick" || r === "cal";
  if (id === "search") return r === "search" || r === "wrestler" || r === "event";
  if (id === "player") return r === "player";
  if (id === "jeux") return r === "jeux" || r === "univers" || r === "qsj" || r === "deck";
  if (id === "members") return r === "members" || (r === "profile" && S.user && route.uid && route.uid !== S.user.uid);
  if (id === "chat") return r === "chat" || r === "conv" || r === "newchat" || r === "convinfo";
  if (id === "me") return (r === "profile" && (!S.user || !route.uid || route.uid === S.user.uid)) || r === "settings" || r === "editprofile" || r === "auth" || r === "ideas" || r === "trophies";
  return false;
}
const cnt = n => n > 99 ? "99+" : String(n);
function updateHeader() {
  const n = chatBadge(), soc = socialBadge();
  const nav = document.getElementById("bnav"), top = document.querySelector("header.top");
  // mode TCCCG (modérateur) : en-tête et barre du bas noir et doré
  const tg = tgOn();
  if (top) {
    if (tg) { if (!top.dataset.tv) top.dataset.tv = top.innerHTML; top.innerHTML = tccgTop(); }
    else if (top.dataset.tv) { top.innerHTML = top.dataset.tv; delete top.dataset.tv; }
  }
  if (nav && tg) { const np = tcgPending(); nav.innerHTML = TNAV.map(x => '<a class="bn' + ((route.name === "deck" ? "match" : navTab(route.tab)) === x[0] ? " on" : "") + '" href="#/tccg' + (x[0] ? "/" + x[0] : "") + '"><span class="bni">' + TICON[x[2]] + (x[0] === "echange" && np ? '<i class="bdot">' + np + "</i>" : "") + "</span><small>" + x[1] + "</small></a>").join(""); }
  else if (nav) nav.innerHTML = NAV.map(x => {
    const badge = x[0] === "chat" ? n : x[0] === "members" ? soc : 0, pdot = x[0] === "me" && S.user && pnNew();
    const href = x[0] === "me" && !S.user ? "#/connexion" : x[1];
    const ico = x[0] === "me" && S.user ? avatar(S.profile || {}, 26) : x[3] === "games" ? GAMES_ICON : x[3] === "tplay" ? TPLAY_ICON : ICON[x[3]];
    return '<a class="bn' + (navOn(x[0]) ? " on" : "") + '" href="' + href + '"' + (navOn(x[0]) ? ' aria-current="page"' : "") + '><span class="bni">' + ico + (badge ? '<span class="badge">' + cnt(badge) + "</span>" : pdot ? '<span class="badge pdotb" aria-label="nouveauté"></span>' : "") + "</span><small>" + x[2] + "</small></a>";
  }).join("");
  const fav = document.getElementById("favbtn");
  if (fav) fav.classList.toggle("on", route.name === "favs");
  const eb = document.getElementById("editbtn"); if (eb) { eb.hidden = !S.realAdmin; eb.classList.toggle("on", !!S.isAdmin); }
  const nb = document.getElementById("notifbtn"), nu = notifUnread();
  const tb = document.getElementById("trobtn"); if (tb) { tb.hidden = !S.user; tb.classList.toggle("on", route.name === "trophies"); }
  if (nb) { nb.hidden = !S.user; nb.innerHTML = ICON.bell + (nu ? '<span class="badge">' + cnt(nu) + "</span>" : ""); nb.classList.toggle("on", route.name === "notifs"); }
  document.title = (n + soc + nu ? "(" + (n + soc + nu) + ") " : "") + "TCC TV";
}

// trophées : on recalcule (en différé) quand mes données changent
let babT = null;
const TRO_KEYS = { history: 1, pollVotes: 1, picks: 1, feuds: 1, myact: 1, ideas: 1, profile: 1, content: 1 };
onChange(what => {
  if (TRO_KEYS[what]) checkTrophies();
  if (what === "hof" || what === "pollVotes" || what === "polls") { clearTimeout(babT); babT = setTimeout(syncBabies, 3000); }
  updateHeader();
  if (what === "media") refreshMedia(route);
  if (route.name === "wrestler" && (what === "profiles" || what === "blocks")) { renderWComments(); renderWImage(); return; }
  if (route.name === "notifs" && what === "notifs") markNotifsSeen();
  if (route.name === "conv") {
    if (["room", "msgs", "profiles", "convs", "reads"].indexOf(what) >= 0) { renderMsgs(route.id); markRead(); refreshQuickEmoji(route.id); }
    if (what === "profiles" || what === "auth" || what === "convs" || what === "reads") { const hd = document.querySelector(".convhead"); if (hd && S.user) { const tmp = document.createElement("div"); tmp.innerHTML = convView(route.id); hd.replaceWith(tmp.firstChild); } }
    return;
  }
  if (what === "route") return render();
  // recherche en cours dans les paramètres d'une discussion : on ne redessine pas sous les doigts
  if (route.name === "convinfo" && document.activeElement && document.activeElement.id === "cq") return;
  if (FORM_VIEWS[route.name] && dirty) return;
  if ((REL[route.name] || []).indexOf(what) >= 0) render();
});
document.addEventListener("input", e => { if (e.target.closest("#app form")) dirty = true; });

// ---------- lu / non lu ----------
const marking = {};
function markRead() {
  if (!S.user || route.name !== "conv" || document.hidden) return;
  if (route.id === "general") {
    const last = S.room[S.room.length - 1];
    if (last && last.at > (S.reads.general || 0) && !marking.general) { marking.general = 1; B.markRoomRead(S.user.uid).catch(() => {}).finally(() => { marking.general = 0; }); }
  } else {
    const c = S.convs.find(x => x.id === route.id), me = S.user.uid, rr = !S.reads.rrOff;
    // « Vu » : on prévient l'autre qu'on a lu son dernier message (si les confirmations de lecture sont activées)
    const needSeen = c && rr && c.last && c.last.uid !== me && c.last.at > ((c.seen || {})[me] || 0);
    if (c && ((c.unread && c.unread[me] > 0) || needSeen) && !marking[c.id]) { marking[c.id] = 1; B.markDMRead(c.id, me, rr).catch(() => {}).finally(() => { marking[c.id] = 0; }); }
  }
  // discussion marquée « non lue » : redevient lue à l'ouverture
  const cp = (S.reads.cp || {})[route.id];
  if (cp && cp.unr && !marking["u" + route.id]) { marking["u" + route.id] = 1; B.setChatPref(S.user.uid, route.id, { unr: false }).catch(() => {}).finally(() => { marking["u" + route.id] = 0; }); }
}
document.addEventListener("visibilitychange", markRead);

popup.tries = {};
function popup(m, convId) {
  if (route.name === "conv" && route.id === convId && !document.hidden) return;
  if (isMuted(convId)) return;
  if (!S.profiles[m.uid] && (popup.tries[m.at] = (popup.tries[m.at] || 0) + 1) < 6) { setTimeout(() => popup(m, convId), 300); return; }
  const n = chatBadge();
  toast("💬 " + (convId === "general" ? "Gorilla Position · " : "") + nameOf(m.uid) + " : " + (m.text || (m.gif ? "GIF" : "📷 Photo")).slice(0, 90) + (n ? "\n" + n + " message" + (n > 1 ? "s" : "") + " à lire" : ""),
    { top: true, ms: 5000, onClick: () => { location.hash = "#/chat/" + encodeURIComponent(convId); } });
}

// ---------- compte connecté ----------
function onUser(u) {
  userSubs.forEach(f => f()); userSubs = [];
  S.user = u; S.authReady = true; S.profile = null; S.history = {}; S.room = []; S.convs = []; S.reads = {}; S.convMsgs = {};
  S.friends = []; S.feuds = []; S.blocks = []; S.reports = []; S.users = null; S.memberFriends = {}; S.notifs = []; S.activity = []; resetSocial();
  S.fsPolls = []; S.pollVotes = []; S.picks = []; S.ideas = []; S.areplies = {}; S.athread = {}; S.banners = {}; S.myAct = []; S.slammys = []; S.hof = {}; S.hofReady = false;
  S.push = null; S.ann = []; resetPushSync();
  // le modo voit l'app comme un membre ; le bouton ✏️ (lui seul le voit) active les options de modification partout
  S.realAdmin = !!u && (S.demo ? u.uid === B.demoAdmin() : (!!ADMIN_UID && u.uid === ADMIN_UID));
  S.isAdmin = S.realAdmin && lsGet("ctv.edit") === "1";
  document.body.classList.toggle("editing", S.isAdmin);
  if (u) {
    const me = u.uid;
    if (S.realAdmin) setTimeout(() => syncFollowed(false), 4000);
    userSubs.push(B.watchUser(me, p => { S.profile = p; changed("profile"); }));
    userSubs.push(B.watchHistory(me, list => { const m = {}; list.forEach(x => { m[x.id] = x; }); S.history = m; changed("history"); syncWants(); }));
    let readsInit = false;
    userSubs.push(B.watchReads(me, r => { S.reads = r || {}; if (!readsInit && !S.reads.general) B.markRoomRead(me).catch(() => {}); readsInit = true; changed("reads"); }));
    let roomInit = false, roomMax = 0;
    userSubs.push(B.watchRoom(list => {
      S.room = list; list.forEach(m => need(m.uid));
      if (roomInit) list.filter(m => m.at > roomMax && m.uid !== me && S.blocks.indexOf(m.uid) < 0).slice(-1).forEach(m => popup(m, "general"));
      roomInit = true; list.forEach(m => { if (m.at > roomMax) roomMax = m.at; });
      changed("room");
    }));
    let convInit = false; const lastAt = {};
    userSubs.push(B.watchConvs(me, list => {
      S.convs = list;
      list.forEach(c => {
        c.members.forEach(need);
        if (convInit && c.last && c.last.uid !== me && c.last.at > (lastAt[c.id] || 0) && S.blocks.indexOf(c.last.uid) < 0) popup(c.last, c.id);
        if (c.last) lastAt[c.id] = Math.max(lastAt[c.id] || 0, c.last.at);
      });
      convInit = true; changed("convs");
    }));
    userSubs.push(B.watchBlocks(me, list => { S.blocks = list || []; changed("blocks"); }));
    userSubs.push(B.watchFriends(me, onFriends));
    userSubs.push(B.watchFeuds(me, onFeuds));
    let nInit = false; const nSeen = {};
    userSubs.push(B.watchNotifs(me, list => {
      S.notifs = list || [];
      S.notifs.forEach(x => { need(x.from); if (nInit && !nSeen[x.id] && route.name !== "notifs") popNotif(x); nSeen[x.id] = 1; });
      nInit = true; changed("notifs");
    }));
    userSubs.push(B.watchActivity(list => { S.activity = list || []; S.activity.forEach(a => need(a.uid)); changed("activity"); }));
    userSubs.push(B.watchPolls(list => { S.fsPolls = list || []; changed("polls"); }));
    userSubs.push(B.watchPollVotes(list => { S.pollVotes = list || []; changed("pollVotes"); }));
    userSubs.push(B.watchPicks(list => { S.picks = list || []; changed("picks"); }));
    userSubs.push(B.watchIdeas(list => { S.ideas = list || []; changed("ideas"); }));
    userSubs.push(B.watchMyActivity(me, list => { S.myAct = list || []; changed("myact"); }));
    userSubs.push(B.watchHof(m => { S.hof = m || {}; S.hofReady = true; changed("hof"); }));
    userSubs.push(B.watchSlammys(list => { S.slammys = list || []; (list || []).forEach(x => need(x.uid)); changed("slammys"); }));
    userSubs.push(B.watchPush(me, d => { S.push = d || {}; changed("push"); syncPush(); }));
    let annInit = false; const annSeen = {};
    userSubs.push(B.watchAnnonces(list => {
      S.ann = list || [];
      // nouvelle annonce pendant que l'app est ouverte : petit message en haut
      if (annInit) S.ann.filter(a => !annSeen[a.id] && a.by !== me && Date.now() - a.at < 3600e3).slice(0, 1).forEach(a => toast("📣 " + a.t + (a.x ? "\n" + a.x.slice(0, 120) : ""), { top: true, ms: 7000, onClick: () => { location.hash = a.h && a.h.indexOf("#/") === 0 ? a.h : "#/notifs"; } }));
      S.ann.forEach(a => { annSeen[a.id] = 1; }); annInit = true; changed("ann");
    }));
    S.tcg = null; S.tcgReady = false; S.tcgSrv = null;
    let tcgFirst = true, tcgUn = null, tcgOff = false;
    // partie TCCCG : prête seulement quand Firebase l'a envoyée ; en cas d'erreur on garde ce qui est affiché et on réessaie
    const tcgSub = () => { tcgUn = B.watchTcg(me, (d, ok) => {
      if (ok === false) { S.tcgReady = false; changed("tcg"); if (!tcgOff) setTimeout(() => { if (!tcgOff) { try { tcgUn && tcgUn(); } catch (e) {} tcgSub(); } }, 5000); return; }
      S.tcg = d; S.tcgSrv = d ? JSON.parse(JSON.stringify(d)) : null; const was = S.tcgReady; S.tcgReady = true; tcgKeep(me, d); changed("tcg");
      if (!was) tcgFlush();
      if (tcgFirst && d) { tcgFirst = false; setTimeout(tcgSettle, 500); } }); };
    tcgSub(); userSubs.push(() => { tcgOff = true; try { tcgUn && tcgUn(); } catch (e) {} });
    userSubs.push(B.watchTcgx(list => { S.tcgx = list || []; changed("tcg"); setTimeout(tcgSettle, 300); }));
    if (S.realAdmin) userSubs.push(B.watchReports(list => { S.reports = list || []; list.forEach(r => { need(r.by); need(r.target); }); changed("reports"); }));
  }
  changed("auth");
  onRoute();
}

// ---------- évènements globaux ----------
document.addEventListener("click", e => {
  const el = e.target.closest("[data-act]"); if (!el) return;
  const f = ACT[el.dataset.act]; if (!f) return;
  e.preventDefault(); e.stopPropagation(); f(el, e);
});
document.addEventListener("submit", e => {
  const f = e.target.closest("form[data-form]");
  if (f && FORM[f.dataset.form]) { e.preventDefault(); FORM[f.dataset.form](f); }
});
ACT.favs = () => { if (S.user) location.hash = "#/favoris"; else { toast("Connecte-toi pour suivre tes catcheurs favoris"); location.hash = "#/connexion"; } };

// Toutes les minutes : direct qui commence ou se termine, sablier ⏳ des feuds à 18 h, nouveau jour (minuit à Paris)
let tickSig = "";
function tick() {
  const sig = liveNow().map(e => e.k + e.show + e.d).join(",") + "|" + (parisHour() >= 18) + "|" + parisDay();
  if (sig !== tickSig) { const first = !tickSig; tickSig = sig; if (!first) changed("tick"); }
}

// Robot GitHub (data/feed.json) : articles ajoutés à l'actu, vidéos officielles ajoutées aux highlights de chaque show
function mergeFeed(f) {
  if (!f) return;
  S.feedAt = f.at || "";
  const news = (S.news && S.news.items) || [], seen = {};
  news.forEach(a => { seen[a.u] = 1; });
  const add = (f.items || []).filter(a => a && a.u && a.t && !seen[a.u]);
  if (add.length) S.news = Object.assign({}, S.news, { items: news.concat(add).sort((a, b) => String(b.d).localeCompare(String(a.d))) });
  Object.keys(f.yt || {}).forEach(key => {
    const h = S.highlights[key] && typeof S.highlights[key] === "object" ? S.highlights[key] : {}, v = Array.isArray(h.v) ? h.v : [], ids = {};
    v.forEach(x => { ids[x.id] = 1; });
    const more = (f.yt[key] || []).filter(x => x && x.id && !ids[x.id]);
    if (more.length) S.highlights[key] = Object.assign({}, h, { v: v.concat(more) });
  });
}

// ---------- rechargement automatique des infos (retour sur l'app, et toutes les 30 min) ----------
let contentSig = "", lastRefresh = Date.now(), refreshing = false;
const sigOf = c => [JSON.stringify(c.updated || {}), JSON.stringify(c.links || {}).length, JSON.stringify(c.tournaments || {}).length, JSON.stringify(c.tcgCfg || {}).length, (c.feed && c.feed.at) || "", ((c.news && c.news.items) || []).length, JSON.stringify(c.highlights || {}).length, JSON.stringify(c.titles || []).length,
  JSON.stringify(c.P || {}).length, (c.polls || []).length, (c.storylines || []).length, JSON.stringify(c.recaps || {}).length, (c.matches || []).length, JSON.stringify(c.media || {}).length, Object.keys(c.photos || {}).length, JSON.stringify(c.groups || {}).length, (c.patch || []).length, JSON.stringify(c.art || {}).length].join("|");
const typing = () => document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
async function refreshContent() {
  if (refreshing) return;
  // pas de redessin sous les doigts pendant qu'on écrit : on réessaie dans une minute
  if (typing()) { setTimeout(refreshContent, 60e3); return; }
  refreshing = true; lastRefresh = Date.now();
  try {
    const c = await loadContent(), sig = sigOf(c);
    if (sig === contentSig) return;
    const oldNews = ((S.news && S.news.items) || []).length;
    contentSig = sig;
    S.P = c.P; S.news = c.news; S.recaps = c.recaps || {}; S.matches = c.matches || []; S.titles = c.titles || []; S.titlesUpdated = c.titlesUpdated || "";
    S.highlights = c.highlights || {}; S.wrestlers = c.wrestlers || {}; S.storylines = c.storylines || []; S.rosters = c.rosters || {}; S.rostersSrc = c.rostersSrc || {};
    const mediaNew = c.media && JSON.stringify(c.media) !== JSON.stringify(S.media);
    S.sources = c.sources || []; S.updated = c.updated || {}; S.polls = c.polls || []; if (mediaNew) S.media = c.media; S.photos = c.photos || S.photos; S.bank = c.bank || S.bank || {}; S.photosMerged = c.photosMerged || S.photosMerged || {}; S.art = c.art || S.art; S.groups = c.groups || S.groups; S.patch = c.patch || S.patch; S.links = c.links || S.links; S.tournaments = c.tournaments || S.tournaments; S.tcgCfg = c.tcgCfg || S.tcgCfg; S.finishers = c.finishers || S.finishers; S.palmares = c.palmares || S.palmares; S.bdd = c.bdd || S.bdd;
    mergeFeed(c.feed);
    changed("content"); if (mediaNew) changed("media");
    const more = ((S.news && S.news.items) || []).length - oldNews;
    toast("🆕 Nouvelles infos" + (more > 0 ? " · " + more + " article" + (more > 1 ? "s" : "") : ""), { ms: 3500 });
  } catch (e) {} finally { refreshing = false; }
}
document.addEventListener("visibilitychange", () => { if (!document.hidden && Date.now() - lastRefresh > 2 * 60e3) refreshContent(); });

// ---------- démarrage ----------
async function boot() {
  applyTheme();
  document.getElementById("favbtn").innerHTML = ICON.starF;
  const c = await loadContent(); S.P = c.P; S.news = c.news; S.recaps = c.recaps || {}; S.matches = c.matches || []; S.titles = c.titles || []; S.titlesUpdated = c.titlesUpdated || "";
  S.highlights = c.highlights || {}; S.wrestlers = c.wrestlers || {}; S.storylines = c.storylines || []; S.rosters = c.rosters || {}; S.rostersSrc = c.rostersSrc || {};
  S.sources = c.sources || []; S.updated = c.updated || {}; S.polls = c.polls || []; S.media = c.media || { bg: {}, music: null }; S.photos = c.photos || {}; S.bank = c.bank || {}; S.photosMerged = c.photosMerged || {}; S.art = c.art || {}; S.groups = c.groups || {}; S.patch = c.patch || []; S.links = c.links || {}; S.tournaments = c.tournaments || {}; S.tcgCfg = c.tcgCfg || {}; S.finishers = c.finishers || {}; S.palmares = c.palmares || null; S.bdd = c.bdd || null;
  mergeFeed(c.feed); contentSig = sigOf(c);
  tick(); setInterval(tick, 60000);
  loadPushCfg();
  setInterval(() => { if (!document.hidden) refreshContent(); }, 30 * 60e3);
  armMusic();
  let backend = null;
  if (firebaseConfig) {
    try { backend = await import("./backend/firebase.js"); await backend.init(firebaseConfig); }
    catch (e) { console.error(e); backend = null; S.fbError = true; }
  }
  if (!backend) { backend = demoBackend; S.demo = true; await backend.init(); }
  setBackend(backend);
  B.watchImages(m => { S.images = m || {}; changed("images"); });
  window.addEventListener("hashchange", onRoute);
  onRoute();
  B.onAuth(onUser);
}
boot();
