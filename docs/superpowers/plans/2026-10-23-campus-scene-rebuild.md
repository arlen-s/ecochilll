# Campus Scene Reconstruction Implementation Plan

> **For agentic workers:** Use superpowers:subagent-driven-development or superpowers:executing-plans. Track the tasks below through verification.

**Goal:** Implement the approved six-building interactive campus, unified energy-driven animation, environmental layers and quality controls, preserving the energy model.

**Architecture:** SceneState adapts the same hourly record and snapshot into typed visual state. CampusWorld owns reusable model factories and environment animation; EnergyNetwork owns the electric/thermal routes; CameraRig owns control handoff; createEnergyScene orchestrates rendering and cleanup. EnergyTwinScene supplies UI settings and the shared snapshot.

**Tech Stack:** Vue 3, Pinia, Three.js 0.177, TypeScript, Vitest.

- [x] 1. Baseline: run npm test in isolated worktree and preserve supplied design documents.
- [x] 2. Add failing state/network/camera behavior tests: zero-power stop, import/export direction, storage exclusivity, disconnected demo buildings, manual camera control, reduced motion.
- [x] 3. Implement sceneState.ts and campusLayout.ts with stable building IDs and explicit demonstration state.
- [x] 4. Implement campusWorld.ts and environment modules: six buildings, roads, courtyard, rooftop PV, energy court, ground cutaway, daylight/clouds/rain, lighting, life and device animations. Reuse existing building and tank factories.
- [x] 5. Implement energyNetwork.ts: paired supply/return branches, electricity paths, direct thermal supply and tank charge/discharge; no fictitious per-building electric or pressure readings.
- [x] 6. Implement cameraRig.ts and rewrite createEnergyScene.ts around modules: manual interaction, optional tour, camera framing, picking, label projection, quality settings, cleanup, hidden-page pause and performance readout.
- [x] 7. Update EnergyTwinScene.vue: layered scene controls, legend, data source disclosure, demonstration labels, selected-object panels, playback, quality/weather presets, reduced motion, cross section and explode controls.
- [x] 8. Integrate store playback/control and fourth building ID. Keep other two buildings as unmetered demos and preserve energy totals.
- [x] 9. Implement approved floating dashboard shell using existing business panels and charts; preserve accessible details and analysis drawers.
- [x] 10. Review spec and code, run npm test and npm run build, inspect local browser overview/focus/day-night/season/charging/layers, repair verified defects.
- [x] 11. Document implemented effect coverage and explicit data/resource limits; capture real application preview and deliver branch/worktree.

Validation commands: npm test; npm run build. Tests should assert behavior and energy/data invariants, not hard-code four historical routes. Browser verification complements unit tests for model appearance, framing, labels, picking and render cleanup. No production deployment is included.

Delivery: [implementation coverage and verification](../../implementation/2026-10-24-campus-scene-delivery.md). The 48-effect catalog remains phased; this implementation preserves existing analysis modals and documents pending advanced effects rather than claiming the entire catalog is complete.
