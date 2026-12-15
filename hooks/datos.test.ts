import { expect, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'
import type { On } from 'claude-code'

// El detalle con datos de verdad: barras de contexto, de límites y de gasto por mensaje.
// Sin datos, las barras salen vacías y un ancho que el motor rechaza pasa sin verse
// (así se escapó «12.34%», 15/12/2026: el motor solo acepta porcentajes enteros).

let tokens = 120000
let lectura = 400

function motor(on: On) {
  on('command.register', () => ({ value: { command: 'faro' } }))
  on('tool.register', (_, e) => ({ value: { tool: `mcp__faro__${e.name}` } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('prompt.submit', (_, e) => ({ text: e.text }))
  // Un Read que devuelve ~30k tokens (120.000 caracteres) en el mensaje caro.
  on('tool.call', () => ({ result: 'hecho', text: 'x'.repeat(lectura) }) as never)
  on('turn.complete', (_, e) => ({ text: e.answer }))
  on('session.usage', () => ({
    value: {
      context: {
        tokens,
        window: 1000000,
        percent: Math.round(tokens / 10000),
        breakdown: {
          autoCompactThreshold: 967000,
          categories: [
            { name: 'System prompt', tokens: 4123, kind: 'used' },
            { name: 'System tools', tokens: 16234, kind: 'used' },
            { name: 'MCP tools', tokens: 10811, kind: 'used' },
            { name: 'Messages', tokens: tokens - 31168, kind: 'used' },
          ],
        },
      },
      cost: { usd: 1.234 },
      promptCache: { isWarm: false, ttl: '1h', expiresAt: Date.now() - 60000 },
      rateLimits: [
        { kind: 'five_hour', percentUsed: 34.37, resetsAt: new Date(Date.now() + 3600000).toISOString() },
        { kind: 'seven_day', percentUsed: 39.81, resetsAt: new Date(Date.now() + 86400000 * 2).toISOString() },
      ],
    },
  }) as never)
}

const FIN = { answer: 'hecho', durationMs: 1000, isAborted: false, turnId: 't1', reason: 'answer' } as const
const PERSONA = { wait: false, origin: { kind: 'composer' } } as const

for (const surface of ['vscode', 'desktop', 'terminal'] as const) {
  test(`${surface}: el detalle con datos se dibuja`, async ($, on) => {
    tokens = 120000
    lectura = 400
    motor(on)
    await $.session.start({ cwd: '/', surface, isInteractive: true })
    await $.prompt.submit({ text: 'primer mensaje', ...PERSONA })
    await $.turn.complete(FIN)
    tokens = 133333
    await $.prompt.submit({ text: 'segundo mensaje', ...PERSONA })
    await $.turn.complete(FIN)
    tokens = 141000
    await $.prompt.submit({ text: 'tercero', ...PERSONA })
    await $.turn.complete(FIN)
    tokens = 401234
    await $.prompt.submit({ text: 'cuarto, el caro', ...PERSONA })
    lectura = 120000
    await $.tool.call({ tool: 'Read', file_path: '/x' } as never)
    await $.turn.complete(FIN)
    await $.command.run({ command: 'faro' } as never)

    const out = JSON.stringify(
      await $.ui.render({ component: 'AbovePrompt', surface, props: { bodyColumns: 120, hasSurvey: false, isWorking: false } } as never),
    )
    // El primer mensaje de la sesión también sale en la lista (antes era solo la base).
    for (const s of ['401.2k', 'Sistema', 'Mensajes', '34%', '40%', 'primer mensaje', 'segundo mensaje', 'pasó de 350k', 'Read 30k', '×', 'Coste equivalente de la sesión: 1,23 $', 'La caché ha caducado']) expect(out).toContain(s)
    // Como mucho dos acciones, y ninguna repite la cabecera.
    expect(out).not.toContain('por encima de 350k')
  })
}

// Cuántos mensajes salen: los que quepan en `maxRows` (VS Code da 12) sin que la tarjeta haga scroll.
const NOMBRES = ['alfa', 'bravo', 'charlie', 'delta', 'echo', 'foxtrot', 'golf', 'hotel']

async function ochoMensajes($: Engine, on: On) {
  tokens = 100000
  lectura = 400
  motor(on)
  await $.session.start({ cwd: '/', surface: 'vscode', isInteractive: true })
  for (const n of NOMBRES) {
    await $.prompt.submit({ text: n, ...PERSONA })
    tokens += 2000
    await $.turn.complete(FIN)
  }
  await $.command.run({ command: 'faro' } as never)
}

async function dibujar($: Engine, maxRows: number): Promise<string> {
  return JSON.stringify(
    await $.ui.render({ component: 'AbovePrompt', surface: 'vscode', props: { bodyColumns: 120, hasSurvey: false, isWorking: false, maxRows } } as never),
  )
}

test('con el alto de VS Code y sin tarea, salen los cinco últimos mensajes', async ($, on) => {
  await ochoMensajes($, on)
  const out = await dibujar($, 12)
  for (const n of ['delta', 'echo', 'foxtrot', 'golf', 'hotel']) expect(out).toContain(n)
  expect(out).not.toContain('charlie')
})

test('con una tarea en curso, su barra resta una línea: salen cuatro', async ($, on) => {
  await ochoMensajes($, on)
  await $.tool.call({ tool: 'mcp__faro__progreso', titulo: 'Tarea', plan: ['Uno', 'Dos'] } as never)
  const out = await dibujar($, 12)
  for (const n of ['echo', 'foxtrot', 'golf', 'hotel']) expect(out).toContain(n)
  expect(out).not.toContain('delta')
})

test('con más alto (la terminal), hasta seis', async ($, on) => {
  await ochoMensajes($, on)
  const out = await dibujar($, 40)
  for (const n of ['charlie', 'delta', 'echo', 'foxtrot', 'golf', 'hotel']) expect(out).toContain(n)
  expect(out).not.toContain('bravo')
})
