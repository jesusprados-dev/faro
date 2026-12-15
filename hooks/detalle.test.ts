import { expect, test } from 'claude-code/testing'
import type { On } from 'claude-code'

// Dibujar la banda con el detalle abierto es lo que caza los fallos de ejecución del dibujo,
// que `plugin validate` no ve. Se prueba en las tres superficies.

function motor(on: On) {
  on('command.register', () => ({ value: { command: 'faro' } }))
  on('tool.register', (_, e) => ({ value: { tool: `mcp__faro__${e.name}` } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('prompt.submit', (_, e) => ({ text: e.text }))
  on('tool.call', () => ({ result: 'hecho' }))
}

const PERSONA = { wait: false, origin: { kind: 'composer' } } as const

for (const surface of ['vscode', 'desktop', 'terminal'] as const) {
  test(`${surface}: con el detalle abierto, la banda se dibuja entera`, async ($, on) => {
    motor(on)
    await $.session.start({ cwd: '/', surface, isInteractive: true })
    await $.prompt.submit({ text: 'hola', ...PERSONA })
    await $.tool.call({ tool: 'mcp__faro__progreso', titulo: 'Tarea', plan: ['Uno', 'Dos', 'Tres'], hechas: 1 } as never)
    await $.command.run({ command: 'faro' } as never)

    const out = JSON.stringify(
      await $.ui.render({ component: 'AbovePrompt', surface, props: { bodyColumns: 120, hasSurvey: false, isWorking: true } } as never),
    )
    for (const s of ['Tarea', 'Todo bien', 'Ocultar', 'CONTEXTO', 'PLAN', 'TOKENS POR MENSAJE', 'QUÉ HACER AHORA']) expect(out).toContain(s)
    // Con el detalle abierto, la lista de pasos se oculta para que todo quepa sin scroll.
    expect(out).not.toContain('Dos')
    expect(out).not.toContain('Tres')
  })

  test(`${surface}: con el detalle cerrado, salen todos los pasos`, async ($, on) => {
    motor(on)
    await $.session.start({ cwd: '/', surface, isInteractive: true })
    await $.prompt.submit({ text: 'hola', ...PERSONA })
    await $.tool.call({ tool: 'mcp__faro__progreso', titulo: 'Tarea', plan: ['Uno', 'Dos', 'Tres'], hechas: 1 } as never)

    const out = JSON.stringify(
      await $.ui.render({ component: 'AbovePrompt', surface, props: { bodyColumns: 80, hasSurvey: false, isWorking: false } } as never),
    )
    for (const s of ['Uno', 'Dos', 'Tres', 'Detalle']) expect(out).toContain(s)
    // Iconos dibujados (opción C) donde hay SVG; letras en la terminal. El tic va oscuro sobre su círculo.
    if (surface === 'terminal') {
      expect(out).not.toContain('"Svg"')
      expect(out).toContain('○')
    } else {
      expect(out).toContain('"Svg"')
      expect(out).toContain('#1f1f1f')
    }
  })
}
