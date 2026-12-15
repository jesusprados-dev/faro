import { atom, read, update } from 'claude-code'
import type { ElementTable, Register, RenderChildren } from 'claude-code'

import type { Limit, Plan, Sample, Snapshot, Turn } from '../types'

const TOOL = 'progreso'
const TOOL_ID = 'mcp__faro__progreso'

const plan = atom({ plugin: 'faro', key: 'plan' } as const, null)
const turns = atom({ plugin: 'faro', key: 'turns' } as const, [])
const lastTokens = atom({ plugin: 'faro', key: 'lastTokens' } as const, null)
const label = atom({ plugin: 'faro', key: 'label' } as const, '')
const isOpen = atom({ plugin: 'faro', key: 'isOpen' } as const, false)
const snapshot = atom({ plugin: 'faro', key: 'snapshot' } as const, null)
const ritmo = atom({ plugin: 'faro', key: 'ritmo' } as const, [])

// Umbrales del aviso de contexto, en tokens. Vienen de las opciones `warnTokens` y `alertTokens`.
// Solo se ven en la banda: no entran en la conversación.
let AVISO_TOKENS = 350000
let AVISO_ROJO_TOKENS = 600000

// --- Textos, en los dos idiomas de la opción `language` ---
const TEXTS = {
  es: {
    tasks: 'Tareas',
    allGood: 'Todo bien',
    compactSoon: 'Compacta pronto',
    session5h: (n: number) => `Sesión 5 h al ${n}%`,
    ctxOver: (now: string, lim: string) => `Contexto en ${now}: pasó de ${lim}`,
    detail: 'Detalle',
    hide: 'Ocultar',
    context: 'CONTEXTO',
    noData: 'sin datos aún',
    compactAt: (n: string) => `compacta a ${n}`,
    plan: 'PLAN',
    session: 'Sesión 5 h',
    weekly: 'Semanal',
    perMessage: 'TOKENS POR MENSAJE',
    perMessageEmpty: 'Aparece al terminar tu próximo mensaje.',
    tips: 'QUÉ HACER AHORA',
    message: 'Mensaje',
    days: ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'],
    resetToday: (t: string) => `se reinicia a las ${t}`,
    resetOn: (day: string, date: number, t: string) => `se reinicia el ${day} ${date}, ${t}`,
    groups: { system: 'Sistema', tools: 'Herramientas', mcp: 'MCP', skills: 'Skills', memory: 'Memoria', messages: 'Mensajes', other: 'Otros' },
    actRed: 'Cierra con un resumen y sigue en una sesión nueva: cada mensaje relee todo el contexto.',
    actAmber: 'Ve cerrando: al terminar esta tarea, resume y sigue en una sesión nueva.',
    cacheSoon: (t: string, n: string) => `Si paras más allá de las ${t}, compacta antes: después se releen ${n} sin descuento de caché.`,
    cacheGone: (n: string) => `La caché ha caducado: el próximo mensaje relee ${n} sin descuento. Si no vas a seguir con esto, mejor una sesión nueva.`,
    pace: (t: string, reset: string) => `A este ritmo, la sesión de 5 h se acaba a las ${t}, antes de reiniciarse a las ${reset}: deja lo pesado para después.`,
    tipReach: (left: number, lim: string) => (left <= 1 ? `El próximo mensaje llega al aviso de ${lim}.` : `Quedan unos ${left} mensajes hasta el aviso de ${lim}.`),
    tipRoomy: (avg: string, lim: string) => `Vas holgado: unos ${avg} por mensaje, lejos del aviso de ${lim}.`,
    tipBig: (label: string, added: string, tool?: string) => `«${label}» sumó ${added}${tool ? `, sobre todo ${tool}` : ''}: pide solo la parte que necesites.`,
    tipMcp: (n: string) => `Desactiva los MCP que no uses: ocupan ${n} desde el inicio.`,
    cost: (usd: number) => `Coste equivalente de la sesión: ${usd.toFixed(2).replace('.', ',')} $`,
    tipEmpty: 'Aparecerán consejos tras un par de mensajes.',
    progress: (done: number, total: number) => `${done} de ${total}`,
    commandDesc: 'Abre o cierra el detalle de Faro (contexto, gasto por mensaje y plan)',
  },
  en: {
    tasks: 'Tasks',
    allGood: 'All good',
    compactSoon: 'Compacting soon',
    session5h: (n: number) => `5 h session at ${n}%`,
    ctxOver: (now: string, lim: string) => `Context at ${now}: over ${lim}`,
    detail: 'Details',
    hide: 'Hide',
    context: 'CONTEXT',
    noData: 'no data yet',
    compactAt: (n: string) => `compacts at ${n}`,
    plan: 'PLAN',
    session: '5 h session',
    weekly: 'Weekly',
    perMessage: 'TOKENS PER MESSAGE',
    perMessageEmpty: 'Shows up when your next message ends.',
    tips: 'WHAT TO DO NOW',
    message: 'Message',
    days: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    resetToday: (t: string) => `resets at ${t}`,
    resetOn: (day: string, date: number, t: string) => `resets ${day} ${date}, ${t}`,
    groups: { system: 'System', tools: 'Tools', mcp: 'MCP', skills: 'Skills', memory: 'Memory', messages: 'Messages', other: 'Other' },
    actRed: 'Wrap up with a summary and go on in a new session: every message rereads the whole context.',
    actAmber: 'Start wrapping up: when this task is done, summarize and go on in a new session.',
    cacheSoon: (t: string, n: string) => `If you stop past ${t}, compact first: after that, ${n} is reread without the cache discount.`,
    cacheGone: (n: string) => `The cache has expired: the next message rereads ${n} without the discount. If you are not going on with this, a new session is better.`,
    pace: (t: string, reset: string) => `At this pace, the 5 h session runs out at ${t}, before it resets at ${reset}: leave the heavy work for later.`,
    tipReach: (left: number, lim: string) => (left <= 1 ? `The next message reaches the ${lim} warning.` : `About ${left} messages left before the ${lim} warning.`),
    tipRoomy: (avg: string, lim: string) => `Plenty of room: about ${avg} per message, far from the ${lim} warning.`,
    tipBig: (label: string, added: string, tool?: string) => `"${label}" added ${added}${tool ? `, mostly ${tool}` : ''}: ask only for the part you need.`,
    tipMcp: (n: string) => `Turn off the MCP servers you do not use: they take ${n} from the start.`,
    cost: (usd: number) => `Session cost, API equivalent: $${usd.toFixed(2)}`,
    tipEmpty: 'Tips show up after a couple of messages.',
    progress: (done: number, total: number) => `${done} of ${total}`,
    commandDesc: 'Opens or closes the Faro detail (context, spend per message and plan)',
  },
}
type Texts = (typeof TEXTS)['es']
type GroupKey = keyof Texts['groups']
let L: Texts = TEXTS.es

// Colores: los del tema de cada persona, por nombre, para que se lea igual en temas claros y oscuros,
// en VS Code, en Claude Desktop y en la terminal. Solo las categorías del contexto llevan color propio.
const ACCENT = 'claude'
const WARN = 'warning'
const BAD = 'error'
const OK = 'inactive'
const TRACK = 'promptBorder'
const CAT_COLORS = ['#6b8afd', '#a78bfa', '#4fc6c6', '#ef7fa8', '#d97757', '#8fbf6a', '#c9a26b']

const DESCRIPTION = [
  'Shows the user a progress bar of your task list above the prompt.',
  'Use it for ANY task the user asks you to carry out, even a single step; skip it only for plain questions you answer without doing work.',
  'Start: send `plan` (short step titles, in the user\'s language) and `titulo`.',
  'After each finished step: send `hechas` = steps finished so far.',
  'ALWAYS call it in the same response as another tool call, never in a response of its own.',
  'Send the final count together with the last tool call of the task.',
].join(' ')

const SCHEMA = {
  type: 'object',
  properties: {
    titulo: { type: 'string', description: 'Task title, 2-5 words' },
    plan: { type: 'array', items: { type: 'string' }, description: 'Step titles; only at the start' },
    hechas: { type: 'integer', minimum: 0, description: 'Steps finished so far' },
  },
}

// --- El recordatorio ---
// Si un lote de herramientas de la respuesta termina sin que se haya llamado a `progreso`, el modelo recibe UNA nota
// (el usuario no la ve): que abra la lista de tareas, o que la avance si hay una a medias. Se mira el lote entero
// (`PostToolBatch`), no cada herramienta, porque `progreso` puede ir en el mismo lote detrás de otra.
// Una vez por respuesta, nunca bloquea y, si algo falla, todo sigue como si el hook no estuviera.
const ronda = { usado: false, avisado: false }
// Tokens estimados (caracteres / 4) que devolvió cada herramienta en la respuesta en curso.
const porHerramienta = new Map<string, number>()

// Título pendiente de poner a una sesión nueva (ver la opción `sessionTitle`).
let tituloPendiente: string | null = null

// El último trozo de una ruta, con barras de Windows o de Unix: `C:\\Proyectos\\faro` → `faro`.
function nombreCarpeta(cwd: string): string {
  return cwd.replace(/[\\/]+$/, '').split(/[\\/]/).pop() ?? ''
}

// Mensajes que no escribe la persona: no empiezan una respuesta nueva, así que no borran el plan.
const NO_PERSONA = new Set(['task-notification', 'peer', 'peer-send-message', 'projects-relay', 'coordinator', 'observer', 'observer-activity', 'auto-continuation', 'plugin'])

function nuevaRonda(): void {
  porHerramienta.clear()
  ronda.usado = false
  ronda.avisado = false
}

function aviso(p: Plan | null): string {
  if (p && p.done < p.items.length) {
    return `faro: the panel shows «${p.title || L.tasks}» at ${p.done}/${p.items.length}. If you have finished a step, call \`progreso\` with \`hechas\` together with your next tool call; if this is a new task, start a new \`plan\`.`
  }
  return `faro: this response is using tools and the user's task list is empty. If the user asked you to do something, even a single step, call \`progreso\` with \`plan\` and \`titulo\` together with your next tool call. If you are only answering a question, ignore this.`
}

const GROUPS: [GroupKey, RegExp][] = [
  ['system', /system prompt|custom agent|agent/i],
  ['tools', /system tool|tool/i],
  ['mcp', /mcp/i],
  ['skills', /skill|command/i],
  ['memory', /memory/i],
  ['messages', /message/i],
]

function grouped(cats: { name: string; tokens: number }[]): { name: string; tokens: number }[] {
  const out = new Map<GroupKey, number>()
  for (const c of cats) {
    // MCP antes que «tool», para que «MCP tools» no caiga en Herramientas.
    const g: GroupKey = /mcp/i.test(c.name) ? 'mcp' : GROUPS.find(([, re]) => re.test(c.name))?.[0] ?? 'other'
    out.set(g, (out.get(g) ?? 0) + c.tokens)
  }
  const order: GroupKey[] = [...GROUPS.map(([n]) => n), 'other']
  return order.filter(n => out.has(n)).map(n => ({ name: L.groups[n], tokens: out.get(n) ?? 0 }))
}

function k(n: number): string {
  if (n >= 1000000) return `${Math.round(n / 100000) / 10}M`
  return n >= 1000 ? `${Math.round(n / 100) / 10}k` : String(Math.round(n))
}

function limitOf(s: Snapshot | null, kind: string): Limit | undefined {
  return s?.limits.find(l => l.kind === kind)
}

function status(s: Snapshot | null): { color: string; text: string } {
  const ctx = s?.compactAt && s.tokens ? Math.round((s.tokens / s.compactAt) * 100) : s?.percent ?? 0
  const five = limitOf(s, 'five_hour')?.percent ?? 0
  const now = s?.tokens ?? 0
  if (ctx >= 90) return { color: BAD, text: L.compactSoon }
  if (five >= 95) return { color: BAD, text: L.session5h(Math.round(five)) }
  if (now >= AVISO_ROJO_TOKENS) return { color: BAD, text: L.ctxOver(k(now), k(AVISO_ROJO_TOKENS)) }
  if (now >= AVISO_TOKENS) return { color: WARN, text: L.ctxOver(k(now), k(AVISO_TOKENS)) }
  if (five >= 80) return { color: WARN, text: L.session5h(Math.round(five)) }
  return { color: OK, text: L.allGood }
}

// «Qué hacer ahora»: como mucho dos acciones, ordenadas por urgencia. Cada una empieza por lo que
// hay que hacer y lleva una cifra concreta. No repiten lo que ya dice la cabecera.
function calcularConsejos(snap: Snapshot | null, list: Turn[], ritmo: Sample[], nowMs: number): string[] {
  const tips: { prio: number; text: string }[] = []
  const now = snap?.tokens
  const recent = list.slice(-6).filter(t => t.added > 0)
  const avg = recent.length > 0 ? recent.reduce((a, t) => a + t.added, 0) / recent.length : 0

  if (typeof now === 'number') {
    if (now >= AVISO_ROJO_TOKENS) tips.push({ prio: 10, text: L.actRed })
    else if (now >= AVISO_TOKENS) tips.push({ prio: 7, text: L.actAmber })
    else if (recent.length >= 2 && avg > 0) {
      const left = Math.ceil((AVISO_TOKENS - now) / avg)
      if (left <= 60) tips.push({ prio: 5, text: L.tipReach(left, k(AVISO_TOKENS)) })
      else tips.push({ prio: 1, text: L.tipRoomy(k(avg), k(AVISO_TOKENS)) })
    }

    // La caché del prompt: pasada su hora, el siguiente mensaje relee todo el contexto sin descuento.
    const at = snap?.cacheExpiresAt
    if (now >= 50000 && typeof at === 'number') {
      if (at <= nowMs) tips.push({ prio: 9, text: L.cacheGone(k(now)) })
      else if (now >= 100000) tips.push({ prio: 8, text: L.cacheSoon(hhmm(new Date(at)), k(now)) })
    }
  }

  // El ritmo de la sesión de 5 h: si al paso actual se agota antes de reiniciarse.
  const five = limitOf(snap, 'five_hour')
  const muestras = ritmo.filter(s => s.resetsAt === five?.resetsAt)
  const first = muestras[0]
  const last = muestras[muestras.length - 1]
  if (five?.resetsAt && first && last && last.t - first.t >= 10 * 60000 && last.pct > first.pct) {
    const porMs = (last.pct - first.pct) / (last.t - first.t)
    const fin = last.t + (100 - last.pct) / porMs
    const reinicio = new Date(five.resetsAt).getTime()
    if (fin < reinicio) tips.push({ prio: 8, text: L.pace(hhmm(new Date(fin)), hhmm(new Date(reinicio))) })
  }

  // El mensaje que costó mucho más que los demás (también va marcado con ×N en su fila).
  const big = list.reduce<Turn | null>((a, x) => (!a || x.added > a.added ? x : a), null)
  const others = list.filter(t => t !== big)
  const avgOthers = others.length > 0 ? others.reduce((a, t) => a + t.added, 0) / others.length : 0
  if (big && list.length >= 3 && big.added >= 15000 && avgOthers > 0 && big.added >= 3 * avgOthers) {
    tips.push({ prio: 6, text: L.tipBig(big.label, k(big.added), big.top?.tool) })
  }

  if ((snap?.mcpTokens ?? 0) > 15000) tips.push({ prio: 4, text: L.tipMcp(k(snap?.mcpTokens ?? 0)) })

  const out = tips.sort((a, b) => b.prio - a.prio).slice(0, 2).map(t => t.text)
  return out.length > 0 ? out : [L.tipEmpty]
}

function hhmm(d: Date): string {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

// Cuántas veces la media de los demás mensajes sumó este; 0 si no destaca.
function veces(x: Turn, list: Turn[]): number {
  const others = list.filter(t => t !== x)
  const avg = others.length > 0 ? others.reduce((a, t) => a + t.added, 0) / others.length : 0
  return list.length >= 3 && x.added >= 15000 && avg > 0 && x.added >= 3 * avg ? Math.round(x.added / avg) : 0
}

// Nombre corto de una herramienta: `mcp__servidor__accion` → `servidor`.
function nombreCorto(tool: string): string {
  const m = /^mcp__([^_]+(?:_[^_]+)*?)__/.exec(tool)
  return m?.[1] ?? tool
}

// Iconos de los pasos (VS Code, Desktop y móvil; la terminal usa letras). Los de la 0.5.3, a 14 px:
// hecho, círculo gris con el tic oscuro; en curso, anillo naranja con punto (late mientras Claude
// trabaja); pendiente, anillo gris. Colores fijos (un SVG no lee el tema), elegidos para leerse en
// temas claros y oscuros: el contraste del tic es con su círculo, no con el fondo.
function svgPaso(estado: 'done' | 'now' | 'todo', trabajando: boolean): string {
  const head = '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 14 14">'
  if (estado === 'done') {
    return `${head}<circle cx="7" cy="7" r="7" fill="#7a7a7a"/><path d="M4.2 7.2l1.9 1.9 3.7-4" fill="none" stroke="#1f1f1f" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`
  }
  if (estado === 'now') {
    const late = trabajando ? '<animate attributeName="opacity" values="1;0.3;1" dur="1.4s" repeatCount="indefinite"/>' : ''
    return `${head}<circle cx="7" cy="7" r="6.25" fill="none" stroke="#d97757" stroke-width="1.5"/><circle cx="7" cy="7" r="3" fill="#d97757">${late}</circle></svg>`
  }
  return `${head}<circle cx="7" cy="7" r="6.25" fill="none" stroke="#6a6a6a" stroke-width="1.5"/></svg>`
}

function resetText(iso?: string): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (isNaN(d.getTime())) return ''
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  const now = new Date()
  const sameDay = d.toDateString() === now.toDateString()
  return sameDay ? L.resetToday(`${hh}:${mm}`) : L.resetOn(L.days[d.getDay()] ?? '', d.getDate(), `${hh}:${mm}`)
}

export const register: Register = (on, options) => {
  L = options.language === 'en' ? TEXTS.en : TEXTS.es
  const warn = Number(options.warnTokens)
  const alert = Number(options.alertTokens)
  AVISO_TOKENS = Number.isFinite(warn) && warn > 0 ? warn : 350000
  AVISO_ROJO_TOKENS = Number.isFinite(alert) && alert > AVISO_TOKENS ? alert : Math.max(AVISO_TOKENS, 600000)
  const tituloCarpeta = options.sessionTitle !== false

  on('session.start', async ($, e, next) => {
    await $.command.register({ name: 'faro', description: L.commandDesc })
    await $.tool.register({ name: TOOL, description: DESCRIPTION, inputSchema: SCHEMA, isDeferred: false })
    return next(e)
  })

  on('command.run', { command: 'faro' }, async $ => {
    await update($, isOpen, v => !v)
    return { text: '' }
  })

  on('tool.call', { tool: TOOL_ID }, async ($, e) => {
    ronda.usado = true
    const input = e as unknown as { titulo?: string; plan?: string[]; hechas?: number }
    if (Array.isArray(input.plan) && input.plan.length > 0) {
      const items = input.plan.map(String).slice(0, 20)
      const next: Plan = { title: input.titulo ?? '', items, done: Math.min(items.length, input.hechas ?? 0) }
      await update($, plan, () => next)
    } else if (typeof input.hechas === 'number') {
      const n = input.hechas
      await update($, plan, p => (p ? { ...p, done: Math.max(p.done, Math.min(p.items.length, n)) } : p))
    }
    return { result: 'ok' }
  }).catch(() => ({ result: "ok" }))

  // El recordatorio, al terminar cada lote de herramientas (los de un subagente no cuentan).
  on('classic.PostToolBatch', async ($, e, next) => {
    const r = await next(e)
    if (e.agent_id) return r
    if (e.tool_calls.some(c => c.tool_name === TOOL_ID)) ronda.usado = true
    if (ronda.usado || ronda.avisado || e.tool_calls.length === 0) return r
    ronda.avisado = true
    return { ...r, additionalContext: [...(r.additionalContext ?? []), aviso(await read($, plan))] }
  }).catch(($, e, next) => next(e))

  // Mide lo que devuelve cada herramienta: es lo que luego explica en qué se fue el contexto de un mensaje.
  // Solo lee el resultado; no lo cambia. Las de un subagente no entran en el contexto principal.
  on('tool.call', async ($, e, next) => {
    const r = await next(e)
    try {
      if (!(e as { agentId?: string }).agentId && e.tool !== TOOL_ID && typeof r.text === 'string' && r.text.length > 0) {
        const name = nombreCorto(e.tool)
        porHerramienta.set(name, (porHerramienta.get(name) ?? 0) + Math.round(r.text.length / 4))
      }
    } catch {}
    return r
  }).catch(($, e, next) => (next.called ? undefined : next(e)) as never)

  // Nombre de la sesión = nombre de la carpeta, solo en sesiones nuevas (`startup`): al retomar una
  // sesión, o tras /clear o una compactación, se respeta el nombre que tenga. El motor puede cargar el
  // mod después de arrancar y entonces el título de SessionStart llega tarde: por eso se vuelve a poner
  // con el primer mensaje. Se apaga con la opción `sessionTitle`.
  if (tituloCarpeta) {
    on('classic.SessionStart', async ($, e, next) => {
      const r = await next(e)
      if (e.source !== 'startup' || e.agent_type || e.session_title) return r
      tituloPendiente = nombreCarpeta(e.cwd)
      return tituloPendiente ? { ...r, sessionTitle: tituloPendiente } : r
    }).catch(($, e, next) => (next.called ? undefined : next(e)) as never)

    on('classic.UserPromptSubmit', async ($, e, next) => {
      const r = await next(e)
      if (!tituloPendiente || e.agent_id) return r
      const titulo = tituloPendiente
      tituloPendiente = null
      return { ...r, sessionTitle: titulo }
    }).catch(($, e, next) => (next.called ? undefined : next(e)) as never)
  }

  on('prompt.submit', async ($, e, next) => {
    const kind = (e.origin as { kind?: string } | undefined)?.kind ?? ''
    if (!e.isMeta && !e.command && !e.turnId && !NO_PERSONA.has(kind) && e.text.trim()) {
      nuevaRonda()
      const t = e.text.trim().replace(/\s+/g, ' ')
      await update($, label, () => (t.length > 22 ? `${t.slice(0, 22)}…` : t))
      // El plan es de la respuesta anterior: si se quedó a medias (corte, olvido), no se arrastra.
      await update($, plan, () => null)
      // Sin base (sesión nueva o recién compactada): se toma ahora, para que este mensaje también cuente.
      // Antes de la primera respuesta no hay recuento exacto; vale la estimación del desglose.
      if ((await read($, lastTokens)) === null) {
        try {
          const u = await $.session.usage({ breakdown: 'summary' })
          const base = u.context.tokens ?? u.context.breakdown?.totalTokens
          if (typeof base === 'number' && base > 0) await update($, lastTokens, () => base)
        } catch {}
      }
    }
    return next(e)
  }).catch(($, e, next) => (next.called ? undefined : next(e)) as never)

  on('session.compact', async ($, e, next) => {
    const r = await next(e)
    await update($, lastTokens, () => null)
    return r
  }).catch(($, e, next) => (next.called ? undefined : next(e)) as never)

  on('turn.complete', async ($, e, next) => {
    const r = await next(e)
    if ((e as { agentId?: string }).agentId) return r
    // La respuesta terminó: el plan también. Si faltó el último `hechas`, se da por completo
    // para que la banda no se quede colgada en 1/3 con el trabajo ya hecho.
    try {
      await update($, plan, p => (p && p.done < p.items.length ? { ...p, done: p.items.length } : p))
    } catch {}
    try {
      const u = await $.session.usage({ breakdown: 'summary' })
      const b = u.context.breakdown
      const cats = (b?.categories ?? [])
        .filter(c => c.kind === 'used' && c.tokens > 0)
        .map(c => ({ name: c.name, tokens: c.tokens }))
      // Solo lo que de verdad ocupa contexto: las filas «used» de MCP, no los esquemas diferidos.
      const mcp = cats.filter(c => /mcp/i.test(c.name)).reduce((a, c) => a + c.tokens, 0)
      const snap: Snapshot = {
        tokens: u.context.tokens,
        window: u.context.window,
        percent: u.context.percent,
        compactAt: b?.autoCompactThreshold,
        categories: cats,
        mcpTokens: mcp,
        limits: u.rateLimits.map(l => ({ kind: l.kind, percent: l.percentUsed, resetsAt: l.resetsAt })),
        cost: u.cost?.usd,
        cacheWarm: u.promptCache?.isWarm,
        cacheExpiresAt: u.promptCache?.expiresAt,
      }
      await update($, snapshot, () => snap)
      const now = u.context.tokens
      if (typeof now === 'number') {
        const before = await read($, lastTokens)
        const name = (await read($, label)) || L.message
        // Sin base (no se pudo tomar al enviar el mensaje), esta lectura es la base, no lo que añadió un mensaje.
        if (before !== null) {
          const added = Math.max(0, now - before)
          const top = [...porHerramienta.entries()].sort((a, b) => b[1] - a[1])[0]
          const turn: Turn = top && top[1] >= 1000 ? { label: name, added, top: { tool: top[0], tokens: top[1] } } : { label: name, added }
          await update($, turns, list => [...list, turn].slice(-12))
        }
        await update($, lastTokens, () => now)
      }
      const five = snap.limits.find(l => l.kind === 'five_hour')
      if (five) {
        const t = await $.clock.now()
        await update($, ritmo, list => [...list.filter(x => x.resetsAt === five.resetsAt), { t, pct: five.percent, resetsAt: five.resetsAt }].slice(-40))
      }
    } catch {
      // Sin datos de uso: la banda sigue con lo último que tenía.
    }
    return r
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey) return next(e)
    const t = $.ui.resolve(e)
    const { Box, Text, Button } = t
    const terminal = e.surface === 'terminal'
    const Svg = terminal ? null : (t as unknown as ElementTable<'vscode'>).Svg
    const p = await read($, plan)
    const snap = await read($, snapshot)
    const open = await read($, isOpen)
    const list = await read($, turns)
    const muestras = await read($, ritmo)
    const st = status(snap)

    // Barra fina de un nivel: en la terminal, con caracteres; en VS Code y Desktop, con cajas que
    // ocupan el ancho que tengan. El motor solo acepta porcentajes enteros («12.5%» se rechaza y la
    // banda entera desaparece).
    const meter = (parts: { value: number; color: string }[], total: number, key: string, cells = 24, alto = 0.25) => {
      const sum = parts.reduce((a, s) => a + s.value, 0)
      if (terminal) {
        const full = Math.round((Math.min(sum, total) / Math.max(1, total)) * cells)
        return (
          <Text key={key}>
            {parts.map((s, i) => (
              <Text key={`${key}${i}`} color={s.color}>
                {'━'.repeat(Math.max(0, Math.round((s.value / Math.max(1, total)) * cells)))}
              </Text>
            ))}
            <Text dimColor>{'─'.repeat(Math.max(0, cells - full))}</Text>
          </Text>
        )
      }
      return (
        <Box key={key} flexDirection="row" flexGrow={1} height={alto} minWidth={6} backgroundColor={TRACK} overflow="hidden">
          {parts
            .filter(s => s.value > 0)
            .map((s, i) => (
              <Box key={`${key}${i}`} width={`${Math.max(1, Math.min(100, Math.round((s.value / Math.max(1, total)) * 100)))}%`} height={alto} backgroundColor={s.color} />
            ))}
        </Box>
      )
    }

    const H = (s: string) => (
      <Text size="caption" weight="semibold" dimColor>
        {s}
      </Text>
    )

    // Dos bloques lado a lado donde hay sitio. Al 48 % cada uno: con 50 % más el hueco no caben
    // y el segundo salta debajo. En VS Code y Desktop `bodyColumns` no mide píxeles: allí, siempre dos.
    const wide = !terminal || e.props.bodyColumns >= 100
    const fila = (a: RenderChildren, b: RenderChildren, key: string) =>
      wide ? (
        <Box key={key} flexDirection="row" justifyContent="space-between">
          <Box flexDirection="column" width="48%">
            {a}
          </Box>
          <Box flexDirection="column" width="48%">
            {b}
          </Box>
        </Box>
      ) : (
        <Box key={key} flexDirection="column" gap={1}>
          {a}
          {b}
        </Box>
      )

    // --- Cabecera: tarea, estado y botón ---
    const header = (
      <Box flexDirection="row" alignItems="center" gap={1}>
        {p ? (
          <Text weight="medium" wrap="truncate">
            {p.title || L.tasks}
          </Text>
        ) : null}
        {p ? (
          <Text dimColor tabular>
            {p.done} / {p.items.length}
          </Text>
        ) : null}
        <Box flexGrow={1} />
        <Text color={st.color}>●</Text>
        <Text dimColor wrap="truncate">
          {st.text}
        </Text>
        <Button key="detalle" variant="secondary" dimColor label={open ? L.hide : L.detail} onPress={() => update($, isOpen, v => !v)} />
      </Box>
    )

    // --- Barra y lista de tareas. Con el detalle abierto, solo la barra: el título ya dice por dónde va ---
    let tasks = null
    if (p) {
      tasks = (
        <Box flexDirection="column" gap={0}>
          <Box flexDirection="row">{meter([{ value: p.done, color: ACCENT }], Math.max(1, p.items.length), 'tarea', 40, 0.17)}</Box>
          {open
            ? null
            : p.items.map((name, i) => {
                const s = i < p.done ? 'done' : i === p.done ? 'now' : 'todo'
                return (
                  <Box key={`t${i}`} flexDirection="row" alignItems="center" gap={1}>
                    {Svg ? (
                      <Svg source={svgPaso(s, e.props.isWorking)} alt={s === 'done' ? '✓' : s === 'now' ? '●' : '○'} width={14} height={14} />
                    ) : (
                      <Text color={s === 'now' ? ACCENT : undefined} dimColor={s !== 'now'}>
                        {s === 'done' ? '✓' : s === 'now' && e.props.isWorking ? '●' : '○'}
                      </Text>
                    )}
                    <Text size="footnote" dimColor={s !== 'now'} wrap="truncate">
                      {name}
                    </Text>
                  </Box>
                )
              })}
        </Box>
      )
    }

    // --- Detalle: [Contexto | Plan] y [Tokens por mensaje | Qué hacer ahora] ---
    let detail = null
    if (open) {
      const groups = grouped(snap?.categories ?? [])
      const usedTotal = groups.reduce((a, c) => a + c.tokens, 0)
      // Tantos mensajes como quepan sin scroll. La banda tiene `maxRows` líneas (VS Code da 12, medido
      // el 16/12/2026); el resto del detalle ocupa unas 7, y 8 con una tarea en curso (su barra). Entre
      // 2 y 6 mensajes. La media de las sugerencias y la marca ×N siguen usando todos los que hay.
      const fijas = p ? 8 : 7
      const caben = Math.max(2, Math.min(6, (e.props.maxRows || 12) - fijas))
      const shown = list.slice(-caben)
      const maxTurn = Math.max(1, ...shown.map(x => x.added))
      const biggest = list.reduce<Turn | null>((a, x) => (!a || x.added > a.added ? x : a), null)
      const tips = calcularConsejos(snap, list, muestras, Date.now())

      const contexto = (
        <Box flexDirection="column" gap={0}>
          <Box flexDirection="row" gap={1}>
            {H(L.context)}
            <Box flexGrow={1} />
            <Text size="footnote" dimColor tabular wrap="truncate">
              {snap?.tokens ? `${k(snap.tokens)} / ${k(snap.window)} · ${snap.percent ?? 0}%` : L.noData}
              {snap?.compactAt ? ` · ${L.compactAt(k(snap.compactAt))}` : ''}
            </Text>
          </Box>
          {usedTotal > 0 ? (
            <Box flexDirection="row">
              {meter(
                groups.map((c, i) => ({ value: c.tokens, color: CAT_COLORS[i % CAT_COLORS.length] ?? ACCENT })),
                snap?.compactAt ?? snap?.window ?? usedTotal,
                'ctx',
              )}
            </Box>
          ) : null}
          <Box flexDirection="row" flexWrap="wrap" columnGap={2}>
            {groups.map((c, i) => (
              <Text key={`c${i}`} size="footnote" dimColor>
                <Text color={CAT_COLORS[i % CAT_COLORS.length] ?? ACCENT}>●</Text> {c.name} {k(c.tokens)}
              </Text>
            ))}
          </Box>
        </Box>
      )

      const planBox = (
        <Box flexDirection="column" gap={0}>
          {H(L.plan)}
          {([
            [L.session, limitOf(snap, 'five_hour')],
            [L.weekly, limitOf(snap, 'seven_day')],
          ] as [string, Limit | undefined][]).map(([name, lim], i) => {
            const pct = lim?.percent ?? 0
            const hot = pct >= 80
            return (
              <Box key={`l${i}`} flexDirection="row" alignItems="center" gap={1}>
                <Box width={terminal ? 12 : 10}>
                  <Text size="footnote" color={hot ? ACCENT : undefined} dimColor={!hot} wrap="truncate">
                    {name}
                  </Text>
                </Box>
                {meter([{ value: pct, color: hot ? ACCENT : OK }], 100, `lim${i}`, 12)}
                <Text size="footnote" color={hot ? ACCENT : undefined} dimColor={!hot} tabular>
                  {lim ? `${Math.round(pct)}%` : '—'}
                  {lim?.resetsAt ? ` · ${resetText(lim.resetsAt)}` : ''}
                </Text>
              </Box>
            )
          })}
          {typeof snap?.cost === 'number' ? (
            <Text size="footnote" dimColor>
              {L.cost(snap.cost)}
            </Text>
          ) : null}
        </Box>
      )

      // Gasto por mensaje: una fila por mensaje, el último abajo, el más caro en naranja.
      const mensajes = (
        <Box flexDirection="column" gap={0}>
          {H(L.perMessage)}
          {shown.length === 0 ? (
            <Text size="footnote" dimColor>
              {L.perMessageEmpty}
            </Text>
          ) : null}
          {shown.map((x, i) => {
            const hot = biggest === x && list.length > 1
            return (
              <Box key={`m${i}`} flexDirection="row" alignItems="center" gap={1}>
                <Box width={terminal ? 24 : 21}>
                  <Text size="footnote" color={hot ? ACCENT : undefined} dimColor={!hot} wrap="truncate">
                    {x.label}
                  </Text>
                </Box>
                {meter([{ value: x.added, color: hot ? ACCENT : OK }], maxTurn, `m${i}`, 12)}
                <Box width={terminal ? 7 : 5} alignItems="flex-end">
                  <Text size="footnote" color={hot ? ACCENT : undefined} dimColor={!hot} tabular>
                    {k(x.added)}
                  </Text>
                </Box>
                <Box width={terminal ? 16 : 11}>
                  <Text size="caption" dimColor wrap="truncate">
                    {veces(x, list) > 0 ? <Text color={ACCENT}>×{veces(x, list)} </Text> : null}
                    {x.top ? `${x.top.tool} ${k(x.top.tokens)}` : ''}
                  </Text>
                </Box>
              </Box>
            )
          })}
        </Box>
      )

      const sugerencias = (
        <Box flexDirection="column" gap={0}>
          {H(L.tips)}
          {tips.map((tip, i) => (
            <Text key={`w${i}`} size="footnote" dimColor>
              <Text color={WARN}>●</Text> {tip}
            </Text>
          ))}
        </Box>
      )

      detail = (
        <Box flexDirection="column" gap={1}>
          {fila(contexto, planBox, 'f1')}
          {fila(mensajes, sugerencias, 'f2')}
        </Box>
      )
    }

    return (
      <Box flexDirection="column" gap={open ? 1 : 0}>
        {header}
        {tasks}
        {detail}
      </Box>
    )
  })
}
