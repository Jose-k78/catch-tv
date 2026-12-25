# TCC TV — mémo pour Claude

App de catch façon Netflix de Jose (GitHub Jose-k78), en français. PWA statique sur GitHub Pages :
https://jose-k78.github.io/catch-tv/ — dépôt Jose-k78/catch-tv. Firebase : projet `catch-ttc-tv`,
admin (modérateur) `gYOlkXsJc3WedSykoBNyeWg2ELx1`.

## Règles de travail (demandées par Jose, toujours valables)

- **« L'heure du codage »** : toutes ses idées, ajouts, modifications et commentaires sont **mis de côté** (on répond,
  on précise, on pose les questions utiles) et **on ne code que quand il dit « l'heure du codage »**. Ensuite on code
  tout ce qui a été mis de côté, on teste, on publie.
- Réponses en français, simples (il n'est pas développeur). Pas de jargon inutile.
- Commits signés : `git -c user.name="Jose-k78" -c user.email="Jose-k78@users.noreply.github.com" commit`,
  avec à la fin du message les lignes `Co-Authored-By: Claude …` et `Claude-Session: …` demandées par la session.
- Quand il demande des conseils sur l'app, reproposer les idées mises de côté : restreindre la clé API Firebase
  à son site, validation des inscriptions, nom de domaine perso. Il a refusé : mode hors ligne, question spoiler à l'inscription.
- Plus tard, quand il le demandera : les ceintures, les commentaires de feud selon le nombre de jours, un mini TCG.

## Règles de contenu (non négociables)

- Seul l'admin modifie les images et le contenu de l'app. Les images des fiches catcheurs : n'importe quel membre
  les ajoute, l'admin peut les enlever.
- **Vidéos officielles uniquement** dans ce que Claude ajoute (chaînes YouTube officielles, plateformes officielles). Claude ne
  cherche ni n'ajoute jamais de copie piratée (VK Video, OK.ru, archive.org…). Les liens que le modo colle lui-même sont son choix :
  le lecteur reconnaît Dailymotion, Vimeo, OK.ru, VK, archive.org, Twitch, Streamable, Rumble, Facebook, fichiers vidéo (`parseVideo`
  de js/links.js), YouTube est lu par le lecteur YouTube (youtube.com/embed : sans pub pour un compte Premium connecté).
- **Jamais de photos de vraies personnes récupérées sur le web** (pas d'affiches officielles, pas de photos Wikipédia
  de catcheurs ajoutées automatiquement, pas de Smackdown Hotel pour les images). Les seules photos de catcheurs sont
  celles que Jose fournit lui-même : dossier `img/catcheurs/` (sa référence, prioritaire sur l'image d'un membre).
- Matchs de référence d'une fiche : vidéo officielle connue → « ▶ Voir » dans l'app ; sinon simple recherche YouTube
  « noms + événement + full match » (« 🔎 Chercher le match ») et c'est le membre qui choisit la vidéo. Pour NJPW, Stardom
  et Marigold : choix entre YouTube, Dailymotion et la plateforme officielle (`refButton` de js/views/groups.js).
- Spoilers : résultats, champions récents, défenses de titre toujours derrière un spoiler. Dans le bandeau et les
  notifications, un changement de titre s'affiche comme une défense (« 🙈 Défense de titre · Raw du 27 oct. »), avec le
  même texte que le champion ait gardé ou perdu son titre.
- Les clés secrètes ne passent jamais par Claude : la clé GitHub de l'admin reste sur son téléphone (localStorage
  `ctv.ghtoken`) ; FIREBASE_SA, CLOUDFLARE_API_TOKEN et CLOUDFLARE_ACCOUNT_ID sont des secrets GitHub qu'il colle lui-même.

## Architecture

- `index.html` + `js/app.js` (point d'entrée, routage par hash `#/…`, abonnements Firebase, rechargement auto des
  données au retour sur l'app et toutes les 30 min) ; état global `S` et délégation d'événements `ACT` (data-act) /
  `FORM` (data-form) dans `js/state.js` ; `changed(what)` redessine les vues listées dans la table `REL` d'app.js.
- `B` = backend : `js/backend/firebase.js` (Firestore + Auth, SDK depuis gstatic) ou `js/backend/demo.js`
  (localStorage, mêmes fonctions) — toute nouvelle fonction doit exister dans les deux.
- Vues dans `js/views/` : catalog (accueil, promotions, shows, **page d'un événement `#/ev/k/show/date`**), search
  (recherche + fiche catcheur), highlights, titles, ticker (bandeau défilant : un tour complet par onglet, mémoire
  des infos passées), polls, picks (pronostics), chat (Gorilla Position + messages privés, cartes partagées),
  account (profil, paramètres), admin (modération), annonces, trophies, activity, event (archives Wikipédia)…
- `js/wrestlers.js` : `linkNames(texte)` rend cliquables les noms de catcheurs connus (fiches, rosters, champions) —
  partout sauf dans les messages du chat ; `namesIn(texte)`.
- `js/photos.js` : photos des catcheurs (`photoOf(nom)`, `face`, `versus(ligne)` face à face, `faceRow`, `faceImg`) d'après
  `data/photos.json` = { items: { slug: { f: fichier, n: [noms] } } } et les fichiers de `img/catcheurs/` (WebP 300×300).
  Affichées sur la fiche, les résultats de recherche, les sondages, la page d'un événement (affiche + résumé), les résumés
  des shows et les highlights. Le robot tient la liste à jour (`.github/scripts/photos.mjs`, aussi lancé à chaque ajout
  dans le dossier) : nom de fichier = nom du catcheur, la photo la plus récente gagne, > 400 Ko → copie WebP légère.
- `js/assets.js` : images des dossiers de Jose, liste `data/logos.json` = { shows, events, titles, groups } →
  `img/shows/` (logos des shows), `img/events/` (logos des grands événements), `img/titres/` (ceintures), `img/groupes/`
  (logos des tag teams / factions) ; `{ "Nom du fichier": { f, v: [anciennes versions] } }`, **la version la plus récente
  toujours en premier** (`f`). `showLogo`, `eventLogo(e)`, `beltOf(id titre)` (table `BELT`), `archivedBelts()` (anciennes
  ceintures : seulement dans les archives, trouvées par la recherche, page `#/ceinture/nom`), groupes (`groupsOf`, `groupChip`).
- `js/views/groups.js` : fiche d'un tag team / d'une faction `#/groupe/id` (logo, membres actuels / anciens, années,
  matchs de référence) d'après `data/groups.json` ; logo de ses groupes actuels dans un coin de la photo de la fiche catcheur.
  Un membre peut ajouter un logo seulement si le groupe n'en a pas (Firestore `wimages/groupe-…`, l'admin l'enlève).
- `js/views/palmares.js` : palmarès d'un catcheur (titres des 9 promotions, fois, jours — sans spoiler depuis le 4 nov., à la demande de Jose) et
  durée des règnes / records d'un titre, calculés d'après `hist` de `data/titles.json` (historique complet complété chaque
  matin) ou le champ `tt` d'une fiche.
- `js/views/patchnotes.js` : patch notes (`data/patchnotes.json`, `mod: true` = réservé au modérateur) ; Paramètres › Patch
  notes pour tous, Modération › Patch notes pour écrire une note (clé GitHub de l'admin) ; point rouge tant que non lu.
- Fiche catcheur : grande photo agrandie au toucher (`ACT.zoom`, plein écran), image d'un membre toujours possible (en petit
  sous la photo du dossier), rubrique Palmarès. Profil d'un membre : ses catcheurs suivis avec leur photo.
- Feuds : « Lancer une feud » puis « Continuer la feud » ; action du jour tirée au hasard dans `cloudflare/feud-acts.mjs`
  (partagé par l'app et le service des notifications : même action des deux côtés, différente pour chacun).
- TCCCG (`js/views/tccg.js`, `#/tccg/…`) : la partie cartes (TCG), **ouverte à tous les membres connectés depuis le 6 nov.**
  (les réglages restent au modo : `S.isAdmin`), interface noir et doré (`body.tccg`), onglets Accueil / Call Up / Roster / Échange / Shop ;
  dans la barre du bas, on y va par l'onglet « Jeux » (depuis le 18 nov.).
- Plus de photos automatiques Wikimedia ni de page « Crédits photos » (retirées le 30 oct.) : seules les images choisies par
  le modérateur. Fonds animés et musique : copies légères (`media/bg/*-leger.mp4`, `media/music-leger.mp3`, originaux
  gardés), musique en pause par défaut.
- Modération › Images de l'app (`js/views/imagesadmin.js`, `#/parametres/images/<rubrique>`) : choisir la version en
  avant (`f`) parmi les versions (`v`) des photos des catcheurs (3 au plus : `slug-v2/-v3.webp`), ceintures, logos de shows,
  d'événements et de groupes ; ajouter une image (WebP fait dans le navigateur, envoyé avec la clé GitHub de l'admin) ;
  supprimer une version. Le robot `photos.mjs` connaît les versions (une photo déposée à la main passe en avant).
- TCC Play (`js/views/player.js`, `#/player`, dans la barre du bas ; la Recherche est une rubrique de l'accueil + bouton 🔍 en haut
  (`#srchbtn` dans index.html et dev.html), plus d'onglet Recherche ; « 🎲 Au hasard dans TCC Play » = liens du modo tirés au hasard ; logo `TPLAY` / icône `TPLAY_ICON` de js/links.js) : style Prime Video (onglets par
  promotion puis par show, barre de recherche), shows rangés par année / mois / date + « Choisir une date »
  (`#/player/e/K|show|date`) : le lien ⭐ par défaut du modo se lance dans le lecteur de l'app, sinon la 1re vidéo officielle ;
  ⚙️ réglages modo (`#/player/reglages`). Vidéos officielles (feed.yt, highlights, matches.json), j'aime local, commentaires
  `video-<id>`. Jamais d'archive.org ni de VK ajoutés par Claude. Onglet « Autre » (`#/autre`, après Marigold) : WWF/WCW/ECW.
- « Vu en highlights » : entrée d'historique avec rating 0 et comment `"[HL]"` (pas de changement des règles Firestore) ;
  trophées highlights dans trophies.js (hl, hlx, hlp, hls). Badges « CETTE NUIT » (19 h–5 h Paris) / « AUJOURD’HUI » (6 h–18 h), d'après l'heure réelle du show (`dayWord`).
- Babies du mois = tournoi à 8 (`js/views/babies.js`) : document Firestore `polls/bk-AAAA-MM` (type « bracket », 8 noms choisis
  par le modo), votes dans `pollvotes` (poll `bk-AAAA-MM-mN`), 3 votes pour gagner un duel, un duel de plus par jour ; fin du mois
  sans finale → « Pas de babies désignée ». Sondages : « Match nul » ajouté aux dream matchs, « Qui a voté quoi ». Pronostics :
  bouton « Match nul » (valeur `Match nul`), points sur le profil (`pickPoints`).
- Historique : `s_<id>` = note d'une storyline, `f_<id>` = storyline préférée (mêmes champs que les autres notes, pas de
  changement des règles) ; bouton ✏️ pour modifier / supprimer ses notes sur son profil (`editNote` de modals.js).
- Liens du modérateur (`js/links.js`, `data/links.json`) : « Autre visionnage » des shows (`ev:K|show|date`), entrances
  (`ent:Nom`, `entm:Nom`), tournois (`tn:id`), recherche VS (`m:a vs b`) ; YouTube et Dailymotion lus dans l'app. Demandes
  « Je veux voir le show » et signalements de lien / photo / fiche / entrance → collection `reports` (cible `voir:…`, `lien:…`,
  `photo:Nom`, `catcheur:Nom`, `entrance:Nom`) ; à l'ajout du lien, notification aux membres qui l'avaient demandé.
- Shows passés : une seule rubrique « Déjà passés » (accueil, page d'une promotion, page d'un show) + page `#/passes[/K[/show]]` ;
  chaque carte ouvre la page du show (`#/ev/…`) : résumé, résultats (spoiler), highlights, liens officiels, TCC Play, lecteur intégré
  (lien ⭐ du modo, lancé en sourdine). Liens du modo : modifier ✏️, ⭐ par défaut, supprimer ; « story:<id> » pour la storyline.
- TCCCG v2 (`js/tcg/`, cahier des charges de Jose du 2 nov. + ses idées) : partie de chaque joueur dans Firestore `tcg/{uid}`
  (`store.js` : tout le monde commence à zéro, niveau 1→50, ressources $ / Momentum / Pop / Push / gimmicks, objets, médailles,
  cartes `{c, r, lv, xp}`, booster gratuit N/R du jour, tuto, attente des combats). `data.js` : 1 catcheur avec photo = 1 carte
  (rareté de base par célébrité, rareté max N→R / R→SSR / SR→UR / SSR→UR ou LR pour les 2 % du haut), 5 archétypes et leur cycle,
  5 stats, finisher, faction, face/heel ; cartes « version show » (`slug@K|show|date`, 2 j après les résultats, +12 % vainqueur /
  +5 %), cartes champion (`slug#champ`, boost permanent) ; champion en vrai = +10 % tant qu'il a le titre ; objets d'éveil (C/R/E/L/M)
  et de combat. `callup.js` : boosters des shows des 7 derniers jours (5 gimmicks = 3 cartes, 50 = Mega 15), packs de départ (MPP),
  boosters du modo, agents libres (modo) ; animation 3-2-1 / rampe / lueurs / déchirure / slide. `roster.js` : éveil, entraînement,
  fusion des doublons, médailles, virer, favorites. `fight.js` : combats liés aux shows de la semaine (un match = 2 adversaires,
  version show), Dark Match, PLE plus durs ; memory 2 contre 2 par élimination, 3 TAG chacun (IA aussi), objets, soutiens liés
  (+10 %), récompenses du cahier, attente 1 h. `home.js` : accueil, missions, tuto, Shop. `modo.js` (`#/tccg/modo`, aussi dans
  Paramètres › Modération) : tout le réglage dans `data/tcg.json` (cartes, persos créés, taux, objets, boosters, combats, musiques,
  dos des cartes).
- TCCCG (lot du 6 nov.) :
  - cartes aussi pour les catcheurs **sans photo** (rosters + fiches) : carte vide « Image à venir », identifiant = même nom de fichier
    que le robot des photos (`slugOf` de data.js) pour garder la carte quand Jose ajoute la photo ; le modo met l'image (Modo › Cartes ›
    « 🖼️ Sans image ») ; rareté d'après le score, comparée aux cartes avec photo ;
  - la carte prend le **format de son image** (`--ar`, mesuré au chargement de l'image, card.js) ; toucher l'image d'une grande carte = zoom ;
  - Call Up : « ✨ Vitrine » (cartes au max : rareté max, niveau max) ; bouton « 👁️ Cartes » sur chaque booster (vitrine, ⭐ cartes vedettes,
    toutes les cartes possibles) ; **vedettes** = catcheurs du show (booster d'un show, dont le reste = la promotion) ou champions (pack
    de promotion), ×3 par défaut (`featx`) ; en mode ✏️ le modo ajoute / retire / met en vedette / modifie / duplique : `data/tcg.json`
    « bx » = { idBooster: { add, del, feat, nofeat } } ; animation d'invocation : écran géant, rampe, ring dessinés (SVG) ;
  - éditeur de cartes du modo (`ACT.tcgmedit`, 8 nov.) : nom (`name`), années (`years`), promotion (`k`), faction (`fac`), raretés, archétype,
    stats, finisher, gimmick, médailles, boosters, image, buff, masquer ; « ⧉ Dupliquer » (copie complète dans `custom`), « ↺ carte d'origine » ;
    une carte renommée garde son nom réel `rn` pour les shows / titres / rosters (`realKey` de data.js) ;
  - envoi de fichiers du modo réparé (`upload` de modo.js) : images allégées en JPEG, sons / vidéos envoyés tels quels (25 Mo max) ;
  - combats : on choisit qui on affronte parmi tous les catcheurs du match (1 contre 1, 2 contre 2…, autant de cartes que d'adversaires),
    difficulté **Low** (normal) / **Mid** (×1,3) / **Top** (stats ×2), gains selon difficulté et nombre ; combat en cours gardé sur le
    téléphone (`ctv.tcgfight.<uid>`, 3 jours) : « Reprendre » sur l'accueil et dans Combats ; cases jamais vues brillantes, vues assombries ;
    **défis entre membres** (équipe d'un autre joueur menée par l'IA, ressources pour le gagnant, un peu pour le perdant) ;
  - **Échange** (`js/tcg/trade.js`) : rosters des membres, propositions (cartes et/ou ressources, ce qu'on donne est mis de côté),
    **enchères** de 24 h en argent (offre mise de côté dans `esc`, rendue si dépassée ; le vendeur valide quand il veut, sinon la plus
    haute gagne) ; tout dans la collection Firestore `tcgx` (ty trade / auc / duel), règlement automatique (`settle`) à chaque mise à jour.
- Lot du 11 nov. (1re partie de la grande refonte) :
  - images du dossier PC de Jose (pack Pro Wrestling Simulator, promotions de l'app seulement) : photos (ancienne gardée en version), titres
    remplacés (`BELT` de assets.js pointe vers les nouveaux noms ; 15 titres sans image dans le pack gardent l'ancienne), événements, équipes ;
    **banque d'images** `data/bank.json` (`S.bank` : slug → variantes dans `img/tcg/alt/`, `-alt`, `-champ`) ;
  - TCCCG : image alternative en UR / LR (`picOf` de card.js ; auto = 1re variante / version champion ; modo : vignettes Base / UR / LR de
    l'éditeur de carte → `bankPick`, champs `img`, `imgUR`, `imgLR`, "-" = aucune) ; 3 boosters gratuits par tranche de 5 h (`d.free` =
    "tranche:nombre:jour", `freeLeft`), 5 cartes par booster, SSR à 10 % ; cadeau unique (`items.gift1`) : 250 gimmicks + `items.mitb`
    (mallette → carte SSR au choix, booster « mitb » = Booster Agent Libre) ;
  - petite ceinture (`beltBadge` de photos.js) sur la photo du champion si le titre est tenu depuis plus de 7 jours (pas de spoiler) ;
  - recherche : fiches en premier, `knownNames` inclut les photos et les membres des groupes ; fiche : Entrance et « Son actu » retirées ;
  - page d'un show passé : notes de tous les membres (`B.showRates(k, d)`) ; notifications d'actu sans titre d'article.
  - 2e partie : fiche d'un ancien show (`eventView`) avec « J'ai vu ce show », note, notes des membres, liens du modo (`ev:K|titre|date`) ;
    TCC Play : fiches des shows dans la recherche (`#parch`), « La sélection du modo » (`play:mix`), chaîne YouTube par show (`chan:K|show`,
    `ACT.pchan`), le tout dans ⚙️ Réglages ; redirections du modo (`js/redir.js`, `redir:<lien>` dans links.json, appui long en mode ✏️ ou
    menu de partage) ; matchs à découvrir en vignettes ; `feudAct` sans répétition.
  - design v3 (11 nov.) : bloc « DESIGN V3 » à la fin de css/style.css (variables `--r` / `--r2`, sombre par défaut, onglets soulignés,
    cartes et boutons carrés, TCC Play façon YouTube) ; il surcharge les composants de TCC TV (`body:not(.tccg)`), le TCCCG garde son noir et or.
    Toute nouvelle règle de design va dans ce bloc. Icônes de l'en-tête en SVG au trait (index.html, dev.html, media.js).
  - tous les boosters = 5 cartes (`pull(b, mega ? 15 : 5)`, le champ `n` n'est plus utilisé) ; grande affiche `.hero.bb` en tête d'accueil ;
    calendrier : `tour: 1` sur un événement = simple date de tournée (affichée, mais jamais « prochain PPV » ni compte à rebours du bandeau) ;
    la tâche de 19 h 23 doit ajouter les dates de tournée NJPW / Stardom / Marigold avec `tour: 1` (sources : njpw1972.com, wwr-stardom.com,
    voicesofwrestling.com « upcoming schedules ») ; animations TCCCG (bloc « animations retravaillées » de style.css).
  - doublons : `photos.json` a un champ `merged` { ancien slug: nouveau } (catcheurs fusionnés ; `S.photosMerged`, `cardById` suit le lien
    pour que les joueurs gardent leurs cartes) et des alias (anciens noms, vrais noms) dans `n` ; `knownNames` cumule les alias ;
    `#/player/e/K|show|date` redirige vers `#/ev/…` (une seule page par show) ; la page Recherche vide n'a plus Explorer (il est sur l'accueil).
  - Jose a renoncé aux robots GitHub (on garde les tâches de Claude). Reste seulement : compléter les dates Stardom / Marigold de fin 2026
    (sources données par Jose : https://wwr-stardom.com/schedule/?ym=AAAAMM et https://dsf-marigold.com/events/ (+ /page/2/) ; Marigold fait
    le 11 nov. ; Stardom fait le 11 nov. d'après les captures de Jose : novembre = Stardom World « 配信スケジュール » (https://www.stardom-world.com/),
    décembre = aperçu Google à revérifier ; la page wwr-stardom ne renvoie qu'octobre à Claude — chaque mois, compléter avec `tour: 1`).
- Lot du 11 nov. (après-midi) :
  - **Évolution par ceinture** (`js/tcg/evo.js` + data.js) : objet `belt:<idTitre>` ; donner une ceinture que le catcheur a vraiment tenue
    (historique des titres `S.titles`) change l'id de SA carte en `<base>~<idTitre>` (une seule carte, niveau et rareté gardés, la ceinture
    est perdue ; redonner une ceinture = revenir à cette forme). Bonus selon le prestige (`prestige` : mondial +15 %, secondaire +10 %,
    équipe +8 %, répartition `TILT`), pouvoir tiré au hasard rangé dans la carte (`inst.pw`, `POWERS`, appliqués dans fight.js).
    Modo (`data/tcg.json`) : `evo["<base>|<titre>"] = { off, name, years, gimmick, img, bonus, st, pw }`, `evoAdd[base] = [titres]`,
    `beltPrice[idTitre]`. Ceintures : gagnées en combat (`BELT_DROP` × difficulté), 4 « ceintures du jour » au Shop (`dailyBelts`),
    onglet Objets (`beltsSection`). Vraie ceinture en petit sur les cartes (`beltMark`).
  - Combats : tableau des types + ▲▼ (avantage) à la préparation, gains détaillés (`gainsBox`, `gainLine`), bande des types en combat ;
    Call Up : confirmation avant d'invoquer (`openNow`), révélation plus longue (appui ignoré 0,9 s) ; Roster : appui long =
    sélection multiple pour virer ; médaille possible sans doublon (confirmation).
  - « Je veux voir » (`js/want.js`) : entrées d'historique `w_<id du show ou mid du combat>` (commentaire `[WANT]` / `[WANTM]`, note 0),
    exclues des compteurs ; retirées toutes seules quand le show / combat est vu (`syncWants`) ; page `#/aregarder`, lien discret
    accueil + profil seulement si la liste n'est pas vide. Page d'un show : « À venir » en rangée qui défile.
  - Tournois : outils du modo (`js/views/tnedit.js`) — créer, modifier (tableau et blocs en texte), supprimer, gagnant de chaque match,
    clôturer / rouvrir, à la une (`feat`), image (`img`, dossier img/tournois/), verrou `lock` (la tâche du soir n'y touche plus).
  - **Sauvegardes TCCCG** (11 nov. au soir, Jose a perdu sa partie) : la cause = une partie vide affichée avant l'arrivée de la vraie
    (ou après une erreur de connexion) puis enregistrée par-dessus. Maintenant : `S.tcgReady` (vraie partie reçue de Firebase ; un
    « pas de partie » venant seulement du cache est ignoré), écran « Chargement de ta partie » tant qu'elle n'est pas là, `commit`
    met les changements en attente (`flushWait`), et refuse d'enregistrer une partie « en recul » (`behind` : niveau ou boosters
    ouverts plus bas que `S.tcgSrv`). Copies : robot (`.github/scripts/tcg-backup.mjs`, étape de robot.yml toutes les 30 min) →
    Firestore `tcgbak/{uid}_max` (la plus avancée, jamais remplacée par une partie qui recule) et `{uid}_j0…_j6` (une par jour) ;
    téléphone (`ctv.tcgbak.<uid>` : last, best, days). Page `#/tccg/sauvegardes` (`js/tcg/backup.js`) : restaurer ; le modo restaure
    pour un membre. Règles v12 : une partie ne peut plus reculer (sauf modo), `tcgbak` lisible par son joueur et le modo.
- **TCCCG v3** (12 nov., cahier de Jose `tcccg v3` + ses réponses ; remplace le memory / les cases de la v2) :
  - **Rien ne doit jamais être retiré d'une partie** (cartes, ressources, gimmicks, objets, médailles) : les nouvelles données vont dans
    les maps existantes (les règles `hasOnly` de `tcg/{uid}` n'ont pas changé) : carte `inst.tr` [5 stats entraînées], `inst.trn`,
    `inst.eq` (équipement, 1 seul, pour toujours, déséquipable), `inst.pw` ; `d.items` (équipements, `belt:<titre>`, `gc:<cadeau>`) ;
    `d.mis = { [jour]: [réclamées], cnt: { d, open, free, win, event, quick, train, fuse, awake, evo } }` (`bump` de store.js).
  - Phaser 3.80.1 servi par le site : `js/vendor/phaser.min.js` (workflow `.github/workflows/vendor.yml`), chargé à la demande par
    `js/tcg/phaser.js` (`loadPhaser`, couche d'effets `fx()` : burst, confetti, fireworks, wave, pop, flash, rays). Réglage « Animations
    simples » (`ctv.tgfx` = "simple") et sons (`ctv.tgsnd`, `muted()` de sfx.js).
  - Bouton retour du téléphone : `backLayer(close)` de util.js (pushState / popstate) pour chaque fenêtre (modal, zoom, invocation,
    entraînement, victoire, panneau musique) : un appui = une fenêtre fermée.
  - Barre du bas `TNAV` (tccg.js) : Shop · Event · Match · Accueil · Call Up · Roster · Échange ; en haut `tccgTop()` (ressources,
    ⚙️ `#/tccg/parametres`, logo TCC TV ; appui long sur Accueil = retour à TCC TV) ; `body.tgfull` cache les barres en combat / invocation.
  - `home.js` : accueil, 4 missions par jour (`MPOOL` + `cfg.missions`), cadeaux (`gift1` seulement aux nouveaux joueurs + `cfg.gifts`),
    guide `#/tccg/guide`, Shop (équipement / éveil / combat / ceintures contre médailles `BELT_MED` / gimmicks), image d'objet du modo (🖼️).
  - `callup.js` + `summon.js` : boosters gratuits / mitb / PLE (31 j) / semaine (7 j) / spéciaux / départ, taux par catégorie `RATES2`
    (modo : `cfg.rates2[cat]`, onglet Taux), Multi ×1,4 sur SR/SSR/LRP avec SSR garantie, « En vogue » (`cfg.vogue {cards, boosters, promo}`) ;
    invocation Phaser (ring, déchirure au doigt, retournement, SSR saut de la 3e corde, LRP arc-en-ciel), résultats (favori, médaille, virer).
  - `roster.js` : classeur 9 par page, filtres / tri, appui long = sélection, onglets Éveil (niveau max requis), Entraînement (`train.js`,
    6 mini-jeux Phaser, payé seulement si réussi), Évolution (`evo.js` : arbre ceintures + gimmicks `gimmicksOf`, conditions `cond`,
    carte niveau 1, entraînement gardé ; modo `evoEdit`, `cfg.evoG`), Doublons, Médailles, Objets, Virer.
  - `fight.js` : Event (vrais shows) / Match (liste du jour, membres, Match rapide) ; 1v1 à 3v3, vie = somme des stats du leader, soutien
    +10 % au même type, 2 objets (chance selon qualité `QCH`), pierre-feuille-ciseaux, attaque = écart de stat (15 + 3 × écart, sinon retour
    de bâton), timing, finisher (niveau `finLv` : N100…LR200, modo `cfg.cards[base].fl` ; effets stun / vol / soin / div / boost, 1 à 3 tours
    selon la rareté), PIN et kickouts. Combats courts : la vie peut être augmentée si Jose le demande.
  - Combat automatique (12 nov., pour farmer) : bouton « ▶ AUTO » du plateau (`ACT.tcgauto`, `ctv.tgauto`, `autoStep` / `bestMove`
    de fight.js) : meilleure attaque, timing « BIEN », finisher dès qu'il est plein, PIN ; objets jamais utilisés en auto ; dégagement
    auto 75 % × 0,7^n. Écran de fin : « 🔁 Rejouer » (`replay`, `lastPrep` ; Match rapide = nouveaux adversaires, sinon après l'attente).
    Event : médailles des catcheurs affrontés par victoire (`EVMED` Low 1 / Mid 2 / Top 3 au total, partagées entre les adversaires).
  - **Design B « Dans l'arène »** (12 nov., choisi par Jose parmi 2 maquettes ; combat = maquette « ring façon télé ») : le noir et or
    du TCCCG est remplacé par bleu nuit + jaune télé + cordes rouge-blanc-bleu (couleurs remplacées dans les blocs TCCCG de style.css,
    variables de `body.tccg`), polices Anton (titres, chiffres) + Barlow Condensed (texte) chargées par index.html / dev.html.
    Bloc « TCCCG DESIGN B » à la fin de style.css : `.tccghead` = écran géant (titre + `<small>` sous-titre dans chaque vue),
    barre du bas = tablier du ring (`.bni` = coussin, projecteur sur l'onglet actif), boutons = coussins de coin, onglets lumineux,
    Shop en étagères, Roster en casiers (`.tpocket`), Médailles en vitrine (`.tmedc` = initiales), Paramètres = régie ; combat :
    tapis en perspective + cordes (pseudo-éléments de `.tbat`), barres de vie façon télé, bouton rond « TYPES » (`.tbwheel`, roue en
    grand `.twb`) ; invocation Phaser : écran géant (`scene.say`), rampe d'entrée, colonnes de feu (`scene.fire`), le booster sort de
    l'écran géant, la SSR fait son entrée depuis l'écran géant. Toute nouvelle règle du TCCCG va dans ce bloc.
  - Modo : objets (`ACT.tcgmitem` : type équipement + stats, qualité, prix, effets stun / div), taux par catégorie, évolutions.
  - Outil du modo « Rendre des cartes et ressources » (`js/tcg/give.js`, `ACT.tcggive`, `applyGive`) : Modo TCCCG › 🎁 Rendre et
    🛟 Sauvegardes (bouton par membre). Cartes (nom, forme base / évolution, rareté de la base au max, niveau), ressources, objets
    (dont ceintures `belt:` et `mitb`), médailles, niveau minimum ; **ajoute seulement**. Pour un membre : relit sa partie (`B.listTcg`)
    puis `B.saveTcg` (règles v12) ; pas de notification (il faudrait un nouveau type dans les règles `notifs`).
- **Lot du 13 nov.** (choix de Jose sur le canevas « TCCCG – Propositions du 13 nov. ») :
  - Call Up « grand écran » (`callUpView` de callup.js) : tous les boosters dans un carrousel à glisser (`.tcu`, `.tcus`), catégories en haut
    (`ACT.tcucat`), dernier booster gardé (`ctv.tcu`), têtes d'affiche, chances, Simple / Méga, « Ouverture rapide » (`ctv.tgquick` →
    `summon(…, { quick })` montre directement le résultat). Image d'un booster = `b.img` sinon l'asset `booster` du modo (`boosterImg`
    de card.js) ; dos des cartes = asset `back` (`backHTML`, `backImg`) : partout, aussi dans la scène Phaser (textures `bimg`, `cback`).
  - Roster : `#/tccg/roster` = carte vedette (`d.fav[0]`, `ACT.tcgstar`) + étagères par rareté (`shelves`) ; `#/tccg/roster/classeur` =
    l'ancien classeur (filtres, pages de 9, « ☑️ Choisir plusieurs » `ACT.tcgselon`). L'appui long n'y sélectionne plus.
  - Appui long sur n'importe quelle carte du TCCCG = la carte en grand (`js/tcg/peek.js`, attribut `data-pk` = id|rareté|niveau|iid posé par `cardHTML`).
  - Combats : vie d'une équipe = somme des stats de TOUTES ses cartes (`side` de fight.js ; PV d'une carte `hpOf` = somme de ses stats) ;
    Top = stats ×1,7 (`DIFF.top.st`), Mid reste ×1,3. Mesures : 1v1 inchangé, 2v2 1er K.O. action 4 → 6, 3v3 3-4 → 9-11.
  - Pierre-feuille-ciseaux discret (`js/tcg/rps.js`, `rpsAnim`, gants SVG `glove`) : 3 secousses, gagnant ×1,12, perdant pâle, étiquette.
  - Sons (`sfx.js`) : un fichier du modo joué une seule fois à la fois (`one`), sons fabriqués limités (`gate`), `SFX.stop()` en quittant le TCCCG.
  - Modo : « ⚡ Modif rapide » (`ACT.tcgmquick`, paquet mélangé `ctv.tcgmq`, glisser à gauche = suivante, enregistrée d'abord si modifiée).
  - Image carte ↔ fiche : pour un vrai catcheur, l'image de base de la carte EST la photo de la fiche (`data/photos.json`) ; l'ancien
    `cards[id].img` du modo est ignoré pour une carte qui a une photo (la fiche gagne) ; changer l'image dans l'éditeur de carte appelle
    `pushPhoto` (imagesadmin.js : WebP dans img/catcheurs/, mis en avant). Carte sans photo : son image sert de photo à la fiche (`photoOf`).
    Photos ajoutées depuis l'app nommées `slug-vN.webp` (avant `slug-xxxx` créait de faux catcheurs via le robot).
  - Palmarès WWE : `data/palmares.json` (items { nom: [{ t, k, x, id, ty: "t" tournoi, y }] }, `upto` = 2026-06-01), catcheurs des rosters
    Raw / SmackDown / NXT ; `palmaresOf` l'utilise puis ajoute les règnes de `titles.json` après `upto` ; `palmaresBase` (ancien calcul)
    reste utilisé pour le rang des cartes TCCCG (pour ne pas changer les raretés). À compléter / corriger à la main si Jose signale une erreur.
  - Ceintures : nouvelles images World Heavyweight et Undisputed WWE (`img/titres/*-v2.webp`, anciennes gardées dans `v` de logos.json).
- **Lot du 14 nov.** (choix de Jose sur le canevas « TCCCG – Propositions du 14 nov. ») :
  - Raretés = cadres en métal + holo (bloc « Lot du 14 nov. » à la fin de style.css) : le cadre est le fond de `.tc3` (`--metal` par rareté,
    `::before` = panneau intérieur), pierre = `.tc3r` en position absolue (forme `--shape`), nom gravé `.tc3rn`, reflet du cadre `.tc3foil`
    (masque), holo de l'image `.tc3holo` (bouge tout seul ; grandes cartes : suit le doigt via `js/tcg/holo.js`, `--hx` / `--hy`, classe
    `tilt`, la carte penche), `.tc3glare`. « Animations simples » / moins d'animations : classe `html.tgsimple` (`syncSimple`), rien ne bouge.
  - Cartes Soutien : `cfg.cards[id].sup` + `sk = { id, v (puissance en N), q (quand), s (stat), t (texte) }` ; `SKILLS`, `SKQ`, `SKMUL`,
    `skillOf(def, r)` de data.js (puissance × rareté). `cardHTML` : bandeau `.tc3supr`, `.tc3tb` + `.tc3sk` à la place des stats (sauf
    `opt.fighter`, plateau de combat). fight.js : la case Soutien accepte toute carte, une carte Soutien ne va jamais dans l'équipe ; compétence
    `B.P.sk` (`skFire` start / turn / low, `shieldMul`, Distraction dans `pinStep`, Objet caché = `B.P.gift`, Promo au micro = `statSk`).
    Les adversaires (rapide, au hasard, défis) ne sont jamais des cartes Soutien. Modo : éditeur « Catégorie » + compétence (`supFields`, `supPreview`).
  - Supprimer une carte (modo, `delCard` / `doDel` de modo.js) : DÉFINITIF (choix de Jose) : `cards[id].del` (ou retirée de `custom`), retirée des
    boosters / bx / vogue / evo, et de toutes les parties (`B.listTcg`, `B.getTcg`, `B.saveTcg`, favoris compris), sans compensation.
    « Masquer » (`hide`) : la carte sort des boosters et listes mais reste chez ceux qui l'ont (`HIDDEN`, `hiddenCards`, `cardById` la trouve).
  - Accueil : favorites `.tfavs` en `flex:none` (plus de rétrécissement), rangée à glisser. Carte fétiche = carte vedette (`starOf(d)` de card.js)
    sur le profil TCC TV / TCCCG (`fetiche` d'account.js ; autre membre : `B.getTcg(uid)`, nouvelle fonction des deux backends).
  - AAA (14 nov.) : champions vérifiés (titres par équipe, dates Mega / Reina), Los Perros del Mal 2026 dans groups.json.
- **Lot du 15 nov.** (choix de Jose sur le canevas « TCCCG – Boosters en sachet », forme d'après une capture qu'il a envoyée) :
  - Boosters = sachets « alu brillant » (`js/tcg/pack.js`) : `packHTML(b, opt)` (Call Up `.tcupack`, confirmation `.tcfmp`, ouverture sans Phaser
    `.tspack2`) ; dents de scie = masque conic de `.tpk-b`, soudures `.tpk-s`, pointillé `.tpk-cut`, reflets `.tpk-g` / `.tpk-sh`, étoiles `.tpk-sp`,
    tailles en `cqw` (container query) ; bloc « Lot du 15 nov. » à la fin de style.css. Couleur de l'alu = catégorie (`FOIL`, `foilOf`) :
    Cadeaux vert, Shows argent, PLE or, Spéciaux bleu, Départ cuivre, Modo rouge.
  - Scène Phaser (summon.js `addPack`) : le même sachet dessiné sur canvas (`paintPack` corps / bande du haut séparés par `tearJag`, `paintGlow`),
    reflet = `preFX.addShine` (WebGL), étoiles `tstar` ; on déchire le long du pointillé (`stripBox`, `tearLine` à 12,5 %).
  - Méga = 3 sachets de 5 cartes déchirés l'un après l'autre (`per`, `nPk`, `nextPack`, `glowOf` par sachet, « Sachet 2 sur 3 ») ; confirmation
    avec 3 sachets. `cuGo` garde tout de suite le booster visé (`ctv.tcu`).
- **Lot du 16 nov.** (choix de Jose sur le canevas « TCCCG – Cartes ») :
  - Nouvelle carte (`cardHTML` de card.js, classes `.tc3.tc4` + `t4*`, bloc « Lot du 16 nov. » à la fin de style.css ; remplace l'intérieur
    du 14 nov. : pierre, nom gravé, holo de l'image) : image sur toute la carte, placée d'après sa partie visible (`measure` / `fitStyle` :
    bords transparents ignorés, mémorisé par image ; photo non détourée = classe `photo`, fondu en ovale), fondu sur les bords, nom géant
    vertical `.t4giant` (`--gs`), bande du type `.t4strip`, cadre du bas `.t4fr` (nom `--ns`, années / gimmick / pouvoir, type, niveau, roue,
    jauges `.t4gg` PV + 5 stats sur 80, finisher), lettres de rareté en métal `.t4rl` + rang `TIER` (ROOKIE… LÉGENDE), cadre `.t4rim`
    (`--metal`, UR / LR tournent), décor par rareté `DECO` (`rz-N` gymnase… `rz-LR` rayons ; particules `.t4zk.fr` seulement sur les grandes
    cartes ; SSR et plus : `.t4shine`). Tailles des cartes inchangées (cqw = % de la largeur) ; `aspect-ratio` seulement là où la hauteur est
    libre (`.tfincard`, `.tsfront`). Le format « carte au format de l'image » (`ar`, 6 nov.) n'existe plus.
  - Appui long = vue 3D (peek.js : `.tv3d-in` tourne au doigt, face `.tv3f` / dos `.tv3b` = `backHTML`, tranches `.tv3e`, boutons Faire un tour /
    Voir le dos / De face / Fermer ; toucher la carte = la retourner, toucher à côté = fermer) ; holo.js ne fait plus pencher dans `.tpeek`.
  - Cartes **Legends** : `cfg.cards[id].leg` (data.js : `x.leg` ⇒ `x.sup` ; `skillOf` = null sans compétence choisie) ; case Soutien seulement ;
    fight.js : +5 % à toute l'équipe (`teamBonus`), « retour surprise » (`B.P.leg`, `legIn` dans `afterAction` quand la vie ≤ 25 % ou à 0 :
    soigne 60 % de la somme de ses stats, la carte entre dans `B.P.cards` pour 3 tours du joueur, `legTurn`, encart `legBox`). Modo :
    Catégorie « 👑 Legends » (compétence « Aucune » par défaut), filtre Legends ; modif rapide repartie de zéro (`ctv.tcgmq2`, bouton
    `ACT.tcgmqzero`). `fightNow()` exporté pour les tests.
  - Agents libres : `x.fa` (catcheur dans aucun roster, alias compris) → chaîne brisée `faMark` à la place du logo ; boosters `fa` et `mitb` :
    `.tpk-fa` (HTML) et le même symbole dessiné dans `paintPack`.
- **Images du 22 nov.** (dossiers de Jose : People + Beyond\people, Logos + Beyond\logos, Events, Stables) : photos NOAH / TJPW (choisies à l'œil,
  la plus récente en avant, 1-2 autres versions), « Doc Gallows » rattaché à luke-gallows (`merged`) ; logos `NOAH` / `TJPW` (shows) ; icônes détourées
  `<PROMO> (icône)` dans logos.json « shows » → `promoIcon(k)` (assets.js) = pastille des cartes TCCCG (`promoLogo`), sinon le logo carré ; images
  d'événements NOAH / TJPW ; groupes NOAH (Team 2000X, Team Noah, Passion Ratel’s, White Raven Sqwad, Los Tranquilos de Japón) et TJPW (Up Up Girls).
  Les logos des shows des promotions de l'app venaient déjà du même dossier Beyond\logos (rien à changer). Sans photo dans les dossiers : Owadasan,
  Hiroto Tsuruya, Midori Takahashi, Katsumi Inahata, Yuto Koyanagi, Chieri Sakimori, Momo Sato, Yui Musubi.
- **TCC Deck** (25 déc., « heure du codage » ; idée faite avec le skill `build-tcg-deck` ; modo seulement au début : `S.realAdmin`, tuile « Bientôt »
  pour les autres, à la place de « Coming soon » dans Jeux) : `js/deck/rules.js` (moteur sans écran : `wCard` carte catcheur d'après une carte TCCCG
  — coût = rareté `COST`, ⚔ = moyenne des 2 meilleures stats × 1,2, ♥ = somme des stats × 1,5 —, `ACARDS` 7 segments + 6 coups bas, `PLANS`,
  `checkDeck`, `suggest` (deck conseillé + explication), `aiDeck` (IA niveaux `LEVELS` Rookie / Pro / Légende), `newMatch` / `play` / `attack` /
  `endTurn` / `answerKick` / `swap` / `nextFall` / `forfeit`, IA `aiStep`, `autoPlay` pour les tests) et `js/deck/view.js` (`#/deck`, `#/deck/deck/
  <plan|coeur|courbe|banc>`, `#/deck/match`, `#/deck/meta`, `#/deck/regles` ; `body.tdeck`, plein écran `body.dkfull` en match ; CSS bloc « TCC Deck »
  à la fin de style.css, classes toutes préfixées `dk` — attention, `.seg`, `.empty`, `.fav`, `.act` sont déjà pris par TCC TV).
  - Règles : deck de 20 (8 à 16 catcheurs, 2 exemplaires au plus deck + banc), banc de 5, Hype = n° du tour (max 8), 2 catcheurs sur le ring, un tour
    avant de frapper, types ×1,3 / ×0,75, même groupe sur le ring +15 %, jauge de finisher (+35 coup donné, +20 coup reçu, pleine = ×2), tombé à
    endurance 0 avec dégagement contre 2 Hype (une fois par catcheur, repart à 20 %), décompte à l'extérieur (un cran par tour, 3 = tombé), limite
    de temps 15 tours chacun, 2 tombés sur 3 (5 tombés au plus). Mesuré (120 parties IA par duel) : tombé = 5 à 7 tours chacun ; Rookie bat Pro 4 %,
    Pro bat Légende 21 %, Rookie bat Légende 0 %.
  - Données : Firestore `tdeck/{uid}` (règles v14) = { name, deck { n, p, ty, loan, c: [entrées], b: [banc] }, wk { id = lundi de la semaine, pts, w, l },
    tot { w, l }, rw { d, n, l } } ; entrée = { i: iid de l'exemplaire TCCCG, c, r, lv, st: "5 stats" } (copie figée pour les adversaires) ou { a: id action } ;
    `B.tdeckGet` / `tdeckSave` / `tdeckList` (firebase + démo). Match en cours sur le téléphone `ctv.deck.m.<uid>` (« Reprendre »).
  - **2e version de l'interface** (25 déc. au soir, demande de Jose « plus dynamique et proche du TCCCG ») : `#/deck` s'affiche DANS le cadre du TCCCG
    (`deckTg` de app.js → `body.tccg`, en-tête `tccgTop`, barre `TNAV` avec Match allumé, `body.tgfull` pendant le match) ; bouton `.tquick.tdkq`
    « TCC DECK » dans Match (fight.js, modo seulement) ; vraies cartes TCCCG (`cardHTML`) dans l'accueil (éventail `.dkfan`) et la construction (`.dkpc`) ;
    match = arène `.tbat.dkarena` (cartes `.dkc` au cadre métal par rareté, `.dkring`, `.dkhand`, `.dkmid` écran géant) ; intro 3-2-1 + cloche (`intro`,
    `K.intro`), bandeaux `banner()` dans `#dkfxl` (hors de #app), effets d'après `M.fx` dans `afterRender` (élan `.dklunge-*`, `.dkhit`, `.dkquake`, Phaser
    `burst` / `flash` / `confetti` / `fireworks`, `SFX`), IA une action toutes les 0,85 s (`aiRun`, 1,3 s en début de tour). CSS : bloc « TCC Deck (25 déc. ;
    2e version…) » à la fin de style.css (couleurs Design B). « Animations simples » (`ctv.tgfx`) coupe les animations.
  - Récompenses (`pay`) : victoire Rookie 20 / Pro 40 / Légende et membres 70 gimmicks, médaille d'un catcheur adverse dès Pro, objet d'éveil
    (30 %) en Légende / membres ; 5 victoires et 5 défaites (5 gimmicks) récompensées par jour ; points de la semaine 1 / 2 / 3. Abandon = défaite
    sans rien. Deck de prêt (`loanDeck`) si moins de 8 catcheurs dans la partie TCCCG. Tests : /tmp/claude-0/t/tdeck.cjs, tdk2.cjs, dksim.cjs.
- **Lot du 22 nov. (heure du codage) : base de données du jeu de Jose** (Pro Wrestling Simulator, sauvegarde `StardustWrestling.db`, monde
  « 2026.11 - Chronicles », lue en lecture seule sur son PC ; images de ses dossiers People / Beyond\people, Logos, Stables) :
  - rosters `DDT`, `AJPW`, `Dragon Gate`, `GCW`, `MLW`, `JCW`, `RevPro`, `PROGRESS`, `wXw`, `C4`, `MLP`, `DEFY`, `Marvelous`, `Sendai Girls`,
    `Ice Ribbon`, `SEAdLINNNG`, `ChocoPro` (« Roster masculin » / « Roster féminin ») + catcheurs de la base ajoutés à NOAH (« Sans unité ») et TJPW.
    Seulement les lutteurs (pas arbitres, annonceurs, staff) et pas ceux déjà dans un autre roster de l'app. `src` = la base de données :
    **pas de mise à jour automatique de ces rosters ni de leurs groupes** (pas de source web) sauf demande de Jose. 442 photos (`photos.json`),
    logos carrés + icônes `(icône)` (logos.json « shows »), 30 clans et 65 équipes (`groups.json`, `k` = la promotion) ; PROMO (assets.js).
  - `data/bdd.json` (chargé dans `S.bdd`) : `t` titres [nom, promotion, id titles.json, « t » = tournoi], `pal` palmarès { nom : [[titre, fois,
    jours, années]] } jusqu'au 1er nov. 2026 (`upto`), `y` année des débuts, `p` popularité (0-100) des catcheurs NOAH / TJPW / nouveaux,
    `nw` = catcheurs nouveaux dans l'app le 22 nov.
  - palmarès (`palmaresOf` de palmares.js) : fiche `tt` > palmarès WWE (palmares.json, prioritaire pour les titres WWE) + base de données + règnes
    de l'app après `upto` ; titre hors app = ligne sans lien ; `palmaresOf(nom, true)` = sans la base (tirages figés de Qui suis-je).
    Le rang des cartes TCCCG utilise toujours `palmaresBase` (sans la base) : la rareté des cartes déjà là ne bouge pas.
  - TCCCG (data.js) : `late` = 2 (nom dans `nw` : hors du classement des autres cartes), 1 (NOAH / TJPW sans fiche) ; rareté de ces cartes
    d'après `p` (3 % SSR, 12 % SR, 30 % R, reste N ; une carte `late` 1 ne descend jamais sous son ancienne rareté) ; être dans un roster
    ou un groupe d'une promotion `NEWK` ne compte pas dans le score. Packs **Puroresu** (`p:Puroresu` : NOAH, DDT, AJPW, Dragon Gate) et
    **Indy** (`p:Indy` : 9 promotions), logos SVG `packLogo` (callup.js).
  - Accueil (catalog.js `tabsView`) : onglet virtuel **Joshi** (`JHOST`) = Stardom + Marigold, sous-onglets Stardom, Marigold, Autre
    (`#/p/Joshi/Autre` → `joshiAutreView`, `JOSHI_AUTRE`) ; onglet Autre (`autreView`) : Puroresu et Indy (`promoBlock` → `#/roster/<k>`,
    la route roster accepte les rosters sans calendrier ; retour vers Joshi › Autre ou Autre). Recherche : ces promotions → leur roster.
  - Qui suis-je : plus d'indice « type de carte TCCCG » ; niveau 1 « J’ai débuté en AAAA » (fiche ou `bdd.y`, sinon les années) et
    « J’ai remporté : … ». Tirages du 21 et du 22 nov. figés (`PIN`, anciens indices `cluesOf(c, true)`) ; les nouveaux (`late` 2) entrent
    dans le tirage à partir du 23 nov. (`NEWDAY`). Babies du mois automatique : rosters du 22 nov. seulement à partir de décembre 2026.
  - Univers : `mkW` / `popRank` (world.js, rang des `late` d'après `p`, âge d'après `bdd.y`) ; `addNewcomers` (v2.js, `G.nwv`) ajoute une fois
    aux parties commencées les cartes `late` absentes comme agents libres (+ news).
- **TCCCG, 21 nov. (soir)** : packs de départ (`boosters` de callup.js) : plus de « NJPW Strong Pack » (Strong est dans le NJPW Pack via le groupe
  « NJPW Strong et partenaires ») ; Stardom + Marigold + TJPW = un seul **Joshi Pack** (`p:Joshi`, `ks` = JOSHI, logo SVG `JOSHI_LOGO` en base64,
  aussi chargé par Phaser). Pas de pack NOAH pour l'instant (choix de Jose).
- **Lot du 18 nov.** (« heure du codage » : onglet Jeux, « booster » partout, Mode Univers V1 d'après le canevas « Mode Univers – Menus ») :
  - Barre du bas : « Jeux » (`#/jeux`, `js/views/jeux.js`, icône `GAMES_ICON`) remplace « TCCCG » ; hub de 3 tuiles : TCCCG (`#/tccg`),
    Univers (`#/univers`, modo seulement : `S.realAdmin`, sinon « Bientôt »), Qui suis-je ? (21 nov.), Coming soon (pas cliquable). `navOn("jeux")` = jeux + univers.
  - TCCCG : le mot « sachet » n'est plus affiché nulle part (« booster » : guide, Call Up, Méga, invocation, patch notes du 15 nov.).
  - **Mode Univers** (`js/univers/`, vue `js/views/univers.js`, CSS bloc « Lot du 18 nov. » à la fin de style.css, `body.univ` = plein écran :
    en-tête, bandeau, barre du bas et pied cachés ; graphite `#0f1219` + ambre `#f5b13d`, Anton + Barlow Condensed) :
    - `world.js` : `newWorld({ take: "WWE" } | { create: { n, sh, c, show, wd } })` construit le monde depuis la base de TCC TV (`baseCards`, rosters,
      `S.titles` — un champion de moins de 7 jours n'est pas montré —, groupes actifs = équipes / clans avec `g` = id du groupe, vrais noms d'événements
      `S.P[k].e`) ; catcheur `{ id, n, pic, fed, br, sx, st[7], sty, al, pop, en, mor, age, rec, car, pers, inj, hist, ct{sal,end,role}, p0, last }` ;
      7 stats `ST`, styles `STYLES` (voltigeurs connus `HIGH`, sinon archétype de la carte TCCCG), femmes = liste WWE_F + rosters féminins + titres féminins ;
      fédération créée = id "ME", 3 000 k$, 10 hommes + 6 femmes agents libres (complétés par des catcheurs inventés `indie()` : presque toutes les
      catcheuses sont sous contrat) ; jour 0 = lundi 1er janv. Année 1 (`dateOf`, `dayLabel`).
    - `sim.js` : `stepDay` (repos, IA des autres fédérations, imprévus, contrats, hebdo, mensuel, annuel), `nextDay` (« Jour suivant » enchaîne jusqu'au
      prochain message important ou au prochain show), `playMatch` / `playShow` (note, audience, recettes, blessures selon la barre d'endurance, titres),
      `autoCard`, `ensureMyEvents` (shows TV 14 j à l'avance ; épisode supprimé = `G.noTv`). Équilibrage mesuré sur 1 an simulé : audience de base
      vers `k × 0,05 × 1,04^pop`, popularité avec frein près de 100 ; les catcheurs contents et pas main event prolongent seuls d'un an ; moral −
      par semaine sans match (vedettes surtout) ; Stardom / Marigold (IA) ne signent que des femmes (`onlyF`) ; nouveaux agents libres inventés chaque mois s'il en manque.
    - `save.js` : 3 parties sur le téléphone (IndexedDB `ctv-univers`, sinon localStorage `ctv.univ.s<n>`), liste `ctv.univ.meta`, dernière partie `ctv.univ.slot`.
      Pas de Firestore (pas de changement des règles).
    - `core.js` : `U` (partie en cours, filtres), `persist`, cadre `shell` (barre latérale `ctv.univ.rail`, « Jour suivant »), images : base de TCC TV
      (photos, ceintures `beltOf`, logos des shows / événements / groupes) remplaçables **dans la partie seulement** (`G.img["w:id" | "t:id" | "f:K" |
      "e:K|nom" | "g:id"]`, `ACT.uvimg` : versions des dossiers, toutes les ceintures pour un titre créé, image du téléphone).
    - `ui.js` : parties, nouvelle partie, menu général, courrier (actions par type), actu, buzz, monde (catcheurs, fédérations, récompenses), fiche
      (`#/univers/c/<id>/<s|c|h|d>` : style, bilan, stats, endurance + repos, contrat / négociation avec humeur en direct, suivre, historique, dialogue + promesses).
      `ui2.js` : Ma fédé (effectif, développement, infirmerie, promesses, moral), Créatif (divisions `G.divs` / `G.dv`, storylines + générateur `genSL`,
      clans, équipes, titres, tournois à 8, classement), Activité (événements, contrats TV et sponsors, finances, merch, générateur d'idées), carte d'un
      show `#/univers/ev/<id>` (formulaire `#uvbook` relu à chaque changement) et résultats.
- **Mode Univers v2** (18 nov., 2e « heure du codage », réponses de Jose de 08 h 26 à 09 h 08 ; réservé au modo) — moteur et écrans dans `js/univers/` :
  - Données : `data/statuts.json` (`dead` { nom: année } → Hall of Fame « In memoriam », jamais jouables ; `out` = exclus partout, ex. Chris Benoit,
    Vince McMahon ; `staff` { nom: [rôle, fédé] } = commentateurs / managers / GM → staff ; `ret` = légendes retraitées : staff, apparition ou caméo) et
    `data/gimmicks.json` (`items` { nom: [surnom, type] }). La tâche de 19 h 23 complète ces deux fichiers (décès vérifiés : PAC, Dory Funk Jr, Joe Doering).
  - `data.js` (catalogues : types de match `MT`, enjeux, fins, consignes, segments `SEG`, rôles du staff `SROLE`, gimmicks `GT`, traditions `TRAD0`,
    villes, salles, tournées, diffuseurs, licences, revendications `DEM`, trophées `ACH`, magazine `MAGN` = « TCC 100 », jamais PWI), `base.js` (petites
    fonctions partagées, relations `relAdd` clé "a|b"), `v2.js` (`upgrade(G, opt)` : toute partie passe en `G.v = 2` à l'ouverture — `openSlot` de ui.js —
    ou à la création avec `{ fresh, mode, diff }`), `match.js` (moteur des shows : `ev.items` = liste ordonnée de matchs `{it:"m", t, sides, title, stip,
    fin, cons, dur, win, spots, oc, tour, trad, cashin}` et segments `{it:"s", k, w}` ; `prepShow` / `stepLive` / `orderLive` pour le direct, `runShow`
    sans ordres ; `ev.storm` "keep", `ev.celeb`, `ev.bonus` (ville)), `deal.js` (négociation, contrats, staff, légendes, partenariats), `crea.js`
    (gimmicks, tournois bracket / league / gauntlet, traditions, mallette, n°1 challenger, draft, mentor, chapitres `CHAP`), `biz.js` (salles, billets,
    tournées, diffuseurs, licences, banque, grandir, objectifs du trimestre `quarterEval`, offres d'emploi, conseils `advise`), `life.js` (vie du monde :
    jour / semaine / mois / année, hors du ring, demandes des catcheurs, magazine, HOF), `sim.js` (`stepDay`, `startGame`).
  - Écrans : `ui.js` (parties, nouvelle partie avec mode Carrière / Bac à sable + difficulté, accueil, courrier v2 et ses actions `MACTS`, monde, fiche
    `#/univers/c/<id>/<s|c|h|r|d>`), `ui2.js` (Ma fédé dont Staff, Créatif dont Gimmicks / Tournois / Traditions / Draft / titres h-f-x, Activité dont
    Business / Partenaires / Audiences), `ui3.js` (recherche + comparer, négociation `#/univers/nego/<id>`, rompre, staff, légendes, gimmicks, relations),
    `ui4.js` (carte du show `#/univers/ev/<id>`, Gorilla `#/univers/live/<id>` — `U.goLive(ev)`, rapport, tournois, traditions, draft), `ui5.js`
    (business, partenaires, audiences, diffuseurs, page fédé `#/univers/fed/<id>`, HOF, magazine, encyclopédie, Bureau `#/univers/bureau/<obj|rep|ach|sem|
    agenda|cfg>`, écran de défilement des jours = `ACT.uvnext` / `startDays`, « Aller jusqu’au… », tuto `G.tuto`, fin de partie `G.over`).
  - Pendant le direct, `persist` n'enregistre pas (fin du show = sauvegarde). Changer d'écran arrête le défilement des jours.
  - CSS : bloc « Lot du 18 nov. (v2) » à la fin de style.css. Attention aux noms de classes déjà pris par TCC TV (`.seg`, `.res`, `.done`…) :
    toujours préfixer (`uv…`) ou utiliser `sg`, `rs`, `dn`.
  - Tests : /tmp/claude-0/t/t52.cjs (parcours complet, 320 px), sim52.cjs (1 an simulé : ~1,5 s, sauvegarde ~1 Mo).
  - Retirés à la demande de Jose : voler une star, votes des fans, partage vers TCC TV, éditeur, audience minute par minute. Plus tard : créer son catcheur,
    mode Carrière catcheur.
- **Mode Univers v3** (21 nov., « heure du codage » ; Jose : « on a l'impression de cliquer partout » ; il a gardé la barre de gauche, pas de son) :
  - Photo à côté de chaque nom : `wnH` / `teamH` / `sidesH` de core.js (nom + photo), `mailAv` (photo du catcheur concerné dans le courrier),
    `whoIn` (actu / buzz : photo du catcheur dont parle le texte), `pickW` (liste avec photos et recherche) ; tous les `<select>` de catcheurs
    du mode Univers deviennent un bouton avec photo (`enhanceSel` : MutationObserver, le select reste caché dans le formulaire et reçoit
    `change`) ; la carte du show utilise `ACT.uvpickw` (+ Ajouter, Qui / Avec d'un segment, qui répond à l'open challenge).
  - `ui6.js` : décisions en cartes (`#/univers/decide`, `decOf` = lettre avec au moins 2 réponses hors « aller à… », `decisions(G)`, glisser à
    droite = 1re réponse, à gauche = dernière ; `ACT.uvdec`, `U.dres` = résultat + écarts des 4 jauges `gauges(G)` patron / vestiaire / public /
    argent) ; une lettre à décision s'ouvre aussi en carte dans le courrier (`U.deckCard`) ; le défilement des jours ouvre la carte quand il s'arrête
    sur une nouvelle décision. `PATRON` (ui.js) : effet des réponses sur la confiance du propriétaire. Accueil (`U.homeV3`) : tuile Décisions, guerre
    des audiences, missions. Bureau › Rivale (`U.rivBody`) et missions dans Bureau › Objectifs (`U.misBody`). Fenêtre trophées / missions (`U.pops`,
    `G._ach` / `G._pop`) seulement sur l'accueil, le courrier, le bureau et les résultats.
  - `goals.js` : rivale `G.riv = { id, w, l, st, best, hist, taunts }` (fédé la plus proche en popularité, même soir de préférence, `pickRival`) ;
    chaque lundi `rivalWeek` (life.js) : gagne si ton audience ≥ la sienne × (tes 4 semaines d'avant / les siennes) = « à taille égale »
    (`hcap` ; mesuré sur 1 an : ~50 % de victoires) ; `rivalMonthly` : signe un agent libre, se moque (lettre `taunt`), approche une star (`rumor`).
    Missions `G.mis` (3 au plus, une nouvelle par jour, 21-28 jours) : r4 / show / main (étoiles), full, war, sign, pop, champ, money, win, hype ;
    `missionsDaily` (sim.js), `missionsShow` (fin d'un de tes shows) ; récompense (60 + pop × 2,5) k$ et confiance +4, échec −2. Trophées mis1,
    mis10, war3, war10, rivko. Les parties passent en `G.v = 3` (`upgrade` de v2.js).
  - `tv.js` : le direct en plein écran `.uvtv` (sans la barre de gauche) : ouverture, entrée (photos, ceinture en jeu), match (élan `C.mom`, celui qui
    attaque mis en avant, commentaire avec les noms : `LINES` de match.js avec {a} / {b}, `beat.ty` / `who`), tombé « 1… 2… DÉGAGEMENT ! »,
    résultat (vainqueur, étoiles, nouveau champion), segments au micro, public animé ; moments clés (`LV.key`, 1 par match : tombé raté ou blessure)
    → `ACT.uvkey` ; tiroir des ordres ; générique de fin (`U.liveEnd`) puis rapport. Les anciens écrans du direct de ui4.js sont retirés
    (`U.afterLive`, `U.resultsView`).
  - Tests : /tmp/claude-0/t/t53.cjs (nouveautés), t52b.cjs (ancien parcours adapté), sim53.cjs (1 an : rivale et missions).
- **Mode Univers, grosse mise à jour** (21 nov., « heure du codage avec la réparation » ; tests /tmp/claude-0/t/t54 à t57) :
  - `v2.js applyStatus` : à chaque ouverture, vrais âges (`statuts.json` `born`), retraités hors effectif, catcheuses (`fem`, aussi dans `femaleSet`
    à la création) ; effectif « Tous » séparé Hommes / Femmes ; direct devant un ring dessiné + fans (`arenaBG` de tv.js).
  - `setup.js` : création en 2 étapes (`#/univers/nouveau/<n>` puis `#/univers/setup`, `G.setup` tant que l'effectif n'est pas lancé) : GM
    `G.gm { n, pic }`, logo `G.img["f:ME"]`, 2e show, WWE entière ou `G.solo`, budget (petit / normal / gros / libre), `G.mark` (le dernier choix
    est gardé : `ctv.univ.um`), ADN. Bureau › Réglages : nom / photo du GM, Smart / Mark, musiques.
  - `dna.js` : `G.dna` (6 styles, 100 au total, jamais montré en chiffres : `dnaMain`, `dnaNext`), `dnaBonus` (note), `dnaShow` (évolue après
    chaque show, lettre de la presse), `dnaLike` (négociation) ; mode Mark : `sportWinner` (forme, stats, élan, fatigue, chance), `markFinish`
    (sécurité `sec`, arbitre `sanc`, relance `restart`), `kfy` = vocabulaire kayfabe appliqué à tout l'écran par views/univers.js.
  - `brand.js` + `ui7.js` : WWE un seul show (`G.solo`) : `roster(G)` = mon show, `roster(G, "WWE")` = toute la fédé, `isMine` ; les autres
    shows jouent en `ev.ai` (sans mon argent ni mon audience, `G.brands`), GM `G.bgm`, échanges `tradeAsk` (1 essai / semaine / show), rencontres
    `meet` (`w.gml`), montées `callUp` (2 / mois, pas les champions), apparitions `visit` (`G.visits`, `avail` les bloque ce soir-là), draft en
    direct `G.draft` (`#/univers/draft`, fin avril, 5 tours, stars et champions protégés, bras droit après 7 jours), `pleMix` (grands événements).
  - `vn.js` + `ui8.js` : lien caché GM ↔ catcheur `w.b { a, c, r }` (`bondAdd`, effets `bondPerf` / `bondNeg`), scènes `SCN` (`#/univers/scene`,
    `G.scQ`, `G.scCur`, 2 tours / jour `G.walk`), décors SVG `decor(k)` (couloir, bureau, vestiaire, parking, cantine, presse, gym), téléphone
    `G.tel` (`#/univers/tel`, « Tél. » dans la barre), vestiaire `locker` (Ma fédé › Vestiaire), infos cachées (`grade`, `known`, `G.known`,
    « Demander au recruteur »), négociation et dialogue face à face (`U.negoScene`). Jamais de romance.
  - `extra.js` + `ui9.js` : entrées par match `it.ent` (`ENTX`, effets `.uventfx`), musique YouTube `G.mus[id] = { v, t }` (lecteur `#uvyt`
    visible, `ctv.univ.mus` = "0" pour couper), héros local (`fromOf` = `from` des fiches), sponsors sur le tablier, rêves `w.dream`,
    XP / talents `G.gmx` (Bureau › Toi), house shows `G.house`, carte `#/univers/carte` (`G.cities`), réunion `G.meet` (`#/univers/reunion`),
    circuit indé `G.indie` (`#/univers/indie`), types d'histoires `STY` / `slMake` / `slEnd`, Butterfly `G.bfly`, Ghost (`ghost`, `ghost2`),
    liens des groupes `groupsLink`, base du modo `data/univers.json` (`names`, `img` ; écrite avec la clé GitHub du modo, appliquée aux
    nouvelles parties par `applyBase`).
- **Mode Univers, lot du 21 nov. (soir)** (« heure du codage » de 13 h 08 ; test /tmp/claude-0/t/t58.cjs, + tcal.cjs, tseg.cjs) :
  - Vrai calendrier : `data/univers-calendrier.json` (PLE / PPV 2026 de chaque fédé : `feds.K = [{ t, d, br?, co? }]`, `mania`) + `cal.js` :
    `calYear` (année 1 ; PPV inventés `BIGNAMES` seulement sans données), `calNext` (chaque année : reprend la version du joueur — nom, date
    `md` / `wdk`, suppressions — et fait monter les numéros `bumpName`), `calUpgrade` (anciennes parties, une fois : `G.calv`). NXT = `br: "NXT"`
    (joués par le GM de NXT si `G.solo` ≠ NXT : `soloFlag`, `ev.ai`, lancés par `brandDay`). Événements communs `co` → `ev.part`. AAA = fédé
    sœur de la WWE (`SISTER`, `sisterLink` : partenariat permanent `deal.sis`, `sisterGuests` dans `autoCard`). Carte d'un grand show : renommer /
    déplacer l'événement (`evn`, `evd`, `evm`).
  - Segments : `segs.js` = 200 segments (100 avant / 100 après, 10 familles chacun, d'après les 2 listes de Jose) en lignes « clé|nom|texte|
    fréquence|impact|conditions|effets », fusionnés dans `SEG` (data.js) ; `CHAIN` (suites), `ASSOC` + `segSearch` (recherche avec mots associés).
    `segx.js` : `cast` (rôles {a} {b} {c} {m} {f} selon la situation), `segReco` (conseillés), `autoSegs` (le direct en crée tout seul, en chaînes,
    historique `G.segh` pour ne pas répéter), `segFx` (effets ; les rares font l'actu). Carte (ui4) : bloc conseillés + « Voir la liste » + recherche
    (`[data-segq]`, filtrée sans redessiner). Un catcheur peut faire segment → match → segment (`usedIn` = matchs seulement).
  - Accompagnateurs : `it.mgr = [{ id (catcheur ou staff), sd }]` + managers attitrés (`accList`, `it.noMgr`) ; interviennent dans `simMatch`.
    L'IA ne fait jamais s'affronter deux partenaires (`pals` dans `autoCard`), le joueur est prévenu (`partnerWarn`).
  - Mode Mark, vrai GM : moments `gm` du direct → `LV.key.k = "gm"` (tv.js) → `gmAct` (match.js : sécurité, laisser faire, match tout de suite
    `forceNow`, amende, suspension `w.susp`, interdit de bord de ring `w.rban`) ; show passé sans le direct → sanction à décider en coulisses
    (`G.gmq` → scène `sanc`) ; scènes GM `mk: 1` de vn.js (bagarre, plainte, titre, repos, retard, refus) ; matchs imposés `G.force` (prochain show).
  - Prêts entre shows (`loanAsk`, `loanGive`, `w.loan`, retour automatique) ; noms changés dans les parties existantes : `statuts.json` `rn` / `rnG`
    (appliqués par `applyStatus`).
- **Jeu « Qui suis-je ? »** (21 nov., `js/views/qsj.js`, `#/qsj`, `#/qsj/modo` ; 3e tuile de l'onglet Jeux, membres connectés) : 3 catcheurs par jour
  (Paris), même tirage pour tous : facile = fiche dans l'app et top 25 % du rang des cartes TCCCG, moyen = reste du top 40 %, difficile = 40-75 %,
  seulement les catcheurs avec photo et assez d'indices (`goodFor`), jamais les exclus de statuts.json ; ordre fixé par le jour (`picks(day)`).
  5 tuiles (`tilesOf`) : indices du plus vaste au plus précis (fédération + logo, débuts, face / heel, catcheuse, show WWE / division, personnage,
  groupe + logo, titre + ceinture — jamais un règne de moins de 7 jours —, grand match, finisher, surnom), la 5e = silhouette + initiales ; aucun
  indice ne contient le nom (`leaks`). Points (6 − tuile) × 1 / 2 / 3, 30 max par jour ; 10 gimmicks TCCCG par point (`commit`). Firestore (règles
  v13) : `qsj/{jour}` = choix du modo { e, m, h } (noms), `qsjp/{uid}` = { name, pts, n, g, days: { jour: { e: [tuiles, état 0/1/2, points, essais],
  r } } } (90 jours gardés), classement = `qsjList` (pts). Suggestions (`knownNames`, accents ignorés), « Je passe », « Hier, c'était… », partage
  en cases colorées (`B.sendRoom`). Test : /tmp/claude-0/t/tq.cjs.
- Tournois en blocs (21 nov.) : points de `rows[].pts` sinon calculés d'après les matchs des `rounds` (gagnant `w`, « nul » ; 3 pts la victoire,
  2 pour NJPW / Stardom / Marigold, ou ce que dit `about`) ; classement + bilan V / D / N derrière un spoiler tant que le tournoi n'est pas « terminé ».
- **Lot du 21 nov.** (photos) : dossier de Jose « Beyond\people » (mod Steam de Pro Wrestling Simulator, PNG 500 × 500, `Nom.png` + `Nom_altN.png`) :
  seules les photos de base des catcheurs connus de l'app (rosters, fiches, groupes, photos existantes) ; les personnages fictifs, célébrités (« !USER »)
  et catcheurs absents de l'app ne sont pas installés. Photo identique à une version existante (comparaison d'image, décalage toléré) = pas installée ;
  ATTENTION : dans ce dossier, `Nom.png` est souvent la photo la PLUS ANCIENNE et l'ordre des `_altN` n'est pas fiable (souvent chronologique,
  mais des photos d'époque sont ajoutées à la fin) ; il ne dit pas quelle photo est la plus récente. Jose veut toujours la version la plus récente :
  les photos déjà dans l'app (venues du pack Pro Wrestling Simulator) étaient les récentes, elles ont été remises en avant ; les 38 catcheurs sans
  photo ont reçu la version la plus récente choisie à l'œil. Pour un catcheur précis, montrer toutes ses versions à Jose avant de changer.
  Faux catcheurs « Nom V2 / V3 » (créés par le robot à partir d'une version ajoutée depuis l'app) retirés de photos.json et rattachés dans `merged`.
  `merged` avait été perdu (le robot réécrivait photos.json sans lui) : remis + robot corrigé (`photos.mjs` garde les autres champs et rattache
  `nom-vN.webp` au même catcheur). Vieux noms : « Jungle Boy » = Jack Perry, « La Sombra » = Andrade (photo en version + alias, pas de doublon).
- Notes : demi-étoiles de 0 à 5,5 (`RMAX`, `fmtR`, `stars`, `ratePick` / `pickRate` de util.js ; 6e étoile orange = bonus).
- Historique : `g_<id>` = note d'un segment, `q_<id>` = segment préféré (comment = nom du show) ; préfixes m_/s_/f_/g_/q_ exclus
  des compteurs de shows (spoil.js, trophies.js, account.js). Profil : « Ses segments préférés ».
- Page d'un show passé (`pastPage` de catalog.js) : lecteur en haut (lien ⭐ du modo, sinon 1er lien, sinon vidéo officielle),
  note du show (moyenne des membres) dessous, « Vidéos du show », résumé sans spoiler, résumé avec spoiler (matchs notables
  `rateBtn`, segments ☆ notables / ♡ favoris), Où regarder, puis les liens du modo tout en bas.
- Matchs de référence : lien du modo sous la clé `ref:<match>|<événement>` (links.json) lancé directement, 🔗 en mode modification.
- TCC Play › recherche : bloc « Sur le web » (API publiques Dailymotion et archive.org, sans clé) + raccourcis YouTube / VK Video /
  OK.ru / Dailymotion / archive.org. C'est une simple recherche : Claude n'ajoute toujours aucun de ces liens.
- TCCCG combats animés : `js/tcg/sfx.js` (sons fabriqués par l'app ; fichiers du modo dans `data/tcg.json` « bgm » : win, lose,
  fight, bell, hit, finisher, taunt, crowd ; fond des combats = asset `fightbg`), intro 3-2-1 + 3 cloches, bandeau de tour,
  dégâts animés, popups KO / TAG, finisher animé. Vrais finishers dans `data/finishers.json` (`items: { nom: finisher }`).
  Accueil TCCCG façon Dokkan (carte leader + bulle, bannières, gros bouton COMBATS).
- Rubrique Tournoi (`js/views/tournois.js`, `#/tournois`, `#/tournois/g1`, `#/tournoi/<id>`) d'après `data/tournaments.json`.
- Lecteur musical (`js/ytmusic.js`) : playlists YouTube du modo dans `data/media.json` (`pls`), bouton 🎵 en haut ; juste le
  son (lecteur caché, demande de Jose), commandes dans un petit panneau sous 🎵.
- Mode modification du modo : `S.realAdmin` = c'est le modo ; `S.isAdmin` = modo ET bouton ✏️ activé (`ctv.edit`). Sans le
  bouton, le modo voit l'app comme un membre. Toujours tester avec `S.isAdmin` pour afficher une option de modification.
- Accueil : aujourd'hui / cette nuit (6 h–18 h = aujourd'hui, 19 h–5 h = cette nuit), vient de sortir, programme, prochain PLE
  (WWE) ou PPV (autres, `bigWord`), infos. Communauté (sondages, pronostics, storyline, activité) dans l'onglet Membres ;
  Matchs à découvrir aussi sur l'accueil ; rubrique Recherche en bas de l'accueil (barre, catcheur à découvrir, Explorer). « Draw » au lieu de « Match nul ».
- Babies : sans choix du modo, 8 catcheuses tirées au hasard dans les rosters féminins (même tirage pour tout le mois).
- Clans / équipes : le modo les ajoute, modifie, supprime depuis la fiche d'un groupe (data/groups.json via GitHub).
- Vitrine : jusqu'à 5 trophées (`tro.v1`…`v5`). Bouton « 🏆 Mes trophées » sur son profil (retiré de l'en-tête le 7 nov. : l'en-tête
  dépassait de l'écran et le téléphone dézoomait tout le site — toujours vérifier la largeur à 320 px avant d'ajouter un bouton en haut). Appui long sur une note de son profil pour la modifier.
- Mode TCCCG collant (profil, paramètres, trophées restent en noir et doré) ; réglage « À l'ouverture » (`ctv.start`, modo)
  et intro au logo TCCCG. NJPW Strong = promotion rangée sous NJPW (`PARENT`) ; un titre peut apparaître dans une autre
  promotion avec `also: ["NJPW"]` (IWGP Women's).
- Boîte à idées : icône 💡 dans l'en-tête de Messages. Les favoris des amis ne s'affichent plus sur la page Favoris.
- `js/share.js` : appui long / clic droit sur un élément `[data-sh]` (carte JSON via `shAttr()` de util.js) →
  partage dans la Gorilla Position ou en privé ; champ `card` des messages.
- `js/push.js` + `sw.js` (service worker sans cache) : notifications Firebase Cloud Messaging (petite icône Android :
  `icons/badge-96.png`, blanc sur transparent, sinon carré blanc) ; réglages dans
  `push/{uid}` ; bandeau « Installer l'app ». `data/push.json` = { vapid (clé publique), url (service Cloudflare) }.
- `cloudflare/` : service des notifications instantanées (messages privés, feuds, annonces), installé par
  `.github/workflows/push-worker.yml`. `cloudflare/push-core.mjs` est partagé avec le robot.
- `firestore.rules` : règles (version 14 : TCC Deck, collection `tdeck` ; version 13 : jeu « Qui suis-je ? », collections `qsj` et `qsjp` ; version 12 : partie TCCCG qui ne recule pas, collection `tcgbak` ; version 11 : collection `tcgx` pour échanges / enchères / défis, champs `name` et `esc` de `tcg` ;
  version 10 : notes = nombre de 0 à 5,5). À chaque changement, donner le texte complet à Jose pour qu'il le colle
  dans Firebase › Firestore › Règles › Publier.

## Consignes pour les tâches planifiées (à suivre à chaque passage, en plus de leur propre consigne)

- 7 h 44 : ne plus créer de sondage de type « babies » (la Babies du mois est un tournoi à 8 géré dans l'app).
- 19 h 23 :
  - vérifier les **jours et heures de diffusion** de chaque show hebdo (`data/calendar.json` : `wd`, heures) et les corriger ;
  - tenir `data/tournaments.json` à jour (format décrit dans son champ `note`) : tout tournoi en cours ou annoncé des
    promotions de l'app (G1 Climax, World Tag League, 5★STAR Grand Prix, tournois CMLL, Dusty Rhodes Tag Team Classic…),
    avancement du tableau ou des blocs, vainqueur, puis l'article de bilan (`art`) à la fin ; compléter `series.*.past` ;
    **un tournoi avec `"lock": true` a été verrouillé par le modo : ne jamais le modifier ni le supprimer** (on peut seulement
    compléter `series.*.past`) ; ne pas retirer les champs posés par le modo (`feat` = à la une, `img` = image, `modo` = date
    de sa dernière modif). Si un tournoi n'est pas verrouillé mais a `modo`, garder ses choix (gagnants, noms) et seulement compléter ;
  - fiches (`data/wrestlers.json`) : `dc` = date de décès (AAAA-MM-JJ) pour un catcheur décédé ; `tt` = palmarès complet
    (titres et tournois gagnés, Royal Rumble… seulement des promotions de l'app) ;
  - groupes : membres de The 946 (WWE, depuis 2026), MFT, The Bloodline 2026.
  - rosters NOAH (par unité) et TJPW (« Roster féminin ») ajoutés le 21 nov. à la demande de Jose : les tenir à jour d'après `src` de
    data/rosters.json (sans retirer les catcheurs venus de la base de données de son jeu le 22 nov.). Pas de calendrier : page roster
    depuis l'onglet Autre (NOAH) et Joshi › Autre (TJPW) ; ils servent aussi à la recherche, aux cartes TCCCG, à la Babies du mois (TJPW) et
    aux agents libres du mode Univers. Photos seulement depuis le dossier « people » de Jose. Les rosters du 22 nov. (DDT, GCW, Marvelous…)
    ne sont pas mis à jour par le soir.
  - résumés des PLE / PPV : s'aider aussi de https://mibih.wordpress.com/category/wrestling-reviews/latest-wrestling-ppv-reviews/ (réécrire en français, ne pas copier) ;
  - shows déplacés : `no` (dates sans épisode) et `e` (épisode spécial à une autre date) dans `data/calendar.json` ; heures toujours
    données dans le fuseau du show (`h` + `tz`) : le changement d'heure est calculé par l'app ;
  - compléter `data/finishers.json` (finisher actuel de chaque catcheur des rosters, d'après Wikipédia ; ne pas écraser ceux déjà là) ;
  - Mode Univers : compléter `data/statuts.json` (décès vérifiés dans `dead` avec l'année, retraites dans `ret`, commentateurs / managers / GM dans
    `staff`, années de naissance vérifiées dans `born` — 423 au 21 nov., ajouter ~20 catcheurs des rosters par soir, seulement des années sûres)
    et `data/gimmicks.json` (surnom + type de personnage) ; ne jamais retirer une entrée, ne jamais mettre un décès non vérifié ;
  - ne jamais toucher à `data/links.json` (liens du modo), aux images ni à `data/logos.json` / `data/photos.json`.

## Données et mises à jour automatiques

- Fichiers JSON dans `data/` et `news.json`, mis à jour par 3 tâches planifiées (heure de Paris) :
  7 h 44 (actu en secours, storyline, sondages), 8 h 21 (résultats/segments/vidéos, titres et défenses, historique
  complet de 2 titres par jour, résumés d'avant-show), 19 h 23 (calendrier, heures, cartes, liens directs, rosters, fiches,
  8 groupes vérifiés par jour dans `data/groups.json` ; lundi : matchs à découvrir). Les tâches ne touchent jamais aux images
  ni à `data/logos.json` / `data/photos.json`.
- Robot GitHub Actions (`.github/workflows/robot.yml`, à xx h 07 et xx h 37) : `robot.mjs` écrit `data/feed.json`
  (actu RSS ou page d'accueil, vidéos YouTube officielles), puis `notify.mjs` envoie les notifications (infos,
  favoris, rappel des feuds à 21 h) et tient `data/push-state.json`.
- L'app lit `data/feed.json` sur raw.githubusercontent.com (frais), sinon la copie du site.

## Tester

- **Code regroupé** : `index.html` charge `js/app.min.js` (tout le code en un fichier compact), reconstruit
  automatiquement par `.github/workflows/build.yml` à chaque modification de `js/` ; à la main : `node tools/build-app.cjs`
  (le refaire avant chaque envoi). `dev.html` charge les fichiers séparés de `js/` : c'est elle qu'on ouvre pour les tests.
- Bundle de vérification : `node -e` avec esbuild (`/opt/npm-tools/node_modules/esbuild`, entrée `js/app.js`).
- Aperçu tout-en-un (mode démo) : `node tools/build-preview.cjs sortie.html --artifact`.
- Navigateur : serveur local `python3 -m http.server 8766` dans le dépôt + Playwright (Chromium préinstallé) ;
  bloquer gstatic/wikipedia/youtube (l'app passe alors en démo), servir un faux `feed.json` pour raw.githubusercontent.
- Ne jamais supprimer `media/` : il contient les vrais fichiers de Jose (fonds animés, musique).
