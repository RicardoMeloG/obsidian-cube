// Contrast of the stage text over the real scene (spec 023, §6.3).
//
// The layout check runs without WebGL, so it never sees the scene behind the
// text. Since the panels are open (no glass), what the text sits on is the
// world itself under a soft veil. This script renders each face with WebGL in
// software (SwiftShader), hides the text, takes the picture, and for every
// text element compares its colour with the pixels behind it.
//
// Local, run by the builder before a merge that changes the stage or a world;
// not in CI (a software-rendered scene is slow on a small runner).
//
//   npm run build && node scripts/check-stage-contrast.mjs
//   --sizes=1366x768,2000x675,390x844   --locale=es   --url=http://127.0.0.1:5181
//   QUERY=mundos=cara node scripts/check-stage-contrast.mjs --url=http://127.0.0.1:5173
//     extra query parameters for every page. The worlds' tint override
//     (`mundos=`, spec 023 §3.7) is read only by a development build, so it
//     needs --url on `npx vite`; a production build draws the chosen tint.
//
// Per element it reports the worst pixel and the 5th percentile, so a single
// anti-aliased line of the world crossing a glyph does not decide alone. Pass:
// the 5th percentile at 4.5:1 or more for every element. Text marked
// visually hidden (clip-path) is skipped; an ancestor's opacity counts in the
// text's colour; the pixels sampled are those of the text's own box, so a
// control's border or padding does not count as its background; text that
// another element covers (under the phone's dock) is skipped. A face that does not open, or shows no stage text at all,
// fails rather than passing empty.

import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const { chromium } = require('playwright')
const { PNG } = require('pngjs')

const option = (name, fallback) => process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback
const SIZES = option('sizes', '1366x768,2000x675,390x844').split(',')
const LOCALE = option('locale', 'es')
const FACES = (process.env.FACES || 'agentic,products,systems,security,research,contact').split(',')
const PASS = 4.5
// Extra query parameters for every page (see the header). The site drops the
// query from the address once it has read it (faceUrl.ts), so every load goes
// to this address again instead of reloading the page.
const QUERY = process.env.QUERY ? `&${process.env.QUERY}` : ''

let base = option('url', '')
let preview
if (!base) {
  base = 'http://127.0.0.1:5183'
  const vite = fileURLToPath(new URL('../node_modules/vite/bin/vite.js', import.meta.url))
  preview = spawn(process.execPath, [vite, 'preview', '--port', '5183', '--strictPort', '--host', '127.0.0.1'], { stdio: 'ignore' })
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(base)).ok) break
    } catch {
      /* not up yet */
    }
    await new Promise((resolve) => setTimeout(resolve, 500))
  }
}

const channel = (v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
const luminance = ([r, g, b]) => 0.2126 * channel(r / 255) + 0.7152 * channel(g / 255) + 0.0722 * channel(b / 255)
const ratio = (a, b) => {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m)
  return (x + 0.05) / (y + 0.05)
}

// In the page: every visible text element of the stage with its box and its
// colour resolved to rgba by painting it (computed colours may be oklab or
// color-mix), then the text hidden.
function collectAndHide() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  const rgba = (color) => {
    ctx.clearRect(0, 0, 1, 1)
    ctx.fillStyle = color
    ctx.fillRect(0, 0, 1, 1)
    return [...ctx.getImageData(0, 0, 1, 1).data]
  }
  const found = []
  const seen = new Set()
  const walker = document.createTreeWalker(document.querySelector('.stage'), NodeFilter.SHOW_TEXT)
  while (walker.nextNode()) {
    const element = walker.currentNode.parentElement
    if (!walker.currentNode.textContent.trim() || seen.has(element)) continue
    seen.add(element)
    const style = getComputedStyle(element)
    // The text's own box, not the element's: a button's border and padding
    // would otherwise count as what the text sits on.
    const range = document.createRange()
    range.selectNodeContents(walker.currentNode)
    const box = range.getBoundingClientRect()
    const hidden = (node) => node && (getComputedStyle(node).clipPath === 'inset(50%)' || hidden(node.parentElement))
    // The text is drawn through every ancestor's opacity (a block still fading
    // in, a dimmed group): the colour it really shows is the product of them.
    let opacity = 1
    for (let node = element; node; node = node.parentElement) opacity *= Number(getComputedStyle(node).opacity)
    if (!box.width || !box.height || style.visibility === 'hidden' || opacity === 0 || hidden(element)) continue
    if (box.bottom < 0 || box.top > innerHeight) continue
    // Text another element covers (a row scrolled under the phone's dock) is
    // not seen there, so it is not measured there.
    const top = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)
    if (top && !element.contains(top) && !top.contains(element)) continue
    found.push({
      text: walker.currentNode.textContent.trim().slice(0, 32),
      cls: String(element.className).split(' ')[0] || element.tagName.toLowerCase(),
      box: { x: box.left, y: box.top, w: box.width, h: box.height },
      color: rgba(style.color),
      opacity,
      size: parseFloat(style.fontSize),
    })
  }
  // Hidden at once: an element with a colour transition (links, buttons) would
  // otherwise still show its text in the picture.
  for (const element of seen) {
    element.style.setProperty('transition', 'none', 'important')
    element.style.setProperty('color', 'transparent', 'important')
    element.style.setProperty('text-shadow', 'none', 'important')
  }
  return found
}

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const failures = []
try {
  for (const size of SIZES) {
    const [w, h] = size.split('x').map(Number)
    const page = await browser.newPage({ viewport: { width: w, height: h } })
    const start = `${base}/${LOCALE === 'es' ? 'es' : ''}?intro=0${QUERY}`
    // The start address, with the text visible again. The stage opens in cube
    // mode on a desktop: a click on the cube opens the face.
    const open = async () => {
      await page.goto(start)
      await page.waitForSelector('.stage[data-transition="idle"]', { timeout: 60000 })
      for (let tries = 0; tries < 6 && (await page.$('.stage[data-explore]')); tries++) {
        await page.waitForTimeout(2500)
        await page.mouse.click(w / 2, w < 900 ? h * 0.25 : h * 0.43)
      }
    }
    await open()
    for (const face of FACES) {
      let texts
      let shot
      try {
        if ((await page.getAttribute('.stage', 'data-face')) !== face) {
          await page.click(`.stage-dock a[data-section-id="${face}"]`)
          await page.waitForSelector(`.stage[data-transition="idle"][data-face="${face}"]`, { timeout: 20000 })
        }
        await page.mouse.move(w - 3, h / 2)
        await page.waitForTimeout(2000)
        texts = await page.evaluate(collectAndHide)
        shot = PNG.sync.read(await page.screenshot())
      } catch (error) {
        failures.push(`${size} ${face} did not open: ${String(error?.message ?? error).split('\n')[0]}`)
        console.log(`${size} ${face}: did not open`)
      }
      await open()
      if (!texts) continue
      if (!texts.length) {
        failures.push(`${size} ${face} shows no stage text`)
        console.log(`${size} ${face}: no stage text found`)
        continue
      }
      const worst = []
      for (const t of texts) {
        const ratios = []
        const x0 = Math.max(0, Math.floor(t.box.x)), y0 = Math.max(0, Math.floor(t.box.y))
        const x1 = Math.min(shot.width, Math.ceil(t.box.x + t.box.w)), y1 = Math.min(shot.height, Math.ceil(t.box.y + t.box.h))
        for (let y = y0; y < y1; y++) {
          for (let x = x0; x < x1; x++) {
            const i = (y * shot.width + x) * 4
            const bg = [shot.data[i], shot.data[i + 1], shot.data[i + 2]]
            const a = (t.color[3] / 255) * t.opacity
            const fg = t.color.slice(0, 3).map((c, k) => c * a + bg[k] * (1 - a))
            ratios.push(ratio(fg, bg))
          }
        }
        if (!ratios.length) continue
        ratios.sort((m, n) => m - n)
        const p5 = ratios[Math.floor(ratios.length * 0.05)]
        worst.push({ ...t, min: ratios[0], p5 })
      }
      worst.sort((a, b) => a.p5 - b.p5)
      const low = worst.filter((t) => t.p5 < PASS)
      const head = worst.slice(0, 3).map((t) => `${t.p5.toFixed(1)} (min ${t.min.toFixed(1)}) ${t.cls} "${t.text}"`).join('; ')
      console.log(`${size} ${face}: ${worst.length} texts, lowest 5th pct: ${head}`)
      for (const t of low) failures.push(`${size} ${face} ${t.cls} "${t.text}" ${t.p5.toFixed(2)}:1`)
    }
    await page.close()
  }
} finally {
  await browser.close()
  preview?.kill()
}
if (failures.length) {
  console.log(`\nBelow ${PASS}:1 at the 5th percentile:\n  ${failures.join('\n  ')}`)
  process.exitCode = 1
} else console.log(`\nEvery stage text at ${PASS}:1 or more at the 5th percentile.`)
