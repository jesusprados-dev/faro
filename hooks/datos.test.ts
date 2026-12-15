import { expect, test } from 'claude-code/testing'
import type { On } from 'claude-code'

// El detalle con datos de verdad: barras de contexto, de límites y de gasto por mensaje.
// Sin datos, las barras salen vacías y un ancho que el motor rechaza pasa sin verse
// (así se escapó «12.34%», 15/12/2026: el motor solo acepta porcentajes enteros).

let tokens = 120000

function motor(on: On) {
  on('command.register', () => ({ value: { command: 'faro' } }))
  on('tool.register', (_, e) => ({ value: { tool: `mcp__faro__${e.name}` } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('prompt.submit', (_, e) => ({ text: e.text }))
  on('tool.call', () => ({ result: 'hecho' }))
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
    motor(on)
    await $.session.start({ cwd: '/', surface, isInteractive: true })
    await $.prompt.submit({ text: 'primer mensaje', ...PERSONA })
    await $.turn.complete(FIN)
    tokens = 133333
    await $.prompt.submit({ text: 'segundo mensaje', ...PERSONA })
    await $.turn.complete(FIN)
    tokens = 401234
    await $.prompt.submit({ text: 'tercero, el caro', ...PERSONA })
    await $.turn.complete(FIN)
    await $.command.run({ command: 'faro' } as never)

    const out = JSON.stringify(
      await $.ui.render({ component: 'AbovePrompt', surface, props: { bodyColumns: 120, hasSurvey: false, isWorking: false } } as never),
    )
    for (const s of ['401.2k', 'Sistema', 'Mensajes', '34%', '40%', 'segundo mensaje', 'pasó de 350k']) expect(out).toContain(s)
  })
}
