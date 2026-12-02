# Chromeless Reading & Reading Zen Plan

> **Target branch:** `custom` (personal fork — never push upstream).
> **Scope:** Frontend-only (`frontend/app.js`, `frontend/index.html`, `documentation/FEATURES.md`, plus `documentation/CUSTOM_DEPLOYMENT.md` divergence table if needed). No backend changes, no new npm/vendor dependencies, no new CSS theme variables, and no new required locale keys.

## Goals

1. **Chromeless mobile reading by default:** When viewing a note in `viewMode === 'preview'` on mobile (`<= 768px`), hide all UI chrome — top toolbar, mobile bottom tab bar, note tabs, stats bar, and sticky heading signpost — so the note reads like a clean full-screen reader.
2. **Reading Zen on desktop and mobile:** Stop forcing `viewMode = 'edit'` when entering Zen mode. Zen mode should support both editing and reading, allow switching between them inside Zen, and work cleanly on touch devices (no hover-only exit button, no forced keyboard pop-up when reading).
3. **Tap-to-reveal floating reader bar (auto-hide on scroll):** While in chromeless reading mode, tapping neutral note content toggles a minimal floating bottom pill (**Files** / **Exit Zen**, **Edit**, and a **More (`...`)** menu). Scrolling hides the pill automatically.

---

## Architecture Overview

### When is chromeless reading active?

Define a single computed getter on `noteApp()` in `frontend/app.js`:

```js
get isChromelessReading() {
    return Boolean(
        this.currentNote &&
        !this.currentMedia &&
        !this.showGraph &&
        this.viewMode === 'preview' &&
        (this.isMobileViewport || this.zenMode)
    );
}
```

- **Mobile Preview (`isMobileViewport && viewMode === 'preview'`):** Chromeless reading is active automatically. The off-canvas `.mobile-sidebar` drawer MUST remain usable when `mobileSidebarOpen === true` so tapping **Files** in the floating bar opens the drawer normally.
- **Desktop Preview (not in Zen):** Unchanged — keeps normal chrome.
- **Desktop or Mobile Preview Zen (`zenMode && viewMode === 'preview'`):** Chromeless reading is active AND `.zen-mode-active` hides the desktop sidebar too.
- **Edit Zen (`zenMode && viewMode === 'edit'`):** Existing distraction-free writing mode, improved for touch devices (`100dvh`, safe-area insets, touch-accessible exit pill).

---

## Step-by-Step Implementation

### Step 1: Reactive state & viewport tracking (`frontend/app.js`)

1. **Add state properties** near `zenMode: false` (~line 370):
   - `isMobileViewport: typeof window !== 'undefined' ? window.innerWidth <= 768 : false`
   - `readingControlsVisible: false`
   - `_readingControlsScrollTop: 0` (non-reactive anchor for scroll-threshold auto-hide)
   - `_zenForcedFromSplit: false` (tracks whether entering Zen forced `'split'` → `'edit'`)

2. **Add `isChromelessReading` getter** on the `noteApp()` object.

3. **Sync `isMobileViewport` in `setupMobileViewMode()`** (~line 9989):
   - Update `this.isMobileViewport = isMobile;` inside `handleResize()`.
   - When transitioning from mobile to desktop while not in Zen, reset `this.readingControlsVisible = false`.

4. **Reset `readingControlsVisible = false` on state transitions:**
   - Inside the `viewMode` watcher (~line 993).
   - When `mobileSidebarOpen` becomes `true` (or via a `$watch('mobileSidebarOpen', (open) => { if (open) this.readingControlsVisible = false; })`).
   - When opening a new note / returning to homepage (`goToHomepageFolder`, `loadNote`).

---

### Step 2: Reading-aware Zen Mode (`frontend/app.js`)

1. **Update `toggleZenMode()`** (~line 10829):
   - **Entering Zen:**
     - `this.previousViewMode = this.viewMode;`
     - Only force `this.viewMode = 'edit'` if `this.viewMode === 'split'` (and set `this._zenForcedFromSplit = true`). If `this.viewMode` is `'preview'` or `'edit'`, keep it as-is (`this._zenForcedFromSplit = false`).
     - `this.mobileSidebarOpen = false;`
     - `this.readingControlsVisible = false;`
     - `this.zenMode = true;`
     - Keep the `requestFullscreen()` block wrapped in `try/catch` (no-op on iOS Safari).
     - **Conditional focus:** Only focus the editor (`#note-editor` or `this._livePreviewEditor?.focus()`) when `this.viewMode === 'edit'`. Do **not** focus the editor when entering Zen in `'preview'` mode.
   - **Exiting Zen:**
     - `this.zenMode = false;`
     - `this.readingControlsVisible = false;`
     - Restore `this.viewMode = this.previousViewMode` only if `this._zenForcedFromSplit` is true (so if the user entered Zen in Preview, or switched between Preview and Edit while in Zen, their chosen mode isn't unexpectedly reverted). Reset `this._zenForcedFromSplit = false`.
     - Keep `document.exitFullscreen()` wrapped in `try/catch`.

2. **Update `fullscreenchange` listener** (~line 1260):
   - Match the exit logic above: set `this.zenMode = false`, `this.readingControlsVisible = false`, and only restore `this.previousViewMode` if `this._zenForcedFromSplit` is true (then reset `_zenForcedFromSplit = false`).

3. **Allow Edit/Preview shortcuts while in Zen** (~line 1175):
   - Remove `&& !this.zenMode` from the `Ctrl/Cmd+Alt+1/2/3/V` handler.
   - When `this.zenMode` is true, treat `Digit2` (Split) and `v` cycling the same as `live-preview`/mobile (only toggle between `'edit'` and `'preview'`, never `'split'`).

4. **Note:** Check the duplicate `Ctrl/Cmd+Alt+Z` handler inside `if (isEditorFocused && this.currentNote)` (~line 1234) — the global handler at ~line 1159 already runs for all focus states, so verify it doesn't double-toggle when the editor is focused (leave as-is unless testing shows double-firing).

---

### Step 3: Tap-to-toggle & Scroll-to-hide (`frontend/app.js` & `frontend/index.html`)

1. **Extend `handlePreviewClick(event)`** (`frontend/app.js`, ~line 5619):
   - Keep `if (this.toggleTaskFromPreview(event)) return;` first.
   - Update `handleInternalLink(event)` (~line 5724) to return `true` when clicking any `<a>` with an `href` (both internal and external), and `false` otherwise — or check `event.target.closest('a')` before toggling.
   - If `this.isChromelessReading`:
     - Ignore taps on interactive/media/metadata targets:
       `event.target.closest('a, button, input, textarea, select, label, summary, details, pre, code, img, video, audio, iframe, .note-properties, .reading-floating-bar')`
     - Ignore multi-clicks (`event.detail !== 1`) and active text selections (`window.getSelection()?.toString().length > 0`).
     - Otherwise, toggle `this.readingControlsVisible = !this.readingControlsVisible`.
     - When turning `readingControlsVisible` **on**, record the current preview container's `scrollTop` in `this._readingControlsScrollTop`.

2. **Scroll-to-hide handler:**
   - Add a small method `handlePreviewScroll(event)` (wired via `@scroll.passive="handlePreviewScroll($event)"` on the preview scroll container in `frontend/index.html` ~line 3535, or hooked into the existing preview scroll listener):
     - If `this.readingControlsVisible` is true and `Math.abs(event.target.scrollTop - this._readingControlsScrollTop) > 12`, set `this.readingControlsVisible = false`.

---

### Step 4: Chromeless Reading & Mobile Zen CSS (`frontend/index.html`)

1. **Bind body class** (~line 1236):
   ```html
   :class="{'zen-mode-active': zenMode, 'reading-chromeless': isChromelessReading}"
   ```

2. **Distinguish sidebar hiding from chrome hiding:**
   - `.zen-mode-active .zen-hide { display: none !important; }` stays as-is (hides sidebar + all chrome in Zen).
   - For `.reading-chromeless` (which includes non-Zen mobile Preview):
     - Hide `.mobile-toolbar`, `.mobile-bottom-tabs`, `.note-tabs-shell`, the stats status bar (give it a class like `reading-hide` or target `.reading-chromeless .zen-hide:not(.mobile-sidebar)`), and `.sticky-signpost-preview`:
       ```css
       .reading-chromeless .zen-hide:not(.mobile-sidebar) {
           display: none !important;
       }
       .reading-chromeless .sticky-signpost-preview {
           display: none !important;
       }
       ```
     - **Important:** Do **not** hide `.mobile-sidebar` under `.reading-chromeless` so tapping **Files** on mobile Preview opens the slide-out drawer cleanly!

3. **Full-bleed mobile viewport & safe-area insets:**
   - In `.reading-chromeless` (and `.zen-mode-active .zen-editor-container`), use `height: 100vh; height: 100dvh;`.
   - Override the mobile bottom-tab padding rule (`.flex-1.overflow-y-auto` at ~line 1039) when `.reading-chromeless` is active so the preview pane doesn't reserve dead space for the hidden bottom tab bar; instead give `.reading-chromeless .markdown-preview` comfortable reading padding:
     - Mobile (`<= 768px`): `padding: calc(1.25rem + env(safe-area-inset-top, 0px)) 1.25rem calc(3rem + env(safe-area-inset-bottom, 0px));`
     - Desktop Reading Zen (`> 768px` and `.zen-mode-active.reading-chromeless`): center the preview column (`max-width: 750px; margin: 0 auto;`) with generous vertical padding (`2.5rem 2rem 4rem`), and ensure `.zen-mode-active .zen-editor-container` doesn't add cramped double-padding around the preview scroller (put padding inside the scrollable `.markdown-preview` / `.note-properties` rather than on the outer `overflow-hidden` container so the scrollbar sits cleanly at the viewport edge!).

4. **Touch-friendly Zen exit pill (`.zen-exit-button`, ~lines 560–585 & ~1266–1280):**
   - When `isChromelessReading` is true (mobile Preview, mobile Reading Zen, desktop Reading Zen), the floating reader bar handles navigation/exit on tap; on desktop Reading Zen we can also keep the hover-reveal Zen pill at bottom-right (with an **Edit** button + **Exit Zen** button).
   - Hide the hover-only `.zen-exit-button` when `isChromelessReading && isMobileViewport` (since mobile Reading Zen uses the tap-to-toggle floating reader bar).
   - For **mobile Edit Zen** (`zenMode && viewMode === 'edit'` on `@media (hover: none), (max-width: 768px)`), make `.zen-exit-button` visible at `opacity: 0.75` (compact pill positioned at top-right or bottom-right above safe-area) so touch users are never trapped in Edit Zen without hover.

---

### Step 5: Minimal Floating Reader Bar (`frontend/index.html`)

Add a single compact floating pill right after the Zen exit button (~line 1281):

- **Visibility:** `x-show="isChromelessReading && readingControlsVisible && !mobileSidebarOpen"` with `x-cloak` and subtle fade/translate `x-transition`.
- **Positioning:** `position: fixed; left: 50%; transform: translateX(-50%); bottom: calc(1.25rem + env(safe-area-inset-bottom, 0px)); z-index: 900;` (below mobile sidebar at `1000` and modals at `1100`, above note content).
- **Styling:** Rounded pill (`rounded-full shadow-lg`), `background-color: var(--bg-secondary)`, `border: 1px solid var(--border-primary)`, `backdrop-filter: blur(8px)` (uses existing theme variables only).
- **Controls (all reusing existing `t(...)` locale keys):**
  1. **Back / Files button** (or **Exit Zen** when on desktop Zen):
     - On mobile (`isMobileViewport`): opens sidebar (`mobileSidebarOpen = true; readingControlsVisible = false;`) — if in mobile Zen, also exit Zen (`zenMode = false`) so the drawer/chrome behave normally.
     - On desktop (`!isMobileViewport && zenMode`): calls `toggleZenMode()`.
  2. **Edit button:**
     - Switches to `viewMode = 'edit'` and sets `readingControlsVisible = false` (uses `t('editor.mode_edit')`).
  3. **More (`...`) popover button** (local `x-data="{ menuOpen: false }"` with `@click.outside="menuOpen = false"`, menu opens **upward** via `bottom-full mb-2 right-0`):
     - Font size row (`-`, `Math.round(fontSizeScale * 100) + '%'`, `+`) calling `decreaseFontSize()` / `increaseFontSize()`.
     - Favorite star toggle (`toggleFavorite()`).
     - Copy link (`copyNoteLink()`).
     - Zen Mode toggle (`toggleZenMode(); menuOpen = false;`) — shows `t('zen_mode.exit')` when `zenMode` is true, `t('zen_mode.title')` otherwise.
     - Share (`openShareModal(); menuOpen = false;`).

---

### Step 6: Documentation

- Update `documentation/FEATURES.md` under Zen Mode / Preview Mode to document:
  - Chromeless reading mode on mobile when in Preview (tap to toggle floating bar, auto-hide on scroll).
  - Reading Zen support (Zen mode preserves Preview or Edit instead of forcing Edit, and allows switching between them).
- Optionally add a row to the intentional divergences table in `documentation/CUSTOM_DEPLOYMENT.md` so future upstream merges preserve this cleanly.

---

## Edge Cases to Verify

- **Links & wikilinks:** Tapping an internal wikilink or external URL in chromeless reading navigates normally and does **not** flash the floating bar.
- **Task checkboxes:** Tapping a task checkbox or task item text toggles the task and saves without toggling the floating bar.
- **Text selection / copy:** Long-pressing or dragging to select text in preview does **not** toggle the floating bar.
- **Code blocks / details / metadata panel:** Tapping inside `<pre>`, `<details>/<summary>`, or `.note-properties` (to expand/collapse or tap a tag) does **not** toggle the floating bar.
- **Mobile drawer interaction:** Tapping **Files** in the floating bar opens `.mobile-sidebar` cleanly; tapping a note in the drawer closes the drawer and opens the note in chromeless Preview with the floating bar hidden.
- **Media & Graph:** Viewing an image/PDF/drawing (`currentMedia`) or the Graph (`showGraph`) does **not** activate `.reading-chromeless`.
- **Scroll position preservation:** Switching from chromeless Preview → Edit → Preview preserves scroll position via the existing `_restoreNoteScroll()` flow.
- **Light & dark themes:** Floating bar, popover, and Zen exit pill use only existing CSS variables (`--bg-secondary`, `--bg-tertiary`, `--bg-hover`, `--border-primary`, `--text-primary`, `--text-secondary`, `--accent-primary`) and look crisp in both light and dark themes.
- **Existing tests:** Run `npm test` (and `npm run check:frontend` if applicable) to confirm no regressions in editor, Live Preview, locales, saves, navigation, or themes.
