# Web app preview

`node apps/web/preview/build.mjs` builds the real web app pages into `preview/dist` as a
static page that needs no server. Page switching uses a small hash router (`shims/`), and
`mock/server.ts` stands in for the API in the browser. It follows the same rules from
`@angogift/shared` and starts from the seeded demo data in `mock/db.json` (with picture
placeholders in `public/img`). Everything a tester does stays in that browser's
localStorage. A bar in the corner switches demo accounts and resets the data.

Only used for previews; the real app always talks to the API.

The demo pictures in `public/img` are line illustrations drawn by `node preview/images.mjs`
(no emoji); edit that script and run it again to change them.
