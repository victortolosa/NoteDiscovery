// NoteDiscovery Frontend Application

// Configuration constants
const CONFIG = {
    AUTOSAVE_DELAY: 1000,              // ms - Fallback only; runtime value lives on this.autosaveDelayMs (hydrated from /api/config). Used by autoSave() and _drawingScheduleAutosave().
    DEFAULT_THEME: 'light',            // Fallback only; runtime value lives on this.defaultTheme (hydrated from /api/config). Used by initTheme() when localStorage has no saved preference.
    UPLOAD_MAX_NOTE_MB: 10,            // MB - Fallback only; runtime value lives on this.uploadMaxNoteMb (hydrated from /api/config). Used by importMarkdownFile() to cap drag-drop .md imports.
    /** Must match drawingRedraw() fill and eraser stroke color (opaque “whiteboard”). */
    DRAWING_BACKGROUND: '#ffffff',
    /**
     * Drawing document size (intrinsic resolution). Pointer events, ops and the saved
     * PNG all live in this fixed space; the display canvas may render smaller.
     */
    DRAWING_DEFAULT_DOC_W: 1200,
    DRAWING_DEFAULT_DOC_H: 800,
    /** Hard bounds applied when (re)loading or creating a drawing. */
    DRAWING_MIN_DOC_DIM: 64,
    DRAWING_MAX_DOC_DIM: 4096,
    SEARCH_DEBOUNCE_DELAY: 500,        // ms - Delay before running note search while typing
    SEARCH_MIN_QUERY_LENGTH: 2,        // Shorter queries show the folder tree instead of searching
    SHARE_SLUG_MIN_LENGTH: 3,          // Mirrors SLUG_MIN_LENGTH in backend/share.py
    SHARE_SLUG_MAX_LENGTH: 64,         // Mirrors SLUG_MAX_LENGTH in backend/share.py
    SHARE_SLUG_WORDS: 4,               // Words pulled from a note when suggesting a link name
    SHARE_SLUG_CHECK_DEBOUNCE: 300,    // ms - Delay before asking the server whether a name is free
    SAVE_INDICATOR_DURATION: 2000,     // ms - How long to show "saved" indicator
    SCROLL_SYNC_DELAY: 50,             // ms - Delay to prevent scroll sync interference
    SCROLL_SYNC_MAX_RETRIES: 10,       // Maximum attempts to find editor/preview elements
    SCROLL_SYNC_RETRY_INTERVAL: 100,   // ms - Time between setupScrollSync retries
    MAX_UNDO_HISTORY: 50,              // Maximum number of undo steps to keep
    DEFAULT_SIDEBAR_WIDTH: 256,        // px - Default sidebar width (w-64 in Tailwind)
    TOAST_MAX_VISIBLE: 4,              // Max stacked toasts; oldest dropped when exceeded
    TOAST_DURATION_ERROR_MS: 7000,
    TOAST_DURATION_WARNING_MS: 5500,
    TOAST_DURATION_INFO_MS: 4500,
    TOAST_DURATION_SUCCESS_MS: 3500,
};

/** Heroicons outline "share" (same d= as shared-note icon in the file tree) */
const SHARE_ICON_PATH = 'M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z';

// Accent colors for homepage folder icon tiles (picked deterministically per folder)
const FOLDER_COLOR_PALETTE = [
    { fg: '#60a5fa', bg: 'rgba(96, 165, 250, 0.10)' },   // blue
    { fg: '#4ade80', bg: 'rgba(74, 222, 128, 0.10)' },   // green
    { fg: '#c084fc', bg: 'rgba(192, 132, 252, 0.10)' },  // purple
    { fg: '#fbbf24', bg: 'rgba(251, 191, 36, 0.10)' },   // amber
    { fg: '#2dd4bf', bg: 'rgba(45, 212, 191, 0.10)' },   // teal
    { fg: '#f87171', bg: 'rgba(248, 113, 113, 0.10)' },  // red
    { fg: '#f472b6', bg: 'rgba(244, 114, 182, 0.10)' },  // pink
    { fg: '#818cf8', bg: 'rgba(129, 140, 248, 0.10)' },  // indigo
];

/**
 * Latin letters that Unicode decomposition cannot reduce to an ASCII base letter.
 * Accents come off "ó" and "ż" on their own, but "ł" and "ß" are indivisible, so
 * without this they read as punctuation: "żółty" would become "zo-ty".
 */
const SLUG_TRANSLITERATIONS = {
    'ł': 'l', 'ø': 'o', 'ß': 'ss', 'đ': 'd', 'ð': 'd', 'þ': 'th',
    'æ': 'ae', 'œ': 'oe', 'ħ': 'h', 'ı': 'i', 'ŧ': 't',
};
const SLUG_TRANSLITERATION_RE = new RegExp(`[${Object.keys(SLUG_TRANSLITERATIONS).join('')}]`, 'gi');

// localStorage settings configuration - centralized definition of all persisted settings
const LOCAL_SETTINGS = {
    // Boolean settings
    syntaxHighlightEnabled: { key: 'syntaxHighlightEnabled', type: 'boolean', default: false },
    readableLineLength: { key: 'readableLineLength', type: 'boolean', default: true },
    favoritesExpanded: { key: 'favoritesExpanded', type: 'boolean', default: true },
    tagsExpanded: { key: 'tagsExpanded', type: 'boolean', default: false },
    hideUnderscoreFolders: { key: 'hideUnderscoreFolders', type: 'boolean', default: false },
    tabInsertsTab: { key: 'tabInsertsTab', type: 'boolean', default: false },
    sidebarPanelCollapsed: { key: 'sidebarPanelCollapsed', type: 'boolean', default: false },
    autoFillNoteTitle: { key: 'autoFillNoteTitle', type: 'boolean', default: false },
    // Landmark-anchored editor/preview scroll sync. Off by default: percentage sync
    // is cheaper and adequate for plain prose, while anchoring earns its cost on
    // notes with images, tables or code blocks.
    smartScrollSync: { key: 'smartScrollSync', type: 'boolean', default: false },
    // String settings
    sortMode: { key: 'sortMode', type: 'string', default: 'a-z' },
    newButtonAction: {
        key: 'newButtonAction', type: 'string', default: 'chooser',
        valid: ['chooser', 'note', 'folder', 'template', 'drawing']
    },
    lastUsedTemplate: { key: 'lastUsedTemplate', type: 'string', default: '' },
    editorMode: {
        key: 'editorMode', type: 'string', default: 'classic',
        valid: ['classic', 'live-preview']
    },
    // Number settings with validation
    sidebarWidth: { key: 'sidebarWidth', type: 'number', default: CONFIG.DEFAULT_SIDEBAR_WIDTH, min: 200, max: 600 },
    editorWidth: { key: 'editorWidth', type: 'number', default: 50, min: 20, max: 80 },
    // String settings with validation
    viewMode: { key: 'viewMode', type: 'string', default: 'split', valid: ['edit', 'split', 'preview'] },
    // Homepage layout. Cards stay the default so existing vaults look unchanged.
    homepageView: { key: 'homepageView', type: 'string', default: 'cards', valid: ['cards', 'list'] },
    // JSON settings
    favorites: { key: 'noteFavorites', type: 'json', default: [] },
    // Font size scale (1 = 100%)
    fontSizeScale: { key: 'fontSizeScale', type: 'number', default: 1, min: 0.75, max: 1.5 },
};

// Centralized error handling
const ErrorHandler = {
    /**
     * Handle errors consistently across the app
     * @param {string} operation - The operation that failed (e.g., "load notes", "save note")
     * @param {Error} error - The error object
     * @param {boolean} notify - Whether to show a toast (listens on notediscovery:toast)
     */
    handle(operation, error, notify = true) {
        console.error(`Failed to ${operation}:`, error);
        if (notify) {
            const message = `Failed to ${operation}. Please try again.`;
            window.dispatchEvent(new CustomEvent('notediscovery:toast', {
                detail: { message, type: 'error' }
            }));
        }
    }
};

/**
 * Encode one vault-relative path for a URL.
 * Each segment is encoded on its own so a `#` stays in the path. Left raw, the
 * browser treats it as a fragment and the request hits a different note.
 */
function encodeVaultPath(path) {
    if (!path) return '';
    return String(path).split('/').map((segment) => encodeURIComponent(segment)).join('/');
}

/**
 * Centralized filename validation
 * Supports Unicode characters (international text) but blocks dangerous filesystem characters.
 * Does NOT silently modify filenames - validates and returns status.
 */
const FilenameValidator = {
    // Characters that are forbidden in filenames across Windows/macOS/Linux,
    // plus `#`. A hash is legal on disk, but in this app it starts a heading
    // link (`[[Note#heading]]`) and, unencoded, it is a URL fragment.
    // Windows: \ / : * ? " < > |
    // macOS: / :
    // Linux: / \0
    // Common set to block (including control characters)
    FORBIDDEN_CHARS: /[\\/:*?"<>|#\x00-\x1f]/,
    
    // For display purposes - human readable list
    FORBIDDEN_CHARS_DISPLAY: '\\ / : * ? " < > | #',
    
    /**
     * Validate a filename (single segment, no path separators)
     * @param {string} name - The filename to validate
     * @returns {{ valid: boolean, error?: string, sanitized?: string }}
     */
    validateFilename(name) {
        if (!name || typeof name !== 'string') {
            return { valid: false, error: 'empty' };
        }

        const trimmed = name.trim();
        if (!trimmed) {
            return { valid: false, error: 'empty' };
        }

        // Check for forbidden characters
        if (this.FORBIDDEN_CHARS.test(trimmed)) {
            return {
                valid: false,
                error: 'forbidden_chars',
                forbiddenChars: this.FORBIDDEN_CHARS_DISPLAY
            };
        }

        // Check for reserved Windows names (case-insensitive)
        const reservedNames = /^(CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(\.|$)/i;
        if (reservedNames.test(trimmed)) {
            return { valid: false, error: 'reserved_name' };
        }

        // Check for names starting/ending with dots or spaces (problematic on some systems)
        if (trimmed.startsWith('.') && trimmed.length === 1) {
            return { valid: false, error: 'invalid_dot' };
        }
        if (trimmed.endsWith('.') || trimmed.endsWith(' ')) {
            return { valid: false, error: 'trailing_dot_space' };
        }

        return { valid: true, sanitized: trimmed };
    },

    /**
     * Validate a path (may contain forward slashes for folder separators)
     * @param {string} path - The path to validate
     * @returns {{ valid: boolean, error?: string, sanitized?: string }}
     */
    validatePath(path) {
        if (!path || typeof path !== 'string') {
            return { valid: false, error: 'empty' };
        }

        const trimmed = path.trim();
        if (!trimmed) {
            return { valid: false, error: 'empty' };
        }

        // Split by forward slash and validate each segment
        const segments = trimmed.split('/').filter(s => s.length > 0);
        if (segments.length === 0) {
            return { valid: false, error: 'empty' };
        }

        for (const segment of segments) {
            const result = this.validateFilename(segment);
            if (!result.valid) {
                return result;
            }
        }

        // Rebuild path without empty segments
        return { valid: true, sanitized: segments.join('/') };
    }
};

/** Max leading spaces Shift+Tab removes per line when matching one “tab indent” vs \t inserts. */
const EDITOR_TAB_OUTDENT_MAX_SPACES = 4;

const MEDIA_FORMATS_DISPLAY = 'JPG, PNG, GIF, WebP, MP3, MP4, PDF, MD';

/** GFM task item as (everything up to `[`)(state). Literal spaces around the
 *  brackets, not \s, because that is what marked requires; the leading chain covers
 *  containers opened on the same line, e.g. `- > - [ ] x`, which marked does render.
 *  Missing a task marked renders is the one unsafe direction: see _scanTaskLines. */
const TASK_ITEM_RE = /^(\s*(?:(?:[-*+]|\d{1,9}[.)]) +|>\s*)*(?:[-*+]|\d{1,9}[.)]) +\[)([ xX])(?=\] )/;

function editorIndentRemoveLen(lineSegment) {
    if (!lineSegment || lineSegment.length === 0) return 0;
    if (lineSegment.charCodeAt(0) === 9 /* \t */) return 1;
    let i = 0;
    const max = Math.min(EDITOR_TAB_OUTDENT_MAX_SPACES, lineSegment.length);
    while (i < max && lineSegment[i] === ' ') i++;
    return i;
}

function editorOutdentChunk(chunk) {
    if (chunk.length === 0) return { newChunk: chunk, changed: false };
    const lines = chunk.split('\n');
    const newLines = lines.map((line) => {
        const n = editorIndentRemoveLen(line);
        return n > 0 ? line.slice(n) : line;
    });
    const newChunk = newLines.join('\n');
    return { newChunk, changed: newChunk !== chunk };
}

function editorRemovedBeforeInChunk(chunk, rel) {
    const target = Math.min(Math.max(rel, 0), chunk.length);
    let off = 0;
    let removed = 0;
    while (off < chunk.length && off < target) {
        const nl = chunk.indexOf('\n', off);
        const lineEnd = nl === -1 ? chunk.length : nl;
        const lineSlice = chunk.slice(off, lineEnd);
        const n = editorIndentRemoveLen(lineSlice);
        if (target >= lineEnd) {
            removed += n;
            if (nl === -1) break;
            off = lineEnd + 1;
        } else {
            const col = target - off;
            removed += Math.min(col, n);
            break;
        }
    }
    return removed;
}

function editorMapCaretAfterOutdent(chunk, newChunk, rel) {
    const r = Math.max(0, rel);
    if (r >= chunk.length) return newChunk.length;
    return r - editorRemovedBeforeInChunk(chunk, r);
}

/**
 * Shift+Tab outdent while “tab inserts tab” is enabled: remove one leading \t or up to 4 spaces per affected line.
 * @returns {{ changed: boolean, text: string, selStart: number, selEnd: number }}
 */
function applyEditorOutdent(text, selStart, selEnd) {
    const a = Math.min(selStart, selEnd);
    const b = Math.max(selStart, selEnd);
    const blockStart = text.lastIndexOf('\n', Math.max(0, a - 1)) + 1;
    const ref = b > a ? b - 1 : a;
    let blockEnd = text.indexOf('\n', ref);
    if (blockEnd === -1) blockEnd = text.length;

    const chunk = text.slice(blockStart, blockEnd);
    const { newChunk, changed } = editorOutdentChunk(chunk);
    if (!changed) {
        return { changed: false, text, selStart, selEnd };
    }

    const newText = text.slice(0, blockStart) + newChunk + text.slice(blockEnd);
    const anchorRel = a - blockStart;
    const focusRel = b - blockStart;
    const newA = blockStart + editorMapCaretAfterOutdent(chunk, newChunk, anchorRel);
    const newB = blockStart + editorMapCaretAfterOutdent(chunk, newChunk, focusRel);

    return {
        changed: true,
        text: newText,
        selStart: Math.min(newA, newB),
        selEnd: Math.max(newA, newB),
    };
}

function noteApp() {
    return {
        // App state
        appName: 'NoteDiscovery',
        appVersion: '0.0.0',
        authEnabled: false,
        demoMode: false,
        alreadyDonated: false,
        autosaveDelayMs: CONFIG.AUTOSAVE_DELAY,  // hydrated from /api/config in loadConfig()
        _themeRequestId: 0,
        defaultTheme: CONFIG.DEFAULT_THEME,      // hydrated from /api/config in loadConfig()
        uploadMaxNoteMb: CONFIG.UPLOAD_MAX_NOTE_MB, // hydrated from /api/config in loadConfig()
        // Optional public origin for share links; empty keeps window.location.origin.
        sharePublicOrigin: '',
        notes: [],

        // True while /api/notes is in flight. Drives the "Loading your vault…"
        // placeholder + the delayed overlay (notesLoadingShowOverlay).
        notesLoading: true,
        notesLoadingShowOverlay: false,
        _notesLoadingOverlayTimer: null,

        currentNote: '',
        currentNoteName: '',
        noteContent: '',
        editorMode: 'classic',
        livePreviewAvailable: false,
        livePreviewAvailabilityChecked: false,
        livePreviewLoading: false,
        livePreviewError: '',
        _livePreviewEditor: null,
        _livePreviewDocumentPath: '',
        _livePreviewModulePromise: null,
        _livePreviewScrollUnsubscribe: null,
        viewMode: 'split', // 'edit', 'split', 'preview'
        searchQuery: '',

        // Graph state (separate overlay, doesn't affect viewMode)
        showGraph: false,
        graphInstance: null,
        graphLoaded: false,
        graphData: null,
        searchResults: [],
        currentSearchHighlight: '', // Track current highlighted search term
        currentMatchIndex: 0, // Current match being viewed
        totalMatches: 0, // Total number of matches in the note
        isSaving: false,
        _savePromise: null,
        _noteMutation: false,
        _noteSession: 0,
        _noteNavigationId: 0,
        _noteBaseHash: null,
        _staleServerHash: null,
        lastSaved: false,
        linkCopied: false,
        zenMode: false,
        _zenForcedFromSplit: false,
        isMobileViewport: typeof window !== 'undefined' ? window.innerWidth <= 768 : false,
        readingControlsVisible: false,
        _readingControlsScrollTop: 0,
        // Hides only the .sidebar-panel content (files / search / tags / outline / etc.) while
        // keeping the icon rail visible — a lighter "focus mode" than zenMode. Persisted via
        // LOCAL_SETTINGS so it survives reload; hydrated by loadLocalSettings() at app init,
        // which is why the initial value here matches the LOCAL_SETTINGS default.
        sidebarPanelCollapsed: false,
        previousViewMode: 'split',
        favorites: [],
        favoritesSet: new Set(), // For O(1) lookups
        favoritesExpanded: true,
        saveTimeout: null,
        staleContent: false,
        staleServerContent: '',
        _savedContent: '',
        _staleServerSignature: '',
        _staleCheckInFlight: false,
        _staleCheckInterval: null,

        // Tab bar — horizontal tabs for open notes (persisted to localStorage)
        openTabs: JSON.parse(localStorage.getItem('openTabs') || '[]'),
        _maxTabs: 20,
        _dragTabIndex: null,
        _dragTabTarget: null,

        // Note lookup maps for O(1) wikilink resolution (built on loadNotes)
        _noteLookup: {
            byPath: new Map(),           // path -> true
            byPathLower: new Map(),      // path.toLowerCase() -> true
            byName: new Map(),           // name (without .md) -> true
            byNameLower: new Map(),      // name.toLowerCase() -> true
            byEndPath: new Map(),        // '/filename' and '/filename.md' -> true
        },

        // Media lookup map for O(1) media wikilink resolution (built on loadNotes)
        // Maps media filename (case-insensitive) -> full path
        _mediaLookup: new Map(),

        // Prefetch cache — maps notePath -> { data, timestamp, signature } for near-instant note loads
        _noteCache: new Map(),
        _prefetchTimeout: null,
        _prefetchController: null,
        _maxNoteCacheEntries: 75,

        // Preview rendering debounce
        _previewDebounceTimeout: null,
        _lastRenderedContent: '',
        _lastRenderedNote: '',
        _cachedRenderedHTML: '',
        _mathDebounceTimeout: null,
        _mermaidDebounceTimeout: null,
        _mathJaxPromise: null,

        // Theme state
        currentTheme: 'light',
        availableThemes: [],

        // Locale/i18n state
        currentLocale: localStorage.getItem('locale') || 'en-US',
        availableLocales: [],
        // Translations loaded from backend (preloaded before Alpine init via window.__preloadedTranslations)
        translations: window.__preloadedTranslations || {},

        // Syntax highlighting
        syntaxHighlightEnabled: false,
        syntaxHighlightTimeout: null,

        // Readable line length (preview max-width)
        readableLineLength: true,

        // Hide underscore-prefixed folders (_attachments, _templates) from sidebar
        // Read synchronously to prevent flash on initial render
        hideUnderscoreFolders: localStorage.getItem('hideUnderscoreFolders') === 'true',

        // Starred folders — shown first in the folder grid view and in the sidebar
        starredFolders: JSON.parse(localStorage.getItem('starredFolders') || '[]'),
        starredFoldersExpanded: localStorage.getItem('starredFoldersExpanded') !== 'false',

        // Tab key inserts tab character instead of changing focus
        tabInsertsTab: localStorage.getItem('tabInsertsTab') === 'true',

        // Note sorting mode (a-z, z-a, newest, oldest, largest, smallest)
        sortMode: localStorage.getItem('sortMode') || 'a-z',

        // Icon rail / panel state
        activePanel: 'files', // 'files', 'search', 'tags', 'outline', 'backlinks', 'shared', 'settings'

        // FILES panel sub-tab: 'all' (tree view) or 'recent' (sorted by modified)
        filesTab: localStorage.getItem('filesTab') || 'all',
        _recentNotesCache: { notesRef: null, hideUnderscoreFolders: null, locale: null, value: [] },

        // Folder state
        folderTree: [],
        allFolders: [],
        expandedFolders: new Set(),
        dragOverFolder: null,  // Track which folder is being hovered during drag

        // Tags state
        allTags: {},
        selectedTags: [],
        tagsExpanded: false,
        tagReloadTimeout: null, // For debouncing tag reloads

        // Search state
        searchDebounceTimeout: null,
        isSearching: false,

        // Outline (TOC) state
        outline: [], // [{level: 1, text: 'Heading', slug: 'heading'}, ...]
        stickyHeading: null,
        stickySubHeading: null,
        _stickyHeadingFrame: null,

        // Backlinks state
        backlinks: [], // [{path: 'note.md', name: 'Note', references: [{line_number: 5, context: '...', type: 'wikilink'}]}]

        // Scroll sync state
        isScrolling: false,

        // Unified drag state for notes, folders, and media
        draggedItem: null,  // { path: string, type: 'note' | 'folder' | 'image' | 'audio' | 'video' | 'document' }
        dropTarget: null,   // 'editor' | 'folder' | null
        externalDragActive: false,  // true while OS files (not sidebar items) are being dragged over the editor
        
        // Undo/Redo history
        undoHistory: [],
        redoHistory: [],
        maxHistorySize: CONFIG.MAX_UNDO_HISTORY,
        isUndoRedo: false,
        hasPendingHistoryChanges: false,

        // Per-note editor scroll position, keyed by note path. Captured when leaving a note in
        // loadNote() and restored when returning to the same note in the same session. Stays
        // in memory only — cleared on page reload, intentionally (matches typical editor UX).
        noteScrollPositions: {},

        // Stats plugin state
        statsPluginEnabled: false,
        noteStats: null,
        statsExpanded: false,

        // Note metadata (frontmatter) state
        noteMetadata: null,
        metadataExpanded: false,
        _lastFrontmatter: null, // Cache to avoid re-parsing unchanged frontmatter

        // Sidebar resize state
        sidebarWidth: CONFIG.DEFAULT_SIDEBAR_WIDTH,
        isResizing: false,

        // Mobile sidebar state
        mobileSidebarOpen: false,

        // Split view resize state
        editorWidth: 50, // percentage
        isResizingSplit: false,

        // Dropdown state
        showNewDropdown: false,
        dropdownTargetFolder: null, // Folder context for "New" dropdown ('' = root, null = not set)
        dropdownPosition: { top: 0, left: 0 }, // Position for contextual dropdown

        // Template state
        showTemplateModal: false,
        availableTemplates: [],
        _hasCustomShortcutsTemplate: false,
        selectedTemplate: '',
        newTemplateNoteName: '',
        templateSearch: '',
        templateDropdownOpen: false,
        templateHighlightedIndex: -1,
        customShortcuts: {},
        newButtonAction: 'chooser',
        autoFillNoteTitle: false,
        smartScrollSync: false,
        lastUsedTemplate: '',

        // New note / folder name modal (replaces window.prompt)
        showCreateNameModal: false,
        createNameModalKind: 'note',
        createNameModalTargetFolder: '',
        createNameModalInput: '',

        // Rename folder modal (replaces window.prompt)
        showRenameFolderModal: false,
        renameFolderPath: '',
        renameFolderOldName: '',
        renameFolderInput: '',

        // Generic confirm dialog (replaces window.confirm)
        showConfirmModal: false,
        confirmModalTitle: '',
        confirmModalMessage: '',
        confirmModalDanger: true,
        confirmModalConfirmLabel: '',
        confirmModalCancelLabel: '',
        _confirmModalResolve: null,

        // Share state
        showShareModal: false,
        shareInfo: null,
        shareLoading: false,
        loadingNote: false,    // covers note-to-note transitions
        loadingInitial: true,  // covers initial app load until data is ready
        showShareQR: false,
        shareLinkCopied: false,
        shareUseRandomLink: true,   // Off hands the link name to the user
        shareSlug: '',              // Just the last URL segment, without /share/
        shareSlugState: '',         // '' while unknown, 'ok', or a rejection reason code
        _shareSlugCheckTid: null,
        _shareResetTid: null,
        _sharedNotePaths: new Set(),  // O(1) lookup for shared note indicators
        _sharedNotePathsList: [], // sorted paths, mirrors Set for reactive sidebar panel

        // MD file upload state
        uploadDragActive: false,
        uploadDragCounter: 0,
        showUploadModal: false,
        uploadQueue: [],        // [{ filename, path, content, conflict, resolution }]
        uploadInProgress: false,

        // Quick Switcher state (Ctrl/Cmd+K)
        showQuickSwitcher: false,
        quickSwitcherQuery: '',
        quickSwitcherIndex: 0,
        quickSwitcherResults: [],
        linkInsertCursorPos: null,  // cursor pos snapshot for Shift+Enter wikilink insert

        // Non-blocking notifications (replaces window.alert)
        toasts: [],
        _toastIdSeq: 0,

        // Homepage state
        selectedHomepageFolder: '',
        _homepageCache: {
            folderPath: null,
            notes: null,
            folders: null,
            breadcrumb: null
        },

        // Homepage constants
        HOMEPAGE_MAX_NOTES: 50,
        // Read before init() so the first paint matches the saved layout.
        homepageView: localStorage.getItem('homepageView') === 'list' ? 'list' : 'cards',
        // Name filter for the current homepage folder. Separate from searchQuery,
        // which is the sidebar's full-text search.
        homepageNameQuery: '',
        
        // Computed-like helpers for homepage (cached for performance)
        homepageNotes() {
            // Return cached result if folder hasn't changed
            if (this._homepageCache.folderPath === this.selectedHomepageFolder && this._homepageCache.notes) {
                return this._homepageCache.notes;
            }

            if (!this.folderTree || typeof this.folderTree !== 'object') {
                return [];
            }

            const folderNode = this.getFolderNode(this.selectedHomepageFolder || '');
            const result = (folderNode && Array.isArray(folderNode.notes)) ? folderNode.notes : [];

            // Cache the result
            this._homepageCache.notes = result;
            this._homepageCache.folderPath = this.selectedHomepageFolder;

            return result;
        },

        homepageFolders() {
            // Return cached result if folder hasn't changed
            if (this._homepageCache.folderPath === this.selectedHomepageFolder && this._homepageCache.folders) {
                return this._homepageCache.folders;
            }

            if (!this.folderTree || typeof this.folderTree !== 'object') {
                return [];
            }

            // Get child folders
            let childFolders = [];
            if (!this.selectedHomepageFolder) {
                // Root level: all top-level folders
                childFolders = Object.entries(this.folderTree)
                    .filter(([key, folder]) => key !== '__root__' && (!this.hideUnderscoreFolders || !folder.name.startsWith('_')))
                    .map(([, folder]) => folder);
            } else {
                // Inside a folder: get its children
                const parentFolder = this.getFolderNode(this.selectedHomepageFolder);
                if (parentFolder && parentFolder.children) {
                    childFolders = Object.values(parentFolder.children)
                        .filter(folder => !this.hideUnderscoreFolders || !folder.name.startsWith('_'));
                }
            }

            // Map to simplified structure (note count already cached in folder node)
            const _starredSet = new Set(this.starredFolders);
            const result = childFolders
                .map(folder => ({
                    name: folder.name,
                    path: folder.path,
                    noteCount: folder.noteCount || 0,  // Use pre-calculated count
                    starred: _starredSet.has(folder.path),
                    color: this.folderColor(folder.path)
                }))
                .sort((a, b) => {
                    if (a.starred !== b.starred) return a.starred ? -1 : 1;
                    return a.name.toLowerCase().localeCompare(b.name.toLowerCase());
                });

            // Cache the result
            this._homepageCache.folders = result;
            this._homepageCache.folderPath = this.selectedHomepageFolder;

            return result;
        },

        // Deterministic accent color for a folder's icon tile, hashed from its
        // path so every folder keeps a stable color across renders and devices.
        folderColor(path) {
            let hash = 0;
            for (let i = 0; i < path.length; i++) {
                hash = (hash * 31 + path.charCodeAt(i)) >>> 0;
            }
            return FOLDER_COLOR_PALETTE[hash % FOLDER_COLOR_PALETTE.length];
        },

        homepageBreadcrumb() {
            // Return cached result if folder hasn't changed
            if (this._homepageCache.folderPath === this.selectedHomepageFolder && this._homepageCache.breadcrumb) {
                return this._homepageCache.breadcrumb;
            }

            const breadcrumb = [{ name: this.t('homepage.title'), path: '' }];

            if (this.selectedHomepageFolder) {
                const parts = this.selectedHomepageFolder.split('/').filter(Boolean);
                let currentPath = '';

                parts.forEach(part => {
                    currentPath = currentPath ? `${currentPath}/${part}` : part;
                    breadcrumb.push({ name: part, path: currentPath });
                });
            }

            // Cache the result
            this._homepageCache.breadcrumb = breadcrumb;
            this._homepageCache.folderPath = this.selectedHomepageFolder;

            return breadcrumb;
        },

        setHomepageView(mode) {
            if (mode !== 'cards' && mode !== 'list') return;
            if (mode === this.homepageView) return;
            this.homepageView = mode;
            localStorage.setItem('homepageView', mode);
        },

        homepageNameNeedle() {
            return (this.homepageNameQuery || '').trim().toLowerCase();
        },

        // Filter the current folder's notes or folders by name. An empty query
        // returns the cached source array so Alpine does not rebuild the grid.
        // Notes and folders keep separate cache entries: they share a folder, but
        // a hit for one must not satisfy the other.
        _filterHomepageByName(items, kind) {
            const needle = this.homepageNameNeedle();
            if (!needle) return items;
            const cacheKey = kind === 'notes' ? 'noteFilter' : 'folderFilter';
            const cache = this._homepageCache;
            const entry = cache[cacheKey];
            if (entry && entry.needle === needle && entry.source === items) {
                return entry.result;
            }
            const filtered = items.filter(item => (item.name || '').toLowerCase().includes(needle));
            cache[cacheKey] = { needle, source: items, result: filtered };
            return filtered;
        },

        homepageVisibleNotes() {
            return this._filterHomepageByName(this.homepageNotes(), 'notes');
        },

        homepageVisibleFolders() {
            return this._filterHomepageByName(this.homepageFolders(), 'folders');
        },
        
        // Helper: Format file size nicely
        formatSize(bytes) {
            if (!bytes) return '0 B';
            const k = 1024;
            const sizes = ['B', 'KB', 'MB', 'GB'];
            const i = Math.floor(Math.log(bytes) / Math.log(k));
            return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
        },

        // Helper: Format date using current locale
        formatDate(dateStr) {
            if (!dateStr) return '';
            const date = new Date(dateStr);
            if (isNaN(date.getTime())) return '';
            return date.toLocaleDateString(this.currentLocale, {
                year: 'numeric',
                month: 'short',
                day: 'numeric'
            });
        },

        getFolderNode(folderPath = '') {
            if (!this.folderTree || typeof this.folderTree !== 'object') {
                return null;
            }

            if (!folderPath) {
                return this.folderTree['__root__'] || { name: '', path: '', children: {}, notes: [], noteCount: 0 };
            }

            const parts = folderPath.split('/').filter(Boolean);
            let currentLevel = this.folderTree;
            let node = null;

            for (const part of parts) {
                if (!currentLevel[part]) {
                    return null;
                }
                node = currentLevel[part];
                currentLevel = node.children || {};
            }

            return node;
        },

        // Check if app is empty (no notes and no folders)
        get isAppEmpty() {
            const notesArray = Array.isArray(this.notes) ? this.notes : [];
            const foldersArray = Array.isArray(this.allFolders) ? this.allFolders : [];
            return notesArray.length === 0 && foldersArray.length === 0;
        },

        // True when viewing a note in chromeless full-bleed reading mode (mobile Preview or Reading Zen)
        get isChromelessReading() {
            return Boolean(
                this.currentNote &&
                !this.currentMedia &&
                !this.showGraph &&
                this.viewMode === 'preview' &&
                (this.isMobileViewport || this.zenMode)
            );
        },

        // Mermaid state cache
        lastMermaidTheme: null,

        // Media viewer state
        currentMedia: '',  // Path to current media file (kept as 'currentMedia' for compatibility)
        currentMediaType: 'image',  // 'image', 'audio', 'video', 'document', 'drawing'

        // Drawing canvas (drawing-*.png only) — ops are session-only until Save flattens to PNG.
        // Coordinates in drawingOps[] are stored in DOCUMENT space (drawingDocW × drawingDocH),
        // not display CSS pixels, so resizing the editor pane never moves strokes and exported
        // PNGs are byte-deterministic regardless of screen size or device pixel ratio.
        drawingTool: 'freehand',
        drawingColor: '#1a1a1a',
        drawingLineWidth: 4,
        drawingOps: [],
        /**
         * Intrinsic drawing dimensions (document px). Overwritten per-drawing by
         * createNewDrawing() or initDrawingViewer(); edit CONFIG to change the default.
         */
        drawingDocW: CONFIG.DRAWING_DEFAULT_DOC_W,
        drawingDocH: CONFIG.DRAWING_DEFAULT_DOC_H,
        drawingRedoStack: [],
        drawingDraft: null,
        drawingIsPointerDown: false,
        // Text tool — pending input state. The HTML overlay <input> binds to drawingTextValue
        // while drawingTextActive is true; on commit a 'text' op is pushed to drawingOps.
        drawingTextActive: false,
        drawingTextDocX: 0,         // commit position in DOC space
        drawingTextDocY: 0,
        drawingTextCssX: 0,         // overlay <input> position in CSS pixels (canvas-relative)
        drawingTextCssY: 0,
        drawingTextValue: '',
        drawingTextDocFontSize: 24, // font size in DOC pixels (auto-scales to display)
        /** True after the PNG from disk has been decoded into _drawingBaseImage; false after Clear. */
        drawingHasRasterFromFile: false,
        /** Prevents overlapping drawingSave() runs (Ctrl+S + autosave + fast retries). */
        _drawingSaveInFlight: false,
        /** If true, run drawingSave again after the current one finishes (coalesce). */
        _drawingSaveQueued: false,
        _drawingAutosaveTimeout: null,

        // DOM element cache (to avoid repeated querySelector calls)
        _domCache: {
            editor: null,
            previewContainer: null,
            previewContent: null
        },

        // Initialize app
        async init() {
            // Prevent double initialization (Alpine.js may call x-init twice in some cases)
            if (window.__noteapp_initialized) return;
            window.__noteapp_initialized = true;

            // Store global reference for native event handlers in x-html content
            window.$root = this;

            // ESC key to cancel drag operations
            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape' && this.draggedItem) {
                    this.cancelDrag();
                }
            });

            await this.loadConfig();
            await this.loadThemes();
            await this.initTheme();
            await this.loadAvailableLocales();
            // Translations are preloaded before Alpine starts (see index.html).
            // loadLocale() is only called when user changes language from settings
            await this.loadNotes();
            await this.loadSharedNotePaths();
            await this.loadTemplates();
            await this.loadCustomShortcuts();
            await this.checkStatsPlugin();
            await this.checkLivePreviewAvailability();
            this.loadLocalSettings();
            if (this.editorMode === 'live-preview' && !this.livePreviewAvailable) {
                this.editorMode = 'classic';
                this.livePreviewError = this.t('editor.live_preview_unavailable');
            }
            if (this.editorMode === 'live-preview' && this.viewMode === 'split') {
                this.viewMode = 'edit';
            }
            document.documentElement.style.setProperty('--font-scale', this.fontSizeScale);
            await this.loadFavorites(); // override localStorage cache with server state
            this.loadingInitial = false;

            // Parse URL and load specific note if provided
            this.loadItemFromURL();

            // Set initial homepage state ONLY if we're actually on the homepage
            if (window.location.pathname === '/') {
                window.history.replaceState({ homepageFolder: '' }, '', '/');
                document.title = this.appName;
            }

            // Listen for browser back/forward navigation
            window.addEventListener('popstate', async (e) => {
                if (e.state && e.state.notePath) {
                    // Navigating to a note
                    const searchQuery = e.state.searchQuery || '';
                    // false = don't update history. Back/forward has to hand
                    // focus back to the note surface the same way in-app
                    // navigation does, or the keyboard is left on the sidebar.
                    this.loadNote(e.state.notePath, false, searchQuery)
                        .then(() => this.focusNoteSurface());

                    // Update search box and trigger search if needed
                    if (searchQuery) {
                        this.searchQuery = searchQuery;
                        this.searchNotes();
                    } else {
                        this.searchQuery = '';
                        this.searchResults = [];
                        this.clearSearchHighlights();
                    }
                } else if (e.state && e.state.mediaPath) {
                    // Navigating to a media file
                    this.viewMedia(e.state.mediaPath, null, false);
                } else {
                    // Navigating back to homepage
                    if (!await this.flushNoteSave()) {
                        window.history.pushState({ notePath: this.currentNote }, '', '/' + encodeVaultPath(this.currentNote.replace(/\.md$/i, '')));
                        return;
                    }
                    this._noteNavigationId++;
                    this._noteSession++;
                    this.currentNote = '';
                    this.noteContent = '';
                    this.currentNoteName = '';
                    this.outline = [];
                    this.backlinks = [];
                    this.shareInfo = null; // Reset share info
                    document.title = this.appName;

                    // Restore homepage folder state if it was saved
                    if (e.state && e.state.homepageFolder !== undefined) {
                        this.selectedHomepageFolder = e.state.homepageFolder || '';
                    } else {
                        // No folder state in history, go to root
                        this.selectedHomepageFolder = '';
                    }

                    // Invalidate cache to force recalculation
                    this._homepageCache = {
                        folderPath: null,
                        notes: null,
                        folders: null,
                        breadcrumb: null
                    };

                    // Clear search
                    this.searchQuery = '';
                    this.searchResults = [];
                    this.clearSearchHighlights();
                }
            });

            // Cache DOM references after initial render
            this.$nextTick(() => {
                this.refreshDOMCache();
            });

            // Setup mobile view mode handler
            this.setupMobileViewMode();

            // Detect when another device has modified the currently open note
            document.addEventListener('visibilitychange', () => {
                if (document.visibilityState === 'visible' && this.currentNote) {
                    this.checkNoteStale();
                }
            });

            // Poll for external changes every 30 seconds while a note is open
            this._staleCheckInterval = setInterval(() => {
                if (this.currentNote && document.visibilityState === 'visible') {
                    this.checkNoteStale();
                }
            }, 30000);

            // Watch view mode changes and auto-save
            this.$watch('viewMode', (newValue) => {
                this.readingControlsVisible = false;
                this.saveViewMode();
                // Re-apply the saved scroll position to whichever pane just became visible.
                // x-show toggles display:none/block; an overflow:auto element resets its
                // scrollTop on that transition, so the previously-hidden pane lands at 0
                // unless we explicitly restore. $nextTick waits for Alpine to flush the
                // x-show change, the rAF then waits for layout so scrollHeight is valid.
                this.$nextTick(() => {
                    requestAnimationFrame(() => {
                        this._restoreNoteScroll();
                        this.scheduleStickyHeadingForScroll();
                        if (this.currentSearchHighlight) {
                            this.highlightSearchTerm(this.currentSearchHighlight, false);
                        }
                    });
                });
            });

            this.$watch('mobileSidebarOpen', (open) => {
                if (open) {
                    this.readingControlsVisible = false;
                }
            });

            this.$watch('editorMode', () => {
                this.syncEditorSurface();
            });

            // Watch for changes in note content to re-apply search highlights
            this.$watch('noteContent', (newContent) => {
                if (this._livePreviewEditor) {
                    const resetHistory = this._livePreviewDocumentPath !== this.currentNote;
                    this._livePreviewEditor.replaceDocument(newContent, { resetHistory });
                    this._livePreviewDocumentPath = this.currentNote;
                }
                if (this.currentSearchHighlight) {
                    // Re-apply highlights after content changes (with small delay for render)
                    this.$nextTick(() => {
                        setTimeout(() => {
                            // Don't focus editor during content changes (false)
                            this.highlightSearchTerm(this.currentSearchHighlight, false);
                        }, 50);
                    });
                }
            });

            this.$nextTick(() => {
                this.syncEditorSurface();
            });

            // Watch tags panel expanded state and save to localStorage
            this.$watch('tagsExpanded', () => {
                this.saveTagsExpanded();
            });

            // Watch favorites expanded state and save to localStorage
            this.$watch('favoritesExpanded', () => {
                this.saveFavoritesExpanded();
            });

            // Setup keyboard shortcuts (only once to prevent double triggers)
            if (!window.__noteapp_shortcuts_initialized) {
                window.__noteapp_shortcuts_initialized = true;
                window.addEventListener('keydown', (e) => {
                    // Use e.key (not e.code) for letter keys to support non-QWERTY keyboard layouts

                    // Ctrl/Cmd + S to save (drawing saves PNG; notes save markdown)
                    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
                        if (this.currentMedia && this.currentMediaType === 'drawing') {
                            e.preventDefault();
                            this.drawingSave();
                        } else {
                            e.preventDefault();
                            this.saveNote();
                        }
                    }

                    // Ctrl/Cmd + W to close active tab
                    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'w') {
                        e.preventDefault();
                        const idx = this.openTabs.findIndex(t => t.path === this.currentNote);
                        if (idx !== -1) this.closeTab(idx);
                        return;
                    }

                    // Ctrl+Tab / Ctrl+Shift+Tab to cycle tabs
                    if (e.ctrlKey && e.key === 'Tab') {
                        e.preventDefault();
                        if (this.openTabs.length <= 1) return;
                        const curIdx = this.openTabs.findIndex(t => t.path === this.currentNote);
                        if (curIdx === -1) return;
                        const next = e.shiftKey
                            ? (curIdx - 1 + this.openTabs.length) % this.openTabs.length
                            : (curIdx + 1) % this.openTabs.length;
                        this.switchTab(next);
                        return;
                    }

                    // Ctrl/Cmd + K for Quick Switcher (Shift+K falls through to insert-link in the editor)
                    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'k') {
                        e.preventDefault();
                        this.openQuickSwitcher();
                        return;
                    }

                    // Ctrl/Cmd + Alt/Option + N for new note
                    if ((e.ctrlKey || e.metaKey) && e.altKey && e.key.toLowerCase() === 'n') {
                        e.preventDefault();
                        this.createNote();
                    }

                    // Ctrl/Cmd + Alt/Option + F for new folder
                    if ((e.ctrlKey || e.metaKey) && e.altKey && e.key.toLowerCase() === 'f') {
                        e.preventDefault();
                        this.createFolder();
                    }

                    // Ctrl/Cmd + Z for undo (drawing vs note editor)
                    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'z') {
                        if (this._livePreviewEditor?.hasFocus()) {
                            return;
                        }
                        if (this.currentMedia && this.currentMediaType === 'drawing') {
                            e.preventDefault();
                            this.drawingUndo();
                        } else {
                            e.preventDefault();
                            this.undo();
                        }
                    }

                    // Ctrl/Cmd + Y OR Ctrl/Cmd+Shift+Z for redo
                    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
                        if (this._livePreviewEditor?.hasFocus()) {
                            return;
                        }
                        if (this.currentMedia && this.currentMediaType === 'drawing') {
                            e.preventDefault();
                            this.drawingRedo();
                        } else {
                            e.preventDefault();
                            this.redo();
                        }
                    }
                    if ((e.ctrlKey || e.metaKey) && e.shiftKey && !e.altKey && e.key.toLowerCase() === 'z') {
                        if (this._livePreviewEditor?.hasFocus()) {
                            return;
                        }
                        if (this.currentMedia && this.currentMediaType === 'drawing') {
                            e.preventDefault();
                            this.drawingRedo();
                        } else {
                            e.preventDefault();
                            this.redo();
                        }
                    }

                    // F3 for next search match
                    if (e.code === 'F3' && !e.shiftKey) {
                        e.preventDefault();
                        this.nextMatch();
                    }

                    // Shift + F3 for previous search match
                    if (e.code === 'F3' && e.shiftKey) {
                        e.preventDefault();
                        this.previousMatch();
                    }

                    // Ctrl/Cmd + Alt/Option + Z to toggle Zen mode.
                    // Global (fires regardless of focus) so users can enter/exit Zen without
                    // first clicking into the editor. Requires an open note; noop otherwise.
                    if ((e.ctrlKey || e.metaKey) && e.altKey && e.key.toLowerCase() === 'z') {
                        if (this.currentNote) {
                            e.preventDefault();
                            this.toggleZenMode();
                            return;
                        }
                    }

                    // View-mode shortcuts (global — fire regardless of focus):
                    //   Ctrl/Cmd + Alt/Option + 1  → Edit
                    //   Ctrl/Cmd + Alt/Option + 2  → Split  (falls back to Edit on mobile / Zen / Live Preview)
                    //   Ctrl/Cmd + Alt/Option + 3  → Preview
                    //   Ctrl/Cmd + Alt/Option + V  → Cycle Edit → Split → Preview → Edit (Edit ↔ Preview on mobile / Zen / Live Preview)
                    // Skipped when no note is open or while the graph overlay is showing.
                    // Uses e.code for digits so the physical top-row keys fire on AZERTY/QWERTZ
                    // layouts (where 1/2/3 need Shift) and to bypass Mac's Option+digit dead-key
                    // composer (Option+1 = ¡, etc.).
                    if ((e.ctrlKey || e.metaKey) && e.altKey && !e.shiftKey
                        && this.currentNote && !this.showGraph) {
                        const isMobile = window.innerWidth <= 768;
                        const twoPaneUnavailable = isMobile || this.zenMode || this.editorMode === 'live-preview';
                        let targetMode = null;
                        if (e.code === 'Digit1') {
                            targetMode = 'edit';
                        } else if (e.code === 'Digit2') {
                            targetMode = twoPaneUnavailable ? 'edit' : 'split';
                        } else if (e.code === 'Digit3') {
                            targetMode = 'preview';
                        } else if (e.key.toLowerCase() === 'v') {
                            if (twoPaneUnavailable) {
                                targetMode = this.viewMode === 'edit' ? 'preview' : 'edit';
                            } else {
                                const order = ['edit', 'split', 'preview'];
                                const currentIdx = order.indexOf(this.viewMode);
                                targetMode = order[(currentIdx + 1) % order.length];
                            }
                        }
                        if (targetMode !== null) {
                            e.preventDefault();
                            this.viewMode = targetMode;
                        }
                    }

                    // Only apply markdown shortcuts when editor is focused and a note is open
                    const isEditorFocused = document.activeElement?.id === 'note-editor'
                        || this._livePreviewEditor?.hasFocus();
                    if (isEditorFocused && this.currentNote) {
                        // Ctrl/Cmd + B for bold
                        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
                            e.preventDefault();
                            this.formatText('bold');
                        }

                        // Ctrl/Cmd + I for italic
                        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'i') {
                            e.preventDefault();
                            this.formatText('italic');
                        }

                        // Ctrl/Cmd + Shift + K for link (plain Cmd+K opens the Quick Switcher)
                        if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'k') {
                            e.preventDefault();
                            this.formatText('link');
                        }

                        // Ctrl/Cmd + Alt/Option + T for table
                        if ((e.ctrlKey || e.metaKey) && e.altKey && e.key.toLowerCase() === 't') {
                            e.preventDefault();
                            this.formatText('table');
                        }
                        // Ctrl/Cmd + Alt/Option + A to prettify/align table
                        if ((e.ctrlKey || e.metaKey) && e.altKey && e.key.toLowerCase() === 'a') {
                            e.preventDefault();
                            this.formatText('prettify-table');
                        }
                    }

                    // Escape to exit Zen mode (unless an overlay modal is handling Escape first)
                    if (e.key === 'Escape' && this.zenMode
                        && !this.showShareModal && !this.showQuickSwitcher
                        && !this.showConfirmModal && !this.showTemplateModal
                        && !this.showCreateNameModal && !this.showRenameFolderModal
                        && !this.showUploadModal) {
                        e.preventDefault();
                        this.toggleZenMode();
                    }
                });
            }

            // Note: setupScrollSync() is called when a note is loaded (see loadNote())

            // Listen for system theme changes
            if (window.matchMedia) {
                window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
                    if (this.currentTheme === 'system') {
                        this.applyTheme('system');
                    }
                });
            }

            // Listen for fullscreen changes (to sync zen mode state)
            document.addEventListener('fullscreenchange', () => {
                if (!document.fullscreenElement && this.zenMode) {
                    // User exited fullscreen manually, exit zen mode too
                    this.zenMode = false;
                    this.readingControlsVisible = false;
                    if (this._zenForcedFromSplit) {
                        this.viewMode = this.previousViewMode;
                        this._zenForcedFromSplit = false;
                    }
                }
            });

            // Toasts from ErrorHandler and code paths without Alpine `this`
            if (!window.__noteapp_toast_listener) {
                window.__noteapp_toast_listener = true;
                window.addEventListener('notediscovery:toast', (e) => {
                    const d = e.detail || {};
                    if (typeof d.message !== 'string' || !d.message) return;
                    this.toast(d.message, {
                        type: d.type || 'error',
                        durationMs: d.durationMs
                    });
                });
            }
        },

        // Load app configuration
        async loadConfig() {
            try {
                const response = await fetch('/api/config');
                const config = await response.json();
                this.appName = config.name;
                this.appVersion = config.version || '0.0.0';
                this.authEnabled = config.authentication?.enabled || false;
                this.demoMode = config.demoMode || false;
                this.alreadyDonated = config.alreadyDonated || false;
                // Server already clamps autosaveDelayMs to a sane range; we just sanity-check the type.
                if (Number.isFinite(config.autosaveDelayMs) && config.autosaveDelayMs > 0) {
                    this.autosaveDelayMs = config.autosaveDelayMs;
                }
                if (typeof config.defaultTheme === 'string' && config.defaultTheme) {
                    this.defaultTheme = config.defaultTheme;
                }
                if (Number.isFinite(config.uploadMaxNoteMb) && config.uploadMaxNoteMb > 0) {
                    this.uploadMaxNoteMb = config.uploadMaxNoteMb;
                }
                if (typeof config.sharePublicOrigin === 'string' && config.sharePublicOrigin) {
                    this.sharePublicOrigin = config.sharePublicOrigin;
                }
            } catch (error) {
                console.error('Failed to load config:', error);
            }
        },

        // Load available themes from backend
        async loadThemes() {
            try {
                const response = await fetch('/api/themes');
                const data = await response.json();

                // Use theme names directly from backend (already include emojis)
                this.availableThemes = data.themes;
            } catch (error) {
                console.error('Failed to load themes:', error);
                // Fallback to default themes
                this.availableThemes = [
                    { id: 'light', name: '🌞 Light' },
                    { id: 'dark', name: '🌙 Dark' }
                ];
            }
        },

        // The early stylesheet already chose a valid saved/configured theme.
        async initTheme() {
            const initial = document.getElementById('initial-theme');
            const themeId = initial?.dataset.theme || this.defaultTheme;
            await this.setTheme(themeId);
        },

        async setTheme(themeId) {
            const previousTheme = document.documentElement.getAttribute('data-theme') || this.defaultTheme;
            const requestId = this._themeRequestId + 1;
            const applied = await this.applyTheme(themeId);
            if (requestId !== this._themeRequestId) return;
            if (applied) {
                this.currentTheme = themeId;
                try { localStorage.setItem('noteDiscoveryTheme', themeId); } catch (e) { /* Storage unavailable. */ }
            } else {
                this.currentTheme = previousTheme;
            }
        },

        // Syntax highlighting toggle
        toggleSyntaxHighlight() {
            this.syntaxHighlightEnabled = !this.syntaxHighlightEnabled;
            localStorage.setItem('syntaxHighlightEnabled', this.syntaxHighlightEnabled);
            if (this.syntaxHighlightEnabled) {
                this.updateSyntaxHighlight();
            }
        },

        // Load all localStorage settings at once using centralized config
        loadLocalSettings() {
            for (const [prop, config] of Object.entries(LOCAL_SETTINGS)) {
                try {
                    const saved = localStorage.getItem(config.key);

                    if (saved === null) {
                        // Use default value if not set
                        this[prop] = config.default;
                    } else if (config.type === 'boolean') {
                        this[prop] = saved === 'true';
                    } else if (config.type === 'number') {
                        const num = parseFloat(saved);
                        // Validate range if specified
                        if (!isNaN(num) &&
                            (config.min === undefined || num >= config.min) &&
                            (config.max === undefined || num <= config.max)) {
                            this[prop] = num;
                        } else {
                            this[prop] = config.default;
                        }
                    } else if (config.type === 'string') {
                        // Validate against allowed values if specified
                        if (!config.valid || config.valid.includes(saved)) {
                            this[prop] = saved;
                        } else {
                            this[prop] = config.default;
                        }
                    } else if (config.type === 'json') {
                        this[prop] = JSON.parse(saved);
                    }
                } catch (error) {
                    console.error(`Error loading setting ${prop}:`, error);
                    this[prop] = config.default;
                }
            }

            // Special case: favorites also needs to update the Set for O(1) lookups
            this.favoritesSet = new Set(this.favorites);
        },

        async setEditorMode(mode) {
            if (!['classic', 'live-preview'].includes(mode)) return;
            if (mode === 'live-preview' && !this.livePreviewAvailable) return;

            if (this._livePreviewEditor) {
                this.noteContent = this._livePreviewEditor.getContent();
            }

            this.editorMode = mode;
            localStorage.setItem('editorMode', mode);
            if (mode === 'live-preview' && this.viewMode === 'split') {
                this.viewMode = 'edit';
            }
            await this.syncEditorSurface();

            // Each editor owns a separate history implementation. Returning to
            // Classic starts its history at the transferred CodeMirror source
            // instead of allowing undo to jump back across the mode boundary.
            if (mode === 'classic') {
                this.undoHistory = [{ content: this.noteContent, cursorPos: 0 }];
                this.redoHistory = [];
                this.hasPendingHistoryChanges = false;
            }
        },

        async syncEditorSurface() {
            if (this.editorMode !== 'live-preview') {
                if (this._livePreviewEditor) {
                    this.noteContent = this._livePreviewEditor.getContent();
                    this._livePreviewScrollUnsubscribe?.();
                    this._livePreviewScrollUnsubscribe = null;
                    this._livePreviewEditor.destroy();
                    this._livePreviewEditor = null;
                    this._livePreviewDocumentPath = '';
                    this.$nextTick(() => this.setupScrollSync());
                }
                this.livePreviewError = '';
                return;
            }

            await this.$nextTick();
            const parent = document.getElementById('live-preview-editor');
            if (!parent || this._livePreviewEditor || this.livePreviewLoading) return;

            this.livePreviewLoading = true;
            this.livePreviewError = '';

            try {
                if (!this._livePreviewModulePromise) {
                    this._livePreviewModulePromise = import('/static/dist/live-preview.js');
                }
                const { createLivePreviewEditor } = await this._livePreviewModulePromise;

                // The mode may have changed while the editor bundle was loading.
                if (this.editorMode !== 'live-preview') return;

                this._livePreviewEditor = createLivePreviewEditor({
                    parent,
                    content: this.noteContent,
                    labels: {
                        taskComplete: this.t('editor.live_preview_task_complete'),
                        taskIncomplete: this.t('editor.live_preview_task_incomplete'),
                    },
                    onSourceCommand: (command, context) => (
                        this.runLivePreviewSourceCommand(command, context)
                    ),
                    onOpenLink: (href) => this.openEditorLink(href),
                    onChange: (content) => {
                        this.noteContent = content;
                        this.autoSave({ recordHistory: false });
                    },
                });
                this._livePreviewDocumentPath = this.currentNote;
                this.setupScrollSync();
                requestAnimationFrame(() => this._restoreNoteScroll());
                if (this.currentSearchHighlight) {
                    this.highlightSearchTerm(this.currentSearchHighlight, false);
                }
            } catch (error) {
                this._livePreviewModulePromise = null;
                await this.checkLivePreviewAvailability();
                this.livePreviewError = this.livePreviewAvailable
                    ? this.t('editor.live_preview_load_error')
                    : this.t('editor.live_preview_unavailable');
                ErrorHandler.handle('load Live Preview editor', error, false);
            } finally {
                this.livePreviewLoading = false;
            }
        },

        async retryLivePreview() {
            if (this.livePreviewLoading || this.editorMode !== 'live-preview') return;
            document.getElementById('live-preview-editor')?.replaceChildren();
            this._livePreviewModulePromise = null;
            this.livePreviewError = '';
            await this.syncEditorSurface();
        },

        async checkLivePreviewAvailability() {
            try {
                const response = await fetch('/static/dist/live-preview.js', {
                    method: 'HEAD',
                    cache: 'no-store',
                });
                this.livePreviewAvailable = response.ok;
            } catch (_) {
                this.livePreviewAvailable = false;
            } finally {
                this.livePreviewAvailabilityChecked = true;
            }
        },

        replaceLivePreviewDocument(content, { resetHistory = false } = {}) {
            if (!this._livePreviewEditor) return;
            this._livePreviewEditor.replaceDocument(content, { resetHistory });
            this._livePreviewDocumentPath = this.currentNote;
        },

        replaceEditorRange(change) {
            if (this.editorMode === 'live-preview' && this._livePreviewEditor) {
                this._livePreviewEditor.replaceRange(change);
                return true;
            }
            return false;
        },

        runLivePreviewSourceCommand(command, context) {
            if (typeof EditorCommands === 'undefined') return { changed: false };
            if (command === 'tab') {
                return EditorCommands.indent(
                    context.content,
                    context.selection,
                    context.shiftKey,
                    this.tabInsertsTab
                );
            }
            if (command === 'toggleTask') {
                return EditorCommands.toggleTask(context.content, context.selection);
            }
            if (command === 'enter' && typeof EditorMarkdownContinue !== 'undefined') {
                const result = EditorMarkdownContinue.tryEnter(
                    context.content,
                    context.selection.from,
                    context.selection.to,
                    {
                        key: 'Enter',
                        defaultPrevented: false,
                        isComposing: false,
                        shiftKey: false,
                        ctrlKey: false,
                        metaKey: false,
                        altKey: false,
                    }
                );
                if (!result.handled) return { changed: false };
                return EditorCommands.fromFullText(
                    context.content,
                    result.text,
                    { from: result.cursor, to: result.cursor }
                );
            }
            return { changed: false };
        },

        // Readable line length toggle (for preview max-width)
        toggleReadableLineLength() {
            this.readableLineLength = !this.readableLineLength;
            localStorage.setItem('readableLineLength', this.readableLineLength);
            // Preview max-width changes reflow every heading, so the signpost's
            // cached offsets are stale until recomputed.
            this.scheduleStickyHeadingForScroll();
        },

        // Note font size controls
        increaseFontSize() {
            this.fontSizeScale = Math.min(1.5, parseFloat((this.fontSizeScale + 0.125).toFixed(3)));
            localStorage.setItem('fontSizeScale', this.fontSizeScale);
            document.documentElement.style.setProperty('--font-scale', this.fontSizeScale);
            this.scheduleStickyHeadingForScroll();
        },

        decreaseFontSize() {
            this.fontSizeScale = Math.max(0.75, parseFloat((this.fontSizeScale - 0.125).toFixed(3)));
            localStorage.setItem('fontSizeScale', this.fontSizeScale);
            document.documentElement.style.setProperty('--font-scale', this.fontSizeScale);
            this.scheduleStickyHeadingForScroll();
        },

        // Hide underscore folders toggle (hides _attachments, _templates, etc. from sidebar, folder view, and search)
        toggleHideUnderscoreFolders() {
            this.hideUnderscoreFolders = !this.hideUnderscoreFolders;
            localStorage.setItem('hideUnderscoreFolders', this.hideUnderscoreFolders);
            // Bust the homepage cache so folder view re-filters immediately
            this._homepageCache = { folderPath: null, notes: null, folders: null, breadcrumb: null };
        },

        // Tab inserts tab toggle (Tab key inserts tab character instead of changing focus)
        toggleTabInsertsTab() {
            this.tabInsertsTab = !this.tabInsertsTab;
            localStorage.setItem('tabInsertsTab', this.tabInsertsTab);
        },

        // Hide / show only the sidebar PANEL (files, search, outline, etc.); the icon rail
        // stays put so users can still switch panels with one click after re-expanding.
        // Width is animated via CSS; sidebarWidth itself is intentionally NOT touched, so a
        // user's custom drag-resized width is restored automatically on expand.
        toggleSidebarPanel() {
            this.sidebarPanelCollapsed = !this.sidebarPanelCollapsed;
            localStorage.setItem('sidebarPanelCollapsed', this.sidebarPanelCollapsed);
        },

        // Switch the active sidebar panel (Files / Search / Tags / Outline / Backlinks / Shared
        // / Settings) with smart toggle behaviour for the icon rail:
        //
        //   collapsed       + click any icon X  → expand + switch to X
        //   expanded, on Y  + click icon X      → switch to X (no collapse change)
        //   expanded, on X  + click icon X      → collapse (symmetric "click active to close")
        //
        // That third rule matches the VS Code / Cursor / JetBrains / Obsidian convention where
        // re-clicking the active sidebar icon hides the panel. Without it, the only way to
        // collapse would be the dedicated toggle button, which is fine but leaves an asymmetry.
        //
        // On mobile (≤768px) the desktop collapse is CSS-overridden, so the panel is always
        // visible; we deliberately skip toggling in that case so a one-off mobile tap doesn't
        // silently clear the user's persisted desktop preference.
        openSidebarPanel(panelName) {
            const isDesktop = window.innerWidth > 768;
            if (isDesktop && this.activePanel === panelName && !this.sidebarPanelCollapsed) {
                this.toggleSidebarPanel();
                return;
            }
            this.activePanel = panelName;
            if (isDesktop && this.sidebarPanelCollapsed) {
                this.toggleSidebarPanel();
            }
        },

        // Handle Tab key in editor (inserts tab if setting enabled; Shift+Tab outdents matching lines)
        handleTabKey(event) {
            if (!this.tabInsertsTab) return;
            if (typeof EditorCommands === 'undefined') return;
            const result = EditorCommands.indent(
                this.noteContent,
                { from: event.target.selectionStart, to: event.target.selectionEnd },
                event.shiftKey,
                true
            );
            if (!result.changed) {
                if (result.handled) event.preventDefault();
                return;
            }
            event.preventDefault();
            this.applyEditorCommand(result);
        },

        /**
         * Enter: continue blockquote / bullet / ordered list / task list; second Enter on empty item exits (see editor-markdown-continue.js).
         */
        handleEditorEnterKey(event) {
            if (typeof EditorMarkdownContinue === 'undefined' || typeof EditorCommands === 'undefined') return;
            const textarea = event.target;
            if (!textarea || textarea.id !== 'note-editor') return;

            const result = EditorMarkdownContinue.tryEnter(
                this.noteContent,
                textarea.selectionStart,
                textarea.selectionEnd,
                event
            );
            if (!result.handled) return;

            event.preventDefault();
            this.applyEditorCommand(EditorCommands.fromFullText(
                this.noteContent,
                result.text,
                { from: result.cursor, to: result.cursor }
            ));
        },

        // Sort mode configuration
        sortModes: ['a-z', 'z-a', 'newest', 'oldest', 'largest', 'smallest'],
        sortModeIcons: {
            'a-z': 'A↓',
            'z-a': 'Z↓',
            'newest': '🕐↓',
            'oldest': '🕐↑',
            'largest': '📄↓',
            'smallest': '📄↑'
        },

        // Cycle through sort modes
        cycleSortMode() {
            const currentIndex = this.sortModes.indexOf(this.sortMode);
            const nextIndex = (currentIndex + 1) % this.sortModes.length;
            this.sortMode = this.sortModes[nextIndex];
            localStorage.setItem('sortMode', this.sortMode);
            // Rebuild tree to apply new sort order
            this.buildFolderTree();
        },

        // Get current sort icon
        getSortIcon() {
            return this.sortModeIcons[this.sortMode] || 'A↓';
        },

        // Get sort comparator based on current mode (for notes)
        getSortComparator() {
            switch (this.sortMode) {
                case 'z-a':
                    return (a, b) => b.name.toLowerCase().localeCompare(a.name.toLowerCase());
                case 'newest':
                    return (a, b) => (b.modified || '').localeCompare(a.modified || '');
                case 'oldest':
                    return (a, b) => (a.modified || '').localeCompare(b.modified || '');
                case 'largest':
                    return (a, b) => (b.size || 0) - (a.size || 0);
                case 'smallest':
                    return (a, b) => (a.size || 0) - (b.size || 0);
                case 'a-z':
                default:
                    return (a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase());
            }
        },

        // Get sort comparator for folders (only A-Z/Z-A, others default to A-Z)
        getFolderSortComparator() {
            if (this.sortMode === 'z-a') {
                return (a, b) => b.name.toLowerCase().localeCompare(a.name.toLowerCase());
            }
            // Default: A-Z for all other modes
            return (a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase());
        },

        // Update syntax highlight overlay (debounced, called on input)
        updateSyntaxHighlight() {
            if (!this.syntaxHighlightEnabled) return;

            clearTimeout(this.syntaxHighlightTimeout);
            this.syntaxHighlightTimeout = setTimeout(() => {
                const overlay = document.getElementById('syntax-overlay');
                if (overlay) {
                    overlay.innerHTML = this.highlightMarkdown(this.noteContent);
                }
            }, 50); // 50ms debounce
        },

        // Sync overlay scroll with textarea. Per-note scroll restoration is captured separately
        // inside the _editorScrollHandler / _previewScrollHandler in setupScrollSync(), where
        // the existing isScrolling guard ensures we only record user-driven scrolls (not the
        // programmatic mirrors between panes), and where we have access to the pane the user
        // actually scrolled — important because the textarea's scroll event never fires in
        // preview-only mode (the textarea is display:none).
        syncOverlayScroll() {
            const textarea = document.getElementById('note-editor');
            const overlay = document.getElementById('syntax-overlay');
            if (textarea && overlay) {
                overlay.scrollTop = textarea.scrollTop;
                overlay.scrollLeft = textarea.scrollLeft;
            }
        },

        // Highlight markdown syntax
        highlightMarkdown(text) {
            if (!text) return '';

            // Escape HTML first
            let html = this.escapeHtml(text);

            // Store code blocks and inline code with placeholders to protect from other patterns
            const codePlaceholders = [];

            // Code blocks FIRST - protect them before anything else
            html = html.replace(/(```[\s\S]*?```)/g, (match) => {
                codePlaceholders.push('<span class="md-codeblock">' + match + '</span>');
                return `\x00CODE${codePlaceholders.length - 1}\x00`;
            });

            // Frontmatter (must be at VERY start of document, not any line)
            if (html.startsWith('---\n')) {
                html = html.replace(/^(---\n[\s\S]*?\n---)/, (match) => {
                    codePlaceholders.push('<span class="md-frontmatter">' + match + '</span>');
                    return `\x00CODE${codePlaceholders.length - 1}\x00`;
                });
            }

            // Inline code - protect it
            html = html.replace(/`([^`\n]+)`/g, (match) => {
                codePlaceholders.push('<span class="md-code">' + match + '</span>');
                return `\x00CODE${codePlaceholders.length - 1}\x00`;
            });

            // Now apply other patterns (they won't match inside protected code)

            // Headings - capture the whitespace to preserve exact characters (tabs vs spaces)
            // This prevents cursor/selection misalignment
            html = html.replace(/^(#{1,6})(\s)(.*)$/gm, '<span class="md-heading">$1$2$3</span>');

            // Bold (must come before italic)
            html = html.replace(/\*\*([^*]+)\*\*/g, '<span class="md-bold">**$1**</span>');
            html = html.replace(/__([^_]+)__/g, '<span class="md-bold">__$1__</span>');

            // Italic
            html = html.replace(/(?<![*\\])\*([^*\n]+)\*(?!\*)/g, '<span class="md-italic">*$1*</span>');
            html = html.replace(/(?<![_\\])_([^_\n]+)_(?!_)/g, '<span class="md-italic">_$1_</span>');

            // Wikilinks [[...]]
            html = html.replace(/\[\[([^\]]+)\]\]/g, '<span class="md-wikilink">[[$1]]</span>');

            // Links [text](url)
            html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<span class="md-link">[$1]</span><span class="md-link-url">($2)</span>');

            // Lists - use ([ \t]) to capture the space/tab and preserve exact characters
            // IMPORTANT: Don't add any characters (like \u200B) that aren't in the original,
            // as this breaks cursor/selection alignment between textarea and overlay
            html = html.replace(/^(\s*)([-*+])([ \t])(.*)$/gm, (match, indent, bullet, space, rest) => {
                return `${indent}<span class="md-list">${bullet}</span>${space}${rest}`;
            });
            html = html.replace(/^(\s*)(\d+\.)([ \t])(.*)$/gm, (match, indent, bullet, space, rest) => {
                return `${indent}<span class="md-list">${bullet}</span>${space}${rest}`;
            });

            // Blockquotes
            html = html.replace(/^(&gt;.*)$/gm, '<span class="md-blockquote">$1</span>');

            // Horizontal rules
            html = html.replace(/^([-*_]{3,})$/gm, '<span class="md-hr">$1</span>');

            // Restore protected code blocks
            html = html.replace(/\x00CODE(\d+)\x00/g, (match, index) => codePlaceholders[parseInt(index)]);

            // Add trailing space to match textarea's phantom line for cursor
            // This ensures the overlay and textarea have the same content height
            html += '\n ';

            return html;
        },

        // Apply theme to document
        async applyTheme(themeId) {
            const requestId = ++this._themeRequestId;
            try {
                const initial = document.getElementById('initial-theme');
                // The parser loaded this stylesheet before Alpine booted. Reuse
                // it instead of fetching the same CSS again as JSON.
                if (!initial || initial.dataset.theme !== themeId || !initial.sheet) {
                    const response = await fetch(`/api/themes/${encodeURIComponent(themeId)}`);
                    if (!response.ok) throw new Error('Theme not found');
                    const data = await response.json();
                    if (requestId !== this._themeRequestId) return false;
                    if (typeof data.css !== 'string' || !data.css) throw new Error('Empty theme');
                    let styleEl = document.getElementById('dynamic-theme');
                    if (!styleEl) {
                        styleEl = document.createElement('style');
                        styleEl.id = 'dynamic-theme';
                        document.head.appendChild(styleEl);
                    }
                    styleEl.textContent = data.css;
                    if (initial) initial.remove();
                }
                document.documentElement.setAttribute('data-theme', themeId);

                // Load appropriate Highlight.js theme for code syntax highlighting
                const highlightTheme = document.getElementById('highlight-theme');
                if (highlightTheme) {
                    if (themeId === 'light') {
                        highlightTheme.href = '/static/vendor/highlight.js/styles/github.min.css';
                    } else {
                        // Use dark theme for dark/custom themes
                        highlightTheme.href = '/static/vendor/highlight.js/styles/github-dark.min.css';
                    }
                }

                // Re-render Mermaid diagrams with new theme if there's a current note
                if (this.currentNote) {
                    // Small delay to allow theme CSS to load
                    setTimeout(() => {
                        // Clear existing Mermaid renders
                        const previewContent = document.querySelector('.markdown-preview');
                        if (previewContent) {
                            const mermaidContainers = previewContent.querySelectorAll('.mermaid-rendered');
                            mermaidContainers.forEach(container => {
                                // Replace with the original code block for re-rendering
                                const parent = container.parentElement;
                                if (parent && container.dataset.originalCode) {
                                    const pre = document.createElement('pre');
                                    const code = document.createElement('code');
                                    code.className = 'language-mermaid';
                                    code.textContent = container.dataset.originalCode;
                                    pre.appendChild(code);
                                    parent.replaceChild(pre, container);
                                }
                            });
                        }
                        // Re-render with new theme
                        this.renderMermaid();
                    }, 100);
                }

                // Refresh graph if visible (longer delay to ensure CSS is applied)
                if (this.showGraph) {
                    setTimeout(() => this.initGraph(), 300);
                }

                // Update PWA theme-color meta tag to match current theme
                const themeColorMeta = document.querySelector('meta[name="theme-color"]');
                if (themeColorMeta) {
                    // Get the accent color from CSS variables
                    const accentColor = getComputedStyle(document.documentElement)
                        .getPropertyValue('--accent-primary').trim() || '#667eea';
                    themeColorMeta.setAttribute('content', accentColor);
                }
                return true;
            } catch (error) {
                console.error('Failed to load theme:', error);
                return false;
            }
        },

        // ==================== INTERNATIONALIZATION ====================

        // Translation function - get translated string by key
        t(key, params = {}) {
            const keys = key.split('.');
            let value = this.translations;

            for (const k of keys) {
                value = value?.[k];
            }

            // Fallback to key if translation not found (silently - default translations are inline)
            if (typeof value !== 'string') {
                return key;
            }

            // Replace {{param}} placeholders
            return value.replace(/\{\{(\w+)\}\}/g, (_, name) => params[name] ?? `{{${name}}}`);
        },

        /**
         * Non-blocking toast (replaces window.alert). Types map to theme CSS variables.
         * @param {string} message
         * @param {{ type?: 'error'|'warning'|'info'|'success', durationMs?: number }} [options]
         * @returns {number|undefined} toast id
         */
        toast(message, options = {}) {
            if (typeof message !== 'string' || !message) return;
            const type = ['error', 'warning', 'info', 'success'].includes(options.type)
                ? options.type
                : 'info';
            let durationMs = options.durationMs;
            if (durationMs == null || typeof durationMs !== 'number' || durationMs < 0) {
                durationMs = type === 'error' ? CONFIG.TOAST_DURATION_ERROR_MS
                    : type === 'warning' ? CONFIG.TOAST_DURATION_WARNING_MS
                        : type === 'success' ? CONFIG.TOAST_DURATION_SUCCESS_MS
                            : CONFIG.TOAST_DURATION_INFO_MS;
            }
            const id = ++this._toastIdSeq;
            const entry = { id, message, type, _tid: null };
            this.toasts.push(entry);
            while (this.toasts.length > CONFIG.TOAST_MAX_VISIBLE) {
                const first = this.toasts.shift();
                if (first && first._tid) clearTimeout(first._tid);
            }
            entry._tid = setTimeout(() => this.dismissToast(id), durationMs);
            return id;
        },

        dismissToast(id) {
            const idx = this.toasts.findIndex((t) => t.id === id);
            if (idx === -1) return;
            const entry = this.toasts[idx];
            if (entry._tid) {
                clearTimeout(entry._tid);
                entry._tid = null;
            }
            this.toasts.splice(idx, 1);
        },

        /**
         * Get localized error message from FilenameValidator result
         * @param {object} validation - The validation result from FilenameValidator
         * @param {string} type - 'note' or 'folder'
         * @returns {string} Localized error message
         */
        getValidationErrorMessage(validation, type = 'note') {
            switch (validation.error) {
                case 'empty':
                    return type === 'note'
                        ? this.t('notes.empty_name')
                        : this.t('folders.invalid_name');
                case 'forbidden_chars':
                    return this.t('validation.forbidden_chars', {
                        chars: validation.forbiddenChars
                    });
                case 'reserved_name':
                    return this.t('validation.reserved_name');
                case 'invalid_dot':
                    return this.t('validation.invalid_dot');
                case 'trailing_dot_space':
                    return this.t('validation.trailing_dot_space');
                default:
                    return type === 'note'
                        ? this.t('notes.invalid_name')
                        : this.t('folders.invalid_name');
            }
        },

        // Load available locales from backend
        async loadAvailableLocales() {
            try {
                const response = await fetch('/api/locales');
                const data = await response.json();
                this.availableLocales = data.locales || [];
            } catch (error) {
                console.error('Failed to load available locales:', error);
                this.availableLocales = [{ code: 'en-US', name: 'English', flag: '🇺🇸' }];
            }
        },

        // Load translations for a specific locale
        async loadLocale(localeCode = null) {
            const targetLocale = localeCode || localStorage.getItem('locale') || 'en-US';

            try {
                const response = await fetch(`/api/locales/${targetLocale}`);
                if (response.ok) {
                    this.translations = await response.json();
                    this.currentLocale = targetLocale;
                    localStorage.setItem('locale', targetLocale);
                } else if (targetLocale !== 'en-US') {
                    // Fallback to en-US if requested locale not found
                    await this.loadLocale('en-US');
                }
            } catch (error) {
                console.error('Failed to load locale:', error);
                // If en-US also fails, translations will be empty and t() will return keys
                if (targetLocale !== 'en-US') {
                    await this.loadLocale('en-US');
                }
            }
        },

        // Change locale and reload translations
        async changeLocale(localeCode) {
            await this.loadLocale(localeCode);
            this._livePreviewEditor?.setLabels({
                taskComplete: this.t('editor.live_preview_task_complete'),
                taskIncomplete: this.t('editor.live_preview_task_incomplete'),
            });
        },

        // ==================== END INTERNATIONALIZATION ====================

        // Load all notes. Pass {silent: true} from error-recovery paths so the
        // 800ms loading overlay never appears on background re-syncs.
        async loadNotes({ silent = false } = {}) {
            this.notesLoading = true;
            clearTimeout(this._notesLoadingOverlayTimer);
            if (!silent) {
                this._notesLoadingOverlayTimer = setTimeout(() => {
                    if (this.notesLoading && this.notes.length === 0 && this.allFolders.length === 0) {
                        this.notesLoadingShowOverlay = true;
                    }
                }, 800);
            }
            try {
                const response = await fetch('/api/notes');
                const data = await response.json();
                this.notes = data.notes;
                this.allFolders = data.folders || [];
                this.buildNoteLookupMaps();
                this._pruneMissingTabs();
                this.buildFolderTree();
                await this.loadTags();
            } catch (error) {
                ErrorHandler.handle('load notes', error);
            } finally {
                clearTimeout(this._notesLoadingOverlayTimer);
                this.notesLoading = false;
                this.notesLoadingShowOverlay = false;
            }
        },

        // Build lookup maps for O(1) wikilink resolution
        buildNoteLookupMaps() {
            // Clear existing maps
            this._noteLookup.byPath.clear();
            this._noteLookup.byPathLower.clear();
            this._noteLookup.byName.clear();
            this._noteLookup.byNameLower.clear();
            this._noteLookup.byEndPath.clear();
            this._mediaLookup.clear();
            
            const setFirst = (map, key, value) => {
                if (!map.has(key)) map.set(key, value);
            };
            
            for (const note of this.notes) {
                const path = note.path;
                const pathLower = path.toLowerCase();
                const name = note.name;
                const nameLower = name.toLowerCase();

                // Handle media files separately - build media lookup map
                if (note.type !== 'note') {
                    // Map filename WITH extension (case-insensitive) to full path
                    // Use path to get filename with extension (note.name is stem without extension)
                    const filenameWithExt = path.split('/').pop().toLowerCase();
                    // First match wins if there are duplicates
                    if (!this._mediaLookup.has(filenameWithExt)) {
                        this._mediaLookup.set(filenameWithExt, path);
                    }
                    continue;
                }

                // Notes only from here
                const nameWithoutMd = name.replace(/\.md$/i, '');
                const nameWithoutMdLower = nameWithoutMd.toLowerCase();
                const urlPath = path.replace(/\.md$/i, '');
                
                // Store all variations for fast lookup. The value is the note's URL
                // path, so a wikilink can be resolved to a href and not just tested
                // for existence. Name keys collide when two folders hold the same
                // note name, so first match wins, the same rule the media map above
                // and the name lookup in handleInternalLink already use.
                setFirst(this._noteLookup.byPath, path, urlPath);
                setFirst(this._noteLookup.byPath, urlPath, urlPath);
                setFirst(this._noteLookup.byPathLower, pathLower, urlPath);
                setFirst(this._noteLookup.byPathLower, pathLower.replace(/\.md$/i, ''), urlPath);
                setFirst(this._noteLookup.byName, name, urlPath);
                setFirst(this._noteLookup.byName, nameWithoutMd, urlPath);
                setFirst(this._noteLookup.byNameLower, nameLower, urlPath);
                setFirst(this._noteLookup.byNameLower, nameWithoutMdLower, urlPath);
                
                // End path matching (for /folder/note style links)
                setFirst(this._noteLookup.byEndPath, '/' + nameWithoutMdLower, urlPath);
                setFirst(this._noteLookup.byEndPath, '/' + nameLower, urlPath);
            }
        },
        
        // Resolve a wikilink target to the target note's URL path (O(1) lookup)
        // Returns the path without its .md extension, or null when nothing matches
        resolveWikiLink(linkTarget) {
            const targetLower = linkTarget.toLowerCase();

            // Check all lookup maps
            return (
                this._noteLookup.byPath.get(linkTarget) ??
                this._noteLookup.byPath.get(linkTarget + '.md') ??
                this._noteLookup.byPathLower.get(targetLower) ??
                this._noteLookup.byPathLower.get(targetLower + '.md') ??
                this._noteLookup.byName.get(linkTarget) ??
                this._noteLookup.byNameLower.get(targetLower) ??
                this._noteLookup.byEndPath.get('/' + targetLower) ??
                this._noteLookup.byEndPath.get('/' + targetLower + '.md') ??
                null
            );
        },
        
        // Fast O(1) check if a wikilink target exists
        wikiLinkExists(linkTarget) {
            return this.resolveWikiLink(linkTarget) !== null;
        },
        
        // Resolve media wikilink to full path (O(1) lookup)
        // Returns the full path if found, null otherwise
        resolveMediaWikilink(mediaName) {
            const nameLower = mediaName.toLowerCase();
            return this._mediaLookup.get(nameLower) || null;
        },

        // Resolve a Markdown image path to a vault-relative path (forward slashes).
        // Relative paths use the note file's directory as base (same rules as CommonMark / browsers).
        // A leading "/" (not "//") means vault-root-relative.
        resolveMarkdownMediaPathForNote(noteVaultPath, rawSrc) {
            const pathPart = rawSrc.split('#')[0].split('?')[0];
            if (!pathPart) return '';
            if (pathPart.startsWith('/') && !pathPart.startsWith('//')) {
                return pathPart.replace(/^\/+/, '');
            }
            if (!noteVaultPath) {
                return pathPart;
            }
            const dir = noteVaultPath.includes('/')
                ? noteVaultPath.slice(0, noteVaultPath.lastIndexOf('/'))
                : '';
            const base = `https://vn.invalid/${dir ? `${dir}/` : ''}`;
            try {
                const u = new URL(pathPart, base);
                let p = u.pathname;
                if (p.startsWith('/')) p = p.slice(1);
                return p.split('/').filter(seg => seg !== '').map(seg => {
                    try {
                        return decodeURIComponent(seg);
                    } catch (e) {
                        return seg;
                    }
                }).join('/');
            } catch (e) {
                return pathPart;
            }
        },

        encodeVaultRelativePathForMediaApi(vaultRelativePath) {
            if (!vaultRelativePath) return '';
            return vaultRelativePath.split('/').map(segment => {
                try {
                    return encodeURIComponent(decodeURIComponent(segment));
                } catch (e) {
                    return encodeURIComponent(segment);
                }
            }).join('/');
        },

        // Load all tags
        async loadTags() {
            try {
                const response = await fetch('/api/tags');
                const data = await response.json();
                this.allTags = data.tags || {};
            } catch (error) {
                ErrorHandler.handle('load tags', error, false); // Optional: no toast
            }
        },

        // Debounced tag reload (prevents excessive API calls during typing)
        loadTagsDebounced() {
            // Clear existing timeout
            if (this.tagReloadTimeout) {
                clearTimeout(this.tagReloadTimeout);
            }

            // Set new timeout - reload tags 2 seconds after last save
            this.tagReloadTimeout = setTimeout(() => {
                this.loadTags();
            }, 2000);
        },

        // Toggle tag selection for filtering
        toggleTag(tag) {
            const index = this.selectedTags.indexOf(tag);
            if (index > -1) {
                this.selectedTags.splice(index, 1);
            } else {
                this.selectedTags.push(tag);
            }

            // Apply unified filtering
            this.applyFilters();
        },

        // ========================================================================
        // Template Methods
        // ========================================================================

        // Load available templates from _templates folder
        async loadTemplates() {
            try {
                const response = await fetch('/api/templates');
                const data = await response.json();
                const templates = data.templates || [];
                this._hasCustomShortcutsTemplate = templates.some((template) => (
                    template.name === '_shortcuts'
                ));
                this.availableTemplates = templates.filter(t => t.name !== '_shortcuts');
            } catch (error) {
                ErrorHandler.handle('load templates', error, false); // Optional: no toast
            }
        },

        // Load custom shortcuts from _templates/_shortcuts.md frontmatter
        async loadCustomShortcuts() {
            if (!this._hasCustomShortcutsTemplate) return;
            try {
                const response = await fetch('/api/templates/_shortcuts');
                if (!response.ok) return;
                const data = await response.json();
                const match = data.content.match(/^---\n([\s\S]*?)\n---/);
                if (!match) return;
                const shortcuts = {};
                for (const line of match[1].split('\n')) {
                    // Skip YAML comments and blank lines
                    if (!line.trim() || line.trim().startsWith('#')) continue;
                    const m = line.match(/^(\w+):\s*["']?(.+?)["']?\s*$/);
                    if (m) shortcuts[m[1]] = m[2];
                }
                this.customShortcuts = shortcuts;
            } catch (e) {
                // Silent: shortcuts file is optional
            }
        },

        // Returns the filtered template list based on current search
        templateFilteredList() {
            return this.availableTemplates.filter(t =>
                t.name.toLowerCase().includes(this.templateSearch.toLowerCase())
            );
        },

        // Move keyboard highlight up (-1) or down (+1) through filtered templates
        templateMoveHighlight(dir) {
            const list = this.templateFilteredList();
            if (!list.length) return;
            if (this.templateHighlightedIndex === -1 && dir === -1) return;
            this.templateHighlightedIndex = Math.max(0, Math.min(
                this.templateHighlightedIndex + dir,
                list.length - 1
            ));
            this.$nextTick(() => {
                const container = this.$refs.templateDropdownList;
                if (!container) return;
                const items = container.querySelectorAll('[data-template-item]');
                items[this.templateHighlightedIndex]?.scrollIntoView({ block: 'nearest' });
            });
        },

        // Confirm selection of the highlighted (or sole-match) template
        templateSelectHighlighted() {
            const list = this.templateFilteredList();
            const target = this.templateHighlightedIndex >= 0
                ? list[this.templateHighlightedIndex]
                : list.length === 1 ? list[0] : null;
            if (!target) return;
            this.selectedTemplate = target.name;
            this.templateSearch = '';
            this.templateDropdownOpen = false;
            this.templateHighlightedIndex = -1;
            this.templateFetchFilename(target.name);
        },

        // Fetch a template's content and pre-fill the note name if it has a filename frontmatter field
        async templateFetchFilename(name) {
            try {
                const response = await fetch(`/api/templates/${encodeURIComponent(name)}`);
                if (!response.ok) return;
                const data = await response.json();
                const match = data.content.match(/^---\n([\s\S]*?)\n---/);
                if (!match) return;
                const filenameMatch = match[1].match(/^filename:\s*["']?(.+?)["']?\s*$/m);
                if (!filenameMatch) return;
                this.newTemplateNoteName = filenameMatch[1].trim();
            } catch (e) {
                // Silent: filename pre-fill is optional
            }
        },

        // Create a new note from a template
        async createNoteFromTemplate() {
            if (!this.selectedTemplate || !this.newTemplateNoteName.trim()) {
                return;
            }

            try {
                // Validate the note name
                const validation = FilenameValidator.validateFilename(this.newTemplateNoteName);
                if (!validation.valid) {
                    this.toast(this.getValidationErrorMessage(validation, 'note'), { type: 'warning' });
                    return;
                }

                // Determine the note path based on dropdown context
                let notePath = validation.sanitized;
                if (!notePath.endsWith('.md')) {
                    notePath += '.md';
                }

                const targetFolder = this.inferredNewItemTargetFolder();

                // If we have a target folder, create note in that folder
                if (targetFolder) {
                    notePath = `${targetFolder}/${notePath}`;
                }

                // CRITICAL: Check if note already exists
                if (this.notePathTaken(notePath)) {
                    this.toast(this.t('notes.already_exists', { name: validation.sanitized }), { type: 'warning' });
                    return;
                }

                // Optimistic stub: add empty entry so sidebar updates instantly.
                // Server rendering may inject content/tags; loadNote() fetches the
                // real body and tags are refreshed via loadTagsDebounced below.
                this._optimisticAddNote(notePath, { content: '' });
                const folderPart = notePath.includes('/') ? notePath.substring(0, notePath.lastIndexOf('/')) : '';
                if (folderPart) this.expandedFolders.add(folderPart);
                this._rebuildTreeAfterMutation();

                try {
                    const response = await fetch('/api/templates/create-note', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            templateName: this.selectedTemplate,
                            notePath: notePath
                        })
                    });
                    if (!response.ok) {
                        const error = await response.json();
                        throw new Error(error.detail || this.t('templates.create_failed'));
                    }
                    const data = await response.json();

                    this.lastUsedTemplate = this.selectedTemplate;
                    try { localStorage.setItem('lastUsedTemplate', this.selectedTemplate); } catch (_) {}

                    this.showTemplateModal = false;
                    this.selectedTemplate = '';
                    this.newTemplateNoteName = '';

                    await this.loadNote(data.path);
                    this.focusEditorForNewNote();
                    this.loadTagsDebounced();
                } catch (err) {
                    this.toast(err.message || this.t('templates.create_failed'), { type: 'error' });
                    await this.loadNotes({ silent: true });
                }
            } catch (error) {
                ErrorHandler.handle('create note from template', error);
            }
        },

        // Clear all tag filters
        clearTagFilters() {
            this.selectedTags = [];

            // Apply unified filtering
            this.applyFilters();
        },

        // ========================================================================
        // Outline (TOC) Methods
        // ========================================================================

        // Extract headings from markdown content for the outline
        extractOutline(content) {
            if (!content) {
                this.outline = [];
                this.backlinks = [];
                return;
            }

            const headings = [];
            const lines = content.split('\n');
            const slugCounts = {}; // Track duplicate slugs
            const lineStarts = [];
            let sourceOffset = 0;
            for (const line of lines) {
                lineStarts.push(sourceOffset);
                sourceOffset += line.length + 1;
            }
            const addHeading = (level, rawText, lineIndex) => {
                const text = rawText.trim();
                let slug = text
                    .toLowerCase()
                    .replace(/[^\w\s-]/g, '')
                    .replace(/\s+/g, '-')
                    .replace(/-+/g, '-');

                if (slugCounts[slug] !== undefined) {
                    slugCounts[slug]++;
                    slug = `${slug}-${slugCounts[slug]}`;
                } else {
                    slugCounts[slug] = 0;
                }

                headings.push({
                    level,
                    text,
                    slug,
                    line: lineIndex + 1,
                    from: lineStarts[lineIndex],
                    index: headings.length,
                });
            };

            // Skip frontmatter and code blocks
            let inFrontmatter = false;
            let inCodeBlock = false;

            for (let i = 0; i < lines.length; i++) {
                const line = lines[i];

                // Handle frontmatter
                if (i === 0 && line.trim() === '---') {
                    inFrontmatter = true;
                    continue;
                }
                if (inFrontmatter) {
                    if (line.trim() === '---') {
                        inFrontmatter = false;
                    }
                    continue;
                }

                // Handle fenced code blocks (``` or ~~~)
                if (line.trim().startsWith('```') || line.trim().startsWith('~~~')) {
                    inCodeBlock = !inCodeBlock;
                    continue;
                }
                if (inCodeBlock) {
                    continue;
                }

                // Match heading lines (# to ######)
                const match = line.match(/^(#{1,6})\s+(.+)$/);
                if (match) {
                    addHeading(match[1].length, match[2], i);
                    continue;
                }

                const setext = lines[i + 1]?.match(/^\s{0,3}(=+|-+)\s*$/);
                if (line.trim() && setext) {
                    addHeading(setext[1][0] === '=' ? 1 : 2, line, i);
                    i++;
                }
            }

            this.outline = headings;
        },

        // Scroll to a heading in the editor or preview
        scrollToHeading(heading) {
            if (this.viewMode === 'preview' || this.viewMode === 'split') {
                // In preview/split mode, scroll the preview pane
                const preview = document.querySelector('.markdown-preview');
                if (preview) {
                    const selector = `[data-source-offset="${heading.from}"]`;
                    const target = preview.querySelector(selector);
                    if (target) {
                        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
                        this.flashPreviewTarget(target);
                        return;
                    }
                }
            }

            if (this.viewMode === 'edit' || this.viewMode === 'split') {
                // In edit/split mode, scroll the editor to the line
                if (heading.line) {
                    const lines = this.noteContent.split('\n');
                    const charPos = Number.isInteger(heading.from)
                        ? heading.from
                        : lines.slice(0, heading.line - 1)
                            .reduce((position, line) => position + line.length + 1, 0);

                    if (this.editorMode === 'live-preview' && this._livePreviewEditor) {
                        this._livePreviewEditor.setSelection(charPos);
                        this._livePreviewEditor.focus();
                        return;
                    }

                    const textarea = document.querySelector('.editor-textarea');
                    if (!textarea) return;

                    // Set cursor position and scroll in Classic.
                    textarea.focus();
                    textarea.setSelectionRange(charPos, charPos);

                    const positions = this.getEditorHeadingMetrics();
                    const lineHeight = parseFloat(getComputedStyle(textarea).lineHeight) || 24;
                    const headingTop = positions?.get(heading);
                    const scrollTop = (headingTop ?? ((heading.line - 1) * lineHeight)) - textarea.clientHeight / 3;
                    textarea.scrollTop = Math.max(0, scrollTop);
                }
            }
        },

        /** Brief tint so the reader can see where navigation landed. */
        flashPreviewTarget(element) {
            element.style.transition = 'background-color 0.3s';
            element.style.backgroundColor = 'var(--accent-light)';
            setTimeout(() => {
                element.style.backgroundColor = '';
            }, 1000);
        },

        /** Character offset of the start of a 1-based source line. */
        sourceOffsetForLine(lineNumber) {
            const lines = this.noteContent.split('\n');
            const index = Math.max(0, Math.min(lineNumber - 1, lines.length - 1));
            return lines
                .slice(0, index)
                .reduce((position, line) => position + line.length + 1, 0);
        },

        /**
         * Land on a 1-based source line in whichever surface is active.
         *
         * Preview has no caret, and only headings carry `data-source-offset`, so
         * there it scrolls to the section containing the line rather than to the
         * line itself.
         */
        goToSourceLine(lineNumber) {
            if (!Number.isInteger(lineNumber) || lineNumber < 1) return;
            const charPos = this.sourceOffsetForLine(lineNumber);

            if (this.viewMode === 'preview') {
                const preview = this._domCache.previewContent
                    || document.querySelector('.markdown-preview');
                if (!preview) return;

                let target = null;
                preview.querySelectorAll('[data-source-offset]').forEach((element) => {
                    if (Number(element.dataset.sourceOffset) <= charPos) target = element;
                });
                if (!target) return;

                target.scrollIntoView({ behavior: 'smooth', block: 'start' });
                this.flashPreviewTarget(target);
                return;
            }

            if (this.editorMode === 'live-preview' && this._livePreviewEditor) {
                this._livePreviewEditor.setSelection(charPos);
                this._livePreviewEditor.focus();
                return;
            }

            const textarea = document.querySelector('.editor-textarea');
            if (!textarea) return;
            textarea.focus();
            textarea.setSelectionRange(charPos, charPos);
            const lineHeight = parseFloat(getComputedStyle(textarea).lineHeight) || 24;
            textarea.scrollTop = Math.max(
                0,
                ((lineNumber - 1) * lineHeight) - (textarea.clientHeight / 3)
            );
        },

        scheduleStickyHeadingForScroll() {
            if (this._stickyHeadingFrame) return;
            this._stickyHeadingFrame = requestAnimationFrame(() => {
                this._stickyHeadingFrame = null;
                this.updateStickyHeadingFromPreview();
            });
        },

        /**
         * Rendered headings that currently take part in layout.
         *
         * A heading inside a collapsed <details> reports offsetTop 0, which would
         * both break the monotonic scan below and let a hidden section win the
         * signpost. The scan and scrollToStickyHeading() must index into the same
         * list, so both go through this helper.
         */
        getPreviewHeadingElements(content) {
            return Array.from(content.querySelectorAll('h1, h2, h3, h4, h5, h6'))
                .filter((element) => element.offsetParent !== null);
        },

        /**
         * Assign signpost state only when it actually changes.
         *
         * updateStickyHeadingFromPreview() runs once per animation frame for the
         * whole duration of a scroll; handing Alpine a fresh object every frame
         * would re-run the x-show/x-text bindings just as often.
         *
         * @returns {boolean} whether either row changed
         */
        setStickyHeadings(primary, secondary) {
            const same = (a, b) => a?.index === b?.index && a?.text === b?.text;
            let changed = false;
            if (!same(this.stickyHeading, primary)) {
                this.stickyHeading = primary;
                changed = true;
            }
            if (!same(this.stickySubHeading, secondary)) {
                this.stickySubHeading = secondary;
                changed = true;
            }
            return changed;
        },

        updateStickyHeadingFromPreview() {
            if (this.viewMode !== 'preview' || !this.currentNote || this.currentMedia) {
                this.setStickyHeadings(null, null);
                return;
            }

            if (!this._domCache.previewContainer || !this._domCache.previewContent) {
                this.refreshDOMCache();
            }
            const preview = this._domCache.previewContainer;
            const content = this._domCache.previewContent;
            if (!preview || !content) {
                this.setStickyHeadings(null, null);
                return;
            }

            const headingElements = this.getPreviewHeadingElements(content);
            const signpost = preview.querySelector('.sticky-signpost-preview');
            const signpostHeight = signpost?.offsetHeight || 0;
            // The signpost sits in normal flow, so showing it pushes every heading
            // down by exactly its own height — which is why that height is added
            // here too. Both sides of the comparison move together, so the
            // visibility boundary cannot oscillate. Keep them in step.
            const threshold = preview.scrollTop + signpostHeight + 8;

            let activeIndex = -1;
            for (let index = 0; index < headingElements.length; index++) {
                if (headingElements[index].offsetTop > threshold) break;
                activeIndex = index;
            }

            if (activeIndex < 0) {
                if (this.setStickyHeadings(null, null)) {
                    this.compensateSignpostShift(preview, signpostHeight);
                }
                return;
            }

            const headingData = (element, index) => ({
                index,
                level: Number(element.tagName.slice(1)),
                text: element.textContent.trim(),
            });
            const active = headingData(headingElements[activeIndex], activeIndex);
            let primary = null;
            for (let index = activeIndex; index >= 0; index--) {
                const candidate = headingData(headingElements[index], index);
                if (candidate.level <= 2) {
                    primary = candidate;
                    break;
                }
            }

            const changed = this.setStickyHeadings(
                primary || active,
                primary && active.level >= 3 ? active : null
            );
            if (changed) this.compensateSignpostShift(preview, signpostHeight);
        },

        /**
         * Keep the reading position still when the signpost appears, disappears,
         * or changes between one and two rows. Because the bar is in flow, any
         * height change shifts the content below it by the same amount; absorbing
         * that into scrollTop makes the change invisible.
         */
        compensateSignpostShift(preview, previousHeight) {
            this.$nextTick(() => {
                const signpost = preview.querySelector('.sticky-signpost-preview');
                const delta = (signpost?.offsetHeight || 0) - previousHeight;
                if (delta) preview.scrollTop += delta;
            });
        },

        scrollToStickyHeading(heading) {
            const preview = this._domCache.previewContainer;
            const content = this._domCache.previewContent;
            if (!preview || !content || !heading) return;

            const target = this.getPreviewHeadingElements(content)[heading.index];
            if (!target) return;

            const signpost = preview.querySelector('.sticky-signpost-preview');
            preview.scrollTo({
                top: Math.max(0, target.offsetTop - (signpost?.offsetHeight || 0) - 8),
                behavior: 'smooth',
            });
        },

        focusNoteSurface() {
            this.$nextTick(() => {
                requestAnimationFrame(() => {
                    if (this.viewMode === 'preview') {
                        this._domCache.previewContainer?.focus({ preventScroll: true });
                    } else if (this.editorMode === 'live-preview' && this._livePreviewEditor) {
                        this._livePreviewEditor.focus();
                    } else {
                        document.getElementById('note-editor')?.focus({ preventScroll: true });
                    }
                });
            });
        },

        // Navigate to a backlink (note that links to current note). Passing a
        // reference's line number lands on that reference instead of the top.
        async navigateToBacklink(backlinkPath, lineNumber = null) {
            await this.loadNote(backlinkPath);
            if (lineNumber) {
                // Rendering and the CodeMirror mount both settle a frame later,
                // and loadNote restores the saved scroll position in between.
                this.$nextTick(() => {
                    requestAnimationFrame(() => this.goToSourceLine(lineNumber));
                });
            }
            this.focusNoteSurface();
        },

        // Unified filtering logic combining tags and text search
        async applyFilters() {
            const hasTextSearch = this.isSearchable();
            const hasTagFilter = this.selectedTags.length > 0;

            // Case 1: No filters at all → show full folder tree
            if (!hasTextSearch && !hasTagFilter) {
                this.isSearching = false;
                this.searchResults = [];
                this.currentSearchHighlight = '';
                this.clearSearchHighlights();
                this.buildFolderTree();
                return;
            }

            // Case 2: Only tag filter → convert to flat list of matching notes
            if (hasTagFilter && !hasTextSearch) {
                this.isSearching = false;
                this.searchResults = this.notes.filter(note =>
                    note.type === 'note' &&
                    this.noteMatchesTags(note) &&
                    (!this.hideUnderscoreFolders || !note.path.split('/').some(seg => seg.startsWith('_')))
                );
                this.currentSearchHighlight = '';
                this.clearSearchHighlights();
                return;
            }

            // Case 3: Text search (with or without tag filter)
            if (hasTextSearch) {
                this.isSearching = true;
                try {
                    const response = await fetch(`/api/search?q=${encodeURIComponent(this.searchQuery)}`);
                    const data = await response.json();

                    // Apply tag filtering to search results if tags are selected
                    let results = data.results;
                    if (hasTagFilter) {
                        results = results.filter(result => {
                            const note = this.notes.find(n => n.path === result.path);
                            return note ? this.noteMatchesTags(note) : false;
                        });
                    }

                    // Filter out notes inside system folders (_attachments, _templates, etc.)
                    if (this.hideUnderscoreFolders) {
                        results = results.filter(result =>
                            !result.path.split('/').some(seg => seg.startsWith('_'))
                        );
                    }

                    this.searchResults = results;

                    // Highlight search term in current note if open
                    if (this.currentNote && this.noteContent) {
                        this.currentSearchHighlight = this.searchQuery;
                        this.$nextTick(() => {
                            this.highlightSearchTerm(this.searchQuery, false);
                        });
                    }
                } catch (error) {
                    console.error('Search failed:', error);
                    this.searchResults = [];
                } finally {
                    this.isSearching = false;
                }
            }
        },

        // Check if a note matches selected tags (AND logic)
        noteMatchesTags(note) {
            if (this.selectedTags.length === 0) {
                return true; // No filter active
            }
            if (!note.tags || note.tags.length === 0) {
                return false; // Note has no tags but filter is active
            }
            // Check if note has ALL selected tags (AND logic)
            return this.selectedTags.every(tag => note.tags.includes(tag));
        },

        // Get all tags sorted by name
        get sortedTags() {
            return Object.entries(this.allTags).sort((a, b) => a[0].localeCompare(b[0]));
        },

        // Get tags for current note
        get currentNoteTags() {
            if (!this.currentNote) return [];
            const note = this.notes.find(n => n.path === this.currentNote);
            return note && note.tags ? note.tags : [];
        },

        // ==================== FAVORITES ====================

        // Save favorites — persists to server (cross-device sync) and localStorage (cache).
        // Debounced: rapid toggles coalesce into a single POST so writes don't race.
        // Saves both note favorites and starred folders in a single request.
        saveFavorites() {
            try {
                localStorage.setItem('noteFavorites', JSON.stringify(this.favorites));
                localStorage.setItem('starredFolders', JSON.stringify(this.starredFolders));
            } catch (e) {
                console.warn('Could not cache favorites to localStorage');
            }
            clearTimeout(this._saveFavoritesTimer);
            const snapshot = {
                notes: [...this.favorites],
                folders: [...this.starredFolders],
                preferences: {}
            };
            this._saveFavoritesTimer = setTimeout(() => {
                fetch('/api/favorites', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(snapshot)
                }).then(res => {
                    if (!res.ok) console.warn('Server rejected favorites save:', res.status);
                }).catch(e => console.warn('Could not sync favorites to server:', e));
            }, 400);
        },

        // Load favorites from server (source of truth); falls back to localStorage cache.
        // First-run migration: if the server file doesn't exist yet (returns []) but
        // localStorage has favorites, push them to the server so they aren't lost.
        async loadFavorites() {
            try {
                const res = await fetch('/api/favorites');
                if (!res.ok) return;

                const data = await res.json();

                const serverNotes = Array.isArray(data) ? data : (data.notes ?? []);
                const serverFolders = Array.isArray(data) ? [] : (data.folders ?? []);

                const hasServerData = serverNotes.length > 0 || serverFolders.length > 0;
                const hasLocalData = this.favorites.length > 0 || this.starredFolders.length > 0;

                if (!hasServerData && hasLocalData) {
                    fetch('/api/favorites', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ notes: this.favorites, folders: this.starredFolders, preferences: {} })
                    }).catch(e => console.warn('Could not migrate favorites to server:', e));
                    return;
                }

                this.favorites = serverNotes;
                this.favoritesSet = new Set(serverNotes);
                this.starredFolders = serverFolders;
                try {
                    localStorage.setItem('noteFavorites', JSON.stringify(serverNotes));
                    localStorage.setItem('starredFolders', JSON.stringify(serverFolders));
                } catch (e) { /* ignore */ }
            } catch (e) {
                console.warn('Could not load favorites from server, using local cache:', e);
            }
        },

        // --- Tab bar methods ---

        _tabDragStart(index) {
            this._dragTabIndex = index;
        },

        _tabDragOver(e, index) {
            e.preventDefault();
            this._dragTabTarget = index;
        },

        _tabDrop(index) {
            if (this._dragTabIndex === null || this._dragTabIndex === index) {
                this._dragTabTarget = null;
                return;
            }
            const tabs = [...this.openTabs];
            const [moved] = tabs.splice(this._dragTabIndex, 1);
            tabs.splice(index, 0, moved);
            this.openTabs = tabs;
            this._persistTabs();
            this._dragTabIndex = null;
            this._dragTabTarget = null;
        },

        _tabDragEnd() {
            this._dragTabIndex = null;
            this._dragTabTarget = null;
        },

        // Add a note to the tab bar (or switch to it if already open)
        addTab(notePath) {
            const existing = this.openTabs.findIndex(t => t.path === notePath);
            if (existing !== -1) {
                // Already open — just ensure we're looking at it
                this._persistTabs();
                return;
            }
            const name = this._tabName(notePath);
            // Evict oldest non-active tab if at capacity
            if (this.openTabs.length >= this._maxTabs) {
                const evictIdx = this.openTabs.findIndex(t => t.path !== this.currentNote);
                if (evictIdx !== -1) {
                    this.openTabs.splice(evictIdx, 1);
                }
            }
            this.openTabs.push({ path: notePath, name });
            this._persistTabs();
        },

        // Close a tab by index; load an adjacent tab or go home
        async closeTab(index) {
            const tab = this.openTabs[index];
            if (!tab) return;
            const wasActive = tab.path === this.currentNote;
            if (wasActive && (!await this.flushNoteSave() || this._noteMutation)) return;
            if (wasActive) {
                this._noteNavigationId++;
                this._noteSession++;
            }
            index = this.openTabs.findIndex(t => t.path === tab.path);
            if (index === -1) return;
            this.openTabs.splice(index, 1);
            this._persistTabs();
            if (wasActive) {
                if (this.openTabs.length > 0) {
                    // Switch to the nearest tab (prefer right, then left)
                    const newIdx = Math.min(index, this.openTabs.length - 1);
                    this.loadNote(this.openTabs[newIdx].path);
                } else {
                    // No tabs left — go home
                    this.currentNote = '';
                    this.noteContent = '';
                    this.currentNoteName = '';
                    this._lastRenderedContent = '';
                    this._cachedRenderedHTML = '';
                    document.title = this.appName;
                    window.history.replaceState({ homepageFolder: this.selectedHomepageFolder || '' }, '', '/');
                }
            }
        },

        // Close all tabs except the one at the given index
        async closeOtherTabs(index) {
            const keep = this.openTabs[index];
            if (!keep) return;
            if (keep.path !== this.currentNote && (!await this.flushNoteSave() || this._noteMutation)) return;
            this.openTabs = [keep];
            this._persistTabs();
            if (keep.path !== this.currentNote) {
                this.loadNote(keep.path);
            }
        },

        // Close all tabs to the right of the given index
        async closeTabsToRight(index) {
            if (this.openTabs.slice(index + 1).some(t => t.path === this.currentNote) && (!await this.flushNoteSave() || this._noteMutation)) return;
            this.openTabs = this.openTabs.slice(0, index + 1);
            this._persistTabs();
            // If active tab was removed, load the rightmost remaining
            if (this.currentNote && !this.openTabs.find(t => t.path === this.currentNote)) {
                const last = this.openTabs[this.openTabs.length - 1];
                if (last) this.loadNote(last.path);
                else {
                    this.currentNote = '';
                    this.noteContent = '';
                    this.currentNoteName = '';
                    document.title = this.appName;
                    window.history.replaceState({ homepageFolder: this.selectedHomepageFolder || '' }, '', '/');
                }
            }
        },

        // Switch to a tab (load its note)
        switchTab(index) {
            const tab = this.openTabs[index];
            if (!tab || tab.path === this.currentNote) return;
            this.loadNote(tab.path);
        },

        // Label shown on a tab. Anchored to the end of the filename so a note
        // like "a.mdnotes.md" doesn't lose the ".md" in the middle.
        _tabName(notePath) {
            return notePath.split('/').pop().replace(/\.md$/i, '');
        },

        // Remove a tab by note path (used by delete/rename)
        _removeTabByPath(notePath) {
            this._clearTabCache(notePath);
            const idx = this.openTabs.findIndex(t => t.path === notePath);
            if (idx !== -1) {
                this.openTabs.splice(idx, 1);
                this._persistTabs();
            }
        },

        // Update a tab's path and name (used by rename and single-note move).
        // The cached content moves with it, so the tab stays instant and the old
        // key can't be served to a different note later created at that path.
        _updateTabPath(oldPath, newPath) {
            this._renameTabCache(oldPath, newPath);
            const tab = this.openTabs.find(t => t.path === oldPath);
            if (!tab) return;
            tab.path = newPath;
            tab.name = this._tabName(newPath);
            this._dedupeTabs();
            this._persistTabs();
        },

        // Rewrite every tab sitting under a folder that was renamed or moved.
        // Mirrors the favorites cascade in _finalizeRenameFolder.
        _retargetTabsUnder(oldFolderPath, newFolderPath) {
            if (oldFolderPath === newFolderPath) return;
            const oldPrefix = oldFolderPath + '/';
            const newPrefix = newFolderPath + '/';
            let changed = false;
            for (const tab of this.openTabs) {
                if (!tab.path.startsWith(oldPrefix)) continue;
                const nextPath = newPrefix + tab.path.substring(oldPrefix.length);
                this._renameTabCache(tab.path, nextPath);
                tab.path = nextPath;
                changed = true;
            }
            // Notes under the folder that are cached but no longer tabbed would
            // otherwise keep a key pointing at a path that no longer exists.
            this._clearTabCacheUnder(oldFolderPath);
            if (changed) {
                this._dedupeTabs();
                this._persistTabs();
            }
        },

        // Close every tab inside a folder that was deleted (cascade).
        _removeTabsUnder(folderPath) {
            const prefix = folderPath + '/';
            const remaining = this.openTabs.filter(tab => !tab.path.startsWith(prefix));
            this._clearTabCacheUnder(folderPath);
            if (remaining.length === this.openTabs.length) return;
            this.openTabs = remaining;
            this._persistTabs();
        },

        // A move can land a note on a path that is already open; keep the first.
        _dedupeTabs() {
            const seen = new Set();
            this.openTabs = this.openTabs.filter(tab => {
                if (seen.has(tab.path)) return false;
                seen.add(tab.path);
                return true;
            });
        },

        // Drop tabs whose note no longer exists — deleted or renamed on another
        // device, or by a vault sync. Runs after every successful notes load.
        // The open note keeps its tab even if the file vanished: it may hold
        // unsaved edits, and _forgetMissingNote() handles it once confirmed gone.
        _pruneMissingTabs() {
            if (!this.openTabs.length || !this.notes.length) return;
            const remaining = this.openTabs.filter(tab => {
                if (tab.path === this.currentNote) return true;
                if (this._noteLookup.byPath.has(tab.path)) return true;
                this._clearTabCache(tab.path);
                return false;
            });
            if (remaining.length === this.openTabs.length) return;
            this.openTabs = remaining;
            this._persistTabs();
        },

        // The server says this note is gone. Drop the tab and its cached copy so
        // a reload can't resurrect phantom content out of localStorage.
        _forgetMissingNote(notePath) {
            if (this.currentNote === notePath && (this.noteContent !== this._savedContent || this.isSaving || this._noteMutation)) return;
            this._removeTabByPath(notePath);
            if (this.currentNote !== notePath) return;
            this.currentNote = '';
            this.noteContent = '';
            this.currentNoteName = '';
            this._lastRenderedContent = '';
            this._lastRenderedNote = '';
            this._cachedRenderedHTML = '';
            document.title = this.appName;
            window.history.replaceState({ homepageFolder: this.selectedHomepageFolder || '' }, '', '/');
        },

        // Persist tabs to localStorage
        _persistTabs() {
            try {
                localStorage.setItem('openTabs', JSON.stringify(this.openTabs));
            } catch (e) { /* ignore */ }
        },

        // Save note content to localStorage for instant tab switching (stale-while-revalidate)
        _saveTabCache(notePath, data) {
            try {
                localStorage.setItem('tabContent:' + notePath, JSON.stringify({
                    content: data.content,
                    hash: data.hash,
                    backlinks: data.backlinks || [],
                    ts: Date.now()
                }));
            } catch (e) { /* quota exceeded or private mode */ }
        },

        // Read note content from localStorage; returns null if missing or older than 1 hour
        _loadTabCache(notePath) {
            try {
                const raw = localStorage.getItem('tabContent:' + notePath);
                if (!raw) return null;
                const cached = JSON.parse(raw);
                if (!cached.hash || Date.now() - cached.ts > 3600000) {
                    localStorage.removeItem('tabContent:' + notePath);
                    return null;
                }
                return cached;
            } catch (e) { return null; }
        },

        // Forget a note's cached content (deleted, or moved out from under this path)
        _clearTabCache(notePath) {
            try {
                localStorage.removeItem('tabContent:' + notePath);
            } catch (e) { /* private mode */ }
        },

        // Carry cached content across a rename/move so the tab stays instant
        _renameTabCache(oldPath, newPath) {
            if (oldPath === newPath) return;
            try {
                const raw = localStorage.getItem('tabContent:' + oldPath);
                localStorage.removeItem('tabContent:' + oldPath);
                if (raw !== null) localStorage.setItem('tabContent:' + newPath, raw);
            } catch (e) { /* quota exceeded or private mode */ }
        },

        // Forget every cached note under a folder that was renamed, moved or deleted
        _clearTabCacheUnder(folderPath) {
            const prefix = 'tabContent:' + folderPath + '/';
            try {
                const doomed = [];
                for (let i = 0; i < localStorage.length; i++) {
                    const key = localStorage.key(i);
                    if (key && key.startsWith(prefix)) doomed.push(key);
                }
                doomed.forEach(key => localStorage.removeItem(key));
            } catch (e) { /* private mode */ }
        },

        // Background revalidation after a cache hit — keeps cache warm and triggers the stale
        // banner if the server version differs from what the user currently sees.
        async _revalidateTabBackground(notePath, baseHash = this._noteBaseHash) {
            try {
                const response = await fetch(`/api/notes/${encodeVaultPath(notePath)}`);
                if (!response.ok) {
                    // Served from cache, but the note is gone on the server —
                    // deleted or renamed elsewhere since it was last opened.
                    if (response.status === 404) this._forgetMissingNote(notePath);
                    return;
                }
                const data = await response.json();
                // The note may have been renamed, moved or closed while this was in
                // flight; re-caching it here would resurrect the old path's key.
                const stillOpen = this.currentNote === notePath
                    || this.openTabs.some(tab => tab.path === notePath);
                if (!stillOpen) return;
                if (this.isSaving || this._noteMutation || (this.currentNote === notePath && this._noteBaseHash !== baseHash)) return;
                this._saveTabCache(notePath, data);
                if (this.currentNote !== notePath) return;
                const sig = response.headers.get('etag') || response.headers.get('last-modified') || '';
                if (sig) this._staleServerSignature = sig;
                if (data.content !== this._savedContent) {
                    if (this.acceptServerContentIfPristine(data.content, sig, data.hash)) return;
                    this.staleServerContent = data.content;
                    this._staleServerHash = data.hash;
                    this.staleContent = true;
                }
            } catch (e) { /* network error */ }
        },

        // Compact relative timestamp string for the recent-files list
        relativeTime(isoString) {
            if (!isoString) return '';
            const diff = Date.now() - new Date(isoString).getTime();
            const mins = Math.floor(diff / 60000);
            if (mins < 1) return 'now';
            if (mins < 60) return mins + 'm';
            const hrs = Math.floor(mins / 60);
            if (hrs < 24) return hrs + 'h';
            const days = Math.floor(hrs / 24);
            if (days < 7) return days + 'd';
            return new Date(isoString).toLocaleDateString(this.currentLocale, { month: 'short', day: 'numeric' });
        },

        // Return notes grouped by day bucket for the recent-files panel.
        // Returns an array of { label, notes } objects.
        recentNotesGrouped() {
            if (
                this._recentNotesCache.notesRef === this.notes &&
                this._recentNotesCache.hideUnderscoreFolders === this.hideUnderscoreFolders &&
                this._recentNotesCache.locale === this.currentLocale
            ) {
                return this._recentNotesCache.value;
            }

            const notes = (this.notes || [])
                .filter(n => n.type === 'note' && n.modified &&
                    (!this.hideUnderscoreFolders || !n.path.split('/').some(seg => seg.startsWith('_'))))
                .sort((a, b) => new Date(b.modified) - new Date(a.modified))
                .slice(0, 100);

            const now = new Date();
            const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
            const yesterday = new Date(startOfDay); yesterday.setDate(yesterday.getDate() - 1);
            const weekAgo = new Date(startOfDay); weekAgo.setDate(weekAgo.getDate() - 7);
            const monthAgo = new Date(startOfDay); monthAgo.setMonth(monthAgo.getMonth() - 1);

            const buckets = [
                { label: 'Today', notes: [] },
                { label: 'Yesterday', notes: [] },
                { label: 'This week', notes: [] },
                { label: 'This month', notes: [] },
                { label: 'Older', notes: [] },
            ];

            for (const note of notes) {
                const mod = new Date(note.modified);
                if (mod >= startOfDay) buckets[0].notes.push(note);
                else if (mod >= yesterday) buckets[1].notes.push(note);
                else if (mod >= weekAgo) buckets[2].notes.push(note);
                else if (mod >= monthAgo) buckets[3].notes.push(note);
                else buckets[4].notes.push(note);
            }

            const grouped = buckets.filter(b => b.notes.length > 0);
            this._recentNotesCache = {
                notesRef: this.notes,
                hideUnderscoreFolders: this.hideUnderscoreFolders,
                locale: this.currentLocale,
                value: grouped
            };
            return grouped;
        },

        // Toggle star state for a folder (starred folders appear first in the grid view and in the sidebar)
        toggleStarFolder(path) {
            const idx = this.starredFolders.indexOf(path);
            if (idx === -1) {
                this.starredFolders = [...this.starredFolders, path];
            } else {
                this.starredFolders = this.starredFolders.filter(p => p !== path);
            }
            // Invalidate the cached homepage folder list so the grid re-sorts
            // and the star indicator updates without a folder navigation
            this._homepageCache.folders = null;
            this.saveFavorites();
        },

        // Check if a note is favorited (O(1) lookup)
        isFavorite(notePath) {
            return this.favoritesSet.has(notePath);
        },

        // Toggle favorite status for a note
        toggleFavorite(notePath = null) {
            const path = notePath || this.currentNote;
            if (!path) return;

            if (this.favoritesSet.has(path)) {
                // Remove from favorites
                this.favorites = this.favorites.filter(f => f !== path);
            } else {
                // Add to favorites
                this.favorites = [...this.favorites, path];
            }
            // Recreate Set from array for consistency
            this.favoritesSet = new Set(this.favorites);
            this.saveFavorites();
        },

        // Get favorite notes with full details (for display)
        get favoriteNotes() {
            return this.favorites
                .map(path => {
                    // Find note by exact path or case-insensitive match
                    let note = this.notes.find(n => n.path === path);
                    if (!note) {
                        note = this.notes.find(n => n.path.toLowerCase() === path.toLowerCase());
                    }
                    if (!note) return null;
                    return {
                        path: note.path, // Use actual path from notes (fixes case issues)
                        name: note.path.split('/').pop().replace('.md', ''),
                        folder: note.folder || ''
                    };
                })
                .filter(Boolean); // Remove nulls (deleted notes)
        },

        saveFavoritesExpanded() {
            try {
                localStorage.setItem('favoritesExpanded', this.favoritesExpanded.toString());
            } catch (e) {
                console.error('Error saving favorites expanded state:', e);
            }
        },

        // Starred folders for the sidebar's collapsible "Starred Folders" section
        get starredFolderList() {
            return this.starredFolders
                .map(path => ({ path, name: path.split('/').pop() }))
                .sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()));
        },

        saveStarredFoldersExpanded() {
            try {
                localStorage.setItem('starredFoldersExpanded', this.starredFoldersExpanded.toString());
            } catch (e) {
                console.error('Error saving starred folders expanded state:', e);
            }
        },

        // Get current note's last modified time as relative string
        get lastEditedText() {
            if (!this.currentNote) return '';
            const note = this.notes.find(n => n.path === this.currentNote);
            if (!note || !note.modified) return '';

            const modified = new Date(note.modified);
            const now = new Date();
            const diffMs = now - modified;
            const diffSecs = Math.floor(diffMs / 1000);
            const diffMins = Math.floor(diffSecs / 60);
            const diffHours = Math.floor(diffMins / 60);
            const diffDays = Math.floor(diffHours / 24);

            if (diffSecs < 60) return this.t('editor.just_now');
            if (diffMins < 60) return this.t('editor.minutes_ago', { count: diffMins });
            if (diffHours < 24) return this.t('editor.hours_ago', { count: diffHours });
            if (diffDays < 7) return this.t('editor.days_ago', { count: diffDays });

            // For older dates, show the date in selected locale
            return modified.toLocaleDateString(this.currentLocale, { month: 'short', day: 'numeric' });
        },

        // Parse tags from markdown content (matches backend logic)
        parseTagsFromContent(content) {
            if (!content || !content.trim().startsWith('---')) {
                return [];
            }

            try {
                const lines = content.split('\n');
                if (lines[0].trim() !== '---') return [];

                // Find closing ---
                let endIdx = -1;
                for (let i = 1; i < lines.length; i++) {
                    if (lines[i].trim() === '---') {
                        endIdx = i;
                        break;
                    }
                }

                if (endIdx === -1) return [];

                const frontmatterLines = lines.slice(1, endIdx);
                const tags = [];
                let inTagsList = false;

                for (const line of frontmatterLines) {
                    const stripped = line.trim();

                    // Check for inline array: tags: [tag1, tag2]
                    if (stripped.startsWith('tags:')) {
                        const rest = stripped.substring(5).trim();
                        if (rest.startsWith('[') && rest.endsWith(']')) {
                            const tagsStr = rest.substring(1, rest.length - 1);
                            const rawTags = tagsStr.split(',').map(t => t.trim());
                            tags.push(...rawTags.filter(t => t).map(t => t.toLowerCase()));
                            break;
                        } else if (rest) {
                            tags.push(rest.toLowerCase());
                            break;
                        } else {
                            inTagsList = true;
                        }
                    } else if (inTagsList) {
                        if (stripped.startsWith('-')) {
                            const tag = stripped.substring(1).trim();
                            if (tag && !tag.startsWith('#')) {
                                tags.push(tag.toLowerCase());
                            }
                        } else if (stripped && !stripped.startsWith('#')) {
                            break;
                        }
                    }
                }

                return [...new Set(tags)].sort();
            } catch (e) {
                console.error('Error parsing tags:', e);
                return [];
            }
        },

        // Build folder tree structure
        buildFolderTree() {
            const tree = {};

            // Add ALL folders from backend (including empty ones)
            this.allFolders.forEach(folderPath => {
                const parts = folderPath.split('/');
                let current = tree;

                parts.forEach((part, index) => {
                    const fullPath = parts.slice(0, index + 1).join('/');

                    if (!current[part]) {
                        current[part] = {
                            name: part,
                            path: fullPath,
                            children: {},
                            notes: []
                        };
                    }
                    current = current[part].children;
                });
            });

            // Add ALL notes to their folders (no filtering - tree only shown when no filters active)
            this.notes.forEach(note => {
                if (!note.folder) {
                    // Root level note
                    if (!tree['__root__']) {
                        tree['__root__'] = {
                            name: '',
                            path: '',
                            children: {},
                            notes: []
                        };
                    }
                    tree['__root__'].notes.push(note);
                } else {
                    // Navigate to the folder and add note
                    const parts = note.folder.split('/');
                    let current = tree;

                    for (let i = 0; i < parts.length; i++) {
                        if (!current[parts[i]]) {
                            current[parts[i]] = {
                                name: parts[i],
                                path: parts.slice(0, i + 1).join('/'),
                                children: {},
                                notes: []
                            };
                        }
                        if (i === parts.length - 1) {
                            current[parts[i]].notes.push(note);
                        } else {
                            current = current[parts[i]].children;
                        }
                    }
                }
            });

            // Sort all notes arrays alphabetically (create new sorted arrays for reactivity)
            const sortNotes = (obj) => {
                if (obj.notes && obj.notes.length > 0) {
                    // Create a new sorted array instead of mutating for Alpine reactivity
                    obj.notes = [...obj.notes].sort(this.getSortComparator());
                }
                if (obj.children && Object.keys(obj.children).length > 0) {
                    Object.values(obj.children).forEach(child => sortNotes(child));
                }
            };

            // Sort notes in root (create new array for reactivity)
            if (tree['__root__'] && tree['__root__'].notes) {
                tree['__root__'].notes = [...tree['__root__'].notes].sort(this.getSortComparator());
            }

            // Sort notes in all folders
            Object.values(tree).forEach(folder => {
                if (folder.path !== undefined) { // Skip __root__ as it was already sorted
                    sortNotes(folder);
                }
            });

            // Calculate and cache note counts recursively (for performance)
            const calculateNoteCounts = (folderNode) => {
                const directNotes = folderNode.notes ? folderNode.notes.length : 0;

                if (!folderNode.children || Object.keys(folderNode.children).length === 0) {
                    folderNode.noteCount = directNotes;
                    return directNotes;
                }

                const childNotesCount = Object.values(folderNode.children).reduce(
                    (total, child) => total + calculateNoteCounts(child),
                    0
                );

                folderNode.noteCount = directNotes + childNotesCount;
                return folderNode.noteCount;
            };

            // Calculate note counts for all folders
            Object.values(tree).forEach(folder => {
                if (folder.path !== undefined || folder === tree['__root__']) {
                    calculateNoteCounts(folder);
                }
            });

            // Invalidate homepage cache when tree is rebuilt
            this._homepageCache = {
                folderPath: null,
                notes: null,
                folders: null,
                breadcrumb: null
            };

            // Assign new tree (Alpine will detect the change)
            this.folderTree = tree;
        },

        // =====================================================================
        // OPTIMISTIC MUTATION HELPERS
        // Mirror server-side index updates locally so file ops feel instant on
        // big vaults. Mutations apply the change to this.notes/this.allFolders
        // immediately, fire the request, and on error fall back to
        // loadNotes({silent: true}) to resync from disk.
        // =====================================================================

        _isoNow() {
            return new Date().toISOString();
        },

        _folderFromPath(path) {
            const i = path.lastIndexOf('/');
            return i === -1 ? '' : path.substring(0, i);
        },

        _filenameFromPath(path) {
            return path.split('/').pop();
        },

        // Windows and macOS store these as one file. Rename already used this
        // comparison; create and import must too, or `b` overwrites `B`.
        notePathTaken(path) {
            if (!path) return false;
            const lower = path.toLowerCase();
            return this.notes.some(n => n.path.toLowerCase() === lower);
        },

        folderPathTaken(path) {
            if (!path) return false;
            const lower = path.toLowerCase();
            return this.allFolders.some(folder => folder.toLowerCase() === lower);
        },
        
        _inferTypeFromPath(path) {
            const m = /\.([^./]+)$/.exec(path);
            const ext = m ? m[1].toLowerCase() : '';
            if (ext === 'md' || ext === '') return 'note';
            if (['png', 'jpg', 'jpeg', 'gif', 'svg', 'webp'].includes(ext)) return 'image';
            if (['mp3', 'wav', 'ogg', 'm4a', 'flac'].includes(ext)) return 'audio';
            if (['mp4', 'webm', 'mov', 'avi'].includes(ext)) return 'video';
            if (ext === 'pdf') return 'document';
            return 'note';
        },

        // Refresh sidebar tree + wikilink lookup maps after any optimistic update.
        _rebuildTreeAfterMutation() {
            this.buildNoteLookupMaps();
            this.buildFolderTree();
        },

        // Add a note/media file to the local list. No-op if already present.
        _optimisticAddNote(path, { content = '', type = null, size = null } = {}) {
            if (this.notes.some(n => n.path === path)) return;
            const inferredType = type || this._inferTypeFromPath(path);
            const filename = this._filenameFromPath(path);
            const name = inferredType === 'note' ? filename.replace(/\.md$/i, '') : filename;
            this.notes.push({
                path,
                name,
                folder: this._folderFromPath(path),
                type: inferredType,
                size: size != null ? size : (content ? new Blob([content]).size : 0),
                modified: this._isoNow(),
                tags: (inferredType === 'note' && content) ? this.parseTagsFromContent(content) : [],
            });
        },

        _optimisticRemoveNote(path) {
            this.notes = this.notes.filter(n => n.path !== path);
        },

        // Used by single-note rename and move (path changes, identity preserved).
        _optimisticRenameNote(oldPath, newPath) {
            const note = this.notes.find(n => n.path === oldPath);
            if (!note) return;
            note.path = newPath;
            note.folder = this._folderFromPath(newPath);
            const filename = this._filenameFromPath(newPath);
            note.name = note.type === 'note' ? filename.replace(/\.md$/i, '') : filename;
        },

        _optimisticAddFolder(folderPath) {
            if (!folderPath) return;
            if (!this.allFolders.includes(folderPath)) {
                this.allFolders.push(folderPath);
            }
        },

        // Cascade: remove the folder, its descendant folders, and every note inside.
        _optimisticRemoveFolderTree(folderPath) {
            const prefix = folderPath + '/';
            this.allFolders = this.allFolders.filter(f => f !== folderPath && !f.startsWith(prefix));
            this.notes = this.notes.filter(n => !n.path.startsWith(prefix));
        },

        // Cascade: rename the folder, its descendant folders, and rewrite paths
        // of every note inside.
        _optimisticRenameFolderTree(oldPath, newPath) {
            if (oldPath === newPath) return;
            const oldPrefix = oldPath + '/';
            const newPrefix = newPath + '/';
            this.allFolders = this.allFolders.map(f => {
                if (f === oldPath) return newPath;
                if (f.startsWith(oldPrefix)) return newPrefix + f.substring(oldPrefix.length);
                return f;
            });
            this.notes.forEach(n => {
                if (n.path.startsWith(oldPrefix)) {
                    n.path = newPrefix + n.path.substring(oldPrefix.length);
                    n.folder = this._folderFromPath(n.path);
                }
            });
        },

        // =====================================================================
        // DATA-ATTRIBUTE BASED HANDLERS
        // These read path/name/type from data-* attributes, avoiding JS escaping issues
        // =====================================================================

        // Escape strings for HTML attributes (simpler than JS escaping)
        escapeHtmlAttr(str) {
            if (!str) return '';
            return str
                .replace(/&/g, '&amp;')
                .replace(/"/g, '&quot;')
                .replace(/'/g, '&#39;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;');
        },

        // Folder handlers - read from dataset
        _pruneNoteCache() {
            const now = Date.now();
            const ttl = 30000;
            for (const [path, entry] of this._noteCache) {
                if (!entry || (now - entry.timestamp) > ttl) {
                    this._noteCache.delete(path);
                }
            }

            while (this._noteCache.size > this._maxNoteCacheEntries) {
                const oldest = this._noteCache.keys().next().value;
                if (!oldest) break;
                this._noteCache.delete(oldest);
            }
        },

        schedulePrefetch(notePath) {
            clearTimeout(this._prefetchTimeout);
            this._prefetchTimeout = setTimeout(() => this.prefetchNote(notePath), 200);
        },

        cancelPrefetch() {
            clearTimeout(this._prefetchTimeout);
            if (this._prefetchController) {
                this._prefetchController.abort();
                this._prefetchController = null;
            }
        },

        async prefetchNote(notePath) {
            if (notePath === this.currentNote) return;

            const cached = this._noteCache.get(notePath);
            if (cached && (Date.now() - cached.timestamp < 30000)) {
                // Refresh LRU order for a fresh cached entry
                this._noteCache.delete(notePath);
                this._noteCache.set(notePath, cached);
                return;
            }

            this.cancelPrefetch();
            const controller = new AbortController();
            this._prefetchController = controller;

            try {
                const response = await fetch(`/api/notes/${encodeVaultPath(notePath)}`, { signal: controller.signal });
                if (response.ok) {
                    const signature = response.headers.get('etag') || response.headers.get('last-modified') || '';
                    this._noteCache.set(notePath, { data: await response.json(), timestamp: Date.now(), signature });
                    this._pruneNoteCache();
                }
            } catch (e) {
                if (e?.name === 'AbortError') return;
                // Silent — normal load will retry on click
            } finally {
                if (this._prefetchController === controller) {
                    this._prefetchController = null;
                }
            }
        },

        handleFolderClick(el) {
            this.toggleFolder(el.dataset.path);
        },
        handleFolderDragOver(el, event) {
            event.preventDefault();
            this.dragOverFolder = el.dataset.path;
            el.classList.add('drag-over');
        },
        handleFolderDragLeave(el) {
            this.dragOverFolder = null;
            el.classList.remove('drag-over');
        },
        handleFolderDrop(el, event) {
            event.stopPropagation();
            el.classList.remove('drag-over');
            this.onFolderDrop(el.dataset.path);
        },
        handleNewItemClick(el, event) {
            event.stopPropagation();
            this.dropdownTargetFolder = el.dataset.path;
            this.toggleNewDropdown(event);
        },
        handleRenameFolderClick(el, event) {
            event.stopPropagation();
            this.renameFolder(el.dataset.path, el.dataset.name);
        },
        handleDeleteFolderClick(el, event) {
            event.stopPropagation();
            this.deleteFolder(el.dataset.path, el.dataset.name);
        },
        handleOpenFolderViewClick(el, event) {
            event.stopPropagation();
            // goToHomepageFolder doesn't close the mobile drawer itself (its other
            // callers already live in the main content area), so do it here
            this.mobileSidebarOpen = false;
            this.goToHomepageFolder(el.dataset.path);
        },

        // Item (note/media) handlers - read from dataset
        handleItemClick(el) {
            this.openItem(el.dataset.path, el.dataset.type);
        },
        handleItemHover(el, isEnter) {
            const path = el.dataset.path;
            if (path !== this.currentNote && path !== this.currentMedia) {
                el.style.backgroundColor = isEnter ? 'var(--bg-hover)' : 'transparent';
                el.style.color = isEnter ? 'white' : 'var(--text-primary)';
            }
            // Prefetch note content after a brief hover delay (notes only, not media)
            const type = el.dataset.type;
            if (!type || type === 'note') {
                if (isEnter) this.schedulePrefetch(path);
                else this.cancelPrefetch();
            }
        },
        handleDeleteItemClick(el, event) {
            event.stopPropagation();
            if (el.dataset.type !== 'note') {
                this.deleteMedia(el.dataset.path);
            } else {
                this.deleteNote(el.dataset.path, el.dataset.name);
            }
        },

        // =====================================================================
        // FOLDER TREE RENDERING
        // =====================================================================

        // Render folder recursively (helper for deep nesting)
        // Uses data-* attributes to store path/name, avoiding JS string escaping issues
        renderFolderRecursive(folder, level = 0, isTopLevel = false) {
            if (!folder) return '';

            let html = '';
            const isExpanded = this.expandedFolders.has(folder.path);
            const esc = (s) => this.escapeHtmlAttr(s); // Shorthand for HTML escaping

            // Render this folder's header
            // Note: Using native event handlers with data-* attributes instead of Alpine directives
            // because x-html doesn't process Alpine directives in dynamically generated content
            html += `
                <div>
                    <div
                        data-path="${esc(folder.path)}"
                        data-name="${esc(folder.name)}"
                        draggable="true"
                        ondragstart="window.$root.onItemDragStart(this.dataset.path, 'folder', event)"
                        ondragend="window.$root.onItemDragEnd()"
                        ondragover="window.$root.handleFolderDragOver(this, event)"
                        ondragenter="window.$root.handleFolderDragOver(this, event)"
                        ondragleave="window.$root.handleFolderDragLeave(this)"
                        ondrop="window.$root.handleFolderDrop(this, event)"
                        onclick="window.$root.handleFolderClick(this)"
                        class="folder-item hover-accent px-2 py-1 text-sm relative"
                        style="color: var(--text-primary); cursor: pointer;"
                    >
                        <div class="flex items-center gap-1">
                            <button
                                class="flex-shrink-0 w-4 h-4 flex items-center justify-center"
                                style="color: var(--text-tertiary); cursor: pointer; transition: transform 0.2s; pointer-events: none; margin-left: -5px; ${isExpanded ? 'transform: rotate(90deg);' : ''}"
                            >
                                <svg width="12" height="12" viewBox="0 0 16 16" fill="currentColor">
                                    <path d="M6 4l4 4-4 4V4z"/>
                                </svg>
                            </button>
                            <span class="flex items-center gap-1 flex-1" style="overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 500; pointer-events: none;" title="${esc(folder.name)}">
                                <span>${esc(folder.name)}</span>
                                ${folder.notes.length === 0 && (!folder.children || Object.keys(folder.children).length === 0) ? `<span class="text-xs" style="color: var(--text-tertiary); font-weight: 400;">(${this.t('folders.empty')})</span>` : ''}
                            </span>
                        </div>
                        <div class="hover-buttons flex gap-1 transition-opacity absolute right-2 top-1/2 transform -translate-y-1/2" style="opacity: 0; pointer-events: none; background: linear-gradient(to right, transparent, var(--bg-hover) 20%, var(--bg-hover)); padding-left: 20px;" onclick="event.stopPropagation()">
                            <button
                                data-path="${esc(folder.path)}"
                                onclick="window.$root.handleOpenFolderViewClick(this, event)"
                                class="px-1 py-0.5 text-xs rounded hover:brightness-110"
                                style="background-color: var(--bg-tertiary); color: var(--text-secondary);"
                                title="${esc(this.t('sidebar.open_folder_view'))}"
                            >
                                <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 17L17 7m0 0H8m9 0v9"></path>
                                </svg>
                            </button>
                            <button
                                data-path="${esc(folder.path)}"
                                onclick="window.$root.handleNewItemClick(this, event)"
                                class="px-1.5 py-0.5 text-xs rounded hover:brightness-110"
                                style="background-color: var(--bg-tertiary); color: var(--text-secondary);"
                                title="${esc(this.t('sidebar.new_note'))}"
                            >+</button>
                            <button
                                data-path="${esc(folder.path)}"
                                data-name="${esc(folder.name)}"
                                onclick="window.$root.handleRenameFolderClick(this, event)"
                                class="px-1.5 py-0.5 text-xs rounded hover:brightness-110"
                                style="background-color: var(--bg-tertiary); color: var(--text-secondary);"
                                title="${esc(this.t('sidebar.rename_folder'))}"
                            >✏️</button>
                            <button
                                data-path="${esc(folder.path)}"
                                data-name="${esc(folder.name)}"
                                onclick="window.$root.handleDeleteFolderClick(this, event)"
                                class="px-1 py-0.5 text-xs rounded hover:brightness-110"
                                style="color: var(--error);"
                                title="${esc(this.t('sidebar.delete_folder'))}"
                            >
                                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path>
                                </svg>
                            </button>
                        </div>
                    </div>
            `;

            // If expanded, render folder contents (child folders + notes)
            if (isExpanded) {
                html += `<div class="folder-contents" style="padding-left: 10px;">`;

                // First, render child folders (if any)
                if (folder.children && Object.keys(folder.children).length > 0) {
                    const children = Object.entries(folder.children)
                        .filter(([k, v]) => !this.hideUnderscoreFolders || !v.name.startsWith('_'))
                        .sort((a, b) => this.getFolderSortComparator()(a[1], b[1]));

                    children.forEach(([childKey, childFolder]) => {
                        html += this.renderFolderRecursive(childFolder, 0, false);
                    });
                }

                // Then, render notes and images in this folder (after subfolders)
                if (folder.notes && folder.notes.length > 0) {
                    folder.notes.forEach(note => {
                        html += this.renderNoteItem(note);
                    });
                }

                html += `</div>`; // Close folder-contents
            }

            html += `</div>`; // Close folder wrapper
            return html;
        },

        // Render a single note/media item (used by both folders and root level)
        renderNoteItem(note) {
            const esc = (s) => this.escapeHtmlAttr(s);
            const isMediaFile = note.type !== 'note';
            const isCurrentNote = this.currentNote === note.path;
            const isCurrentMedia = this.currentMedia === note.path;
            const isCurrent = isMediaFile ? isCurrentMedia : isCurrentNote;

            // Share icon for shared notes
            const isShared = !isMediaFile && this.isNoteShared(note.path);
            const shareIcon = isShared ? `<svg aria-hidden="true" style="display: inline-block; width: 12px; height: 12px; vertical-align: middle; margin-right: 2px; opacity: 0.7;" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="${SHARE_ICON_PATH}"></path></svg>` : '';
            const icon = this.getMediaIcon(note.type);
            const deleteTitle = !isMediaFile
                ? this.t('toolbar.delete_note')
                : note.type === 'drawing'
                    ? this.t('toolbar.delete_drawing')
                    : this.t('toolbar.delete_image');

            return `
                <div
                    data-path="${esc(note.path)}"
                    data-name="${esc(note.name)}"
                    data-type="${note.type}"
                    draggable="true"
                    ondragstart="window.$root.onItemDragStart(this.dataset.path, this.dataset.type || 'note', event)"
                    ondragend="window.$root.onItemDragEnd()"
                    onclick="window.$root.handleItemClick(this)"
                    class="note-item px-2 py-1 text-sm relative"
                    style="${isCurrent ? 'background-color: var(--accent-primary); color: white;' : 'color: var(--text-primary);'} ${isMediaFile ? 'opacity: 0.85;' : ''} cursor: pointer;"
                    onmouseover="window.$root.handleItemHover(this, true)"
                    onmouseout="window.$root.handleItemHover(this, false)"
                >
                    <span class="truncate" style="display: block; padding-right: 30px;" title="${esc(note.name)}">${shareIcon}${icon}${icon ? ' ' : ''}${esc(note.name)}</span>
                    <button
                        data-path="${esc(note.path)}"
                        data-name="${esc(note.name)}"
                        data-type="${note.type}"
                        onclick="window.$root.handleDeleteItemClick(this, event)"
                        class="note-delete-btn absolute right-2 top-1/2 transform -translate-y-1/2 px-1 py-0.5 text-xs rounded hover:brightness-110 transition-opacity"
                        style="opacity: 0; color: var(--error);"
                        title="${esc(deleteTitle)}"
                    >
                        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path>
                        </svg>
                    </button>
                </div>
            `;
        },

        // Render root-level items (notes and media not in any folder)
        renderRootItems() {
            const root = this.folderTree['__root__'];
            if (!root || !root.notes || root.notes.length === 0) {
                return '';
            }
            return root.notes.map(note => this.renderNoteItem(note)).join('');
        },

        // Toggle folder expansion
        toggleFolder(folderPath) {
            const isCollapsing = this.expandedFolders.has(folderPath);
            if (isCollapsing) {
                // Animate the contents out, then remove from DOM
                const header = document.querySelector(`.folder-item[data-path="${CSS.escape(folderPath)}"]`);
                const contents = header?.parentElement?.querySelector('.folder-contents');
                if (contents) {
                    contents.classList.add('folder-collapsing');
                    setTimeout(() => {
                        this.expandedFolders.delete(folderPath);
                        this.expandedFolders = new Set(this.expandedFolders);
                    }, 120);
                    return;
                }
                this.expandedFolders.delete(folderPath);
            } else {
                this.expandedFolders.add(folderPath);
            }
            // Force Alpine reactivity by creating new Set reference
            this.expandedFolders = new Set(this.expandedFolders);
        },

        // Check if folder is expanded
        isFolderExpanded(folderPath) {
            return this.expandedFolders.has(folderPath);
        },

        // Expand all folders
        expandAllFolders() {
            this.allFolders.forEach(folder => {
                this.expandedFolders.add(folder);
            });
            // Force Alpine reactivity
            this.expandedFolders = new Set(this.expandedFolders);
        },

        // Collapse all folders
        collapseAllFolders() {
            this.expandedFolders.clear();
            // Force Alpine reactivity
            this.expandedFolders = new Set(this.expandedFolders);
        },

        // Expand folder tree to show a specific note
        expandFolderForNote(notePath) {
            const parts = notePath.split('/');

            // If note is in root, no folders to expand
            if (parts.length <= 1) return;

            // Remove the note name (last part)
            parts.pop();

            // Build and expand all parent folders
            let currentPath = '';
            parts.forEach((part, index) => {
                currentPath = index === 0 ? part : `${currentPath}/${part}`;
                this.expandedFolders.add(currentPath);
            });

            // Force Alpine reactivity
            this.expandedFolders = new Set(this.expandedFolders);
        },

        // Scroll note into view in the sidebar navigation
        scrollNoteIntoView(notePath) {
            // Find the note element in the sidebar
            // Use a slight delay to ensure DOM is fully rendered with Alpine bindings applied
            setTimeout(() => {
                const sidebar = document.querySelector('.flex-1.overflow-y-auto.custom-scrollbar');
                if (!sidebar) return;

                const noteElements = sidebar.querySelectorAll('.note-item');
                let targetElement = null;
                const noteName = notePath.split('/').pop().replace('.md', '');

                // Find the element that corresponds to this note
                noteElements.forEach(el => {
                    // Check if this is a note element (not folder) by checking if it has the note name
                    if (el.textContent.trim().startsWith(noteName) || el.textContent.includes(noteName)) {
                        // Check computed style to see if it's highlighted
                        const computedStyle = window.getComputedStyle(el);
                        const bgColor = computedStyle.backgroundColor;

                        // Check if background has the accent color (not transparent or default)
                        if (bgColor && bgColor !== 'rgba(0, 0, 0, 0)' && bgColor !== 'transparent' && !bgColor.includes('255, 255, 255')) {
                            targetElement = el;
                        }
                    }
                });

                // If found, scroll it into view
                if (targetElement) {
                    targetElement.scrollIntoView({
                        behavior: 'smooth',
                        block: 'center',
                        inline: 'nearest'
                    });
                }
            }, 200); // Increased delay to ensure Alpine has finished rendering
        },

        // Unified drag and drop handlers for notes, folders, and media
        onItemDragStart(itemPath, itemType, event) {
            // Set unified drag state
            this.draggedItem = { path: itemPath, type: itemType };

            // Make drag image semi-transparent
            if (event.target) {
                event.target.style.opacity = '0.5';
            }

            event.dataTransfer.effectAllowed = 'all';
        },

        onItemDragEnd() {
            this.draggedItem = null;
            this.dropTarget = null;
            this.dragOverFolder = null;
            // Reset opacity of all draggable items
            document.querySelectorAll('.note-item, .folder-header').forEach(el => el.style.opacity = '1');
            // Reset drag-over class
            document.querySelectorAll('.drag-over').forEach(el => el.classList.remove('drag-over'));
        },


        // Handle dragover on editor to show cursor position
        onEditorDragOver(event) {
            // Two sources land here: sidebar items (draggedItem set) and OS files.
            const isFileDrag = event.dataTransfer?.types?.includes('Files');
            if (!this.draggedItem && !isFileDrag) return;
            
            event.preventDefault();
            this.dropTarget = 'editor';
            if (isFileDrag) this.externalDragActive = true;
            
            // Focus the textarea
            const textarea = event.target;
            if (textarea.tagName !== 'TEXTAREA') return;

            textarea.focus();

            // Calculate cursor position from mouse coordinates
            const pos = this.getTextareaCursorFromPoint(textarea, event.clientX, event.clientY);
            if (pos >= 0) {
                textarea.setSelectionRange(pos, pos);
            }
        },

        // Calculate textarea cursor position from mouse coordinates
        getTextareaCursorFromPoint(textarea, x, y) {
            const rect = textarea.getBoundingClientRect();
            const style = window.getComputedStyle(textarea);
            const lineHeight = parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.2;
            const paddingTop = parseFloat(style.paddingTop) || 0;
            const paddingLeft = parseFloat(style.paddingLeft) || 0;

            // Calculate which line we're on
            const relativeY = y - rect.top - paddingTop + textarea.scrollTop;
            const lineIndex = Math.max(0, Math.floor(relativeY / lineHeight));

            // Split content into lines
            const lines = textarea.value.split('\n');

            // Find the character position at the start of this line
            let charPos = 0;
            for (let i = 0; i < Math.min(lineIndex, lines.length); i++) {
                charPos += lines[i].length + 1; // +1 for newline
            }

            // If we're beyond the last line, position at end
            if (lineIndex >= lines.length) {
                return textarea.value.length;
            }

            // Approximate character position within the line based on X coordinate
            const relativeX = x - rect.left - paddingLeft;
            const charWidth = parseFloat(style.fontSize) * 0.6; // Approximate for monospace
            const charInLine = Math.max(0, Math.floor(relativeX / charWidth));
            const lineLength = lines[lineIndex]?.length || 0;

            return charPos + Math.min(charInLine, lineLength);
        },

        // Handle dragenter on editor
        onEditorDragEnter(event) {
            const isFileDrag = event.dataTransfer?.types?.includes('Files');
            if (!this.draggedItem && !isFileDrag) return;
            event.preventDefault();
            this.dropTarget = 'editor';
            if (isFileDrag) this.externalDragActive = true;
        },

        // Handle dragleave on editor
        onEditorDragLeave(event) {
            // Only clear dropTarget if we're actually leaving the editor
            // (not just moving between child elements)
            if (event.target.tagName === 'TEXTAREA') {
                this.dropTarget = null;
                this.externalDragActive = false;
            }
        },

        // Handle drop into editor to create internal link or upload media
        async onEditorDrop(event) {
            event.preventDefault();
            this.dropTarget = null;
            this.externalDragActive = false;
            
            // Check if files are being dropped (media from file system)
            if (event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files.length > 0) {
                const files = Array.from(event.dataTransfer.files);
                const mdFiles = files.filter(f => /\.md$/i.test(f.name));
                const mediaFiles = files.filter(f => !/\.md$/i.test(f.name));

                // Handle each type independently so a mixed drop works correctly
                if (mdFiles.length) {
                    const dt = new DataTransfer();
                    mdFiles.forEach(f => dt.items.add(f));
                    const openNote = this.currentNote || '';
                    const noteFolder = openNote.includes('/') ? openNote.slice(0, openNote.lastIndexOf('/')) : '';
                    await this.handleFileUploadDrop(dt.files, true, noteFolder);
                }
                if (mediaFiles.length) {
                    const dt = new DataTransfer();
                    mediaFiles.forEach(f => dt.items.add(f));
                    await this.handleMediaDrop({
                        dataTransfer: dt,
                        target: event.target,
                        clientX: event.clientX,
                        clientY: event.clientY,
                    });
                }
                return;
            }

            // Otherwise, handle note/media link drop from sidebar
            if (!this.draggedItem) return;

            const notePath = this.draggedItem.path;
            const isMediaFile = this.draggedItem.type !== 'note';

            let link;
            if (isMediaFile) {
                // For media files (images, audio, video, PDF), use wiki-style embed link
                const filename = notePath.split('/').pop();
                link = `![[${filename}]]`;
            } else {
                // For notes, insert note link
                const noteName = notePath.split('/').pop().replace('.md', '');
                const encodedPath = notePath.split('/').map(segment => encodeURIComponent(segment)).join('/');
                link = `[${noteName}](${encodedPath})`;
            }

            // Insert at drop position
            const textarea = event.target;
            // Recalculate position from drop coordinates for accuracy
            let cursorPos = this.getTextareaCursorFromPoint(textarea, event.clientX, event.clientY);
            if (cursorPos < 0) cursorPos = textarea.selectionStart || 0;
            const textBefore = this.noteContent.substring(0, cursorPos);
            const textAfter = this.noteContent.substring(cursorPos);

            this.noteContent = textBefore + link + textAfter;

            // Move cursor after the link
            this.$nextTick(() => {
                textarea.selectionStart = textarea.selectionEnd = cursorPos + link.length;
                textarea.focus();
            });

            // Trigger autosave
            this.autoSave();

            this.draggedItem = null;
        },

        /**
         * Backend `get_attachment_dir` uses the parent folder of `note_path`.
         * With no note open, infer a synthetic path from `currentMedia` so uploads go to the same
         * `_attachments` folder as the file being viewed (or vault root when appropriate).
         */
        resolveUploadNotePath() {
            if (this.currentNote) return this.currentNote;
            if (!this.currentMedia) return '';
            const parts = this.currentMedia.split('/').filter(Boolean);
            const ai = parts.indexOf('_attachments');
            if (ai === -1 || ai === 0) return '';
            return `${parts.slice(0, ai).join('/')}/_.md`;
        },

        // Handle media files dropped into editor
        async handleMediaDrop(event) {
            const files = Array.from(event.dataTransfer.files);

            // Filter for allowed media types
            const allowedTypes = [
                // Images
                'image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp',
                // Audio
                'audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/ogg', 'audio/m4a', 'audio/x-m4a',
                // Video
                'video/mp4', 'video/webm', 'video/quicktime',
                // Documents
                'application/pdf'
            ];
            const mediaFiles = files.filter(file => allowedTypes.includes(file.type.toLowerCase()));
            // By extension: MIME for .md varies across browsers (text/markdown,
            // text/plain, or empty), so the name is the only reliable signal.
            const markdownFiles = files.filter(file => /\.md$/i.test(file.name || ''));
            
            if (mediaFiles.length === 0 && markdownFiles.length === 0) {
                this.toast(this.t('media.no_valid_files', { formats: MEDIA_FORMATS_DISPLAY }), { type: 'warning' });
                return;
            }

            const textarea = event.target;
            const notePath = this.resolveUploadNotePath();
            // Calculate cursor position from drop coordinates (only meaningful when a note is open)
            let cursorPos = 0;
            if (this.currentNote && textarea && textarea.tagName === 'TEXTAREA') {
                cursorPos = this.getTextareaCursorFromPoint(textarea, event.clientX, event.clientY);
                if (cursorPos < 0) cursorPos = textarea.selectionStart || 0;
            }

            for (const file of mediaFiles) {
                try {
                    const mediaPath = await this.uploadMedia(file, notePath);
                    if (mediaPath && this.currentNote) {
                        await this.insertMediaMarkdown(mediaPath, file.name, cursorPos);
                    }
                } catch (error) {
                    ErrorHandler.handle(`upload file ${file.name}`, error);
                }
            }
            // uploadMedia already injects the file into this.notes optimistically.
            
            // Needs an open note: the target folder is derived from it.
            if (markdownFiles.length > 0 && this.currentNote) {
                for (const file of markdownFiles) {
                    try {
                        await this.importMarkdownFile(file, cursorPos);
                    } catch (error) {
                        ErrorHandler.handle(`import markdown ${file.name}`, error);
                    }
                }
            }
        },
        
        /**
         * Import a dropped .md file as a new note in the current note's folder, then insert
         * a `[Name](path)` link at cursorPos (same shape as sidebar note drops). Filename
         * collisions get a yyyymmddHHmmss suffix. Size cap comes from UPLOAD_MAX_NOTE_MB —
         * file.text() would otherwise OOM the browser on a huge drop.
         */
        async importMarkdownFile(file, cursorPos) {
            if (!this.currentNote) return;
            
            const maxBytes = this.uploadMaxNoteMb * 1024 * 1024;
            if (file.size > maxBytes) {
                console.warn(`Rejected markdown drop: ${file.name} is ${(file.size / 1024 / 1024).toFixed(2)}MB, limit is ${this.uploadMaxNoteMb}MB (UPLOAD_MAX_NOTE_MB).`);
                this.toast(this.t('media.upload_failed'), { type: 'warning' });
                return;
            }
            
            const rawStem = (file.name || '').replace(/\.md$/i, '').trim();
            const validation = FilenameValidator.validateFilename(rawStem);
            if (!validation.valid) {
                this.toast(this.getValidationErrorMessage(validation, 'note'), { type: 'warning' });
                return;
            }
            const stem = validation.sanitized;
            
            const currentFolder = this.currentNote.includes('/')
                ? this.currentNote.substring(0, this.currentNote.lastIndexOf('/'))
                : '';
            
            const joinPath = (folder, filename) => folder ? `${folder}/${filename}` : filename;
            let targetPath = joinPath(currentFolder, `${stem}.md`);
            if (this.notePathTaken(targetPath)) {
                const ts = this._autoTitleTimestamp();
                targetPath = joinPath(currentFolder, `${stem}-${ts}.md`);
            }
            
            const content = await file.text();
            
            this._optimisticAddNote(targetPath, { content });
            if (currentFolder) this.expandedFolders.add(currentFolder);
            this._rebuildTreeAfterMutation();
            
            try {
                const response = await fetch(`/api/notes/${encodeVaultPath(targetPath)}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ content })
                });
                if (!response.ok) throw new Error('Server returned error');
            } catch (error) {
                this._optimisticRemoveNote(targetPath);
                this._rebuildTreeAfterMutation();
                throw error;
            }
            
            const noteName = targetPath.split('/').pop().replace(/\.md$/i, '');
            const encodedPath = targetPath.split('/').map(seg => encodeURIComponent(seg)).join('/');
            const link = `[${noteName}](${encodedPath})`;
            
            const textBefore = this.noteContent.substring(0, cursorPos);
            const textAfter = this.noteContent.substring(cursorPos);
            this.noteContent = textBefore + link + '\n' + textAfter;
            this.autoSave();
        },

        // Upload a media file (image, audio, video, PDF)
        // Use options.nextToNotes + options.contentFolder to save a new drawing PNG next to .md files (not in _attachments).
        async uploadMedia(file, notePath, options = {}) {
            const { nextToNotes, contentFolder } = options;
            const formData = new FormData();
            formData.append('file', file);
            if (nextToNotes) {
                formData.append('next_to_notes', '1');
                formData.append('content_folder', contentFolder != null ? contentFolder : '');
                formData.append('note_path', '');
            } else {
                formData.append('note_path', notePath || '');
            }

            const response = await fetch('/api/upload-media', {
                method: 'POST',
                body: formData
            });
            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.detail || 'Upload failed');
            }
            const data = await response.json();
            // Drop the new file into the local note list so the wikilink
            // resolver finds it without a full /api/notes refresh.
            if (data.path) {
                this._optimisticAddNote(data.path, { size: file.size });
                this._rebuildTreeAfterMutation();
            }
            return data.path;
        },

        // Insert media markdown at cursor position using wiki-style syntax
        // (media links don't break when notes are moved). The uploaded file is
        // already in this.notes thanks to uploadMedia()'s optimistic add.
        async insertMediaMarkdown(mediaPath, altText, cursorPos) {
            const filename = mediaPath.split('/').pop();
            const filenameWithoutExt = filename.replace(/\.[^/.]+$/, '');
            const altWithoutExt = altText.replace(/\.[^/.]+$/, '');
            const markdown = (altWithoutExt && altWithoutExt !== filenameWithoutExt && !altWithoutExt.startsWith('pasted-image'))
                ? `![[${filename}|${altWithoutExt}]]`
                : `![[${filename}]]`;

            const textBefore = this.noteContent.substring(0, cursorPos);
            const textAfter = this.noteContent.substring(cursorPos);
            this.noteContent = textBefore + markdown + '\n' + textAfter;
            this.autoSave();
        },

        // Handle paste event for clipboard media (images)
        async handlePaste(event) {
            if (!this.currentNote) return;

            const items = event.clipboardData?.items;
            if (!items) return;

            for (const item of items) {
                if (item.type.startsWith('image/')) {
                    event.preventDefault();

                    const blob = item.getAsFile();
                    if (blob) {
                        try {
                            const textarea = event.target;
                            const cursorPos = textarea.selectionStart || 0;

                            // Create a simple filename - backend will add timestamp to prevent collisions
                            const ext = item.type.split('/')[1] || 'png';
                            const filename = `pasted-image.${ext}`;

                            // Create a File from the blob
                            const file = new File([blob], filename, { type: item.type });

                            const mediaPath = await this.uploadMedia(file, this.currentNote);
                            if (mediaPath) {
                                await this.insertMediaMarkdown(mediaPath, filename, cursorPos);
                            }
                        } catch (error) {
                            ErrorHandler.handle('paste media', error);
                        }
                    }
                    break; // Only handle first media item
                }
            }
        },

        // Media type detection based on file extension (and drawing-*.png convention)
        getMediaType(filename) {
            if (!filename) return null;
            const base = filename.split('/').pop().toLowerCase();
            if (base.startsWith('drawing-') && base.endsWith('.png')) {
                return 'drawing';
            }
            const ext = filename.split('.').pop().toLowerCase();
            const mediaTypes = {
                image: ['jpg', 'jpeg', 'png', 'gif', 'webp'],
                audio: ['mp3', 'wav', 'ogg', 'm4a'],
                video: ['mp4', 'webm', 'mov', 'avi'],
                document: ['pdf'],
            };
            for (const [type, extensions] of Object.entries(mediaTypes)) {
                if (extensions.includes(ext)) return type;
            }
            return null;
        },

        // Get icon for media type
        getMediaIcon(type) {
            const icons = {
                image: '🖼️',
                drawing: '✏️',
                audio: '🎵',
                video: '🎬',
                document: '📄',
            };
            return icons[type] || '';
        },

        // Open a note or media file (unified handler for sidebar/homepage clicks)
        openItem(path, type = 'note', searchHighlight = '') {
            this.showGraph = false;
            // Check if it's a media file by type or extension
            const mediaType = type !== 'note' ? type : this.getMediaType(path);
            if (mediaType && mediaType !== 'note') {
                this.viewMedia(path, mediaType);
            } else {
                this.loadNote(path, true, searchHighlight);
            }
        },
        
        // Tear down the media viewer. Every path that clears currentMedia goes through
        // here: currentMediaType drives the shared toolbar's undo/redo, so a leftover
        // 'drawing' would wire a note's undo button to drawingUndo().
        closeMediaViewer() {
            if (this.currentMediaType === 'drawing') {
                this._drawingDisconnectResizeObserver();
            }
            this.currentMedia = '';
            this.currentMediaType = 'image';
        },
        
        // View a media file (image, audio, video, PDF) in the main pane
        async viewMedia(mediaPath, mediaType = null, updateHistory = true) {
            if (!await this.flushNoteSave() || this._noteMutation) return;
            this._noteNavigationId++;
            this._noteSession++;
            if (this.currentMediaType === 'drawing') {
                this._drawingDisconnectResizeObserver();
                this._drawingCancelAutosave();
            }
            // Close mobile sidebar when a media file is selected, same as loadNote
            this.mobileSidebarOpen = false;
            this.showGraph = false; // Ensure graph is closed
            this.currentNote = '';
            this.currentNoteName = '';
            this.noteContent = '';
            this.currentMedia = mediaPath; // Reuse currentMedia for all media
            this.currentMediaType = mediaType || this.getMediaType(mediaPath) || 'image';
            this.shareInfo = null; // Reset share info
            this.viewMode = 'preview'; // Use preview mode to show media

            // Update browser tab title
            const fileName = mediaPath.split('/').pop();
            document.title = `${fileName} - ${this.appName}`;

            // Expand folder tree to show the media file
            this.expandFolderForNote(mediaPath);

            // Update browser URL
            if (updateHistory) {
                // Encode each path segment to handle special characters
                const encodedPath = mediaPath.split('/').map(segment => encodeURIComponent(segment)).join('/');
                window.history.pushState(
                    { mediaPath: mediaPath },
                    '',
                    `/${encodedPath}`
                );
            }

            // Drawing: Alpine x-init on the canvas runs only on first mount; switching from one drawing
            // to another keeps currentMediaType === 'drawing', so we must reload the PNG here.
            if (this.currentMediaType === 'drawing') {
                this.$nextTick(() => {
                    this.initDrawingViewer();
                });
            }
        },

        // Backward compatibility alias
        viewImage(mediaPath, updateHistory = true) {
            this.viewMedia(mediaPath, 'image', updateHistory);
        },

        // Delete a media file (image, audio, video, PDF)
        async deleteMedia(mediaPath) {
            const filename = mediaPath.split('/').pop();
            const ok = await this.confirmModalAsk({
                message: this.t('media.confirm_delete', { name: filename }),
            });
            if (!ok) return;

            this._optimisticRemoveNote(mediaPath);
            this._rebuildTreeAfterMutation();
            if (this.currentMedia === mediaPath) this.currentMedia = '';

            try {
                const response = await fetch(`/api/notes/${encodeURIComponent(mediaPath)}`, {
                    method: 'DELETE'
                });
                if (!response.ok) throw new Error('Failed to delete media file');
            } catch (error) {
                ErrorHandler.handle('delete media', error);
                await this.loadNotes({ silent: true });
            }
        },

        /**
         * Create a blank drawing PNG and open it for editing. Target folder matches
         * "New note" / "New folder" from the same + menu.
         * @param {{docW?: number, docH?: number}} [opts] Intrinsic size in document px.
         */
        async createNewDrawing(opts = {}) {
            const targetFolder = this.inferredNewItemTargetFolder();
            this.closeDropdown();
            const w = this._drawingClampDim(opts.docW, CONFIG.DRAWING_DEFAULT_DOC_W);
            const h = this._drawingClampDim(opts.docH, CONFIG.DRAWING_DEFAULT_DOC_H);
            const canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            ctx.fillStyle = CONFIG.DRAWING_BACKGROUND;
            ctx.fillRect(0, 0, w, h);
            let blob;
            try {
                blob = await new Promise((resolve, reject) => {
                    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob failed'))), 'image/png');
                });
            } catch (e) {
                ErrorHandler.handle('create drawing', e);
                return;
            }
            const file = new File([blob], 'drawing.png', { type: 'image/png' });
            try {
                const path = await this.uploadMedia(file, '', {
                    nextToNotes: true,
                    contentFolder: targetFolder,
                });
                // Server returns the final upload path (may differ from
                // 'drawing.png' if it added a timestamp suffix).
                this._optimisticAddNote(path, { type: 'image', size: blob.size });
                this._rebuildTreeAfterMutation();
                this.viewMedia(path, 'drawing');
            } catch (error) {
                ErrorHandler.handle('create drawing', error);
                await this.loadNotes({ silent: true });
            }
        },

        _drawingEncodeMediaPath() {
            return this.currentMedia.split('/').map((s) => encodeURIComponent(s)).join('/');
        },

        /**
         * Clamp a dimension to the [MIN, MAX] document-px range. Falls back to `fallback`
         * when value is missing, non-finite or non-positive. Always returns an integer.
         */
        _drawingClampDim(value, fallback) {
            const n = Number(value);
            if (!Number.isFinite(n) || n <= 0) return Math.round(fallback);
            const clamped = Math.min(
                CONFIG.DRAWING_MAX_DOC_DIM,
                Math.max(CONFIG.DRAWING_MIN_DOC_DIM, n)
            );
            return Math.round(clamped);
        },

        /**
         * Convert a pointer event to DOCUMENT-space coordinates (0..drawingDocW, 0..drawingDocH).
         * The mapping is independent of CSS size, DPR and zoom — strokes stored from this
         * function render identically on any device and round-trip cleanly through PNG export.
         */
        _drawingCanvasCoords(event) {
            const canvas = this._drawingCanvasEl;
            if (!canvas) return { x: 0, y: 0 };
            const rect = canvas.getBoundingClientRect();
            if (rect.width <= 0 || rect.height <= 0) return { x: 0, y: 0 };
            return {
                x: ((event.clientX - rect.left) / rect.width)  * this.drawingDocW,
                y: ((event.clientY - rect.top)  / rect.height) * this.drawingDocH,
            };
        },

        _drawingDrawOp(ctx, op) {
            if (!op) return;
            if (op.type === 'fill') {
                if (op.bitmap) {
                    ctx.drawImage(op.bitmap, op.x, op.y);
                }
                return;
            }
            if (op.type === 'text') {
                const text = op.text;
                if (typeof text !== 'string' || text === '') return;
                ctx.save();
                ctx.fillStyle = op.color;
                ctx.font = `${op.fontSize}px sans-serif`;
                ctx.textBaseline = 'top';
                ctx.fillText(text, op.x, op.y);
                ctx.restore();
                return;
            }
            if (op.type === 'stroke') {
                const pts = op.points;
                if (!pts || pts.length < 2) return;
                ctx.save();
                ctx.strokeStyle = op.color;
                ctx.lineWidth = op.lineWidth;
                ctx.lineCap = 'round';
                ctx.lineJoin = 'round';
                ctx.beginPath();
                ctx.moveTo(pts[0][0], pts[0][1]);
                for (let i = 1; i < pts.length; i++) {
                    ctx.lineTo(pts[i][0], pts[i][1]);
                }
                ctx.stroke();
                ctx.restore();
                return;
            }
            ctx.save();
            ctx.strokeStyle = op.color;
            ctx.lineWidth = op.lineWidth;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            if (op.type === 'line') {
                ctx.beginPath();
                ctx.moveTo(op.x1, op.y1);
                ctx.lineTo(op.x2, op.y2);
                ctx.stroke();
            } else if (op.type === 'rect') {
                const nx = op.w < 0 ? op.x + op.w : op.x;
                const ny = op.h < 0 ? op.y + op.h : op.y;
                ctx.strokeRect(nx, ny, Math.abs(op.w), Math.abs(op.h));
            } else if (op.type === 'ellipse') {
                const nx = op.w < 0 ? op.x + op.w : op.x;
                const ny = op.h < 0 ? op.y + op.h : op.y;
                const rw = Math.abs(op.w) / 2;
                const rh = Math.abs(op.h) / 2;
                const cx = nx + rw;
                const cy = ny + rh;
                ctx.beginPath();
                ctx.ellipse(cx, cy, rw, rh, 0, 0, Math.PI * 2);
                ctx.stroke();
            }
            ctx.restore();
        },

        /**
         * Repaint the visible canvas. All drawing math runs in DOCUMENT space; a single
         * setTransform call maps (docW, docH) → device pixels by combining the doc→display
         * scale with the device pixel ratio. _drawingDrawOp itself is space-agnostic.
         */
        drawingRedraw() {
            const canvas = this._drawingCanvasEl;
            const ctx = this._drawingCtx;
            if (!canvas || !ctx) return;
            const docW = this.drawingDocW;
            const docH = this.drawingDocH;
            const cssW = this._drawingCssW;
            const cssH = this._drawingCssH;
            const dpr = this._drawingDpr || 1;
            if (!docW || !docH || !cssW || !cssH) return;
            const sx = (cssW / docW) * dpr;
            const sy = (cssH / docH) * dpr;
            ctx.setTransform(sx, 0, 0, sy, 0, 0);
            ctx.clearRect(0, 0, docW, docH);
            ctx.fillStyle = CONFIG.DRAWING_BACKGROUND;
            ctx.fillRect(0, 0, docW, docH);
            if (this._drawingBaseImage && this._drawingBaseImage.complete) {
                ctx.drawImage(this._drawingBaseImage, 0, 0, docW, docH);
            }
            for (const op of this.drawingOps) {
                this._drawingDrawOp(ctx, op);
            }
            if (this.drawingDraft) {
                this._drawingDrawOp(ctx, this.drawingDraft);
            }
        },

        _drawingScheduleRedraw() {
            if (this._drawingRaf) return;
            this._drawingRaf = requestAnimationFrame(() => {
                this._drawingRaf = null;
                this.drawingRedraw();
            });
        },

        /**
         * Render current drawing state (background + base image + committed ops) to a fresh
         * off-screen canvas at the given doc size. Used by drawingSave() for a
         * device-independent PNG and by drawingFill() to sample at full resolution.
         * Returns the canvas, or null if no 2D context is available.
         */
        _drawingRenderToOffscreen(docW, docH) {
            const off = document.createElement('canvas');
            off.width = docW;
            off.height = docH;
            const ctx = off.getContext('2d');
            if (!ctx) return null;
            ctx.fillStyle = CONFIG.DRAWING_BACKGROUND;
            ctx.fillRect(0, 0, docW, docH);
            if (this._drawingBaseImage && this._drawingBaseImage.complete) {
                ctx.drawImage(this._drawingBaseImage, 0, 0, docW, docH);
            }
            for (const op of this.drawingOps) {
                this._drawingDrawOp(ctx, op);
            }
            return off;
        },

        _drawingDisconnectResizeObserver() {
            if (this._drawingResizeObserver) {
                try {
                    this._drawingResizeObserver.disconnect();
                } catch (_) {
                    /* ignore */
                }
                this._drawingResizeObserver = null;
            }
        },

        _drawingCancelAutosave() {
            if (this._drawingAutosaveTimeout) {
                clearTimeout(this._drawingAutosaveTimeout);
                this._drawingAutosaveTimeout = null;
            }
        },

        /**
         * Debounced PNG save (same delay as notes). Never runs while the primary button is held
         * (active stroke/shape); pending timers are cleared when a new stroke starts.
         */
        _drawingScheduleAutosave() {
            if (this.currentMediaType !== 'drawing' || !this.currentMedia) return;
            if (this._drawingAutosaveTimeout) {
                clearTimeout(this._drawingAutosaveTimeout);
                this._drawingAutosaveTimeout = null;
            }
            const path = this.currentMedia;
            const pollMs = 150;
            const attemptSave = () => {
                if (this.currentMedia !== path || this.currentMediaType !== 'drawing') {
                    this._drawingAutosaveTimeout = null;
                    return;
                }
                if (this.drawingIsPointerDown) {
                    this._drawingAutosaveTimeout = setTimeout(attemptSave, pollMs);
                    return;
                }
                this._drawingAutosaveTimeout = null;
                this.drawingSave();
            };
            this._drawingAutosaveTimeout = setTimeout(attemptSave, this.autosaveDelayMs);
        },

        /**
         * Letterbox (drawingDocW × drawingDocH) inside the available wrap, preserving aspect
         * ratio. Document space stays fixed; only the on-screen viewport scales, so a canvas
         * smaller than the wrap on narrow viewports is intentional.
         */
        _drawingLayoutCanvas() {
            const wrap = this.$refs.drawingCanvasWrap;
            const canvas = this.$refs.drawingCanvas;
            if (!wrap || !canvas || this.currentMediaType !== 'drawing') return;

            // Available area (with sane fallbacks for the brief moment before layout settles).
            let availW = wrap.clientWidth;
            let availH = wrap.clientHeight;
            if (availW < 32) {
                availW = Math.max(320, wrap.parentElement ? wrap.parentElement.clientWidth : 320);
            }
            if (availH < 32) {
                const col = wrap.closest('.flex-1.flex.flex-col') || wrap.closest('.flex-1');
                const h = col ? col.clientHeight : 0;
                availH = h > 64 ? h : Math.max(240, Math.floor((availW || 400) * 0.5));
            }

            // Letterbox the document into the available area.
            const docW = this.drawingDocW;
            const docH = this.drawingDocH;
            const docAspect = docW / docH;
            const wrapAspect = availW / availH;
            let cssW;
            let cssH;
            if (wrapAspect > docAspect) {
                cssH = availH;
                cssW = cssH * docAspect;
            } else {
                cssW = availW;
                cssH = cssW / docAspect;
            }

            const dpr = window.devicePixelRatio || 1;
            canvas.style.width  = `${cssW}px`;
            canvas.style.height = `${cssH}px`;
            // Backing store in device pixels — capped above by availW/availH * dpr, so this
            // never allocates more than the viewport could ever show. Cheap on every device.
            canvas.width  = Math.max(1, Math.round(cssW * dpr));
            canvas.height = Math.max(1, Math.round(cssH * dpr));

            this._drawingCanvasEl = canvas;
            this._drawingCssW = cssW;
            this._drawingCssH = cssH;
            this._drawingDpr = dpr;
            if (!this._drawingCtx) {
                this._drawingCtx = canvas.getContext('2d');
            }
            this.drawingRedraw();
        },

        async initDrawingViewer() {
            if (this.currentMediaType !== 'drawing' || !this.currentMedia) return;
            this._drawingDisconnectResizeObserver();
            await this.$nextTick();
            if (this._drawingObjectURL) {
                URL.revokeObjectURL(this._drawingObjectURL);
                this._drawingObjectURL = null;
            }
            const canvas = this.$refs.drawingCanvas;
            const wrap = this.$refs.drawingCanvasWrap;
            if (!canvas || !wrap) return;
            this._drawingCtx = canvas.getContext('2d');
            this._drawingDisposeOps(this.drawingOps);
            this._drawingDisposeOps(this.drawingRedoStack);
            this.drawingOps = [];
            this.drawingRedoStack = [];
            this.drawingDraft = null;
            this.drawingIsPointerDown = false;
            this.drawingTextActive = false;
            this.drawingTextValue = '';
            this._drawingBaseImage = null;
            this.drawingHasRasterFromFile = false;
            // Reset to defaults; replaced by the loaded PNG's natural size below.
            // For drawings created via createNewDrawing() the file already matches the defaults
            // (or the size requested by a future "new drawing" dialog).
            this.drawingDocW = CONFIG.DRAWING_DEFAULT_DOC_W;
            this.drawingDocH = CONFIG.DRAWING_DEFAULT_DOC_H;
            this._drawingLoadToken = Symbol();
            const token = this._drawingLoadToken;

            this._drawingResizeObserver = new ResizeObserver(() => {
                if (this.currentMediaType !== 'drawing' || !this.currentMedia) return;
                this._drawingLayoutCanvas();
            });
            this._drawingResizeObserver.observe(wrap);

            requestAnimationFrame(() => {
                if (token !== this._drawingLoadToken) return;
                this._drawingLayoutCanvas();
                requestAnimationFrame(() => {
                    if (token !== this._drawingLoadToken) return;
                    this._drawingLayoutCanvas();
                });
            });

            try {
                const enc = this._drawingEncodeMediaPath();
                const res = await fetch(`/api/media/${enc}`, { credentials: 'same-origin' });
                if (!res.ok) throw new Error('Failed to load drawing');
                const blob = await res.blob();
                if (token !== this._drawingLoadToken) return;
                const url = URL.createObjectURL(blob);
                this._drawingObjectURL = url;
                const img = new Image();
                await new Promise((resolve, reject) => {
                    img.onload = resolve;
                    img.onerror = reject;
                    img.src = url;
                });
                if (token !== this._drawingLoadToken) return;
                this._drawingBaseImage = img;
                this.drawingHasRasterFromFile = true;
                // Adopt the PNG's intrinsic size as the document size for this drawing.
                // The PNG itself is the source of truth — no sidecar metadata required.
                this.drawingDocW = this._drawingClampDim(img.naturalWidth, CONFIG.DRAWING_DEFAULT_DOC_W);
                this.drawingDocH = this._drawingClampDim(img.naturalHeight, CONFIG.DRAWING_DEFAULT_DOC_H);
                this._drawingLayoutCanvas();
            } catch (e) {
                if (token !== this._drawingLoadToken) return;
                ErrorHandler.handle('load drawing', e);
                this.drawingHasRasterFromFile = false;
                this._drawingLayoutCanvas();
            }
        },

        _drawingRgbToHex(r, g, b) {
            const h = (n) => {
                const s = n.toString(16);
                return s.length === 1 ? `0${s}` : s;
            };
            return `#${h(r)}${h(g)}${h(b)}`;
        },

        _drawingHexToRgb(hex) {
            const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex || '');
            if (!m) return { r: 0, g: 0, b: 0 };
            return { r: parseInt(m[1], 16), g: parseInt(m[2], 16), b: parseInt(m[3], 16) };
        },

        /**
         * Release the native bitmap memory backing any 'fill' ops in `ops`. Safe to call on a
         * mixed list (vector ops are skipped). Caller is responsible for clearing the array
         * itself afterwards if needed.
         */
        _drawingDisposeOps(ops) {
            if (!ops) return;
            for (const op of ops) {
                if (op && op.type === 'fill' && op.bitmap && typeof op.bitmap.close === 'function') {
                    try { op.bitmap.close(); } catch (_) { /* ignore */ }
                }
            }
        },

        /**
         * Iterative scanline flood fill on an ImageData buffer. Marks pixels connected to
         * (sx, sy) matching the seed color exactly (4-way). Returns the filled region's
         * bounding box, or null if the seed already equals the fill color so the caller can
         * skip a no-op undo entry. Stack-based, never recurses. If fills ever feel slow:
         * add tolerance, push run-starts only, and use a flat Int32Array stack.
         */
        _drawingFlood(imgData, sx, sy, fillRGB) {
            const { data, width: W, height: H } = imgData;
            if (sx < 0 || sy < 0 || sx >= W || sy >= H) return null;
            const seedIdx = (sy * W + sx) * 4;
            const tR = data[seedIdx];
            const tG = data[seedIdx + 1];
            const tB = data[seedIdx + 2];
            const tA = data[seedIdx + 3];
            if (tR === fillRGB.r && tG === fillRGB.g && tB === fillRGB.b && tA === 255) {
                return null;
            }
            const mask = new Uint8Array(W * H);
            let minX = sx, minY = sy, maxX = sx, maxY = sy;
            const matches = (px, py) => {
                if (mask[py * W + px]) return false;
                const i = (py * W + px) * 4;
                return (
                    data[i] === tR &&
                    data[i + 1] === tG &&
                    data[i + 2] === tB &&
                    data[i + 3] === tA
                );
            };
            const stack = [[sx, sy]];
            while (stack.length) {
                const [x, y] = stack.pop();
                if (!matches(x, y)) continue;
                let lx = x;
                while (lx > 0 && matches(lx - 1, y)) lx--;
                let rx = x;
                while (rx < W - 1 && matches(rx + 1, y)) rx++;
                for (let i = lx; i <= rx; i++) {
                    mask[y * W + i] = 1;
                }
                if (lx < minX) minX = lx;
                if (rx > maxX) maxX = rx;
                if (y < minY) minY = y;
                if (y > maxY) maxY = y;
                if (y > 0) {
                    for (let i = lx; i <= rx; i++) {
                        if (matches(i, y - 1)) stack.push([i, y - 1]);
                    }
                }
                if (y < H - 1) {
                    for (let i = lx; i <= rx; i++) {
                        if (matches(i, y + 1)) stack.push([i, y + 1]);
                    }
                }
            }
            return { mask, minX, minY, maxX, maxY };
        },

        /**
         * Sample visible canvas color under the pointer; sets drawingColor.
         * Pointer coords come in document space; we map to device pixels via the canvas's
         * actual backing store (which already includes both the doc→display scale and DPR).
         */
        drawingSampleColor(e) {
            const canvas = this._drawingCanvasEl;
            const ctx = this._drawingCtx;
            if (!canvas || !ctx) return;
            const docW = this.drawingDocW;
            const docH = this.drawingDocH;
            if (!docW || !docH) return;
            const { x, y } = this._drawingCanvasCoords(e);
            this.drawingRedraw();
            let ix = Math.floor((x / docW) * canvas.width);
            let iy = Math.floor((y / docH) * canvas.height);
            ix = Math.max(0, Math.min(ix, canvas.width - 1));
            iy = Math.max(0, Math.min(iy, canvas.height - 1));
            const pix = ctx.getImageData(ix, iy, 1, 1).data;
            this.drawingColor = this._drawingRgbToHex(pix[0], pix[1], pix[2]);
        },

        /**
         * Paint-bucket flood fill at the click point. Renders current state to an off-screen
         * canvas at doc resolution, flood-fills from the clicked pixel, and stores only the
         * cropped delta as a 'fill' op so existing undo/redo works unchanged. Cropping keeps
         * memory proportional to filled area, not canvas area.
         */
        async drawingFill(e) {
            if (this.currentMediaType !== 'drawing' || !this.currentMedia) return;
            const docW = this._drawingClampDim(this.drawingDocW, CONFIG.DRAWING_DEFAULT_DOC_W);
            const docH = this._drawingClampDim(this.drawingDocH, CONFIG.DRAWING_DEFAULT_DOC_H);
            if (!docW || !docH) return;
            const { x, y } = this._drawingCanvasCoords(e);
            const sx = Math.floor(x);
            const sy = Math.floor(y);
            if (sx < 0 || sy < 0 || sx >= docW || sy >= docH) return;
            const off = this._drawingRenderToOffscreen(docW, docH);
            if (!off) return;
            const offCtx = off.getContext('2d');
            if (!offCtx) return;
            const imgData = offCtx.getImageData(0, 0, docW, docH);
            const fillRGB = this._drawingHexToRgb(this.drawingColor);
            const result = this._drawingFlood(imgData, sx, sy, fillRGB);
            // Clicked on a pixel that's already the fill color (or out of bounds): no-op.
            if (!result) return;
            const w = result.maxX - result.minX + 1;
            const h = result.maxY - result.minY + 1;
            const overlay = new ImageData(w, h);
            const ovData = overlay.data;
            const { mask } = result;
            for (let py = 0; py < h; py++) {
                const srcRow = (result.minY + py) * docW + result.minX;
                const dstRow = py * w * 4;
                for (let px = 0; px < w; px++) {
                    if (mask[srcRow + px]) {
                        const di = dstRow + px * 4;
                        ovData[di] = fillRGB.r;
                        ovData[di + 1] = fillRGB.g;
                        ovData[di + 2] = fillRGB.b;
                        ovData[di + 3] = 255;
                    }
                }
            }
            let bitmap;
            try {
                bitmap = await createImageBitmap(overlay);
            } catch (err) {
                ErrorHandler.handle('drawing fill', err);
                return;
            }
            // Drawing may have closed (navigation, clear) while createImageBitmap awaited.
            if (this.currentMediaType !== 'drawing' || !this.currentMedia) {
                try { bitmap.close(); } catch (_) { /* ignore */ }
                return;
            }
            this._drawingCancelAutosave();
            this._drawingDisposeOps(this.drawingRedoStack);
            this.drawingRedoStack = [];
            this.drawingOps.push({
                type: 'fill',
                x: result.minX,
                y: result.minY,
                bitmap,
            });
            this.drawingRedraw();
            this._drawingScheduleAutosave();
        },

        /** True when there is a loaded bitmap and/or session strokes to clear away. */
        drawingClearEnabled() {
            if (this.currentMediaType !== 'drawing') return false;
            return !!(this.drawingHasRasterFromFile || (this.drawingOps && this.drawingOps.length > 0));
        },

        /**
         * Replace the in-memory drawing with a blank canvas and schedule save so the file on disk
         * becomes a fresh white PNG (same dimensions as the viewer). Drops the loaded raster.
         */
        async drawingClear() {
            if (this.currentMediaType !== 'drawing' || !this.currentMedia) return;
            if (!this._drawingBaseImage && this.drawingOps.length === 0) return;
            const ok = await this.confirmModalAsk({
                title: this.t('drawing.clear_title'),
                message: this.t('drawing.clear_confirm'),
                danger: true,
                confirmLabel: this.t('drawing.clear'),
            });
            if (!ok) return;
            this._drawingCancelAutosave();
            if (this._drawingObjectURL) {
                try {
                    URL.revokeObjectURL(this._drawingObjectURL);
                } catch (_) {
                    /* ignore */
                }
                this._drawingObjectURL = null;
            }
            this._drawingBaseImage = null;
            this.drawingHasRasterFromFile = false;
            this.drawingDraft = null;
            this.drawingIsPointerDown = false;
            this._drawingDisposeOps(this.drawingOps);
            this._drawingDisposeOps(this.drawingRedoStack);
            this.drawingOps = [];
            this.drawingRedoStack = [];
            this.drawingTextActive = false;
            this.drawingTextValue = '';
            this.drawingRedraw();
            this._drawingScheduleAutosave();
        },

        drawingPointerDown(e) {
            if (this.currentMediaType !== 'drawing' || e.button !== 0) return;
            const canvas = this._drawingCanvasEl;
            if (!canvas) return;
            const tool = this.drawingTool;
            if (tool === 'eyedropper') {
                e.preventDefault();
                this.drawingSampleColor(e);
                return;
            }
            if (tool === 'fill') {
                e.preventDefault();
                this.drawingFill(e);
                return;
            }
            if (tool === 'text') {
                e.preventDefault();
                this.drawingTextStart(e);
                return;
            }
            this._drawingCancelAutosave();
            canvas.setPointerCapture(e.pointerId);
            this._drawingPointerId = e.pointerId;
            const { x, y } = this._drawingCanvasCoords(e);
            this.drawingIsPointerDown = true;
            this._drawingDisposeOps(this.drawingRedoStack);
            this.drawingRedoStack = [];
            const lw = this.drawingLineWidth;
            const color = tool === 'eraser' ? CONFIG.DRAWING_BACKGROUND : this.drawingColor;
            if (tool === 'freehand' || tool === 'eraser') {
                this.drawingDraft = { type: 'stroke', color, lineWidth: lw, points: [[x, y]] };
            } else if (tool === 'line') {
                this.drawingDraft = { type: 'line', color, lineWidth: lw, x1: x, y1: y, x2: x, y2: y };
            } else if (tool === 'rect') {
                this.drawingDraft = { type: 'rect', color, lineWidth: lw, x, y, w: 0, h: 0 };
            } else if (tool === 'ellipse') {
                this.drawingDraft = { type: 'ellipse', color, lineWidth: lw, x, y, w: 0, h: 0 };
            }
            this.drawingRedraw();
        },

        drawingPointerMove(e) {
            if (!this.drawingIsPointerDown || this.currentMediaType !== 'drawing') return;
            const { x, y } = this._drawingCanvasCoords(e);
            const d = this.drawingDraft;
            if (!d) return;
            if (d.type === 'stroke') {
                const pts = d.points;
                const last = pts[pts.length - 1];
                const dx = x - last[0];
                const dy = y - last[1];
                if (dx * dx + dy * dy < 1) return;
                pts.push([x, y]);
                this._drawingScheduleRedraw();
                return;
            }
            if (d.type === 'line') {
                d.x2 = x;
                d.y2 = y;
            } else if (d.type === 'rect' || d.type === 'ellipse') {
                d.w = x - d.x;
                d.h = y - d.y;
            }
            this._drawingScheduleRedraw();
        },

        drawingPointerUp(e) {
            if (!this.drawingIsPointerDown || this.currentMediaType !== 'drawing') return;
            const canvas = this._drawingCanvasEl;
            if (canvas && this._drawingPointerId === e.pointerId) {
                try {
                    canvas.releasePointerCapture(e.pointerId);
                } catch (_) {
                    /* ignore */
                }
            }
            this._drawingPointerId = null;
            this.drawingIsPointerDown = false;
            const d = this.drawingDraft;
            this.drawingDraft = null;
            if (!d) {
                this.drawingRedraw();
                return;
            }
            if (d.type === 'stroke') {
                if (!d.points || d.points.length < 2) {
                    this.drawingRedraw();
                    return;
                }
                this.drawingOps.push({
                    type: 'stroke',
                    color: d.color,
                    lineWidth: d.lineWidth,
                    points: d.points.slice(),
                });
            } else if (d.type === 'line') {
                const dx = d.x2 - d.x1;
                const dy = d.y2 - d.y1;
                if (dx * dx + dy * dy < 4) {
                    this.drawingRedraw();
                    return;
                }
                this.drawingOps.push({
                    type: 'line',
                    color: d.color,
                    lineWidth: d.lineWidth,
                    x1: d.x1,
                    y1: d.y1,
                    x2: d.x2,
                    y2: d.y2,
                });
            } else if (d.type === 'rect' || d.type === 'ellipse') {
                if (Math.abs(d.w) < 2 && Math.abs(d.h) < 2) {
                    this.drawingRedraw();
                    return;
                }
                this.drawingOps.push({
                    type: d.type,
                    color: d.color,
                    lineWidth: d.lineWidth,
                    x: d.x,
                    y: d.y,
                    w: d.w,
                    h: d.h,
                });
            }
            this.drawingRedraw();
            this._drawingScheduleAutosave();
        },

        drawingUndo() {
            if (this.drawingOps.length === 0) return;
            this.drawingRedoStack.push(this.drawingOps.pop());
            this.drawingRedraw();
            this._drawingScheduleAutosave();
        },

        drawingRedo() {
            if (this.drawingRedoStack.length === 0) return;
            this.drawingOps.push(this.drawingRedoStack.pop());
            this.drawingRedraw();
            this._drawingScheduleAutosave();
        },

        /**
         * Text tool — single-line, commit-once. Clicking spawns a floating input at the click
         * point; Enter or blur rasterizes it into a 'text' op (drawn in DOC space via
         * ctx.fillText so it scales with the canvas). Esc cancels. One op per commit, so
         * undo/redo needs no special handling.
         */
        drawingTextStart(e) {
            const canvas = this._drawingCanvasEl;
            if (!canvas) return;
            // If a previous input was still open (e.g. mobile pointerdown before blur fires),
            // commit it first so we never lose typed text.
            if (this.drawingTextActive) {
                this.drawingTextCommit();
            }
            // CSS coords are stored relative to the WRAP (the input's offset parent), not the
            // canvas: the wrap is a flex container that centers the canvas, so when the canvas
            // is narrower than the wrap there are gutters on either side that would otherwise
            // shift the floating input away from the click point.
            const wrap = this.$refs.drawingCanvasWrap || canvas.parentElement;
            const wrapRect = wrap.getBoundingClientRect();
            const { x: docX, y: docY } = this._drawingCanvasCoords(e);
            this.drawingTextDocX = docX;
            this.drawingTextDocY = docY;
            this.drawingTextCssX = e.clientX - wrapRect.left;
            this.drawingTextCssY = e.clientY - wrapRect.top;
            this.drawingTextDocFontSize = Math.max(14, this.drawingLineWidth * 6);
            this.drawingTextValue = '';
            this.drawingTextActive = true;
            this.drawingDraft = null;
            this.$nextTick(() => {
                const el = document.getElementById('drawing-text-input');
                if (!el) return;
                // Wipe any leftover text from a previous session before focusing — contenteditable
                // doesn't auto-clear from setting drawingTextValue alone.
                el.textContent = '';
                el.focus();
            });
        },

        /**
         * Normalize text-tool input: ctx.fillText renders line breaks as tofu, and Firefox
         * treats contenteditable="plaintext-only" as "true" so pasted newlines sneak into
         * textContent. Length is clamped so a giant paste can't bloat the op.
         */
        _drawingTextSanitize(s) {
            if (typeof s !== 'string' || s.length === 0) return '';
            const collapsed = s.replace(/[\r\n\t\v\f]+/g, ' ');
            return collapsed.length > 1024 ? collapsed.slice(0, 1024) : collapsed;
        },

        /**
         * Live preview for the text tool. The contenteditable div is transparent, so what the
         * user sees is drawingRedraw painting from drawingDraft — routing in-progress text
         * through the same ctx.fillText path as the commit guarantees zero pixel drift.
         */
        drawingTextOnInput(e) {
            if (!this.drawingTextActive) return;
            const text = this._drawingTextSanitize(e.target.textContent || '');
            this.drawingTextValue = text;
            if (text.length === 0) {
                this.drawingDraft = null;
            } else {
                this.drawingDraft = {
                    type: 'text',
                    color: this.drawingColor,
                    x: this.drawingTextDocX,
                    y: this.drawingTextDocY,
                    text,
                    fontSize: this.drawingTextDocFontSize,
                };
            }
            this._drawingScheduleRedraw();
        },

        drawingTextCommit() {
            if (!this.drawingTextActive) return;
            // Read straight from the DOM so we capture the very last keystroke even if the
            // @input event hasn't fired yet (it usually has, but Enter can race it).
            const el = document.getElementById('drawing-text-input');
            const raw = el ? (el.textContent || '') : (this.drawingTextValue || '');
            const text = this._drawingTextSanitize(raw).trim();
            const docX = this.drawingTextDocX;
            const docY = this.drawingTextDocY;
            const fontSize = this.drawingTextDocFontSize;
            const color = this.drawingColor;
            this.drawingTextActive = false;
            this.drawingTextValue = '';
            this.drawingDraft = null;
            if (el) el.textContent = '';
            if (!text) {
                this.drawingRedraw();
                return;
            }
            this._drawingDisposeOps(this.drawingRedoStack);
            this.drawingRedoStack = [];
            this.drawingOps.push({
                type: 'text',
                color,
                x: docX,
                y: docY,
                text,
                fontSize,
            });
            this.drawingRedraw();
            this._drawingScheduleAutosave();
        },

        drawingTextCancel() {
            if (!this.drawingTextActive) return;
            this.drawingTextActive = false;
            this.drawingTextValue = '';
            this.drawingDraft = null;
            const el = document.getElementById('drawing-text-input');
            if (el) el.textContent = '';
            this.drawingRedraw();
        },

        /**
         * Persist the flattened canvas to disk (Ctrl+S, autosave). Same feedback as saveNote:
         * header "Saved" only — never clears stroke undo/redo or reloads the image; stacks reset when
         * opening another drawing via initDrawingViewer().
         */
        async drawingSave() {
            if (!this.currentMedia || this.currentMediaType !== 'drawing') return;
            // Commit any in-progress text BEFORE the in-flight guard so the typed value
            // makes it into drawingOps before the next line wipes drawingDraft. Otherwise
            // Ctrl+S (or autosave) mid-typing would silently drop whatever the user just
            // typed from the saved PNG. drawingTextCommit will trigger another autosave,
            // but that's harmless — the next save just re-uploads the same bytes.
            if (this.drawingTextActive) {
                this.drawingTextCommit();
            }
            if (this._drawingSaveInFlight) {
                this._drawingSaveQueued = true;
                return;
            }
            this._drawingSaveInFlight = true;
            try {
                this._drawingCancelAutosave();
                this.drawingDraft = null;
                this.drawingIsPointerDown = false;
                // Render onto an off-screen canvas at the exact document size. This makes the
                // exported PNG byte-deterministic across devices: same ops, same dimensions →
                // identical bytes regardless of DPR, window size, or zoom level. The off-screen
                // canvas is allocated per save (microseconds for 1600×1000) so dimension changes
                // from a future "resize drawing" feature can never leak between saves.
                const docW = this._drawingClampDim(this.drawingDocW, CONFIG.DRAWING_DEFAULT_DOC_W);
                const docH = this._drawingClampDim(this.drawingDocH, CONFIG.DRAWING_DEFAULT_DOC_H);
                const off = this._drawingRenderToOffscreen(docW, docH);
                if (!off) return;
                // Keep the visible canvas in sync (cosmetic; UI doesn't have to wait for the upload).
                this.drawingRedraw();
                const blob = await new Promise((resolve, reject) => {
                    off.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob failed'))), 'image/png');
                });
                this.isSaving = true;
                try {
                    const enc = this._drawingEncodeMediaPath();
                    const res = await fetch(`/api/media/${enc}`, {
                        method: 'PUT',
                        body: blob,
                        headers: { 'Content-Type': 'image/png' },
                        credentials: 'same-origin',
                    });
                    if (!res.ok) {
                        const err = await res.json().catch(() => ({}));
                        let detail = err.detail;
                        if (Array.isArray(detail)) {
                            detail = detail.map((d) => d.msg || d).join(', ');
                        }
                        throw new Error(detail || res.statusText);
                    }
                    // Drawing file already in this.notes — only metadata changed
                    // (size/mtime). Bump locally instead of a full /api/notes scan.
                    const rec = this.notes.find(n => n.path === this.currentMedia);
                    if (rec) {
                        rec.size = blob.size;
                        rec.modified = this._isoNow();
                    }
                    this.lastSaved = true;
                    setTimeout(() => {
                        this.lastSaved = false;
                    }, CONFIG.SAVE_INDICATOR_DURATION);
                } catch (error) {
                    ErrorHandler.handle('save drawing', error);
                } finally {
                    this.isSaving = false;
                }
            } finally {
                this._drawingSaveInFlight = false;
                if (this._drawingSaveQueued) {
                    this._drawingSaveQueued = false;
                    queueMicrotask(() => {
                        if (this.currentMedia && this.currentMediaType === 'drawing') {
                            this.drawingSave();
                        }
                    });
                }
            }
        },
        
        // Single click entry point for the preview pane.
        handlePreviewClick(event) {
            if (this.toggleTaskFromPreview(event)) return;
            if (this.handleInternalLink(event)) return;

            if (!this.isChromelessReading) return;
            if (event.detail !== 1) return;
            const selection = window.getSelection?.();
            if (selection && selection.toString().length > 0) return;

            const target = event.target;
            if (target?.closest?.('a, button, input, textarea, select, label, summary, details, pre, code, img, video, audio, iframe, .note-properties, .reading-floating-bar')) {
                return;
            }

            const nextVisible = !this.readingControlsVisible;
            this.readingControlsVisible = nextVisible;
            if (nextVisible) {
                const scroller = event.currentTarget?.parentElement || this._domCache.previewContainer;
                this._readingControlsScrollTop = scroller ? scroller.scrollTop : 0;
            }
        },

        // Auto-hide floating reader controls when the user scrolls the preview pane.
        handlePreviewScroll(event) {
            if (!this.readingControlsVisible || this.isScrolling) return;
            const scrollTop = event.target?.scrollTop ?? 0;
            if (Math.abs(scrollTop - this._readingControlsScrollTop) > 12) {
                this.readingControlsVisible = false;
            }
        },

        /**
         * The checkbox a click should toggle: the box itself, or the one belonging to
         * the task item whose text was clicked. Returns null when the click was meant
         * for something else — following a link, playing a video, selecting text.
         */
        _taskBoxForClick(event) {
            const target = event.target;
            if (!target || !target.closest) return null;

            if (target.tagName === 'INPUT' && target.type === 'checkbox') return target;

            // Anything with its own click behaviour, plus code blocks, which people
            // click to read and copy rather than to tick something off.
            if (target.closest('a, img, video, audio, iframe, pre, button, label, summary')) return null;

            // detail > 1 is the second half of a double-click, which is someone
            // selecting a word rather than aiming at the item.
            if (event.detail !== 1) return null;
            const selection = window.getSelection();
            if (selection && !selection.isCollapsed) return null;

            const item = target.closest('li');
            if (!item) return null;

            // First box in document order belongs to this item unless it sits in a
            // nested one, which is the case when a plain bullet has task children.
            const box = item.querySelector('input[type="checkbox"][data-task-index]');
            return box && box.closest('li') === item ? box : null;
        },

        /**
         * Every task in the note to the opposite of the clicked one, so ticking one box
         * off a mixed list ticks the rest. A single assignment, so one Ctrl+Z undoes it.
         */
        _toggleAllTasksFromPreview(box) {
            const index = parseInt(box.getAttribute('data-task-index'), 10);
            if (!Number.isInteger(index)) return false;

            const taskLines = this._scanTaskLines(this.noteContent);
            const clickedLine = taskLines[index];
            if (clickedLine === undefined) return false;

            const lines = this.noteContent.split('\n');
            const clicked = lines[clickedLine].match(TASK_ITEM_RE);
            if (!clicked) return false;

            // Intent comes from the source, not the DOM: clicking the box has already
            // flipped the input, clicking the text next to it has not.
            const nextState = clicked[2] === ' ' ? 'x' : ' ';
            let changed = 0;

            for (const lineIdx of taskLines) {
                const updated = lines[lineIdx].replace(TASK_ITEM_RE, (m, prefix) => prefix + nextState);
                if (updated !== lines[lineIdx]) {
                    lines[lineIdx] = updated;
                    changed++;
                }
            }
            if (!changed) return true;

            this.noteContent = lines.join('\n');
            this.autoSave();
            this.toast(
                this.t(nextState === 'x' ? 'editor.tasks_all_checked' : 'editor.tasks_all_unchecked',
                    { changed, total: taskLines.length })
            );
            return true;
        },

        /** Tick/untick the clicked task item in the source. True when it was a task. */
        toggleTaskFromPreview(event) {
            const box = this._taskBoxForClick(event);
            if (!box) return false;

            // Ctrl (Cmd on a Mac) applies the change to every task in the note. Ctrl
            // leaves the text selection alone, unlike Shift, so the guards in
            // _taskBoxForClick hold for the box and the item text alike.
            if (event.ctrlKey || event.metaKey) return this._toggleAllTasksFromPreview(box);

            const index = parseInt(box.getAttribute('data-task-index'), 10);
            if (!Number.isInteger(index)) return false;

            // Rescanned per click: the note can change between render and click.
            const lineIdx = this._scanTaskLines(this.noteContent)[index];
            if (lineIdx === undefined) return false;

            const lines = this.noteContent.split('\n');
            const toggled = lines[lineIdx].replace(
                TASK_ITEM_RE,
                (match, prefix, state) => prefix + (state === ' ' ? 'x' : ' ')
            );
            if (toggled === lines[lineIdx]) return false;

            lines[lineIdx] = toggled;
            this.noteContent = lines.join('\n');
            this.autoSave();
            return true;
        },

        // Handle clicks on internal links in preview. Returns true when any <a href> was clicked.
        handleInternalLink(event) {
            // Check if clicked element is a link
            const link = event.target.closest('a');
            if (!link) return false;

            const href = link.getAttribute('href');
            if (!href) return false;

            // Check if it's an external link or API path (media files, etc.)
            // Safe external protocols: http, https, mailto, tel, ssh, ftp, sftp, and app deep links
            const externalProtocols = ['http://', 'https://', '//', 'mailto:', 'tel:', 'ssh:', 'ftp:', 'sftp:', 'slack:', 'discord:', 'teams:', 'vscode:', 'zoom:', 'whatsapp:', 'telegram:', 'signal:', 'spotify:', 'steam:', 'magnet:', '/api/'];
            if (externalProtocols.some(p => href.startsWith(p))) {
                return true; // Let external links and API paths work normally
            }

            // Prevent default navigation for internal links
            event.preventDefault();
            this.navigateInternalHref(href);
            return true;
        },

        openEditorLink(href) {
            const externalProtocols = ['http://', 'https://', '//', 'mailto:', 'tel:', 'ssh:', 'ftp:', 'sftp:', 'slack:', 'discord:', 'teams:', 'vscode:', 'zoom:', 'whatsapp:', 'telegram:', 'signal:', 'spotify:', 'steam:', 'magnet:', '/api/'];
            if (externalProtocols.some((protocol) => href.startsWith(protocol))) {
                window.open(href, '_blank', 'noopener,noreferrer');
                return true;
            }
            this.navigateInternalHref(href);
            return true;
        },

        navigateInternalHref(href) {
            // Parse href into note path and anchor (e.g., "note.md#section" -> notePath="note.md", anchor="section")
            const decodedHref = decodeURIComponent(href);
            const hashIndex = decodedHref.indexOf('#');
            const rawPath = hashIndex !== -1 ? decodedHref.substring(0, hashIndex) : decodedHref;
            const anchor = hashIndex !== -1 ? decodedHref.substring(hashIndex + 1) : null;

            // Root-relative hrefs like /folder/note are vault paths with a slash bolted
            // on, and vault paths carry none. Protocol-relative //host already returned
            // above as external, so nothing here can be a host.
            const notePath = rawPath.replace(/^\/+/, '');
            
            // If it's just an anchor link (#heading), scroll within current note
            if (!notePath && anchor) {
                this.scrollToAnchor(anchor);
                this.focusNoteSurface();
                return;
            }

            // Skip if no path
            if (!notePath) return;

            // Find the note by path (try exact match first, then with .md extension)
            let targetNote = this.notes.find(n =>
                n.path === notePath ||
                n.path === notePath + '.md'
            );
            
            if (!targetNote && this.currentNote) {
                // Resolve href relative to the current note's folder (standard
                // markdown behavior). Fixes `[X](sibling.md)` inside a subfolder
                // note — the vault-root exact match above misses it. Issue #262.
                const resolved = this.resolveMarkdownMediaPathForNote(this.currentNote, notePath);
                if (resolved && resolved !== notePath) {
                    const resolvedLower = resolved.toLowerCase();
                    targetNote = this.notes.find(n =>
                        n.path === resolved ||
                        n.path === resolved + '.md' ||
                        n.path.toLowerCase() === resolvedLower ||
                        n.path.toLowerCase() === resolvedLower + '.md'
                    );
                }
            }
            
            if (!targetNote) {
                // Try to find by name (in case link uses just the note name without path).
                // n.name stores the stem (no .md), so also compare against notePath
                // with any .md suffix stripped — otherwise `[X](FILE.md)` never
                // matches the "FILE" name. Issue #262.
                const notePathStem = notePath.replace(/\.md$/i, '');
                const notePathStemLower = notePathStem.toLowerCase();
                targetNote = this.notes.find(n => 
                    n.name === notePath || 
                    n.name === notePathStem ||
                    n.name.toLowerCase() === notePath.toLowerCase() ||
                    n.name.toLowerCase() === notePathStemLower
                );
            }

            if (!targetNote) {
                // Last resort: case-insensitive path matching
                targetNote = this.notes.find(n =>
                    n.path.toLowerCase() === notePath.toLowerCase() ||
                    n.path.toLowerCase() === (notePath + '.md').toLowerCase()
                );
            }

            if (targetNote) {
                // Load the note, then scroll to anchor if present
                this.loadNote(targetNote.path).then(() => {
                    if (anchor) {
                        // Small delay to ensure content is rendered
                        setTimeout(() => this.scrollToAnchor(anchor), 100);
                    }
                    this.focusNoteSurface();
                });
            } else {
                this.confirmModalAsk({
                    message: this.t('notes.create_from_link', { path: notePath }),
                    danger: false,
                    title: this.t('sidebar.new_note'),
                    confirmLabel: this.t('common.create'),
                }).then((ok) => {
                    if (ok) this.createNote(null, notePath);
                });
            }
        },

        // Scroll to an anchor (heading) by slug - reuses outline data
        scrollToAnchor(anchor) {
            // Normalize the anchor (GitHub-style slug)
            const targetSlug = anchor
                .toLowerCase()
                .replace(/[^\w\s-]/g, '')
                .replace(/\s+/g, '-')
                .replace(/-+/g, '-');

            // Find matching heading in outline
            const heading = this.outline.find(h => h.slug === targetSlug);

            if (heading) {
                this.scrollToHeading(heading);
            } else {
                // Fallback: try to find heading by exact text match
                const headingByText = this.outline.find(h =>
                    h.text.toLowerCase().replace(/\s+/g, '-') === anchor.toLowerCase()
                );
                if (headingByText) {
                    this.scrollToHeading(headingByText);
                }
            }
        },


        cancelDrag() {
            // Cancel any active drag operation (triggered by ESC key)
            this.draggedItem = null;
            this.dropTarget = null;
            this.dragOverFolder = null;
            // Reset styles - only query elements with drag-over class (more efficient)
            document.querySelectorAll('.folder-item').forEach(el => el.style.opacity = '1');
            document.querySelectorAll('.note-item').forEach(el => el.style.opacity = '1');
            document.querySelectorAll('.drag-over').forEach(el => el.classList.remove('drag-over'));
        },

        // Wait for the last write before a path changes. Keep editing enabled,
        // but hold subsequent saves until the server confirms the destination.
        async mutateNotePath(endpoint, oldPath, newPath, applyLocal) {
            if (!await this.flushNoteSave() || this._noteMutation) return false;
            this._noteMutation = true;
            const activePath = this.currentNote;
            try {
                const response = await fetch(endpoint, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ oldPath, newPath })
                });
                if (!response.ok) {
                    const error = await response.json().catch(() => ({}));
                    throw new Error(error.detail || 'Server returned error');
                }
                applyLocal();
                if (activePath && this.currentNote !== activePath) {
                    this.currentNoteName = this._tabName(this.currentNote);
                    document.title = `${this.currentNoteName} - ${this.appName}`;
                    window.history.replaceState(
                        { notePath: this.currentNote, homepageFolder: this.selectedHomepageFolder || '' },
                        '', '/' + encodeVaultPath(this.currentNote.replace(/\.md$/i, ''))
                    );
                }
                this._noteCache.clear();
                await this.loadSharedNotePaths();
                return true;
            } catch (error) {
                ErrorHandler.handle('move or rename', error);
                return false;
            } finally {
                this._noteMutation = false;
                // Includes keystrokes made while the move was in flight. On a
                // failed move the original path remains active and can be saved.
                await this.saveNote();
            }
        },

        async onFolderDrop(targetFolderPath) {
            if (this.dropTarget === 'editor' || !this.draggedItem) return;
            const { path: draggedPath, type: draggedType } = this.draggedItem;
            const isFolder = draggedType === 'folder';
            const isNote = draggedType === 'note';
            const isMedia = !isFolder && !isNote;
            const filename = draggedPath.split('/').pop();
            const newPath = targetFolderPath ? `${targetFolderPath}/${filename}` : filename;
            if (newPath === draggedPath) return;
            if (isFolder && (targetFolderPath === draggedPath || targetFolderPath.startsWith(draggedPath + '/'))) {
                this.toast(this.t('folders.cannot_move_into_self'), { type: 'warning' });
                return;
            }
            if (!isFolder && !this.notes.some(n => n.path === draggedPath)) return;
            const endpoint = isFolder ? '/api/folders/move' : isMedia ? '/api/media/move' : '/api/notes/move';
            await this.mutateNotePath(endpoint, draggedPath, newPath, () => {
                if (isFolder) {
                    this._optimisticRenameFolderTree(draggedPath, newPath);
                    const prefix = draggedPath + '/';
                    this.favorites = this.favorites.map(f => f.startsWith(prefix) ? newPath + '/' + f.substring(prefix.length) : f);
                    this.favoritesSet = new Set(this.favorites);
                    this.saveFavorites();
                    if (this.expandedFolders.has(draggedPath)) {
                        this.expandedFolders.delete(draggedPath);
                        this.expandedFolders.add(newPath);
                        this.saveExpandedFolders();
                    }
                    if (this.currentNote.startsWith(prefix)) this.currentNote = newPath + '/' + this.currentNote.substring(prefix.length);
                    this._retargetTabsUnder(draggedPath, newPath);
                } else {
                    this._optimisticRenameNote(draggedPath, newPath);
                    if (isNote && this.favoritesSet.has(draggedPath)) {
                        this.favorites = this.favorites.map(f => f === draggedPath ? newPath : f);
                        this.favoritesSet = new Set(this.favorites);
                        this.saveFavorites();
                    }
                    if (this.currentNote === draggedPath) this.currentNote = newPath;
                    if (this.currentMedia === draggedPath) this.currentMedia = newPath;
                    if (isNote) this._updateTabPath(draggedPath, newPath);
                }
                this._rebuildTreeAfterMutation();
            });
        },


        // Load a specific note
        async loadNote(notePath, updateHistory = true, searchQuery = '') {
            const navigationId = ++this._noteNavigationId;
            try {
                if (!await this.flushNoteSave() || this._noteMutation || navigationId !== this._noteNavigationId) return false;

                const sourceHash = this._noteBaseHash;

                // Close mobile sidebar when a note is selected
                this.mobileSidebarOpen = false;

                // Use prefetch cache if available and fresh (30-second TTL)
                const _cached = this._noteCache.get(notePath);
                let data;
                if (_cached && (Date.now() - _cached.timestamp < 30000)) {
                    this._noteCache.delete(notePath);
                    this._noteCache.set(notePath, _cached); // refresh LRU order
                    this._staleServerSignature = _cached.signature || '';
                    this._saveTabCache(notePath, _cached.data);
                    data = _cached.data;
                } else {
                    // Check localStorage tab cache for instant display (stale-while-revalidate)
                    const _tabCached = this._loadTabCache(notePath);
                    if (_tabCached) {
                        data = { content: _tabCached.content, hash: _tabCached.hash, backlinks: _tabCached.backlinks };
                        this._staleServerSignature = '';
                        // Always revalidate in background to keep cache fresh and detect server changes
                        this._revalidateTabBackground(notePath, data.hash);
                    } else {
                        this.loadingNote = true;
                        const response = await fetch(`/api/notes/${encodeVaultPath(notePath)}`);

                        if (navigationId !== this._noteNavigationId) return false;
                        // Check if note exists
                        if (!response.ok) {
                            if (response.status === 404) {
                                if (!await this.flushNoteSave() || navigationId !== this._noteNavigationId) return false;
                                // Note not found - remove any tab pointing at it, then redirect home
                                this._removeTabByPath(notePath);
                                window.history.replaceState({ homepageFolder: this.selectedHomepageFolder || '' }, '', '/');
                                this.currentNote = '';
                                this.noteContent = '';
                                this.closeMediaViewer();
                                this.loadingNote = false;
                                document.title = this.appName;
                                return;
                            }
                            throw new Error(`HTTP error! status: ${response.status}`);
                        }

                        this._staleServerSignature = response.headers.get('etag') || response.headers.get('last-modified') || '';
                        data = await response.json();
                        this._saveTabCache(notePath, data);
                        this.loadingNote = false;
                    }
                }

                // Typing may continue while the target note is fetched.
                if (navigationId !== this._noteNavigationId) return false;
                if (this.currentNote === notePath && (this.noteContent !== this._savedContent || this._noteBaseHash !== sourceHash)) return false;
                if (!await this.flushNoteSave() || this._noteMutation || navigationId !== this._noteNavigationId) return false;
                this.loadingNote = false;
                this._noteSession++;
                this._noteBaseHash = data.hash;
                this._staleServerHash = null;
                this.currentNote = notePath;
                this._lastRenderedContent = ''; // Clear render cache for new note
                this._lastRenderedNote = '';
                this._cachedRenderedHTML = '';
                this._initializedVideoSources = new Set(); // Clear video cache for new note
                this.noteContent = data.content;
                this._savedContent = data.content;
                this.staleContent = false;
                this.staleServerContent = '';
                this._staleCheckInFlight = false;
                // Note: scroll restoration happens later in the post-$nextTick block below
                // (where the existing scrollToTop call used to live), via _restoreNoteScroll().
                // Doing it there means a single, unified restore path instead of two racing
                // ones. See the post-$nextTick block for the full timing rationale.
                this.currentNoteName = notePath.split('/').pop().replace('.md', '');
                this.closeMediaViewer(); // Clear image viewer when loading a note
                this.readingControlsVisible = false;
                this.shareInfo = null; // Reset share info for new note

                // Update browser tab title
                document.title = `${this.currentNoteName} - ${this.appName}`;
                this.lastSaved = false;

                // Extract outline for TOC panel
                this.extractOutline(data.content);

                // Store backlinks from API response
                this.backlinks = data.backlinks || [];

                // Initialize undo/redo history for this note (with cursor at start)
                this.undoHistory = [{ content: data.content, cursorPos: 0 }];
                this.redoHistory = [];
                this.hasPendingHistoryChanges = false;

                // Update browser URL and history
                if (updateHistory) {
                    // Encode the path properly (spaces become %20, etc.)
                    const pathWithoutExtension = notePath.replace('.md', '');
                    // Encode each path segment to handle special characters
                    const encodedPath = pathWithoutExtension.split('/').map(segment => encodeURIComponent(segment)).join('/');
                    let url = `/${encodedPath}`;
                    // Add search query parameter if present
                    if (searchQuery) {
                        url += `?search=${encodeURIComponent(searchQuery)}`;
                    }
                    window.history.pushState(
                        {
                            notePath: notePath,
                            searchQuery: searchQuery,
                            homepageFolder: this.selectedHomepageFolder || '' // Save current folder state
                        },
                        '',
                        url
                    );
                }

                // Calculate stats if plugin enabled
                if (this.statsPluginEnabled) {
                    this.calculateStats();
                }

                // Parse frontmatter metadata
                this.parseMetadata();

                // Store search query for highlighting
                if (searchQuery) {
                    this.currentSearchHighlight = searchQuery;
                } else {
                    // Clear highlights if no search query
                    this.currentSearchHighlight = '';
                }

                // Expand folder tree to show the loaded note
                this.expandFolderForNote(notePath);

                // Add to tab bar (or switch to existing tab)
                this.addTab(notePath);

                // Use $nextTick twice to ensure Alpine.js has time to:
                // 1. First tick: expand folders and update DOM
                // 2. Second tick: highlight the note and setup everything else
                this.$nextTick(() => {
                    this.$nextTick(async () => {
                        await this.syncEditorSurface();
                        this.refreshDOMCache();
                        this.setupScrollSync();
                        // First pass: editor is ready (textarea reflows synchronously). Preview
                        // may still have scrollHeight=0 because the markdown render pipeline
                        // (marked + MathJax + Mermaid + syntax highlighting) is async.
                        this._restoreNoteScroll();
                        // Second pass on a later frame: by now the preview pane has typically
                        // rendered and laid out, so its scrollTop write actually sticks. The
                        // helper is idempotent — re-running for the editor is a no-op.
                        requestAnimationFrame(() => {
                            requestAnimationFrame(() => {
                                this._restoreNoteScroll();
                            });
                        });

                        // Apply or clear search highlighting
                        if (searchQuery) {
                            // Pass true to focus editor when loading from search result
                            this.highlightSearchTerm(searchQuery, true);
                        } else {
                            this.clearSearchHighlights();
                        }

                        // Scroll note into view in sidebar if needed
                        this.scrollNoteIntoView(notePath);
                    });
                });

            } catch (error) {
                ErrorHandler.handle('load note', error);
                return false;
            } finally {
                if (navigationId === this._noteNavigationId) this.loadingNote = false;
            }
        },

        // Load item (note or media) from URL path
        loadItemFromURL() {
            // Get path from URL (e.g., /folder/note or /folder/image.png)
            let path = window.location.pathname;

            // Strip .md extension if present (for MKdocs/Zensical integration)
            if (path.toLowerCase().endsWith('.md')) {
                path = path.slice(0, -3);
                // Update URL bar to show clean path without .md
                window.history.replaceState(null, '', path);
            }

            // Skip if root path or static assets
            if (path === '/' || path.startsWith('/static/') || path.startsWith('/api/')) {
                return;
            }

            // Remove leading slash and decode URL encoding (e.g., %20 -> space)
            const decodedPath = decodeURIComponent(path.substring(1));

            // Check if this is a media file (image, audio, video, PDF)
            const matchedItem = this.notes.find(n => n.path === decodedPath);

            if (matchedItem && matchedItem.type !== 'note') {
                // It's a media file, view it
                this.viewMedia(decodedPath, matchedItem.type, false); // false = don't update history
            } else {
                // It's a note, add .md extension and load it
                const notePath = decodedPath + '.md';

                // Parse query string for search parameter
                const urlParams = new URLSearchParams(window.location.search);
                const searchParam = urlParams.get('search');

                // Try to load the note directly - the backend will handle 404 if it doesn't exist
                // This is more robust than checking the frontend notes list
                this.loadNote(notePath, false, searchParam || '');

                // If there's a search parameter, populate the search box and trigger search
                if (searchParam) {
                    this.searchQuery = searchParam;
                    // Trigger search to populate results list
                    this.searchNotes();
                }
            }
        },

        // Highlight search term in editor and preview
        highlightSearchTerm(query, focusEditor = false) {
            if (!query || !query.trim()) {
                this.clearSearchHighlights();
                return;
            }

            const searchTerm = query.trim();

            if (this.editorMode === 'live-preview' && this.viewMode === 'edit' && this._livePreviewEditor) {
                this.clearPreviewSearchHighlights();
                const result = this._livePreviewEditor.setSearch(searchTerm, 0, { focus: focusEditor });
                this.totalMatches = result.total;
                this.currentMatchIndex = result.activeIndex;
                return;
            }

            this._livePreviewEditor?.clearSearch();

            // Highlight in editor (textarea)
            this.highlightInEditor(searchTerm, focusEditor);

            // Highlight in preview (rendered HTML)
            this.highlightInPreview(searchTerm);
        },

        // Highlight search term in the editor textarea
        highlightInEditor(searchTerm, shouldFocus = false) {
            const editor = this._domCache.editor || document.getElementById('editor');
            if (!editor) return;

            // For textarea, we can't directly highlight text, but we can scroll to first match
            const content = editor.value;
            const lowerContent = content.toLowerCase();
            const lowerTerm = searchTerm.toLowerCase();
            const index = lowerContent.indexOf(lowerTerm);

            if (index !== -1) {
                // Calculate line number to scroll to
                const textBefore = content.substring(0, index);
                const lineNumber = textBefore.split('\n').length;

                // Scroll to approximate position
                const lineHeight = 20; // Approximate line height in pixels
                editor.scrollTop = (lineNumber - 5) * lineHeight; // Scroll a bit above to show context

                // Only focus and select if explicitly requested (e.g., from search result click)
                if (shouldFocus) {
                    editor.focus();
                    editor.setSelectionRange(index, index + searchTerm.length);

                    // Blur immediately so the selection stays visible but editor isn't focused
                    setTimeout(() => editor.blur(), 100);
                }
            }
        },

        // Highlight search term in the preview pane
        highlightInPreview(searchTerm) {
            const preview = document.querySelector('.markdown-preview');
            if (!preview) return;

            // Remove existing highlights
            this.clearSearchHighlights();

            // Create a tree walker to find all text nodes
            const walker = document.createTreeWalker(
                preview,
                NodeFilter.SHOW_TEXT,
                null,
                false
            );

            const textNodes = [];
            let node;
            while (node = walker.nextNode()) {
                // Skip code blocks and pre tags
                if (node.parentElement.tagName === 'CODE' ||
                    node.parentElement.tagName === 'PRE') {
                    continue;
                }
                textNodes.push(node);
            }

            const lowerTerm = searchTerm.toLowerCase();
            let matchIndex = 0;

            // Highlight matches in text nodes
            textNodes.forEach(textNode => {
                const text = textNode.textContent;
                const lowerText = text.toLowerCase();

                if (lowerText.includes(lowerTerm)) {
                    const fragment = document.createDocumentFragment();
                    let lastIndex = 0;
                    let index;

                    while ((index = lowerText.indexOf(lowerTerm, lastIndex)) !== -1) {
                        // Add text before match
                        if (index > lastIndex) {
                            fragment.appendChild(
                                document.createTextNode(text.substring(lastIndex, index))
                            );
                        }

                        // Add highlighted match
                        const mark = document.createElement('mark');
                        mark.className = 'search-highlight';
                        mark.setAttribute('data-match-index', matchIndex);
                        mark.textContent = text.substring(index, index + searchTerm.length);

                        // First match is active (styled via CSS)
                        if (matchIndex === 0) {
                            mark.classList.add('active-match');
                        }

                        fragment.appendChild(mark);
                        matchIndex++;

                        lastIndex = index + searchTerm.length;
                    }

                    // Add remaining text
                    if (lastIndex < text.length) {
                        fragment.appendChild(
                            document.createTextNode(text.substring(lastIndex))
                        );
                    }

                    // Replace text node with highlighted fragment
                    textNode.parentNode.replaceChild(fragment, textNode);
                }
            });

            // Update total matches and reset current index
            this.totalMatches = matchIndex;
            this.currentMatchIndex = matchIndex > 0 ? 0 : -1;

            // Scroll to first match
            if (this.totalMatches > 0) {
                this.scrollToMatch(0);
            }
        },

        // Navigate to next search match
        nextMatch() {
            if (this.totalMatches === 0) return;

            this.currentMatchIndex = (this.currentMatchIndex + 1) % this.totalMatches;
            if (this.editorMode === 'live-preview' && this.viewMode === 'edit' && this._livePreviewEditor) {
                const result = this._livePreviewEditor.setSearch(
                    this.currentSearchHighlight,
                    this.currentMatchIndex
                );
                this.currentMatchIndex = result.activeIndex;
                return;
            }
            this.scrollToMatch(this.currentMatchIndex);
        },

        // Navigate to previous search match
        previousMatch() {
            if (this.totalMatches === 0) return;

            this.currentMatchIndex = (this.currentMatchIndex - 1 + this.totalMatches) % this.totalMatches;
            if (this.editorMode === 'live-preview' && this.viewMode === 'edit' && this._livePreviewEditor) {
                const result = this._livePreviewEditor.setSearch(
                    this.currentSearchHighlight,
                    this.currentMatchIndex
                );
                this.currentMatchIndex = result.activeIndex;
                return;
            }
            this.scrollToMatch(this.currentMatchIndex);
        },

        // Scroll to a specific match index
        scrollToMatch(index) {
            if (this.editorMode === 'live-preview' && this.viewMode === 'edit' && this._livePreviewEditor) {
                const result = this._livePreviewEditor.setSearch(this.currentSearchHighlight, index);
                this.totalMatches = result.total;
                this.currentMatchIndex = result.activeIndex;
                return;
            }
            const preview = document.querySelector('.markdown-preview');
            if (!preview) return;

            const allMatches = preview.querySelectorAll('mark.search-highlight');
            if (index < 0 || index >= allMatches.length) return;

            // Update styling - make current match prominent (via CSS class)
            allMatches.forEach((mark, i) => {
                mark.classList.toggle('active-match', i === index);
            });

            // Scroll to the match
            const targetMatch = allMatches[index];
            const previewContainer = this._domCache.previewContainer;
            if (previewContainer && targetMatch) {
                const elementTop = targetMatch.offsetTop;
                previewContainer.scrollTop = elementTop - 100; // Scroll with some offset
            }
        },

        // Clear search highlights
        clearPreviewSearchHighlights() {
            const preview = document.querySelector('.markdown-preview');
            if (!preview) return;

            const highlights = preview.querySelectorAll('mark.search-highlight');
            highlights.forEach(mark => {
                const text = document.createTextNode(mark.textContent);
                mark.parentNode.replaceChild(text, mark);
            });

            // Normalize text nodes to merge adjacent text nodes
            preview.normalize();
        },

        clearSearchHighlights() {
            this._livePreviewEditor?.clearSearch();
            this.clearPreviewSearchHighlights();

            // Reset match counters
            this.totalMatches = 0;
            this.currentMatchIndex = -1;
        },

        // =====================================================
        // DROPDOWN MENU SYSTEM
        // =====================================================

        // Shift+click always forces the chooser regardless of newButtonAction.
        toggleNewDropdown(event) {
            const wantsChooser =
                (event && event.shiftKey) ||
                !this.newButtonAction ||
                this.newButtonAction === 'chooser';

            if (wantsChooser) {
                this._openNewDropdownChooser(event);
                return;
            }

            switch (this.newButtonAction) {
                case 'note':     this.createNote();         break;
                case 'folder':   this.createFolder();       break;
                case 'template': this.openTemplateModal();  break;
                case 'drawing':  this.createNewDrawing();   break;
                default:         this._openNewDropdownChooser(event);
            }
        },

        _openNewDropdownChooser(event) {
            this.showNewDropdown = true;

            if (event && event.target) {
                const rect = event.target.getBoundingClientRect();
                let top = rect.bottom + 4;
                let left = rect.left;

                const dropdownWidth = 200;
                const dropdownHeight = 150;
                if (left + dropdownWidth > window.innerWidth) {
                    left = rect.right - dropdownWidth;
                }
                if (top + dropdownHeight > window.innerHeight) {
                    top = rect.top - dropdownHeight - 4;
                }

                this.dropdownPosition = { top, left };
            }
        },

        openTemplateModal() {
            this.showNewDropdown = false;
            this.mobileSidebarOpen = false;
            const hasLastUsed = !!this.lastUsedTemplate &&
                this.availableTemplates.some(t => t.name === this.lastUsedTemplate);
            this.selectedTemplate = hasLastUsed ? this.lastUsedTemplate : '';
            this.newTemplateNoteName = this.autoFillNoteTitle ? this._autoTitleTimestamp() : '';
            this.showTemplateModal = true;
            // Only steal focus when the modal is one-Enter-away from submission.
            if (hasLastUsed) {
                this.$nextTick(() => {
                    const el = document.getElementById('template-note-name-input');
                    if (el) {
                        el.focus();
                        el.select();
                    }
                });
            }
        },

        closeDropdown() {
            this.showNewDropdown = false;
            this.dropdownTargetFolder = null; // Reset folder context
        },

        /**
         * Parent folder for new note/folder/drawing from the + menu when no explicit path is passed.
         * Same rules as the create-name modal: '' = vault root; otherwise a folder path (e.g. folder1/sub).
         */
        inferredNewItemTargetFolder() {
            if (this.dropdownTargetFolder !== null && this.dropdownTargetFolder !== undefined) {
                return this.dropdownTargetFolder;
            }
            return this.selectedHomepageFolder || '';
        },

        // =====================================================
        // UNIFIED CREATION FUNCTIONS (reusable from anywhere)
        // =====================================================

        // Switch to split view (if in preview-only mode) and focus editor for new notes
        focusEditorForNewNote() {
            // Only switch if in preview-only mode - don't disturb edit or split mode
            if (this.viewMode === 'preview') {
                this.viewMode = this.editorMode === 'live-preview' ? 'edit' : 'split';
                this.saveViewMode();
            }
            // Focus the editor after a short delay to ensure DOM is updated
            this.$nextTick(() => {
                if (this.editorMode === 'live-preview' && this._livePreviewEditor) {
                    this._livePreviewEditor.focus();
                    return;
                }
                const editor = document.getElementById('note-editor');
                if (editor) editor.focus();
            });
        },

        async createNote(folderPath = null, directPath = null) {
            if (directPath) {
                const notePath = directPath.endsWith('.md') ? directPath : `${directPath}.md`;
                if (this.notePathTaken(notePath)) {
                    this.toast(this.t('notes.already_exists', { name: notePath }), { type: 'warning' });
                    return;
                }
                await this._finalizeCreateNote(notePath);
                return;
            }
            const explicitTarget = folderPath !== null && folderPath !== undefined ? folderPath : undefined;
            this.openCreateNameModal('note', explicitTarget);
        },

        /**
         * @param {'note'|'folder'} kind
         * @param {string|undefined} explicitTargetFolder - if set, use as parent folder context ("" = root)
         */
        openCreateNameModal(kind, explicitTargetFolder = undefined) {
            const targetFolder =
                explicitTargetFolder !== undefined ? explicitTargetFolder : this.inferredNewItemTargetFolder();
            this.closeDropdown();
            this.mobileSidebarOpen = false;
            this.createNameModalKind = kind;
            this.createNameModalTargetFolder = targetFolder;
            this.createNameModalInput =
                (kind === 'note' && this.autoFillNoteTitle) ? this._autoTitleTimestamp() : '';
            this.showCreateNameModal = true;
            this.$nextTick(() => {
                const el = document.getElementById('create-name-modal-input');
                if (el) {
                    el.focus();
                    el.select();
                }
            });
        },

        // Zettelkasten-style yyyymmddHHMMSS in local time.
        _autoTitleTimestamp() {
            const d = new Date();
            const pad = (n) => String(n).padStart(2, '0');
            return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}` +
                   `${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
        },

        closeCreateNameModal() {
            this.showCreateNameModal = false;
            this.createNameModalInput = '';
        },

        cancelCreateNameModal() {
            this.closeCreateNameModal();
        },

        createNameModalHelpText() {
            const tf = this.createNameModalTargetFolder;
            if (this.createNameModalKind === 'note') {
                return tf
                    ? this.t('notes.prompt_name_in_folder', { folder: tf })
                    : this.t('notes.prompt_name_with_path');
            }
            return tf
                ? this.t('folders.prompt_name_in_folder', { folder: tf })
                : this.t('folders.prompt_name_with_path');
        },

        createNameModalTitle() {
            return this.createNameModalKind === 'note'
                ? this.t('sidebar.new_note')
                : this.t('sidebar.new_folder');
        },

        createNameModalLabel() {
            return this.createNameModalKind === 'note'
                ? this.t('notes.prompt_name')
                : this.t('folders.prompt_name');
        },

        async submitCreateNameModal() {
            const rawName = (this.createNameModalInput || '').trim();
            if (!rawName) {
                this.closeCreateNameModal();
                return;
            }
            const targetFolder = this.createNameModalTargetFolder;
            const kind = this.createNameModalKind;

            if (kind === 'note') {
                const validation = targetFolder
                    ? FilenameValidator.validateFilename(rawName)
                    : FilenameValidator.validatePath(rawName);
                if (!validation.valid) {
                    this.toast(this.getValidationErrorMessage(validation, 'note'), { type: 'warning' });
                    return;
                }
                const validatedName = validation.sanitized;
                const notePath = targetFolder
                    ? `${targetFolder}/${validatedName}.md`
                    : (validatedName.endsWith('.md') ? validatedName : `${validatedName}.md`);
                if (this.notePathTaken(notePath)) {
                    this.toast(this.t('notes.already_exists', { name: notePath }), { type: 'warning' });
                    return;
                }
                const ok = await this._finalizeCreateNote(notePath);
                if (ok) this.closeCreateNameModal();
                return;
            }

            const validation = targetFolder
                ? FilenameValidator.validateFilename(rawName)
                : FilenameValidator.validatePath(rawName);
            if (!validation.valid) {
                this.toast(this.getValidationErrorMessage(validation, 'folder'), { type: 'warning' });
                return;
            }
            const validatedName = validation.sanitized;
            const folderPath = targetFolder ? `${targetFolder}/${validatedName}` : validatedName;
            const existingFolder = this.allFolders.find(folder => folder.toLowerCase() === folderPath.toLowerCase());
            if (existingFolder) {
                this.toast(this.t('folders.already_exists', { name: validatedName }), { type: 'warning' });
                return;
            }
            const ok = await this._finalizeCreateFolder(folderPath, targetFolder);
            if (ok) this.closeCreateNameModal();
        },

        async _finalizeCreateNote(notePath) {
            // Optimistic add — sidebar reflects the new note instantly. Server
            // confirms; on failure we resync silently.
            this._optimisticAddNote(notePath, { content: '' });
            const folderPart = notePath.includes('/') ? notePath.substring(0, notePath.lastIndexOf('/')) : '';
            if (folderPart) this.expandedFolders.add(folderPart);
            this._rebuildTreeAfterMutation();

            try {
                const response = await fetch(`/api/notes/${encodeVaultPath(notePath)}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ content: '' })
                });
                if (!response.ok) throw new Error('Server returned error');
                await this.loadNote(notePath);
                this.focusEditorForNewNote();
                return true;
            } catch (error) {
                ErrorHandler.handle('create note', error);
                await this.loadNotes({ silent: true });
                return false;
            }
        },

        async _finalizeCreateFolder(folderPath, targetFolder) {
            this._optimisticAddFolder(folderPath);
            if (targetFolder) this.expandedFolders.add(targetFolder);
            this.expandedFolders.add(folderPath);
            this._rebuildTreeAfterMutation();

            try {
                const response = await fetch('/api/folders', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ path: folderPath })
                });
                if (!response.ok) throw new Error('Server returned error');
                this.goToHomepageFolder(folderPath);
                return true;
            } catch (error) {
                ErrorHandler.handle('create folder', error);
                await this.loadNotes({ silent: true });
                return false;
            }
        },

        // --- MD file upload ---

        // Compute the full note path for an uploaded file given a base filename.
        // Returns null if the filename fails validation (non-.md extension, reserved name,
        // forbidden chars, or an invalid targetFolder path).
        resolveUploadPath(filename, targetFolder) {
            // Reject anything that isn't a .md file (case-insensitive)
            if (!/\.md$/i.test(filename)) return null;
            const nameWithoutExt = filename.slice(0, -3);
            const validation = FilenameValidator.validateFilename(nameWithoutExt);
            if (!validation.valid) return null;
            // Validate the target folder path before interpolating it
            if (targetFolder) {
                if (!FilenameValidator.validatePath(targetFolder).valid) return null;
            }
            const base = `${validation.sanitized}.md`;
            return targetFolder ? `${targetFolder}/${base}` : base;
        },

        // Find a non-conflicting path by appending -1, -2, … to the stem.
        // reserved: Set of paths already committed in the current batch (prevents two
        // files in the same drop from being renamed to the same candidate).
        // Returns null if no candidate is found within 999 tries.
        autoRename(path, reserved = new Set()) {
            const stem = path.replace(/\.md$/, '');
            let n = 1;
            while (
                n <= 999 &&
                (this.notes.some(note => note.path === `${stem}-${n}.md`) ||
                reserved.has(`${stem}-${n}.md`))
            ) n++;
            return n <= 999 ? `${stem}-${n}.md` : null;
        },

        // Entry point for both drag-and-drop and the file <input>.
        // fromDragDrop=true: ignore dropdownTargetFolder (may be stale from a prior interaction).
        // fromDragDrop=false (button): use dropdownTargetFolder set by the folder right-click context.
        async handleFileUploadDrop(files, fromDragDrop = false, targetFolderOverride = null) {
            const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB per file
            try {
                const mdFiles = Array.from(files).filter(f => /\.md$/i.test(f.name));
                if (!mdFiles.length) {
                    this.toast('No .md files found in the selection.', { type: 'warning' });
                    return;
                }

                // Folder targeting: drag-and-drop always uses the browsed homepage folder (or root).
                // Button path preserves dropdownTargetFolder set when the dropdown was opened.
                // Editor drops pass the open note's folder.
                let targetFolder;
                if (targetFolderOverride !== null) {
                    targetFolder = targetFolderOverride;
                } else if (!fromDragDrop && this.dropdownTargetFolder !== null && this.dropdownTargetFolder !== undefined) {
                    targetFolder = this.dropdownTargetFolder;
                } else {
                    targetFolder = this.selectedHomepageFolder || '';
                }

                const queue = [];
                const rejected = []; // filenames that failed validation
                for (const file of mdFiles) {
                    if (file.size > MAX_FILE_BYTES) {
                        rejected.push(`${file.name} (too large, max 5 MB)`);
                        continue;
                    }
                    const path = this.resolveUploadPath(file.name, targetFolder);
                    if (!path) {
                        rejected.push(file.name);
                        continue;
                    }
                    const content = await new Promise((resolve, reject) => {
                        const reader = new FileReader();
                        reader.onload = e => resolve(e.target.result);
                        reader.onerror = () => reject(new Error(`Could not read ${file.name}`));
                        reader.readAsText(file, 'utf-8');
                    });
                    const conflict = this.notePathTaken(path);
                    queue.push({ filename: file.name, path, content, conflict, resolution: 'overwrite' });
                }

                if (rejected.length) {
                    this.toast(`${rejected.length} file(s) skipped: ${rejected.join(', ')}`, { type: 'warning' });
                }
                if (!queue.length) return;

                this.uploadQueue = queue;
                this.showUploadModal = true;
            } catch (err) {
                this.toast(`Could not read file: ${err.message}`, { type: 'error' });
            }
        },

        // Called when the user clicks Upload in the confirmation modal.
        async commitUploads() {
            this.uploadInProgress = true;
            const results = { success: [], skipped: [], errors: [] };
            const committedPaths = new Set(); // prevents in-batch rename collisions

            for (const item of this.uploadQueue) {
                if (item.resolution === 'skip') {
                    results.skipped.push(item.filename);
                    continue;
                }

                const finalPath = item.resolution === 'rename'
                    ? this.autoRename(item.path, committedPaths)
                    : item.path;

                if (!finalPath) {
                    results.errors.push(item.filename);
                    continue;
                }

                try {
                    const response = await fetch(`/api/notes/${encodeVaultPath(finalPath)}`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ content: item.content }),
                    });
                    if (response.ok) {
                        results.success.push(finalPath);
                        committedPaths.add(finalPath);
                    } else {
                        results.errors.push(item.filename);
                    }
                } catch {
                    results.errors.push(item.filename);
                }
            }

            if (results.success.length > 0) await this.loadNotes();
            this.uploadInProgress = false;
            this.showUploadModal = false;
            this.uploadQueue = [];

            if (results.errors.length) {
                this.toast(`Uploaded ${results.success.length} note(s). Failed: ${results.errors.join(', ')}`, { type: 'warning' });
            } else if (results.skipped.length && !results.success.length) {
                this.toast('All files were skipped.', { type: 'info' });
            }
        },

        // Drag event handlers — wired to window via x-on in index.html.
        onUploadDragEnter(e) {
            if (!e.dataTransfer || !e.dataTransfer.types.includes('Files')) return;
            // The textarea editor handles its own file drops (media inline, .md via the
            // upload dialog), so the full-screen overlay must not cover it.
            if (e.target?.closest?.('.editor-textarea')) return;
            this.uploadDragCounter++;
            this.uploadDragActive = true;
        },

        onUploadDragLeave() {
            this.uploadDragCounter = Math.max(0, this.uploadDragCounter - 1);
            if (this.uploadDragCounter === 0) this.uploadDragActive = false;
        },

        onUploadDrop(e) {
            this.uploadDragCounter = 0;
            this.uploadDragActive = false;
            // Folder drops call stopPropagation so they never reach window.
            // Editor drops call preventDefault but not stopPropagation — guard catches those.
            if (e.defaultPrevented) return;
            e.preventDefault();
            this.handleFileUploadDrop(e.dataTransfer.files, true);
        },

        async createFolder(parentPath = null) {
            const explicitTarget = parentPath !== null && parentPath !== undefined ? parentPath : undefined;
            this.openCreateNameModal('folder', explicitTarget);
        },

        renameFolder(folderPath, currentName) {
            this.renameFolderPath = folderPath;
            this.renameFolderOldName = currentName;
            this.renameFolderInput = currentName;
            this.showRenameFolderModal = true;
            this.mobileSidebarOpen = false;
            this.$nextTick(() => {
                const el = document.getElementById('rename-folder-modal-input');
                if (el) {
                    el.focus();
                    el.select();
                }
            });
        },

        closeRenameFolderModal() {
            this.showRenameFolderModal = false;
            this.renameFolderPath = '';
            this.renameFolderOldName = '';
            this.renameFolderInput = '';
        },

        cancelRenameFolderModal() {
            this.closeRenameFolderModal();
        },

        /**
         * Theme-styled confirm dialog (replaces window.confirm).
         * @param {{ message: string, title?: string, danger?: boolean, confirmLabel?: string, cancelLabel?: string }} options
         * @returns {Promise<boolean>}
         */
        confirmModalAsk(options = {}) {
            const { message, title, danger = true, confirmLabel, cancelLabel } = options;
            return new Promise((resolve) => {
                this.confirmModalTitle = title || this.t('common.confirm_title');
                this.confirmModalMessage = message || '';
                this.confirmModalDanger = danger;
                this.confirmModalConfirmLabel = confirmLabel
                    || (danger ? this.t('common.delete') : this.t('common.ok'));
                this.confirmModalCancelLabel = cancelLabel || this.t('common.cancel');
                this._confirmModalResolve = resolve;
                this.showConfirmModal = true;
                this.mobileSidebarOpen = false;
            });
        },

        confirmModalConfirm() {
            this._confirmModalFinish(true);
        },

        confirmModalCancel() {
            this._confirmModalFinish(false);
        },

        _confirmModalFinish(ok) {
            if (!this._confirmModalResolve) return;
            this.showConfirmModal = false;
            const fn = this._confirmModalResolve;
            this._confirmModalResolve = null;
            fn(!!ok);
        },

        async submitRenameFolderModal() {
            const folderPath = this.renameFolderPath;
            const currentName = this.renameFolderOldName;
            const newName = (this.renameFolderInput || '').trim();
            if (!newName || newName === currentName) {
                this.closeRenameFolderModal();
                return;
            }

            const validation = FilenameValidator.validateFilename(newName);
            if (!validation.valid) {
                this.toast(this.getValidationErrorMessage(validation, 'folder'), { type: 'warning' });
                return;
            }

            const validatedName = validation.sanitized;
            const pathParts = folderPath.split('/');
            pathParts[pathParts.length - 1] = validatedName;
            const newPath = pathParts.join('/');
            if (newPath !== folderPath && this.folderPathTaken(newPath)) {
                this.toast(this.t('folders.already_exists', { name: validatedName }), { type: 'warning' });
                return;
            }
            
            const ok = await this._finalizeRenameFolder(folderPath, newPath);
            if (ok) this.closeRenameFolderModal();
        },

        async _finalizeRenameFolder(folderPath, newPath) {
            return await this.mutateNotePath('/api/folders/rename', folderPath, newPath, () => {
                const folderPrefix = folderPath + '/';
                const newFolderPrefix = newPath + '/';
                this._optimisticRenameFolderTree(folderPath, newPath);
                this._rebuildTreeAfterMutation();
                if (this.expandedFolders.has(folderPath)) {
                    this.expandedFolders.delete(folderPath);
                    this.expandedFolders.add(newPath);
                }
                this.favorites = this.favorites.map(f => f.startsWith(folderPrefix) ? newFolderPrefix + f.substring(folderPrefix.length) : f);
                this.favoritesSet = new Set(this.favorites);
                this.saveFavorites();
                if (this.currentNote.startsWith(folderPrefix)) this.currentNote = newFolderPrefix + this.currentNote.substring(folderPrefix.length);
                this._retargetTabsUnder(folderPath, newPath);
            });
        },

        // Delete folder (cascade: every nested folder + note)
        async deleteFolder(folderPath, folderName) {
            const ok = await this.confirmModalAsk({
                message: this.t('folders.confirm_delete', { name: folderName }),
            });
            if (!ok) return;
            if (!await this.flushNoteSave() || this._noteMutation) return;

            const folderPrefix = folderPath + '/';

            this._optimisticRemoveFolderTree(folderPath);
            this._rebuildTreeAfterMutation();

            this.expandedFolders.delete(folderPath);
            const newFavorites = this.favorites.filter(f => !f.startsWith(folderPrefix));
            if (newFavorites.length !== this.favorites.length) {
                this.favorites = newFavorites;
                this.favoritesSet = new Set(newFavorites);
                this.saveFavorites();
            }
            if (this.currentNote && this.currentNote.startsWith(folderPrefix)) {
                this.currentNote = '';
                this.noteContent = '';
                document.title = this.appName;
            }
            this._removeTabsUnder(folderPath);
            const newStarred = this.starredFolders.filter(
                path => path !== folderPath && !path.startsWith(folderPrefix)
            );
            if (newStarred.length !== this.starredFolders.length) {
                this.starredFolders = newStarred;
                this.saveFavorites();
            }

            try {
                const response = await fetch(`/api/folders/${encodeURIComponent(folderPath)}`, {
                    method: 'DELETE',
                    headers: { 'Content-Type': 'application/json' }
                });
                if (!response.ok) throw new Error('Server returned error');
                this.loadTagsDebounced();
            } catch (error) {
                ErrorHandler.handle('delete folder', error);
                await this.loadNotes({ silent: true });
            }
        },

        // Auto-save with debounce
        autoSave({ recordHistory = true } = {}) {
            if (this.saveTimeout) {
                clearTimeout(this.saveTimeout);
            }

            this.lastSaved = false;

            // Push to undo history (but not during undo/redo operations)
            if (recordHistory && !this.isUndoRedo) {
                this.pushToHistory();
            }

            // Calculate stats in real-time if plugin enabled
            if (this.statsPluginEnabled) {
                this.calculateStats();
            }

            // Parse metadata in real-time
            this.parseMetadata();

            // Update outline (TOC) in real-time
            this.extractOutline(this.noteContent);

            this.saveTimeout = setTimeout(() => {
                // Commit to undo history when autosave triggers (same debounce timing)
                if (this.hasPendingHistoryChanges) {
                    this.commitToHistory();
                }
                this.saveTimeout = null;
                this.saveNote();
            }, this.autosaveDelayMs);
        },

        // Mark that we have pending changes (called on each keystroke)
        pushToHistory() {
            this.hasPendingHistoryChanges = true;
        },

        // Immediately commit pending changes to history (call before undo/redo)
        flushHistory() {
            if (this.hasPendingHistoryChanges) {
                this.commitToHistory();
            }
        },

        // Actually commit to undo history (internal)
        commitToHistory() {
            const editor = document.getElementById('note-editor');
            const cursorPos = editor ? editor.selectionStart : 0;

            // Only push if content actually changed from last history entry
            if (this.undoHistory.length > 0 &&
                this.undoHistory[this.undoHistory.length - 1].content === this.noteContent) {
                this.hasPendingHistoryChanges = false;
                return;
            }

            this.undoHistory.push({ content: this.noteContent, cursorPos });

            // Limit history size
            if (this.undoHistory.length > this.maxHistorySize) {
                this.undoHistory.shift();
            }

            // Clear redo history when new change is made
            this.redoHistory = [];
            this.hasPendingHistoryChanges = false;
        },

        // Undo last change
        undo() {
            if (!this.currentNote) return;

            // Flush any pending history changes first (so we don't lose unsaved edits)
            this.flushHistory();

            if (this.undoHistory.length <= 1) return;

            const editor = document.getElementById('note-editor');

            // Pop current state to redo history
            const currentState = this.undoHistory.pop();
            this.redoHistory.push(currentState);

            // Get previous state
            const previousState = this.undoHistory[this.undoHistory.length - 1];

            // Apply previous state
            this.isUndoRedo = true;
            this.noteContent = previousState.content;

            // Recalculate stats with new content
            if (this.statsPluginEnabled) {
                this.calculateStats();
            }

            // Restore cursor position from the state we're going back to
            this.$nextTick(() => {
                this.saveNote();
                this.isUndoRedo = false;
                if (editor) {
                    setTimeout(() => {
                        const newPos = Math.min(previousState.cursorPos, this.noteContent.length);
                        editor.setSelectionRange(newPos, newPos);
                        editor.focus();
                    }, 0);
                }
            });
        },

        // Redo last undone change
        redo() {
            if (!this.currentNote) return;

            // Flush any pending history changes first
            this.flushHistory();

            if (this.redoHistory.length === 0) return;

            const editor = document.getElementById('note-editor');

            // Pop from redo history
            const nextState = this.redoHistory.pop();

            // Push to undo history
            this.undoHistory.push(nextState);

            // Apply next state
            this.isUndoRedo = true;
            this.noteContent = nextState.content;

            // Recalculate stats with new content
            if (this.statsPluginEnabled) {
                this.calculateStats();
            }

            // Restore cursor position from the state we're going forward to
            this.$nextTick(() => {
                this.saveNote();
                this.isUndoRedo = false;
                if (editor) {
                    setTimeout(() => {
                        const newPos = Math.min(nextState.cursorPos, this.noteContent.length);
                        editor.setSelectionRange(newPos, newPos);
                        editor.focus();
                    }, 0);
                }
            });
        },

        // Markdown formatting helpers
        getActiveEditorSelection() {
            if (this.editorMode === 'live-preview' && this._livePreviewEditor) {
                return this._livePreviewEditor.getSelection();
            }
            const editor = document.getElementById('note-editor');
            if (!editor) return { from: 0, to: 0 };
            return { from: editor.selectionStart, to: editor.selectionEnd };
        },

        getActiveEditorContext() {
            if (this.editorMode === 'live-preview' && this._livePreviewEditor) {
                return {
                    content: this._livePreviewEditor.getContent(),
                    selection: this._livePreviewEditor.getSelection(),
                };
            }
            return {
                content: this.noteContent,
                selection: this.getActiveEditorSelection(),
            };
        },

        applyEditorCommand(result) {
            if (!result?.changed) {
                if (result?.error === 'not-in-table') {
                    this.toast('Place the cursor inside a markdown table and try again.', { type: 'warning' });
                }
                return false;
            }

            if (this.editorMode === 'live-preview' && this._livePreviewEditor) {
                this._livePreviewEditor.replaceRange({
                    ...result.change,
                    selection: {
                        anchor: result.selection.from,
                        head: result.selection.to,
                    },
                    userEvent: 'input.complete',
                });
                this._livePreviewEditor.focus();
                return true;
            }

            const editor = document.getElementById('note-editor');
            if (!editor) return false;
            this.noteContent = result.text;
            this.$nextTick(() => {
                editor.setSelectionRange(result.selection.from, result.selection.to);
                editor.focus();
            });
            this.autoSave();
            this.updateSyntaxHighlight();
            return true;
        },

        runEditorFormat(type) {
            if (typeof EditorCommands === 'undefined') return false;
            const context = this.getActiveEditorContext();
            const result = EditorCommands.format(
                context.content,
                context.selection,
                type
            );
            return this.applyEditorCommand(result);
        },

        // Trim trailing whitespace from double-click word selections.
        // No-op on browsers that already exclude it (Firefox, Safari).
        trimSelectionTrailingSpace(event) {
            const editor = event && event.target;
            if (!editor) return;
            const start = editor.selectionStart;
            let end = editor.selectionEnd;
            if (start >= end) return;
            const text = editor.value;
            while (end > start && /\s/.test(text.charAt(end - 1))) end--;
            if (end !== editor.selectionEnd) {
                editor.setSelectionRange(start, end);
            }
        },

        wrapSelection(before, after, placeholder) {
            const editor = document.getElementById('note-editor');
            if (!editor) return;

            const start = editor.selectionStart;
            const end = editor.selectionEnd;
            const selectedText = this.noteContent.substring(start, end);

            // Push edge whitespace OUTSIDE inline wrappers — "**house **" is
            // invalid per CommonMark. Block wrappers (with \n) keep it intact.
            const isInline = !before.includes('\n') && !after.includes('\n');
            let leading = '', trailing = '', core = selectedText;
            if (isInline && selectedText) {
                const m = selectedText.match(/^(\s*)([\s\S]*?)(\s*)$/);
                leading = m[1];
                core = m[2];
                trailing = m[3];
            }
            const textToWrap = core || placeholder;

            // Build the new text
            const newText = leading + before + textToWrap + after + trailing;

            // Update content
            this.noteContent = this.noteContent.substring(0, start) + newText + this.noteContent.substring(end);

            this.$nextTick(() => {
                const coreStart = start + leading.length + before.length;
                const coreEnd = coreStart + textToWrap.length;
                editor.setSelectionRange(coreStart, coreEnd);
                editor.focus();
            });

            // Trigger autosave
            this.autoSave();
        },

        insertLink() {
            const editor = document.getElementById('note-editor');
            if (!editor) return;

            const start = editor.selectionStart;
            const end = editor.selectionEnd;
            const selectedText = this.noteContent.substring(start, end);

            // If text is selected, use it as link text; otherwise use placeholder
            const linkText = selectedText || 'link text';
            const linkUrl = 'url';

            // Build the markdown link
            const newText = `[${linkText}](${linkUrl})`;

            // Update content
            this.noteContent = this.noteContent.substring(0, start) + newText + this.noteContent.substring(end);

            // Set cursor position to select the URL part for easy editing
            this.$nextTick(() => {
                const urlStart = start + linkText.length + 3; // After "[linkText]("
                const urlEnd = urlStart + linkUrl.length;
                editor.setSelectionRange(urlStart, urlEnd);
                editor.focus();
            });

            // Trigger autosave
            this.autoSave();
        },

        // Prettify/align a markdown table at the cursor or selection
        prettifyTable() {
            const editor = document.getElementById('note-editor');
            if (!editor) return;

            const fullText = this.noteContent;
            const cursor = editor.selectionStart;
            const selEnd = editor.selectionEnd;

            let tableStart, tableEnd;
            const selectedText = fullText.substring(cursor, selEnd);

            if (selEnd > cursor && selectedText.includes('\n')) {
                // Multi-line selection -- snap to line boundaries
                let ls = cursor;
                while (ls > 0 && fullText[ls - 1] !== '\n') ls--;
                let le = selEnd;
                if (fullText[le - 1] === '\n') le--;
                while (le < fullText.length && fullText[le] !== '\n') le++;
                if (fullText[le] === '\n') le++;
                tableStart = ls;
                tableEnd = le;
            } else {
                // Auto-detect table block around cursor
                const allLines = fullText.split('\n');
                const isTableLine = (l) => l.trim().startsWith('|');

                const offsets = [];
                let off = 0;
                for (const line of allLines) {
                    offsets.push(off);
                    off += line.length + 1;
                }

                let cursorLine = allLines.length - 1;
                for (let i = 0; i < allLines.length; i++) {
                    if (offsets[i] + allLines[i].length >= cursor) {
                        cursorLine = i;
                        break;
                    }
                }

                if (!isTableLine(allLines[cursorLine])) {
                    this.toast('Place the cursor inside a markdown table and try again.', { type: 'warning' });
                    return;
                }

                let blockStart = cursorLine;
                while (blockStart > 0 && isTableLine(allLines[blockStart - 1])) blockStart--;
                let blockEnd = cursorLine;
                while (blockEnd < allLines.length - 1 && isTableLine(allLines[blockEnd + 1])) blockEnd++;

                tableStart = offsets[blockStart];
                const lastLineEnd = offsets[blockEnd] + allLines[blockEnd].length;
                tableEnd = fullText[lastLineEnd] === '\n' ? lastLineEnd + 1 : lastLineEnd;
            }

            const tableText = fullText.substring(tableStart, tableEnd);
            const lines = tableText.split('\n').filter(l => l.trim() !== '');

            if (lines.length < 2 || !lines[0].trim().startsWith('|')) {
                this.toast('Place the cursor inside a markdown table and try again.', { type: 'warning' });
                return;
            }

            const parseCells = (line) => {
                const trimmed = line.trim();
                const inner = trimmed.startsWith('|') ? trimmed.slice(1) : trimmed;
                const withoutTrailing = inner.endsWith('|') ? inner.slice(0, -1) : inner;
                return withoutTrailing.split('|').map(c => c.trim());
            };

            const isSepRow = (line) => {
                const t = line.trim();
                return t.startsWith('|') && /^[\|:\-\s]+$/.test(t) && t.includes('-');
            };
            const sepIdx = lines.findIndex(isSepRow);

            const parsed = lines.map(parseCells);
            const numCols = Math.max(...parsed.map(r => r.length));

            const parseAlign = (cell) => {
                const c = cell.trim();
                if (c.startsWith(':') && c.endsWith(':')) return 'center';
                if (c.endsWith(':')) return 'right';
                return 'left';
            };

            let alignments = Array(numCols).fill('left');
            if (sepIdx >= 0) {
                const sepAligns = parsed[sepIdx].map(parseAlign);
                alignments = Array.from({length: numCols}, (_, i) => sepAligns[i] || 'left');
            }

            const colWidths = Array(numCols).fill(3);
            parsed.forEach((row, ri) => {
                if (ri === sepIdx) return;
                row.forEach((cell, ci) => {
                    if (ci < numCols) colWidths[ci] = Math.max(colWidths[ci], cell.length);
                });
            });

            const renderRow = (cells) => {
                const parts = Array.from({length: numCols}, (_, ci) => {
                    return ' ' + (cells[ci] || '').padEnd(colWidths[ci]) + ' ';
                });
                return '|' + parts.join('|') + '|';
            };

            const renderSep = () => {
                const parts = alignments.map((align, ci) => {
                    const w = colWidths[ci];
                    let inner;
                    if (align === 'center') inner = ':' + '-'.repeat(Math.max(1, w - 2)) + ':';
                    else if (align === 'right') inner = '-'.repeat(Math.max(1, w - 1)) + ':';
                    else inner = '-'.repeat(w);
                    return ' ' + inner + ' ';
                });
                return '|' + parts.join('|') + '|';
            };

            const outLines = lines.map((_, i) => i === sepIdx ? renderSep() : renderRow(parsed[i]));
            if (sepIdx < 0) outLines.splice(1, 0, renderSep());

            const prettified = outLines.join('\n') + '\n';
            this.noteContent = fullText.substring(0, tableStart) + prettified + fullText.substring(tableEnd);

            this.$nextTick(() => {
                editor.setSelectionRange(tableStart, tableStart + prettified.length);
                editor.focus();
            });

            this.autoSave();
        },

        // Insert a markdown table placeholder
        insertTable() {
            const editor = document.getElementById('note-editor');
            if (!editor) return;

            const cursorPos = editor.selectionStart;

            // Basic 3x3 table placeholder
            const table = `| Header 1 | Header 2 | Header 3 |
|----------|----------|----------|
| Cell 1   | Cell 2   | Cell 3   |
| Cell 4   | Cell 5   | Cell 6   |
`;

            // Add newline before if not at start of line
            const textBefore = this.noteContent.substring(0, cursorPos);
            const needsNewlineBefore = textBefore.length > 0 && !textBefore.endsWith('\n');
            const prefix = needsNewlineBefore ? '\n\n' : '';

            // Insert the table
            this.noteContent = textBefore + prefix + table + this.noteContent.substring(cursorPos);

            // Position cursor at first header for easy editing
            this.$nextTick(() => {
                const newPos = cursorPos + prefix.length + 2; // After "| "
                editor.setSelectionRange(newPos, newPos + 8); // Select "Header 1"
                editor.focus();
            });

            // Trigger autosave
            this.autoSave();
        },

        // Format selected text or insert formatting at cursor
        formatText(type) {
            return this.runEditorFormat(type);
        },

        // Insert a line prefix (for headings, lists, quotes)
        insertLinePrefix(prefix, placeholder) {
            const editor = document.getElementById('note-editor');
            if (!editor) return;

            const start = editor.selectionStart;
            const end = editor.selectionEnd;
            const selectedText = this.noteContent.substring(start, end);
            const beforeText = this.noteContent.substring(0, start);
            const afterText = this.noteContent.substring(end);

            // Check if at start of line
            const atLineStart = beforeText.endsWith('\n') || beforeText === '';
            const newline = atLineStart ? '' : '\n';

            let replacement;
            if (selectedText) {
                // Prefix each line of selection
                replacement = newline + selectedText.split('\n').map((line, i) => {
                    // For numbered lists, increment the number
                    if (prefix === '1. ') return `${i + 1}. ${line}`;
                    return prefix + line;
                }).join('\n');
            } else {
                replacement = newline + prefix + placeholder;
            }

            this.noteContent = beforeText + replacement + afterText;

            this.$nextTick(() => {
                if (selectedText) {
                    editor.setSelectionRange(start + newline.length, start + replacement.length);
                } else {
                    const placeholderStart = start + newline.length + prefix.length;
                    editor.setSelectionRange(placeholderStart, placeholderStart + placeholder.length);
                }
                editor.focus();
            });

            this.autoSave();
        },

        // Drain saves before leaving or moving a note. A failed/conflicted save
        // leaves the editor intact so the user can retry or resolve the conflict.
        async flushNoteSave() {
            if (this._noteMutation) return false;
            if (this.saveTimeout) {
                clearTimeout(this.saveTimeout);
                this.saveTimeout = null;
            }
            this.flushHistory();
            return await this.saveNote();
        },

        // All callers share one drain promise, including navigation awaiting a
        // save that autosave already started. New typing is sent on the next pass.
        async saveNote() {
            if (this._noteMutation) return false;
            if (this._savePromise) return await this._savePromise;
            if (!this.currentNote) return true;
            if (this.staleContent) return false;
            if (this.noteContent === this._savedContent) return true;
            this.isSaving = true;
            this.lastSaved = false;
            this._savePromise = this.drainNoteSaves();
            try {
                return await this._savePromise;
            } finally {
                this._savePromise = null;
                this.isSaving = false;
            }
        },

        async drainNoteSaves() {
            const notePath = this.currentNote;
            const session = this._noteSession;
            try {
                do {
                    if (this.staleContent) return false;
                    const submittedContent = this.noteContent;
                    const response = await fetch(`/api/notes/${encodeVaultPath(notePath)}`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ content: submittedContent, base_hash: this._noteBaseHash })
                    });
                    // Never apply an old request's acknowledgment to another
                    // document, even if the user returned to the same path.
                    if (this.currentNote !== notePath || this._noteSession !== session) return false;
                    if (response.status === 409) {
                        const fresh = await fetch(`/api/notes/${encodeVaultPath(notePath)}`);
                        if (!fresh.ok) throw new Error('Cannot reload the conflicting note');
                        const remote = await fresh.json();
                        if (this.currentNote !== notePath || this._noteSession !== session) return false;
                        this.staleServerContent = remote.content;
                        this._staleServerHash = remote.hash;
                        this.staleContent = true;
                        this._noteCache.delete(notePath);
                        this._clearTabCache(notePath);
                        return false;
                    }
                    if (!response.ok) throw new Error('Server returned error');
                    const saved = await response.json();
                    if (this.currentNote !== notePath || this._noteSession !== session) return false;
                    this._savedContent = submittedContent;
                    this._noteBaseHash = saved.hash;
                    this._staleServerSignature = '';
                    this._noteCache.delete(notePath);
                    this._saveTabCache(notePath, { content: submittedContent, hash: saved.hash, backlinks: this.backlinks });

                    const note = this.notes.find(n => n.path === notePath);
                    if (note) {
                        note.modified = new Date().toISOString();
                        note.size = new Blob([submittedContent]).size;
                        note.tags = this.parseTagsFromContent(submittedContent);
                    }
                    this.loadTagsDebounced();
                    if (this.selectedTags.length > 0) this.buildFolderTree();
                } while (this.noteContent !== this._savedContent);

                this.lastSaved = true;
                setTimeout(() => {
                    if (this.currentNote === notePath && this._noteSession === session) this.lastSaved = false;
                }, CONFIG.SAVE_INDICATOR_DURATION);
                return true;
            } catch (error) {
                ErrorHandler.handle('save note', error);
                return false;
            }
        },

        // Check if the current note was modified on another device since we last loaded/saved it
        acceptServerContentIfPristine(serverContent, signature = '', hash = null) {
            if (this.isSaving || this._noteMutation || this.noteContent !== this._savedContent) return false;

            // The refresh happens unprompted (a background poll, or returning to
            // the tab), so the reading position and cursor have to survive it —
            // otherwise a note being read silently jumps back to the top.
            const caret = this.captureEditorCaret();

            this.replaceLivePreviewDocument(serverContent, { resetHistory: true });
            this.noteContent = serverContent;
            this._savedContent = serverContent;
            this._noteBaseHash = hash;
            this._staleServerHash = null;
            this._noteCache.delete(this.currentNote);
            this._saveTabCache(this.currentNote, { content: serverContent, hash, backlinks: this.backlinks });
            this._staleServerSignature = signature || this._staleServerSignature;
            this.staleContent = false;
            this.staleServerContent = '';
            this.extractOutline(serverContent);
            this.parseMetadata();
            if (this.statsPluginEnabled) this.calculateStats();
            this.undoHistory = [{ content: serverContent, cursorPos: 0 }];
            this.redoHistory = [];
            this.hasPendingHistoryChanges = false;

            this.$nextTick(() => {
                requestAnimationFrame(() => {
                    this._restoreNoteScroll();
                    this.restoreEditorCaret(caret, serverContent.length);
                });
            });
            this.toast(this.t('editor.note_refreshed_from_server'), { type: 'info' });
            return true;
        },

        /**
         * Caret to restore after an unprompted content refresh.
         *
         * Distinct from getActiveEditorSelection(), which the formatting
         * helpers use: Classic reports a caret here only when the textarea
         * actually has focus, so a background refresh never drags the caret
         * into an editor the reader was not using.
         */
        captureEditorCaret() {
            if (this.editorMode === 'live-preview' && this._livePreviewEditor) {
                return this._livePreviewEditor.getSelection();
            }
            const editor = this._domCache.editor;
            if (!editor || document.activeElement !== editor) return null;
            return { from: editor.selectionStart, to: editor.selectionEnd };
        },

        /** Re-apply offsets from captureEditorCaret(), clamped to new content. */
        restoreEditorCaret(selection, maxOffset) {
            if (!selection) return;
            const clamp = (value) => Math.max(0, Math.min(Number(value) || 0, maxOffset));
            const from = clamp(selection.from);
            const to = clamp(selection.to);

            if (this.editorMode === 'live-preview' && this._livePreviewEditor) {
                this._livePreviewEditor.setSelection(from, to);
                return;
            }
            const editor = this._domCache.editor;
            if (editor) editor.setSelectionRange(from, to);
        },

        async checkNoteStale() {
            const notePath = this.currentNote; // snapshot before async gap
            if (!notePath || this._staleCheckInFlight || this.isSaving || this._noteMutation) return;
            const baseHash = this._noteBaseHash;
            const session = this._noteSession;

            this._staleCheckInFlight = true;
            try {
                const response = await fetch(`/api/notes/${encodeVaultPath(notePath)}`);
                if (!response.ok) return;

                if (this.currentNote !== notePath) return;

                const responseSignature = response.headers.get('etag') || response.headers.get('last-modified') || '';
                if (responseSignature && this._staleServerSignature && responseSignature === this._staleServerSignature) {
                    return; // signature unchanged — skip content parse
                }

                const data = await response.json();
                const serverContent = data.content;

                // User navigated away while the request was in-flight — discard result
                if (this.currentNote !== notePath || this._noteSession !== session || this.isSaving || this._noteMutation || this._noteBaseHash !== baseHash) return;

                this._staleServerSignature = responseSignature || this._staleServerSignature;

                if (serverContent === this._savedContent) return; // no remote change
                if (this.acceptServerContentIfPristine(serverContent, responseSignature, data.hash)) return;

                // Preserve unsaved local edits and ask which version should win.
                this.staleServerContent = serverContent;
                this._staleServerHash = data.hash;
                this.staleContent = true;
            } catch (_) {
                // Network error — ignore
            } finally {
                this._staleCheckInFlight = false;
            }
        },

        // Replace editor content with the server version
        reloadFromServer() {
            if (this.saveTimeout) {
                clearTimeout(this.saveTimeout);
                this.saveTimeout = null;
            }
            this.replaceLivePreviewDocument(this.staleServerContent, { resetHistory: true });
            this.noteContent = this.staleServerContent;
            this._savedContent = this.staleServerContent;
            this._noteBaseHash = this._staleServerHash;
            this._staleServerHash = null;
            this._noteCache.delete(this.currentNote);
            this._saveTabCache(this.currentNote, { content: this.noteContent, hash: this._noteBaseHash, backlinks: this.backlinks });
            this._staleServerSignature = '';
            this.extractOutline(this.staleServerContent);
            // Reset undo history so Ctrl+Z can't walk back to the conflicting local version
            this.undoHistory = [{ content: this.staleServerContent, cursorPos: 0 }];
            this.redoHistory = [];
            this.hasPendingHistoryChanges = false;
            this.staleContent = false;
            this.staleServerContent = '';
        },

        // Save local version to server, discarding the remote change
        keepMyVersion() {
            this._noteBaseHash = this._staleServerHash;
            this._staleServerHash = null;
            this.staleContent = false;
            this.staleServerContent = '';
            this.saveNote();
        },

        // Rename current note
        async renameNote() {
            if (!this.currentNote) return;

            const oldPath = this.currentNote;
            const newName = this.currentNoteName.trim();

            if (!newName) {
                this.toast(this.t('notes.empty_name'), { type: 'warning' });
                return;
            }

            // Validate the new name (single segment, no path separators)
            const validation = FilenameValidator.validateFilename(newName);
            if (!validation.valid) {
                this.toast(this.getValidationErrorMessage(validation, 'note'), { type: 'warning' });
                // Reset the name in the UI
                this.currentNoteName = oldPath.split('/').pop().replace('.md', '');
                return;
            }

            const validatedName = validation.sanitized;
            const folder = oldPath.split('/').slice(0, -1).join('/');
            const newPath = folder ? `${folder}/${validatedName}.md` : `${validatedName}.md`;

            if (oldPath === newPath) return;

            // Check if a note with the new name already exists
            const existingNote = this.notePathTaken(newPath) ? { path: newPath } : null;
            if (existingNote) {
                this.toast(this.t('notes.already_exists', { name: validatedName }), { type: 'warning' });
                // Reset the name in the UI
                this.currentNoteName = oldPath.split('/').pop().replace('.md', '');
                return;
            }

            const renamed = await this.mutateNotePath('/api/notes/move', oldPath, newPath, () => {
                this._optimisticRenameNote(oldPath, newPath);
                this._rebuildTreeAfterMutation();
                if (this.favoritesSet.has(oldPath)) {
                    this.favorites = this.favorites.map(f => f === oldPath ? newPath : f);
                    this.favoritesSet = new Set(this.favorites);
                    this.saveFavorites();
                }
                if (this.currentNote === oldPath) this.currentNote = newPath;
                this._updateTabPath(oldPath, newPath);
            });
            if (!renamed && this.currentNote === oldPath) this.currentNoteName = this._tabName(oldPath);
        },

        // Delete current note
        async deleteCurrentNote() {
            if (!this.currentNote) return;

            // Just call deleteNote with current note details
            await this.deleteNote(this.currentNote, this.currentNoteName);
        },

        // Delete any note from sidebar
        async deleteNote(notePath, noteName) {
            const ok = await this.confirmModalAsk({
                message: this.t('notes.confirm_delete', { name: noteName }),
            });
            if (!ok) return;
            if (!await this.flushNoteSave() || this._noteMutation) return;

            // Optimistic: remove locally + clear current note + drop favorite
            // before the network round-trip. Sidebar refreshes in <1ms on any
            // vault size. On error we resync silently from disk.
            this._optimisticRemoveNote(notePath);
            this._rebuildTreeAfterMutation();

            if (this.favoritesSet.has(notePath)) {
                this.favorites = this.favorites.filter(f => f !== notePath);
                this.favoritesSet = new Set(this.favorites);
                this.saveFavorites();
            }

            if (this.currentNote === notePath) {
                this.currentNote = '';
                this.noteContent = '';
                this.currentNoteName = '';
                this._lastRenderedContent = '';
                this._lastRenderedNote = '';
                this._cachedRenderedHTML = '';
                document.title = this.appName;
                window.history.replaceState({}, '', '/');
            }
            this._removeTabByPath(notePath);

            try {
                const response = await fetch(`/api/notes/${encodeVaultPath(notePath)}`, { method: 'DELETE' });
                if (!response.ok) throw new Error('Server returned error');
                this.loadTagsDebounced();
            } catch (error) {
                ErrorHandler.handle('delete note', error);
                await this.loadNotes({ silent: true });
            }
        },

        // Search notes
        // Whether the query is worth sending. A single character matches most of
        // a vault and can't use the search index, so it reads every note to
        // answer something nobody wants — the sidebar shows its hint instead.
        isSearchable() {
            return this.searchQuery.trim().length >= CONFIG.SEARCH_MIN_QUERY_LENGTH;
        },

        debouncedSearchNotes() {
            if (this.searchDebounceTimeout) {
                clearTimeout(this.searchDebounceTimeout);
            }

            const hasTextSearch = this.isSearchable();
            if (!hasTextSearch) {
                this.isSearching = false;
                this.searchNotes();
                return;
            }

            this.isSearching = true;
            this.searchResults = [];

            this.searchDebounceTimeout = setTimeout(() => {
                this.searchNotes();
            }, CONFIG.SEARCH_DEBOUNCE_DELAY);
        },

        // Search notes by text (calls unified filter logic)
        async searchNotes() {
            await this.applyFilters();
        },

        loadMathJax() {
            if (window.MathJax?.typesetPromise) return Promise.resolve(window.MathJax);
            if (this._mathJaxPromise) return this._mathJaxPromise;

            this._mathJaxPromise = new Promise((resolve, reject) => {
                const script = document.createElement('script');
                script.src = '/static/vendor/mathjax/tex-mml-chtml.js';
                script.onload = async () => {
                    try {
                        await window.MathJax?.startup?.promise;
                        resolve(window.MathJax);
                    } catch (error) {
                        reject(error);
                    }
                };
                script.onerror = () => reject(new Error('MathJax failed to load'));
                document.head.appendChild(script);
            });
            return this._mathJaxPromise;
        },

        // Trigger MathJax typesetting after DOM update
        async typesetMath() {
            if (!/(?:\$\$|\\\[|\\\(|(^|[^\\])\$)/m.test(this.noteContent)) return;
            try {
                const mathJax = await this.loadMathJax();
                setTimeout(() => {
                    const previewContent = document.querySelector('.markdown-preview');
                    if (!previewContent) return;
                    mathJax.typesetPromise([previewContent]).catch((error) => {
                        console.error('MathJax typesetting failed:', error);
                    });
                }, 10);
            } catch (error) {
                console.error('MathJax failed to load:', error);
            }
        },
        
        /**
         * Mermaid's core is ~650 KB across two dozen chunks, so it is fetched on first
         * use rather than at page load: most notes contain no diagrams. Diagram types
         * then load on demand from ./chunks/ next to the module.
         */
        loadMermaid() {
            if (!window.mermaidReady) {
                window.mermaidReady = import('/static/vendor/mermaid/mermaid.esm.min.mjs')
                    .then((module) => (window.mermaid = module.default))
                    .catch((error) => {
                        console.error('Mermaid failed to load:', error);
                        window.mermaidReady = null; // let the next diagram retry
                        return null;
                    });
            }
            return window.mermaidReady;
        },
        
        // Render Mermaid diagrams
        async renderMermaid() {
            // Use requestAnimationFrame for better performance than setTimeout
            requestAnimationFrame(async () => {
                const previewContent = document.querySelector('.markdown-preview');
                if (!previewContent) return;
                
                // Find all code blocks with language 'mermaid'
                const mermaidBlocks = previewContent.querySelectorAll('pre code.language-mermaid');
                
                // Early return if no diagrams to render, before paying for the library
                if (mermaidBlocks.length === 0) return;
                
                if (!(await this.loadMermaid())) return;
                
                // Get the appropriate theme based on current app theme
                const themeType = this.getThemeType();
                const mermaidTheme = themeType === 'light' ? 'default' : 'dark';

                // Only reinitialize if theme changed (performance optimization)
                if (this.lastMermaidTheme !== mermaidTheme) {
                    window.mermaid.initialize({
                        startOnLoad: false,
                        theme: mermaidTheme,
                        securityLevel: 'strict', // Use strict for better security
                        fontFamily: 'inherit',
                        // v11 changed useMaxWidth defaults - restore responsive behavior
                        flowchart: { useMaxWidth: true },
                        sequence: { useMaxWidth: true },
                        gantt: { useMaxWidth: true },
                        journey: { useMaxWidth: true },
                        timeline: { useMaxWidth: true },
                        class: { useMaxWidth: true },
                        state: { useMaxWidth: true },
                        er: { useMaxWidth: true },
                        pie: { useMaxWidth: true },
                        quadrantChart: { useMaxWidth: true },
                        requirement: { useMaxWidth: true },
                        mindmap: { useMaxWidth: true },
                        gitGraph: { useMaxWidth: true }
                    });
                    this.lastMermaidTheme = mermaidTheme;
                }
                
                for (let i = 0; i < mermaidBlocks.length; i++) {
                    const block = mermaidBlocks[i];
                    const pre = block.parentElement;

                    // Skip if already rendered (performance optimization)
                    if (pre.querySelector('.mermaid-rendered')) continue;

                    try {
                        const code = block.textContent;
                        const id = `mermaid-diagram-${Date.now()}-${i}`;

                        // Render the diagram
                        const { svg } = await window.mermaid.render(id, code);

                        // Create a container for the rendered diagram
                        const container = document.createElement('div');
                        container.className = 'mermaid-rendered';
                        container.style.cssText = 'background-color: transparent; padding: 20px; text-align: center; overflow-x: auto;';
                        container.innerHTML = svg;
                        // Store original code for theme re-rendering
                        container.dataset.originalCode = code;
                        // Preserve scroll-sync anchor if the code block was tagged
                        // by _annotateSourceAnchors. Without this the rendered
                        // diagram becomes invisible to _getScrollAnchors and any
                        // fence landmarks that got replaced disappear.
                        const anchorLine = pre.getAttribute('data-source-line');
                        if (anchorLine) container.setAttribute('data-source-line', anchorLine);
                        
                        // Replace the code block with the rendered diagram
                        pre.parentElement.replaceChild(container, pre);
                    } catch (error) {
                        console.error('Mermaid rendering error:', error);
                        // Add error indicator to the code block
                        const errorMsg = document.createElement('div');
                        errorMsg.style.cssText = 'color: var(--error); padding: 10px; border-left: 3px solid var(--error); margin-top: 10px;';
                        errorMsg.textContent = `⚠️ Mermaid diagram error: ${error.message}`;
                        pre.parentElement.insertBefore(errorMsg, pre.nextSibling);
                    }
                }
            });
        },

        // Get current theme type (light or dark)
        // Returns: 'light' or 'dark'
        // Used by features that need to adapt to theme brightness (e.g., Mermaid diagrams, Chart.js)
        getThemeType() {
            // Handle system theme
            if (this.currentTheme === 'system') {
                const isDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
                return isDark ? 'dark' : 'light';
            }

            // Try to get theme type from loaded theme metadata
            const currentThemeData = this.availableThemes.find(t => t.id === this.currentTheme);
            if (currentThemeData && currentThemeData.type) {
                // Use metadata from theme file (light or dark)
                return currentThemeData.type; // Already 'light' or 'dark'
            }

            // Backward compatibility: fallback to hardcoded map if metadata not available
            const fallbackMap = {
                'light': 'light',
                'vs-blue': 'light'
            };

            return fallbackMap[this.currentTheme] || 'dark';
        },


        // Computed property for rendered markdown
        get renderedMarkdown() {
            if (!this.noteContent) return '<p style="color: var(--text-tertiary);">Nothing to preview yet...</p>';

            // Performance: Return cached HTML if content hasn't changed
            if (this.noteContent === this._lastRenderedContent &&
                this.currentNote === this._lastRenderedNote &&
                this._cachedRenderedHTML) {
                return this._cachedRenderedHTML;
            }

            // Strip YAML frontmatter from content before rendering
            let contentToRender = this.noteContent;
            if (contentToRender.trim().startsWith('---')) {
                const lines = contentToRender.split('\n');
                if (lines[0].trim() === '---') {
                    // Find closing ---
                    let endIdx = -1;
                    for (let i = 1; i < lines.length; i++) {
                        if (lines[i].trim() === '---') {
                            endIdx = i;
                            break;
                        }
                    }
                    if (endIdx !== -1) {
                        // Remove frontmatter (including the closing ---) and any empty lines after it
                        contentToRender = lines.slice(endIdx + 1).join('\n').trim();
                    }
                }
            }

            // Convert Obsidian-style wikilinks: [[note]] or [[note|display text]]
            // Must be done before marked.parse() to avoid conflicts with markdown syntax
            // BUT we need to protect code blocks first to avoid converting [[text]] inside code
            const self = this; // Reference for closure

            // Parses an Obsidian-style inline image size spec from an alt-like string.
            // Returns { alt, width, height } — width/height are null when not specified.
            //
            //   parseImageSizeSpec("caption")            -> {alt:"caption",  w:null, h:null}
            //   parseImageSizeSpec("caption|100")        -> {alt:"caption",  w:100,  h:null}
            //   parseImageSizeSpec("caption|100x200")    -> {alt:"caption",  w:100,  h:200}
            //   parseImageSizeSpec("100", {allowSolo})   -> {alt:"",         w:100,  h:null}   (wikilink only)
            //   parseImageSizeSpec("100x200",{allowSolo})-> {alt:"",         w:100,  h:200}    (wikilink only)
            //
            // A dimension of 0 is treated as "unset" (Obsidian convention: |0x200 = height only).
            // allowSolo=true accepts a bare `<digits>` string as a size; used for wikilinks
            // where `![[img|100]]` unambiguously means "size 100" (no alt to confuse). For
            // standard markdown `![100](x)` we default allowSolo=false so "100" stays as alt.
            const parseImageSizeSpec = (text, opts = {}) => {
                const allowSolo = opts.allowSolo === true;
                if (!text) return { alt: '', width: null, height: null };
                const trimmed = text.trim();
                if (allowSolo) {
                    const solo = trimmed.match(/^(\d+)(?:[xX](\d+))?$/);
                    if (solo) {
                        const w = parseInt(solo[1], 10);
                        const h = solo[2] !== undefined ? parseInt(solo[2], 10) : null;
                        return {
                            alt: '',
                            width: w > 0 ? w : null,
                            height: (h !== null && h > 0) ? h : null,
                        };
                    }
                }
                const idx = trimmed.lastIndexOf('|');
                if (idx === -1) return { alt: trimmed, width: null, height: null };
                const size = trimmed.slice(idx + 1).trim();
                const m = size.match(/^(\d+)(?:[xX](\d+))?$/);
                if (!m) return { alt: trimmed, width: null, height: null };
                const w = parseInt(m[1], 10);
                const h = m[2] !== undefined ? parseInt(m[2], 10) : null;
                return {
                    alt: trimmed.slice(0, idx).trim(),
                    width: w > 0 ? w : null,
                    height: (h !== null && h > 0) ? h : null,
                };
            };

            // Step 0: GFM/GLFM callouts. Runs BEFORE code-block extraction so
            // fences nested in a callout blockquote lose their `> ` prefix on
            // the closer — otherwise CommonMark won't see a valid fence closer
            // once restored inside <div class="callout-body"> and the block
            // runs unclosed. Fence-aware so `> [!TIP]` literal inside a
            // top-level code block is not misread as a callout.
            {
                const CALLOUT_RE = /^>\s*\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*(.*)$/i;
                const CALLOUT_ICONS = { note: 'ℹ️', tip: '💡', important: '❗', warning: '⚠️', caution: '🛑' };
                const CALLOUT_TITLES = { note: 'Note', tip: 'Tip', important: 'Important', warning: 'Warning', caution: 'Caution' };
                // Fence opener at 0-3 spaces indent (CommonMark). Captured
                // group holds the fence chars so the closer must match char + length.
                const FENCE_OPEN_RE = /^\s{0,3}(`{3,}|~{3,})/;
                const escapeAttr = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

                const srcLines = contentToRender.split('\n');
                const outLines = [];
                let li = 0;
                let fenceChar = null; // '`' or '~' when inside a top-level fence
                let fenceLen = 0;
                while (li < srcLines.length) {
                    const line = srcLines[li];

                    // Inside a top-level fence: pass through opaquely.
                    if (fenceChar) {
                        outLines.push(line);
                        const closeRe = new RegExp('^\\s{0,3}' + (fenceChar === '`' ? '`' : '~') + '{' + fenceLen + ',}\\s*$');
                        if (closeRe.test(line)) { fenceChar = null; fenceLen = 0; }
                        li++;
                        continue;
                    }

                    const fenceOpen = line.match(FENCE_OPEN_RE);
                    if (fenceOpen) {
                        fenceChar = fenceOpen[1][0];
                        fenceLen = fenceOpen[1].length;
                        outLines.push(line);
                        li++;
                        continue;
                    }

                    const m = line.match(CALLOUT_RE);
                    if (!m) {
                        outLines.push(line);
                        li++;
                        continue;
                    }
                    const type = m[1].toLowerCase();
                    const title = escapeAttr((m[2] || '').trim() || CALLOUT_TITLES[type]);
                    const icon = CALLOUT_ICONS[type];
                    const bodyLines = [];
                    li++;
                    // Fence lines inside the callout also start with `>`, so
                    // they get absorbed and stripped, leaving a clean fence.
                    while (li < srcLines.length && srcLines[li].startsWith('>')) {
                        bodyLines.push(srcLines[li].replace(/^>\s?/, ''));
                        li++;
                    }
                    outLines.push(
                        '',
                        `<div class="callout callout-${type}">`,
                        `<div class="callout-title"><span class="callout-icon" aria-hidden="true">${icon}</span><span class="callout-title-text">${title}</span></div>`,
                        `<div class="callout-body">`,
                        '',
                        bodyLines.join('\n'),
                        '',
                        `</div>`,
                        `</div>`,
                        ''
                    );
                }
                contentToRender = outLines.join('\n');
            }

            // Step 1: Temporarily replace code blocks and inline code with placeholders
            const codeBlocks = [];
            // Protect fenced code blocks (```...```)
            contentToRender = contentToRender.replace(/```[\s\S]*?```/g, (match) => {
                codeBlocks.push(match);
                return `\x00CODEBLOCK${codeBlocks.length - 1}\x00`;
            });
            // Protect inline code (`...`)
            contentToRender = contentToRender.replace(/`[^`]+`/g, (match) => {
                codeBlocks.push(match);
                return `\x00CODEBLOCK${codeBlocks.length - 1}\x00`;
            });

            // Step 2: Convert media wikilinks FIRST: ![[file.png]] or ![[file.png|alt text]]
            // Must be before note wikilinks to prevent [[file.png]] from being matched first
            //
            // Also supports Obsidian-style inline sizing:
            //   ![[img.jpg|100]]            -> width 100
            //   ![[img.jpg|100x200]]        -> width 100, height 200
            //   ![[img.jpg|caption|100]]    -> alt "caption", width 100
            // The `allowSolo:true` mode treats a bare `|<digits>` group as a size
            // (Obsidian's wikilink convention). Standard markdown images require a
            // pipe inside the alt text and are handled by the DOM walker below.
            contentToRender = contentToRender.replace(
                /!\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g,
                (match, mediaName, altText) => {
                    const filename = mediaName.trim();
                    const rawAlt = altText ? altText.trim() : '';
                    const spec = parseImageSizeSpec(rawAlt, { allowSolo: true });
                    // If no explicit alt, fall back to the filename stem.
                    const alt = spec.alt || filename.replace(/\.[^/.]+$/, '');
                    // Emit width/height as BOTH HTML attributes (semantics, a11y)
                    // AND inline style. Tailwind's Preflight `img { height: auto }`
                    // wins over stylesheet rules that use attribute selectors, so
                    // inline style is the reliable way to pin the size.
                    const stylePieces = [];
                    if (spec.width) stylePieces.push(`width:${spec.width}px`);
                    if (spec.height) stylePieces.push(`height:${spec.height}px`);
                    const sizeAttrs = (spec.width ? ` width="${spec.width}"` : '') +
                                      (spec.height ? ` height="${spec.height}"` : '') +
                                      (stylePieces.length ? ` style="${stylePieces.join(';')}"` : '');

                    // Resolve media path using O(1) lookup
                    const mediaPath = self.resolveMediaWikilink(filename);

                    if (mediaPath) {
                        // URL-encode path segments for the API
                        const encodedPath = mediaPath.split('/').map(segment => {
                            try {
                                return encodeURIComponent(decodeURIComponent(segment));
                            } catch (e) {
                                return encodeURIComponent(segment);
                            }
                        }).join('/');

                        const safeAlt = alt.replace(/"/g, '&quot;');
                        const mediaSrc = `/api/media/${encodedPath}`;
                        const mediaType = self.getMediaType(filename);

                        // Return appropriate HTML based on media type.
                        // Size attributes only apply to images; non-image media
                        // ignores the size (still strips it from the caption).
                        switch (mediaType) {
                            case 'audio':
                                return `<div class="media-embed media-audio"><audio controls preload="none" src="${mediaSrc}" title="${safeAlt}"></audio><span class="media-caption">${safeAlt}</span></div>`;
                            case 'video':
                                return `<div class="media-embed media-video"><video controls preload="none" poster="" src="${mediaSrc}" title="${safeAlt}"></video></div>`;
                            case 'document':
                                // DOMPurify strips <iframe>, so emit a sentinel <span>
                                // that survives sanitization; the DOM walker below
                                // upgrades it to a media-pdf wrapper + iframe. Issue #239.
                                return `<span class="md-pdf-embed" data-src="${mediaSrc}" data-alt="${safeAlt}"></span>`;
                            default: // image
                                return `<img src="${mediaSrc}" alt="${safeAlt}" title="${safeAlt}"${sizeAttrs}>`;
                        }
                    }

                    // Media not found - return broken indicator
                    const safeFilename = filename.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
                    const mediaType = self.getMediaType(filename);
                    const icon = mediaType === 'audio' ? '🎵' : mediaType === 'video' ? '🎬' : mediaType === 'document' ? '📄' : '🖼️';
                    return `<span class="wikilink-broken" title="Media not found">${icon} ${safeFilename}</span>`;
                }
            );

            // Step 2b: Convert note wikilinks: [[note]] or [[note|display text]]
            contentToRender = contentToRender.replace(
                /\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g,
                (match, target, displayText) => {
                    const linkTarget = target.trim();
                    // Fast O(1) lookup using pre-built lookup maps
                    // Handle section anchors: extract base note path
                    const hashIndex = linkTarget.indexOf('#');
                    const basePath = hashIndex !== -1 ? linkTarget.substring(0, hashIndex) : linkTarget;
                    const anchor = hashIndex !== -1 ? linkTarget.substring(hashIndex) : '';
                    // Fork: default display text is the last path segment ([[folder/note]] reads "note")
                    const defaultLinkText = `${basePath.split('/').pop()?.replace(/\.md$/i, '') || ''}${anchor}` || linkTarget;
                    const linkText = displayText ? displayText.trim() : defaultLinkText;
                    const resolvedPath = basePath === '' ? null : self.resolveWikiLink(basePath);
                    const noteExists = basePath === '' || resolvedPath !== null;
                    
                    // A wikilink names a note, not a location relative to the note it is
                    // written in, so the href has to be absolute. Left as written when it
                    // resolves to nothing: that raw target is what the create-from-link
                    // prompt offers as the path of the new note.
                    const hrefTarget = resolvedPath !== null ? '/' + resolvedPath + anchor : linkTarget;
                    
                    // Escape special chars: href needs quote escaping, text needs HTML escaping
                    const safeHref = hrefTarget.replace(/"/g, '%22');
                    const safeText = linkText.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

                    // Return link with data attribute for styling broken links
                    const brokenClass = noteExists ? '' : ' class="wikilink-broken"';
                    return `<a href="${safeHref}"${brokenClass} data-wikilink="true">${safeText}</a>`;
                }
            );

            // (Callouts handled in Step 0, before code-block extraction.)

            contentToRender = contentToRender.replace(
                /^(\s*[-*+]\s+\[[xX ]\]\s+)(\d+)\.(\s)/gm,
                '$1$2\\.$3'
            );
            contentToRender = contentToRender.replace(
                /^(\s*[-*+]\s+\[[xX ]\]\s+)([#>*+\-])(\s)/gm,
                '$1\\$2$3'
            );

            // Step 3: Restore code blocks
            contentToRender = contentToRender.replace(/\x00CODEBLOCK(\d+)\x00/g, (match, index) => {
                return codeBlocks[parseInt(index)];
            });

            // Protect LaTeX \(...\) and \[...\] delimiters from marked.js escaping
            marked.use({
                extensions: [{
                    name: 'protectLatexMath',
                    level: 'inline',
                    start(src) { return src.match(/\\[\(\[]/)?.index; },
                    tokenizer(src) {
                        // Match \(...\) or \[...\]
                        const match = src.match(/^(\\[\(\[])([\s\S]*?)(\\[\)\]])/);
                        if (match) {
                            return {
                                type: 'html',
                                raw: match[0],
                                text: match[0]
                            };
                        }
                    }
                }]
            });

            // Configure marked with syntax highlighting
            marked.setOptions({
                breaks: true,
                gfm: true,
                highlight: function(code, lang) {
                    if (lang && hljs.getLanguage(lang)) {
                        try {
                            return hljs.highlight(code, { language: lang }).value;
                        } catch (err) {
                            console.error('Highlight error:', err);
                        }
                    }
                    return hljs.highlightAuto(code).value;
                }
            });

            // Parse markdown
            let html = marked.parse(contentToRender);

            // Sanitize HTML to prevent XSS attacks
            // DOMPurify defaults allow most HTML/SVG tags but strip scripts, iframes, and event handlers
            // MathJax and Mermaid run AFTER this, so their elements don't need whitelisting
            html = DOMPurify.sanitize(html);

            // Post-process: Add target="_blank" to external links and title attributes to images
            // Parse as DOM to safely manipulate
            const tempDiv = document.createElement('div');
            tempDiv.innerHTML = html;

            tempDiv.querySelectorAll('h1, h2, h3, h4, h5, h6').forEach((heading, index) => {
                const outlineHeading = this.outline[index];
                if (!outlineHeading) return;
                heading.dataset.sourceOffset = String(outlineHeading.from);
            });

            // Find all links
            const links = tempDiv.querySelectorAll('a');
            links.forEach(link => {
                const href = link.getAttribute('href');
                if (href && typeof href === 'string') {
                    // Check if it's an external link
                    const isExternal = href.indexOf('http://') === 0 ||
                                      href.indexOf('https://') === 0 ||
                                      href.indexOf('//') === 0;

                    if (isExternal) {
                        link.setAttribute('target', '_blank');
                        link.setAttribute('rel', 'noopener noreferrer');
                    }
                }
            });

            // Find all images and transform paths for display
            // Also convert non-image media (audio, video, PDF) to appropriate elements
            const images = tempDiv.querySelectorAll('img');
            images.forEach(img => {
                // Extract Obsidian-style size spec from standard-markdown alt.
                // Wikilink images already had their size applied above and their
                // alt cleaned, so calling this again is a no-op for them.
                // See wikilink handler comment above about why we set inline style
                // in addition to the width/height attributes.
                const rawAlt = img.getAttribute('alt') || '';
                const spec = parseImageSizeSpec(rawAlt);
                if (spec.width && !img.hasAttribute('width')) {
                    img.setAttribute('width', String(spec.width));
                    img.style.width = spec.width + 'px';
                }
                if (spec.height && !img.hasAttribute('height')) {
                    img.setAttribute('height', String(spec.height));
                    img.style.height = spec.height + 'px';
                }
                if (spec.alt !== rawAlt) {
                    img.setAttribute('alt', spec.alt);
                }

                let src = img.getAttribute('src');
                if (src) {
                    const isExternal = src.startsWith('http://') || src.startsWith('https://') || src.startsWith('//');
                    const isLocal = !isExternal && !src.startsWith('data:');

                    // Transform relative paths to /api/media/ for serving
                    if (isLocal && !src.startsWith('/api/media/')) {
                        const vaultRelative = self.currentNote
                            ? self.resolveMarkdownMediaPathForNote(self.currentNote, src)
                            : src.split('#')[0].split('?')[0];
                        const encodedPath = self.encodeVaultRelativePathForMediaApi(vaultRelative);
                        src = `/api/media/${encodedPath}`;
                        img.setAttribute('src', src);
                    }

                    // Check if this is non-image media and convert to appropriate element
                    const mediaType = self.getMediaType(src);
                    const altText = img.getAttribute('alt') || src.split('/').pop().replace(/\.[^/.]+$/, '');
                    const safeAlt = altText.replace(/"/g, '&quot;');

                    // Only convert LOCAL media to embedded elements (security)
                    // External non-image media gets styled links instead
                    if (isLocal || src.startsWith('/api/media/')) {
                        if (mediaType === 'audio') {
                            const wrapper = document.createElement('div');
                            wrapper.className = 'media-embed media-audio';
                            wrapper.innerHTML = `<audio controls preload="none" src="${src}" title="${safeAlt}"></audio><span class="media-caption">${safeAlt}</span>`;
                            img.replaceWith(wrapper);
                            return;
                        } else if (mediaType === 'video') {
                            const wrapper = document.createElement('div');
                            wrapper.className = 'media-embed media-video';
                            wrapper.innerHTML = `<video controls preload="none" poster="" src="${src}" title="${safeAlt}"></video>`;
                            img.replaceWith(wrapper);
                            return;
                        } else if (mediaType === 'document') {
                            // Local PDFs: show iframe preview
                            const wrapper = document.createElement('div');
                            wrapper.className = 'media-embed media-pdf';
                            wrapper.innerHTML = `<iframe src="${src}" title="${safeAlt}"></iframe>`;
                            img.replaceWith(wrapper);
                            return;
                        }
                    } else if (isExternal && mediaType === 'document') {
                        // External PDFs: styled link (opens in new tab)
                        const link = document.createElement('a');
                        link.href = src;
                        link.target = '_blank';
                        link.rel = 'noopener noreferrer';
                        link.className = 'pdf-link';
                        link.title = `Open ${safeAlt}`;
                        link.innerHTML = `<span class="pdf-link-content">📄 ${safeAlt}</span><span class="pdf-link-note">Opens in new tab</span>`;
                        img.replaceWith(link);
                        return;
                    }
                    // External audio/video: leave as broken image for security
                }

                // For regular images, set title attribute
                const altText = img.getAttribute('alt');
                if (altText) {
                    img.setAttribute('title', altText);
                }
            });

            // Wrap tables in a scrollable container so wide tables can scroll horizontally
            tempDiv.querySelectorAll('table').forEach(table => {
                const wrapper = document.createElement('div');
                wrapper.className = 'table-wrapper';
                table.parentNode.insertBefore(wrapper, table);
                wrapper.appendChild(table);
            });

            // Upgrade PDF sentinels emitted by the wiki-embed pre-processor.
            // Must run AFTER DOMPurify because iframes are stripped by the sanitizer.
            tempDiv.querySelectorAll('span.md-pdf-embed').forEach(span => {
                const src = span.dataset.src || '';
                const alt = span.dataset.alt || '';
                if (!src) return;
                const safeAlt = alt.replace(/"/g, '&quot;');
                const wrapper = document.createElement('div');
                wrapper.className = 'media-embed media-pdf';
                wrapper.innerHTML = `<iframe src="${src}" title="${safeAlt}"></iframe>`;
                span.replaceWith(wrapper);
            });

            // marked renders these disabled, and a disabled input fires no click event.
            // The index is how a click finds its line, so only trust it when both sides
            // counted the same items; otherwise leave the boxes read-only.
            const taskBoxes = tempDiv.querySelectorAll('input[type="checkbox"]');
            if (taskBoxes.length && taskBoxes.length === this._scanTaskLines(this.noteContent).length) {
                taskBoxes.forEach((box, i) => {
                    box.removeAttribute('disabled');
                    box.setAttribute('data-task-index', String(i));
                });
            }

            // Landmark scroll-sync anchors. Stamps `data-source-line` on the DOM
            // elements corresponding to block-level constructs whose source line
            // can be determined from the raw editor content (headings, images,
            // tables, code fences, hr, block math). Used by setupScrollSync() to
            // interpolate the editor<->preview mapping accurately across images
            // and other tall blocks. Runs after all other DOM rewrites so the
            // final element identity is what gets tagged.
            //
            // Reading the reactive setting here is deliberate: it makes this getter
            // depend on it, so toggling the preference re-renders and (un)stamps the
            // anchors without any explicit refresh.
            if (this.smartScrollSync) {
                try {
                    const landmarks = this._scanSourceLandmarks(this.noteContent);
                    this._annotateSourceAnchors(tempDiv, landmarks);
                } catch (e) {
                    // Any anchor-building failure must not break rendering. Anchors
                    // are an enhancement, not required for content display.
                    console.warn('scroll-anchor annotation failed:', e);
                }
            }

            html = tempDiv.innerHTML;

            // Debounced MathJax rendering (avoid re-running on every keystroke)
            if (this._mathDebounceTimeout) clearTimeout(this._mathDebounceTimeout);
            this._mathDebounceTimeout = setTimeout(() => this.typesetMath(), 300);

            // Debounced Mermaid rendering
            if (this._mermaidDebounceTimeout) clearTimeout(this._mermaidDebounceTimeout);
            this._mermaidDebounceTimeout = setTimeout(() => this.renderMermaid(), 300);

            // Apply syntax highlighting and add copy buttons to code blocks
            setTimeout(() => {
                // Use cached reference if available, otherwise query
                const previewEl = this._domCache.previewContent || document.querySelector('.markdown-preview');
                if (previewEl) {
                    // Exclude code blocks that are rendered by other tools (e.g., Mermaid diagrams)
                    // Note: MathJax uses $$...$$ delimiters (not code blocks) so no exclusion needed
                    previewEl.querySelectorAll('pre code:not(.language-mermaid)').forEach((block) => {
                        // Apply syntax highlighting
                        if (!block.classList.contains('hljs')) {
                            hljs.highlightElement(block);
                        }

                        // Add copy button if not already present
                        const pre = block.parentElement;
                        if (pre && !pre.querySelector('.copy-code-button')) {
                            this.addCopyButtonToCodeBlock(pre);
                        }
                    });

                    // Enable video metadata loading (for first frame preview)
                    // Track by source URL to prevent duplicate requests on re-renders
                    if (!this._initializedVideoSources) this._initializedVideoSources = new Set();
                    previewEl.querySelectorAll('video[preload="none"]').forEach((video) => {
                        const src = video.getAttribute('src');
                        if (src && !this._initializedVideoSources.has(src)) {
                            this._initializedVideoSources.add(src);
                            video.preload = 'metadata';
                        }
                    });
                    this.scheduleStickyHeadingForScroll();
                }
            }, 0);

            // Cache the result for performance
            this._lastRenderedContent = this.noteContent;
            this._lastRenderedNote = this.currentNote;
            this._cachedRenderedHTML = html;

            return html;
        },

        // Refresh DOM element cache
        refreshDOMCache() {
            this._domCache.editor = document.querySelector('.editor-textarea');
            this._domCache.previewContent = document.querySelector('.markdown-preview');
            this._domCache.previewContainer = this._domCache.previewContent ? this._domCache.previewContent.parentElement : null;
        },

        getActiveEditorScrollMetrics() {
            if (this.editorMode === 'live-preview' && this._livePreviewEditor) {
                return this._livePreviewEditor.getScrollMetrics();
            }
            const editor = this._domCache.editor;
            if (!editor) return null;
            return {
                top: editor.scrollTop,
                left: editor.scrollLeft,
                scrollHeight: editor.scrollHeight,
                scrollWidth: editor.scrollWidth,
                clientHeight: editor.clientHeight,
                clientWidth: editor.clientWidth,
            };
        },

        setActiveEditorScrollPercentage(percentage) {
            const normalized = Math.max(0, Math.min(Number(percentage) || 0, 1));
            if (this.editorMode === 'live-preview' && this._livePreviewEditor) {
                this._livePreviewEditor.setScrollPercentage(normalized);
                return;
            }
            const editor = this._domCache.editor;
            if (!editor) return;
            const scrollableHeight = editor.scrollHeight - editor.clientHeight;
            editor.scrollTop = normalized * Math.max(0, scrollableHeight);
        },

        // Add copy button to code block
        addCopyButtonToCodeBlock(preElement) {
            // Extract language from code element class (e.g., "language-toml" -> "TOML")
            const codeElement = preElement.querySelector('code');
            let language = '';
            if (codeElement && codeElement.className) {
                const match = codeElement.className.match(/language-(\w+)/);
                if (match) {
                    const langMap = {
                        'js': 'JavaScript', 'ts': 'TypeScript', 'py': 'Python',
                        'rb': 'Ruby', 'cs': 'C#', 'cpp': 'C++', 'sh': 'Shell',
                        'bash': 'Bash', 'zsh': 'Zsh', 'yml': 'YAML', 'md': 'Markdown'
                    };
                    const rawLang = match[1].toLowerCase();
                    language = langMap[rawLang] || match[1].toUpperCase();
                }
            }

            // Create copy button with language label
            const button = document.createElement('button');
            button.className = 'copy-code-button';
            const displayText = language || this.t('common.copy_to_clipboard').split(' ')[0]; // Use first word as fallback
            button.innerHTML = `<span>${displayText}</span>`;
            button.dataset.originalText = displayText; // Store for restore after copy
            button.title = this.t('common.copy_to_clipboard');

            // Style the button
            button.style.position = 'absolute';
            button.style.top = '8px';
            button.style.right = '8px';
            button.style.padding = '4px 10px';
            button.style.backgroundColor = 'rgba(0, 0, 0, 0.6)';
            button.style.border = 'none';
            button.style.borderRadius = '4px';
            button.style.cursor = 'pointer';
            button.style.opacity = '0';
            button.style.transition = 'opacity 0.2s, background-color 0.2s';
            button.style.color = 'white';
            button.style.display = 'flex';
            button.style.alignItems = 'center';
            button.style.justifyContent = 'center';
            button.style.zIndex = '10';
            button.style.fontSize = '11px';
            button.style.fontWeight = '600';
            button.style.fontFamily = 'ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace';
            button.style.textTransform = 'uppercase';
            button.style.letterSpacing = '0.5px';

            // Style the pre element to be relative
            preElement.style.position = 'relative';

            // Show button on hover
            preElement.addEventListener('mouseenter', () => {
                button.style.opacity = '1';
            });

            preElement.addEventListener('mouseleave', () => {
                button.style.opacity = '0';
            });

            // Copy to clipboard on click
            button.addEventListener('click', async (e) => {
                e.preventDefault();
                e.stopPropagation();

                const codeElement = preElement.querySelector('code');
                if (!codeElement) return;

                const code = codeElement.textContent;

                const originalText = button.dataset.originalText;
                const copiedText = this.t('common.copied');
                const copyTitle = this.t('common.copy_to_clipboard');

                try {
                    await navigator.clipboard.writeText(code);

                    // Visual feedback - show localized "Copied!"
                    button.innerHTML = `<span>${copiedText}</span>`;
                    button.style.backgroundColor = 'rgba(34, 197, 94, 0.8)';
                    button.title = copiedText;

                    // Reset after 2 seconds
                    setTimeout(() => {
                        button.innerHTML = `<span>${originalText}</span>`;
                        button.style.backgroundColor = 'rgba(0, 0, 0, 0.6)';
                        button.title = copyTitle;
                    }, 2000);
                } catch (err) {
                    console.error('Failed to copy code:', err);

                    // Fallback for older browsers
                    const textArea = document.createElement('textarea');
                    textArea.value = code;
                    textArea.style.position = 'fixed';
                    textArea.style.left = '-999999px';
                    document.body.appendChild(textArea);
                    textArea.select();

                    try {
                        document.execCommand('copy');
                        button.innerHTML = `<span>${copiedText}</span>`;
                        button.style.backgroundColor = 'rgba(34, 197, 94, 0.8)';
                        setTimeout(() => {
                            button.innerHTML = `<span>${originalText}</span>`;
                            button.style.backgroundColor = 'rgba(0, 0, 0, 0.6)';
                        }, 2000);
                    } catch (fallbackErr) {
                        console.error('Fallback copy failed:', fallbackErr);
                    }

                    document.body.removeChild(textArea);
                }
            });

            // Add button to pre element
            preElement.appendChild(button);
        },
        
        /**
         * Source line of every task item, in document order. Frontmatter and fenced
         * code are skipped since neither renders a checkbox. Callers pair these with the
         * rendered boxes only when the counts match, which is safe as long as this can
         * over-count but never under-count: a miss here could cancel out a spare and
         * pass that check with everything shifted by one.
         */
        _scanTaskLines(source) {
            if (typeof source !== 'string' || !source) return [];
            const lines = source.split('\n');
            const taskLines = [];
            let startIdx = 0;

            if (lines[0] && lines[0].trim() === '---') {
                for (let i = 1; i < lines.length; i++) {
                    if (lines[i].trim() === '---') {
                        startIdx = i + 1;
                        break;
                    }
                }
            }

            // Indented fences count here: one nested in a list item still hides tasks.
            const FENCE = /^\s*(`{3,}|~{3,})/;
            let openFence = null;

            for (let i = startIdx; i < lines.length; i++) {
                const fence = lines[i].match(FENCE);
                if (openFence) {
                    if (fence && fence[1][0] === openFence[0] && fence[1].length >= openFence.length) {
                        openFence = null;
                    }
                    continue;
                }
                if (fence) {
                    openFence = fence[1];
                    continue;
                }
                if (TASK_ITEM_RE.test(lines[i])) taskLines.push(i);
            }

            return taskLines;
        },

        /**
         * Scan raw editor source for block-level landmarks whose source position can be
         * determined without marked.js (which sees a pre-processed string with mangled
         * line counts). Lines are 0-indexed to match the scroll handler. Landmarks: fence
         * openers, headings, standalone images, table first row, hrules, block math.
         * Frontmatter and fence contents are skipped.
         */
        _scanSourceLandmarks(source) {
            if (typeof source !== 'string' || !source) return [];
            const lines = source.split('\n');
            const landmarks = [];
            let startIdx = 0;

            // Skip YAML frontmatter (mirrors the stripping logic in renderedMarkdown)
            if (lines[0] && lines[0].trim() === '---') {
                for (let i = 1; i < lines.length; i++) {
                    if (lines[i].trim() === '---') {
                        startIdx = i + 1;
                        break;
                    }
                }
            }

            let inFence = false;
            let fenceChar = null;
            let fenceLen = 0;
            let inTable = false;
            let inBlockMath = false;

            // All landmark regexes match ONLY at column 0. CommonMark technically
            // allows 0-3 spaces of leading indent for these block starts, but the
            // moment we accept any indent we start capturing list-nested landmarks
            // (e.g. a fence inside a `- item` continuation), which do NOT render
            // as top-level DOM children. That would produce wrong-anchor bugs
            // that are worse than missed anchors. Requiring column 0 keeps the
            // scanner's landmark stream in strict correspondence with top-level
            // DOM children, at the cost of missing rare indented top-level
            // blocks. The safety-net count check in _annotateSourceAnchors
            // catches any residual mismatch.
            const FENCE_OPEN = /^(`{3,}|~{3,})/;
            const HEADING = /^(#{1,6})\s/;
            // Horizontal rule: 3+ dashes/asterisks/underscores optionally separated by spaces.
            // Note: setext heading underlines (`text\n---`) match this pattern too, so
            // we only accept it as a true HR when the previous line is blank — which is
            // CommonMark's disambiguator between a setext underline and a thematic break.
            const HR = /^([-*_])(\s*\1){2,}\s*$/;
            // Setext heading underline: a run of `=` (h1) or `-` (h2) and nothing else.
            const SETEXT_UNDERLINE = /^(=+|-+)\s*$/;
            const IMG_MD = /^!\[[^\]]*\]\([^)]*\)\s*$/;
            const IMG_WIKI = /^!\[\[[^\]]+\]\]\s*$/;
            const TABLE_ROW = /^\|.+\|\s*$/;
            const BLOCK_MATH_OPEN = /^\\\[\s*$/;
            const BLOCK_MATH_CLOSE = /^\\\]\s*$/;

            for (let i = startIdx; i < lines.length; i++) {
                const line = lines[i];
                const lineNum = i; // 0-indexed to match editor.scrollTop / lineHeight

                // Inside a fence: pass through until close.
                if (inFence) {
                    const closeRe = new RegExp(
                        '^\\s{0,3}' + (fenceChar === '`' ? '`' : '~') + '{' + fenceLen + ',}\\s*$'
                    );
                    if (closeRe.test(line)) {
                        inFence = false;
                        fenceChar = null;
                        fenceLen = 0;
                    }
                    inTable = false;
                    continue;
                }

                // Inside a block-math region: pass through until close.
                if (inBlockMath) {
                    if (BLOCK_MATH_CLOSE.test(line)) inBlockMath = false;
                    inTable = false;
                    continue;
                }

                const fenceOpen = line.match(FENCE_OPEN);
                if (fenceOpen) {
                    inFence = true;
                    fenceChar = fenceOpen[1][0];
                    fenceLen = fenceOpen[1].length;
                    landmarks.push({ line: lineNum, kind: 'pre' });
                    inTable = false;
                    continue;
                }

                if (BLOCK_MATH_OPEN.test(line)) {
                    inBlockMath = true;
                    landmarks.push({ line: lineNum, kind: 'math' });
                    inTable = false;
                    continue;
                }

                const headingMatch = line.match(HEADING);
                if (headingMatch) {
                    // Per-level kind ('h1'..'h6') so that a stray setext-produced
                    // <h2> in the DOM can never pop an ATX '# heading' landmark
                    // meant for an <h1>. Levels align 1:1 with tag names.
                    landmarks.push({ line: lineNum, kind: 'h' + headingMatch[1].length });
                    inTable = false;
                    continue;
                }

                // Setext heading (`text` followed by `===` or `---`). The rendered
                // heading corresponds to the TEXT line, so that is what the anchor
                // must point at. Checked before HR because `---` is ambiguous and
                // CommonMark resolves it as a setext underline whenever it follows a
                // paragraph. Skipping it entirely leaves the DOM with a heading the
                // scanner never counted, which fails the per-kind count check and
                // discards every anchor of that heading level in the note.
                if (!inTable && i > startIdx && SETEXT_UNDERLINE.test(line)) {
                    const prev = lines[i - 1];
                    const prevIsParagraph = prev.trim() !== ''
                        && !HEADING.test(prev)
                        && !FENCE_OPEN.test(prev)
                        && !TABLE_ROW.test(prev)
                        && !IMG_MD.test(prev)
                        && !IMG_WIKI.test(prev)
                        && !BLOCK_MATH_CLOSE.test(prev)
                        && !SETEXT_UNDERLINE.test(prev);
                    if (prevIsParagraph) {
                        landmarks.push({ line: i - 1, kind: line[0] === '=' ? 'h1' : 'h2' });
                        continue;
                    }
                }

                if (HR.test(line)) {
                    // Only a true horizontal rule if preceded by a blank line (or
                    // start-of-scan). Otherwise it's a setext heading underline
                    // and the DOM will produce an <h1>/<h2>, not an <hr>.
                    const prevBlank = i === startIdx || lines[i - 1].trim() === '';
                    if (prevBlank) {
                        landmarks.push({ line: lineNum, kind: 'hr' });
                    }
                    inTable = false;
                    continue;
                }

                if (IMG_MD.test(line) || IMG_WIKI.test(line)) {
                    landmarks.push({ line: lineNum, kind: 'img' });
                    inTable = false;
                    continue;
                }

                if (TABLE_ROW.test(line)) {
                    // Only anchor the first row of a table run
                    if (!inTable) {
                        landmarks.push({ line: lineNum, kind: 'table' });
                        inTable = true;
                    }
                    continue;
                }

                // Anything else breaks a table run
                if (line.trim() === '' || !TABLE_ROW.test(line)) {
                    inTable = false;
                }
            }

            return landmarks;
        },

        /**
         * Attach `data-source-line` to top-level preview blocks whose tag matches the next
         * landmark of the same kind. Per-kind FIFO queues keep a mismatch in one kind from
         * derailing another kind's alignment.
         */
        _annotateSourceAnchors(root, landmarks) {
            if (!root || !landmarks || landmarks.length === 0) return;

            const queues = {
                h1: [], h2: [], h3: [], h4: [], h5: [], h6: [],
                pre: [], img: [], table: [], hr: [], math: [],
            };
            for (const lm of landmarks) {
                if (queues[lm.kind]) queues[lm.kind].push(lm);
            }

            // Categorize every top-level DOM child once. Using childNodes.length
            // (not children.length) for the <p><img></p> check so that a mixed
            // paragraph like <p>text <img></p> — which has children.length===1
            // but a text node before the img — does NOT get counted as an img
            // landmark. That would inflate the img DOM count and either misalign
            // real image anchors or trigger the safety-net drop below.
            // A single-media <p> covers all the shapes marked/our pipeline can
            // emit for `![](...)` and `![[...]]`:
            //   - <p><img></p>                       plain image
            //   - <p><video></p> / <p><audio></p>    local A/V (post-transform)
            //   - <p><div.media-embed></p>           local PDF / external PDF link
            //   - <p><a.pdf-link></p>                external PDF (as styled link)
            // childNodes.length === 1 (NOT children.length) rejects mixed inline
            // paragraphs like `<p>text <img></p>`, which have a text node before
            // the media element and must not be counted as image landmarks.
            const isMediaOnlyParagraph = (el) => {
                if (el.childNodes.length !== 1) return false;
                const child = el.firstElementChild;
                if (!child) return false;
                const t = child.tagName;
                if (t === 'IMG' || t === 'VIDEO' || t === 'AUDIO') return true;
                if (t === 'DIV' && child.classList && child.classList.contains('media-embed')) return true;
                if (t === 'A' && child.classList && child.classList.contains('pdf-link')) return true;
                return false;
            };

            const domKinds = [];
            for (const el of Array.from(root.children)) {
                let kind = null;
                const tag = el.tagName;
                if (/^H[1-6]$/.test(tag)) kind = 'h' + tag[1];
                else if (tag === 'PRE') kind = 'pre';
                else if (tag === 'HR') kind = 'hr';
                else if (tag === 'TABLE') kind = 'table';
                else if (tag === 'IMG') kind = 'img';
                else if (tag === 'P' && isMediaOnlyParagraph(el)) kind = 'img';
                else if (tag === 'DIV' && el.classList && el.classList.contains('media-embed')) kind = 'img';
                domKinds.push({ el, kind });
            }
            const domCounts = {};
            for (const dk of domKinds) {
                if (dk.kind) domCounts[dk.kind] = (domCounts[dk.kind] || 0) + 1;
            }

            // Safety net. For each kind, proceed only if the scanner's landmark
            // count exactly matches the DOM's top-level child count. Any drift
            // — e.g. a "|pipe|" line that scanner tagged as a table but marked
            // did not render as one, or an inline <img> paragraph that got
            // mis-kinded above — disables the whole kind. Missing anchors are
            // graceful (sync interpolates through the surviving anchors); wrong
            // anchors would be worse than no anchors, so this is the right
            // trade-off.
            for (const kind of Object.keys(queues)) {
                if ((domCounts[kind] || 0) !== queues[kind].length) {
                    queues[kind] = [];
                }
            }

            for (const dk of domKinds) {
                if (dk.kind && queues[dk.kind] && queues[dk.kind].length) {
                    const lm = queues[dk.kind].shift();
                    dk.el.setAttribute('data-source-line', String(lm.line));
                }
            }
        },

        /**
         * Measure pixel Y positions of source lines as rendered in the textarea, using the
         * "mirror div" technique: a hidden div styled identically to the textarea, with
         * marker spans at the target lines. Wrapping matches pixel-for-pixel only as long
         * as every wrap-affecting property is copied. Returns { line -> pixelY } for the
         * requested lines; missing lines get no entry.
         */
        _measureEditorLinePositions(source, editor, targetLines) {
            if (!editor || typeof source !== 'string' || !targetLines || targetLines.length === 0) {
                return {};
            }

            const cs = window.getComputedStyle(editor);
            const div = document.createElement('div');

            // Every CSS property that affects textarea line wrapping and
            // vertical stacking. Border/padding are re-set below so they
            // don't double-apply on top of our explicit width override.
            const props = [
                'direction',
                'fontFamily', 'fontStyle', 'fontVariant', 'fontWeight', 'fontStretch',
                'fontSize', 'fontSizeAdjust', 'lineHeight',
                'letterSpacing', 'wordSpacing',
                'tabSize', 'MozTabSize',
                'textIndent', 'textAlign', 'textTransform', 'textDecoration',
            ];
            for (const prop of props) {
                div.style[prop] = cs[prop];
            }

            // Force mirror's content area to be the exact wrapping width of
            // the textarea's content area. editor.clientWidth includes padding
            // but excludes borders and scrollbar; subtracting horizontal
            // padding gives the true wrapping width.
            //
            // Padding is KEPT on the mirror (matching textarea's) because a
            // textarea's padding lives inside its scrollable content — line 0
            // sits at Y = paddingTop within scroll coordinates, not Y = 0.
            // Zeroing the mirror's padding would produce Y values shifted up
            // by paddingTop and every anchor would land that many pixels off.
            // Border is zeroed because it lives OUTSIDE the scrollable area.
            const paddingLeft = parseFloat(cs.paddingLeft) || 0;
            const paddingRight = parseFloat(cs.paddingRight) || 0;
            const contentWidth = Math.max(0, editor.clientWidth - paddingLeft - paddingRight);
            div.style.boxSizing = 'content-box';
            div.style.width = contentWidth + 'px';
            div.style.paddingTop = cs.paddingTop;
            div.style.paddingRight = cs.paddingRight;
            div.style.paddingBottom = cs.paddingBottom;
            div.style.paddingLeft = cs.paddingLeft;
            div.style.borderWidth = '0';
            // Grow to content, off-screen, no scrolling.
            div.style.height = 'auto';
            div.style.overflow = 'hidden';
            div.style.position = 'absolute';
            div.style.top = '0';
            div.style.left = '-99999px';
            div.style.visibility = 'hidden';
            // Match textarea's line-wrapping behavior.
            div.style.whiteSpace = 'pre-wrap';
            div.style.wordWrap = 'break-word';
            div.style.overflowWrap = 'break-word';

            // Populate: text nodes for regular lines, marker spans at target
            // lines. Using textContent (not innerHTML) is safe against markup
            // in the source being interpreted as HTML.
            const lines = source.split('\n');
            const needed = new Set(targetLines);
            for (let i = 0; i < lines.length; i++) {
                if (needed.has(i)) {
                    const marker = document.createElement('span');
                    marker.setAttribute('data-line', String(i));
                    // Zero-width space so empty-line markers still have a
                    // measurable position (a truly empty <span> collapses).
                    marker.textContent = lines[i].length ? lines[i] : '\u200B';
                    div.appendChild(marker);
                } else {
                    div.appendChild(document.createTextNode(lines[i]));
                }
                if (i < lines.length - 1) {
                    div.appendChild(document.createTextNode('\n'));
                }
            }

            document.body.appendChild(div);
            const divRect = div.getBoundingClientRect();
            const positions = {};
            for (const marker of div.querySelectorAll('span[data-line]')) {
                const line = parseInt(marker.dataset.line, 10);
                if (Number.isFinite(line)) {
                    positions[line] = marker.getBoundingClientRect().top - divRect.top;
                }
            }
            document.body.removeChild(div);
            return positions;
        },

        /**
         * Return sorted anchors: [{ line, previewTop, editorY }, ...]. previewTop is
         * measured live each call since top values shift on resize/MathJax/image-load;
         * editorY comes from the mirror div (cached by content + width + font metrics)
         * and is what makes sync robust to non-uniform prose wrapping.
         */
        _getScrollAnchors() {
            const container = this._domCache.previewContainer;
            const previewRoot = this._domCache.previewContent;
            const editor = this._domCache.editor;
            if (!container || !previewRoot) return null;

            const els = previewRoot.querySelectorAll('[data-source-line]');
            if (els.length === 0) return [];

            // Collect landmark source lines we need editor Y for.
            const lines = [];
            for (const el of els) {
                const line = parseInt(el.getAttribute('data-source-line'), 10);
                if (Number.isFinite(line)) lines.push(line);
            }

            // Editor line-position cache. Invalidates when any of:
            // - note content changes
            // - editor width changes (split resize, window resize)
            // - font metrics change (theme switch)
            // Fresh measurement is O(N) DOM work; cached lookup is O(1).
            let editorPositions = {};
            if (editor && lines.length > 0 && editor.scrollHeight > 0) {
                const cs = window.getComputedStyle(editor);
                const cacheKey = [
                    editor.clientWidth,
                    cs.fontSize,
                    cs.fontFamily,
                    cs.lineHeight,
                    cs.letterSpacing,
                ].join('|');
                const content = this.noteContent || '';
                if (this._editorPosCache
                    && this._editorPosCache.content === content
                    && this._editorPosCache.key === cacheKey) {
                    editorPositions = this._editorPosCache.positions;
                } else {
                    editorPositions = this._measureEditorLinePositions(content, editor, lines);
                    this._editorPosCache = { content, key: cacheKey, positions: editorPositions };
                }
            }

            const cRect = container.getBoundingClientRect();
            const containerScroll = container.scrollTop;
            const anchors = [];
            for (const el of els) {
                const line = parseInt(el.getAttribute('data-source-line'), 10);
                if (!Number.isFinite(line)) continue;
                const previewTop = el.getBoundingClientRect().top - cRect.top + containerScroll;
                const editorY = editorPositions[line];
                anchors.push({
                    line,
                    previewTop,
                    editorY: Number.isFinite(editorY) ? editorY : null,
                });
            }
            anchors.sort((a, b) => a.line - b.line);
            return anchors;
        },

        /**
         * Build the anchor list bracketed by virtual doc-start/doc-end entries, each
         * { editorPct, previewTop }. Both axes are pixel-derived so non-uniform editor
         * wrapping stays correct; landmarks missing a measured editorY fall back to
         * sourceLine/(totalLines-1). With no landmarks it collapses to percentage sync.
         */
        _buildAnchorRange(anchors, editor, previewContainer, totalSourceLines) {
            const maxPreviewTop = Math.max(0, previewContainer.scrollHeight - previewContainer.clientHeight);
            const editorMeasurable = editor && editor.scrollHeight > 0;
            const editorScrollable = editorMeasurable
                ? Math.max(0, editor.scrollHeight - editor.clientHeight)
                : 0;
            const denom = Math.max(1, totalSourceLines - 1);

            const list = [{ editorPct: 0, previewTop: 0 }];
            if (anchors && anchors.length) {
                for (const a of anchors) {
                    if (!a || !Number.isFinite(a.previewTop) || a.previewTop < 0) continue;
                    // A landmark inside the final viewport of either pane can never be
                    // brought to that pane's top, so it has no usable anchor position.
                    // These must be dropped rather than clamped: a clamped entry sits
                    // at the end of the range, swallows every later anchor via the
                    // monotonicity check, and blocks the doc-end anchor below - which
                    // left the preview stopping short of the bottom.
                    if (a.previewTop >= maxPreviewTop) continue;
                    let editorPct;
                    if (editorMeasurable && Number.isFinite(a.editorY) && a.editorY >= 0 && editorScrollable > 0) {
                        // Real measurement path.
                        if (a.editorY >= editorScrollable) continue;
                        editorPct = a.editorY / editorScrollable;
                    } else {
                        // Fallback: uniform-wrap approximation. Used when the
                        // editor is hidden (preview-only mode) or when mirror
                        // measurement returned no entry for this line.
                        editorPct = Math.max(0, Math.min(1, a.line / denom));
                        if (editorPct >= 1) continue;
                    }
                    const last = list[list.length - 1];
                    // Enforce strict monotonicity on both axes so the bracket
                    // search below is correct. Anchors that would violate
                    // (usually two landmarks on the same wrapped line, or
                    // very close together) are skipped.
                    if (editorPct > last.editorPct && a.previewTop >= last.previewTop) {
                        list.push({ editorPct, previewTop: a.previewTop });
                    }
                }
            }
            // Every surviving entry is strictly inside both scroll ranges, so the
            // doc-end anchor always applies. It guarantees that scrolling either pane
            // to its end scrolls the other to its end.
            list.push({ editorPct: 1, previewTop: maxPreviewTop });
            return { list, maxPreviewTop };
        },

        /**
         * Map the editor's current scroll percentage to a preview scrollTop
         * by interpolating between the bracketing landmark pair (with virtual
         * doc-start and doc-end anchors provided by _buildAnchorRange).
         */
        _editorPctToPreviewScrollTop(editorPct, anchors, editor, previewContainer, totalSourceLines) {
            const { list, maxPreviewTop } = this._buildAnchorRange(anchors, editor, previewContainer, totalSourceLines);

            let before = list[0];
            let after = list[list.length - 1];
            for (let i = 1; i < list.length; i++) {
                if (list[i].editorPct >= editorPct) {
                    before = list[i - 1];
                    after = list[i];
                    break;
                }
            }
            const pctSpan = after.editorPct - before.editorPct;
            const pxSpan = after.previewTop - before.previewTop;
            const localPct = pctSpan > 0 ? (editorPct - before.editorPct) / pctSpan : 0;
            const clamped = Math.max(0, Math.min(1, localPct));
            const target = before.previewTop + clamped * pxSpan;
            return Math.max(0, Math.min(maxPreviewTop, target));
        },

        /**
         * Reverse mapping: preview scrollTop → editor scroll percentage.
         */
        _previewScrollTopToEditorPct(previewScrollTop, anchors, editor, previewContainer, totalSourceLines) {
            const { list } = this._buildAnchorRange(anchors, editor, previewContainer, totalSourceLines);

            let before = list[0];
            let after = list[list.length - 1];
            for (let i = 1; i < list.length; i++) {
                if (list[i].previewTop >= previewScrollTop) {
                    before = list[i - 1];
                    after = list[i];
                    break;
                }
            }
            const pxSpan = after.previewTop - before.previewTop;
            const pctSpan = after.editorPct - before.editorPct;
            const localPct = pxSpan > 0 ? (previewScrollTop - before.previewTop) / pxSpan : 0;
            const clamped = Math.max(0, Math.min(1, localPct));
            return before.editorPct + clamped * pctSpan;
        },

        // Setup scroll synchronization
        setupScrollSync() {
            // Use cached references (refresh if not available)
            if (!this._domCache.editor || !this._domCache.previewContainer) {
                this.refreshDOMCache();
            }

            const classicEditor = this._domCache.editor;
            const preview = this._domCache.previewContainer;
            const liveEditor = this.editorMode === 'live-preview' ? this._livePreviewEditor : null;
            // Smart (anchor) sync measures the classic textarea, so Live Preview always
            // uses percentage sync through the editor adapter.
            const editor = classicEditor;
            const useAnchors = () => this.smartScrollSync && !liveEditor && !!editor;

            if ((!classicEditor && !liveEditor) || !preview) {
                // If elements don't exist yet, retry with limit
                if (!this._setupScrollSyncRetries) this._setupScrollSyncRetries = 0;
                if (this._setupScrollSyncRetries < CONFIG.SCROLL_SYNC_MAX_RETRIES) {
                    this._setupScrollSyncRetries++;
                    setTimeout(() => this.setupScrollSync(), CONFIG.SCROLL_SYNC_RETRY_INTERVAL);
                } else {
                    console.warn(`setupScrollSync: Failed to find editor/preview elements after ${CONFIG.SCROLL_SYNC_MAX_RETRIES} retries`);
                }
                return;
            }

            // Reset retry counter on success
            this._setupScrollSyncRetries = 0;

            // Remove old listeners if they exist
            if (this._editorScrollHandler && classicEditor) {
                classicEditor.removeEventListener('scroll', this._editorScrollHandler);
            }
            this._livePreviewScrollUnsubscribe?.();
            this._livePreviewScrollUnsubscribe = null;
            if (this._previewScrollHandler) {
                preview.removeEventListener('scroll', this._previewScrollHandler);
            }

            // Drop any frame queued by the previous note, so its write can't land
            // against the new note's content.
            if (this._editorSyncFrame) {
                cancelAnimationFrame(this._editorSyncFrame);
                this._editorSyncFrame = null;
            }
            if (this._previewSyncFrame) {
                cancelAnimationFrame(this._previewSyncFrame);
                this._previewSyncFrame = null;
            }
            
            // Create new scroll handlers
            this._editorScrollHandler = (providedMetrics = null) => {
                if (this.isScrolling) {
                    this.isScrolling = false;
                    return;
                }

                if (useAnchors()) {
                    // Coalesce bursts into one sync per frame: _getScrollAnchors()
                    // reads a rect per landmark, so running it per scroll event is
                    // O(landmarks) layout work at event rate. The frame callback
                    // re-reads scrollTop, so it always acts on the latest position.
                    if (this._editorSyncFrame) return;
                    this._editorSyncFrame = requestAnimationFrame(() => {
                        this._editorSyncFrame = null;

                        // Landmark-anchored sync using EDITOR PERCENTAGE (not line
                        // index — see _buildAnchorRange for the wrap-safety reason).
                        // Preview lands at the pixel position interpolated between
                        // the bracketing landmark pair. Degenerates to legacy
                        // percentage sync when there are no landmarks.
                        const editorScrollable = editor.scrollHeight - editor.clientHeight;
                        if (editorScrollable <= 0) return;

                        const editorPct = editor.scrollTop / editorScrollable;
                        const totalLines = (this.noteContent || '').split('\n').length;
                        const anchors = this._getScrollAnchors();

                        // Store as percentage so cross-view-mode restore works even
                        // when the editor is hidden (display:none, scrollHeight=0).
                        if (this.currentNote) {
                            this.noteScrollPositions[this.currentNote] = { editorPct };
                        }

                        if (preview.scrollHeight - preview.clientHeight > 0) {
                            const target = this._editorPctToPreviewScrollTop(
                                editorPct, anchors, editor, preview, totalLines
                            );
                            // Only arm the reentrancy guard when the write will actually
                            // move the pane. Assigning an unchanged scrollTop fires no
                            // scroll event, which would leave the guard set and make it
                            // swallow the user's next real scroll.
                            if (Math.abs(preview.scrollTop - target) >= 1) {
                                this.isScrolling = true;
                                preview.scrollTop = target;
                            }
                        }
                    });
                } else {
                    // Percentage sync: the default, and what runs when the
                    // smart-scroll-sync preference is off.
                    const metrics = providedMetrics || this.getActiveEditorScrollMetrics();
                    if (!metrics) return;
                    const scrollableHeight = metrics.scrollHeight - metrics.clientHeight;
                    if (scrollableHeight <= 0) return;

                    const scrollPercentage = metrics.top / scrollableHeight;
                    const previewScrollableHeight = preview.scrollHeight - preview.clientHeight;

                    if (this.currentNote) {
                        this.noteScrollPositions[this.currentNote] = scrollPercentage;
                    }

                    if (previewScrollableHeight > 0) {
                        this.isScrolling = true;
                        preview.scrollTop = scrollPercentage * previewScrollableHeight;
                    }
                }
            };

            this._previewScrollHandler = () => {
                // The signpost tracks the viewport, not the source of the scroll,
                // so it must update before the sync guard bails out on
                // programmatic scrolls.
                if (this.viewMode === 'preview'
                    && typeof this.scheduleStickyHeadingForScroll === 'function') {
                    this.scheduleStickyHeadingForScroll();
                }

                if (this.isScrolling) {
                    this.isScrolling = false;
                    return;
                }

                if (useAnchors()) {
                    // Frame-coalesced for the same reason as the editor handler above.
                    if (this._previewSyncFrame) return;
                    this._previewSyncFrame = requestAnimationFrame(() => {
                        this._previewSyncFrame = null;

                        const previewScrollable = preview.scrollHeight - preview.clientHeight;
                        if (previewScrollable <= 0) return;

                        const anchors = this._getScrollAnchors();
                        const totalLines = (this.noteContent || '').split('\n').length;
                        const editorPct = this._previewScrollTopToEditorPct(
                            preview.scrollTop, anchors, editor, preview, totalLines
                        );

                        // Capture preview-driven scrolls too — this is the only path
                        // that fires in preview-only mode, where the textarea is
                        // display:none and never scrolls.
                        if (this.currentNote) {
                            this.noteScrollPositions[this.currentNote] = { editorPct };
                        }

                        const editorScrollable = editor.scrollHeight - editor.clientHeight;
                        if (editorScrollable > 0) {
                            const target = editorPct * editorScrollable;
                            if (Math.abs(editor.scrollTop - target) >= 1) {
                                this.isScrolling = true;
                                editor.scrollTop = target;
                            }
                        }
                    });
                } else {
                    const scrollableHeight = preview.scrollHeight - preview.clientHeight;
                    if (scrollableHeight <= 0) return;

                    const scrollPercentage = preview.scrollTop / scrollableHeight;
                    const editorMetrics = this.getActiveEditorScrollMetrics();
                    const editorScrollableHeight = editorMetrics
                        ? editorMetrics.scrollHeight - editorMetrics.clientHeight
                        : 0;

                    if (this.currentNote) {
                        this.noteScrollPositions[this.currentNote] = scrollPercentage;
                    }

                    if (editorScrollableHeight > 0) {
                        this.isScrolling = true;
                        this.setActiveEditorScrollPercentage(scrollPercentage);
                    }
                }
            };

            // Attach new listeners
            if (liveEditor) {
                this._livePreviewScrollUnsubscribe = liveEditor.onScroll(this._editorScrollHandler);
            } else {
                classicEditor.addEventListener('scroll', this._editorScrollHandler, { passive: true });
            }
            preview.addEventListener('scroll', this._previewScrollHandler);
        },

        // Check if stats plugin is enabled
        async checkStatsPlugin() {
            try {
                const response = await fetch('/api/plugins');
                const data = await response.json();
                const statsPlugin = data.plugins.find(p => p.id === 'note_stats');
                this.statsPluginEnabled = statsPlugin && statsPlugin.enabled;

                // Calculate stats for current note if enabled
                if (this.statsPluginEnabled && this.noteContent) {
                    this.calculateStats();
                }
            } catch (error) {
                console.error('Failed to check stats plugin:', error);
                this.statsPluginEnabled = false;
            }
        },

        // Calculate note statistics (client-side)
        calculateStats() {
            if (!this.statsPluginEnabled || !this.noteContent) {
                this.noteStats = null;
                return;
            }

            const content = this.noteContent;

            // Word count
            const words = (content.match(/\S+/g) || []).length;

            // Character count
            const chars = content.replace(/\s/g, '').length;
            const totalChars = content.length;

            // Reading time (200 words per minute)
            const readingTime = Math.max(1, Math.round(words / 200));

            // Line count
            const lines = content.split('\n').length;

            // Paragraph count
            const paragraphs = content.split('\n\n').filter(p => p.trim()).length;

            // Sentences: punctuation [.!?]+ followed by space or end-of-string
            const sentences = (content.match(/[.!?]+(?:\s|$)/g) || []).length;

            // List items: lines starting with -, *, + or a number (e.g. 1., 10.), excluding tasks [-]
            const listItems = (content.match(/^\s*(?:[-*+]|\d+\.)\s+(?!\[)/gm) || []).length;

            // Tables: markdown table separator rows (| --- | --- |)
            const tables = (content.match(/^\s*\|(?:\s*:?-+:?\s*\|){1,}\s*$/gm) || []).length;

            // Link count (standard markdown links)
            const markdownLinkMatches = content.match(/\[([^\]]+)\]\(([^\)]+)\)/g) || [];
            const markdownLinks = markdownLinkMatches.length;
            // Test the target, not the whole link: a label mentioning ".md" is not an internal link.
            const markdownInternalLinks = markdownLinkMatches.filter(l => /\]\([^)]+\.md(?:#[^)]*)?\)$/.test(l)).length;
            
            // Wikilink count ([[note]] or [[note|display text]] format)
            const wikilinks = (content.match(/\[\[([^\]|]+)(?:\|[^\]]+)?\]\]/g) || []).length;

            // Total links (markdown + wikilinks)
            const links = markdownLinks + wikilinks;
            const internalLinks = markdownInternalLinks + wikilinks; // All wikilinks are internal

            // Code blocks
            const codeBlocks = (content.match(/```[\s\S]*?```/g) || []).length;
            // Fences come out first: the ``` pairs around a block otherwise match
            // the inline pattern and each block counts as an inline span as well.
            const inlineCode = (content.replace(/```[\s\S]*?```/g, '').match(/`[^`]+`/g) || []).length;
            
            // Headings
            const h1 = (content.match(/^# /gm) || []).length;
            const h2 = (content.match(/^## /gm) || []).length;
            const h3 = (content.match(/^### /gm) || []).length;
            
            // Tasks: found the same way the preview's clickable checkboxes are, so the
            // panel counts exactly the boxes you can see and tick. A plain `- [x]` search
            // would instead count examples inside code fences and frontmatter while
            // missing every task on a *, + or numbered marker.
            const contentLines = content.split('\n');
            const taskLines = this._scanTaskLines(content);
            const totalTasks = taskLines.length;
            const completedTasks = taskLines.filter((i) => {
                const state = contentLines[i].match(TASK_ITEM_RE);
                return state && state[2] !== ' ';
            }).length;
            const pendingTasks = totalTasks - completedTasks;
            const completionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

            // Images
            const images = (content.match(/!\[([^\]]*)\]\(([^\)]+)\)/g) || []).length;

            // Blockquotes
            const blockquotes = (content.match(/^> /gm) || []).length;

            this.noteStats = {
                words,
                sentences,
                characters: chars,
                total_characters: totalChars,
                reading_time_minutes: readingTime,
                lines,
                paragraphs,
                list_items: listItems,
                tables,
                links,
                internal_links: internalLinks,
                external_links: links - internalLinks,
                wikilinks,
                code_blocks: codeBlocks,
                inline_code: inlineCode,
                headings: {
                    h1,
                    h2,
                    h3,
                    total: h1 + h2 + h3
                },
                tasks: {
                    total: totalTasks,
                    completed: completedTasks,
                    pending: pendingTasks,
                    completion_rate: completionRate
                },
                images,
                blockquotes
            };
        },

        // Parse YAML frontmatter metadata from note content
        parseMetadata() {
            if (!this.noteContent) {
                this.noteMetadata = null;
                this._lastFrontmatter = null;
                return;
            }

            const content = this.noteContent;

            // Check if content starts with frontmatter
            if (!content.trim().startsWith('---')) {
                this.noteMetadata = null;
                this._lastFrontmatter = null;
                return;
            }

            try {
                const lines = content.split('\n');
                if (lines[0].trim() !== '---') {
                    this.noteMetadata = null;
                    this._lastFrontmatter = null;
                    return;
                }

                // Find closing ---
                let endIdx = -1;
                for (let i = 1; i < lines.length; i++) {
                    if (lines[i].trim() === '---') {
                        endIdx = i;
                        break;
                    }
                }

                if (endIdx === -1) {
                    this.noteMetadata = null;
                    this._lastFrontmatter = null;
                    return;
                }

                // Performance optimization: skip parsing if frontmatter unchanged
                const frontmatterRaw = lines.slice(0, endIdx + 1).join('\n');
                if (frontmatterRaw === this._lastFrontmatter) {
                    return; // No change, keep existing metadata
                }
                this._lastFrontmatter = frontmatterRaw;

                const frontmatterLines = lines.slice(1, endIdx);
                const metadata = {};
                let currentKey = null;
                let currentValue = [];

                for (const line of frontmatterLines) {
                    // Check for new key: value pair (supports keys with hyphens/underscores)
                    const keyMatch = line.match(/^([a-zA-Z_][\w-]*):\s*(.*)$/);

                    if (keyMatch) {
                        // Save previous key if exists
                        if (currentKey) {
                            metadata[currentKey] = this.parseYamlValue(currentValue.join('\n'));
                        }

                        currentKey = keyMatch[1];
                        const value = keyMatch[2].trim();
                        currentValue = [value];
                    } else if (line.match(/^\s+-\s+/) && currentKey) {
                        // List item continuation (e.g., "  - item")
                        currentValue.push(line);
                    } else if (line.startsWith('  ') && currentKey) {
                        // Indented content (multiline value)
                        currentValue.push(line);
                    }
                }

                // Save last key
                if (currentKey) {
                    metadata[currentKey] = this.parseYamlValue(currentValue.join('\n'));
                }

                this.noteMetadata = Object.keys(metadata).length > 0 ? metadata : null;

            } catch (error) {
                console.error('Failed to parse frontmatter:', error);
                this.noteMetadata = null;
                this._lastFrontmatter = null;
            }
        },

        // Parse a YAML value (handles arrays, strings, numbers, booleans)
        parseYamlValue(value) {
            if (!value || value.trim() === '') return null;

            value = value.trim();

            // Check for inline array: [item1, item2]
            if (value.startsWith('[') && value.endsWith(']')) {
                const inner = value.slice(1, -1);
                return inner.split(',').map(s => s.trim().replace(/^["']|["']$/g, '')).filter(s => s);
            }

            // Check for YAML list format (multiple lines starting with -)
            if (value.includes('\n  -') || value.startsWith('  -')) {
                const items = [];
                const lines = value.split('\n');
                for (const line of lines) {
                    const match = line.match(/^\s*-\s*(.+)$/);
                    if (match) {
                        items.push(match[1].trim().replace(/^["']|["']$/g, ''));
                    }
                }
                return items.length > 0 ? items : value;
            }

            // Check for boolean
            if (value.toLowerCase() === 'true') return true;
            if (value.toLowerCase() === 'false') return false;

            // Check for number
            if (/^-?\d+(\.\d+)?$/.test(value)) {
                return parseFloat(value);
            }

            // Return as string (remove quotes if present)
            return value.replace(/^["']|["']$/g, '');
        },

        // Check if a string is a URL
        isUrl(str) {
            if (typeof str !== 'string') return false;
            return /^https?:\/\/\S+$/i.test(str.trim());
        },

        // Escape HTML to prevent XSS
        escapeHtml(str) {
            const div = document.createElement('div');
            div.textContent = str;
            return div.innerHTML;
        },

        // Format metadata value for display
        formatMetadataValue(key, value) {
            if (value === null || value === undefined) return '';

            // Arrays are handled separately in the template
            if (Array.isArray(value)) return value;

            // Format dates nicely
            if (key === 'date' || key === 'created' || key === 'modified' || key === 'updated') {
                let date;
                // Parse date-only strings (YYYY-MM-DD) as local dates to avoid timezone issues
                if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
                    const [year, month, day] = value.split('-').map(Number);
                    date = new Date(year, month - 1, day);  // month is 0-indexed
                } else {
                    date = new Date(value);
                }
                if (!isNaN(date.getTime())) {
                    return date.toLocaleDateString(this.currentLocale, {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric'
                    });
                }
            }

            // Booleans
            if (typeof value === 'boolean') {
                return value ? this.t('common.yes') : this.t('common.no');
            }

            return String(value);
        },

        // Format metadata value as HTML (for URL support)
        formatMetadataValueHtml(key, value) {
            const formatted = this.formatMetadataValue(key, value);

            // Check if it's a URL
            if (this.isUrl(formatted)) {
                const escaped = this.escapeHtml(formatted);
                // Truncate long URLs for display
                const displayUrl = formatted.length > 40
                    ? formatted.substring(0, 37) + '...'
                    : formatted;
                return `<a href="${escaped}" target="_blank" rel="noopener noreferrer" class="metadata-link">${this.escapeHtml(displayUrl)}</a>`;
            }

            return this.escapeHtml(formatted);
        },

        // Get priority metadata fields (shown in collapsed view)
        getPriorityMetadataFields() {
            if (!this.noteMetadata) return [];

            // Fields to show in collapsed view, in order of priority
            const priority = ['date', 'created', 'author', 'status', 'priority', 'type', 'category'];
            const fields = [];

            for (const key of priority) {
                if (this.noteMetadata[key] !== undefined && !Array.isArray(this.noteMetadata[key])) {
                    const formatted = this.formatMetadataValue(key, this.noteMetadata[key]);
                    const isUrl = this.isUrl(formatted);
                    fields.push({
                        key,
                        value: formatted,
                        valueHtml: isUrl ? this.formatMetadataValueHtml(key, this.noteMetadata[key]) : this.escapeHtml(formatted),
                        isUrl
                    });
                }
            }

            return fields.slice(0, 3); // Show max 3 fields in collapsed view
        },

        // Get all metadata fields except tags (for expanded view)
        getAllMetadataFields() {
            if (!this.noteMetadata) return [];

            return Object.entries(this.noteMetadata)
                .filter(([key]) => key !== 'tags') // Tags shown separately
                .map(([key, value]) => {
                    const isArray = Array.isArray(value);
                    const formatted = this.formatMetadataValue(key, value);
                    const isUrl = !isArray && this.isUrl(formatted);
                    return {
                        key,
                        value: formatted,
                        valueHtml: isUrl ? this.formatMetadataValueHtml(key, value) : this.escapeHtml(formatted),
                        isArray,
                        isUrl
                    };
                });
        },

        // Check if note has any displayable metadata
        getHasMetadata() {
            const has = this.noteMetadata && Object.keys(this.noteMetadata).length > 0;
            return has;
        },

        // Get tags from metadata
        getMetadataTags() {
            if (!this.noteMetadata || !this.noteMetadata.tags) return [];
            return Array.isArray(this.noteMetadata.tags) ? this.noteMetadata.tags : [this.noteMetadata.tags];
        },

        // Save sidebar width to localStorage
        saveSidebarWidth() {
            localStorage.setItem('sidebarWidth', this.sidebarWidth.toString());
        },

        // Save view mode to localStorage
        saveViewMode() {
            try {
                localStorage.setItem('viewMode', this.viewMode);
            } catch (error) {
                console.error('Error saving view mode:', error);
            }
        },

        saveTagsExpanded() {
            try {
                localStorage.setItem('tagsExpanded', this.tagsExpanded.toString());
            } catch (error) {
                console.error('Error saving tags expanded state:', error);
            }
        },

        // Start resizing sidebar
        startResize(event) {
            this.isResizing = true;
            event.preventDefault();

            const resize = (e) => {
                if (!this.isResizing) return;

                // Calculate new width based on mouse position
                const newWidth = e.clientX;

                // Clamp between min and max
                if (newWidth >= 200 && newWidth <= 600) {
                    this.sidebarWidth = newWidth;
                }
            };

            const stopResize = () => {
                if (this.isResizing) {
                    this.isResizing = false;
                    this.saveSidebarWidth();
                    document.removeEventListener('mousemove', resize);
                    document.removeEventListener('mouseup', stopResize);
                }
            };

            document.addEventListener('mousemove', resize);
            document.addEventListener('mouseup', stopResize);
        },

        // Start resizing split panes (editor/preview)
        startSplitResize(event) {
            this.isResizingSplit = true;
            event.preventDefault();

            const container = event.target.parentElement;

            const resize = (e) => {
                if (!this.isResizingSplit) return;

                const containerRect = container.getBoundingClientRect();
                const mouseX = e.clientX - containerRect.left;
                const percentage = (mouseX / containerRect.width) * 100;

                // Clamp between 20% and 80%
                if (percentage >= 20 && percentage <= 80) {
                    this.editorWidth = percentage;
                }
            };

            const stopResize = () => {
                if (this.isResizingSplit) {
                    this.isResizingSplit = false;
                    this.saveEditorWidth();
                    document.removeEventListener('mousemove', resize);
                    document.removeEventListener('mouseup', stopResize);
                }
            };

            document.addEventListener('mousemove', resize);
            document.addEventListener('mouseup', stopResize);
        },

        // Setup mobile view mode handler (auto-switch from split to edit on mobile)
        setupMobileViewMode() {
            const MOBILE_BREAKPOINT = 768; // Match CSS breakpoint
            let previousWidth = window.innerWidth;
            this.isMobileViewport = previousWidth <= MOBILE_BREAKPOINT;

            const handleResize = () => {
                const currentWidth = window.innerWidth;
                const wasMobile = previousWidth <= MOBILE_BREAKPOINT;
                const isMobile = currentWidth <= MOBILE_BREAKPOINT;
                this.isMobileViewport = isMobile;

                // If switching from desktop to mobile and in split mode
                if (!wasMobile && isMobile && this.viewMode === 'split') {
                    this.viewMode = 'edit';
                }

                // Hide floating reader controls if resizing out of mobile outside Zen
                if (wasMobile && !isMobile && !this.zenMode) {
                    this.readingControlsVisible = false;
                }

                previousWidth = currentWidth;
                // Any width change reflows the preview and moves heading offsets.
                this.scheduleStickyHeadingForScroll();
            };

            // Listen for window resize
            window.addEventListener('resize', handleResize);

            // Check initial state
            if (this.isMobileViewport && this.viewMode === 'split') {
                this.viewMode = 'edit';
            }
        },

        // Save editor width to localStorage
        saveEditorWidth() {
            localStorage.setItem('editorWidth', this.editorWidth.toString());
        },

        /**
         * Restore the saved scroll position for the current note in both panes. Also
         * called from the viewMode watcher because browsers reset scrollTop when an
         * overflow:auto element goes from display:none back to visible. Accepts either
         * a legacy number (percentage) or { editorPct } from the anchor path, so the
         * smart-scroll-sync preference is safe to flip mid-session. Idempotent;
         * isScrolling keeps the sync handlers from echoing these programmatic writes.
         */
        _restoreNoteScroll() {
            if (!this.currentNote || this.currentMedia) return;
            const stored = this.noteScrollPositions[this.currentNote];
            if (stored === undefined || stored === null) return;

            if (!this._domCache.editor || !this._domCache.previewContainer) {
                this.refreshDOMCache();
            }
            const editor = this._domCache.editor;
            const preview = this._domCache.previewContainer;

            // Normalize both storage shapes into a single editorPct value.
            let pct = null;
            if (typeof stored === 'number') pct = stored;
            else if (typeof stored === 'object' && Number.isFinite(stored.editorPct)) pct = stored.editorPct;
            if (pct === null) return;

            const editorMetrics = this.getActiveEditorScrollMetrics();
            if (editorMetrics && editorMetrics.scrollHeight > editorMetrics.clientHeight) {
                this.isScrolling = true;
                this.setActiveEditorScrollPercentage(pct);
            }
            if (preview) {
                const scrollable = preview.scrollHeight - preview.clientHeight;
                if (scrollable > 0) {
                    if (this.smartScrollSync && this.editorMode !== 'live-preview' && editor) {
                        const anchors = this._getScrollAnchors();
                        const totalLines = (this.noteContent || '').split('\n').length;
                        this.isScrolling = true;
                        preview.scrollTop = this._editorPctToPreviewScrollTop(
                            pct, anchors, editor, preview, totalLines
                        );
                    } else {
                        this.isScrolling = true;
                        preview.scrollTop = pct * scrollable;
                    }
                }
            }
            requestAnimationFrame(() => {
                this.isScrolling = false;
                this.scheduleStickyHeadingForScroll();
            });
        },

        // Scroll to top of editor and preview
        scrollToTop() {
            // Disable scroll sync temporarily to prevent interference
            this.isScrolling = true;

            // Use cached references (refresh if not available)
            if (!this._domCache.editor || !this._domCache.previewContainer) {
                this.refreshDOMCache();
            }

            // Only scroll the visible panes based on viewMode
            if (this.viewMode === 'edit' || this.viewMode === 'split') {
                this.setActiveEditorScrollPercentage(0);
            }

            if (this.viewMode === 'preview' || this.viewMode === 'split') {
                // Scroll the preview container (parent of .markdown-preview)
                if (this._domCache.previewContainer) {
                    this._domCache.previewContainer.scrollTop = 0;
                }
            }

            // Re-enable scroll sync after a short delay
            setTimeout(() => {
                this.isScrolling = false;
            }, CONFIG.SCROLL_SYNC_DELAY);
        },

        // Export current note as raw Markdown (.md). Frontmatter preserved as-is.
        async exportToMarkdown() {
            if (!this.currentNote || !this.noteContent) {
                this.toast(this.t('notes.no_content'), { type: 'info' });
                return;
            }

            try {
                const noteName = this.currentNoteName || 'note';
                const filename = noteName.toLowerCase().endsWith('.md') ? noteName : noteName + '.md';

                const blob = new Blob([this.noteContent], { type: 'text/markdown;charset=utf-8' });
                const url = URL.createObjectURL(blob);

                const a = document.createElement('a');
                a.href = url;
                a.download = filename;
                a.style.display = 'none';
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);

                // Defer revoke so the browser has time to start the download
                setTimeout(() => URL.revokeObjectURL(url), 1000);
            } catch (error) {
                console.error('Markdown export failed:', error);
                this.toast('Markdown export failed: ' + error.message, { type: 'error' });
            }
        },

        // Export current note as HTML via backend API
        async exportToHTML() {
            if (!this.currentNote || !this.noteContent) {
                this.toast(this.t('notes.no_content'), { type: 'info' });
                return;
            }

            try {
                // Build API URL with current theme
                const currentTheme = this.currentTheme || 'light';
                const encodedPath = this.currentNote.split('/').map(s => encodeURIComponent(s)).join('/');
                const url = `/api/export/${encodedPath}?theme=${encodeURIComponent(currentTheme)}`;

                // Fetch the exported HTML from backend
                const response = await fetch(url);
                if (!response.ok) {
                    const error = await response.json().catch(() => ({ detail: 'Export failed' }));
                    throw new Error(error.detail || 'Export failed');
                }

                // Get filename from Content-Disposition header or use note name
                let filename = (this.currentNoteName || 'note') + '.html';
                const contentDisposition = response.headers.get('Content-Disposition');
                if (contentDisposition) {
                    const match = contentDisposition.match(/filename="([^"]+)"/);
                    if (match) {
                        filename = match[1];
                    }
                }

                // Download as blob
                const blob = await response.blob();
                const blobUrl = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = blobUrl;
                a.download = filename;
                document.body.appendChild(a);
                a.click();

                // Cleanup
                URL.revokeObjectURL(blobUrl);
                document.body.removeChild(a);

            } catch (error) {
                console.error('HTML export failed:', error);
                this.toast(this.t('export.failed', { error: error.message }), { type: 'error' });
            }
        },

        // Open print preview in new window
        printPreview() {
            if (!this.currentNote || !this.noteContent) {
                this.toast(this.t('notes.no_content'), { type: 'info' });
                return;
            }

            // Build API URL with current theme and download=false for inline display
            const currentTheme = this.currentTheme || 'light';
            const encodedPath = this.currentNote.split('/').map(s => encodeURIComponent(s)).join('/');
            const url = `/api/export/${encodedPath}?theme=${encodeURIComponent(currentTheme)}&download=false`;

            // Open in new window/tab
            window.open(url, '_blank');
        },

        // Copy current note link to clipboard
        async copyNoteLink() {
            if (!this.currentNote) return;

            // Build the full URL
            const pathWithoutExtension = this.currentNote.replace('.md', '');
            const encodedPath = pathWithoutExtension.split('/').map(segment => encodeURIComponent(segment)).join('/');
            const url = `${window.location.origin}/${encodedPath}`;

            try {
                await navigator.clipboard.writeText(url);
            } catch (error) {
                // Fallback for older browsers
                const textArea = document.createElement('textarea');
                textArea.value = url;
                document.body.appendChild(textArea);
                textArea.select();
                document.execCommand('copy');
                document.body.removeChild(textArea);
            }

            // Show brief "Copied!" feedback
            this.linkCopied = true;
            setTimeout(() => {
                this.linkCopied = false;
            }, 1500);
        },

        // ============================================================================
        // Share Functions
        // ============================================================================

        // Load list of shared note paths (for visual indicators and Shared sidebar panel)
        async loadSharedNotePaths() {
            try {
                const response = await fetch('/api/shared-notes');
                if (response.ok) {
                    const data = await response.json();
                    this._sharedNotePaths = new Set(data.paths || []);
                    this._syncSharedNotePathsList();
                }
            } catch (error) {
                console.error('Failed to load shared note paths:', error);
                this._sharedNotePaths = new Set();
                this._sharedNotePathsList = [];
            }
        },

        _syncSharedNotePathsList() {
            this._sharedNotePathsList = [...this._sharedNotePaths].sort((a, b) =>
                a.localeCompare(b, undefined, { sensitivity: 'base' })
            );
        },

        /** Display rows for Shared notes panel: name + folder line (search-style) */
        getSharedPanelItems() {
            return this._sharedNotePathsList.map((path) => {
                const noMd = path.replace(/\.md$/i, '');
                const last = Math.max(noMd.lastIndexOf('/'), noMd.lastIndexOf('\\'));
                const name = last < 0 ? noMd : noMd.slice(last + 1);
                const folder = last < 0 ? '' : noMd.slice(0, last).replace(/\\/g, '/');
                return { path, name, folder: folder || 'Root' };
            });
        },

        // Check if a note is currently shared (O(1) lookup)
        isNoteShared(notePath) {
            return this._sharedNotePaths.has(notePath);
        },

        // ============================================
        // Quick Switcher (Ctrl/Cmd+K)
        // ============================================

        openQuickSwitcher() {
            const textarea = document.getElementById('note-editor');
            if (this.editorMode === 'live-preview' && this._livePreviewEditor?.hasFocus()) {
                this.linkInsertCursorPos = this._livePreviewEditor.getSelection().from;
            } else {
                this.linkInsertCursorPos = (document.activeElement === textarea)
                    ? textarea.selectionStart
                    : null;
            }
            this.showQuickSwitcher = true;
            this.quickSwitcherQuery = '';
            this.quickSwitcherIndex = 0;
            // Populate initial results (excluding system folders when setting is on)
            const _allNotes = this.allNotes || [];
            this.quickSwitcherResults = (this.hideUnderscoreFolders
                ? _allNotes.filter(n => !(n.path || '').split('/').some(seg => seg.startsWith('_')))
                : _allNotes).slice(0, 10);
            // Focus the input after the modal renders
            this.$nextTick(() => {
                const input = document.getElementById('quickSwitcherInput');
                if (input) input.focus();
            });
        },

        closeQuickSwitcher() {
            this.showQuickSwitcher = false;
            this.quickSwitcherQuery = '';
            this.quickSwitcherIndex = 0;
            this.linkInsertCursorPos = null;
        },

        insertWikiLink(note) {
            if (!note) return;
            const linkPath = note.path.replace(/\.md$/, '');
            const wikilink = `[[${linkPath}]]`;
            if (this.editorMode === 'live-preview' && this._livePreviewEditor) {
                const fallback = this._livePreviewEditor.getContent().length;
                const position = this.linkInsertCursorPos ?? fallback;
                this._livePreviewEditor.replaceRange({
                    from: position,
                    insert: wikilink,
                    selection: {
                        anchor: position + wikilink.length,
                        head: position + wikilink.length,
                    },
                    userEvent: 'input.complete',
                });
                this._livePreviewEditor.focus();
                return;
            }

            const textarea = document.getElementById('note-editor');
            if (!textarea) return;
            const pos = this.linkInsertCursorPos ?? textarea.value.length;
            textarea.setRangeText(wikilink, pos, pos, 'end');
            this.noteContent = textarea.value;
            this.autoSave();
            textarea.focus();
            textarea.selectionStart = textarea.selectionEnd = pos + wikilink.length;
        },

        // Filter notes for quick switcher based on query
        filterQuickSwitcher(query) {
            // Only include actual notes, not images; exclude system folders when setting is on
            const notes = (this.notes || []).filter(n =>
                n.type === 'note' &&
                (!this.hideUnderscoreFolders || !n.path.split('/').some(seg => seg.startsWith('_')))
            );
            if (!query || !query.trim()) {
                // Show recent notes when no query
                return notes.slice(0, 10);
            }
            const q = query.toLowerCase();
            return notes
                .filter(n =>
                    n.name.toLowerCase().includes(q) ||
                    n.path.toLowerCase().includes(q)
                )
                .slice(0, 10);
        },

        // Handle keyboard navigation in quick switcher
        handleQuickSwitcherKeydown(e) {
            const results = this.quickSwitcherResults;

            if (e.key === 'ArrowDown') {
                e.preventDefault();
                this.quickSwitcherIndex = Math.min(this.quickSwitcherIndex + 1, results.length - 1);
                this.scrollQuickSwitcherIntoView();
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                this.quickSwitcherIndex = Math.max(this.quickSwitcherIndex - 1, 0);
                this.scrollQuickSwitcherIntoView();
            } else if (e.key === 'Enter') {
                e.preventDefault();
                const note = results[this.quickSwitcherIndex];
                if (note) {
                    if (e.shiftKey) {
                        this.insertWikiLink(note);
                    } else {
                        this.loadNote(note.path);
                    }
                    this.closeQuickSwitcher();
                }
            } else if (e.key === 'Escape') {
                e.preventDefault();
                this.closeQuickSwitcher();
            }
        },

        // Scroll selected item into view in quick switcher
        scrollQuickSwitcherIntoView() {
            this.$nextTick(() => {
                const items = document.querySelectorAll('[data-quick-switcher-item]');
                if (items[this.quickSwitcherIndex]) {
                    items[this.quickSwitcherIndex].scrollIntoView({ block: 'nearest' });
                }
            });
        },

        // Select note from quick switcher by click
        selectQuickSwitcherNote(note) {
            this.loadNote(note.path);
            this.closeQuickSwitcher();
        },

        // Close share modal and reset state after animation
        closeShareModal() {
            this.showShareModal = false;
            clearTimeout(this._shareSlugCheckTid);
            // Delay state reset until modal is fully hidden. Reopening cancels it,
            // otherwise a pending reset lands on the freshly loaded dialog and blanks
            // it while it is on screen.
            clearTimeout(this._shareResetTid);
            this._shareResetTid = setTimeout(() => {
                this.showShareQR = false;
                this.shareInfo = null;
                this.shareLoading = false;
                this.shareUseRandomLink = true;
                this.shareSlug = '';
                this.shareSlugState = '';
            }, 200);
        },

        // Generate QR code for share URL
        generateQRCode(url) {
            if (!url || typeof qrcode === 'undefined') return '';
            try {
                const qr = qrcode(0, 'M'); // 0 = auto version, M = medium error correction
                qr.addData(url);
                qr.make();
                return qr.createDataURL(4); // 4 = module size in pixels
            } catch (e) {
                console.error('QR code generation failed:', e);
                return '';
            }
        },
        
        /**
         * Correct the scheme and host of a server-generated share URL.
         *
         * The backend builds share URLs from request.base_url, whose scheme comes from
         * the connection it actually received. Behind a TLS-terminating reverse proxy
         * that connection is plain http, so the link comes back as http:// even though
         * the note is reachable only over https. The browser is authoritative for the
         * scheme and host it is currently on, so adopt those two and keep the server's
         * path, which may carry a deployment prefix the frontend cannot infer.
         *
         * When sharePublicOrigin is configured (LAN browse, public share host), prefer
         * that origin instead so the dialog / QR / clipboard show the outbound URL.
         */
        _localizeShareUrl(info) {
            if (!info || typeof info.url !== 'string' || !info.url) return info;
            try {
                const src = new URL(info.url, window.location.href);
                const origin = this.sharePublicOrigin || window.location.origin;
                // Take the origin wholesale rather than assigning protocol/host
                // separately: the URL host setter leaves an existing port in place when
                // the new value carries none, which would yield https://host:8000/...
                info.url = new URL(
                    src.pathname + src.search + src.hash,
                    origin
                ).toString();
            } catch (e) {
                // Keep the server's value rather than risk producing a broken link.
                console.warn('Could not normalize share URL:', e);
            }
            return info;
        },

        /**
         * Drop YAML frontmatter so a suggested link name comes from the prose.
         */
        _bodyWithoutFrontmatter(content) {
            const text = typeof content === 'string' ? content : '';
            const lines = text.split('\n');
            if (lines[0]?.trim() !== '---') return text;
            for (let i = 1; i < lines.length; i++) {
                if (lines[i].trim() === '---') return lines.slice(i + 1).join('\n');
            }
            return text;
        },

        /**
         * Spell text with the ASCII letters a share slug can hold: café -> cafe,
         * straße -> strasse. Case is kept for callers that care about it, and
         * characters with no Latin reading are left in place for them to deal with.
         */
        _toSlugAlphabet(text) {
            return (text || '')
                .replace(SLUG_TRANSLITERATION_RE, (ch) => {
                    const mapped = SLUG_TRANSLITERATIONS[ch.toLowerCase()];
                    if (!mapped) return ch;
                    return ch === ch.toLowerCase() ? mapped : mapped[0].toUpperCase() + mapped.slice(1);
                })
                .normalize('NFKD')
                .replace(/[\u0300-\u036f]/g, '');
        },

        /** Reduce text to the token alphabet the backend accepts. */
        _slugify(text) {
            return this._toSlugAlphabet(text)
                .replace(/[^A-Za-z0-9]+/g, '-')
                .replace(/^-+|-+$/g, '')
                .slice(0, CONFIG.SHARE_SLUG_MAX_LENGTH)
                .replace(/-+$/g, '')
                .toLowerCase();
        },

        /**
         * Propose a link name from the note's opening words, falling back to its
         * filename when those are all markup or a script the URL alphabet can't hold.
         */
        _suggestShareSlug() {
            const body = this._bodyWithoutFrontmatter(this.noteContent);
            const openingWords = (text) => text
                .replace(/^#{1,6}\s+/gm, '')
                .replace(/[*_`~>\[\]()!|]/g, ' ')
                .split(/\s+/)
                .filter(Boolean)
                .slice(0, CONFIG.SHARE_SLUG_WORDS)
                .join(' ');
            // The heading on its own reads best. Reaching into the rest of the body is
            // for notes that open straight into prose, or whose title is a word or two.
            const firstLine = body.split('\n').find(line => line.trim()) || '';
            for (const candidate of [openingWords(firstLine), openingWords(body)]) {
                const slug = this._slugify(candidate);
                if (slug.length >= CONFIG.SHARE_SLUG_MIN_LENGTH) return slug;
            }
            const filename = (this.currentNote || '').split('/').pop().replace(/\.md$/, '');
            return this._slugify(filename);
        },

        /**
         * Keep field and state identical, dropping characters a URL can't carry.
         * Accented letters are spelled out rather than deleted, so typing a name
         * produces what the suggested one would have.
         */
        onShareSlugInput(event) {
            const el = event?.target;
            const cleaned = this._toSlugAlphabet(el ? el.value : this.shareSlug)
                .replace(/\s+/g, '-')
                .replace(/[^A-Za-z0-9_-]/g, '')
                .slice(0, CONFIG.SHARE_SLUG_MAX_LENGTH);
            this.shareSlug = cleaned;
            // Alpine repaints only when the bound value changes, and a rejected
            // keystroke leaves it unchanged, so put the field back by hand.
            if (el && el.value !== cleaned) el.value = cleaned;
            this._scheduleShareSlugCheck();
        },

        onShareRandomLinkToggle() {
            if (this.shareUseRandomLink) {
                this.shareSlugState = '';
                return;
            }
            if (!this.shareSlug) this.shareSlug = this._suggestShareSlug();
            this._scheduleShareSlugCheck();
        },

        _scheduleShareSlugCheck() {
            clearTimeout(this._shareSlugCheckTid);
            const slug = this.shareSlug;
            if (!slug) {
                this.shareSlugState = '';
                return;
            }
            if (slug.length < CONFIG.SHARE_SLUG_MIN_LENGTH) {
                this.shareSlugState = 'too_short';
                return;
            }
            this.shareSlugState = '';
            this._shareSlugCheckTid = setTimeout(
                () => this._checkShareSlug(slug),
                CONFIG.SHARE_SLUG_CHECK_DEBOUNCE
            );
        },

        /**
         * Ask whether a name is free. Advisory only - saving re-checks server-side,
         * so a failed check leaves the field neutral instead of blocking the button.
         */
        async _checkShareSlug(slug) {
            try {
                const params = new URLSearchParams({ slug });
                if (this.currentNote) {
                    params.set('note_path', this.currentNote.replace(/\.md$/, ''));
                }
                const response = await fetch(`/api/share-slug?${params.toString()}`);
                if (!response.ok) return;
                const data = await response.json();
                if (slug !== this.shareSlug) return;   // A later keystroke owns the field
                this.shareSlugState = data.available ? 'ok' : (data.reason || 'taken');
            } catch (error) {
                console.warn('Could not check share link name:', error);
            }
        },

        /** Full URL for what is currently typed, built the way the server builds it. */
        shareSlugPreviewUrl() {
            if (!this.shareSlug) return '';
            const origin = this.sharePublicOrigin || window.location.origin;
            return `${origin}/share/${this.shareSlug}`;
        },

        _shareSlugMessageFor(state) {
            if (!state) return '';
            if (state === 'ok') return this.t('share.slug_available');
            if (state === 'taken') return this.t('share.slug_taken');
            if (state === 'too_short') {
                return this.t('share.slug_too_short', { min: CONFIG.SHARE_SLUG_MIN_LENGTH });
            }
            if (state === 'too_long') {
                return this.t('share.slug_too_long', { max: CONFIG.SHARE_SLUG_MAX_LENGTH });
            }
            return this.t('share.slug_invalid_chars');
        },

        shareSlugMessage() {
            return this._shareSlugMessageFor(this.shareSlugState);
        },

        shareSlugOk() {
            return this.shareSlugState === 'ok';
        },

        /** A generated link is always fine; a typed one has to pass validation. */
        canSubmitShareLink() {
            if (this.shareUseRandomLink && !this.shareInfo?.shared) return true;
            return this.shareSlug.length >= CONFIG.SHARE_SLUG_MIN_LENGTH
                && !['taken', 'too_short', 'too_long', 'invalid_chars'].includes(this.shareSlugState);
        },

        /** True when the field holds a name the note is not actually shared under. */
        shareSlugChanged() {
            return !!this.shareInfo?.shared && this.shareSlug !== (this.shareInfo.token || '');
        },

        _shareSlugReason(detail) {
            return detail && typeof detail === 'object' && typeof detail.reason === 'string'
                ? detail.reason
                : '';
        },

        _shareErrorText(detail) {
            const reason = this._shareSlugReason(detail);
            if (reason) return this._shareSlugMessageFor(reason);
            return typeof detail === 'string' && detail ? detail : 'Unknown error';
        },

        // Open share modal and fetch current share status
        async openShareModal() {
            if (!this.currentNote) return;
            
            clearTimeout(this._shareResetTid);
            // Reset state BEFORE showing modal to prevent flicker
            this.showShareQR = false;
            this.shareInfo = null;
            this.shareLoading = true;
            this.showShareModal = true;
            this.shareUseRandomLink = true;
            this.shareSlug = '';
            this.shareSlugState = '';
            
            try {
                const notePath = this.currentNote.replace('.md', '');
                const encodedPath = notePath.split('/').map(segment => encodeURIComponent(segment)).join('/');
                const response = await fetch(`/api/share/${encodedPath}`);

                if (response.ok) {
                    this.shareInfo = this._localizeShareUrl(await response.json());
                } else {
                    this.shareInfo = { shared: false };
                }
            } catch (error) {
                console.error('Failed to get share status:', error);
                this.shareInfo = { shared: false };
            } finally {
                // An existing link's own name is what the field starts from, so editing
                // it is a rename rather than a fresh choice.
                this.shareSlug = this.shareInfo?.shared ? (this.shareInfo.token || '') : '';
                this.shareLoading = false;
            }
        },

        // Create a share link for the current note (with current theme)
        async createShareLink() {
            if (!this.currentNote) return;

            this.shareLoading = true;

            try {
                const notePath = this.currentNote.replace('.md', '');
                const encodedPath = notePath.split('/').map(segment => encodeURIComponent(segment)).join('/');
                const body = { theme: this.currentTheme || 'light' };
                if (!this.shareUseRandomLink && this.shareSlug) body.slug = this.shareSlug;
                const response = await fetch(`/api/share/${encodedPath}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(body)
                });

                if (response.ok) {
                    this.shareInfo = this._localizeShareUrl(await response.json());
                    this.shareInfo.shared = true;
                    this.shareSlug = this.shareInfo.token || '';
                    this.shareSlugState = '';
                    // Update the shared paths set
                    this._sharedNotePaths.add(this.currentNote);
                    this._syncSharedNotePathsList();
                } else {
                    const error = await response.json();
                    // A rejected name belongs on the field, not only in a toast that
                    // disappears while the dialog is still open.
                    const reason = this._shareSlugReason(error.detail);
                    if (reason) this.shareSlugState = reason;
                    this.toast(this.t('share.error_creating', { error: this._shareErrorText(error.detail) }), { type: 'error' });
                }
            } catch (error) {
                console.error('Failed to create share link:', error);
                this.toast(this.t('share.error_creating', { error: error.message }), { type: 'error' });
            } finally {
                this.shareLoading = false;
            }
        },
        
        /**
         * Move the note to a new link name.
         *
         * A note has one share token, so this is a swap: the previous URL stops
         * resolving the moment the new one starts.
         */
        async updateShareLinkSlug() {
            if (!this.currentNote || !this.shareSlugChanged() || !this.canSubmitShareLink()) return;
            
            const ok = await this.confirmModalAsk({
                message: this.t('share.confirm_slug_change'),
                danger: true,
                confirmLabel: this.t('share.update_link'),
            });
            if (!ok) return;
            
            this.shareLoading = true;
            
            try {
                const notePath = this.currentNote.replace('.md', '');
                const encodedPath = notePath.split('/').map(segment => encodeURIComponent(segment)).join('/');
                const response = await fetch(`/api/share/${encodedPath}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        theme: this.shareInfo?.theme || this.currentTheme || 'light',
                        slug: this.shareSlug
                    })
                });
                
                if (response.ok) {
                    this.shareInfo = this._localizeShareUrl(await response.json());
                    this.shareInfo.shared = true;
                    this.shareSlug = this.shareInfo.token || '';
                    this.shareSlugState = '';
                    this.shareLinkCopied = false;
                } else {
                    const error = await response.json();
                    const reason = this._shareSlugReason(error.detail);
                    if (reason) this.shareSlugState = reason;
                    this.toast(this.t('share.error_updating', { error: this._shareErrorText(error.detail) }), { type: 'error' });
                }
            } catch (error) {
                console.error('Failed to update share link:', error);
                this.toast(this.t('share.error_updating', { error: error.message }), { type: 'error' });
            } finally {
                this.shareLoading = false;
            }
        },
        
        // Copy share link to clipboard
        async copyShareLink() {
            if (!this.shareInfo?.url) return;

            try {
                await navigator.clipboard.writeText(this.shareInfo.url);
            } catch (error) {
                // Fallback for older browsers
                const textArea = document.createElement('textarea');
                textArea.value = this.shareInfo.url;
                document.body.appendChild(textArea);
                textArea.select();
                document.execCommand('copy');
                document.body.removeChild(textArea);
            }

            this.shareLinkCopied = true;
            setTimeout(() => {
                this.shareLinkCopied = false;
            }, 2000);
        },

        // Revoke share link
        async revokeShareLink() {
            if (!this.currentNote) return;

            const ok = await this.confirmModalAsk({
                message: this.t('share.confirm_revoke'),
                danger: false,
                confirmLabel: this.t('common.yes'),
            });
            if (!ok) return;

            this.shareLoading = true;

            try {
                const notePath = this.currentNote.replace('.md', '');
                const encodedPath = notePath.split('/').map(segment => encodeURIComponent(segment)).join('/');
                const response = await fetch(`/api/share/${encodedPath}`, {
                    method: 'DELETE'
                });

                if (response.ok) {
                    // Update the shared paths set
                    this._sharedNotePaths.delete(this.currentNote);
                    this._syncSharedNotePathsList();
                    // Nothing is left to do here, and dropping back to the "create a
                    // link" step offers to undo what was just confirmed.
                    this.closeShareModal();
                } else {
                    const error = await response.json();
                    this.toast(this.t('share.error_revoking', { error: error.detail || 'Unknown error' }), { type: 'error' });
                }
            } catch (error) {
                console.error('Failed to revoke share link:', error);
                this.toast(this.t('share.error_revoking', { error: error.message }), { type: 'error' });
            } finally {
                this.shareLoading = false;
            }
        },

        // Toggle Zen Mode (full immersive writing or reading experience)
        async toggleZenMode() {
            if (!this.zenMode) {
                // Entering Zen Mode
                this.previousViewMode = this.viewMode;
                if (this.viewMode === 'split') {
                    this.viewMode = 'edit';
                    this._zenForcedFromSplit = true;
                } else {
                    this._zenForcedFromSplit = false;
                }
                this.mobileSidebarOpen = false;
                this.readingControlsVisible = false;
                this.zenMode = true;

                // Request fullscreen
                try {
                    const elem = document.documentElement;
                    if (elem.requestFullscreen) {
                        await elem.requestFullscreen();
                    } else if (elem.webkitRequestFullscreen) {
                        await elem.webkitRequestFullscreen();
                    } else if (elem.msRequestFullscreen) {
                        await elem.msRequestFullscreen();
                    }
                } catch (e) {
                    // Fullscreen not supported or denied, continue anyway
                    console.log('Fullscreen not available:', e);
                }

                // Focus editor after transition only when in edit mode (avoid keyboard pop-up in Reading Zen)
                if (this.viewMode === 'edit') {
                    setTimeout(() => {
                        if (this.editorMode === 'live-preview' && this._livePreviewEditor) {
                            this._livePreviewEditor.focus();
                        } else {
                            const editor = document.getElementById('note-editor');
                            if (editor) editor.focus();
                        }
                    }, 300);
                }
            } else {
                // Exiting Zen Mode
                this.zenMode = false;
                this.readingControlsVisible = false;
                if (this._zenForcedFromSplit) {
                    this.viewMode = this.previousViewMode;
                    this._zenForcedFromSplit = false;
                }

                // Exit fullscreen
                try {
                    if (document.exitFullscreen) {
                        await document.exitFullscreen();
                    } else if (document.webkitExitFullscreen) {
                        await document.webkitExitFullscreen();
                    } else if (document.msExitFullscreen) {
                        await document.msExitFullscreen();
                    }
                } catch (e) {
                    console.log('Exit fullscreen error:', e);
                }
            }
        },

        // Primary navigation button in the floating reader bar:
        // On mobile, opens the Files drawer (exiting Zen first if active); on desktop Zen, exits Zen.
        openReadingNavigation() {
            this.readingControlsVisible = false;
            if (this.isMobileViewport) {
                if (this.zenMode) {
                    this.toggleZenMode();
                }
                this.activePanel = 'files';
                this.mobileSidebarOpen = true;
            } else if (this.zenMode) {
                this.toggleZenMode();
            }
        },

        // Homepage folder navigation methods
        async goToHomepageFolder(folderPath) {
            if (!await this.flushNoteSave() || this._noteMutation) return;
            this._noteNavigationId++;
            this._noteSession++;
            this.showGraph = false; // Close graph when navigating
            this.readingControlsVisible = false;
            this.selectedHomepageFolder = folderPath || '';
            this.homepageNameQuery = '';
            
            // Clear editor state to show landing page
            this.currentNote = '';
            this.currentNoteName = '';
            this.noteContent = '';
            this.closeMediaViewer();
            this.outline = [];
            this.backlinks = [];
            document.title = this.appName;

            // Invalidate cache to force recalculation
            this._homepageCache = {
                folderPath: null,
                notes: null,
                folders: null,
                breadcrumb: null
            };

            window.history.pushState({ homepageFolder: folderPath || '' }, '', '/');
        },

        // Navigate to homepage root and clear all editor state
        async goHome() {
            if (!await this.flushNoteSave() || this._noteMutation) return;
            this._noteNavigationId++;
            this._noteSession++;
            this.showGraph = false; // Close graph when going home
            this.readingControlsVisible = false;
            this.selectedHomepageFolder = '';
            this.homepageNameQuery = '';
            this.currentNote = '';
            this.currentNoteName = '';
            this.noteContent = '';
            this.closeMediaViewer();
            this.outline = [];
            this.backlinks = [];
            this.mobileSidebarOpen = false;
            document.title = this.appName;

            // Clear undo/redo history
            this.undoHistory = [];
            this.redoHistory = [];
            this.hasPendingHistoryChanges = false;

            // Invalidate cache to force recalculation
            this._homepageCache = {
                folderPath: null,
                notes: null,
                folders: null,
                breadcrumb: null
            };

            window.history.pushState({ homepageFolder: '' }, '', '/');
        },

        // Mobile files/home tab - context-aware behavior
        mobileFilesTabClick() {
            if (this.currentNote || this.currentMedia || this.showGraph) {
                // Leaving content lands in the folder the item lives in, not the vault
                // root: this tab is the only way out of a note on mobile, and dropping
                // the user at the root loses their place. Root stays one tap away on
                // the homepage breadcrumb.
                const openPath = this.currentNote || this.currentMedia;
                const parentFolder = openPath
                    ? openPath.split('/').slice(0, -1).join('/')
                    : this.selectedHomepageFolder;
                this.goToHomepageFolder(parentFolder);
                this.mobileSidebarOpen = false;
            } else {
                // On homepage → toggle files sidebar
                this.activePanel = 'files';
                this.mobileSidebarOpen = !this.mobileSidebarOpen;
            }
        },

        // ==================== GRAPH VIEW ====================

        // Initialize the graph visualization
        async initGraph() {
            // Check if vis is loaded
            if (typeof vis === 'undefined') {
                console.error('vis-network library not loaded');
                return;
            }
            const visApi = vis;

            this.graphLoaded = false;

            try {
                // Fetch graph data from API
                const response = await fetch('/api/graph');
                if (!response.ok) throw new Error('Failed to fetch graph data');
                const data = await response.json();
                this.graphData = data;

                // Get container
                const container = document.getElementById('graph-overlay');
                if (!container) return;

                // Get theme colors (force reflow to ensure CSS is applied)
                document.body.offsetHeight; // Force reflow
                const style = getComputedStyle(document.documentElement);

                // Helper to get CSS variable with fallback
                const getCssVar = (name, fallback) => {
                    const value = style.getPropertyValue(name).trim();
                    return value || fallback;
                };

                const accentPrimary = getCssVar('--accent-primary', '#7c3aed');
                const accentSecondary = getCssVar('--accent-secondary', '#a78bfa');
                const textPrimary = getCssVar('--text-primary', '#111827');
                const textSecondary = getCssVar('--text-secondary', '#6b7280');
                const bgPrimary = getCssVar('--bg-primary', '#ffffff');
                const bgSecondary = getCssVar('--bg-secondary', '#f3f4f6');
                const borderColor = getCssVar('--border-primary', '#e5e7eb');

                // Prepare nodes with styling - all nodes same base color
                const nodes = new visApi.DataSet(data.nodes.map(n => ({
                    id: n.id,
                    label: n.label,
                    title: n.id, // Tooltip shows full path
                    color: {
                        background: accentPrimary,
                        border: accentPrimary,
                        highlight: {
                            background: accentPrimary,
                            border: textPrimary  // Darker border when selected
                        },
                        hover: {
                            background: accentSecondary,
                            border: accentPrimary
                        }
                    },
                    font: {
                        color: textPrimary,
                        size: 12,
                        face: 'system-ui, -apple-system, sans-serif'
                    },
                    borderWidth: this.currentNote === n.id ? 4 : 2,
                    chosen: {
                        node: (values) => {
                            values.size = 22;
                            values.borderWidth = 4;
                            values.borderColor = textPrimary;
                        }
                    }
                })));

                // Prepare edges with styling based on type
                const edges = new visApi.DataSet(data.edges.map((e, i) => ({
                    id: i,
                    from: e.source,
                    to: e.target,
                    color: {
                        color: e.type === 'wikilink' ? accentPrimary : borderColor,
                        highlight: accentPrimary,
                        hover: accentSecondary,
                        opacity: 0.8
                    },
                    width: e.type === 'wikilink' ? 2 : 1,
                    smooth: {
                        type: 'continuous',
                        roundness: 0.5
                    },
                    chosen: {
                        edge: (values) => {
                            values.width = 3;
                            values.color = accentPrimary;
                        }
                    }
                })));

                // Network options
                const options = {
                    nodes: {
                        shape: 'dot',
                        size: 16,
                        borderWidth: 2,
                        shadow: {
                            enabled: true,
                            color: 'rgba(0,0,0,0.1)',
                            size: 5,
                            x: 2,
                            y: 2
                        }
                    },
                    edges: {
                        arrows: {
                            to: {
                                enabled: true,
                                scaleFactor: 0.5,
                                type: 'arrow'
                            }
                        }
                    },
                    physics: {
                        enabled: true,
                        solver: 'forceAtlas2Based',
                        forceAtlas2Based: {
                            gravitationalConstant: -50,
                            centralGravity: 0.01,
                            springLength: 100,
                            springConstant: 0.08,
                            damping: 0.4,
                            avoidOverlap: 0.5
                        },
                        stabilization: {
                            enabled: true,
                            iterations: 200,
                            updateInterval: 25
                        }
                    },
                    interaction: {
                        hover: true,
                        tooltipDelay: 200,
                        navigationButtons: false,  // Using custom buttons instead
                        keyboard: {
                            enabled: true,
                            bindToWindow: false
                        },
                        zoomView: true,
                        dragView: true
                    },
                    layout: {
                        improvedLayout: true,
                        randomSeed: 42
                    }
                };

                // Destroy existing instance if any
                if (this.graphInstance) {
                    this.graphInstance.destroy();
                    this.graphInstance = null;
                }

                // Clear container to ensure clean state
                const graphCanvas = container.querySelector('canvas');
                if (graphCanvas) graphCanvas.remove();
                const visElements = container.querySelectorAll('.vis-network, .vis-navigation');
                visElements.forEach(el => el.remove());

                // Create the network
                this.graphInstance = new visApi.Network(container, { nodes, edges }, options);

                // Store reference for callbacks
                const graphRef = this.graphInstance;
                const currentNoteRef = this.currentNote;

                // Wait for stabilization
                this.graphInstance.once('stabilizationIterationsDone', () => {
                    graphRef.setOptions({ physics: { enabled: false } });
                    this.graphLoaded = true;

                    // Focus and select current note if one is loaded
                    if (currentNoteRef) {
                        setTimeout(() => {
                            try {
                                if (graphRef && this.showGraph) {
                                    const nodeIds = graphRef.body.data.nodes.getIds();
                                    if (nodeIds.includes(currentNoteRef)) {
                                        // Focus on the node
                                        graphRef.focus(currentNoteRef, {
                                            scale: 1.2,
                                            animation: {
                                                duration: 500,
                                                easingFunction: 'easeInOutQuad'
                                            }
                                        });
                                        // Select the node to highlight it
                                        graphRef.selectNodes([currentNoteRef]);
                                    }
                                }
                            } catch (e) {
                                // Ignore - graph may have been destroyed
                            }
                        }, 150);
                    }
                });

                // Click event - open note
                this.graphInstance.on('click', (params) => {
                    if (params.nodes.length > 0) {
                        const noteId = params.nodes[0];
                        this.loadNote(noteId);
                        // Node is already selected by vis-network on click, no need to call selectNodes
                    }
                });

                // Double-click event - open note and close graph
                this.graphInstance.on('doubleClick', (params) => {
                    if (params.nodes.length > 0) {
                        const noteId = params.nodes[0];
                        // Close graph and load note
                        this.showGraph = false;
                        this.loadNote(noteId);
                    }
                });

                // Hover event - highlight connections
                this.graphInstance.on('hoverNode', (params) => {
                    const nodeId = params.node;
                    const connectedNodes = this.graphInstance.getConnectedNodes(nodeId);
                    const connectedEdges = this.graphInstance.getConnectedEdges(nodeId);

                    // Dim all nodes except hovered and connected
                    const allNodes = nodes.getIds();
                    const updates = allNodes.map(id => ({
                        id,
                        opacity: (id === nodeId || connectedNodes.includes(id)) ? 1 : 0.2
                    }));
                    nodes.update(updates);
                });

                this.graphInstance.on('blurNode', () => {
                    // Reset all nodes to full opacity
                    const allNodes = nodes.getIds();
                    const updates = allNodes.map(id => ({ id, opacity: 1 }));
                    nodes.update(updates);
                });

                // Add legend to container
                this.addGraphLegend(container, accentPrimary, borderColor, textSecondary);

            } catch (error) {
                console.error('Failed to initialize graph:', error);
                this.graphLoaded = true; // Stop loading indicator
            }
        },

        // Add legend to graph container
        addGraphLegend(container, wikiColor, mdColor, textColor) {
            // Remove existing legend if any
            const existingLegend = container.querySelector('.graph-legend');
            if (existingLegend) existingLegend.remove();

            const legend = document.createElement('div');
            legend.className = 'graph-legend';
            legend.innerHTML = `
                <div class="graph-legend-item">
                    <span class="graph-legend-dot" style="background: ${wikiColor};"></span>
                    <span style="color: ${textColor};">Wikilinks</span>
                </div>
                <div class="graph-legend-item">
                    <span class="graph-legend-dot" style="background: ${mdColor};"></span>
                    <span style="color: ${textColor};">${this.t('graph.markdown_links')}</span>
                </div>
                <div style="margin-top: 8px; font-size: 10px; color: ${textColor}; opacity: 0.7;">
                    ${this.t('graph.click_hint')}
                </div>
            `;
            container.appendChild(legend);
        },

        // Refresh graph when theme changes
        refreshGraph() {
            if (this.viewMode === 'graph' && this.graphInstance) {
                this.initGraph();
            }
        }
    }
}
