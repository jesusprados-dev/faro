import { expect, test } from 'claude-code/testing'
import type { On } from 'claude-code'

// Las piezas del motor que el mod usa al arrancar y al recibir un mensaje: aquí no hay motor debajo.
function motor(on: On) {
  on('command.register', () => ({ value: { command: 'faro' } }))
  on('tool.register', (_, e) => ({ value: { tool: `mcp__faro__${e.name}` } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('prompt.submit', (_, e) => ({ text: e.text }))
  on('tool.call', () => ({ result: 'hecho' }))
  on('classic.PostToolBatch', () => ({}))
}

const PERSONA = { wait: false, origin: { kind: 'composer' } } as const
const PROGRESO = 'mcp__faro__progreso'
const RECORDATORIO = /faro:/

function lote(...herramientas: string[]) {
  return { tool_calls: herramientas.map((tool_name, i) => ({ tool_name, tool_input: {}, tool_use_id: `t${i}` })) }
}

function avisa(r: { additionalContext?: readonly string[] }): boolean {
  return (r.additionalContext ?? []).some(c => RECORDATORIO.test(c))
}

test('un lote sin el panel trae el recordatorio, y solo el primero', async ($, on) => {
  motor(on)
  await $.session.start({ cwd: '/', surface: 'vscode', isInteractive: true })
  await $.prompt.submit({ text: 'haz algo largo', ...PERSONA })

  expect(avisa(await $.classic.PostToolBatch(lote('Bash')))).toBe(true)
  expect(avisa(await $.classic.PostToolBatch(lote('Read')))).toBe(false)
})

test('si el panel va en el mismo lote, aunque sea detrás, no recuerda nada', async ($, on) => {
  motor(on)
  await $.session.start({ cwd: '/', surface: 'vscode', isInteractive: true })
  await $.prompt.submit({ text: 'busca algo', ...PERSONA })

  // El caso del 15/12/2026: ToolSearch y `progreso` a la vez, con ToolSearch primero.
  expect(avisa(await $.classic.PostToolBatch(lote('ToolSearch', PROGRESO)))).toBe(false)
  expect(avisa(await $.classic.PostToolBatch(lote('Bash')))).toBe(false)
})

test('cada mensaje de la persona vuelve a contar desde cero', async ($, on) => {
  motor(on)
  await $.session.start({ cwd: '/', surface: 'vscode', isInteractive: true })
  await $.prompt.submit({ text: 'primero', ...PERSONA })
  await $.classic.PostToolBatch(lote('Bash'))

  await $.prompt.submit({ text: 'segundo', ...PERSONA })
  expect(avisa(await $.classic.PostToolBatch(lote('Bash')))).toBe(true)
})

test('un aviso que no escribe la persona no reinicia la respuesta', async ($, on) => {
  motor(on)
  await $.session.start({ cwd: '/', surface: 'vscode', isInteractive: true })
  await $.prompt.submit({ text: 'primero', ...PERSONA })
  await $.classic.PostToolBatch(lote('Bash'))

  await $.prompt.submit({ text: 'tarea en segundo plano terminada', wait: false, origin: { kind: 'task-notification' } })
  expect(avisa(await $.classic.PostToolBatch(lote('Bash')))).toBe(false)
})

test('las herramientas de un subagente no cuentan', async ($, on) => {
  motor(on)
  await $.session.start({ cwd: '/', surface: 'vscode', isInteractive: true })
  await $.prompt.submit({ text: 'investiga', ...PERSONA })

  expect(avisa(await $.classic.PostToolBatch({ ...lote('Bash'), agent_id: 'a1' }))).toBe(false)
})

test('`progreso` guarda el plan y lo avanza', async ($, on) => {
  motor(on)
  await $.session.start({ cwd: '/', surface: 'vscode', isInteractive: true })
  await $.prompt.submit({ text: 'tarea', ...PERSONA })

  await $.tool.call({ tool: PROGRESO, titulo: 'Tarea', plan: ['Uno', 'Dos'] } as never)
  await $.tool.call({ tool: PROGRESO, hechas: 1 } as never)
  const out = JSON.stringify(
    await $.ui.render({ component: 'AbovePrompt', surface: 'terminal', props: { bodyColumns: 100, hasSurvey: false } } as never),
  )
  expect(out).toContain('Tarea')
  expect(out).toContain('Dos')
})
