# Faded Barber Shop site

Static React site for faded-barbershop.com. Vercel builds `main` on every merge.

## Commands

- `npm run dev`: local dev server.
- `npm run build`: client build, SSR build of `src/EntryServer.jsx`, then `scripts/PrerenderService.js` writes every route's HTML.
- `npm run lint` and `npm run format:check`: both must pass. Prettier checks the whole repo, this file included.
- Node 22 or newer.

## Hair effect

- `FadeField.jsx` is one fragment shader. Scrolling moves only the guard (how far down each strand still stands). Never change strand geometry with scroll: shifting a noise frequency mid-scroll makes the whole field warp.
- The shave grid is coarse and sampled with bilinear filtering. Keep it low-res: it is uploaded every frame.
- Falling hair is Canvas 2D in `HairLayer.jsx`, using the strand model in `src/models/hair/HairStrand.js`.
- `src/services/fields/RazorWipeService.js` writes `wipe` in `src/context/fields/FieldContext.js`; the shader and `HairLayer.jsx` read it each frame, so nothing re-renders to move the hair.
- `src/services/graphics/GPUService.js` gives machines with software WebGL the flat background and still hair, because the shader would run on the main thread there.

## Loading and recovery

- A module import that failed is cached as failed by the browser, so importing again never reaches the network. The boot script that `scripts/PrerenderService.js` writes retries the entry with plain requests before it spends the one reload.
- A failed route chunk goes straight to the one reload in `src/services/loading/ChunkRecoveryService.js`.
- The reload flag in sessionStorage clears ten seconds into a page that is still standing. Never clear it when the bundle arrives: the bundle arrives on every pass, so that loops.

## Data

- Hours, services, phone, booking link and fee live in `src/constants/shops/ShopConstants.js`. `index.html`, `public/llms.txt`, `src/constants/seo/MetaConstants.js` and some page copy repeat them as plain text, so search the repo for the old value too.
- A new route needs its loader in `src/constants/routes/RouteConstants.js` and an entry in `META` in `src/constants/seo/MetaConstants.js`. Only the paths in `META` are prerendered.
- Open or closed is worked out in the shop's time zone, not the visitor's.
