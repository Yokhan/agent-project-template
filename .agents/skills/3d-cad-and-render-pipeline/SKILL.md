---
name: 3d-cad-and-render-pipeline
description: Auto-activate for 3D modeling, hard-surface CAD (build123d/OpenCASCADE), Blender rigging/baking, GLB export, directional relighting, or cross-platform 3D runtime rendering (wgpu, Three.js, Filament). Prevents sloppy SubD meshes, flat frontal lighting, fake CPU renderers, and local RX 550 CUDA crashes.
---

# 3D, CAD & Cross-Platform Render Pipeline

Use whenever creating 3D assets, hard-surface CAD models, Blender/GLB bakes, directional 2.5D/3D relighting, or choosing a 3D runtime rendering architecture.

## 1. Pre-Modeling Gate (Never Model Blind)

1. **Ground in Real References First:** locate existing approved owner references (including repo files, `stash`, or web refs) before writing any modeling script. Never guess proportions from memory.
2. **Exploded View + Multi-Angle Turnaround Before Geometry:** for hero hard-surface or character assets, produce/confirm an **exploded component diagram (взрыв-схема)** and **multi-angle turnaround sheet** (front/side/top/3-4/rear) grounded in the reference BEFORE building the 3D mesh.
3. **Never Keep Iterating Static Offline Renders When Runtime 3D Is Requested:** deliver the working 3D model + real target runtime integration instead of endless Cycles PNG previews.

## 2. Geometry & Material Discipline

1. **Right Tool for the Surface:**
   - **Hard-surface / mechanical / tech / sci-fi objects** (shuttles, devices, hardware, architectural props): use **B-Rep CAD (`build123d` / OpenCASCADE)** with explicit tolerances, real fillets/chamfers, clean booleans, and zero Z-fighting — NOT approximate Blender SubD/Shrinkwrap shells.
   - **Organic / rigged characters & lightmap baking:** use Blender headless Python CLI; weld AI-generated meshes (`bmesh.ops.remove_doubles`) before skinning, keep Mixamo 24-bone hierarchy where applicable, and **bake IK to FK** before `.glb` export (Three.js/runtime engines do not execute Blender IK constraints).
2. **Unified Native GPU Runtime:** for cross-platform desktop + mobile apps (e.g., Windows + Android), propose **one unified hardware-accelerated GPU renderer** (e.g., Rust `wgpu` compiled to `.dll` + `.so`, or WebGL/WebGPU Three.js) — **NEVER** recommend toy CPU `Canvas.drawVertices` without a hardware Z-buffer.

## 3. Directional Lighting & Volume (Zero Cardboard / Zero CGI Soap)

- **Ban blown-out frontal `+Z` lighting:** flat head-on key+fill washes hulls/facades into `#FFFFFF` cardboard with zero form readability.
- **Require real 3D form lighting:** 45° directional key light + subtle rim light + cavity/ambient occlusion + crisp material specular separation.
- **Avoid both extremes:** neither high-frequency noisy brick/grain artifacts nor over-smoothed glossy CGI airbrush blur (`мыльцо`).
- **Three.js previews:** use `THREE.AgXToneMapping`, softbox `RectAreaLight` + `ShadowMaterial`, and vendor ESM locally in `./vendor/` (no fragile external CDNs).

## 4. Local Windows Hardware & Preview Server Rules

- **Local GPU:** `AMD Radeon RX 550 (2 GB VRAM, Windows, NO CUDA)`.
  - Run **locally:** `build123d` CAD, Blender CPU Cycles headless bakes/exports, `wgpu`/Three.js previews, lightweight CPU Python (`cv2`/PIL).
  - Route to **Google Colab (`L4` / `A100`)**: any PyTorch CUDA inference/training (`Kimodo`, `HMR 2.0`, `SMPLer-X`, `GVHMR`, `ProtoMotions`).
- **Windows HTTP Preview Server:** never bind Python `http.server` to dual-stack `::` on Windows 3.14; always bind explicitly to IPv4 `0.0.0.0` (`python -u -m http.server <port> --bind 0.0.0.0 --directory "<dir>"`) and verify `200 OK` on `127.0.0.1` before sharing the URL.
