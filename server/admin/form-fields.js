// Fields of the admin's generated form added by spec 025 (form.js loads them):
// numbers with their bounds, the evidence box bound to its image, the hint
// under a legend, the preview of a folded union item, and the identity that
// lets a fold or a stash follow its item. Plain script, no build step; exposes
// window.SchemaFormFields. Each field takes the form's own state (`form`), as
// form-media.js does.
;(function () {
  'use strict'

  const { el, discriminator, preview } = window.SchemaFormKit

  // The schema's `description` as a hint under a group, list, union or image legend.
  const legendHint = (fieldSchema) => (fieldSchema.description ? el('small', { class: 'sf-hint sf-legend-hint', text: fieldSchema.description }) : null)

  // A number takes its bounds from the schema. A cleared field is absent, never
  // 0: optional, that is what it means; required, the shape refuses it.
  function number(form, fieldSchema, path, { required, label }) {
    const { get, set, remove, wrap } = form
    const input = el('input', {
      type: 'number',
      value: get(path) ?? '',
      min: fieldSchema.minimum ?? fieldSchema.exclusiveMinimum,
      max: fieldSchema.maximum ?? fieldSchema.exclusiveMaximum,
      step: fieldSchema.type === 'integer' ? 1 : 'any',
      oninput: (event) => {
        if (event.target.value === '') return remove(path)
        const next = Number(event.target.value)
        if (Number.isFinite(next)) set(path, next)
      },
    })
    return wrap(path, label, required, input, fieldSchema.description)
  }

  // The «datos tapados» box of an evidence block (spec 025, §3.8): ticked, it
  // stores the src of the image beside it, so a new image shows it unticked.
  function confirmImage(form, fieldSchema, path, { label }) {
    const { get, set, remove, wrap } = form
    const image = get(path.slice(0, -1).concat('image'))
    const src = image && image.src
    const box = el('input', {
      type: 'checkbox',
      checked: Boolean(src) && get(path) === src,
      disabled: !src,
      onchange: (event) => (event.target.checked ? set(path, src) : remove(path)),
    })
    return wrap(path, label, true, el('label', { class: 'sf-confirm' }, [box, src ? ' Lo revisé en esta imagen' : ' Primero elige la imagen']), fieldSchema.description)
  }

  // A folded item names its kind when the list holds a union (a block: «Barras · Hallazgos por categoría»).
  function itemPreview(itemSchema, item) {
    if (!itemSchema.oneOf || !item) return preview(item)
    const key = discriminator(itemSchema)
    const option = itemSchema.oneOf.find((candidate) => candidate.properties[key].const === item[key])
    const kind = option ? option.title || item[key] : item[key]
    const name = preview({ ...item, [key]: undefined })
    return name ? `${kind} · ${name}` : kind
  }

  // Keys by the item itself, not its position, so a fold or a union's stash
  // follows the item when the list is reordered or an item removed (spec 025,
  // §3.10). A value replaced by another (a union switching option) keeps it.
  function identity() {
    const ids = new WeakMap()
    let last = 0
    const idOf = (node) => {
      if (!ids.has(node)) ids.set(node, ++last)
      return ids.get(node)
    }
    return {
      keyOf: (node, path) => (node && typeof node === 'object' ? `id:${idOf(node)}` : `path:${path.join('.')}`),
      adopt: (from, to) => from && to && typeof to === 'object' && ids.set(to, idOf(from)),
    }
  }

  window.SchemaFormFields = { number, confirmImage, legendHint, itemPreview, identity }
})()
