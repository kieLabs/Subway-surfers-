# Neon Rail Rush

An original, browser-based 3D endless runner made with Next.js, React, and
Three.js. It is an independent game: its name, characters, low-poly hero, track,
obstacles, city, and synthesized music are made for this project.

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Build and deploy

```bash
npm run lint
npm run build
```

The Next.js configuration creates the static site in `out/`. Its `postbuild`
step also syncs the export files into the repository root, which the existing
GitHub Pages publisher serves. The site is published at
[kielabs.github.io/Subway-surfers-](https://kielabs.github.io/Subway-surfers-/)
after each push to `main`.

## Controls

- **Left / right arrow** or **A / D**: switch rail lanes.
- **Up arrow** or **W**: jump.
- **Down arrow** or **S**: slide.
- **Space**: activate a spare glow board.
- **Swipe** or use the on-screen arrows on a touchscreen.

Collect stardust and power-ups, dodge the trains, hurdles, low beams, and
sentinel drones. The original hero model is included at
`public/models/night-runner.glb`.