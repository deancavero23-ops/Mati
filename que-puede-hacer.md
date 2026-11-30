# Lo que Mati ya puede hacer

Estado real, 29 de noviembre de 2026. Corre en tu PC con Ollama local, sin internet durante el uso.

## Bajo riesgo · lo hace sin preguntar

| Herramienta | Qué hace | Ejemplo |
|---|---|---|
| `system_status` | Memoria libre/total, CPU y núcleos | "Mati, ¿cuánta memoria libre hay?" |
| `read_allowed_file` | Lee archivos dentro de Documentos, Escritorio, Descargas o la carpeta del proyecto | "Mati, lee la nota de bienvenida" |

## Medio riesgo · pregunta antes (o `--yes`)

| Herramienta | Qué hace | Ejemplo |
|---|---|---|
| `write_note` | Escribe notas en `Mati/notes` | "Escribí una nota con el tema de mañana" |
| `open_app` | Abre **notepad**, **calc** o **explorer** | "Abrí el bloc de notas" |

## Alto riesgo · siempre confirma

| Herramienta | Qué hace | Ejemplo |
|---|---|---|
| `tv_control` | `estado`, `encender`, `apagar`, `volumen` y `entrada` de la tele por WiFi | "¿Estado de la tele?", "Prendé la tele", "Bajá el volumen a 20" |
| `tv_lanzar_app` | Abre una app **ya instalada** en la tele | "Abrí Mercado Play en la tele" |

Apps que puede abrir en la tele: **IPTV Smarters, Plex, Netflix, YouTube, Prime Video, Disney+, HBO Max, Paramount+, Apple TV, LG Channels, Pluto TV, Mercado Play, navegador, ajedrez y reloj**.

## Otras capacidades

- **Voz Sabina** local, estilo dulce: agregá `--voice` al final del comando.
- **Cerebro liviano**: usa `qwen2.5:1.5b` para saludos y `qwen2.5:3b` cuando hay herramientas; si baja la RAM, baja a 1.5B.
- **Bitácora**: cada decisión queda en `logs/mati-audit.jsonl` (incluye permisos y acciones de la tele).
- **Emparejamiento**: la tele QT43FHDWEB ya está registrada; el `client-key` vive solo en `tmp/tv-client-key.json`.

## Lo que NO hace

- No instala apps de terceros ni busca versiones piratas.
- No salta bloqueos regionales ni genera códigos de suscripción.
- No ejecuta comandos arbitrarios ni toca archivos fuera de las rutas permitidas.
- No se usa durante exámenes con SEB.
- No sube texto, audio ni claves a internet.

## Cómo llamarlo

```powershell
cd "C:\Ruta\A\Mati\Mati"
node src/mati.js "estado de la tele" --yes --json
node src/mati.js "abrí Mercado Play en la tele" --yes --json
node src/mati.js "escribí una nota" --yes --voice
```

Sin `--yes`, Mati pregunta antes de escribir, abrir programas o actuar sobre la tele.
