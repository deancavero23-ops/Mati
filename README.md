# Mati · asistente local

**MATI** = Modelo Agnóstico, Tareas e Instrumentos.

Asistente que corre en tu Windows con Ollama. Funciona **sin internet**: el cerebro, la voz y los archivos quedan en tu PC. El cerebro es intercambiable; las reglas de acceso no.

## Estado

- Cerebro local: `ollama-local` con `qwen2.5:1.5b` (rápido) y `qwen2.5:3b` (herramientas).
- Interfaz visual con logo propio y botón 🎤 que activa la respuesta hablada con Sabina.
- Control de tele webOS por Wi-Fi (emparejamiento por PIN y `client-key` local).
- Permisos por herramienta y bitácora JSONL local.

## Instalación

1. Instalar [Node.js](https://nodejs.org/) (probado con v24).
2. Instalar [Ollama](https://ollama.com/) y descargar modelos:

   ```powershell
   ollama pull qwen2.5:1.5b
   ollama pull qwen2.5:3b
   ```

3. Copiar `config.example.json` a `config.json` y ajustar la voz y, si querés tele, la IP/MAC.
4. Doble clic en `instalar-mati.ps1` (o ejecutarlo desde PowerShell). Crea el acceso directo `Mati.lnk` en el Escritorio.
5. Doble clic en `Mati.lnk`: abre `http://127.0.0.1:8765/` y muestra la interfaz.

> El servidor de la interfaz escucha **solo en 127.0.0.1**. No abre puertos a la red.

## Uso

En la interfaz escribís frases y elegís si habilitás las herramientas:

- `¿Cuánta memoria libre hay?`
- `Lee la nota de bienvenida`
- `Escribí una nota con el tema de mañana`
- `Estado de la tele` / `Prender la tele`
- `Abrí Mercado Play en la tele`

También podés usar la línea de comandos:

```powershell
node src/mati.js "estado de la tele" --yes --json
node src/mati.js "escribí una nota" --yes --voice
```

Opciones: `--yes` (aprueba herramientas), `--json` (salida estructurada), `--voice` (habla con Sabina), `--model NAME`, `--brain ID`.

## Herramientas

| Herramienta | Riesgo | Qué hace |
|---|---|---|
| `system_status` | Bajo | Memoria y CPU |
| `read_allowed_file` | Bajo | Lee archivos dentro de rutas permitidas |
| `write_note` | Medio | Escribe en `Mati/notes` |
| `open_app` | Medio | Abre notepad, calc o explorer |
| `tv_control` | Alto | Estado, encender, apagar, volumen y entrada de la tele |
| `tv_lanzar_app` | Alto | Abre apps ya instaladas en la tele |

Apps de tele soportadas: smarters, plex, netflix, youtube, prime, disney, max, paramount, appletv, lgchannels, pluto, mercado, navegador, ajedrez y reloj.

## Privacidad

- No sube texto, audio ni claves a internet.
- La clave de la tele (`tmp/tv-client-key.json`) se guarda solo en tu PC y **no** se publica en este repositorio.
- Los cerebros en la nube (Anthropic / OpenCode) son adaptadores opcionales, no activos por defecto.
- No se usa para evadir exámenes ni para instalar contenido sin licencia.

## Estructura

- `src/` — núcleo, router, permisos, bitácora y adaptadores de tele.
- `interfaz.html` + `servidor-ui.js` — interfaz visual local.
- `demo.html` + `demo-mati.wav` — recorrido con salidas reales.
- `mati-logo.svg` / `mati.ico` — identidad visual.

Licencia: MIT.
