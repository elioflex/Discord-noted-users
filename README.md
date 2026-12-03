<div align="center">

# NotedUsers

**Every user you have written a Discord note on — with the note — in one list,
and one click to open their profile.**

A [Vencord](https://vencord.dev) / [Equicord](https://equicord.org) userplugin.
No bot account, no token, no second process — the notes are read by your own
client.

[![License: GPL-3.0-or-later](https://img.shields.io/badge/license-GPL--3.0--or--later-blue.svg)](LICENSE)
[![Vencord userplugin](https://img.shields.io/badge/Vencord-userplugin-5865F2.svg)](https://vencord.dev)

![The NotedUsers settings page: 24 notes, each row with an avatar, a display name, a username, a user id and the note itself, plus a filter box](assets/screenshots/settings.png)

<sub>The list lives on the plugin's settings page, and a click on any row opens
that user's profile. **These screenshots are recreations** — the accounts, ids,
avatars and notes in them are generated, because a note is private and no real one
belongs in a repository. They are drawn from the mockups in
[`assets/mockups`](assets/mockups) and can be regenerated with
[`tools/screenshots.sh`](tools/screenshots.sh).</sub>

</div>

---

## What it does

Discord shows a note inside exactly one place: that user's profile. There is no
list of everyone you have written a note on, so notes accumulate and you cannot
find the one you left on somebody six months ago without already remembering who
they were.

NotedUsers adds that list. It reads the notes from your own account
(`GET /users/@me/notes`, the same request the client makes) and draws them on the
plugin's settings page:

- **Every note in one list**, with the note exactly as you wrote it, line breaks
  and all.
- **One click to open the profile** — the rows are buttons, so a click (or Enter,
  or Space) opens that user's profile over the settings page and leaves it open
  behind.
- **Filter across everything** — display name, username, note text and user id, so
  one box finds a person you only remember by their id.
- **Live updates** — a note you add, change or clear in a profile appears,
  updates or disappears in the list straight away, without a reload.
- **Names and avatars fill in behind it**, four users at a time and with a
  coalesced re-render, so a list of a few hundred notes neither blocks nor
  flickers while it loads.
- **Refresh** — re-reads the notes from your account on demand.

The whole thing runs inside your own Discord client through Vencord or Equicord.
It sends no request of its own beyond the notes read, has no bot to run, and needs
no token.

## Screenshots

Filtering narrows the list and says how many notes match:

![The list filtered to “trade”: 2 of 24 notes match, the typed query shown in the filter box](assets/screenshots/filtered.png)

## Requirements

- Discord **desktop** (macOS, Windows or Linux).
- A **Vencord or Equicord source install**. Userplugins are compiled into the
  bundle, so they are not available in the prebuilt release — you need to build
  yourself.

## Installation

```bash
# 1. Build Vencord or Equicord from source (skip if you already have one)
git clone https://github.com/Vendicated/Vencord ~/Vencord
cd ~/Vencord
pnpm install

# 2. Get this plugin and copy it in
git clone https://github.com/elioflex/Discord-noted-users ~/Discord-noted-users
cp ~/Discord-noted-users/NotedUsers.tsx src/userplugins/

# 3. Build, then patch Discord itself
pnpm build
pnpm inject      # only needed the first time
```

Then **fully restart Discord**. A rebuilt bundle is only picked up by a real
restart — Discord's login → app transition is client-side, so it will happily keep
running the old build otherwise.

The plugin ships with `enabledByDefault: true`, so it is on as soon as it loads.

For Equicord the steps are the same, in its own checkout, and the installer is
`./dist/Installer/EquilotlCli-*`.

## Usage

Open **Settings → Vencord Plugins** (or **Equicord Plugins**) → **NotedUsers** →
the gear icon. That page is the plugin:

1. The notes are fetched as soon as Discord starts, so the list is usually already
   there; **Refresh** re-reads them if you need it.
2. Type in the filter to narrow the list. The status line counts the notes and, if
   a filter is active, how many match.
3. Click a row to open that user's profile. The settings page stays open behind
   it, so you can come back and pick another.

Write, change or clear a note in any profile as usual (**Add Note** in the
profile); the list follows without a reload.

## How it works

- `GET /users/@me/notes` through the client's own REST layer answers with a map of
  user id → note; the plugin keeps the non-empty ones. Nothing else is sent.
- The users behind those ids are resolved from `UserStore`, falling back to
  `UserUtils.getUser`, at most four at a time, and remembered for the session.
- Notes are updated from the `USER_NOTE_UPDATE` flux event, so adding, changing or
  clearing one is reflected immediately. A reconnect with notes written on another
  device reloads the list once.
- The list is deliberately **not sorted**: ids arrive in Discord's order, and
  sorting by name would reshuffle rows while profiles are still loading.

## Limitations

- **Only the notes, not the rest of the profile.** The list shows what you wrote;
  it does not show mutual servers, the account's creation date, or anything else
  from the profile.
- **Read-only.** The plugin never writes, edits or deletes a note — that stays in
  the profile you open from a row.
- **Some rows read `Unknown user` plus an id.** Those accounts cannot be resolved
  by your client (deactivated, or no server in common any more). The note is still
  shown and the row still opens the profile by id.
- **Not sorted.** Use the filter rather than hunting through hundreds of rows.
- **The list is per account.** Switch accounts and it is that account's notes,
  which is the point: they are yours.

## Privacy

Notes are private, and the plugin treats them that way:

- They are read with **your own session**, the way the client reads them, and are
  kept **in memory only** for the session — not written to disk, not logged.
- Nothing is sent anywhere: no telemetry, no third-party server, no token.
- The screenshots in this repository are **generated**, not captured: no real
  account, server, id, avatar or note appears in them.

## Responsible use

The plugin acts **as you**, from your own client, and only reads what the client
already shows you. It automates nothing that Discord forbids here — there is no
message sending, no moderation action and no self-botting — but it is still a
client modification: use it where client mods are allowed, and do not use it to
access an account that is not yours.

## Related

- [**VoiceReject**](https://github.com/elioflex/vencord-voice-reject) — the sibling
  userplugin: a one-click reject button on every other member of your voice
  channel, configured per server.

## Development

The dev loop, the CDP tooling, and the rules the screenshots follow are documented
in [DEVELOPMENT.md](DEVELOPMENT.md).

## License

[GPL-3.0-or-later](LICENSE), matching Vencord itself.
