# Use Cases on the Published Site

**Last full production check, 2026-12-25.** All 15 cases passed with the updated CU-15. Run the suite with `npm run check:live`. It does not deploy or submit a message.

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
| CU-15 | Technical reviewer, small phone (320 px) | Opens `/methodology` and `/es/metodologia` | Both answer 200 as HTML with the security headers, in their language, the text in the raw HTML and no executable script; each cold visit waits for font preloads with JavaScript disabled before checking links, styling and horizontal overflow (spec 022) |
| CU-16 | Security researcher | Opens `/.well-known/security.txt` | 200 as `text/plain` (with `charset=utf-8` on the live site) and with the security headers; a contact, an `Expires` still ahead, and canonical at its own address on the live site (spec 016, P-4) |

## Notes

- **WebGL (spec 035).** The check reports the actual WebGL2 renderer, preferring hardware. Use `--software` for a SwiftShader diagnostic. Only the existing missing KHR_parallel_shader_compile warning is excused on confirmed SwiftShader. ReadPixels warnings remain failures. CU-04 waits up to five seconds for the document to finish loading and the mobile content to become visible before measuring it.
- **THREE.Clock.** `@react-three/fiber` 9 (up to 9.8.2) still creates a `THREE.Clock`, deprecated in three r183, so every visit printed a warning. `src/features/scene/threeConsole.ts` drops that one message through three's own console hook; remove it when fiber moves to `THREE.Timer`.
- **Unknown paths.** An unknown or private path answers 404 with the static `404.html` (spec 010, AD-09); CU-10 checks the status, the page and that no private content is served.
- **Rate limit (dt-01).** The web ACL limits clients to 300 requests in five minutes. On HTTPS, CU-12 runs last, after a full five-minute window when other cases ran. The aggregate includes both batches. A standalone CU-12 and local previews have no internal pause. The normal cooldown between live runs still applies, and a detected block stops the run with exit code 2.
- **Cancelled requests.** A request the browser drops because the page moved to another address or face, or because the test closed it, is not counted: the console shows nothing and only the network panel marks it cancelled. One cut short on a page that stayed put still fails the case.
- **Content still loading.** The page draws the bundled example first and fetches the published content beside it, so on a cold cache (the first run after a deploy) the stage can be idle before the content arrives. Leaving the page then aborted the fetch, and the page reported the aborted load as a console warning, which failed CU-11 once (dt-47). A case now waits for the page's fetches to end, with 300 ms of quiet, before it reads the content or moves to another address, as a visitor reads a page before leaving it; CU-03, CU-11 and CU-12 do. A fetch that really fails still fails the case, by its error, status or console line. CU-11 opens each address in a fresh context: a second page in the same tab makes Chrome warn, 3 s after its load, that the preloaded font went unused (the site's own warning on a reload, recorded as debt), and slow content would keep the page open that long.
- **Methodology fonts.** CU-15 opens each language in a fresh 320 px context with JavaScript disabled. It waits up to 12 seconds for outstanding requests, including font preloads, before measuring the page. A failed request still fails the case.
- **Local preview.** `vite preview` answers the home page for any path, so CU-10's unknown and private paths fail on a local run; that case is meaningful on the published site only.
- **The owner's mark.** Every request of a run ends its user agent with `obsidian-cube-check`, so the web ACL sample collector shows the run as the owner's tests, not as visits (spec 020, D-6).
- **Published content.** `/content/site.*.json` and `/content/profile.*.json` are the published content the page reads; they are public by design (ADR 004).
