# C-17A Globemaster III · 3D Explorer

[Open the interactive aircraft](https://c17.fiskhouseops.com/) · [Exploded view](https://c17.fiskhouseops.com/#exploded) · [Cargo ramp](https://c17.fiskhouseops.com/#ramp) · [APU fairing](https://c17.fiskhouseops.com/#apu)

[![C-17A Globemaster III in McChord markings](docs/assets/preview.jpg)](https://c17.fiskhouseops.com/)

Orbit the aircraft, separate its 20 assemblies and inspect individual parts. Open the cargo ramp to see the deck or look under the right wing to find the starboard APU fairing. Use the **Share** button to send someone the current view, including your camera position, selected part and assembly separation.

This is an independent visual study. The surfaces, markings and moving joints are approximations. The exploded view illustrates the major components and is unsuitable for maintenance or engineering use. Open the information panel for reference links and a [29-second video tour](https://c17.fiskhouseops.com/assets/tour.mp4).

If the custom domain is unavailable, [open the same explorer on GitHub Pages](https://fiskhouseops.github.io/c17-explorer/).

## Controls

| Action | Mouse, touch or keyboard |
| --- | --- |
| Orbit | Drag or use the arrow keys |
| Zoom | Scroll, pinch or use + and − |
| Pan | Right-drag, Shift-drag or drag with two fingers |
| Inspect | Select a part and choose **Isolate** |
| Explode or assemble | E or the separation slider |
| Parts and labels | P and L |
| Cargo ramp | C |
| Camera presets | 1–7, including 7 for the APU fairing |
| Auto-rotate | Space |
| Reset | R |

## Run locally

The published files are in `docs/`. From the repository root, start a static server with `python3 -m http.server 8080 --bind 127.0.0.1 --directory docs`. Open [localhost on port 8080](http://127.0.0.1:8080/) in a recent browser with WebGL 2 and gzip stream support.

## Update the viewer

Edit `src/viewer.js` for the interactions and rendering, or `docs/index.html` for the layout. With Node.js and npm installed, run `npm ci` and then `npm run build`. Commit the source and rebuilt bundle together. GitHub Pages publishes the `docs/` folder from `main`.

The [Cloudflare Worker](cloudflare/worker.js) serves the GitHub Pages build at [c17.fiskhouseops.com](https://c17.fiskhouseops.com/). It updates the canonical and preview URLs in the HTML. Keep GitHub Pages on its original hostname so the Worker can reach it. Changes to existing files appear on both sites after deployment and caching. For new asset filenames, update the file list in the Worker and deploy it through Cloudflare’s **c17-explorer** editor. Changes to the Worker itself require a separate deployment.

The aircraft asset in `docs/assets/c17.bin` is a gzip-compressed glTF binary. Run `gzip -dc docs/assets/c17.bin > C-17A.glb` to open the model in a glTF editor. Each assembly has a stable ID, label anchor and separation vector in its node metadata.

Rendering uses [Three.js](https://threejs.org/) under the [MIT license](docs/assets/THREE-LICENSE.txt). The browser loads the viewer and model from this site. There are no analytics scripts or sign-in requirements.
