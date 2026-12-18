# Protocole Hydra v2 — Catalogue Complet des Prompts DA 2 (« Illustration Cinéma Peinte Contemporaine »)

> **Rappel DA 2 verrouillée ([V2_BIBLE_VISUELLE.md](./V2_BIBLE_VISUELLE.md))** :
> - Peinture numérique cinéma qualité film d'animation (*Makoto Shinkai*, volume peint riche et touche picturale fine et subtile, **sans contours noirs / cel-shading plat** et **sans photo brute / stock photo**).
> - **Matériaux contemporains techniquement justifiés** : aluminium anodisé gris ardoise, acier inoxydable brossé, polymère mat, verre clair, béton architectural, noyer / chêne clair, accents fonctionnels turquoise/cyan & émeraude.
> - **Zéro bronze/laiton décoratif**, zéro rouille, zéro *BioShock*, zéro Art Déco, zéro steampunk, **zéro texte/chiffre/lettre lisible**.

---

## Lot 0 — Assets déjà conformes DA 2 (21 fichiers à NE PAS refaire ✅)

| Dossier / Fichiers | Nb | Raison |
| :--- | :---: | :--- |
| `public/v2/title/*` (`hd-composite`, `hd-layer-1..5`, `smoke-puff-0..5`) | 12 | Déjà en peinture cinéma sans contours noirs — c'est la référence visuelle du projet. |
| `public/v2/cinematics/prologue-1.webp`, `prologue-2.webp`, `prologue-3.webp` | 3 | Déjà en peinture cinéma sans contours noirs (seul `prologue-4.webp` est à refaire en Lot 6). |
| `public/v2/instruments/holo-city-map.webp` | 1 | Carte tactique bleue/ardoise sans contours cartoon — **ne pas régénérer** car les coordonnées des hubs sont calées pixel par pixel dans `src/utils/leakDetectionRules.ts`. |
| `public/v2/rooms/salle1/vfx-*.webp` (`steam-puff`, `water-drop`, `water-puddle`, `water-ripple`, `water-spray`) | 5 | Effets particules génériques déjà compatibles avec la DA 2. |

---

## Lot 1 — Personnages & Identité (3 assets)

### 1.1 `public/v2/characters/clara-portrait.webp` *(1:1 · fond neutre clair)*
```text
Cinematic animated feature film character digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights and smooth cinematic illumination. Head-and-shoulders ID portrait of Clara, a 28-year-old European female hydrological engineer facing forward with a calm, confident slight smile: realistic facial proportions and subtle natural skin shading, dark brown hair neatly tied back in a low ponytail with soft natural bangs framing her face, wearing a clean light stone-grey technical field shirt over a white crew-neck tee. Soft smooth cinematic illumination, clean pale cool-grey neutral background, strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO sci-fi visor, zero text, ultra-sharp high resolution.
```

### 1.2 `public/v2/characters/hydra-hostile.webp` *(1:1 · fond transparent détouré · vue frontale)*
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights and smooth cinematic top-left illumination. Strict front view of the HYDRA AI security core emblem: a sleek symmetrical octagonal architectural hardware module crafted from dark matte anodized slate-grey aluminum with crisp chamfered interlocking panels, brushed stainless steel structural seams, and a central recessed thick clear glass optical core glowing intensely crimson-red with subtle radial crimson status light strips along the eight segments. Subtle painted atmospheric rim light, subtle red internal glow, isolated painted emblem on pure transparent background (auto-cutout), strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, NO brass, NO copper, NO rust, NO BioShock, zero text, zero numbers, ultra-sharp high resolution.
```

### 1.3 `public/v2/characters/hydra-synced.webp` *(1:1 · fond transparent détouré · vue frontale · idéalement en édition img2img de `hydra-hostile`)*
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights and smooth cinematic top-left illumination. Strict front view of the stabilized HYDRA AI symbiosis core emblem: exact same sleek symmetrical octagonal dark matte anodized slate-grey aluminum module with crisp chamfered panels and brushed stainless steel seams, now with its central clear glass optical core glowing serenely luminous emerald-turquoise with soft cyan-emerald harmony light strips along the eight segments. Bright subtle painted atmospheric rim light, isolated painted emblem on pure transparent background (auto-cutout), strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, NO brass, NO copper, NO rust, zero text, zero numbers, ultra-sharp high resolution.
```

---

## Lot 2 — Cadres Consoles & Instruments Interactifs (19 assets)

### A. Les 5 grands cadres de stations (vue frontale orthographique · écran intérieur VIDE pour l'UI React)

### 2.1 `public/v2/instruments/console-tablet-frame.webp` *(16:10 · vue frontale · fond transparent)*
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights and smooth cinematic top-left illumination. Orthographic front view of a sleek ruggedized modern engineering field tablet frame with a very large, completely empty, flat dark matte charcoal screen bay occupying 84% of the interior area (clean empty dark slate surface for UI overlay). Outer bezel built from matte anodized slate-grey aluminum with crisp chamfered edges, subtle matte dark graphite corner bumpers, brushed stainless steel side buttons on top-left, and a thin recessed turquoise power status indicator on the right edge. Subtle painted atmospheric rim light, isolated painted frame on pure transparent background (auto-cutout), strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, NO brass, NO copper, NO rust, zero text, zero numbers, zero UI elements on the screen, ultra-sharp high resolution.
```

### 2.2 `public/v2/instruments/console-holotable-slate-4x3.webp` *(4:3 · vue frontale · fond transparent)*
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights and smooth cinematic top-left illumination. Orthographic front view of an octagonal-cornered modern tactical hydrological holotable top bezel with a very large, completely empty, flat deep navy-charcoal matte screen bay occupying 82% of the interior area (clean empty dark surface for tactical map overlay). Outer frame built from precision dark anodized slate-grey steel with crisp architectural bevels, brushed stainless steel fasteners, and clean recessed glowing turquoise-cyan perimeter optical strips along the beveled corners. Subtle painted atmospheric rim light, isolated painted frame on pure transparent background (auto-cutout), strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, NO brass, NO copper, NO rust, zero text, zero numbers, zero UI elements on the screen, ultra-sharp high resolution.
```

### 2.3 `public/v2/instruments/console-telemetry-frame.webp` *(16:10 · vue frontale · fond transparent)*
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights and smooth cinematic top-left illumination. Orthographic front view of a wide modern datacenter server telemetry console bezel with a very large, completely empty, flat dark matte charcoal screen bay occupying 84% of the interior area (clean empty dark slate surface for UI overlay). Outer frame built from sleek cool anodized blue-slate aluminum with crisp machined cooling vents on top and bottom edges, brushed stainless steel reinforced corners, slim precision thermal fin strips on the left and right edges, and crisp recessed cyan status LEDs. Subtle painted atmospheric rim light, isolated painted frame on pure transparent background (auto-cutout), strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, NO brass, NO rust, NO BioShock, zero text, zero numbers, zero UI elements on the screen, ultra-sharp high resolution.
```

### 2.4 `public/v2/instruments/console-audit-desk.webp` *(17:10 · vue frontale · fond transparent)*
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights and smooth cinematic top-left illumination. Orthographic front view of a wide rectangular civic audit desk monitor frame with a very large, completely empty, flat dark matte charcoal screen bay occupying 82% of the interior area (clean empty dark slate surface for UI overlay). Outer chassis built from sleek matte anodized dark slate aluminum with crisp chamfered edges, slim vertical contemporary smooth walnut wood inlay panels on the left and right edges, thin brushed stainless steel trim lines, and two tiny subtle turquoise status LEDs on the side edges. Clean minimalist contemporary craftsmanship, subtle painted atmospheric rim light, isolated painted frame on pure transparent background (auto-cutout), strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, NO brass, NO copper, NO Art Deco, NO 1930s columns, NO BioShock, NO rust, zero text, zero numbers, zero UI elements on the screen, ultra-sharp high resolution.
```

### 2.5 `public/v2/instruments/console-symbiose-bench.webp` *(17:10 · vue frontale · fond transparent)*
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights and smooth cinematic top-left illumination. Orthographic front view of a wide rectangular bioclimatic environmental lab console frame with a very large, completely empty, flat dark pine-slate matte screen bay occupying 82% of the interior area (clean empty dark surface for UI overlay). Outer frame constructed from smooth architectural light-oak wood panels seamlessly fitted into a sleek anodized dark-slate aluminum sub-frame with crisp chamfered edges, brushed stainless steel precision brackets, two sleek integrated clear borosilicate glass micro-hydroponic sensor cylinders with metal caps holding fresh green seedlings and clear water on the upper left and right corners, and subtle emerald status light strips. Soft morning painted atmospheric rim light, isolated painted frame on pure transparent background (auto-cutout), strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, NO brass, NO cork stoppers, NO fantasy apothecary vials, NO rustic medieval wood, zero text, zero numbers, zero UI elements on the screen, ultra-sharp high resolution.
```

### B. Visuels pédagogiques Niveau 1 (4 assets)

### 2.6 `public/v2/instruments/level1-water-jug-18l.webp` *(1:1 · 3/4 léger · fond transparent)*
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights and smooth cinematic top-left illumination. A clean modern 18-liter transparent borosilicate glass laboratory water carboy filled with crystal-clear turquoise-tinted fresh water showing realistic gentle ripples and soft underwater caustic light reflections, held inside a minimalist matte dark slate-grey anodized aluminum protective carrier frame with a dark ergonomic top handle, brushed stainless steel screw cap, and a sleek stainless steel bottom spigot tap. Subtle painted atmospheric rim light, isolated painted prop on pure transparent background (auto-cutout), strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, NO brass, NO copper bands, NO rust, zero text, zero numbers, ultra-sharp high resolution.
```

### 2.7 `public/v2/instruments/level1-vial-ml.webp` *(1:1 · vue frontale · fond transparent)*
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights and smooth cinematic top-left illumination. A sleek empty modern scientific borosilicate glass graduated cylinder standing upright in straight front view, clear crisp unnumbered graduation tick marks painted subtly along the glass, resting securely on a minimalist hexagonal matte dark slate-grey anodized aluminum laboratory base. Subtle painted atmospheric rim light, realistic clear glass specular highlights, isolated painted prop on pure transparent background (auto-cutout), strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, NO brass, NO copper, NO rust, zero text, zero numbers, ultra-sharp high resolution.
```

### 2.8 `public/v2/instruments/level1-single-image.webp` *(16:10 · opaque · visuel IA générée exemple)*
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork and luminous soft painted highlights. A charming detailed painted illustration of a fluffy orange tabby cat wearing a sleek white-and-slate modern space suit with a clear glass helmet floating playfully in deep starry space beside a glowing turquoise-blue Earth planet with swirling clouds and distant golden stars. Clean luminous space lighting, strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, zero text, zero numbers, ultra-sharp high resolution.
```

### 2.9 `public/v2/instruments/level1-batch-grid.webp` *(16:9 · opaque · grille 5×4 de 20 vignettes)*
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork and luminous soft painted highlights. A clean dark slate-navy gallery grid containing 20 distinct small rectangular painted sci-fi and nature thumbnail scenes arranged in a neat 5 columns by 4 rows grid (futuristic eco-cities, glowing forests, planets, galaxies, Mars rovers, underwater submersibles, solar arrays, crystal caves), all painted in harmonious luminous Makoto Shinkai cinema style without ink outlines. The 4th thumbnail in the 2nd row features the orange astronaut cat floating in space beside Earth and is highlighted with a crisp glowing cyan selection corner bracket frame. Clean dark grid borders, strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO text, NO numbers, NO UI buttons, ultra-sharp 16:9 high resolution.
```

### C. Pièces hydrauliques & mécaniques modulaires Niveau 2 (10 assets · vue frontale orthographique · fond transparent)

### 2.10 `public/v2/instruments/valve-wheel.webp` *(1:1 · parfaitement centré et symétrique)*
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights and smooth cinematic top-left illumination. Perfectly centered, perfectly symmetrical circular modern industrial hydraulic valve handwheel seen in strict orthographic front view: four sleek chamfered spokes in clean matte anodized slate-grey steel, an ergonomic matte dark-graphite outer grip rim with subtle machined notches and thin crisp turquoise directional alignment ticks, and a precision circular brushed stainless steel center hub with six neat hex bolts. Subtle painted atmospheric rim light, isolated painted prop on pure transparent background (auto-cutout), strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, NO brass, NO copper, NO rust, NO scratches, NO BioShock, zero text, zero numbers, ultra-sharp high resolution.
```

### 2.11 `public/v2/instruments/flowmeter-inline.webp` *(2:1 horizontal · vue frontale · écran central vide)*
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights and smooth cinematic top-left illumination. Strict orthographic front view of a modern inline digital hydraulic flowmeter mounted horizontally between two short brushed stainless steel pipe stubs with bolted flanges on left and right: clean rectangular matte anodized slate-grey aluminum housing with chamfered corners, a completely empty flat dark black recessed rectangular digital readout screen in the center (empty for React overlay), a small clean circular status LED housing at upper right, and a slim black stainless telemetry antenna rising from the top-left. Subtle painted atmospheric rim light, isolated painted prop on pure transparent background (auto-cutout), strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, NO brass, NO copper, NO rust, NO scratches, zero text, zero numbers, ultra-sharp high resolution.
```

### 2.12 `public/v2/instruments/outlet-valve-body.webp` *(3:1 horizontal · vue frontale · centré)*
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights and smooth cinematic top-left illumination. Strict orthographic front view of a modern industrial inline quarter-turn hydraulic valve body (WITHOUT handle, COMPLETELY FLAT smooth top edge with NO vertical stem or bonnet protruding from the top) aligned strictly horizontally: symmetric brushed stainless steel inlet and outlet pipe flanges on left and right, precision machined hexagonal stainless steel coupling nuts, and a central flat-topped square matte anodized slate-grey steel valve housing with a clean circular brushed stainless mounting boss and square keyway shaft facing STRAIGHT FORWARD directly at the viewer in the exact center (50%, 50%) of the front face. Subtle painted atmospheric rim light, isolated painted prop on pure transparent background (auto-cutout), strictly NO black ink outlines, NO top stem, NO vertical bonnet, NO lever handle, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, NO brass, NO copper, NO rust, NO scratches, zero text, zero numbers, ultra-sharp high resolution.
```

### 2.13 `public/v2/instruments/outlet-valve-handle.webp` *(2:1 · vue frontale · levier droit horizontal)*
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights and smooth cinematic top-left illumination. Strict orthographic front view of a sleek modern quarter-turn hydraulic valve lever handle aligned horizontally: a precision brushed stainless steel circular hub mount on the left with a slim tapered anodized slate-grey steel arm extending to the right, finished with an ergonomic matte turquoise-teal technical rubberized grip sleeve. Subtle painted atmospheric rim light, isolated painted prop on pure transparent background (auto-cutout), strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, NO brass, NO copper, NO rust, NO scratches, zero text, zero numbers, ultra-sharp high resolution.
```

### 2.14 `public/v2/instruments/water-column.webp` *(1:2.2 vertical · vue frontale · cylindre vide transparent)*
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights and smooth cinematic top-left illumination. Strict orthographic front view of a tall modern industrial sight-glass water column housing (completely empty clear transparent glass tube in the center so animated water can render behind/inside): top and bottom flanged manifolds in clean matte anodized slate-grey steel with brushed stainless steel bolts, two slim vertical brushed stainless steel protective tie-rods flanking the crystal-clear thick glass cylinder, and a clean minimalist stainless bleed valve on top. Subtle painted atmospheric rim light, isolated painted prop on pure transparent background (auto-cutout), strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, NO brass, NO copper, NO rust, zero text, zero numbers, ultra-sharp high resolution.
```

### 2.15 `public/v2/instruments/pipe-glass-h.webp` *(3:1 horizontal · vue frontale)*
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights and smooth cinematic top-left illumination. Strict orthographic front view of a straight horizontal segment of modern industrial clear borosilicate sight-glass pipe spanning edge-to-edge horizontally, completely empty transparent interior with clean subtle specular highlights along the top and bottom glass walls, neatly capped at both left and right ends with brushed stainless steel collar rings. Subtle painted atmospheric rim light, isolated painted prop on pure transparent background (auto-cutout), strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, NO brass, NO rust, zero text, ultra-sharp high resolution.
```

### 2.16 `public/v2/instruments/pipe-glass-v.webp` *(1:3 vertical · vue frontale)*
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights and smooth cinematic top-left illumination. Strict orthographic front view of a straight vertical segment of modern industrial clear borosilicate sight-glass pipe spanning edge-to-edge vertically, completely empty transparent interior with clean subtle specular highlights along the left and right glass walls, neatly capped at top and bottom with brushed stainless steel collar rings. Subtle painted atmospheric rim light, isolated painted prop on pure transparent background (auto-cutout), strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, NO brass, NO rust, zero text, ultra-sharp high resolution.
```

### 2.17 `public/v2/instruments/pipe-elbow.webp` *(1:1 · vue frontale · coude 90°)*
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights and smooth cinematic top-left illumination. Strict orthographic front view of a clean modern 90-degree industrial hydraulic pipe elbow joint crafted from matte anodized slate-grey steel with smooth precision-machined brushed stainless steel flanged collars at both open ends (connecting top and right). Subtle painted atmospheric rim light, isolated painted prop on pure transparent background (auto-cutout), strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, NO brass, NO copper, NO rust, NO scratches, zero text, ultra-sharp high resolution.
```

### 2.18 `public/v2/instruments/pipe-flange.webp` *(3:2 horizontal · vue de PROFIL latéral · bride de raccord)*
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights and smooth cinematic top-left illumination. Strict orthographic SIDE PROFILE view (NOT a front circular ring face!) of a clean modern industrial pipe coupling flange collar: horizontal bolted mounting flange band in matte anodized slate-grey steel across the middle with four brushed stainless steel hex bolts facing forward, a short vertical brushed stainless steel pipe stub rising from top center, and a narrow dark matte rubber gasket plus brushed steel coupling base underneath. Subtle painted atmospheric rim light, isolated painted prop on pure transparent background (auto-cutout), strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, NO brass, NO copper, NO rust, NO scratches, zero text, ultra-sharp high resolution.
```

### 2.19 `public/v2/instruments/pipe-endcap.webp` *(2:1 horizontal · vue de PROFIL latéral · bouchon d'extrémité)*
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights and smooth cinematic top-left illumination. Strict orthographic SIDE PROFILE view (NOT a front circular face!) of a clean modern industrial horizontal pipe termination end-cap aligned left-to-right: sleek machined hexagonal brushed stainless steel sealed cap nut on the left connected to a bolted matte anodized slate-grey steel clamp ring and an open cylindrical brushed steel pipe coupling sleeve on the right. Subtle painted atmospheric rim light, isolated painted prop on pure transparent background (auto-cutout), strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, NO brass, NO copper, NO rust, NO scratches, zero text, ultra-sharp high resolution.
```

---

## Lot 3 — Objets d'Inventaire (15 assets · 1:1 · 3/4 isométrique · fond transparent)

### 3.1 `public/v2/items/badge-clara.webp` *(Acte I — Clé)*
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights and smooth cinematic top-left illumination. A sleek modern corporate hydrological engineer ID access badge floating at a slight diagonal angle: crisp matte off-white rigid PVC smart card with a clean turquoise top header stripe featuring a tiny white water droplet icon, a crisp small painted portrait of Clara (28-year-old dark-haired female engineer) on the left, clean minimalist horizontal grey abstract graphic bars (representing blurred fields, zero readable text), a neat metallic gold smart-card microchip on the right, a clean barcode along the bottom, held at the top slot by a brushed stainless steel crocodile clip attached to a folded turquoise woven lanyard strap. Subtle painted atmospheric rim light, isolated painted prop on pure transparent background (auto-cutout), strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, NO rust, zero readable text, zero numbers, zero letters, ultra-sharp high resolution.
```

### 3.2 `public/v2/items/note-vannes.webp` *(Acte I — Indice N2)*
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights and smooth cinematic top-left illumination. A clean modern laminated technical engineering reference sheet seen in 3/4 isometric view, clipped neatly onto a thin matte slate-grey backing card: crisp white technical grid paper displaying a neat minimalist schematic diagram of 5 parallel hydraulic pipes with circular valve icons, three highlighted in clean turquoise-cyan and two dimmed in slate grey, plus clean flow arrows and abstract graphic bar lines (purely visual schematic, zero readable words or numbers). Subtle painted atmospheric rim light, isolated painted prop on pure transparent background (auto-cutout), strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO yellowed parchment, NO bronze, NO dirt, zero text, zero numbers, zero letters, ultra-sharp high resolution.
```

### 3.3 `public/v2/items/journal-03h.webp` *(Acte I — Indice N3)*
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights and smooth cinematic top-left illumination. A sleek modern handheld hydrological telemetry logger seen in 3/4 isometric view: matte anodized slate-grey aluminum casing with crisp chamfered edges, slim brushed silver stainless steel side rails and precision hex screws, compact black telescopic sensor antenna on top, matte dark graphite rubberized ergonomic side grip. Flush anti-glare glass screen displaying a crisp glowing turquoise analog clock dial set strictly to 3:00 (no numbers, only clean tick marks), two glowing cyan and coral-amber sinusoidal flow waveforms below, and minimalist segmented vertical LED bar meters. Subtle painted atmospheric rim light, isolated painted prop on pure transparent background (auto-cutout), strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, NO brass, NO copper, NO rust, NO scratches, NO BioShock, NO steampunk, zero text, zero numbers, zero letters, ultra-sharp high resolution.
```

### 3.4 `public/v2/items/rapport-bassin.webp` *(Acte I — Lore)*
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights and smooth cinematic top-left illumination. A neatly folded modern topographic hydrological river basin map partially unfolded in 3/4 isometric view: crisp clean off-white matte technical map paper with sharp geometric fold creases, delicate light grey-brown contour elevation lines, a winding luminous turquoise-blue river flowing across the center with clean tributaries, small subtle dark-slate pumping station schematic markers connected by thin blue pipeline arrows. Subtle painted atmospheric rim light, isolated painted prop on pure transparent background (auto-cutout), strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO medieval parchment, NO stains, NO bronze, zero text, zero numbers, zero letters, ultra-sharp high resolution.
```

### 3.5 `public/v2/items/dossier-climat.webp` *(Acte II — Indice N4)*
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights and smooth cinematic top-left illumination. A sleek modern architectural blueprint storage tube seen in 3/4 isometric view: cylindrical matte anodized dark slate-grey aluminum tube with brushed stainless steel end-cap opened slightly, revealing neatly rolled crisp pale-blue and white climate/network planning maps peeking out with subtle glowing cyan fiber-optic route lines and climate zone bands. Subtle painted atmospheric rim light, isolated painted prop on pure transparent background (auto-cutout), strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, NO brass, NO leather straps, NO rust, zero text, zero numbers, zero letters, ultra-sharp high resolution.
```

### 3.6 `public/v2/items/rapport-mix-electrique.webp` *(Acte II — Indice N5)*
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights and smooth cinematic top-left illumination. A sleek ultra-thin modern frosted-glass and anodized slate-grey digital telemetry card seen in 3/4 isometric view: glowing minimalist dark slate display showing clean 24-hour energy mix waveforms — a warm golden-amber solar curve peaking at midday and a strong luminous turquoise-emerald wind power curve rising smoothly through the night, alongside minimalist clean vertical bar indicators. Subtle painted atmospheric rim light, isolated painted prop on pure transparent background (auto-cutout), strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, NO brass, NO rust, zero text, zero numbers, zero letters, ultra-sharp high resolution.
```

### 3.7 `public/v2/items/journal-baie.webp` *(Acte II — Indice N7)*
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights and smooth cinematic top-left illumination. A sleek modern datacenter engineer's clipboard seen in 3/4 isometric view: clean brushed anodized slate-grey aluminum board with a neat minimalist brushed stainless steel spring clip holding crisp technical cyan-blue architectural diagnostic sheets showing a clean isometric server rack schematic, a CPU/RAM circuit diagram with tiny glowing red fault dots, and minimalist bar/dial charts (purely visual graphics, no readable words). Subtle painted atmospheric rim light, isolated painted prop on pure transparent background (auto-cutout), strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, NO brass clip, NO rust, NO dirt stains, zero text, zero numbers, zero letters, ultra-sharp high resolution.
```

### 3.8 `public/v2/items/schema-chaleur.webp` *(Acte II — Lore N8)*
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights and smooth cinematic top-left illumination. A clean modern laminated technical engineering schematic card mounted in a slim matte slate-grey aluminum frame, seen in 3/4 isometric view: crisp pale-grey/white engineering diagram depicting a closed-loop heat recovery system — a dark server block emitting warm orange-red thermal flow arrows into a clean heat exchanger coil, transferring heat cleanly into a turquoise-blue municipal district heating loop leading to minimalist modern buildings. Subtle painted atmospheric rim light, isolated painted prop on pure transparent background (auto-cutout), strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, NO yellowed paper, NO rust, zero text, zero numbers, zero letters, ultra-sharp high resolution.
```

### 3.9 `public/v2/items/audit-stockage.webp` *(Acte III — Indice N9)*
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights and smooth cinematic top-left illumination. A sleek modern enterprise high-capacity data archive cartridge seen in 3/4 isometric view: precision matte anodized dark slate-grey aluminum rectangular module with crisp chamfered edges, brushed stainless steel locking latch and precision gold connector edge contacts on one end, recessed status light bar glowing luminous cyan along the spine, and minimalist subtle geometric grip grooves. Subtle painted atmospheric rim light, isolated painted prop on pure transparent background (auto-cutout), strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, NO brass, NO copper, NO rust, zero text, zero numbers, zero letters, ultra-sharp high resolution.
```

### 3.10 `public/v2/items/rapport-quartier-nord.webp` *(Acte III — Indice N9)*
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights and smooth cinematic top-left illumination. A sleek modern municipal urban-planning folder opened slightly in 3/4 isometric view: clean matte navy-slate cardboard cover holding crisp white analytical sheets displaying a minimalist city district map divided into clean zones, densely dotted with glowing turquoise sensor pins in central districts and noticeably sparse empty areas in the northern sector, accompanied by clean abstract comparison bar graphs. Subtle painted atmospheric rim light, isolated painted prop on pure transparent background (auto-cutout), strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, NO vintage leather, NO stains, zero text, zero numbers, zero letters, ultra-sharp high resolution.
```

### 3.11 `public/v2/items/avis-juridique.webp` *(Acte III — Indice N10)*
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights and smooth cinematic top-left illumination. A sleek modern municipal legal binder seen in 3/4 isometric view: matte charcoal-slate rigid technical folder with a crisp minimalist brushed stainless steel spine clip, a clean warm amber-gold index divider tab peeking out on the right side, and crisp white official charter pages slightly fanned showing clean minimalist green checkmarks and red cross-out compliance icons beside abstract grey lines. Subtle painted atmospheric rim light, isolated painted prop on pure transparent background (auto-cutout), strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, NO wax seal, NO medieval parchment, zero text, zero numbers, zero letters, ultra-sharp high resolution.
```

### 3.12 `public/v2/items/carnet-agro.webp` *(Acte IV — Indice N11)*
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights and smooth cinematic top-left illumination. An open modern hardcover agronomy field notebook seen in 3/4 isometric view: clean matte slate-teal technical fabric cover with a neat thin dark elastic bookmark ribbon (modern field-journal style). Crisp white lightly gridded engineering paper pages displaying clean scientific watercolor-and-pencil botanical cross-section diagrams of green crops, soil layers, plant roots absorbing turquoise water droplets, and clean visual graphs with arrows (purely visual diagrams, no readable words or letters). Subtle painted atmospheric rim light, isolated painted prop on pure transparent background (auto-cutout), strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO medieval leather, NO brass corner brackets, NO bronze, NO yellowed parchment, zero text, zero numbers, zero letters, ultra-sharp high resolution.
```

### 3.13 `public/v2/items/compteur-mw.webp` *(Acte IV — Indice N12)*
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights and smooth cinematic top-left illumination. A sleek modern handheld electrical power grid analyzer tablet seen in 3/4 isometric view: matte anodized slate-grey aluminum body with dark graphite chamfered protective corners and brushed stainless steel top power button. Flush dark anti-glare glass display showing crisp luminous cyan and emerald power consumption curves, stacked vertical battery/load bar graphs, and minimalist pulse waveform metrics. Subtle painted atmospheric rim light, isolated painted prop on pure transparent background (auto-cutout), strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, NO brass, NO copper, NO rust, zero text, zero numbers, zero letters, ultra-sharp high resolution.
```

### 3.14 `public/v2/items/guide-prompt-sobre.webp` *(Acte IV — Indice N13)*
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights and smooth cinematic top-left illumination. A sleek modern laminated eco-digital pocket reference card / trifold guide opened neatly in 3/4 isometric view: crisp matte white and pale slate-cyan technical card stock displaying a clean minimalist infographic flow — a turquoise chat-prompt bubble icon connected by neat arrows to four structured visual blocks with small emerald checkmarks and a crystal-clear water droplet symbol (purely visual icons, zero readable words). Subtle painted atmospheric rim light, isolated painted prop on pure transparent background (auto-cutout), strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, NO yellowed paper, zero text, zero numbers, zero letters, ultra-sharp high resolution.
```

### 3.15 `public/v2/items/sonde-scanner.webp` *(Outil global — Sonde)*
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights and smooth cinematic top-left illumination. A sleek modern handheld environmental optical-radar diagnostic scanner seen in 3/4 isometric view: compact matte anodized slate-grey aluminum body with crisp chamfered edges, brushed stainless steel precision hex fasteners, a matte dark-graphite ergonomic side handle, a front glass multi-element cyan-glowing optical sensor lens with a tiny amber indicator LED beside it, and a flush circular top glass screen glowing with a crisp turquoise concentric radar sweep. Subtle painted atmospheric rim light, isolated painted prop on pure transparent background (auto-cutout), strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, NO brass, NO copper, NO rust, NO scratches, zero text, zero numbers, zero letters, ultra-sharp high resolution.
```

---

## Lot 4 — Défi GPU / Bâtiments & Matériel (`public/v2/gpu-challenge/`, 6 assets · 1:1 · 3/4 isométrique · fond transparent)

### 4.1 `public/v2/gpu-challenge/bldg-lycee.webp`
```text
Cinematic animated feature film isometric diorama digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights and smooth cinematic top-left illumination. A contemporary French public high school campus seen in crisp 3/4 isometric diorama view on a neat clean grey pavement base: L-shaped modern concrete-and-slate building with large warm glowing evening classroom windows, glazed central stairwell, rooftop solar panels, neat exterior courtyard with a minimalist basketball court, young green trees, bicycle shelter, and warm modern streetlamps. Soft dusk cinematic lighting, isolated painted diorama on pure transparent background (auto-cutout), strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, NO readable signage or text on the building, zero text, zero numbers, ultra-sharp high resolution.
```

### 4.2 `public/v2/gpu-challenge/bldg-mairie.webp`
```text
Cinematic animated feature film isometric diorama digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights and smooth cinematic top-left illumination. A contemporary European municipal town hall seen in crisp 3/4 isometric diorama view on a neat paved civic plaza base: harmonious modern pale-stone and glass architectural facade with clean slate-grey steel roof overhangs, wide welcoming glass entrance illuminated warmly at dusk, neat green planter beds, slender civic trees, and subtle warm pathway lights. Soft dusk cinematic lighting, isolated painted diorama on pure transparent background (auto-cutout), strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, NO readable text or signage, zero text, zero numbers, ultra-sharp high resolution.
```

### 4.3 `public/v2/gpu-challenge/bldg-piscine.webp`
```text
Cinematic animated feature film isometric diorama digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights and smooth cinematic top-left illumination. A contemporary eco-designed municipal aquatic center seen in crisp 3/4 isometric diorama view on a clean landscaped base: sleek curved laminated light-wood and dark-slate steel glass pavilion roof revealing a luminous glowing turquoise indoor swimming pool visible through expansive floor-to-ceiling windows, rooftop solar thermal panels, and neat green landscaping outside. Soft twilight cinematic lighting with glowing turquoise pool reflections, isolated painted diorama on pure transparent background (auto-cutout), strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, NO readable text, zero text, zero numbers, ultra-sharp high resolution.
```

### 4.4 `public/v2/gpu-challenge/hw-cpu-municipal.webp`
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights and smooth cinematic top-left illumination. A compact energy-efficient modern municipal mini-PC / edge CPU workstation seen in 3/4 isometric view: sleek minimalist anodized pale-silver and matte slate-grey aluminum cube chassis with clean machined side ventilation slots, brushed stainless front panel with a single crisp glowing emerald power LED and subtle clean ports. Subtle painted atmospheric rim light, isolated painted prop on pure transparent background (auto-cutout), strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, NO brass, NO copper, NO rust, zero text, zero numbers, ultra-sharp high resolution.
```

### 4.5 `public/v2/gpu-challenge/hw-gpu-miniserver.webp`
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights and smooth cinematic top-left illumination. A sleek modern compact local GPU mini-server unit seen in 3/4 isometric view: matte anodized dark slate-grey aluminum rack-tower chassis with clean chamfered edges, perforated brushed stainless steel cooling mesh front grille revealing dual subtle turquoise-cyan cooling fan rings inside, neat rack handles, and minimalist cyan status LEDs. Subtle painted atmospheric rim light, isolated painted prop on pure transparent background (auto-cutout), strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, NO brass, NO rust, zero text, zero numbers, ultra-sharp high resolution.
```

### 4.6 `public/v2/gpu-challenge/hw-llm-cloud.webp`
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights and smooth cinematic top-left illumination. A conceptual contemporary cloud AI hyperscale cluster icon seen in 3/4 isometric view: three tall sleek dark matte slate-grey datacenter server racks with glowing cyan and warm orange compute indicator strips connected upward by clean luminous turquoise data streams into a stylized translucent sculpted glass-and-mist cloud hovering cleanly above them. Subtle painted atmospheric rim light, isolated painted icon on pure transparent background (auto-cutout), strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, NO brass, NO rust, zero text, zero numbers, ultra-sharp high resolution.
```

---

## Lot 5 — Glossaire Illustré (`public/v2/glossary/`, 25 assets · 1:1 · 3/4 isométrique · fond transparent)

### 5.1 `public/v2/glossary/algorithme.webp`
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights and smooth cinematic top-left illumination. A 3/4 isometric technical icon representing an Algorithm: clean floating frosted-glass geometric flowchart blocks (diamond decision node, rounded step tiles) mounted over a sleek matte slate-grey anodized aluminum logic plate, connected by crisp glowing turquoise-cyan directional light pathways showing a clear step-by-step sequence. Subtle painted atmospheric rim light, isolated painted icon on pure transparent background (auto-cutout), strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, NO brass, zero text, zero numbers, zero letters, ultra-sharp high resolution.
```

### 5.2 `public/v2/glossary/biais.webp`
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights and smooth cinematic top-left illumination. A 3/4 isometric conceptual technical icon representing Data Bias: a sleek modern minimalist balance scale crafted from matte anodized slate-grey aluminum and brushed stainless steel, visibly tilted heavily to one side — the heavy low pan holds many glowing turquoise translucent data cubes while the raised opposite pan holds only two small dimmed cubes. Subtle painted atmospheric rim light, isolated painted icon on pure transparent background (auto-cutout), strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, NO brass, NO antique gold, zero text, zero numbers, ultra-sharp high resolution.
```

### 5.3 `public/v2/glossary/chaleur-fatale.webp`
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights and smooth cinematic top-left illumination. A 3/4 isometric technical icon representing Waste Heat Recovery: a sleek matte slate-grey server rack emitting rising warm glowing orange-amber thermal waves captured cleanly by a modern brushed stainless steel and functional copper-coil heat exchanger hood that channels warm turquoise-amber pipes cleanly toward a tiny modern eco-house silhouette. Subtle painted atmospheric rim light, isolated painted icon on pure transparent background (auto-cutout), strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO rust, NO steampunk, zero text, zero numbers, ultra-sharp high resolution.
```

### 5.4 `public/v2/glossary/cloud.webp`
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights and smooth cinematic top-left illumination. A 3/4 isometric technical icon representing the Cloud: a sleek translucent luminous turquoise-tinted glass cloud resting lightly atop a real physical mini-cluster of matte anodized slate-grey servers with crisp brushed steel bezels and subtle cyan fiber-optic lines linking them (showing the cloud is made of real physical servers). Subtle painted atmospheric rim light, isolated painted icon on pure transparent background (auto-cutout), strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, NO brass, zero text, zero numbers, ultra-sharp high resolution.
```

### 5.5 `public/v2/glossary/cpu.webp`
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights and smooth cinematic top-left illumination. A 3/4 isometric technical icon of a modern computer processor (CPU): square deep-emerald fiberglass PCB substrate with fine micro-circuit traces, crisp metallic gold underside contact pads visible around the edge, and a sleek precision brushed nickel-silver integrated heat spreader cap centered on top with subtle turquoise energy reflection. Subtle painted atmospheric rim light, isolated painted prop on pure transparent background (auto-cutout), strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, NO brass, zero text, zero numbers, zero letters, ultra-sharp high resolution.
```

### 5.6 `public/v2/glossary/datacenter.webp`
```text
Cinematic animated feature film isometric diorama digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights and smooth cinematic top-left illumination. A 3/4 isometric icon of a contemporary industrial datacenter facility: sleek modular dark matte slate-grey architectural building with clean vertical ventilation louvers, a partially glass-fronted wall revealing neat glowing cyan server racks inside, rooftop white-and-steel cooling units, and clean surrounding pavement. Subtle painted atmospheric rim light, isolated painted prop on pure transparent background (auto-cutout), strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, NO rust, zero text, zero numbers, ultra-sharp high resolution.
```

### 5.7 `public/v2/glossary/deee.webp`
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights and smooth cinematic top-left illumination. A 3/4 isometric icon representing Electronic Waste Recycling (WEEE / DEEE): a clean modern matte slate-grey recycling bin with a crisp luminous emerald circular recycling emblem on its front panel, neatly containing clean discarded electronics (a dark green circuit board, a cracked tablet corner, coiled grey cables) with subtle shimmering recovered metallic particles rising cleanly. Subtle painted atmospheric rim light, isolated painted prop on pure transparent background (auto-cutout), strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO dirty trash grime, NO bronze, zero text, zero numbers, ultra-sharp high resolution.
```

### 5.8 `public/v2/glossary/eau-indirecte.webp`
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights and smooth cinematic top-left illumination. A 3/4 isometric conceptual icon representing Indirect Water (electricity generation): a sleek minimalist modern steel power pylon and clean white wind-and-cooling-tower silhouette standing on a neat dark slate hexagonal base, connected by glowing cyan electric arcs above and a crystal-clear translucent turquoise water stream flowing beneath the base. Subtle painted atmospheric rim light, isolated painted icon on pure transparent background (auto-cutout), strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, NO rust, zero text, zero numbers, ultra-sharp high resolution.
```

### 5.9 `public/v2/glossary/eau-ultra-pure.webp`
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights and smooth cinematic top-left illumination. A 3/4 isometric technical icon representing Ultra-Pure Water (UPW): a pristine crystal-clear glowing turquoise water droplet suspended cleanly above a polished rainbow-iridescent circular silicon semiconductor wafer resting on a sleek matte slate-grey laboratory plinth, surrounded by ultra-clean sterile light reflections. Subtle painted atmospheric rim light, isolated painted icon on pure transparent background (auto-cutout), strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, NO brass, zero text, zero numbers, ultra-sharp high resolution.
```

### 5.10 `public/v2/glossary/eau-virtuelle.webp`
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights and smooth cinematic top-left illumination. A 3/4 isometric conceptual icon representing Virtual Water Footprint: a sleek modern dark-slate smartphone resting cleanly on top of a crystal-clear translucent turquoise water cube/tank pedestal showing subtle shimmering water ripples and soft caustic light inside (visualizing the hidden water inside manufacturing a device). Subtle painted atmospheric rim light, isolated painted icon on pure transparent background (auto-cutout), strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, NO brass, zero text, zero numbers, ultra-sharp high resolution.
```

### 5.11 `public/v2/glossary/gpu.webp`
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights and smooth cinematic top-left illumination. A 3/4 isometric technical icon of a modern high-performance AI graphics card (GPU): sleek matte anodized dark slate-grey aluminum shroud with crisp chamfered geometry, triple precision axial cooling fans with subtle brushed stainless hubs, visible dense aluminum heatsink fins and functional thin copper heatpipes along the side edge, PCIe gold connector pins along the bottom, and a crisp glowing cyan accent light strip. Subtle painted atmospheric rim light, isolated painted prop on pure transparent background (auto-cutout), strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO decorative bronze, NO rust, zero text, zero numbers, zero letters, ultra-sharp high resolution.
```

### 5.12 `public/v2/glossary/hydrologie.webp`
```text
Cinematic animated feature film isometric diorama digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights and smooth cinematic top-left illumination. A 3/4 isometric geological cross-section cutaway block representing Hydrology: lush green hillside and sunlit mountain stream flowing into a crystal-clear turquoise river on the surface, with clean layered earth strata below revealing a glowing translucent blue underground groundwater aquifer table and subtle light blue water-cycle circulation arrows. Subtle painted atmospheric rim light, isolated painted cutaway diorama on pure transparent background (auto-cutout), strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, zero text, zero numbers, ultra-sharp high resolution.
```

### 5.13 `public/v2/glossary/ia.webp`
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights and smooth cinematic top-left illumination. A 3/4 isometric technical icon representing Artificial Intelligence: a sleek dark matte slate-grey anodized silicon microchip base supporting a refined translucent geometric crystal neural network sphere glowing softly with interconnected turquoise-cyan and emerald synaptic nodes. Subtle painted atmospheric rim light, isolated painted icon on pure transparent background (auto-cutout), strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, NO brass, zero text, zero numbers, ultra-sharp high resolution.
```

### 5.14 `public/v2/glossary/ia-generative.webp`
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights and smooth cinematic top-left illumination. A 3/4 isometric technical icon representing Generative AI: a sleek matte slate-grey anodized digital core prism emitting soft radiant turquoise and warm emerald light rays that materialize three crisp floating frosted-glass creative tiles above it (a minimalist mountain picture icon, a musical waveform icon, and clean abstract document lines). Subtle painted atmospheric rim light, isolated painted icon on pure transparent background (auto-cutout), strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, NO magic wand fantasy, zero text, zero numbers, ultra-sharp high resolution.
```

### 5.15 `public/v2/glossary/latence.webp`
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights and smooth cinematic top-left illumination. A 3/4 isometric technical icon representing Network Latency: two sleek minimalist dark-slate server nodes positioned diagonally apart on a thin frosted-glass disc, linked by a fast glowing turquoise fiber-optic light pulse racing smoothly along an arched optical cable beside a sleek minimalist glass-and-slate stopwatch dial (no numbers, only crisp tick marks). Subtle painted atmospheric rim light, isolated painted icon on pure transparent background (auto-cutout), strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, NO brass, zero text, zero numbers, ultra-sharp high resolution.
```

### 5.16 `public/v2/glossary/llm.webp`
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights and smooth cinematic top-left illumination. A 3/4 isometric technical icon representing a Large Language Model (LLM): sleek multi-layered stacked dark slate-grey neural compute blades linked by fine luminous turquoise light threads, projecting a crisp glowing frosted-glass conversational speech bubble filled with clean minimalist abstract luminous token blocks above. Subtle painted atmospheric rim light, isolated painted icon on pure transparent background (auto-cutout), strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, NO brass, zero text, zero numbers, zero letters, ultra-sharp high resolution.
```

### 5.17 `public/v2/glossary/machine-learning.webp`
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights and smooth cinematic top-left illumination. A 3/4 isometric technical icon representing Machine Learning: a sleek matte slate-grey analytical data pad showing a clean glowing 3D scatter-plot of turquoise and emerald luminous data points being separated by a crisp radiant translucent classification plane, with stacked mini data discs feeding into it from the left. Subtle painted atmospheric rim light, isolated painted icon on pure transparent background (auto-cutout), strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, NO brass, zero text, zero numbers, ultra-sharp high resolution.
```

### 5.18 `public/v2/glossary/prompt.webp`
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights and smooth cinematic top-left illumination. A sleek modern compact mechanical keyboard seen in 3/4 isometric view, crafted from matte anodized dark slate-grey aluminum with crisp dark-graphite sculpted keycaps and thin brushed stainless steel side accents, connected via a short braided slate-and-turquoise cable to a floating slim dark frosted-glass input search bar with a glowing emerald send-arrow key emitting a clean luminous translucent turquoise speech bubble. Subtle painted atmospheric rim light, isolated painted prop on pure transparent background (auto-cutout), strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, NO brass, NO copper, zero text, zero numbers, zero letters, ultra-sharp high resolution.
```

### 5.19 `public/v2/glossary/pue.webp`
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights and smooth cinematic top-left illumination. A 3/4 isometric technical icon representing Power Usage Effectiveness (PUE): a sleek modern dark-slate dual-gauge efficiency meter housing with brushed stainless steel bezel, showing a clean unnumbered semicircular emerald-to-amber efficiency dial next to a minimalist translucent bar split cleanly into a large turquoise compute-energy block and a small pale-cyan cooling-overhead cap. Subtle painted atmospheric rim light, isolated painted icon on pure transparent background (auto-cutout), strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, NO brass, zero text, zero numbers, ultra-sharp high resolution.
```

### 5.20 `public/v2/glossary/ram.webp`
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights and smooth cinematic top-left illumination. A sleek modern high-speed server memory module (RAM stick) seen in 3/4 isometric view: dark forest-green fiberglass PCB with finely painted micro-circuit traces, SMD capacitors, and crisp metallic gold edge connector pins along the bottom, eight neat matte black rectangular memory chips aligned symmetrically, topped with a sleek chamfered matte anodized slate-grey aluminum and brushed stainless steel heat-spreader fin bar. Subtle painted atmospheric rim light, isolated painted prop on pure transparent background (auto-cutout), strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, NO brass, NO rust, zero text, zero numbers, zero letters, ultra-sharp high resolution.
```

### 5.21 `public/v2/glossary/refroidissement.webp`
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights and smooth cinematic top-left illumination. A 3/4 isometric technical icon representing Datacenter Cooling: a sleek matte slate-grey aluminum radiator heatsink block with dense brushed stainless steel cooling fins, a clean circular precision fan with soft swirling translucent cyan-white cool airflow ribbons passing through, and two sleek clear glass liquid cooling tubes filled with luminous turquoise coolant. Subtle painted atmospheric rim light, isolated painted icon on pure transparent background (auto-cutout), strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, NO rust, zero text, zero numbers, ultra-sharp high resolution.
```

### 5.22 `public/v2/glossary/requete.webp`
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights and smooth cinematic top-left illumination. A 3/4 isometric technical icon representing a Digital Request: a sleek minimalist dark-slate laptop on the lower-left and a compact dark-slate server tower on the upper-right, linked by two crisp arching glowing turquoise and emerald bidirectional light-packet arrows traveling cleanly between them. Subtle painted atmospheric rim light, isolated painted icon on pure transparent background (auto-cutout), strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, NO brass, zero text, zero numbers, ultra-sharp high resolution.
```

### 5.23 `public/v2/glossary/serveur.webp`
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights and smooth cinematic top-left illumination. A sleek modern vertical enterprise server rack unit seen in 3/4 isometric view: precision matte anodized dark slate-grey steel cabinet with clean perforated brushed stainless front drive bays, slim horizontal blade slots, subtle glowing turquoise and emerald activity indicator lights, and neat top cable conduits. Subtle painted atmospheric rim light, isolated painted prop on pure transparent background (auto-cutout), strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, NO brass, NO rust, zero text, zero numbers, ultra-sharp high resolution.
```

### 5.24 `public/v2/glossary/telemetrie.webp`
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights and smooth cinematic top-left illumination. A 3/4 isometric technical icon representing Telemetry: a sleek compact matte slate-grey industrial sensor hub with a small stainless steel antenna emitting clean subtle concentric turquoise wireless signal arcs toward a tilted slim frosted-glass floating dashboard showing crisp luminous cyan live line graphs and minimalist bar gauges. Subtle painted atmospheric rim light, isolated painted icon on pure transparent background (auto-cutout), strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, NO brass, NO rust, zero text, zero numbers, ultra-sharp high resolution.
```

### 5.25 `public/v2/glossary/topographie.webp`
```text
Cinematic animated feature film isometric diorama digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights and smooth cinematic top-left illumination. A 3/4 isometric terrain cutaway model representing Topography: a clean square architectural relief block showing terraced emerald-green hills, a valley basin, and a clear turquoise stream flowing smoothly down to the lowest elevation, overlaid with delicate glowing cyan contour elevation lines following the natural relief. Subtle painted atmospheric rim light, isolated painted diorama on pure transparent background (auto-cutout), strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, zero text, zero numbers, ultra-sharp high resolution.
```


---

## Lot 6 — Cinématiques (`public/v2/cinematics/`, 10 assets à refaire · 16:9 · opaque)

> *Rappel : `prologue-1.webp`, `prologue-2.webp` et `prologue-3.webp` sont déjà en DA 2 (Lot 0). Seuls les 10 plans ci-dessous sont à régénérer.*

### 6.1 `public/v2/cinematics/prologue-4.webp` *(Descente vers la Station de Pompage)*
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights, atmospheric depth and smooth cinematic illumination. Wide 16:9 cinematic shot looking through an opened heavy modern sliding brushed-steel and dark-slate security bulkhead door leading down modern steel grated stairs into a vast subterranean municipal hydrological pumping station: clean architectural concrete walls, contemporary overhead cool-cyan skylight shafts cutting through light mist, large industrial pipes below and glowing turquoise water basins in the lower gallery. Clean modern municipal infrastructure, atmospheric cinematic depth, strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO heavy rust, NO Victorian rivets, NO bronze, NO BioShock, zero text, zero numbers, ultra-sharp 16:9 high resolution.
```

### 6.2 `public/v2/cinematics/act1-to-2-1.webp` *(Sas déverrouillé vers le tunnel HYDRA)*
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights, atmospheric depth and smooth cinematic illumination. Wide 16:9 cinematic view inside the newly stabilized subterranean pumping station: clean concrete and dark-slate steel room with functional copper hydraulic pipes regulated cleanly on the left, a sleek glowing turquoise holographic pipe-network projection rising from the central tactical holotable, and on the right a wide modern reinforced slate-steel bulkhead door now open with green status light, revealing a long clean illuminated subterranean transit tunnel stretching deep into the HYDRA datacenter. Atmospheric cinematic lighting, strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO rust, NO BioShock, zero text, zero numbers, ultra-sharp 16:9 high resolution.
```

### 6.3 `public/v2/cinematics/act1-to-2-2.webp` *(Monolithe HYDRA en surcharge)*
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights, atmospheric depth and smooth cinematic illumination. Wide 16:9 dramatic low-angle view inside a monumental subterranean datacenter transit gallery looking up at a massive dark matte slate-grey architectural server monolith towering above: rows of dark anodized steel compute racks pulsing with intense crimson-orange overload status strips, rising warm thermal haze, clean glass security walkways and cool blue concrete floor reflections. High-tech contemporary industrial scale, strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, NO rust, NO BioShock, zero text, zero numbers, ultra-sharp 16:9 high resolution.
```

### 6.4 `public/v2/cinematics/act1-to-2-3.webp` *(Entrée monumentale du Cœur Serveur)*
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights, atmospheric depth and smooth cinematic illumination. Wide 16:9 view entering the vast central server core of the HYDRA datacenter through tall glass-and-slate double doors: symmetrical rows of high-tech dark anodized slate server cabinets, overhead brushed steel cable trays, a towering central glass-enclosed neural compute core glowing warm orange-crimson under strain, and cool cyan diagnostic lighting reflecting on the polished concrete floor. strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, NO rust, NO BioShock, zero text, zero numbers, ultra-sharp 16:9 high resolution.
```

### 6.5 `public/v2/cinematics/act2a-to-2b-1.webp` *(Ascenseur panoramique vers la Gouvernance)*
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights, atmospheric depth and smooth cinematic illumination. Wide 16:9 POV shot from inside a sleek contemporary brushed-steel and glass panoramic elevator ascending above the now-stabilized cool cyan server hall visible beneath glass atrium floors on the right, while wide floor-to-ceiling windows on the left overlook the European city skyline and winding river at calm blue-hour twilight, rising toward upper sunlit modern office galleries with indoor greenery. strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, NO Art Deco, zero text, zero numbers, ultra-sharp 16:9 high resolution.
```

### 6.6 `public/v2/cinematics/act2a-to-2b-2.webp` *(Mur d'archives numériques saturé)*
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights, atmospheric depth and smooth cinematic illumination. Wide 16:9 dramatic shot inside a sleek contemporary glass-and-walnut civic governance hall facing a towering curved panoramic dark-glass data archive wall overloaded with dense glowing amber-and-crimson abstract data blocks, dense network graphs, and overlapping storage waveforms reflecting across the polished stone floor, with dark evening city lights visible through tall side windows. strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, NO Art Deco, zero text, zero numbers, ultra-sharp 16:9 high resolution.
```

### 6.7 `public/v2/cinematics/act2a-to-2b-3.webp` *(Pupitre minéral et sphère territoriale)*
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights, atmospheric depth and smooth cinematic illumination. Wide 16:9 balanced shot inside a contemporary glass-and-walnut municipal council chamber at dusk: a clean minimalist pale-stone and dark-slate civic lectern stands in the foreground facing tall glass windows overlooking the twilight river city, with a subtle translucent turquoise holographic sphere of the river basin hovering calmly above a sleek dark console beside it. strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, NO brass, NO Art Deco, zero text, zero numbers, ultra-sharp 16:9 high resolution.
```

### 6.8 `public/v2/cinematics/act2-to-3-1.webp` *(Impulsion Symbiose dans la verrière)*
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights, atmospheric depth and smooth cinematic illumination. Wide 16:9 uplifting cinematic shot inside a soaring curved laminated light-oak and dark-slate steel glass atrium at golden dawn: a clean minimalist pale-stone civic lectern at the center emits a luminous emerald-turquoise symbiosis light pulse rippling smoothly along inlaid floor conduits toward the huge arched window overlooking the awakening river and bright modernized HYDRA eco-campus outside, framed by lush green balcony planters. strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, NO brass, NO steampunk, zero text, zero numbers, ultra-sharp 16:9 high resolution.
```

### 6.9 `public/v2/cinematics/act2-to-3-2.webp` *(Panorama HYDRA végétalisée à l'aube dorée)*
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights, atmospheric depth and smooth cinematic illumination. Wide 16:9 aerial panoramic view of the formerly polluting HYDRA datacenter transformed into a harmonious contemporary eco-industrial landmark at sunrise: clean white-and-slate architectural facades draped in lush terraced green roofs and rooftop solar arrays, evaporative steam towers shut down cleanly, crystal-clear turquoise water flowing abundantly along the restored river flanked by sunlit green parks, bridges, and modern European city buildings. strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, NO smoke pollution, zero text, zero numbers, ultra-sharp 16:9 high resolution.
```

### 6.10 `public/v2/cinematics/act2-to-3-3.webp` *(Passerelle botanique vitrée vers l'Observatoire)*
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights, atmospheric depth and smooth cinematic illumination. Wide 16:9 inviting POV shot walking along an airy contemporary glass-and-light-oak botanical skybridge framed in sleek dark-slate steel: lush modern hydroponic planters and sunlit green ferns line the edges, golden morning sunlight streams across the pale limestone walkway, leading straight toward the bright circular glass dome of the Symbiose Observatory overlooking the green river valley. strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, NO brass, NO steampunk, zero text, zero numbers, ultra-sharp 16:9 high resolution.
```

---

## Lot 7 — Fonds de Chapitres (`public/chapters/`, 7 assets · 16:9 · opaque)

### 7.1 `public/chapters/intro.webp`
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights, atmospheric depth and smooth cinematic illumination. Wide 16:9 view looking out through a sleek contemporary dark-slate glass observation window over a European city and dangerously low dried riverbanks at dusk, facing the imposing dark modern HYDRA datacenter complex glowing with crimson alert strips and billowing cooling steam plumes in the distance. strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, zero text, zero numbers, ultra-sharp 16:9 high resolution.
```

### 7.2 `public/chapters/acte-1.webp`
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights, atmospheric depth and smooth cinematic illumination. Wide 16:9 view inside a sleek modern dark-slate municipal supervision room with tall panoramic glass windows overlooking the twilight city, depleted river, and distant crimson-lit HYDRA datacenter; in the center stands a clean minimalist dark-slate tactical holotable projecting a translucent turquoise 3D topographic model of the city and river with a crimson alert column at the pumping hub. strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, zero text, zero numbers, ultra-sharp 16:9 high resolution.
```

### 7.3 `public/chapters/acte-2.webp`
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights, atmospheric depth and smooth cinematic illumination. Wide 16:9 interior of a sleek contemporary Nordic free-cooling datacenter hall: clean matte dark-slate server racks aligned neatly on the right with subtle emerald-cyan activity lights, brushed steel overhead air-intake ducts, and expansive floor-to-ceiling windows on the left overlooking a tranquil snow-covered Nordic pine forest, calm frozen river, snow-capped mountains, and soft emerald aurora borealis glowing across the twilight sky. strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, zero text, zero numbers, ultra-sharp 16:9 high resolution.
```

### 7.4 `public/chapters/acte-3.webp`
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights, atmospheric depth and smooth cinematic illumination. Wide 16:9 view inside a refined contemporary municipal governance chamber with soaring glass curtain walls overlooking the city river at blue hour, smooth warm walnut wood paneling, clean matte dark-slate architectural steel beams, polished grey stone floor, and a sleek illuminated civic audit console glowing calmly in turquoise-blue. strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, NO brass, NO Art Deco, zero text, zero numbers, ultra-sharp 16:9 high resolution.
```

### 7.5 `public/chapters/acte-4.webp`
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights, atmospheric depth and smooth cinematic illumination. Wide 16:9 view inside a sunlit contemporary bioclimatic greenhouse observatory built from curved laminated light-oak arches, sleek dark-slate steel framing, and clear glass, overflowing with lush healthy green agricultural test beds, crystal-clear turquoise water channels, and a bright panoramic view of a sustainable green river valley in morning sun. strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, NO brass, NO steampunk, zero text, zero numbers, ultra-sharp 16:9 high resolution.
```

### 7.6 `public/chapters/outro.webp`
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights, atmospheric depth and smooth cinematic illumination. Wide 16:9 panoramic view from a clean contemporary pale-stone observation terrace overlooking a thriving European eco-city in full symbiosis at sunrise: a lush winding crystal-clear turquoise river crossed by sleek modern pedestrian bridges, sunlit terraced eco-buildings topped with rooftop solar panels and hanging gardens, modern glass agricultural greenhouses, and the transformed vegetated HYDRA facility glowing softly in cyan-emerald on the right hillside. strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, zero text, zero numbers, ultra-sharp 16:9 high resolution.
```

### 7.7 `public/chapters/gameover.webp`
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights, atmospheric depth and smooth cinematic illumination. Wide 16:9 poignant view of a quiet European riverside city at grey twilight where the wide riverbed has run severely dry into cracked silt beneath modern bridges, while in the background the towering dark slate HYDRA datacenter continues venting heavy cooling steam plumes under muted crimson warning beacons. strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, NO gore or horror, zero text, zero numbers, ultra-sharp 16:9 high resolution.
```

---

## Lot 8 — Les 4 Salles 2.5D (`public/v2/rooms/salle1..4/`, 56 fichiers hors VFX)

### ⚠️ Méthode fortement recommandée : **Image-to-Image (Repaint DA 2)** sur les calques existants

Les 4 salles disposent déjà de **dizaines de hotspots, tiroirs, écrans de tablettes et masques de révélation calibrés au pixel près** dans `src/v2/data/act1Data.ts` à `act3SymbioseData.ts`.
Si tu génères une salle complètement de zéro, chaque porte, bureau, tiroir et objet change de place et impose de recalibrer manuellement toutes les coordonnées CSS/JS.

**La méthode la plus rapide et 100 % sûre** consiste à passer les fichiers existants en **édition / image-to-image (faible/moyenne dérive de structure)** avec le prompt universel de conversion DA 2 ci-dessous :

#### A. Prompt universel *Image-to-Image* pour convertir n'importe quel calque/prop de salle existant en DA 2 (alignement pixel conservé à 100 %)
> À appliquer sur `far-alert`, `far-stabilized`, `mid-alert`, `mid-stabilized`, `near-alert`, `near-stabilized`, `drawer-desk-*`, `tablet-*`, `prop-*` de `salle1`, `salle2`, `salle3`, `salle4`.

```text
Restyle this exact image into a cinematic animated feature film digital painting (Makoto Shinkai feature film art quality) while keeping 100% of the exact layout, perspective, camera angle, object positions, proportions, transparency mask and silhouette pixel-for-pixel identical. Completely remove all black comic/cartoon ink outlines and flat cel-shading, and redraw every surface with rich painted volume, refined subtle painterly brushwork, luminous soft painted highlights, subtle atmospheric depth and smooth cinematic illumination. Clean up any rust, grime, scratches or decorative brass/bronze trims into sleek clean contemporary matte slate-grey painted steel, brushed silver stainless steel, clean concrete, glass and smooth contemporary wood (keep copper only on functional industrial water/thermal pipes). Preserve exact alert/stabilized lighting mood and exact transparent alpha background if present. Strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO text, NO numbers, ultra-sharp high resolution.
```

---

#### B. Prompts complets *from scratch* (si tu préfères repartir de zéro sur une salle complète + ses coffres)

> *Note : si tu génères une salle de zéro, génère d'abord la scène **Alert** en 16:9, puis utilise le prompt **Edit Stabilized** en image-to-image depuis l'image Alert pour garder un alignement parfait avant découpe `far` / `mid` / `near`.*

##### 8.1 Salle 1 — Station de Pompage & Contrôle (`salle1`, 16:9)
- **Scène Alert (`far-alert` base)** :
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights, atmospheric depth and smooth cinematic illumination. Wide 16:9 interior of a contemporary subterranean municipal hydrological pumping station in alert state: clean architectural grey concrete walls and upper steel catwalk under angled rain-streaked skylights showing a twilight city silhouette; on the left, a sleek five-pipe industrial manifold in clean functional copper with five modern red hydraulic valve handwheels, glass pressure gauges (no numbers) and light wisps of leaking steam; a red-lit service corridor at center-back; a sleek modern octagonal dark-slate tactical holotable glowing cyan in center-right foreground; and a heavy modern brushed-steel reinforced security door locked with a crimson warning beacon on the far right. Wet subtle reflections on clean concrete floor grates, strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO rust, NO heavy grime, NO BioShock, zero text, zero numbers, ultra-sharp 16:9 high resolution.
```
- **Édition Stabilized (img2img depuis Alert)** :
```text
Edit this exact pumping station scene keeping 100% of architecture, camera and object positions pixel-identical: switch to stabilized calm state — dissipate all steam wisps, turn all crimson warning beacons and corridor red lights into serene emerald-turquoise lights, clear the skylight rain to bright clear twilight blue sky, make the central holotable glow bright steady turquoise, and open the right reinforced steel door slightly showing a clean cyan-lit corridor beyond. Maintain identical cinematic animated feature film digital painting style (Makoto Shinkai feature film art quality) with NO black ink outlines, NO flat cel-shading and NO raw photography.
```

##### 8.2 Salle 2 — Cœur du Datacenter HYDRA (`salle2`, 16:9)
- **Scène Alert (`far-alert` base)** :
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights, atmospheric depth and smooth cinematic illumination. Wide 16:9 interior of a monumental contemporary AI datacenter core in thermal overload: sleek matte dark blue-slate steel architecture with upper mezzanine walkways and glass skylight; in the exact center stands a towering cylindrical glass-and-slate neural reactor core pulsing with intense glowing crimson-orange energy; on the left, an angled contemporary geospatial console and curved multi-screen telemetry wall glowing with abstract orange-red waveforms and world map (zero text); rows of dark server racks along the back; on the right, a functional copper-and-glass heat exchanger piping loop venting light steam beside modern glass double elevator doors locked with a red bar. strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO rust, NO decorative bronze, NO BioShock, zero text, zero numbers, ultra-sharp 16:9 high resolution.
```
- **Édition Stabilized (img2img depuis Alert)** :
```text
Edit this exact datacenter core scene keeping 100% of architecture, camera and object positions pixel-identical: switch to stabilized free-cooling state — change the central glass core glow from crimson-orange to calm luminous cyan-turquoise, switch all left console screens and maps to calm cyan and emerald, dissipate all steam around the right heat exchanger, and change the right glass elevator door lock bar from red to glowing emerald-green with the doors unlocked. Maintain identical cinematic animated feature film digital painting style (Makoto Shinkai feature film art quality) with NO black ink outlines, NO flat cel-shading and NO raw photography.
```

##### 8.3 Salle 3 — Salle de Gouvernance & Audit (`salle3`, 16:9)
- **Scène Alert (`far-alert` base)** :
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights, atmospheric depth and smooth cinematic illumination. Wide 16:9 interior of a sleek contemporary municipal governance and audit chamber overlooking a twilight European city and winding river through tall floor-to-ceiling dark-slate steel glass curtain walls: exposed contemporary steel roof trusses and skylight, smooth warm vertical walnut wood wall paneling, polished grey architectural stone floor. On the lower left stands a minimalist glass-and-walnut bench; center-left features a curved dark matte slate supervision audit console glowing softly in cyan; right-of-center stands a clean minimalist pale grey stone civic lectern; on the far right, tall glass double doors leading to a planted terrace are sealed with glowing horizontal amber-red lock bars and warm warning wall sconces above. strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, NO brass, NO Art Deco, NO BioShock, zero text, zero numbers, ultra-sharp 16:9 high resolution.
```
- **Édition Stabilized (img2img depuis Alert)** :
```text
Edit this exact governance chamber scene keeping 100% of architecture, camera and object positions pixel-identical: switch to stabilized ratified state — brighten the twilight sky outside slightly toward calm clear dusk, turn the overhead warning sconces from amber-red to warm neutral architectural white, switch the console accents to bright emerald-turquoise, remove the red lock bars on the right glass terrace doors and slide them open toward the lush greenery beyond. Maintain identical cinematic animated feature film digital painting style (Makoto Shinkai feature film art quality) with NO black ink outlines, NO flat cel-shading and NO raw photography.
```

##### 8.4 Salle 4 — Observatoire Symbiose & Innovation Lab (`salle4`, 16:9)
- **Scène Alert / Aube fraîche (`far-alert` base)** :
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights, atmospheric depth and smooth cinematic illumination. Wide 16:9 interior of a contemporary bioclimatic observatory overlooking a green European city, winding river, and glass greenhouses at cool pale-blue early dawn: tall curved laminated light-oak and matte dark-slate steel glass curtain walls, clean pale limestone tiled floor. In the center stands a sleek circular architectural slate-and-oak hydrological demonstration basin filled with calm pale-blue water awaiting calibration; on the right stands a clean minimalist light-oak and anodized slate Innovation Lab desk with a dimmed turquoise holographic wireframe above it, next to closed tall glass terrace doors with subtle amber standby indicators. strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, NO brass, NO Victorian steampunk, zero text, zero numbers, ultra-sharp 16:9 high resolution.
```
- **Édition Stabilized / Symbiose dorée (img2img depuis Alert)** :
```text
Edit this exact observatory scene keeping 100% of architecture, camera and object positions pixel-identical: switch to full golden sunrise symbiosis — flood the entire conservatory and outside green river city with warm radiant golden morning sunlight, make the central circular basin glow brightly with luminous crystal-clear turquoise water, brighten the desk hologram to radiant emerald-cyan, and swing the tall right glass terrace door wide open onto the sunlit balcony with emerald-green status glow. Maintain identical cinematic animated feature film digital painting style (Makoto Shinkai feature film art quality) with NO black ink outlines, NO flat cel-shading and NO raw photography.
```

##### 8.5 Les 3 coffres / baies secrètes (1:1 · détourés · optionnels si refonte complète)
- **`salle1/prop-caisse-gpu-closed.webp` & `open.webp`** :
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights and smooth cinematic top-left illumination. A modern ruggedized matte dark-slate aluminum server hardware delivery case seen in 3/4 view with brushed stainless steel latches and a small recessed keypad glowing subtle amber (for open variant: lid raised cleanly revealing neatly cushioned sleek GPU server modules in dark protective foam with a subtle cyan LED). isolated painted prop on pure transparent background (auto-cutout), strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, NO rust, zero text, ultra-sharp high resolution.
```
- **`salle2/prop-baie-mutualisation-closed.webp` & `open.webp`** :
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights and smooth cinematic top-left illumination. A sleek modern auxiliary dark anodized blue-slate server cabinet module seen in 3/4 front view with smoked glass door and small keypad lock (for open variant: smoked glass door swung open revealing clean glowing turquoise-cyan shared municipal compute blades neatly racked inside). isolated painted prop on pure transparent background (auto-cutout), strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, NO rust, zero text, ultra-sharp high resolution.
```
- **`salle3/prop-coffre-audit-closed.webp` & `open.webp`** :
```text
Cinematic animated feature film digital painting (Makoto Shinkai feature film art quality), NO black ink outlines, rich painted volume with refined subtle painterly brushwork, luminous soft painted highlights and smooth cinematic top-left illumination. A sleek contemporary matte dark-slate steel and smooth walnut wood civic archive security cabinet drawer unit seen in 3/4 view with a discreet illuminated cyan biometric lock strip (for open variant: drawer pulled open revealing neatly organized clean archival folders and glowing turquoise data cartridges inside). isolated painted prop on pure transparent background (auto-cutout), strictly NO black ink outlines, NO flat cartoon cel-shading, NO raw photography, NO stock photo, NO bronze, NO brass, NO Art Deco, zero text, ultra-sharp high resolution.
```
