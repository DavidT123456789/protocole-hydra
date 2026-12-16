# Protocole Hydra v2 — Bible Visuelle, Charte UI & Architecture des Assets

## 1. Direction Artistique Unique : « BD 2.5D Éco-Industrielle »

Pour garantir une identité forte et homogène d'un bout à l'autre de l'aventure (et éviter tout mélange de styles), **Protocole Hydra adopte une seule direction artistique visuelle verrouillée**, strictement séparée des références de gameplay :

- **Direction Artistique (Visuel uniquement)** : **BD 2.5D détaillée « Éco-Industrielle »** (*Ligne claire texturée, d'inspiration BioShock illustré / bande dessinée franco-belge moderne*, **sans aucun aspect horrifique ni glauque**, parfaitement adaptée aux collégiens de 4e–3e).
  - **Signature graphique impérative** :
    - Trait d'encre sombre fin, propre et régulier sur les silhouettes et détails structurels (*clean dark ink outlines*).
    - Volumes peints à la main avec patine et micro-textures tangibles (fonte, cuivre oxydé, laiton brossé, acier riveté, verre épais, béton banché, bois de noyer, papier technique).
    - Éclairage directionnel cinématographique lisible, profondeur atmosphérique 2.5D en plusieurs plans.
    - **À proscrire absolument** : photoréalisme 3D lisse, icônes vectorielles plates sans texture, glassmorphism générique type app SaaS, néons cyberpunk gratuits.
- **Séparation DA vs Gameplay** :
  - ***BioShock* (illustré BD)** inspire uniquement l'architecture matérielle tangible et la bascule narrative *souterrain industriel sombre → observatoire lumineux* (à la manière de Rapture → Columbia).
  - ***Myst*** et ***Resident Evil*** inspirent **exclusivement le game design** (machines physiques cause → effet, fouille, inspection d'objets, clés/badges, notes à croiser — voir Section 5), **jamais** le style visuel.
- **Règle d'or des illustrations** : **Zéro texte lisible, zéro chiffre, zéro interface UI incrustée** dans les décors et instruments (tous les textes, badges, écrans numériques et infobulles sont rendus par React pour garantir la lisibilité, le glossaire `<TechTerm>` et l'accessibilité).
- **Courbe chromatique & matérielle par Acte** :
  - **Acte I — Salle 1 (Station de Pompage & Contrôle)** : *Fonte sombre & Cuivre patiné*. Base ardoise/fonte (`#14181e`), tuyauterie cuivre et laiton (`#c88b4b`), vapeur dense, alertes rouge cramoisi (`#e11d48`) et ambre (`#f59e0b`), basculant vers l'eau turquoise (`#06b6d4`) et l'émeraude (`#10b981`) lors de la stabilisation.
  - **Acte II — Salle 2 (Cœur du Datacenter HYDRA)** : *Acier froid & Laiton technique*. Architecture monumentale bleu-acier (`#121a22`), racks GPU, verres de contrôle, halos cobalt/cyan (`#38bdf8`) et alerte thermique orange-ambre (`#f97316`).
  - **Acte III — Salle 3 (Salle de Gouvernance & Audit)** : *Ardoise, Noyer & Laiton brossé*. Chambre civique vitrée, marbre veiné, bois chaud, liserés laiton doré mat (`#d4a853`), ton institutionnel clair et équilibré.
  - **Acte IV — Salle 4 (Observatoire Symbiose & Innovation Lab)** : *Bois clair, Verrière & Bronze Solarpunk*. Laiton doré (`#d6a34a`), verrières végétalisées, eau cristalline, vert émeraude (`#10b981`) et lumière matinale dorée.

---

## 1 bis. Charte Interface & Châssis Diégétiques (Harmonie UI ↔ BD 2.5D)

Pour supprimer la rupture visuelle entre les décors BD 2.5D, les instruments illustrés et les fenêtres React :

- **Système typographique 2+1** :
  - **Display / Plaques de stations & titres** : `Barlow Condensed` (SemiBold / Bold) — évoque les plaques signalétiques industrielles et l'Art Déco sobre tout en restant parfaitement lisible avec tous les accents français.
  - **Texte pédagogique & consignes** : `Plus Jakarta Sans` — lisibilité optimale au collège (13–15 ans).
  - **Compteurs, mesures & cadrans** : `JetBrains Mono` avec chiffres tabulaires (`tabular-nums`).
- **Châssis mats encrés plutôt que verre flouté SaaS** :
  - Les modales de stations (`DiegeticStationModal`), le HUD flottant, l'inventaire (`InventoryDock`) et les fiches d'inspection (`ItemInspectionShowcase`) utilisent des **surfaces sombres mates texturées** (`#11151c` à `#171c24`) cerclées d'un **contour d'encre sombre (`#05070b`)** et d'un **filet métallique intérieur** assorti aux matériaux de la salle (cuivre/laiton en Salle 1, acier/cyan en Salle 2, laiton brossé/indigo en Salle 3, bronze/émeraude en Salle 4).
  - Coins techniques nets (`rounded-lg` / `rounded-xl` / `rounded-2xl`) avec rivets d'angle discrets sur les stations ; suppression des gros `backdrop-blur` flottants au-dessus des décors 2.5D.
  - **Double codage obligatoire** : aucun état (alerte, verrouillé, stabilisé) ne repose sur la couleur seule (toujours accompagné d'une icône et d'un libellé court).
- **Sobriété diégétique (« Objet physique ↔ Écran OS »)** :
  - **Hors-écran vs dans l'écran** : un objet manipulé (badge, clé, fiche) survole le châssis en premier plan avec une simple ombre portée noire naturelle (sans halo néon ni reflet artificiel), en laissant visible le capteur matériel au repos.
  - **Crédibilité & interaction directe** : l'écran n'affiche jamais une info que la machine ignore encore (ex. photo/nom avant lecture) et privilégie le clic direct sur l'objet ou le capteur (+ clavier `Entrée`) plutôt qu'un gros bouton redondant.
  - **Le mouvement suffit** : éviter les clichés sci-fi gratuits (viseurs carrés autour d'un avatar, lignes de scan en boucle) au profit d'un OS sobre et d'animations fluides.
- **Vigilance anti-redondance (zéro doublon visuel ou fonctionnel)** :
  - **Un seul contrôle par grandeur** : ne jamais empiler plusieurs commandes concurrentes pour régler la même valeur (ex. un curseur horizontal en plus d'un champ numérique `− / +` pour le même paramètre). Privilégier **une seule saisie claire** (clavier + pas à pas ou manipulation directe de l'instrument).
  - **Une seule jauge visuelle** : lorsqu'un instrument illustré reflète déjà le niveau en temps réel (éprouvette qui se remplit, aiguille, colonne d'eau), ne pas lui accoler une barre ou un curseur qui répète visuellement la même progression.
  - **Une seule occurrence par donnée et libellé** : ne jamais répéter le même chiffre, la même unité ou la même mention dans deux éléments adjacents (ex. afficher `12 mL / image` dans le champ puis une seconde fois sur le bouton `Valider`, ou répéter le titre d'un bloc en légende sur l'image juste dessous).

---

## 1 ter. Standard de Qualité, Détourage & Formule Prompt Banana

### Règles techniques des fichiers
- **Niveau de référence** : tous les décors et plans HD restent au standard de piqué de la page d'accueil (`2805 × 1440 px`).
- **Aucun redimensionnement destructif** : ne jamais réduire la résolution native des visuels livrés par l'auteur.
- **Compression sans perte visible uniquement** : WebP sans perte (`-define webp:lossless=true`) ou haute fidélité (`-quality 92`–`95`, `-define webp:alpha-quality=100`, `-define webp:sharp-yuv=true`, `-define webp:method=6`).
- **Préservation du piqué navigateur** : overscan par dimensions natives (`width`/`height`/`left`/`top`) dans `ParallaxBackdrop25D`, sans `transform: scale(...)`, et sans voile sombre global sur le centre des illustrations.
- **Répartition PNG détouré vs SVG/React** :
  - **PNG détouré (Banana détourage auto)** : tout instrument physique, console, objet d'inventaire, levier, vanne, prop de décor fixe bénéficiant de la patine BD 2.5D.
  - **SVG / React par-dessus** : uniquement les éléments animés ou dynamiques en temps réel (aiguilles mobiles, voyants/LED, niveaux d'eau, chiffres de compteurs, texte pédagogique, NAÏA animée).

### Formule Maître pour les Prompts Banana (à copier pour tout nouvel asset)

> **1. Châssis, consoles & instruments mécaniques de salle (vue frontale / diégétique) :**
> *Hand-painted Franco-Belgian graphic novel 2.5D game asset, crisp clean dark ink outlines, tactile contemporary eco-industrial craftsmanship (no horror, no Victorian steampunk gears, clean daylight-readable details), rich painterly brushed textures of matte slate steel, weathered concrete, technical copper pipes, brushed brass trim, thick glass and subtle rivets, soft directional studio lighting from top-left, subtle contact shading, orthographic front view, isolated object on pure transparent background (auto-cutout), zero text, zero numbers, zero letters, zero UI overlays, ultra-sharp high resolution.*

> **2. Objets tech, matériel informatique & icônes du Glossaire (vue 3/4 isométrique, style `hw-gpu-miniserver` / `hw-llm-cloud` / `bldg-*` / `datacenter`) :**
> *Hand-painted Franco-Belgian graphic novel 2.5D game icon (ligne claire texturée), crisp clean dark ink outlines, contemporary eco-industrial & solarpunk tech aesthetic matching modern matte slate steel, dark anodized aluminum, technical copper heatsinks/pipes, clean glass and subtle cyan/emerald/amber LED accents, rich painterly micro-patina and soft top-left studio lighting, subtle contact shading, 3/4 isometric game icon view, isolated object on pure transparent background (auto-cutout), strictly NO steampunk gears, NO Victorian brass domes, NO parchment ribbons, zero text, zero numbers, zero letters, zero UI overlays, ultra-sharp high resolution.*

### Chantier d'harmonisation des assets prioritaires (hors décors déjà conformes)

| Priorité | Asset cible | Statut / Rôle | Format |
| :--- | :--- | :--- | :--- |
| **P1** | `public/v2/items/badge-clara.webp` (+ `prop-badge-clara.webp`) | **Déployé ✅** — Badge acier brossé, laiton riveté & lanière BD 2.5D | WebP HD transparent 1:1 |
| **P1** | `public/v2/instruments/console-telemetry-frame.webp` | **Harmonisé ✅** — Cadre console moderne acier ardoise, ailettes cuivre & LED cyan pour la Salle 2 (N4–N8) | WebP HD transparent (`2072×1294`) |
| **P1** | `public/v2/instruments/level1-water-jug-18l.webp` + `level1-*.webp` | **Harmonisé ✅** — Bidon 18 L verre/acier ardoise/cuivre + 3 visuels Niveau 1 convertis en WebP léger (~441 Ko vs 19 Mo) | WebP HD |
| **P1** | `public/v2/items/compteur-mw.webp` | **Harmonisé ✅** — Analyseur électrique ardoise/cuivre BD 2.5D (aligné sur `journal-03h` & `sonde-scanner`) | WebP HD transparent (`512×512`) |
| **P2** | `public/v2/instruments/console-audit-desk.webp` | **Déployé ✅** — Pupitre marbre/noyer/laiton Art Déco pour la Salle 3 (N9–N10) | WebP HD transparent (`2422×1419`) |
| **P2** | `public/v2/instruments/console-symbiose-bench.webp` | **Déployé ✅** — Établi Solarpunk chêne/bronze/fougères pour la Salle 4 (N11–N13) | WebP HD transparent (`2498×1422`) |
| **P3** | `public/v2/title/hd-composite.webp` *(optionnel)* | Calques titre sans contours encrés — peut rester en « affiche cinéma » assumée ou recevoir une passe d'encrage BD subtile | 2805×1440 (5 calques) |

---

## 2. Architecture des 4 Salles (Plan V2 — Déployé)

| Salle | Acte | Niveaux couverts | Matériaux dominants | État initial | État final |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Salle 1 — Station de Pompage & Contrôle** | Acte I | N1, N2, N3 | Fonte sombre, cuivre, laiton | Alerte rouge/ambre, vapeur, porte blindée verrouillée | Cyan/émeraude, vapeur dissipée, porte vers HYDRA ouverte |
| **Salle 2 — Cœur du Datacenter HYDRA** | Acte II | N4, N5, N6, N7, N8 | Acier froid, laiton technique, verre | Surchauffe, racks surchargés, échangeur en vapeur | Free cooling, boucle fermée, ascenseur vers Gouvernance ouvert |
| **Salle 3 — Salle de Gouvernance & Audit** | Acte III | N9, N10 | Ardoise, marbre, noyer, laiton brossé | Données fragmentées, anneaux d'alerte, baies scellées | Audit équitable, charte ratifiée, passerelle Symbiose ouverte |
| **Salle 4 — Observatoire Symbiose & Innovation Lab** | Acte IV | N11, N12, N13 | Bois clair, verrière, bronze doré | Aube fraîche, répartiteur à équilibrer, Lab en attente | Ville en symbiose Solarpunk dorée, terrasse finale ouverte |

---

## 3. Manifeste des Assets Déployés (`public/v2/`)

Tous les décors et plans de cinématiques sont au ratio **16:9**. Les portraits et objets isolés sont au ratio **1:1**.

### Écran Titre
- `public/v2/title/hd-composite.webp` + 5 calques parallaxe (`hd-layer-1-sky.webp` à `hd-layer-5-window.webp`) + volutes de fumée (`smoke-puff-0..5.webp`).

### Cinématique Prologue « Alerte sur le Bassin »
- `public/v2/cinematics/prologue-1..4.*` *(16:9)* — Ville riveraine au crépuscule, tours HYDRA en alerte, salle de supervision, descente vers la station souterraine.

### Salle 1 — Station de Pompage & Contrôle (`Acte I`, N1–N3)
- `public/v2/rooms/salle1/far-alert.webp`, `mid-alert.webp`, `near-alert.webp` & équivalents `*-stabilized.webp` alignés au pixel près.
- **Instruments BD 2.5D détourés (`public/v2/instruments/`)** : `level1-water-jug-18l.webp`, `level1-vial-ml.webp`, `level1-batch-grid.webp`, `level1-single-image.webp`, `valve-wheel.webp`, `flowmeter-inline.webp`, `outlet-valve-body.webp`, `outlet-valve-handle.webp`, `water-column.webp`, tuyauterie verre/laiton (`pipe-*.webp`).
- **Props & objets** : `badge-clara.webp`, `note-vannes.webp`, `rapport-bassin.webp`, `journal-03h.webp`, `sonde-scanner.webp`, tiroir et caisse GPU (`drawer-desk-*`, `prop-caisse-gpu-*`).

### Personnages
- **NAÏA** — Goutte-compagnon cybernétique **SVG animée** (`NaiaAvatar` dans `src/components/NaiaDialogue.tsx`) : 5 expressions (`neutral`, `thinking`, `happy`, `alert`, `sad`), flotte librement hors bulle sans médaillon pour rester vivante et bien distincte d'HYDRA.
- `public/v2/characters/hydra-hostile.webp` & `hydra-synced.webp` *(1:1, 512×512 détouré)* — Emblème octogonal BD 2.5D ligne claire d'HYDRA (alerte cramoisie → symbiose émeraude).
- `public/v2/characters/clara-portrait.webp` *(1:1)* — Portrait redressé de Clara (extrait du badge) pour l'identification et le profil connecté du terminal.

### Glossaire Illustré (`public/v2/glossary/`)
- **25 vignettes BD 2.5D isométriques** (`640×640 px` WebP détouré, ~33–95 Ko chacune) couvrant 100 % de `TERMS_DICTIONARY`, posées directement sans second fond dans `GlossaryModal` avec zoom HD au clic (Option B : infobulle en jeu `<TechTerm>` conservée légère et textuelle).

### Salle 2 — Cœur du Datacenter HYDRA (`Acte II`, N4–N8)
- `public/v2/rooms/salle2/far-alert.webp`, `mid-alert.webp`, `near-alert.webp` & équivalents `*-stabilized.webp` alignés au pixel près.
- Cinématique `act1-to-2-1..3` *(16:9)* — Tunnel hydraulique, monolithe HYDRA, entrée monumentale du cœur serveur.

### Salle 3 — Salle de Gouvernance & Audit (`Acte III`, N9–N10)
- `public/v2/rooms/salle3/far-alert.webp`, `mid-alert.webp`, `near-alert.webp` & équivalents `*-stabilized.webp` alignés au pixel près.
- Cinématique `act2a-to-2b-1..3.webp` *(16:9)* — Ascenseur panoramique, mur d'archives numériques saturé, pupitre en marbre et sphère territoriale.

### Salle 4 — Observatoire Symbiose & Innovation Lab (`Acte IV`, N11–N13)
- `public/v2/rooms/salle4/far-alert.webp`, `mid-alert.webp`, `near-alert.webp` & équivalents `*-stabilized.webp` alignés au pixel près.
- Cinématique `act2-to-3-1..3.webp` *(16:9)* — Impulsion Symbiose, panorama HYDRA végétalisée à l'aube dorée, passerelle botanique vitrée.

### Fonds de Chapitres Hors-Salle (`public/chapters/`)
- `acte-1.webp`, `acte-2.webp`, `acte-3.webp`, `acte-4.webp`, `intro.webp`, `outro.webp`, `gameover.webp`.

---

## 4. Règles UX & Architecture V2 validées

- **Scène 16:9 plein cadre** : wrapper `.v2-room-stage` calibré pour zéro débordement vertical à `1280×800`, hotspots invisibles au repos révélés au survol/focus ou via la `Sonde`, évolution visuelle de la salle en 4 paliers.
- **Zéro doublon de progression & zéro boîte-dans-boîte** : progression unique par Acte dans le HUD (`Carte de Mission` cliquable + mode visite des salles stabilisées avec chrono en pause), modales mono-surface structurées par la typographie et de fins filets métalliques.
- **NAÏA flottante hors bulle** : placée dans un coin libre de hotspots dans les salles, grand format (`xl`) dans les cinématiques, fermeture en 1 clic / fond / `Échap`.
- **Réglette d'inventaire + Sonde (`InventoryDock`)** : unique instance DOM dans un coin libre au sol (`bottom-right` ou `top-right` selon la salle), infobulles orientées automatiquement dans le viewport.
- **Anti-triche classe & glossaire** : stations déjà validées ouvertes en **Rapports de stabilisation** lecture seule avec termes `<TechTerm>` interactifs ; `DiegeticStationModal` bascule à l'émeraude (`Stabilisé`) dès résolution.

---

## 5. Direction Game Design & Mécaniques (ADN Myst + Resident Evil)

Toutes les énigmes, consoles interactives et dossiers bonus appliquent ces principes mécaniques (indépendamment de la DA visuelle BD 2.5D définie en Section 1) :

- **Machines & instruments physiques façon *Myst*** : représenter les contraintes et arbitrages par des appareils manipulables (bancs d'essai, leviers, vannes, cadrans à aiguille, éprouvettes graduées, cavaliers enfichables, câbles animés) reliés en une chaîne physique cohérente de cause à effet, jamais par de simples QCM secs.
- **Fouille & inspection d'objets façon *Resident Evil* (zéro spoil avant essai)** : ne jamais afficher la réponse ou le verdict chiffré final avant manipulation. Fournir des objets à trouver dans la salle (clés/badges déverrouillant des lecteurs, feuillets techniques, carnets d'archive) à inspecter et croiser pour déduire la solution.
- **Double ergonomie (manipulation directe + clic/clavier)** : glisser-déposer ou rotation directe toujours doublés d'une alternative immédiate au clic simple et au clavier (`role="radio"`, focus visible, cibles ≥ 40 px).
- **Séquence mécanique & feedback sensoriel court** : chaque validation déclenche une courte mise en action visuelle et sonore (loquets, flux lumineux, aiguille qui oscille, alerte de surpression ou verrou émeraude), dans le respect strict de `prefers-reduced-motion`.
- **Sobriété informative & révélation progressive au survol** : zéro redondance entre titre de station, tableau texte et instrument physique. Une fois stabilisée, masquer les éléments devenus caducs (consigne d'objectif, alerte HYDRA hostile, rappel *Note à trouver*) tout en laissant les notes collectées consultables.

---

## 6. Ancrage pédagogique (Technologie 4e–3e · Cycle 4)

Le jeu est conçu pour des **élèves de 4e et 3e (13–15 ans)** dans le cadre du **programme de Technologie Cycle 4 (juin 2025)** et du cadre **Pix / CRCN** *(référentiel complet dans `KIT_ENSEIGNANT.md`)* :

- **Notions du programme mobilisées naturellement** : cahier des charges et comparaison multicritère d'un **OST** (objet ou système technique), **cycle de vie** (fabrication, utilisation, réemploi, fin de vie / DEEE), **chaîne d'information** (*Acquérir → Traiter → Communiquer*), chaîne d'énergie, sobriété numérique, biais de données et effet rebond.
- **Niveau de langue collège** : phrases courtes, concrètes et compréhensibles en autonomie ou en binôme. Éviter le jargon d'ingénieur inutile et s'appuyer sur `<TechTerm>` pour les notions clés du glossaire.
- **Autonomie & démarche d'investigation** : chaque défi se résout par l'observation, le croisement d'indices et l'essai raisonné.
