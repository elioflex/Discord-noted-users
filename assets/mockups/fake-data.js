/* ============================================================================
   Fake data + web components for the README screenshots.
   ----------------------------------------------------------------------------
   Everything on screen in the mockups is generated here from a seed: display
   names, handles, user ids, avatars and the notes themselves. No real account,
   server or person is involved — a note is private, so the screenshots must not
   contain one. The same seed always produces the same picture, so the PNGs are
   reproducible (see tools/screenshots.sh).

   The rows are rendered with the same geometry the plugin uses: a 32px avatar, the
   display name, `@username`, the id in a monospace font, and the note under it
   with its line breaks kept.
   ========================================================================== */

/* --------------------------------------------------------------- randomness */

function fnv1a(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
        h ^= str.charCodeAt(i);
        h = Math.imul(h, 16777619);
    }
    return h >>> 0;
}

/** mulberry32 — small, fast, deterministic PRNG. */
function rngFrom(seed) {
    let a = typeof seed === "string" ? fnv1a(seed) : seed >>> 0;
    return function next() {
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

const pick = (rng, list) => list[Math.floor(rng() * list.length)];

/* ------------------------------------------------------------------ people */

/*
 * Handles are built the way people actually pick them: a modifier welded to a
 * noun ("quietember", "lunarlantern"), sometimes with a separator or a number.
 * Random letters alone produced consonant soup that read as obviously fake.
 */
const MODIFIER = ("quiet lost north bitter feral hollow rapid idle solar amber lunar static silent neon rusty pale swift grim vivid dusk ashen vera"
    + " drift night frost ember glass copper paper velvet cobalt gentle"
).split(" ");
const NOUN = ("otter ember harbor wren pixel lantern fox cinder cobalt raven drift moth sparrow quartz willow kestrel onyx thistle lark basalt"
    + " kettle marrow pilcrow teapot sentry nomad beacon turnip abacus fjord gibbon harebell inkwell"
).split(" ");

/** A plausible-looking handle. Deterministic for a given seed. */
function fakeHandle(seed) {
    const rng = rngFrom(seed + ":handle");
    const mod = pick(rng, MODIFIER);
    const noun = pick(rng, NOUN);
    const style = rng();

    if (style < 0.42) return mod + noun;
    if (style < 0.62) return `${mod}_${noun}`;
    if (style < 0.74) return `${mod}${noun}_${10 + Math.floor(rng() * 89)}`;
    if (style < 0.88) return `${mod}.${pick(rng, ["dev", "gg", "io", "tv"])}`;
    return `${noun}${mod.charAt(0)}${pick(rng, ["x", "z", "y"])}`;
}

/** An 18-digit id shaped like a Discord snowflake. */
function fakeId(seed) {
    const rng = rngFrom(seed + ":id");
    let id = String(1 + Math.floor(rng() * 8));
    while (id.length < 18) id += Math.floor(rng() * 10);
    return id;
}

/*
 * The list is not sorted (Discord answers the notes endpoint in whatever order
 * it likes and the plugin deliberately keeps that order, so rows do not jump
 * while names load), so neither are these.
 */
const FIRST = ("ada bo cass dara eli fenn gio hana ilse jun kai liv mira nils oona pax quill rea sol tavi uma vero wren yusuf zora").split(" ");
const LAST = ("alder bramwell castellan dovey ellery fenwick garrity hollis ivers kellner lumley merrow nystrom orrick pell ratcliff sable thorne ulric vance whitlock yarrow zeller oakley").split(" ");

/** What a note actually looks like: short, personal, sometimes two lines. */
const NOTES = [
    "plays in the same tournament, keep it short",
    "same timezone, good for a quick game",
    "met in the design server, do not ping while term is on",
    "trade pending\nconfirm it before the reset",
    "asked about the mod tools, follow up after the update",
    "friend of the server owner, keep it quiet",
    "art jam — plays bass, wants the stems",
    "verify before any trade, was impersonated once",
    "reported the raid in #mod-chat, thanks again",
    "moved here from the old server\nid changed",
    "asked for the plugin list, sent the repo link",
    "offers to help with translations",
    "do not invite to events, keeps to themselves",
    "guitar tabs swap\nsend the next batch"
];

const PEOPLE = Array.from({ length: 14 }, (_, i) => {
    const seed = `noted-${i}`;
    const rng = rngFrom(seed + ":person");
    const first = pick(rng, FIRST);
    const last = pick(rng, LAST);

    return {
        seed,
        // Some people set no display name, so Discord shows the username alone.
        display: rng() < 0.22 ? first : `${first} ${last}`,
        handle: fakeHandle(seed),
        id: fakeId(seed),
        note: NOTES[i % NOTES.length]
    };
});

/* -------------------------------------------------------------- components */

const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

/**
 * A generated avatar, in the spirit of a default identicon: a mirrored 5x5 block
 * pattern over a tinted background. Inline SVG, so there is no binary asset and
 * nothing that resembles a real person's picture.
 */
function avatarSvg(seed, px) {
    const rng = rngFrom(seed + ":avatar");
    const hue = Math.floor(rng() * 360);
    const bg = `hsl(${hue} 42% 34%)`;
    const fg = `hsl(${(hue + 40 + Math.floor(rng() * 120)) % 360} 62% ${58 + Math.floor(rng() * 18)}%)`;
    const unit = px / 5;
    const cells = [];

    for (let col = 0; col < 3; col++) {
        for (let row = 0; row < 5; row++) {
            if (rng() > 0.48) continue;
            for (const c of col === 2 ? [2] : [col, 4 - col])
                cells.push(`<rect x="${(c * unit).toFixed(2)}" y="${(row * unit).toFixed(2)}" width="${unit.toFixed(2)}" height="${unit.toFixed(2)}"/>`);
        }
    }

    const svg =
        `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}">`
        + `<rect width="${px}" height="${px}" fill="${bg}"/>`
        + `<g fill="${fg}">${cells.join("")}</g>`
        + `</svg>`;

    return "data:image/svg+xml," + encodeURIComponent(svg);
}

/** <dc-avatar seed="x" size="32"> — a generated picture. */
class DcAvatar extends HTMLElement {
    connectedCallback() {
        const size = Number(this.getAttribute("size") || 32);
        this.style.cssText = `display:block;width:${size}px;height:${size}px;flex:none;`
            + `border-radius:50%;background:url("${avatarSvg(this.getAttribute("seed") || "seed", size)}") center/cover;`;
    }
}

/**
 * <dc-note peer="0" hovered> — one row of the plugin's list: avatar, display
 * name, @username, user id, then the note, exactly as the settings component
 * renders them.
 */
class DcNote extends HTMLElement {
    connectedCallback() {
        const person = PEOPLE[(Number(this.getAttribute("peer")) || 0) % PEOPLE.length];
        const note = this.getAttribute("note") || person.note;
        const loading = this.hasAttribute("loading");

        this.className = `note${this.hasAttribute("hovered") ? " hover" : ""}`;
        this.innerHTML =
            (loading
                ? `<div class="avatar empty">…</div>`
                : `<dc-avatar seed="${person.seed}" size="32"></dc-avatar>`)
            + `<div class="who">`
            + `<div class="line">`
            + `<span class="name">${esc(loading ? "Loading…" : person.display)}</span>`
            + (loading ? "" : `<span class="muted">@${esc(person.handle)}</span><span class="id">${person.id}</span>`)
            + `</div>`
            + `<div class="body">${esc(note)}</div>`
            + `</div>`;
    }
}

customElements.define("dc-avatar", DcAvatar);
customElements.define("dc-note", DcNote);

/* ------------------------------------------------------------ page filling */

/*
 * Loaded at the end of <body>, so the markup can refer to generated people:
 *   data-peer-name="0"     → that person's display name
 *   data-peer-handle="0"   → their handle, without the @
 *   data-peer-id="0"       → their id
 */
document.querySelectorAll("[data-peer-name]").forEach(el => {
    el.textContent = PEOPLE[Number(el.getAttribute("data-peer-name")) % PEOPLE.length].display;
});
document.querySelectorAll("[data-peer-handle]").forEach(el => {
    el.textContent = PEOPLE[Number(el.getAttribute("data-peer-handle")) % PEOPLE.length].handle;
});
document.querySelectorAll("[data-peer-id]").forEach(el => {
    el.textContent = PEOPLE[Number(el.getAttribute("data-peer-id")) % PEOPLE.length].id;
});

window.NotedUsersMock = { PEOPLE, NOTES, fakeHandle, fakeId, avatarSvg, rngFrom };
