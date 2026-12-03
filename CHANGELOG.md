# Changelog

All notable changes to this project are documented here.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## 1.0.0 - 2026-12-03

First release. Verified against the official Discord desktop app (0.0.424,
stable) patched with Equicord 1.15.18.

### Added

- The list of every user you have written a note on, on the plugin's settings
  page, with the note itself underneath each name and its line breaks kept.
- One click (or Enter, or Space) on a row opens that user's profile; the settings
  page stays open behind it.
- A filter across display name, username, note text and user id, with a status
  line counting the notes and how many match.
- Live updates from `USER_NOTE_UPDATE`: a note added, changed or cleared in a
  profile appears, updates or disappears in the list straight away. Notes written
  on another device are reloaded once on reconnect.
- Names and avatars resolved from `UserStore`, falling back to
  `UserUtils.getUser`, four at a time and with a coalesced re-render, so a few
  hundred notes load without blocking the settings page.
- A **Refresh** button that re-reads the notes from your account.

### Notes

- Notes are read from your own account, `GET /users/@me/notes`, through the
  client's own REST layer: no token, no bot and nothing written to disk.
- The list is deliberately not sorted. Discord answers the endpoint in its own
  order, and sorting by name would reshuffle rows while profiles are still
  loading.
- Accounts that cannot be resolved (deactivated, or no server in common) show
  `Unknown user` plus their id; their note is still shown and the row still opens
  the profile by id.
