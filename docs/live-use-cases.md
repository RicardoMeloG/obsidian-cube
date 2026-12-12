# Use Cases on the Published Site

**Status:** living document, 2026-11-12; CU-13 and CU-14 added on 2026-11-21, CU-15 on 2026-11-24. Run by `npm run check:live` (`scripts/check-live.mjs`).

The layout check proves the build before it ships; these use cases prove the published site, in a real browser, the way each kind of visitor meets it. The console is watched in every case: a reviewer may open the developer tools, so any error, warning, failed request or CSP violation fails the run. The script is read-only.

```
npm run check:live                                 # https://ricardomelog.com
npm run check:live -- --url=http://127.0.0.1:5181  # a local preview, before a deploy
npm run check:live -- --only=CU-09,CU-10
npm run check:live -- --force                      # skip the five-minute pause
```

## Use cases

| Id | Visitor | What they do | What must hold |
|---|---|---|---|
| CU-01 | Recruiter from the CV, desktop 1366×768, English | First visit, the intro plays, a key skips it, clicks the cube | Name in the served page and in the top after the intro; the click opens a face and the address follows it |
| CU-02 | Visitor with the browser in Spanish | Opens the bare address, moves through faces with the dock | Lands on `/es`, `lang="es"`; each face has its own address and title |
| CU-03 | Someone who receives a link to a face | Opens `/es/productos`, switches to English | Opens on that face; the switch keeps the face (`/products`); the bare address then stays in English |
| CU-04 | The same link on a phone (390×844, touch) | Reads a face, taps the dock | No sideways scroll; content visible; the tap changes face and address |
| CU-05 | Keyboard user | Opens a detail with Enter, tabs, presses Esc | Focus stays in the dialog; Esc closes it and focus returns to its button |
| CU-06 | Curious visitor | Enters cube mode, presses Esc | The interface steps aside and comes back |
| CU-07 | Old laptop or locked-down browser, no WebGL | Opens a face | Still of the cube, full interface, no canvas, no errors |
| CU-08 | Visitor who asked for reduced motion | Opens the site | No intro; ready to read |
| CU-09 | Answer engines, crawlers, link previews | Read the raw HTML and the machine files | Name, description, Open Graph with an absolute image, JSON-LD `Person`, canonical address; `/es/...` in Spanish; `llms.txt` and the profile pages answer |
| CU-10 | Reviewer checking security from outside | Reads headers, tries plain HTTP and private paths | Enforced CSP, HSTS, `DENY`, `nosniff`, Referrer and Permissions policies, no `Server: AmazonS3`; HTTP moves to HTTPS; `www` answers; no private file is served; the 404 page brings its own policy, and the run notes which of the edge's headers a 404 carries (dt-31) |
| CU-11 | The owner's rules | Looks at Contact in both languages, once its published content has arrived | No CV link (the CV is never on the site), no request to another host, no cookies |
| CU-12 | Any desktop visitor | Opens all 14 addresses | Every one answers 200 with a clean console |
| CU-13 | Crawlers and browsers | Read `robots.txt` and `sitemap.xml`; load a page and its assets | `robots.txt` as text, naming the sitemap and allowing the AI crawlers; the sitemap lists the 16 pages; on the live site, hashed assets cached a year and immutable, pages, content and the sitemap revalidated (spec 018) |
| CU-14 | Desktop visitor, 1600×900 | Double-clicks the world, then presses Esc | The art mode covers the page, signed with the owner's name; Esc brings the stage back (spec 017) |
| CU-15 | Technical reviewer, small phone (320 px) | Opens `/methodology` and `/es/metodologia` | Both answer 200 as HTML with the security headers, in their language, the text in the raw HTML and no executable script; they link each other, are styled and do not scroll sideways (spec 022) |

## Notes

- **Software WebGL.** The runs use SwiftShader. Three.js warns once that it lacks `KHR_parallel_shader_compile`, an extension real GPU drivers have; only that line is excused, and only in software runs. Checked on 2026-11-12 in Edge with a real GPU: the warning does not appear.
- **THREE.Clock.** `@react-three/fiber` 9 (up to 9.8.2) still creates a `THREE.Clock`, deprecated in three r183, so every visit printed a warning. `src/features/scene/threeConsole.ts` drops that one message through three's own console hook; remove it when fiber moves to `THREE.Timer`.
- **Unknown paths.** An unknown or private path answers 404 with the static `404.html` (spec 010, AD-09); CU-10 checks the status, the page and that no private content is served.
- **The WAF's rate limit.** The web ACL blocks a client above 300 requests in 5 minutes, and one full run makes about 150 to 200, so two runs in a row block the owner's own IP and the whole site answers 403 for a few minutes (dt-01). A run on the live site therefore refuses to start within five minutes of the previous one (`--force` overrides it; the stamp lives in the system's temporary folder), checks the home page before starting, and when a use case fails it checks again: if the WAF is refusing the IP, the run stops there with exit code 2 and says so, instead of reporting the rest as failures of the site.
- **Cancelled requests.** A request the browser drops because the page moved to another address or face, or because the test closed it, is not counted: the console shows nothing and only the network panel marks it cancelled. One cut short on a page that stayed put still fails the case.
- **Content still loading.** The page draws the bundled example first and fetches the published content beside it, so on a cold cache (the first run after a deploy) the stage can be idle before the content arrives. Leaving the page then aborted the fetch, and the page reported the aborted load as a console warning, which failed CU-11 once (dt-47). A case now waits for the page's fetches to end, with 300 ms of quiet, before it reads the content or moves to another address, as a visitor reads a page before leaving it; CU-03, CU-11 and CU-12 do. A fetch that really fails still fails the case, by its error, status or console line. CU-11 opens each address in a fresh context: a second page in the same tab makes Chrome warn, 3 s after its load, that the preloaded font went unused (the site's own warning on a reload, recorded as debt), and slow content would keep the page open that long.
- **Local preview.** `vite preview` answers the home page for any path, so CU-10's unknown and private paths fail on a local run; that case is meaningful on the published site only.
- **The owner's mark.** Every request of a run ends its user agent with `obsidian-cube-check`, so the web ACL sample collector shows the run as the owner's tests, not as visits (spec 020, D-6).
- **Published content.** `/content/site.*.json` and `/content/profile.*.json` are the published content the page reads; they are public by design (ADR 004).
