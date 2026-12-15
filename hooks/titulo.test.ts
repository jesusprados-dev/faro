import { expect, test } from 'claude-code/testing'
import type { On } from 'claude-code'

// La opción `sessionTitle`: cada sesión nueva se llama como su carpeta; las retomadas no se tocan.

function motor(on: On) {
  on('command.register', () => ({ value: { command: 'faro' } }))
  on('tool.register', (_, e) => ({ value: { tool: `mcp__faro__${e.name}` } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('classic.SessionStart', () => ({}))
  on('classic.UserPromptSubmit', () => ({}))
}

const CWD = 'C:\\Proyectos\\faro-demo'

test('una sesión nueva toma el nombre de su carpeta, al arrancar y con el primer mensaje', async ($, on) => {
  motor(on)
  await $.session.start({ cwd: CWD, surface: 'vscode', isInteractive: true })

  const inicio = await $.classic.SessionStart({ source: 'startup', cwd: CWD })
  expect(inicio.sessionTitle).toBe('faro-demo')
  // Por si el título del arranque llegó tarde: se repite con el primer mensaje, y solo con ese.
  expect((await $.classic.UserPromptSubmit({ prompt: 'hola', cwd: CWD })).sessionTitle).toBe('faro-demo')
  expect((await $.classic.UserPromptSubmit({ prompt: 'otra', cwd: CWD })).sessionTitle).toBeUndefined()
})

test('una sesión retomada conserva su nombre', async ($, on) => {
  motor(on)
  await $.session.start({ cwd: CWD, surface: 'vscode', isInteractive: true })

  expect((await $.classic.SessionStart({ source: 'resume', cwd: CWD })).sessionTitle).toBeUndefined()
  expect((await $.classic.UserPromptSubmit({ prompt: 'sigo', cwd: CWD })).sessionTitle).toBeUndefined()
})

test('con rutas de Unix y barra final, también', async ($, on) => {
  motor(on)
  await $.session.start({ cwd: '/home/ana/proyectos/web/', surface: 'terminal', isInteractive: true })
  expect((await $.classic.SessionStart({ source: 'startup', cwd: '/home/ana/proyectos/web/' })).sessionTitle).toBe('web')
})

test('con la opción apagada, no cambia ningún nombre', { options: { sessionTitle: false } }, async ($, on) => {
  motor(on)
  await $.session.start({ cwd: CWD, surface: 'vscode', isInteractive: true })

  expect((await $.classic.SessionStart({ source: 'startup', cwd: CWD })).sessionTitle).toBeUndefined()
  expect((await $.classic.UserPromptSubmit({ prompt: 'hola', cwd: CWD })).sessionTitle).toBeUndefined()
})
