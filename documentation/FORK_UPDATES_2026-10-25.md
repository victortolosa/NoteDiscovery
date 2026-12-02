# Personal fork updates: October 25, 2026

## Scope and upstream provenance

This is a personal fork. Upstream is a source for review and selective updates;
no upstream contributions, issues, or pull requests were created.

At review time, `custom` already included every upstream `main` commit through
v0.32.1 (`95df961`). The changes below did not merge or cherry-pick additional
upstream commits or add other upstream features.

| Change | Provenance |
|---|---|
| Save-conflict protection | Used the hash-check approach in [upstream PR #324](https://github.com/gamosoft/NoteDiscovery/pull/324) as a reference; implemented for this fork's caches, tabs, Live Preview, and existing conflict banner |
| Theme initialization | Independently addressed the flash discussed in [upstream PR #315](https://github.com/gamosoft/NoteDiscovery/pull/315), using an early stylesheet rather than synchronous theme XHR |
| Save ordering, navigation, rename/move, plugin persistence | Fork-specific fixes |

The preceding upstream merge is recorded in
[the v0.32.1 sync log](UPSTREAM_SYNC_0.32.1_PLAN.md).

## Shipped changes

### Saves and conflicts

- Saves run in order and acknowledge the submitted content, not newer typing
  or content from another active note.
- Navigation waits for pending saves. Failed or conflicting saves keep unsaved
  edits in the editor.
- Note GET and successful POST responses include a revision hash. Editor POST
  requests send `base_hash`; a changed or missing file returns `409` without
  writing.
- Tab caches pair content with its revision. Legacy caches without a hash are
  discarded and fetched again.
- The existing Reload / Keep mine banner resolves conflicts when the remote
  note can be fetched. Reload adopts that version; Keep mine retries against
  its revision, so another intervening change can still conflict.
- Older background reads cannot replace a newly acknowledged document.

See [API revision semantics](API.md#note-revision-checks).

### Rename and move

Pending saves finish before a path changes. Local paths update after server
confirmation; typing during the operation is saved afterward. Failed operations
retain the original path. Tabs, caches, the active note title, and the browser
URL follow confirmed note path changes.

### Themes

The app and login page load the saved or configured theme before first paint.
Obsidian is the fork's explicit configuration default; a valid saved preference
takes precedence. Removed themes and unavailable browser storage fall back to
the configured default. Initialization reuses the early stylesheet, and failed
or out-of-order theme changes preserve the active selection.

See [theme configuration](THEMES.md).

### Plugin settings

Plugin states are written atomically to `.plugin-config.json` in the notes
directory. The existing `/app/data` mount preserves them across container
replacement; plugin code does not need to be writable.

The persistent file takes precedence over the legacy
`plugins/plugin_config.json`. A readable legacy file is imported when the new
file is absent. Malformed settings are preserved and logged at startup.
Existing callers that omit the notes-directory argument retain the legacy
location.

See [plugin state persistence](PLUGINS.md#plugin-state-persistence) and
[container migration instructions](CUSTOM_DEPLOYMENT.md#plugin-settings-migration).

## Validation

At completion:

- 68 frontend tests passed, including behavioral tests for delayed saves,
  navigation, cached revisions, path changes, and theme request ordering.
- 19 backend tests passed, covering revisions, themes, plugin-state migration,
  read-only plugin directories, and failed atomic writes.
- The production frontend bundle and both HTML minification checks passed.
  Rendered inline scripts parsed after production minification.
- Browser checks used disposable notes in Classic and Live Preview, including
  conflict resolution, saving before navigation, and rename URL/title updates.
- First-frame measurements matched Light (`#ffffff`), Dark (`#1f2937`), and
  Obsidian (`#202020`) after reload.
- A disposable-vault startup and HTTP health check passed with plugin settings
  created in the vault and no plugin-config write error.

The real notes vault was not used for testing. These checks do not constitute
an exhaustive browser, backend, or concurrent-filesystem test suite.

## Commits and deployment

| Commit | Change | Published build |
|---|---|---|
| `fd4e435` | Save, conflict, navigation, path mutation, and theme fixes | `0.32.1-custom.31` |
| `721d10a` | Persistent plugin settings and migration | `0.32.1-custom.32` |

Both commits were pushed to the fork's `custom` branch and their image builds
succeeded. The operator deployed them manually on `docker-i5`.

The first deployment exposed a permissions mismatch: the service runs as
`1000:1000`, while `/app/plugins` belongs to root. A temporary ownership change
was followed by the persistent-settings fix in build 32. Existing settings were
copied into `/app/data` before container recreation.

The operator's final output confirmed:

- Health endpoint returned version `0.32.1-custom.32` and status `healthy`.
- Docker reported the service healthy on host port `8086`.
- Authentication was enabled and 344 notes were indexed.
- Plugin settings were owned by `1000:1000` on the data mount.
- Startup logs contained no plugin-config permission error.

This records the reported deployment verification on October 25, 2026, not a
continuous or live health check. See [the deployment runbook](CUSTOM_DEPLOYMENT.md)
for future updates and rollback.

## Remaining limits

- Scripts and MCP clients that omit `base_hash` still write unconditionally.
  PATCH operations do not gain revision protection.
- Revision checking is optimistic, not a filesystem lock. Another process can
  write between the check and the write.
- If a conflicting note was removed and cannot be fetched, saving fails while
  local text remains in the editor; there is no dedicated missing-note recovery
  dialog.
- Unsaved edits are retained in the active editor on failure, not guaranteed
  durable across browser closure or a crash.
- Future upstream syncs must preserve the coupled save/cache/path integration
  and persistent plugin settings; the divergence register now includes D1–D10.
