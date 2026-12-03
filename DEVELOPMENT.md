# Development

Everything needed to build, reload, inspect and repair NotedUsers — and to check
it against the running client rather than trusting a green build.

## Layout

```
Discord-noted-users/             this repo — the files you edit
  NotedUsers.tsx                 the plugin (this is what gets built)
  tools/cdp.mjs                  dependency-free Chrome DevTools Protocol client
  tools/screenshots.sh           render the README screenshots (headless Chrome)
  assets/mockups/                the HTML recreations those screenshots come from
  assets/screenshots/            the generated PNGs (referenced by the README)
  dev.sh                         the dev loop
```

`VENCORD_DIR` defaults to `~/Equicord`; `DISCORD_APP` defaults to `Discord`.
Only `NotedUsers.tsx`, which sits at the repo root, is deployed.

`dev.sh` is written for **macOS**: it assumes `/Applications/<App>.app`, uses
`open -a` to launch with a captured log, and matches the main process by path.
The plugin itself is platform-independent, so on Linux or Windows the build,
deploy and reload steps still apply — swap the `restart`/`logs` parts for however
you launch Discord with `--remote-debugging-port`.

## How it is wired

- `NotedUsers.tsx` is **copied** into `$VENCORD_DIR/src/userplugins` by
  `./dev.sh sync`. Not symlinked: esbuild resolves a symlink to its real path,
  which lands outside Vencord's tsconfig root and breaks the `@utils/*` path
  aliases. `src/userplugins` is gitignored by Vencord, so the Vencord checkout
  stays clean and this repo remains the source of truth.
- Vencord and Equicord are installed as **dev installs**: the patched app's
  `Contents/Resources/app.asar` is a small stub that requires
  `<checkout>/dist/desktop`, with the original kept beside it as `_app.asar`.
  Every client patched that way loads the *same* `dist`, so one build serves all
  of them.
- Discord forwards renderer `console` output to the main process stdout, so
  `open -a "<App>" --stdout <log>` captures every Vencord and plugin log line.
  That is what makes automated verification possible.

## The loop

```bash
./dev.sh sync                 # copy NotedUsers.tsx into src/userplugins
./dev.sh build                # rebuild the bundle (esbuild, ~15s)
./dev.sh reload               # reload the renderer over CDP — picks up the build
./dev.sh restart              # full app restart, captures stdout to $LOG
./dev.sh logs                 # show Vencord lines
./dev.sh logs NotedUsers      # filter for this plugin
./dev.sh cycle NotedUsers     # sync + build + reload + logs
```

Env overrides: `VENCORD_DIR`, `DISCORD_APP`, `LOG`, `CDP_PORT`, `OPEN_ARGS`.

`reload` needs Discord started with `OPEN_ARGS="--remote-debugging-port=9223"`
(either `OPEN_ARGS=... ./dev.sh restart`, or launch it that way once).

### Two rules that waste the most time

- **A rebuilt bundle needs a real document reload.** Discord's login → app
  transition is client-side, so the app will silently keep running the old bundle.
  `./dev.sh reload` is the fix.
- **`pnpm build` does not typecheck** (esbuild only). From `$VENCORD_DIR`, run
  `pnpm testTsc` for real type errors and
  `npx eslint src/userplugins/NotedUsers.tsx` for lint. Lint the **file**, not
  the directory: `src/userplugins` is a shared drop-in folder, so a directory-wide
  lint also reports every other plugin sitting there.

## Inspecting the live client

`tools/cdp.mjs` is a dependency-free CDP client: it evaluates JS inside the
running renderer, which is how you find webpack modules and inspect the DOM
without a rebuild per question.

```bash
node tools/cdp.mjs 'document.title'
node tools/cdp.mjs 'Vencord.Plugins.isPluginEnabled("NotedUsers")'
node tools/cdp.mjs 'Vencord.Plugins.plugins.NotedUsers.started'
```

The settings component is `Vencord.Plugins.plugins.NotedUsers.settings.def.list
.component`. React comes from `Vencord.Webpack.findByProps("createElement",
"Component")` and `createRoot` from `findByProps("createRoot")`, so the component
can be mounted detached, in the live renderer, and checked as DOM: count the rows,
type into the filter, read the notes back.

### The REST module has two answers

`findAll(m => m.del && m.put)` returns **two** modules, and they are not the
same request: one is backed by a store whose entries are objects, the other
returns the notes map itself. Reading the wrong one gave 27 entries with
object-valued notes, while the plugin's own read gave 93 non-empty strings. Pick
the module whose values are strings, or go through the same REST layer the plugin
uses instead of guessing by module shape.

`GET /users/@me/notes` answers 401 when you are not logged in — the route exists,
so a 401 is the expected answer from a logged-out client, not a broken endpoint.

`openUserProfile` lives in `@utils/discord`; on failure the plugin shows a toast
with the error rather than failing silently.

### Note updates

`USER_NOTE_UPDATE` is fired with `{ id | userId, note }`, `note` being the new
text or `null` when it was cleared. That is what keeps the list live; a reload of
the list is only needed after reconnecting, because notes written on another
device are not in the first response.

## Verifying behaviour, not just build success

A green build proves nothing about the plugin. Check the renderer instead:

- Plugin registered, enabled and started (`isPluginEnabled`, `started`).
- The component renders: mount it detached, count the rows and the parsed notes,
  and confirm every note is the one fetched.
- The filter: set a value, dispatch `input`, then read the remaining row count and
  the status line.
- The profile click: `openUserProfile` is the only side effect, so assert the
  handler is wired rather than opening real profiles one by one.

## Screenshots

The README pictures are **recreations**, not captures of a running client: a
capture of a live settings page carries your account, your notes and the people
you wrote them on. Nothing under `assets/` may contain a real note.

```bash
tools/screenshots.sh          # assets/mockups/*.html → assets/screenshots/*.png
SCALE=1 tools/screenshots.sh  # smaller files, less detail
```

- `assets/mockups/discord.css` — the dark-theme look: rail, sidebar, chat,
  member list, and the modal Vencord draws plugin settings in.
- `assets/mockups/noted-users.css` — the plugin's own list, mirroring
  `NotedUsers.tsx`: toolbar, status line, card per noted user.
- `assets/mockups/fake-data.js` — seeded generator for display names, handles,
  snowflake-shaped ids, identicon-style avatars and the notes themselves, plus the
  `<dc-avatar>` and `<dc-note>` components. Same seed, same picture, every time.
- `assets/mockups/*.html` — one page per screenshot, sized to the window it is
  drawn for. Open one in a browser to iterate; no build step, no dependencies.

Rules worth keeping:

- **The row in a mockup is the plugin's row** — same order (avatar, display name,
  `@username`, id, note), same geometry, same monospace id, and line breaks kept
  in the note. A mockup must not be able to show a row the plugin would not draw.
- **Copy the wording from the plugin source** — the description, the filter
  placeholder, the status line and the footer are verbatim from
  `NotedUsers.tsx`. Change a string there and its screenshot has to
  follow.
- **Every number is generated**, including the note count and the matching count.
  A screenshot that quoted the real number of notes would leak how many people the
  author wrote notes on.
- Regenerate the PNGs whenever something visible in `NotedUsers.tsx` changes; a
  stale screenshot is worse than none.

Deliberately *not* done: screenshotting the real list. It looks more
authentic than a recreation, which is exactly why it cannot be used — the point
of the mockups is that no private note can end up in the repository.

## Environment gotchas

- **You must be logged in for the plugin to start.** Plugin start stages are
  `Init` → `DOMContentLoaded` → `WebpackReady` (default). At the login screen
  only plugins with an explicit earlier `startAt` run.
- New plugins are **disabled by default**. This one sets
  `enabledByDefault: true` as a dev convenience; remove that before publishing a
  release if you would rather people opt in.
- The captured log only receives **startup** output: console messages logged later
  (e.g. from a click) do not land there. Verify runtime behaviour through CDP.
- A Discord update creates a new `app-<version>` folder and loses the patch;
  re-run the installer, then relaunch with the debug port.
