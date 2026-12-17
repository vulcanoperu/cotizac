// Visor de Cotiza — solo lectura. Todo el texto de los usuarios se muestra como texto (nunca como HTML).

const app = document.getElementById('app')
const foot = document.getElementById('foot')
let data = null
const quotationCache = new Map()

// ───────────────────────── Utilidades ─────────────────────────

/** Crea elementos sin innerHTML: los datos de los usuarios nunca se interpretan como HTML. */
function h(tag, props = {}, ...children) {
  const el = document.createElement(tag)
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v === null || v === undefined || v === false) continue
    if (k === 'class') el.className = v
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v)
    else el.setAttribute(k, v === true ? '' : String(v))
  }
  for (const c of children.flat(Infinity)) {
    if (c === null || c === undefined || c === false) continue
    el.append(c instanceof Node ? c : document.createTextNode(String(c)))
  }
  return el
}

const norm = (s) =>
  String(s ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()

/** Importe en texto ("1234.50") → "S/ 1,234.50", sin pasar por números con decimales. */
function money(text, currency = 'PEN') {
  const raw = String(text ?? '0')
  const neg = raw.startsWith('-')
  const [int, dec = ''] = raw.replace('-', '').split('.')
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  const cents = (dec + '00').slice(0, Math.max(2, dec.replace(/0+$/, '').length))
  return `${neg ? '-' : ''}${currency === 'USD' ? 'US$' : 'S/'} ${grouped}.${cents}`
}

const plainNumber = (text) => {
  const [int, dec = ''] = String(text ?? '0').split('.')
  const d = dec.replace(/0+$/, '')
  return d ? `${int}.${d}` : int
}

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'set', 'oct', 'nov', 'dic']
/** Fecha y hora en Lima. */
function dateTime(iso, withTime = false) {
  if (!iso) return '—'
  const opts = { timeZone: 'America/Lima', day: 'numeric', month: 'short', year: 'numeric' }
  if (withTime) Object.assign(opts, { hour: '2-digit', minute: '2-digit' })
  return new Date(iso).toLocaleString('es-PE', opts)
}
/** Fecha sin hora ("2026-12-08") → "8 dic 2026", sin cambios por zona horaria. */
function day(ymd) {
  if (!ymd) return '—'
  const [y, m, d] = String(ymd).slice(0, 10).split('-')
  return `${Number(d)} ${MONTHS[Number(m) - 1]} ${y}`
}

const QUOTE_STATUS = {
  draft: ['Borrador', ''],
  issued: ['Emitida', 'primary'],
  sent: ['Enviada', 'info'],
  accepted: ['Aceptada', 'ok'],
  rejected: ['Rechazada', 'bad'],
  expired: ['Vencida', 'warn'],
}
const SUB_STATUS = {
  trial: ['En prueba', 'info'],
  active: ['Pagado', 'ok'],
  expired: ['Vencido', 'warn'],
  suspended: ['Suspendido', 'bad'],
  cancelled: ['Cancelado', ''],
}
const METHOD = { yape: 'Yape', plin: 'Plin', transfer: 'Transferencia', cash: 'Efectivo', other: 'Otro' }
const TAX_MODE = { excluded: 'Precios sin IGV (se suma)', included: 'Precios con IGV incluido', none: 'Sin IGV' }

const badge = (map, key) => {
  const [label, tone] = map[key] ?? [key, '']
  return h('span', { class: `badge ${tone}` }, label)
}
const effectiveStatus = (s) => (s && (s.status === 'trial' || s.status === 'active') && new Date(s.current_period_end) <= new Date() ? 'expired' : s?.status)

function table(columns, rows, { empty = 'No hay datos.' } = {}) {
  if (!rows.length) return h('p', { class: 'muted' }, empty)
  return h(
    'div',
    { class: 'table-wrap' },
    h(
      'table',
      {},
      h('thead', {}, h('tr', {}, columns.map((c) => h('th', { class: c.num ? 'num' : null, scope: 'col' }, c.label)))),
      h(
        'tbody',
        {},
        rows.map((r) => h('tr', {}, columns.map((c) => h('td', { class: c.num ? 'num' : c.nowrap ? 'nowrap' : null }, c.cell(r))))),
      ),
    ),
  )
}

const info = (pairs) =>
  h(
    'dl',
    {},
    pairs.filter(([, v]) => v !== undefined).map(([k, v]) => [h('dt', {}, k), h('dd', {}, v === '' || v === null ? '—' : v)]),
  )

// ───────────────────────── Índices ─────────────────────────

function index() {
  const by = (rows, key) => new Map(rows.map((r) => [r[key], r]))
  const group = (rows, key) => {
    const m = new Map()
    for (const r of rows) m.set(r[key], [...(m.get(r[key]) ?? []), r])
    return m
  }
  const users = by(data.users, 'id')
  const profiles = by(data.profiles, 'id')
  const plans = by(data.plans, 'code')
  const subs = by(data.subscriptions, 'company_id')
  const membersBy = group(data.members, 'company_id')
  const cats = by(data.categories, 'id')
  const accounts = data.companies.map((c) => {
    const members = (membersBy.get(c.id) ?? []).map((m) => ({ ...m, user: users.get(m.user_id), profile: profiles.get(m.user_id) }))
    const owner = members.find((m) => m.role === 'owner') ?? members[0]
    const sub = subs.get(c.id)
    const ownerName = owner?.profile?.full_name ?? ''
    const ownerEmail = owner?.user?.email ?? ''
    return {
      company: c,
      members,
      ownerName,
      ownerEmail,
      sub,
      status: effectiveStatus(sub),
      planName: plans.get(sub?.plan_code)?.name ?? sub?.plan_code ?? '—',
      name: c.trade_name?.trim() || ownerName || ownerEmail || 'Sin nombre',
    }
  })
  const accountById = new Map(accounts.map((a) => [a.company.id, a]))
  const categoryPath = (id) => {
    const c = cats.get(id)
    if (!c) return ''
    const parent = c.parent_id ? cats.get(c.parent_id) : null
    return parent ? `${parent.name} › ${c.name}` : c.name
  }
  return { accounts, accountById, categoryPath, plans }
}
let idx = null

// ───────────────────────── Pantallas ─────────────────────────

const accountLink = (companyId) => {
  const a = idx.accountById.get(companyId)
  return h('a', { href: `#/cuenta/${companyId}` }, a?.name ?? 'Cuenta')
}

function accountFilter(params, onChange) {
  return h(
    'select',
    { 'aria-label': 'Filtrar por cuenta', onchange: (e) => onChange(e.target.value) },
    h('option', { value: '' }, 'Todas las cuentas'),
    [...idx.accounts].sort((a, b) => a.name.localeCompare(b.name, 'es')).map((a) => h('option', { value: a.company.id, selected: params.cuenta === a.company.id }, a.name)),
  )
}

/** Lista con buscador (y filtro por cuenta si corresponde). */
function listView({ title, intro, rows, text, columns, params, byAccount = true, extraFilter, empty }) {
  const out = h('div')
  const countEl = h('p', { class: 'count', 'aria-live': 'polite' })
  const tableHolder = h('div')
  let q = params.q ?? ''
  let cuenta = params.cuenta ?? ''
  let extra = extraFilter?.initial ?? ''
  const render = () => {
    const words = norm(q).split(/\s+/).filter(Boolean)
    const filtered = rows.filter(
      (r) =>
        (!cuenta || r.company_id === cuenta) &&
        (!extraFilter || !extra || extraFilter.test(r, extra)) &&
        words.every((w) => norm(text(r)).includes(w)),
    )
    countEl.textContent = `${filtered.length} de ${rows.length}`
    tableHolder.replaceChildren(table(columns, filtered, { empty }))
  }
  out.append(
    h('h1', {}, title),
    intro ? h('p', { class: 'muted' }, intro) : null,
    h(
      'div',
      { class: 'tools' },
      h('input', { type: 'search', placeholder: 'Buscar…', 'aria-label': `Buscar en ${title.toLowerCase()}`, value: q, oninput: (e) => ((q = e.target.value), render()) }),
      byAccount ? accountFilter({ cuenta }, (v) => ((cuenta = v), render())) : null,
      extraFilter
        ? h(
            'select',
            { 'aria-label': extraFilter.label, onchange: (e) => ((extra = e.target.value), render()) },
            extraFilter.options.map(([v, l]) => h('option', { value: v }, l)),
          )
        : null,
    ),
    countEl,
    tableHolder,
  )
  render()
  return out
}

function viewAccounts(params) {
  const st = { trial: 0, active: 0, expired: 0, suspended: 0 }
  for (const a of idx.accounts) if (a.status in st) st[a.status]++
  const stat = (n, l) => h('div', { class: 'stat' }, h('b', {}, n), h('span', {}, l))
  const view = listView({
    title: 'Cuentas',
    intro: 'Cada cuenta es un negocio registrado en Cotiza.',
    rows: idx.accounts.map((a) => ({ ...a, company_id: a.company.id })),
    byAccount: false,
    params,
    text: (a) => `${a.name} ${a.company.legal_name} ${a.company.ruc} ${a.ownerName} ${a.ownerEmail}`,
    extraFilter: {
      label: 'Filtrar por estado',
      options: [['', 'Todos los estados'], ...Object.entries(SUB_STATUS).map(([k, [l]]) => [k, l])],
      test: (a, v) => a.status === v,
    },
    columns: [
      { label: 'Negocio', cell: (a) => [h('a', { href: `#/cuenta/${a.company.id}` }, a.name), a.company.ruc ? h('div', { class: 'small' }, `RUC ${a.company.ruc}`) : null] },
      { label: 'Dueño', cell: (a) => [a.ownerName || '—', h('div', { class: 'small' }, a.ownerEmail)] },
      { label: 'Plan', cell: (a) => [badge(SUB_STATUS, a.status), ' ', a.planName] },
      { label: 'Vence', nowrap: true, cell: (a) => dateTime(a.sub?.current_period_end) },
      { label: 'Clientes', num: true, cell: (a) => data.clients.filter((c) => c.company_id === a.company.id).length },
      { label: 'Productos', num: true, cell: (a) => data.products.filter((c) => c.company_id === a.company.id).length },
      { label: 'Cotizaciones', num: true, cell: (a) => data.quotations.filter((c) => c.company_id === a.company.id).length },
      { label: 'Registro', nowrap: true, cell: (a) => dateTime(a.company.created_at) },
    ],
    empty: 'Aún no hay cuentas.',
  })
  view.insertBefore(
    h(
      'div',
      { class: 'stats' },
      stat(idx.accounts.length, 'Cuentas'),
      stat(st.trial, 'En prueba'),
      stat(st.active, 'Pagadas'),
      stat(st.expired, 'Vencidas'),
      stat(st.suspended, 'Suspendidas'),
      stat(data.clients.length, 'Clientes guardados'),
      stat(data.quotations.filter((q) => q.status !== 'draft').length, 'Cotizaciones emitidas'),
    ),
    view.children[2],
  )
  return view
}

const clientColumns = (withAccount) => [
  { label: 'Cliente', cell: (c) => [c.name, c.archived_at ? [' ', h('span', { class: 'badge' }, 'Archivado')] : null] },
  { label: 'Documento', nowrap: true, cell: (c) => (c.document_number ? `${c.document_number.length === 11 ? 'RUC' : 'DNI'} ${c.document_number}` : '—') },
  { label: 'Teléfono', nowrap: true, cell: (c) => c.phone || '—' },
  { label: 'Correo', cell: (c) => c.email || '—' },
  { label: 'Dirección', cell: (c) => c.address || '—' },
  { label: 'Contacto', cell: (c) => c.contact_name || '—' },
  { label: 'Notas', cell: (c) => c.notes || '—' },
  ...(withAccount ? [{ label: 'Cuenta', cell: (c) => accountLink(c.company_id) }] : []),
  { label: 'Creado', nowrap: true, cell: (c) => dateTime(c.created_at) },
]
const clientText = (c) => `${c.name} ${c.document_number} ${c.phone} ${c.email} ${c.address} ${c.contact_name} ${c.notes} ${idx.accountById.get(c.company_id)?.name ?? ''}`

const productColumns = (withAccount) => [
  { label: 'Producto o servicio', cell: (p) => [p.name, p.archived_at ? [' ', h('span', { class: 'badge' }, 'Archivado')] : null, p.description ? h('div', { class: 'small' }, p.description) : null] },
  { label: 'Tipo', cell: (p) => (p.kind === 'service' ? 'Servicio' : 'Producto') },
  { label: 'Código', cell: (p) => p.code || '—' },
  { label: 'Categoría', cell: (p) => idx.categoryPath(p.category_id) || p.category || '—' },
  { label: 'Unidad', cell: (p) => p.unit },
  { label: 'Precio', num: true, cell: (p) => money(p.unit_price_text, p.currency) },
  ...(withAccount ? [{ label: 'Cuenta', cell: (p) => accountLink(p.company_id) }] : []),
]
const productText = (p) => `${p.name} ${p.code} ${p.description} ${idx.categoryPath(p.category_id)} ${p.category ?? ''} ${idx.accountById.get(p.company_id)?.name ?? ''}`

const quoteColumns = (withAccount) => [
  { label: 'Número', nowrap: true, cell: (q) => h('a', { href: `#/cotizacion/${q.id}` }, q.number ?? 'Borrador') },
  { label: 'Cliente', cell: (q) => q.client_name },
  { label: 'Estado', cell: (q) => [badge(QUOTE_STATUS, q.status), q.archived_at ? [' ', h('span', { class: 'badge' }, 'Archivada')] : null] },
  { label: 'Fecha', nowrap: true, cell: (q) => day(q.issue_date) },
  { label: 'Válida hasta', nowrap: true, cell: (q) => day(q.valid_until) },
  { label: 'Total', num: true, cell: (q) => money(q.total_text, q.currency) },
  ...(withAccount ? [{ label: 'Cuenta', cell: (q) => accountLink(q.company_id) }] : []),
]
const quoteText = (q) => `${q.number ?? 'borrador'} ${q.client_name} ${QUOTE_STATUS[q.status]?.[0] ?? ''} ${idx.accountById.get(q.company_id)?.name ?? ''}`
const quoteStatusFilter = {
  label: 'Filtrar por estado',
  options: [['', 'Todos los estados'], ...Object.entries(QUOTE_STATUS).map(([k, [l]]) => [k, l])],
  test: (q, v) => q.status === v,
}

const paymentColumns = (withAccount) => [
  { label: 'Fecha', nowrap: true, cell: (p) => dateTime(p.created_at, true) },
  ...(withAccount ? [{ label: 'Cuenta', cell: (p) => accountLink(p.company_id) }] : []),
  { label: 'Plan', cell: (p) => `${idx.plans.get(p.plan_code)?.name ?? p.plan_code} · ${p.months === 12 ? '1 año' : `${p.months} ${p.months === 1 ? 'mes' : 'meses'}`}` },
  { label: 'Método', cell: (p) => [METHOD[p.method] ?? p.method, p.reference ? h('div', { class: 'small' }, `Operación ${p.reference}`) : null] },
  { label: 'Nota', cell: (p) => p.note || '—' },
  { label: 'Monto', num: true, cell: (p) => money(p.amount_text, p.currency) },
]

function viewAccount(id, tab = 'resumen') {
  const a = idx.accountById.get(id)
  if (!a) return h('div', {}, h('a', { class: 'back', href: '#/cuentas' }, '← Cuentas'), h('p', {}, 'No encontramos esa cuenta.'))
  const c = a.company
  const settings = data.settings.find((s) => s.company_id === id)
  const clients = data.clients.filter((x) => x.company_id === id)
  const products = data.products.filter((x) => x.company_id === id)
  const quotes = data.quotations.filter((x) => x.company_id === id)
  const payments = data.payments.filter((x) => x.company_id === id)
  const tabs = [
    ['resumen', 'Resumen'],
    ['clientes', `Clientes (${clients.length})`],
    ['productos', `Productos (${products.length})`],
    ['cotizaciones', `Cotizaciones (${quotes.length})`],
    ['pagos', `Pagos (${payments.length})`],
  ]
  let body
  if (tab === 'clientes') body = listView({ title: 'Clientes', rows: clients, params: {}, byAccount: false, text: clientText, columns: clientColumns(false), empty: 'Esta cuenta no tiene clientes.' })
  else if (tab === 'productos') body = listView({ title: 'Productos', rows: products, params: {}, byAccount: false, text: productText, columns: productColumns(false), empty: 'Esta cuenta no tiene productos.' })
  else if (tab === 'cotizaciones')
    body = listView({ title: 'Cotizaciones', rows: quotes, params: {}, byAccount: false, text: quoteText, columns: quoteColumns(false), extraFilter: quoteStatusFilter, empty: 'Esta cuenta no tiene cotizaciones.' })
  else if (tab === 'pagos') body = h('div', {}, h('h1', {}, 'Pagos'), table(paymentColumns(false), payments, { empty: 'Sin pagos registrados en el panel de administración.' }))
  else
    body = h(
      'div',
      { class: 'cards' },
      h(
        'section',
        { class: 'card' },
        h('h3', {}, 'Negocio'),
        info([
          ['Nombre comercial', c.trade_name],
          ['Razón social', c.legal_name],
          ['RUC', c.ruc],
          ['Dirección', c.address],
          ['Teléfono', c.phone],
          ['Correo', c.email],
          ['Datos de pago', c.bank_info],
          ['Registro', dateTime(c.created_at, true)],
        ]),
      ),
      h(
        'section',
        { class: 'card' },
        h('h3', {}, 'Plan'),
        info([
          ['Estado', badge(SUB_STATUS, a.status)],
          ['Plan', a.planName],
          ['Desde', dateTime(a.sub?.current_period_start)],
          ['Vence', dateTime(a.sub?.current_period_end)],
        ]),
      ),
      h(
        'section',
        { class: 'card' },
        h('h3', {}, `Personas (${a.members.length})`),
        a.members.map((m) =>
          h(
            'div',
            { style: null },
            info([
              ['Nombre', m.profile?.full_name ?? ''],
              ['Correo', m.user?.email ?? ''],
              ['Rol', m.role === 'owner' ? 'Dueño' : 'Miembro'],
              ['Entra con', (m.user?.providers ?? []).map((p) => (p === 'google' ? 'Google' : p === 'email' ? 'Correo' : p)).join(', ')],
              ['Correo confirmado', m.user?.email_confirmed_at ? 'Sí' : 'No'],
              ['Último ingreso', dateTime(m.user?.last_sign_in_at, true)],
              ['Administrador', m.profile?.is_platform_admin ? 'Sí' : undefined],
            ]),
          ),
        ),
      ),
      settings
        ? h(
            'section',
            { class: 'card' },
            h('h3', {}, 'Configuración de cotizaciones'),
            info([
              ['Moneda', settings.default_currency === 'USD' ? 'Dólares' : 'Soles'],
              ['IGV', `${plainNumber(settings.tax_rate)} % · ${TAX_MODE[settings.tax_mode] ?? settings.tax_mode}`],
              ['Prefijo', settings.number_prefix],
              ['Vigencia', `${settings.validity_days} días`],
              ['Condiciones', settings.default_terms],
              ['Forma de pago', settings.payment_method],
              ['Notas', settings.default_notes],
            ]),
          )
        : null,
    )
  return h(
    'div',
    {},
    h('a', { class: 'back', href: '#/cuentas' }, '← Cuentas'),
    h('h1', {}, a.name),
    h('p', { class: 'muted' }, [a.ownerName, a.ownerEmail].filter(Boolean).join(' · ')),
    h(
      'nav',
      { class: 'tabs', 'aria-label': 'Secciones de la cuenta' },
      tabs.map(([k, l]) => h('a', { href: `#/cuenta/${id}/${k}`, 'aria-current': k === tab ? 'page' : null }, l)),
    ),
    h('div', { style: null }, body),
  )
}

async function viewQuotation(id) {
  const holder = h('div', {}, h('p', { class: 'muted' }, 'Cargando cotización…'))
  ;(async () => {
    try {
      if (!quotationCache.has(id)) quotationCache.set(id, await api(`/api/quotation?id=${encodeURIComponent(id)}`))
      const { quotation: q, items, history } = quotationCache.get(id)
      const a = idx.accountById.get(q.company_id)
      const client = data.clients.find((c) => c.id === q.client_id)
      const cur = q.currency
      holder.replaceChildren(
        h('a', { class: 'back', href: `#/cuenta/${q.company_id}/cotizaciones` }, `← ${a?.name ?? 'Cuenta'}`),
        h('h1', {}, `Cotización ${q.number ?? '(borrador)'}`),
        h('p', {}, badge(QUOTE_STATUS, q.status), q.archived_at ? [' ', h('span', { class: 'badge' }, 'Archivada')] : null),
        h(
          'div',
          { class: 'cards' },
          h(
            'section',
            { class: 'card' },
            h('h3', {}, 'Cliente'),
            info([
              ['Nombre', q.client_name],
              ['Documento', client?.document_number ?? ''],
              ['Teléfono', client?.phone ?? ''],
              ['Correo', client?.email ?? ''],
              ['Dirección', client?.address ?? ''],
            ]),
          ),
          h(
            'section',
            { class: 'card' },
            h('h3', {}, 'Datos'),
            info([
              ['Cuenta', a ? h('a', { href: `#/cuenta/${q.company_id}` }, a.name) : ''],
              ['Fecha', day(q.issue_date)],
              ['Válida hasta', day(q.valid_until)],
              ['Moneda', cur === 'USD' ? 'Dólares' : 'Soles'],
              ['IGV', `${plainNumber(q.tax_rate_text)} % · ${TAX_MODE[q.tax_mode] ?? q.tax_mode}`],
              ['Emitida', q.issued_at ? dateTime(q.issued_at, true) : 'No (borrador)'],
              ['Última edición', dateTime(q.updated_at, true)],
            ]),
          ),
        ),
        h('h2', {}, `Detalle (${items.length})`),
        table(
          [
            { label: '#', num: true, cell: (i) => i.position },
            { label: 'Descripción', cell: (i) => [i.name, i.description ? h('div', { class: 'small' }, i.description) : null] },
            { label: 'Cant.', num: true, cell: (i) => `${plainNumber(i.quantity_text)} ${i.unit}` },
            { label: 'P. unit.', num: true, cell: (i) => money(i.unit_price_text, cur) },
            { label: 'Dscto.', num: true, cell: (i) => (Number(i.line_discount_text) ? `- ${money(i.line_discount_text, cur)}` : '—') },
            { label: 'Importe', num: true, cell: (i) => money(i.line_total_text, cur) },
          ],
          items,
          { empty: 'Sin líneas.' },
        ),
        h(
          'div',
          { class: 'card totals', style: null },
          info([
            ['Suma de líneas', money(q.items_total_text, cur)],
            ...(Number(q.global_discount_text) ? [['Descuento general', `- ${money(q.global_discount_text, cur)}`]] : []),
            ['Subtotal', money(q.subtotal_text, cur)],
            ['IGV', money(q.tax_text, cur)],
            [h('span', { class: 'grand' }, 'Total'), h('span', { class: 'grand' }, money(q.total_text, cur))],
          ]),
        ),
        q.terms || q.payment_method || q.notes
          ? h('section', { class: 'card', style: null }, h('h3', {}, 'Condiciones y notas'), info([['Condiciones', q.terms], ['Forma de pago', q.payment_method], ['Notas', q.notes]]))
          : null,
        h('h2', {}, 'Historial de estados'),
        table(
          [
            { label: 'Fecha', nowrap: true, cell: (x) => dateTime(x.changed_at, true) },
            { label: 'Estado', cell: (x) => badge(QUOTE_STATUS, x.status) },
          ],
          history,
          { empty: 'Sin cambios de estado.' },
        ),
      )
      holder.querySelectorAll('.totals, section.card').forEach((el) => el.classList.add('spaced'))
    } catch (e) {
      holder.replaceChildren(h('div', { class: 'notice bad' }, e.message))
    }
  })()
  return holder
}

// ───────────────────────── Navegación y carga ─────────────────────────

async function api(path) {
  const res = await fetch(path, { headers: { Accept: 'application/json' } })
  const body = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(body.error ?? 'No se pudo cargar la información.')
  return body
}

function setupNotice(message) {
  return h(
    'div',
    { class: 'notice' },
    h('strong', {}, 'Falta conectar el visor con Supabase'),
    h('p', {}, message),
    h(
      'ol',
      {},
      h('li', {}, 'En Supabase abre Project Settings → API Keys.'),
      h('li', {}, 'Copia la llave secreta (secret key o service_role). Nunca la compartas ni la pegues en un chat.'),
      h('li', {}, 'Abre el archivo ', h('code', {}, 'visualize/.env'), ' y pégala después de ', h('code', {}, 'SUPABASE_SECRET_KEY='), '. Guarda el archivo.'),
      h('li', {}, 'Vuelve aquí y presiona «Actualizar».'),
    ),
  )
}

async function route() {
  const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean)
  const [section = 'cuentas', id, tab] = parts
  const navSection = ['cuenta', 'cotizacion'].includes(section) ? (section === 'cuenta' ? 'cuentas' : 'cotizaciones') : section
  for (const a of document.querySelectorAll('#nav a')) a.setAttribute('aria-current', a.dataset.section === navSection ? 'page' : 'false')
  if (!data) return
  let view
  if (section === 'cuenta') view = viewAccount(id, tab)
  else if (section === 'cotizacion') view = await viewQuotation(id)
  else if (section === 'clientes')
    view = listView({ title: 'Clientes', intro: 'Los clientes que guardaron todas las cuentas.', rows: data.clients, params: {}, text: clientText, columns: clientColumns(true) })
  else if (section === 'productos')
    view = listView({ title: 'Productos', intro: 'Productos y servicios de todas las cuentas.', rows: data.products, params: {}, text: productText, columns: productColumns(true) })
  else if (section === 'cotizaciones')
    view = listView({
      title: 'Cotizaciones',
      intro: 'Cotizaciones de todas las cuentas (borradores incluidos).',
      rows: data.quotations,
      params: {},
      text: quoteText,
      columns: quoteColumns(true),
      extraFilter: quoteStatusFilter,
    })
  else if (section === 'pagos')
    view = h('div', {}, h('h1', {}, 'Pagos'), h('p', { class: 'muted' }, 'Pagos registrados en el panel de administración.'), table(paymentColumns(true), data.payments, { empty: 'Aún no hay pagos registrados.' }))
  else view = viewAccounts({})
  app.replaceChildren(view)
  window.scrollTo(0, 0)
}

async function load() {
  app.replaceChildren(h('p', { class: 'muted' }, 'Cargando información de Supabase…'))
  quotationCache.clear()
  try {
    const status = await api('/api/status')
    if (!status.ready) {
      data = null
      app.replaceChildren(setupNotice(status.message))
      foot.textContent = ''
      return
    }
    data = await api('/api/data')
    idx = index()
    foot.textContent = `Proyecto ${status.project} · Datos leídos ${dateTime(data.loadedAt, true)} · Solo lectura: este visor no cambia nada.`
    await route()
  } catch (e) {
    data = null
    app.replaceChildren(h('div', { class: 'notice bad' }, h('strong', {}, 'No se pudo cargar'), h('p', {}, e.message)))
  }
}

window.addEventListener('hashchange', () => void route())
document.getElementById('reload').addEventListener('click', () => void load())
void load()
