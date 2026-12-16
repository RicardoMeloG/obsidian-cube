// Form generated from a document's JSON Schema (spec 011, AD-04). The admin
// page asks the server for the schema the kernel defines and renders it:
// objects as groups, lists with add, remove and reorder, enums as selects,
// rich text as a text area that names its allowed tags, images as an upload
// with a library, and `title` as the Spanish label. A field added to the
// kernel appears here with no change to this file. Plain script, no build
// step, like the page that loads it; it exposes window.SchemaForm. Helpers in
// form-kit.js, the image field in form-media.js, numbers, the evidence box and
// block previews in form-fields.js (all loaded before it).
;(function () {
  'use strict'

  const { el, clone, humanize, isNullable, nonNull, isRecord, discriminator, skeleton } = window.SchemaFormKit
  const { legendHint, itemPreview } = window.SchemaFormFields

  function create(root, schema, initial, options) {
    const media = (options && options.media) || null
    // stash: what each union held per option; open: list items unfolded. Both
    // are keyed by the item itself, not its position, so they follow it when
    // the list is reordered or an item removed (spec 025, §3.10).
    const state = { value: clone(initial), stash: {}, open: new Set() }
    const { keyOf, adopt } = window.SchemaFormFields.identity()

    const get = (path) => path.reduce((node, key) => (node === undefined || node === null ? undefined : node[key]), state.value)
    function set(path, value) {
      if (path.length === 0) return void (state.value = value)
      const parent = get(path.slice(0, -1))
      parent[path[path.length - 1]] = value
    }
    function remove(path) {
      const parent = get(path.slice(0, -1))
      const key = path[path.length - 1]
      if (Array.isArray(parent)) parent.splice(key, 1)
      else delete parent[key]
    }

    function render() {
      const scroll = root.scrollTop
      root.replaceChildren(field(schema, [], { required: true, label: schema.title || '' }))
      root.scrollTop = scroll
      root.dataset.ready = 'true'
    }

    function wrap(path, label, required, control, hint) {
      return el('div', { class: 'sf-field', 'data-path': path.join('.') }, [
        el('label', { class: 'sf-label' }, [label, required ? null : el('span', { class: 'sf-optional', text: ' (opcional)' })]),
        control,
        hint ? el('small', { class: 'sf-hint', text: hint }) : null,
      ])
    }

    function field(fieldSchema, path, { required, label }) {
      const value = get(path)
      if (fieldSchema.const !== undefined) return null
      if (fieldSchema.widget === 'fixed') {
        // Read-only: a value the owner does not edit here. An absent optional
        // one is not offered.
        if (value === undefined && !required) return null
        return wrap(path, label, true, el('output', { class: 'sf-fixed', text: typeof value === 'object' ? JSON.stringify(value) : String(value) }))
      }
      if (fieldSchema.widget === 'confirm-image') return window.SchemaFormFields.confirmImage({ get, set, remove, wrap }, fieldSchema, path, { label })
      if (fieldSchema.oneOf) return union(fieldSchema, path, { required, label })
      if (isNullable(fieldSchema)) return nullable(fieldSchema, path, label)
      if (fieldSchema.widget === 'media') return window.SchemaFormMedia.field({ get, set, remove, render, wrap, media }, fieldSchema, path, { required, label })
      if (fieldSchema.type === 'object') return group(fieldSchema, path, { required, label })
      if (fieldSchema.type === 'array') return list(fieldSchema, path, { required, label })
      if (fieldSchema.type === 'boolean') {
        return wrap(path, label, required, el('input', { type: 'checkbox', checked: Boolean(value), onchange: (event) => set(path, event.target.checked) }), fieldSchema.description)
      }
      if (fieldSchema.type === 'number' || fieldSchema.type === 'integer') return window.SchemaFormFields.number({ get, set, remove, wrap }, fieldSchema, path, { required, label })
      return text(fieldSchema, path, { required, label })
    }

    function text(fieldSchema, path, { required, label }) {
      const value = get(path)
      // An optional field left empty is absent, as the schema expects.
      const write = (next) => (next === '' && !required ? remove(path) : set(path, next))
      const hint = fieldSchema.description
      if (fieldSchema.enum) {
        const select = el(
          'select',
          { onchange: (event) => write(event.target.value) },
          [required ? null : el('option', { value: '', text: '—' })].concat(fieldSchema.enum.map((option) => el('option', { value: option, selected: option === value, text: option }))),
        )
        return wrap(path, label, required, select, hint)
      }
      if (fieldSchema.widget === 'rich') {
        const area = el('textarea', { rows: 3, oninput: (event) => write(event.target.value) })
        area.value = value ?? ''
        const tags = (fieldSchema.tags || []).map((tag) => `<${tag}>`).join(' ')
        return wrap(path, label, required, area, [hint, tags ? `Etiquetas permitidas: ${tags}` : ''].filter(Boolean).join(' · ') || undefined)
      }
      if (fieldSchema.widget === 'color') {
        const input = el('input', { type: 'text', value: value ?? '', pattern: fieldSchema.pattern, oninput: (event) => {
          write(event.target.value)
          if (/^#[0-9a-fA-F]{6}$/.test(event.target.value)) swatch.value = event.target.value
        } })
        const swatch = el('input', { type: 'color', value: /^#[0-9a-fA-F]{6}$/.test(value || '') ? value : '#000000', oninput: (event) => {
          input.value = event.target.value
          write(event.target.value)
        } })
        return wrap(path, label, required, el('span', { class: 'sf-color' }, [swatch, input]))
      }
      return wrap(path, label, required, el('input', { type: 'text', value: value ?? '', oninput: (event) => write(event.target.value) }), hint)
    }

    function nullable(fieldSchema, path, label) {
      const inner = nonNull(fieldSchema)
      const value = get(path)
      const select = el(
        'select',
        { onchange: (event) => set(path, event.target.value === '' ? null : event.target.value) },
        [el('option', { value: '', text: '— ninguno —' })].concat((inner.enum || []).map((option) => el('option', { value: option, selected: option === value, text: option }))),
      )
      return wrap(path, label, true, select)
    }

    function group(fieldSchema, path, { required, label }) {
      const value = get(path)
      if (value === undefined) {
        return el('div', { class: 'sf-field', 'data-path': path.join('.') }, [
          el('button', { type: 'button', class: 'sf-add', onclick: () => (set(path, skeleton(fieldSchema)), render()), text: `+ Agregar ${label.toLowerCase()}` }),
        ])
      }
      const children = isRecord(fieldSchema)
        ? Object.keys(value).map((key) => field(fieldSchema.additionalProperties, path.concat(key), { required: true, label: key }))
        : Object.entries(fieldSchema.properties || {}).map(([key, child]) =>
            field(child, path.concat(key), { required: (fieldSchema.required || []).includes(key), label: child.title || humanize(key) }),
          )
      if (path.length === 0) return el('div', { class: 'sf-root' }, children)
      return el('fieldset', { class: 'sf-group', 'data-path': path.join('.') }, [
        el('legend', {}, [label, required ? null : el('button', { type: 'button', class: 'sf-remove', title: 'Quitar', onclick: () => (remove(path), render()), text: 'Quitar' })]),
        legendHint(fieldSchema),
        ...children,
      ])
    }

    function list(fieldSchema, path, { required, label }) {
      const items = get(path) || []
      const itemSchema = fieldSchema.items || {}
      const move = (from, to) => {
        const array = get(path)
        array.splice(to, 0, array.splice(from, 1)[0])
        render()
      }
      // Lists of plain values (tags, points) stay on one line per item; items
      // with fields fold, showing what they are about.
      const plain = itemSchema.type !== 'object' && !itemSchema.oneOf
      const controls = (index) => [
        el('button', { type: 'button', title: 'Subir', disabled: index === 0, onclick: () => move(index, index - 1), text: '↑' }),
        el('button', { type: 'button', title: 'Bajar', disabled: index === items.length - 1, onclick: () => move(index, index + 1), text: '↓' }),
        el('button', {
          type: 'button',
          title: 'Eliminar',
          class: 'sf-remove',
          onclick: () => {
            remove(path.concat(index))
            // An optional list left empty is absent.
            if (!required && get(path).length === 0) remove(path)
            render()
          },
          text: '✕',
        }),
      ]
      const rows = items.map((item, index) => {
        const itemPath = path.concat(index)
        if (plain) return el('li', { class: 'sf-item sf-inline' }, [field(itemSchema, itemPath, { required: true, label: '' }), ...controls(index)])
        const key = keyOf(item, itemPath)
        const details = el('details', { class: 'sf-item', open: state.open.has(key), ontoggle: () => (details.open ? state.open.add(key) : state.open.delete(key)) }, [
          el('summary', { class: 'sf-item-bar' }, [el('span', { class: 'sf-index', text: `#${index + 1}` }), el('span', { class: 'sf-preview-text', text: itemPreview(itemSchema, item) }), ...controls(index)]),
          field(itemSchema, itemPath, { required: true, label: itemSchema.title || '' }),
        ])
        return el('li', {}, [details])
      })
      const add = el('button', {
        type: 'button',
        class: 'sf-add',
        onclick: () => {
          if (get(path) === undefined) set(path, [])
          const added = skeleton(itemSchema)
          get(path).push(added)
          state.open.add(keyOf(added, path.concat(get(path).length - 1)))
          render()
        },
        text: '+ Agregar',
      })
      return el('fieldset', { class: 'sf-group sf-list', 'data-path': path.join('.') }, [el('legend', {}, [label, el('span', { class: 'sf-count', text: ` (${items.length})` })]), legendHint(fieldSchema), el('ol', {}, rows), add])
    }

    // A union (the composition): a select of its options; switching keeps
    // what was written for the previous option, so switching back restores it.
    function union(fieldSchema, path, { required, label }) {
      const key = discriminator(fieldSchema)
      const value = get(path)
      const current = value && fieldSchema.oneOf.find((option) => option.properties[key].const === value[key])
      const stashKey = keyOf(value, path)
      const select = el(
        'select',
        {
          onchange: (event) => {
            const stash = (state.stash[stashKey] = state.stash[stashKey] || {})
            if (value) stash[value[key]] = clone(value)
            const chosen = fieldSchema.oneOf.find((option) => option.properties[key].const === event.target.value)
            if (!chosen) remove(path)
            else {
              const next = stash[event.target.value] || skeleton(chosen)
              adopt(value, next) // the item stays open and keeps its stash
              set(path, next)
            }
            render()
          },
        },
        [required ? null : el('option', { value: '', text: '— la del ejemplo —' })].concat(
          fieldSchema.oneOf.map((option) => el('option', { value: option.properties[key].const, selected: option === current, text: option.title || option.properties[key].const })),
        ),
      )
      const children = current
        ? Object.entries(current.properties)
            .filter(([name]) => name !== key)
            .map(([name, child]) => field(child, path.concat(name), { required: (current.required || []).includes(name), label: child.title || humanize(name) }))
        : []
      return el('fieldset', { class: 'sf-group sf-union', 'data-path': path.join('.') }, [
        el('legend', { text: fieldSchema.title || label }),
        legendHint(fieldSchema),
        // The select's label is the union's own title (spec 025, §3.10): «Tipo de bloque», «Plantilla».
        wrap(path.concat(key), fieldSchema.title || 'Plantilla', true, select),
        ...children,
      ])
    }

    render()
    return {
      value: () => clone(state.value),
      // Marks the fields the server refused, by their path in this form.
      markErrors(paths) {
        root.querySelectorAll('.sf-error').forEach((node) => node.classList.remove('sf-error'))
        for (const path of paths) {
          const node = root.querySelector(`[data-path="${CSS.escape(path)}"]`)
          if (!node) continue
          node.classList.add('sf-error')
          // A field inside folded items opens them, so the owner sees it (spec 025, §3.10).
          for (let fold = node.closest('details'); fold; fold = fold.parentElement && fold.parentElement.closest('details')) fold.open = true
        }
      },
    }
  }

  window.SchemaForm = { create }
})()
