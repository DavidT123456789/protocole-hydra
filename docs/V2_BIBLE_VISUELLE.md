# Protocole Hydra v2 — Bible Visuelle, Charte UI & Architecture des Assets

## 1. Direction Artistique Unique : « Illustration Cinéma Peinte Contemporaine » (DA 2)

Pour garantir une identité visuelle forte, moderne, mature et parfaitement homogène d'un bout à l'autre de l'aventure, **Protocole Hydra adopte une seule direction artistique verrouillée (DA 2)**, strictement séparée des références de gameplay :

- **Direction Artistique (Visuel uniquement)** : **« Illustration Cinéma Peinte Contemporaine »** (*Semi-réaliste peint sans contours noirs*, qualité film d'animation contemporain façon *Makoto Shinkai* — dans la continuité exacte de l'écran titre `public/v2/title/` et des plans `prologue-1..3`, **sans aucun aspect horrifique ni glauque**, parfaitement adaptée aux collégiens de 4e–3e).
  - **4 piliers graphiques impératifs** :
    1. **Peinture numérique cinéma sans contours noirs** (*Cinematic animated feature film digital painting, Makoto Shinkai feature film art quality, NO black ink outlines*) : volumes peints riches et lisibles avec une touche picturale fine et subtile, reflets lumineux peints et éclairage cinématographique doux — **ni contour noir/cel-shading plat**, **ni photo brute / stock photo**.
    2. **Réalisme technique & crédibilité contemporaine** : composants informatiques, instruments hydrauliques, câblages, cartes, bâtiments et architectures immédiatement reconnaissables et mécaniquement/électroniquement crédibles (badge, clavier, barrette RAM, carte topographique, racks GPU, tuyauterie industrielle moderne).
    3. **Matériaux techniquement justifiés — zéro bronze/laiton décoratif** :
       - **Électronique, consoles, tablettes, instruments** : aluminium anodisé gris ardoise (`#27323c`), acier inoxydable brossé, polymère/graphite mat, verre antireflet, LED fonctionnelles.
       - **Cuivre uniquement là où la physique l'impose** : échangeurs thermiques (Salle 2), pistes/caloducs électroniques (RAM/GPU). La tuyauterie hydraulique de Salle 1 et du banc de test Niveau 2 utilise de l'**acier inoxydable brossé et du verre borosilicate transparent** pour une parfaite continuité salle ↔ instrument. **Cuivre/bronze interdits comme ornement** sur les consoles, tablettes, volants, pupitres ou établis.
       - **Architecture contemporaine** : béton architectural, verre, acier sombre, noyer lisse (Salle 3), chêne clair et pierre calcaire (Salle 4).
       - **Contraste narratif Alerte ↔ Stabilisé (jamais post-apo)** : en état d'**Alerte**, l'ambiance est plus sombre, contrastée et humide (ciel couvert/orageux, condensation légère, flaques au sol, légère patine de surchauffe — **zéro rouille lourde ni aspect horrifique**) ; en état **Stabilisé**, la salle bascule vers le **beau temps lumineux** avec rayons de soleil traversants, surfaces propres et sèches, et éclairage apaisé.
    4. **Palette signature « Eau & Éco-Ingénierie », lumière cinéma & parallaxe 2.5D** : gris ardoise mat + blanc/aluminium technique + **turquoise hydraulique (`#06b6d4` / `#22d3ee`)** + **émeraude (`#10b981`)** lors de la stabilisation (alertes cramoisi `#e11d48` / ambre `#f59e0b`). **Règle d'or du parallaxe 2.5D** : tout meuble du premier plan `near` doit être cadré **en amorce proche coupée par le bord bas/latéral (zéro pied posé au sol visible)** afin d'éviter tout effet de glissement au mouvement ; les meubles aux pieds visibles restent soudés sur le plan `far` et seuls les éléments sans appui au sol (hologrammes) flottent sur le plan `mid`.
  - **À proscrire absolument** :
    - **Contours noirs encrés** (*NO ink outlines, NO cartoon lines, NO comic linework*).
    - **Bronze, laiton ou cuivre décoratif systématique** (*NO decorative bronze/brass*), **rouille lourde, vert-de-gris, peinture écaillée, salissure ou esthétique post-apo**.
    - Tout héritage ***BioShock*, Art Déco 1930, steampunk victorien ou rétro-futuriste** (colonnes cannelées, engrenages gratuits, dômes en laiton, livres médiévaux en cuir à coins métalliques, fioles d'apothicaire à bouchon de liège).
    - Photo brute / stock photo / photoréalisme UE5 (et éviter les déclencheurs `studio lighting` ou `product photography` sur les objets techniques, tout comme les mots `2D` / `flat color planes` qui renvoient au cel-shading plat), icônes vectorielles plates sans volume, glassmorphism générique type app SaaS, néons cyberpunk gratuits.
- **Séparation DA vs Gameplay** :
  - ***Myst*** et ***Resident Evil*** inspirent **exclusivement le game design** (machines physiques cause → effet, fouille, inspection d'objets, clés/badges, notes à croiser — voir Section 5), **jamais** le style visuel.
- **Règle d'or des illustrations** : **Zéro texte lisible, zéro chiffre, zéro interface UI incrustée** dans les décors et instruments (tous les textes, badges, écrans numériques et infobulles sont rendus par React pour garantir la lisibilité, le glossaire `<TechTerm>` et l'accessibilité).
- **Progression architecturale & lumineuse par Acte (même époque contemporaine, même rendu peint sans contours)** :
  - **Acte I — Salle 1 (Station de Pompage & Contrôle)** : *Local technique souterrain contemporain*. Béton architectural gris, acier ardoise (`#14181e`), tuyauterie industrielle en **acier inoxydable brossé et regards en verre borosilicate transparent**, table tactique cyan ; état initial plus sombre et humide sous ciel orageux (alertes rouge cramoisi `#e11d48`, flaques et légère vapeur de fuite), basculant vers le beau temps ensoleillé, sol sec, eau turquoise (`#06b6d4`) et vert émeraude (`#10b981`) lors de la stabilisation.
  - **Acte II — Salle 2 (Cœur du Datacenter HYDRA)** : *Salle serveurs haute technologie*. Architecture monumentale en acier anodisé bleu-ardoise (`#121a22`), racks GPU réalistes, verres de sécurité, échangeur thermique métallique/cuivre fonctionnel, halos cobalt/cyan (`#38bdf8`) et alerte thermique orange-rouge (`#f97316`).
  - **Acte III — Salle 3 (Salle de Gouvernance & Audit)** : *Hall institutionnel contemporain*. Grandes baies vitrées sur la ville au crépuscule, charpente acier sombre, boiseries verticales lisses en noyer, console ardoise/acier brossé et pupitre minéral sobre — **zéro Art Déco, zéro bronze/laiton décoratif**.
  - **Acte IV — Salle 4 (Observatoire Symbiose & Innovation Lab)** : *Observatoire bioclimatique contemporain*. Verrière en chêne clair lamellé-collé et acier ardoise sombre, sol pierre calcaire claire, vue panoramique sur la ville végétalisée à l'aube dorée, bassin d'eau cristalline turquoise et vert émeraude (`#10b981`) — **zéro bronze décoratif**.

---

## 1 bis. Charte Interface & Châssis Diégétiques (Harmonie UI ↔ Illustration Cinéma Peinte)

Pour assurer une continuité naturelle entre les décors peints DA 2, les instruments illustrés et les fenêtres React :

- **Système typographique 2+1** :
  - **Display / Plaques de stations & titres** : `Barlow Condensed` (SemiBold / Bold) — évoque la signalétique technique et architecturale contemporaine tout en restant parfaitement lisible avec tous les accents français.
  - **Texte pédagogique & consignes** : `Plus Jakarta Sans` — lisibilité optimale au collège (13–15 ans).
  - **Compteurs, mesures & cadrans** : `JetBrains Mono` avec chiffres tabulaires (`tabular-nums`).
- **Châssis mats satinés plutôt que verre flouté SaaS** :
  - Les modales de stations (`DiegeticStationModal`), le HUD flottant, l'inventaire (`InventoryDock`) et les fiches d'inspection (`ItemInspectionShowcase`) utilisent des **surfaces sombres satinées à grain très fin** (`#11151c` à `#171c24`) bordées d'un **liseré sombre net (`#05070b`)** et d'un **filet métallique intérieur** assorti aux matériaux contemporains de la salle (ardoise/turquoise en Salle 1, acier/cyan en Salle 2, noyer/acier brossé/indigo en Salle 3, chêne clair/ardoise/émeraude en Salle 4).
  - Coins techniques nets (`rounded-lg` / `rounded-xl` / `rounded-2xl`) ; suppression des gros `backdrop-blur` flottants au-dessus des décors 2.5D.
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

## 1 ter. Standard de Qualité, Détourage & Formules Prompts Maîtres (DA 2)

### Règles techniques des fichiers
- **Définitions cibles** : `3840 × 2160 px` (4K natif) pour les cinématiques, chapitres et fonds de salles ; natif HD (`~2050–2300 px`) pour les 5 consoles ; `1024–1440 px` pour les objets, instruments et vignettes du glossaire (`1280 px` max pour permettre le zoom HD).
- **Aucun redimensionnement destructif** : ne jamais dégrader inutilement la définition des visuels générés ou upscalés 4K par l'auteur.
- **Compression sans perte visible uniquement** : WebP haute fidélité (`quality: 88`, `smartSubsample`, `effort: 6` sur les scènes opaques 4K ; `quality: 92`, `alphaQuality: 100`, `smartSubsample`, `effort: 6` sur tous les assets détourés à canal alpha).
- **Préservation du piqué navigateur** : overscan par dimensions natives (`width`/`height`/`left`/`top`) dans `ParallaxBackdrop25D`, sans `transform: scale(...)`, et sans voile sombre global sur le centre des illustrations.
- **Répartition WebP détouré vs SVG/React** :
  - **WebP détouré (détourage auto)** : tout instrument physique, console, objet d'inventaire, levier, vanne, prop de décor fixe bénéficiant du rendu Illustration Cinéma Peinte DA 2.
  - **SVG / React par-dessus** : uniquement les éléments animés ou dynamiques en temps réel (aiguilles mobiles, voyants/LED, niveaux d'eau, chiffres de compteurs, texte pédagogique, NAÏA animée).

### Formules Maîtres DA 2 (catalogue complet dans `docs/V2_PROMPTS_DA2.md` et `docs/V2_PROMPTS_DA2_BATCH10.md`)

> **1. Décors, salles 16:9, cinématiques & chapitres :**
> *Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights, atmospheric depth and smooth cinematic illumination, realistic contemporary engineering and architecture, matte painted slate-grey steel, brushed silver stainless steel, clear glass, architectural concrete and contemporary wood, functional turquoise-cyan and emerald accents, 16:9 widescreen composition, strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO decorative bronze, NO brass, NO rust, NO BioShock, NO Art Deco, NO steampunk, zero text, zero numbers, zero letters, zero UI overlays, ultra-sharp high resolution.*

> **2. Châssis, consoles & instruments mécaniques (vue frontale orthographique) :**
> *Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights and smooth cinematic top-left illumination, realistic contemporary industrial engineering design, matte slate-grey painted aluminum, brushed silver stainless steel trim, dark matte graphite polymer, clear glass, subtle turquoise-cyan or emerald indicator accents, subtle painted atmospheric rim light, strict orthographic front view, isolated painted asset on pure transparent background (auto-cutout), strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO decorative bronze, NO brass, NO copper trim, NO rust, NO scratches, NO BioShock, NO Art Deco, NO steampunk, zero text, zero numbers, zero letters, zero UI overlays, ultra-sharp high resolution.*

> **3. Objets d'inventaire, documents, matériel tech & icônes du Glossaire (vue 3/4 isométrique) :**
> *Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights and smooth cinematic top-left illumination, realistic contemporary hardware, scientific object or engineering document, matte slate-grey painted aluminum, brushed silver stainless steel, clean matte polymer, crisp white technical paper and clear glass, subtle turquoise-cyan or emerald glow where functionally appropriate, subtle painted atmospheric rim light, 3/4 isometric view, isolated painted prop on pure transparent background (auto-cutout), strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO decorative bronze, NO brass, NO medieval leather, NO rust, NO dirt, NO BioShock, NO steampunk, zero text, zero numbers, zero letters, zero UI overlays, ultra-sharp high resolution.*

> **4. Portraits humains (`clara-portrait.webp`) :**
> *Cinematic animated feature film character digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, soft natural painted skin shading and smooth cinematic illumination, realistic adult facial proportions, strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, zero text, ultra-sharp high resolution.*

### État de migration vers la DA 2 (suivi complet dans `docs/V2_PROMPTS_DA2.md`)

| Catégorie | Statut DA 2 | Détail |
| :--- | :--- | :--- |
| **Écran Titre (`public/v2/title/*`, 12 fichiers)** | **Conforme DA 2 ✅** | Déjà en peinture cinéma sans contours noirs (`2805×1440`) |
| **Carte holo (`holo-city-map.webp`) & VFX Salle 1 (5 fichiers)** | **Conforme DA 2 ✅** | Déjà compatibles (`holo-city-map.webp` porte des coordonnées de hubs calées dans `leakDetectionRules.ts`) |
| **85 Assets Isolés (Personnages 3, Instruments 19, Objets 15, GPU 6, Glossaire 25)** + **6 Coffres Secrets** | **Migré DA 2 ✅** | 100 % regénérés en DA 2 (`1024–1440 px` / consoles HD natives, alignés et testés) |
| **20 Cinématiques & Chapitres (`prologue-1..4`, `act*`, `chapters/*`)** | **Migré DA 2 · 4K ✅** | 100 % regénérés en DA 2 et passés en **4K natif (`3840×2160`)** |
| **Les 4 Salles 2.5D (`salle1..4/*`)** | **En cours de refonte DA 2 (4K)** | Génération neuve 16:9 (Formule Maître + premier plan `near` en amorce sans pieds visibles), éditions *stabilisé*/*tiroir* depuis l'alerte, puis découpe parallaxe et recalibrage CSS/TS |

---

## 2. Architecture des 4 Salles (Plan V2 — Déployé)

| Salle | Acte | Niveaux couverts | Matériaux dominants (contemporains, sans bronze décoratif) | État initial | État final |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Salle 1 — Station de Pompage & Contrôle** | Acte I | N1, N2, N3 | Béton architectural gris, acier ardoise, tuyauterie inox brossé & regards verre | Alerte sombre et humide, vapeur, flaques, porte verrouillée | Beau temps ensoleillé, sol sec, turquoise/émeraude, porte vers HYDRA ouverte |
| **Salle 2 — Cœur du Datacenter HYDRA** | Acte II | N4, N5, N6, N7, N8 | Acier anodisé bleu-ardoise, inox brossé, verre de sécurité, échangeur thermique | Surchauffe, racks surchargés, échangeur en vapeur | Free cooling, boucle fermée, ascenseur vers Gouvernance ouvert |
| **Salle 3 — Salle de Gouvernance & Audit** | Acte III | N9, N10 | Baies vitrées, acier sombre, noyer lisse, ardoise, pierre sobre | Données fragmentées, anneaux d'alerte, baies scellées | Audit équitable, charte ratifiée, passerelle Symbiose ouverte |
| **Salle 4 — Observatoire Symbiose & Innovation Lab** | Acte IV | N11, N12, N13 | Verrière chêne clair & acier ardoise, pierre calcaire claire, verre, végétation | Aube fraîche, répartiteur à équilibrer, Lab en attente | Ville en symbiose végétalisée dorée, terrasse finale ouverte |

---

## 3. Manifeste des Assets Déployés (`public/v2/`)

Tous les décors et plans de cinématiques sont au ratio **16:9**. Les portraits et objets isolés sont au ratio **1:1**.

### Écran Titre
- `public/v2/title/hd-composite.webp` + 5 calques parallaxe (`hd-layer-1-sky.webp` à `hd-layer-5-window.webp`) + volutes de fumée (`smoke-puff-0..5.webp`) — **référence DA 2 validée**.

### Cinématique Prologue « Alerte sur le Bassin »
- `public/v2/cinematics/prologue-1..4.webp` *(16:9)* — Ville riveraine au crépuscule, tours HYDRA en alerte, salle de supervision, sas vers la station souterraine.

### Salle 1 — Station de Pompage & Contrôle (`Acte I`, N1–N3)
- `public/v2/rooms/salle1/far-alert.webp`, `mid-alert.webp`, `near-alert.webp` & équivalents `*-stabilized.webp` alignés au pixel près.
- **Instruments DA 2 détourés (`public/v2/instruments/`)** : `level1-water-jug-18l.webp`, `level1-vial-ml.webp`, `level1-batch-grid.webp`, `level1-single-image.webp`, `valve-wheel.webp`, `flowmeter-inline.webp`, `outlet-valve-body.webp`, `outlet-valve-handle.webp`, `water-column.webp`, tuyauterie verre/acier (`pipe-*.webp`).
- **Props & objets** : `badge-clara.webp`, `note-vannes.webp`, `rapport-bassin.webp`, `journal-03h.webp`, `sonde-scanner.webp`, tiroir et caisse GPU (`drawer-desk-*`, `prop-caisse-gpu-*`).

### Personnages
- **NAÏA** — Goutte-compagnon cybernétique **SVG animée** (`NaiaAvatar` dans `src/components/NaiaDialogue.tsx`) : 5 expressions (`neutral`, `thinking`, `happy`, `alert`, `sad`), flotte librement hors bulle sans médaillon pour rester vivante et bien distincte d'HYDRA.
- `public/v2/characters/hydra-hostile.webp` & `hydra-synced.webp` *(1:1, 512×512 détouré)* — Emblème octogonal DA 2 d'HYDRA (alerte cramoisie → symbiose émeraude).
- `public/v2/characters/clara-portrait.webp` *(1:1)* — Portrait peint DA 2 de Clara pour l'identification et le profil connecté du terminal.

### Glossaire Illustré (`public/v2/glossary/`)
- **25 vignettes DA 2 isométriques** (`1280 px` max, WebP Q92 détouré pour zoom HD) couvrant 100 % de `TERMS_DICTIONARY`, posées directement sans second fond dans `GlossaryModal` avec zoom au clic (Option B : infobulle en jeu `<TechTerm>` conservée légère et textuelle).

### Salle 2 — Cœur du Datacenter HYDRA (`Acte II`, N4–N8)
- `public/v2/rooms/salle2/far-alert.webp`, `mid-alert.webp`, `near-alert.webp` & équivalents `*-stabilized.webp` alignés au pixel près.
- Cinématique `act1-to-2-1..3.webp` *(16:9)* — Tunnel hydraulique, monolithe HYDRA, entrée monumentale du cœur serveur.

### Salle 3 — Salle de Gouvernance & Audit (`Acte III`, N9–N10)
- `public/v2/rooms/salle3/far-alert.webp`, `mid-alert.webp`, `near-alert.webp` & équivalents `*-stabilized.webp` alignés au pixel près.
- Cinématique `act2a-to-2b-1..3.webp` *(16:9)* — Ascenseur panoramique, mur d'archives numériques saturé, pupitre minéral et sphère territoriale.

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

Toutes les énigmes, consoles interactives et dossiers bonus appliquent ces principes mécaniques (indépendamment de la DA visuelle Illustration Cinéma Peinte DA 2 définie en Section 1) :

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
