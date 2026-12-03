#!/usr/bin/env bash
#
# NotedUsers dev loop.
#
# NotedUsers.tsx lives at the repo root and is *copied* into Vencord's or
# Equicord's src/userplugins on each sync. A symlink would be nicer, but esbuild
# resolves symlinks to their real path, which lands outside the checkout's tsconfig
# root and breaks the "@utils/*" path aliases. src/userplugins is gitignored by
# the client, so the copy stays out of git.
#
#   ./dev.sh sync      copy NotedUsers.tsx into $VENCORD_DIR/src/userplugins
#   ./dev.sh build     rebuild the bundle (esbuild, ~15s)
#   ./dev.sh reload    reload the renderer over CDP — this is what picks up a
#                      new build; needs OPEN_ARGS=--remote-debugging-port
#   ./dev.sh restart   quit + relaunch Discord, capturing stdout/stderr to $LOG
#   ./dev.sh logs [re] show Vencord + plugin lines from the captured log
#   ./dev.sh cycle [re] sync + build + reload + logs (full verification loop)
#
# Note: a rebuilt bundle needs a real document reload. Discord's login -> app
# transition is client-side, so it will NOT pick up a new build by itself.
#
# Env overrides: VENCORD_DIR, DISCORD_APP, LOG, CDP_PORT, OPEN_ARGS
# Defaults: VENCORD_DIR=~/Equicord, DISCORD_APP=Discord, CDP_PORT=9223.
# For Vencord, set VENCORD_DIR=~/Vencord; for Canary,
# DISCORD_APP="Discord Canary" and its own CDP_PORT.
# NOTE: Discord forwards renderer console output to the main process stdout, so
# anything the plugin logs (Logger or console.*) lands in $LOG.

set -euo pipefail

WORKSPACE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
VENCORD_DIR="${VENCORD_DIR:-$HOME/Equicord}"
DISCORD_APP="${DISCORD_APP:-Discord}"
LOG="${LOG:-/tmp/discord.log}"
CDP_PORT="${CDP_PORT:-9223}"
OPEN_ARGS="${OPEN_ARGS:-}"
USERPLUGINS="$VENCORD_DIR/src/userplugins"
MAIN_BIN="/Applications/$DISCORD_APP.app/Contents/MacOS/$DISCORD_APP"

die() { echo "error: $*" >&2; exit 1; }

sync() {
    [ -d "$USERPLUGINS" ] || die "missing $USERPLUGINS"
    cp "$WORKSPACE/NotedUsers.tsx" "$USERPLUGINS/NotedUsers.tsx"
    echo "deployed NotedUsers.tsx"
}

build() {
    echo "building $VENCORD_DIR ..."
    (cd "$VENCORD_DIR" && pnpm build) | tail -5
}

restart() {
    local main
    main="$(pgrep -f "^$MAIN_BIN$" | head -1 || true)"
    if [ -n "$main" ]; then
        echo "quitting $DISCORD_APP (pid $main)"
        kill "$main" 2>/dev/null || true
        for _ in $(seq 1 30); do
            pgrep -f "/Applications/$DISCORD_APP.app" >/dev/null 2>&1 || break
            sleep 0.5
        done
        pgrep -f "/Applications/$DISCORD_APP.app" >/dev/null 2>&1 &&
            die "$DISCORD_APP did not exit; refusing to launch a second instance"
    fi
    rm -f "$LOG"
    # shellcheck disable=SC2086
    open -a "$DISCORD_APP" --stdout "$LOG" --stderr "$LOG" ${OPEN_ARGS:+--args $OPEN_ARGS} \
        || die "could not launch $DISCORD_APP"
    for _ in $(seq 1 60); do
        grep -q "\[Vencord\] Starting up" "$LOG" 2>/dev/null && break
        sleep 1
    done
    grep -q "\[Vencord\] Starting up" "$LOG" 2>/dev/null ||
        die "$DISCORD_APP launched but Vencord never logged startup — check $LOG"
    echo "relaunched; waiting for plugins to settle"
    sleep 12
}

logs() {
    local pattern="${1:-.}"
    [ -f "$LOG" ] || die "no log at $LOG"
    grep -iE "vencord|notedusers|$pattern" "$LOG" | tail -60
}

# Reload the renderer in-place over CDP. Re-running the preload re-injects
# dist/desktop/renderer.js, which is how an edited plugin actually goes live.
reloadRenderer() {
    curl -sf --max-time 3 "http://127.0.0.1:$CDP_PORT/json/version" >/dev/null \
        || die "no CDP endpoint on 127.0.0.1:$CDP_PORT — start Discord with OPEN_ARGS=--remote-debugging-port=$CDP_PORT"
    node "$WORKSPACE/tools/cdp.mjs" 'location.reload(), "reloading"' >/dev/null 2>&1 \
        || die "could not reload the renderer over CDP"
    echo "renderer reloaded; waiting for the app to come back"
    sleep 15
}

cycle() { sync; build; reloadRenderer; logs "${1:-.}"; }

case "${1:-}" in
    sync)    sync ;;
    build)   build ;;
    restart) restart ;;
    logs)    logs "${2:-.}" ;;
    cycle)   cycle "${2:-.}" ;;
    reload)  reloadRenderer; logs "${2:-.}" ;;
    *)
        sed -n '3,26p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'
        exit 1
        ;;
esac
