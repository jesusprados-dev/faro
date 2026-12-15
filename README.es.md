<img src=".claude-plugin/icon.png" alt="Icono de Faro" width="96" height="96">

# Faro

**Lista de tareas y medidor de contexto para Claude Code, justo encima del prompt.**

[English](README.md)

![El detalle de Faro: contexto por categorías, uso del plan, tokens por mensaje con la herramienta que los gastó y qué hacer ahora](docs/detail.png)

Faro es un mod de Claude Code. Mientras Claude trabaja, una banda sobre el prompt muestra los pasos de la tarea en curso con su barra de progreso, para que veas por dónde va sin buscar en la conversación. Un punto de estado avisa cuando el contexto o el uso de tu plan piden atención. **Detalle** abre lo que está gastando la sesión:

- **Contexto:** los tokens en uso, por categorías (sistema, herramientas, MCP, skills, memoria, mensajes), y cuándo compactará.
- **Plan:** el uso de la sesión de 5 horas y el semanal, con la hora a la que se reinicia cada uno, y lo que costaría la sesión a precios de la API.
- **Tokens por mensaje:** lo que sumó cada uno de tus últimos mensajes (los que quepan sin scroll, hasta seis) y **en qué se fue**: la herramienta que más devolvió (`Read 31k`, `Bash 12k`), con una marca `×3` en el mensaje que costó mucho más que los demás.
- **Qué hacer ahora:** como mucho dos acciones cortas, la más urgente primero, cada una con una cifra concreta. Por ejemplo: *cuándo caduca la caché del prompt* (después, el siguiente mensaje relee todo el contexto sin descuento), a qué hora se acabará la sesión de 5 horas al ritmo actual o cuántos mensajes quedan hasta el aviso.

Dibuja con las piezas y los colores del tema del propio Claude Code, así que sigue tu tema claro u oscuro. Funciona en la extensión de VS Code, en la pestaña Code de Claude Desktop en Windows y macOS, y en la terminal.

## Instalación

En el prompt de una sesión de Claude Code en la terminal:

```
/plugin install faro --marketplace jesusprados-dev/faro
```

Responde `y` para añadir el marketplace y elige un ámbito (lo normal es *user*).

Desde una terminal del sistema:

```
claude plugin install faro --marketplace jesusprados-dev/faro
```

En Claude Desktop, donde `/plugin` no funciona: pulsa **+** junto al cuadro del prompt, luego **Plugins**, **Add marketplace** con `jesusprados-dev/faro` y después **Add plugin**.

## Opciones

Se eligen al instalar Faro y se pueden cambiar después en `/config`:

| Opción | Por defecto | Qué hace |
|---|---|---|
| `language` | `es` | Idioma de la banda y del detalle: `es` (español) o `en` (inglés). |
| `warnTokens` | `350000` | Tokens de contexto a partir de los que el punto se pone ámbar. |
| `alertTokens` | `600000` | Tokens de contexto a partir de los que se pone rojo. |
| `sessionTitle` | sí | Pone a cada sesión nueva el nombre de su carpeta, para distinguir ventanas y sesiones de un vistazo. Las que retomas conservan su nombre. |

Los avisos los ajustas tú: no son límites de Claude Code. Solo se ven en la banda y nunca entran en la conversación.

## Cómo funciona

![La banda: la tarea con su barra de progreso y sus pasos, y el punto ámbar que avisa de que el contexto pasó de 350k](docs/band.png)

- Faro registra una herramienta, `progreso`. Claude la llama para abrir la lista de tareas (`plan`, `titulo`) y para marcar los pasos hechos (`hechas`).
- Si Claude empieza a usar herramientas sin abrir la lista, Faro añade al resultado una nota de una línea que solo ve el modelo, pidiéndole que la use. Lo hace como mucho una vez por respuesta y nunca bloquea nada. Este recordatorio es lo que hace que la lista salga siempre, así que no se puede apagar.
- Al terminar una respuesta, una lista a medias se da por completa. Al enviar un mensaje nuevo, se borra. Así la banda nunca se queda colgada en una tarea vieja.
- `/faro` abre y cierra el detalle, igual que el botón **Detalle**.
- Con `sessionTitle` activada, una sesión nueva toma el nombre de su carpeta al arrancar (y otra vez con tu primer mensaje, por si Claude Code cargó Faro un instante después). Las sesiones retomadas, `/clear` y las compactaciones conservan el nombre que tengan.
- Para saber en qué se fueron los tokens de un mensaje, Faro mide el tamaño del resultado de cada herramienta (caracteres ÷ 4, una estimación). Solo lo lee: nunca cambia lo que ve Claude y nada sale de tu equipo.
- Todo lo demás (contexto, uso, coste, caché del prompt) se lee en local de la sesión: no cuesta tokens.

## Coste

- La herramienta `progreso`: unos 150–200 tokens fijos de contexto por sesión, en caché.
- Unos 100 tokens por llamada, y hasta unos 70 por recordatorio, como mucho uno por respuesta.

## Desarrollo

```
claude plugin validate .
claude plugin test .
```

Los tests dibujan la banda en las superficies `vscode`, `desktop` y `terminal`, con y sin datos de la sesión. `plugin validate` no caza los fallos que solo ocurren al dibujar; los tests, sí.

Probado con Claude Code 2.1.347.

## Licencia

[MIT](LICENSE)
