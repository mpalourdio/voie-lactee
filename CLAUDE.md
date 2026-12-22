# Voie lactée

Interactive 3D Milky Way in plain HTML/CSS/JS with Three.js. See `README.md` for features, controls and sources.

## Goal

It must look real, never cartoonish. Prefer measured data and real imagery over invention. When something is adapted or reconstructed, say so in the "Sources" dialog (`#credits` in `index.html`) and in the README.

## Constraints

- No build step, no `package.json`. The page must work when `index.html` is opened from disk (`file://`).
- Local scripts are therefore classic scripts: browsers block local ES modules on `file://`. `main.js` loads Three.js with dynamic `import()` through the import map in `index.html`.
- Textures used by WebGL must come from a host that sends CORS headers. Local image files fail on `file://`.
- Pin CDN URLs to a version or a commit. The Three.js version is set in the import map, twice.
- UI text is in French, with typographic apostrophes (’). Code and comments are in English.

## Code map

- `js/data.js`: globals read by `main.js` (`PLANETS`, `MOONS`, `SUN`, `STARS`, `LANDMARKS`, `ARMS`…). Add most objects here only. Each needs an `id` unique across all scales, because it is also the URL hash.
- `js/shaders.js`: the `SHADERS` global.
- `js/main.js`: one async function split by `// ====` section headers.

## Things to know

- Three scenes share one camera. `VIEWS` holds each scale's limits, bloom and default viewpoint; `switchLevel` crossfades between them.
- Units: galaxy in thousands of light-years (origin: galactic centre), stars in light-years (origin: Sun), solar system in arbitrary compressed units (`displayDistance`, `displayRadius`).
- Scenes are y-up: (X, Y, Z) with Z north becomes (X, Z, -Y). The galaxy and star scenes use galactic axes, the solar scene ecliptic axes (`galToEcl`).
- `updateProportions` shrinks other bodies while one is visited, otherwise compressed distances make neighbours look huge. `object.radius` therefore changes; `fullRadius` does not.
- Spins and moons have their own clocks, capped by `MAX_SPIN` and `MAX_MOON`. `syncClocks` realigns them with the simulated date.
- Arm geometry is computed in both `galaxyMapFragment` and `armStrength`: keep them consistent.
- Ring radii (1.236 and 2.327) appear in both `planetFragment` and the ring mesh in `main.js`.
- Texture failures only log a warning, so check the console after changing a URL.

## Checking changes

- Syntax: `for f in js/*.js; do node --check "$f" || break; done`
- There are no automated tests and no linter. Shader errors only appear at runtime: open each affected scale and read the browser console.
- Visual changes need a look at the actual rendering, including at least one narrow screen (below 820 px).
- Headless Chromium does not start in the Claude Code sandbox (Unix sockets are blocked).
