---
name: packaging-release-check
description: Verify desktop apps, games, and binary builds for packaging integrity, OS integration, asset bundling, auto-update, and clean process exit before release.
---

# Packaging & Binary Release Check

Use before releasing desktop apps (Tauri/Electron/Qt/native), games (Godot/Unity/Unreal/Rust), or mobile builds.

## Mandatory Release Checks

1. **Asset & UI Bundle Integrity:**
   - Launch the **packaged build** (not only dev mode!) and confirm HUD, fonts, sprites, shaders, icons, and audio actually load from the packed bundle.
   - Verify no dev-only paths or missing relative assets break in the installed directory.
2. **Windows / OS Integration:**
   - Verify executable icon AND taskbar icon grouping (`AppUserModelID` matches pinned shortcut so launching does not spawn a duplicate generic taskbar icon).
   - Verify clean shutdown: closing the window terminates all child processes/tray/media handles (no zombie processes preventing rebuild or update).
3. **Auto-Updater & Upgrade Path:**
   - Verify the updater can download, close/restart cleanly, and preserve user config/auth tokens without freezing.
4. **Performance & Real Hardware Sanity:**
   - Check frame rate / CPU / GPU usage on target hardware (verify hardware vs software video codecs where relevant; do not ship CPU-melting fallback silently).
   - Confirm no debug overlays or test hotkeys remain enabled by default in release builds.
5. **Clean-State Test:** verify first-run experience on a fresh user profile/directory.
