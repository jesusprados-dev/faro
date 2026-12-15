import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { Limit, Plan, Snapshot, Turn } from '../types'

const TOOL = 'progreso'
const TOOL_ID = 'mcp__faro__progreso'

const plan = atom({ plugin: 'faro', key: 'plan' } as const, null)
const turns = atom({ plugin: 'faro', key: 'turns' } as const, [])
const lastTokens = atom({ plugin: 'faro', key: 'lastTokens' } as const, null)
const label = atom({ plugin: 'faro', key: 'label' } as const, '')
const isOpen = atom({ plugin: 'faro', key: 'isOpen' } as const, false)
const snapshot = atom({ plugin: 'faro', key: 'snapshot' } as const, null)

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
    compactAt: (n: string) => `Compacta al llegar a ${n}.`,
    plan: 'PLAN',
    session: 'Sesión (5 h)',
    weekly: 'Semanal',
    perMessage: 'TOKENS POR MENSAJE',
    perMessageEmpty: 'Aparece al terminar tu próximo mensaje.',
    tips: 'SUGERENCIAS',
    message: 'Mensaje',
    days: ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'],
    resetToday: (t: string) => `se reinicia a las ${t}`,
    resetOn: (day: string, date: number, t: string) => `se reinicia el ${day} ${date}, ${t}`,
    groups: { system: 'Sistema', tools: 'Herramientas', mcp: 'MCP', skills: 'Skills', memory: 'Memoria', messages: 'Mensajes', other: 'Otros' },
    tipRed: (now: string, lim: string) => `Contexto en ${now}, por encima de ${lim}. Ya es mucho para releer en cada mensaje: cierra con un resumen y sigue en una sesión nueva.`,
    tipAmber: (now: string, lim: string) => `Contexto en ${now}, por encima de ${lim}. Cada mensaje nuevo vuelve a leerlo todo: mejor cerrar con un resumen y seguir en otra sesión.`,
    tipRoomy: (now: string, lim: string, avg: string) => `Vas holgado: ${now}, lejos del aviso de ${lim} (unos ${avg} por mensaje).`,
    tipReach: (avg: string, lim: string, left: number) => `A unos ${avg} por mensaje, llegas al aviso de ${lim} ${left <= 1 ? 'con el próximo mensaje' : `en unos ${left} mensajes`}.`,
    tipBig: (label: string, added: string, times: number) => `«${label}» sumó ${added}, ${times} veces tu media. Suele ser leer archivos o salidas largas: pedir solo la parte necesaria lo evita.`,
    tipMcp: (n: string) => `MCP ocupa ${n} antes de empezar. Desactivar los que no uses lo reduce.`,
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
    compactAt: (n: string) => `Compacts at ${n}.`,
    plan: 'PLAN',
    session: 'Session (5 h)',
    weekly: 'Weekly',
    perMessage: 'TOKENS PER MESSAGE',
    perMessageEmpty: 'Shows up when your next message ends.',
    tips: 'SUGGESTIONS',
    message: 'Message',
    days: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    resetToday: (t: string) => `resets at ${t}`,
    resetOn: (day: string, date: number, t: string) => `resets ${day} ${date}, ${t}`,
    groups: { system: 'System', tools: 'Tools', mcp: 'MCP', skills: 'Skills', memory: 'Memory', messages: 'Messages', other: 'Other' },
    tipRed: (now: string, lim: string) => `Context at ${now}, over ${lim}. That is a lot to reread on every message: wrap up with a summary and go on in a new session.`,
    tipAmber: (now: string, lim: string) => `Context at ${now}, over ${lim}. Every new message rereads all of it: better to wrap up with a summary and go on in another session.`,
    tipRoomy: (now: string, lim: string, avg: string) => `Plenty of room: ${now}, far from the ${lim} warning (about ${avg} per message).`,
    tipReach: (avg: string, lim: string, left: number) => `At about ${avg} per message, you reach the ${lim} warning ${left <= 1 ? 'with the next message' : `in about ${left} messages`}.`,
    tipBig: (label: string, added: string, times: number) => `"${label}" added ${added}, ${times} times your average. That is usually reading files or long outputs: asking only for the part you need avoids it.`,
    tipMcp: (n: string) => `MCP takes ${n} before you start. Turning off the servers you do not use cuts it.`,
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

// Mensajes que no escribe la persona: no empiezan una respuesta nueva, así que no borran el plan.
const NO_PERSONA = new Set(['task-notification', 'peer', 'peer-send-message', 'projects-relay', 'coordinator', 'observer', 'observer-activity', 'auto-continuation', 'plugin'])

function nuevaRonda(): void {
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

// Sugerencias: dependen de los datos de esta sesión y cambian con ella.
function calcularConsejos(snap: Snapshot | null, list: Turn[]): string[] {
  const tips: string[] = []
  const now = snap?.tokens
  const recent = list.slice(-6).filter(t => t.added > 0)
  const avg = recent.length > 0 ? recent.reduce((a, t) => a + t.added, 0) / recent.length : 0
  if (typeof now === 'number') {
    if (now >= AVISO_ROJO_TOKENS) {
      tips.push(L.tipRed(k(now), k(AVISO_ROJO_TOKENS)))
    } else if (now >= AVISO_TOKENS) {
      tips.push(L.tipAmber(k(now), k(AVISO_TOKENS)))
    } else if (recent.length >= 2 && avg > 0) {
      const left = Math.ceil((AVISO_TOKENS - now) / avg)
      tips.push(left > 60
        ? L.tipRoomy(k(now), k(AVISO_TOKENS), k(avg))
        : L.tipReach(k(avg), k(AVISO_TOKENS), left))
    }
  }
  const others = list.filter(t => t !== list.reduce<Turn | null>((a, x) => (!a || x.added > a.added ? x : a), null))
  const avgOthers = others.length > 0 ? others.reduce((a, t) => a + t.added, 0) / others.length : 0
  const big = list.reduce<Turn | null>((a, x) => (!a || x.added > a.added ? x : a), null)
  if (big && list.length >= 3 && big.added >= 15000 && avgOthers > 0 && big.added >= 3 * avgOthers) {
    tips.push(L.tipBig(big.label, k(big.added), Math.round(big.added / avgOthers)))
  }
  if ((snap?.mcpTokens ?? 0) > 15000) {
    tips.push(L.tipMcp(k(snap?.mcpTokens ?? 0)))
  }
  if (tips.length === 0) tips.push(L.tipEmpty)
  return tips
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

  on('prompt.submit', async ($, e, next) => {
    const kind = (e.origin as { kind?: string } | undefined)?.kind ?? ''
    if (!e.isMeta && !e.command && !e.turnId && !NO_PERSONA.has(kind) && e.text.trim()) {
      nuevaRonda()
      const t = e.text.trim().replace(/\s+/g, ' ')
      await update($, label, () => (t.length > 22 ? `${t.slice(0, 22)}…` : t))
      // El plan es de la respuesta anterior: si se quedó a medias (corte, olvido), no se arrastra.
      await update($, plan, () => null)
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
      }
      await update($, snapshot, () => snap)
      const now = u.context.tokens
      if (typeof now === 'number') {
        const before = await read($, lastTokens)
        const name = (await read($, label)) || L.message
        // La primera lectura es la base (lo cargado antes), no lo que añadió un mensaje.
        if (before !== null) {
          const added = Math.max(0, now - before)
          await update($, turns, list => [...list, { label: name, added } as Turn].slice(-12))
        }
        await update($, lastTokens, () => now)
      }
    } catch {
      // Sin datos de uso: la banda sigue con lo último que tenía.
    }
    return r
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey) return next(e)
    const { Box, Text, Button, Progress } = $.ui.resolve(e)
    const terminal = e.surface === 'terminal'
    const p = await read($, plan)
    const snap = await read($, snapshot)
    const open = await read($, isOpen)
    const list = await read($, turns)
    const st = status(snap)

    // Medidor de un nivel (contexto, límites, gasto por mensaje): en la terminal, con caracteres;
    // en VS Code y Desktop, con cajas que ocupan el ancho que tengan.
    const meter = (parts: { value: number; color: string }[], total: number, key: string) => {
      const sum = parts.reduce((a, s) => a + s.value, 0)
      if (terminal) {
        const cells = 24
        const full = Math.round((Math.min(sum, total) / Math.max(1, total)) * cells)
        return (
          <Text key={key}>
            {parts.map((s, i) => {
              const n = Math.round((s.value / Math.max(1, total)) * cells)
              return (
                <Text key={`${key}${i}`} color={s.color}>
                  {'━'.repeat(Math.max(0, n))}
                </Text>
              )
            })}
            <Text dimColor>{'─'.repeat(Math.max(0, cells - full))}</Text>
          </Text>
        )
      }
      return (
        <Box key={key} flexDirection="row" flexGrow={1} height={0.25} minWidth={6} backgroundColor={TRACK} overflow="hidden">
          {parts
            .filter(s => s.value > 0)
            .map((s, i) => (
              // El motor solo acepta porcentajes enteros («12.5%» se rechaza y la banda entera desaparece).
              <Box key={`${key}${i}`} width={`${Math.max(1, Math.min(100, Math.round((s.value / Math.max(1, total)) * 100)))}%`} height={0.25} backgroundColor={s.color} />
            ))}
        </Box>
      )
    }

    const H = (s: string) => (
      <Text size="caption" weight="semibold" dimColor>
        {s}
      </Text>
    )

    // --- Cabecera: tarea y estado ---
    const header = (
      <Box flexDirection="row" alignItems="center" gap={1}>
        {p ? <Text weight="medium" wrap="truncate">{p.title || L.tasks}</Text> : null}
        {p ? (
          <Text dimColor tabular>
            {p.done} / {p.items.length}
          </Text>
        ) : null}
        <Box flexGrow={1} />
        <Text color={st.color}>●</Text>
        <Text dimColor wrap="truncate">{st.text}</Text>
        <Button key="detalle" variant="secondary" dimColor label={open ? L.hide : L.detail} onPress={() => update($, isOpen, v => !v)} />
      </Box>
    )

    // --- Lista de tareas. Con el detalle abierto, solo el paso en curso, para que todo quepa sin scroll ---
    let tasks = null
    if (p) {
      const rows = p.items
        .map((name, i) => ({ name, i, s: i < p.done ? 'done' : i === p.done ? 'now' : 'todo' }))
        .filter(r => !open || r.s === 'now')
      tasks = (
        <Box flexDirection="column" gap={0}>
          <Progress label={p.title || L.tasks} value={p.done} max={Math.max(1, p.items.length)} valueText={L.progress(p.done, p.items.length)} color={ACCENT} />
          {rows.map(r => (
            <Box key={`t${r.i}`} flexDirection="row" gap={1}>
              <Text color={r.s === 'now' ? ACCENT : undefined} dimColor={r.s !== 'now'}>
                {r.s === 'done' ? '✓' : r.s === 'now' ? (e.props.isWorking ? '●' : '○') : '○'}
              </Text>
              <Text dimColor={r.s !== 'now'} wrap="truncate">
                {r.name}
              </Text>
            </Box>
          ))}
        </Box>
      )
    }

    // --- Detalle ---
    let detail = null
    if (open) {
      const groups = grouped(snap?.categories ?? [])
      const usedTotal = groups.reduce((a, c) => a + c.tokens, 0)
      const shown = list.slice(-6)
      const maxTurn = Math.max(1, ...shown.map(x => x.added))
      const biggest = list.reduce<Turn | null>((a, x) => (!a || x.added > a.added ? x : a), null)
      const tips = calcularConsejos(snap, list)

      const contexto = (
        <Box flexDirection="column" gap={0}>
          <Box flexDirection="row" gap={1}>
            {H(L.context)}
            <Box flexGrow={1} />
            <Text size="footnote" dimColor tabular>
              {snap?.tokens ? `${k(snap.tokens)} / ${k(snap.window)} · ${snap.percent ?? 0}%` : L.noData}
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
          {snap?.compactAt ? (
            <Text size="footnote" dimColor>
              {L.compactAt(k(snap.compactAt))}
            </Text>
          ) : null}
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
                <Box width={terminal ? 13 : 9}>
                  <Text size="footnote" color={hot ? ACCENT : undefined} dimColor={!hot} wrap="truncate">
                    {name}
                  </Text>
                </Box>
                {meter([{ value: pct, color: hot ? ACCENT : OK }], 100, `lim${i}`)}
                <Text size="footnote" color={hot ? ACCENT : undefined} dimColor={!hot} tabular>
                  {lim ? `${Math.round(pct)}%` : '—'}
                  {lim?.resetsAt ? ` · ${resetText(lim.resetsAt)}` : ''}
                </Text>
              </Box>
            )
          })}
        </Box>
      )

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
                <Box width={terminal ? 18 : 11}>
                  <Text size="footnote" color={hot ? ACCENT : undefined} dimColor={!hot} wrap="truncate">
                    {x.label}
                  </Text>
                </Box>
                {meter([{ value: x.added, color: hot ? ACCENT : OK }], maxTurn, `m${i}`)}
                <Text size="footnote" color={hot ? ACCENT : undefined} dimColor={!hot} tabular>
                  {k(x.added)}
                </Text>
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

      // Dos columnas donde hay sitio. En VS Code y Desktop `bodyColumns` no mide píxeles, así que allí
      // siempre son dos; en la terminal, solo si caben.
      const wide = !terminal || e.props.bodyColumns >= 100
      detail = wide ? (
        <Box flexDirection="row" gap={3}>
          <Box flexDirection="column" gap={1} width="50%">
            {contexto}
            {planBox}
          </Box>
          <Box flexDirection="column" gap={1} width="50%">
            {mensajes}
            {sugerencias}
          </Box>
        </Box>
      ) : (
        <Box flexDirection="column" gap={1}>
          {contexto}
          {planBox}
          {mensajes}
          {sugerencias}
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
