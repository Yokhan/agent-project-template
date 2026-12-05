---
name: 3d-cad-and-render-pipeline
description: Auto-activate for 3D modeling, hard-surface CAD (build123d/OpenCASCADE), AI Image-to-3D hybrid pipelines (Rodin/Tripo/TRELLIS/Hunyuan3D), Blender rigging/baking, GLB export, directional relighting, or cross-platform 3D runtime rendering (wgpu, Three.js, Filament). Enforces multi-part hard-surface discipline, 4-layer diagnostic QA, real Studio IBL, and local RX 550 vs Colab routing.
---

# 3D, CAD & Cross-Platform Render Pipeline (R&D Guardrails)

> **Status: Experimental / Guardrails-Only.** We do **NOT** yet have a proven turnkey pure-code AAA 3D modeling recipe for complex sculptural/aerodynamic hard-surface assets. Never sell procedural CAD/Blender output as "AAA" based on metric tables alone — use the decision tree and 4-layer visual gates below, and escalate pipeline choice to the user before burning iterations.

## 1. Pre-Modeling Gate & Pipeline Selection (Never Model Blind)

1. **Ground in Real References First:** locate approved owner references (repo files, icons, `stash`, or web refs) before generating or coding any geometry.
2. **Exploded View + Multi-Angle Turnaround Before Geometry:** confirm an **exploded component diagram (взрыв-схема)** and **6-view turnaround** (top/bottom/side/front/rear/3-4) before touching 3D geometry.
3. **Choose the Right Geometry Pipeline — Ask User on Hero Assets:**
   - **Pure Engineering / Parametric Parts** (brackets, enclosures, nozzles, hatches, precise booleans): **Multi-Part B-Rep CAD (`build123d` / OpenCASCADE)**.
   - **Complex Sculpted / Aerodynamic Hard-Surface Heroes** (starfighters, Class-A cars, mechs, weapons): blind procedural Python lofts almost always turn into soft "soap" (`обмылок`). Offer the user an explicit choice before modeling:
     1. **Hybrid AI Multi-View-to-3D → Blender/CAD Cleanup** (e.g., `Hyper3D Rodin Gen-2.5` or `Tripo 3.1` API for multi-view hard-surface + part segmentation, or open-weights `Microsoft TRELLIS 2` / `Hunyuan3D` on Google Colab L4/A100 -> Blender sharp-edge retopo + precision CAD nozzles/mechanical inserts).
     2. **Multi-Part Precision CAD Assembly** (15–30 separate physical parts with real panel gaps, chamfers, and weighted normals — never a single smoothed loft).
   - **Organic / Rigged Characters:** Blender headless Python CLI; weld AI-generated meshes (`bmesh.ops.remove_doubles`) before skinning, keep Mixamo 24-bone hierarchy where applicable, and **bake IK to FK** before `.glb` export.
4. **Never Keep Iterating Offline Cycles Renders When Runtime 3D Is Requested:** validate in Cycles only as a lookdev truth baseline, then deliver in the real target runtime.

## 2. Hard-Surface Geometry & Material Anti-Soap Guardrails

1. **NEVER Collapse Distinct Materials Into a Single Remeshed/Baked UV Blob:**
   - On a single hero asset, `5–10` separate material sub-meshes cost `<0.1 ms` on GPU and give **razor-sharp physical material boundaries** (`CeramicHull`, `CarbonLeadingEdge`, `DorsalFin`, `TitaniumShroud`, `InconelNozzlePetals`, `NozzleInnerCavity`, `Decals`).
   - **Ban** voxel-remeshing or aggressive decimation across material borders just to chase `1 draw call` — that causes jagged color bleed and chewed edges.
   - Use real physical **panel gaps / bevel trenches (`0.5–1.5 mm`)**, `Sharp Edges`, and `Weighted Normals` on hard-surface junctions.
2. **Hollow Cavities & Verified Emitter Sockets:**
   - Nozzles, intakes, cockpits, and wheel wells MUST have **real 3D hollow depth** and internal detail — never solid capped chrome cylinders with painted stripes.
   - Derive VFX sockets (`NozzleEmitter_L/R`, etc.) mathematically from the **actual cavity center/axis** and verify alignment visually in a macro close-up.
3. **Real Studio IBL + Micro-Roughness Contrast (Zero 2000s Chrome / Plastic):**
   - **Ban** metal/satin hero shaders powered only by 3–4 analytical lights on black void — without a **real prefiltered Studio IBL cubemap (PMREM) + DFG BRDF LUT + ACES/AgX tonemapping**, metallic surfaces render as harsh black-and-white zebra chrome.
   - Enforce material roughness separation: satin aerospace ceramic `0.38–0.52`, matte carbon/heatshield `0.55–0.70`, brushed titanium/Inconel `0.25–0.38` — never uniform glossy plastic `0.15` across the hull.
   - **Ban blown-out frontal `+Z` lighting** and noisy grain / glossy CGI airbrush blur (`мыльцо`).
   - **Unified Native GPU Runtime:** for desktop + mobile apps, use one real hardware-accelerated GPU renderer (`wgpu`, `Three.js` with `THREE.AgXToneMapping` + local `./vendor/` ESM, or `Filament`) — **NEVER** CPU `Canvas.drawVertices`.

## 3. Mandatory 4-Layer Visual QA Gate (Before App Integration)

Never self-certify a 3D asset with a metric table (`tris`, `W/L`, `B_mean`)! Before integrating into an app or claiming done, inspect and compare these **4 diagnostic renders**:

1. **Silhouette Overlay vs Reference** (Top / Side / Rear / 3-4 semi-transparent overlay against the approved reference — catches bloated wings, lost angles, and drifted nozzle axes immediately).
2. **Neutral Clay / MatCap Render (No Color, No Textures)** — exposes "soap" geometry, chewed seams, and missing physical panel lines instantly.
3. **Macro Close-Up of Hero Junctions** (nozzle cavity + emitter alignment, wing-root seam, dorsal fin edge).
4. **3-Way Side-by-Side (`Reference | Blender Cycles Truth | Target Runtime Engine`)** — isolates whether a defect is in the **3D mesh** or in the **real-time shader/IBL** so you stop rebuilding CAD when the shader is at fault (or vice versa).

## 4. Local Windows Hardware & Preview Server Rules

- **Local GPU:** `AMD Radeon RX 550 (2 GB VRAM, Windows, NO CUDA)`.
  - Run **locally:** `build123d` CAD, Blender CPU Cycles headless bakes/exports, `wgpu`/Three.js previews, lightweight CPU Python (`cv2`/PIL).
  - Route to **Google Colab (`L4` / `A100`)**: any PyTorch CUDA inference/training (`TRELLIS 2`, `Hunyuan3D`, `Kimodo`, `HMR 2.0`, `SMPLer-X`, `GVHMR`, `ProtoMotions`).
- **Windows HTTP Preview Server:** never bind Python `http.server` to dual-stack `::` on Windows 3.14; always bind explicitly to IPv4 `0.0.0.0` (`python -u -m http.server <port> --bind 0.0.0.0 --directory "<dir>"`) and verify `200 OK` on `127.0.0.1` before sharing the URL.
