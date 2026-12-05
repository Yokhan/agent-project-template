---
name: 3d-cad-and-render-pipeline
description: Auto-activate for 3D modeling, hard-surface CAD (build123d/OpenCASCADE), AI Image-to-3D character/organic pipelines (Tripo/Meshy/TRELLIS), Blender rigging/baking, GLB export, directional relighting, or cross-platform 3D runtime rendering (wgpu, Three.js, Filament). Enforces OCCT/build123d sequencing, multi-part hard-surface discipline, 4-layer diagnostic QA, real Studio IBL, and local RX 550 vs Colab routing.
---

# 3D, CAD & Cross-Platform Render Pipeline (R&D Guardrails)

> **Status: Active R&D — Primary Track: Multi-Part `build123d` CAD + Blender PBR/Lookdev (hard-surface) & AI Multi-View-to-3D (characters/organics).** Never self-certify procedural CAD as "AAA" from metric tables alone — pass the 4-layer visual & numeric gates below before app integration.

## 1. Pre-Modeling Gate & Pipeline Choice (Never Model Blind)

1. **Ground in Real References First:** locate approved owner references (repo files, icons, `stash`, or web refs) before coding geometry.
2. **Exploded View + 6-View Turnaround Before Geometry:** confirm an **exploded component diagram (взрыв-схема)** and **6-view orthographic turnaround** (top/bottom/side/front/rear/3-4) before writing CAD/Blender code.
3. **Match Tool to Asset Class:**
   - **Hard-Surface / Vehicles / Tech / Architecture (Primary):** **Multi-Part B-Rep CAD (`build123d` / OpenCASCADE)** assembled from separate physical parts (`10–30` sub-solids with real panel gaps & chamfers) → Blender `4.2+/5.x` lookdev/materials → `.glb`.
   - **Characters / Organic Heroes (Secondary):** AI Multi-View-to-3D (`Tripo 3.1` part-segmentation / `Meshy` / open-weights `TRELLIS 2` on Colab) → Blender cleanup (`Merge by Distance`, `Recalculate Normals Outside`, `Degenerate Dissolve`) → Mixamo 24-bone rig + **bake IK to FK** before `.glb` export.
   - **Escalation Rule:** if two iterations of pure procedural `build123d` still produce a soft "soap" (`обмылок`) on complex Class-A aerodynamic curves, stop tweaking numbers and offer the user a **Hybrid AI-sculpt base + CAD mechanical inserts** pivot.

## 2. `build123d` / OpenCASCADE Engineering Rules (Prevent Silent Kernel Bugs)

1. **Fillet & Chamfer Sequencing (#1 Killer of Agent CAD):**
   - Put as many fillets/chamfers as possible **in 2D sketches (`BuildSketch`) BEFORE extrude/loft** — mathematically stable.
   - Leave all **3D fillets/chamfers to the very end** of each part's build script, after booleans/cuts.
   - **NEVER hardcode index selectors** like `.faces()[3]` or `.edges()[12]`; always select geometrically (`.faces().sort_by(Axis.Z)[-1]`, `.edges().filter_by(Axis.Z)`).
2. **Boolean & Topology Hygiene:**
   - **Boolean overshoot:** cutting tools MUST protrude past target boundaries (`+0.5..2.0 mm`) — never terminate co-planar with a surface (prevents OCCT null-shapes and Z-fighting).
   - **No monolithic boolean chains:** build sub-parts cleanly; beware **sketch winding direction** affecting extrude normals and **blanket mirror regressions** that flip faces silently.
   - **Loft seam alignment:** every cross-section wire in a `loft()` must have **identical segment counts and winding orientation**; if twisting/bulging appears, switch to `ruled=True`, explicit guide curves (`sweep`), or split into separate physical panels.
   - **Programmatic assertions at end of script:** verify `part.is_valid()`, `volume > 0`, bounding box vs target mm dimensions, part-to-part clearance, and exact local coordinates of emitter sockets.
3. **CAD → Blender `4.2+/5.x` Export Without Ruining Normals:**
   - Tune `export_gltf(..., linear_deflection=0.001, angular_deflection=0.1)` (or export per-part `.step`/high-res mesh) so tight fillets never facet.
   - **NEVER apply Blender `Subdivision Surface` to raw CAD triangle/N-gon meshes** — it warps flat hard-surface walls.
   - **Blender `4.2+/5.x` API:** `mesh.use_auto_smooth` was **removed** — preserve OpenCASCADE analytical normals, or use explicit `Sharp Edges` + `WeightedNormal` (`keep_sharp=True`) / `Smooth by Angle`. Set all data textures (`Normal`, `Roughness`, `Metallic`, `ORM`, `AO`) to `colorspace_settings.name = 'Non-Color'`.

## 3. Hard-Surface Assembly, Hollow Cavities & Studio IBL (Anti-Soap Rules)

1. **NEVER Collapse Distinct Materials Into One Remeshed UV Atlas:**
   - On a hero asset, `5–10` separate material sub-meshes (`CeramicHull`, `CarbonLeadingEdge`, `DorsalFin`, `TitaniumShroud`, `InconelNozzlePetals`, `NozzleInnerCavity`, `Decals`) cost `<0.1 ms` on GPU and guarantee **razor-sharp physical junctions** with zero pixel color-bleeding.
   - Use real physical **panel gaps / bevel trenches (`0.5–1.5 mm`)**, not faint painted lines on a single smoothed loft.
2. **Hollow Cavities & Verified Emitter Sockets:**
   - Nozzles, intakes, cockpits, and bays MUST have **real 3D hollow depth** and internal parts — never capped chrome cylinders.
   - Derive VFX anchors (`NozzleEmitter_L/R`) mathematically from the **actual cavity center/axis** and verify in macro close-up.
3. **Real Studio IBL + Micro-Roughness Contrast (Zero 2000s Chrome / Plastic):**
   - **Ban** metal/satin hero shaders lit only by 3–4 analytical strips on black void — require a **real prefiltered Studio IBL cubemap (PMREM) + DFG BRDF LUT + ACES/AgX tonemapping**.
   - Enforce roughness separation: satin ceramic `0.38–0.52`, matte carbon `0.55–0.70`, brushed titanium/Inconel `0.25–0.38` — never uniform glossy plastic `0.15`.
   - **Unified Native GPU Runtime:** use one real GPU renderer (`wgpu`, `Three.js` with `THREE.AgXToneMapping` + local `./vendor/` ESM, or `Filament`) — **NEVER** CPU `Canvas.drawVertices`.

## 4. Fast Verify Loop & Mandatory 4-Layer Visual QA (Before App Integration)

Run a **fast 10-second preview loop** during geometry iteration (`512–768px`, Cycles `16–32 samples` + OIDN, neutral background) instead of slow 2K bakes on broken shapes. Save incremental `.blend`/`.glb` checkpoints. Max **2–3 retries** on the same geometric defect before changing modeling strategy.

Before integrating into any app, inspect all **4 diagnostic views**:
1. **Silhouette Overlay + 2D Cross-Section Slices vs Reference** (Top/Side/Rear/3-4 — catches bloated wings, lost angles, and drifted nozzle axes numerically + visually).
2. **Neutral Clay / MatCap Render (No Color, No Textures)** — exposes "soap" geometry, chewed seams, and missing physical paneling immediately.
3. **Macro Close-Up of Hero Junctions** (hollow nozzle + emitter axis, wing-root seam, dorsal fin).
4. **3-Way Side-by-Side (`Reference | Blender Cycles Truth | Target Runtime Engine`)** — isolates geometry flaws from real-time shader/IBL flaws.

## 5. Local Windows Hardware & Preview Server Rules

- **Local GPU:** `AMD Radeon RX 550 (2 GB VRAM, Windows, NO CUDA)`.
  - Run **locally:** `build123d` CAD, Blender CPU Cycles headless bakes/exports, `wgpu`/Three.js previews, lightweight CPU Python (`cv2`/PIL).
  - Route to **Google Colab (`L4` / `A100`)**: any PyTorch CUDA inference/training (`TRELLIS 2`, `Hunyuan3D`, `Kimodo`, `HMR 2.0`, `SMPLer-X`, `GVHMR`, `ProtoMotions`).
- **Windows HTTP Preview Server:** never bind Python `http.server` to dual-stack `::` on Windows 3.14; always bind explicitly to IPv4 `0.0.0.0` (`python -u -m http.server <port> --bind 0.0.0.0 --directory "<dir>"`) and verify `200 OK` on `127.0.0.1` before sharing the URL.
