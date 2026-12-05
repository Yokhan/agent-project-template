---
name: 3d-cad-and-render-pipeline
description: Auto-activate for 3D modeling, hard-surface CAD (build123d/OpenCASCADE), AI Image-to-3D character/organic pipelines (Tripo/Meshy/TRELLIS), Blender rigging/baking, GLB export, directional relighting, or cross-platform 3D runtime rendering (wgpu, Three.js, Filament). Enforces Fusion-style staged modular CAD, OCCT sequencing, 4-layer diagnostic QA, real Studio IBL, and local RX 550 vs Colab routing.
---

# 3D, CAD & Cross-Platform Render Pipeline (Staged Fusion Discipline)

> **Primary Track:** Modular, staged **Multi-Part `build123d` CAD + Blender 4.2+/5.x PBR/Lookdev** (hard-surface, vehicles, tech, architecture) and **AI Multi-View-to-3D** (characters/organics). Never build a 1000-line monolithic script in one shot, and never self-certify from metric tables alone.

## 1. Pre-Modeling Gate & Pipeline Choice (Never Model Blind)

1. **Ground in Real References First:** locate approved owner references (repo files, icons, `stash`, or web refs) before coding geometry.
2. **Exploded View + 6-View Turnaround Before Geometry:** confirm an **exploded component diagram (взрыв-схема)** and **6-view orthographic turnaround** (top/bottom/side/front/rear/3-4) before writing CAD/Blender code.
3. **Match Tool to Asset Class:**
   - **Hard-Surface / Vehicles / Tech / Architecture (Primary):** **Staged Multi-Part B-Rep CAD (`build123d` / OpenCASCADE)** → Blender `4.2+/5.x` lookdev/materials → `.glb`.
   - **Characters / Organic Heroes (Secondary):** AI Multi-View-to-3D (`Tripo 3.1` part-segmentation / `Meshy` / open-weights `TRELLIS 2` on Colab) → Blender cleanup (`Merge by Distance`, `Recalculate Normals Outside`, `Degenerate Dissolve`) → Mixamo 24-bone rig + **bake IK to FK** before `.glb` export.
   - **Escalation Rule:** if two iterations of Stage 1 CAD still look like soft "soap" (`обмылок`) on complex Class-A curves, stop tweaking numbers and offer a **Hybrid AI-sculpt base + CAD mechanical inserts** pivot.

## 2. Fusion-Style Staged Modular CAD Workflow (Mandatory!)

Treat `build123d` like **Autodesk Fusion 360** — modular, editable per part, and visually verified **after every stage** (never dump 25 parts, bolts, and 4K bakes into one giant script at once!):

- **Modular File Split (Easy to Inspect & Edit Independently):**
  - `specs.py` — single source of truth: dimensions (mm), datum planes, top/side/front reference profiles, socket coordinates.
  - `stage1_primary_form.py` — primary airframe/body/wings/nacelles ONLY.
  - `stage2_hero_assemblies.py` — hollow nozzles, cockpit/canopy, fins, landing/structural assemblies.
  - `stage3_panels_and_details.py` — physical panel cuts, recessed channels, hatches, louvres, bolts (strictly anchored to Stage 1–2 datums).
  - `stage4_lookdev_and_export.py` — per-material sub-mesh assembly, Studio IBL truth render, and `.glb` export.

- **Strict Stage Gates (Do NOT Skip Ahead — Keep Approved Stages Frozen!):**
  - **Stage 1 — Primary Form & Silhouette ONLY (Grey Clay):**
    - **ZERO** bolts, hatches, decals, colors, or textures yet.
    - **BAN trigonometric "superellipse sausage" lofts** (`abs(cos)^exp`, `sin^exp` loops) for hard-surface bodies — they always produce soft "soap". Build from **explicit engineering sketches (Top/Side/Front), hard chine lines / guide rails, `extrude` / `revolve` / `sweep` / `ruled` loft, `split`, `draft`, and crisp `chamfer`/`fillet`**.
    - Run a fast 10-second preview (`512–768px`, Cycles `16–32` samples + OIDN): **6-View Neutral Clay + Silhouette Overlay + 2D Cross-Section Slices vs Reference**. Do **NOT** proceed to Stage 2 until silhouette, proportions, and crisp hard creases match the reference (show/confirm with user on hero assets).
  - **Stage 2 — Hero Mechanical Assemblies & Hollow Cavities (Grey Clay Macro):**
    - Build nozzles, intakes, bays, fins as **separate physical assemblies** with **real 3D hollow depth** and internal detail — never capped chrome cylinders.
    - Derive VFX anchors (`NozzleEmitter_L/R`, etc.) mathematically from the **actual cavity center/axis** and verify via **Macro Close-Up** before moving on.
  - **Stage 3 — Paneling, Seams & Secondary Hardware (Normal-Aligned Only):**
    - **BAN lazy Z-shift hacks** like `.moved(Location((0, 0, +0.42)))` to fake panels/channels on sloped surfaces — that causes jagged steps and gaps. Use real **surface-normal `offset` / `thicken` / `shell` / `split`** + physical panel gaps (`0.5–1.5 mm`) and `chamfer`/`fillet`.
    - Anchor every hatch, louvre, clamp, and bolt to explicit datum planes/faces — never guess floating coordinates. Editing Stage 3 MUST NOT mutate Stage 1 primary form (Delta & Keep-List Lock).
  - **Stage 4 — Per-Material Sub-Meshes, Studio IBL & 3-Way Runtime Proof:**
    - Keep `5–10` distinct material sub-meshes (`CeramicHull`, `CarbonLeadingEdge`, `DorsalFin`, `TitaniumShroud`, `InconelNozzlePetals`, `NozzleInnerCavity`, `Decals`) — **NEVER** collapse distinct materials into one remeshed UV atlas chasing `1 draw call` (causes jagged pixel bleed on material borders).
    - Verify via **3-Way Side-by-Side (`Reference | Blender Cycles Truth | Target Runtime Engine`)** before any app build — isolates geometry bugs from shader/IBL bugs immediately.

## 3. `build123d` / OpenCASCADE & Blender `4.2+/5.x` Kernel Rules

1. **Fillet & Chamfer Sequencing (#1 Killer of Agent CAD):**
   - Put maximum fillets/chamfers **in 2D sketches (`BuildSketch`) BEFORE extrude/loft**; leave **3D fillets/chamfers to the very end** of each part after booleans.
   - **NEVER hardcode index selectors** (`.faces()[3]`, `.edges()[12]`) — always select geometrically (`.faces().sort_by(Axis.Z)[-1]`, `.edges().filter_by(Axis.Z)`).
2. **Boolean, Loft & Validation Hygiene:**
   - **Boolean overshoot (`+0.5..2.0 mm`):** cutting tools must protrude past target faces — never terminate co-planar (prevents OCCT null-shapes and Z-fighting).
   - Beware **sketch winding direction** affecting extrude normals and **blanket `mirror()` regressions**; keep identical segment counts and winding across `loft()` sections.
   - **Programmatic assertions at end of every stage:** `part.is_valid()`, `volume > 0`, bounding box vs target mm, part-to-part clearance, and exact socket coordinates.
   - **Max 2–3 retries** on the same geometric/OCCT defect before switching modeling strategy; save incremental `.step`/`.blend`/`.glb` checkpoints.
3. **CAD → Blender `4.2+/5.x` Normals & Export:**
   - Tune `export_gltf(..., linear_deflection=0.001, angular_deflection=0.1)` (or per-part `.step`) so tight fillets never facet.
   - **NEVER apply Blender `Subdivision Surface` to raw CAD triangle/N-gon meshes.**
   - `mesh.use_auto_smooth` was **removed in Blender 4.1+** — preserve OpenCASCADE analytical normals, or use explicit `Sharp Edges` + `WeightedNormal` (`keep_sharp=True`) / `Smooth by Angle`. Set data maps (`Normal`, `Roughness`, `Metallic`, `ORM`, `AO`) to `colorspace_settings.name = 'Non-Color'`.

## 4. Real Studio IBL, Roughness Contrast & Runtime Renderer

- **Ban 2000s Zebra Chrome / Uniform Plastic:** metal and satin hero shaders MUST use a **real prefiltered Studio IBL cubemap (PMREM) + DFG BRDF LUT + ACES/AgX tonemapping** — never just 3–4 analytical strips on black void.
- Enforce material roughness separation: satin ceramic `0.38–0.52`, matte carbon `0.55–0.70`, brushed titanium/Inconel `0.25–0.38` — never flat glossy `0.15` across the hull. Ban blown-out frontal `+Z` lighting.
- **Unified Native GPU Runtime:** for cross-platform apps, use one real GPU renderer (`wgpu`, `Three.js` with `THREE.AgXToneMapping` + local `./vendor/` ESM, or `Filament`) — **NEVER** CPU `Canvas.drawVertices`.

## 5. Local Windows Hardware & Preview Server Rules

- **Local GPU:** `AMD Radeon RX 550 (2 GB VRAM, Windows, NO CUDA)`.
  - Run **locally:** `build123d` CAD, Blender CPU Cycles headless bakes/exports, `wgpu`/Three.js previews, lightweight CPU Python (`cv2`/PIL).
  - Route to **Google Colab (`L4` / `A100`)**: any PyTorch CUDA inference/training (`TRELLIS 2`, `Hunyuan3D`, `Kimodo`, `HMR 2.0`, `SMPLer-X`, `GVHMR`, `ProtoMotions`).
- **Windows HTTP Preview Server:** never bind Python `http.server` to dual-stack `::` on Windows 3.14; always bind explicitly to IPv4 `0.0.0.0` (`python -u -m http.server <port> --bind 0.0.0.0 --directory "<dir>"`) and verify `200 OK` on `127.0.0.1` before sharing the URL.
