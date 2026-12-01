# Campus interaction completion

Continue the approved campus scene reconstruction in the existing isolated worktree. No main-branch merge or deployment.

## Tasks
- [x] Replace six blocking analysis modals with one accessible, tabbed bottom drawer (about one third of desktop height). Preserve every chart, correct units, Escape close and focus restore; keep scene interactive.
- [x] Add side-panel visibility controls and fullscreen. Medium/mobile layouts keep the scene visible with one switchable supply/operations panel. Communicate drawer/panel layout to scene through CSS safe insets without taking over manual camera orientation.
- [x] Make AI history entries explicitly navigate to their modeled hour and relevant object. Use typed metadata, preserve paused replay and scenario request ownership.
- [x] Add selected building floor focus with a clearly structural-only label; reset on selection change. Add underground overview plus a movable inspection opening over existing buried pipes.
- [x] Smooth environmental lighting only; preserve authoritative business values and immediate zero-flow. Improve alert label priority, distance fading, and reduced-motion-compatible alert feedback.
- [x] Verify physical/data invariants, all tests and production build. Inspect desktop/mobile UI and critical controls in browser. Perform spec then quality review and update delivery documentation/screenshots.

## Ownership
Shell implementer owns DashboardView, BottomPanel, AiTimelinePanel, new AnalysisDrawer, AI timeline metadata in types/mock, related UI tests. Root owns EnergyTwinScene, three runtime/world/environment, and related scene tests. Existing data mappings and storage physics must remain correct. Six buildings include two demo-only unmetered buildings; never invent their readings.

## Integration contract
DashboardView sets --scene-safe-left/right/top/bottom on shell. Drawer state is emitted by BottomPanel as drawer-change(boolean). Scene observes shell style/class changes and updates projection framing, preserving camera pose. AI record navigation calls existing setReplayHour + selectNode and emits navigate for drawer close. All changes remain uncommitted for user review.

## Verification completed 2026-10-24
188 tests in 17 files passed; production build and git diff --check passed. Desktop/mobile browser verified, spec and code-quality reviews closed. No deployment/merge. Remaining advanced effects needing new data/assets are documented in the delivery coverage table.
