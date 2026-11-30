'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawn } = require('child_process');
const { crearControlTV } = require('./tv');

function crearRegistro(config, puerta, log) {
  const roots = (config.rutasPermitidas || []).map(p => path.resolve(p));
  const notesRoot = path.resolve(__dirname, '..', 'notes');
  const tv = crearControlTV(config);

  function seguro(ruta) {
    const abs = path.resolve(ruta);
    return roots.some(root => abs === root || abs.startsWith(root + path.sep));
  }

  function resolverArchivo(entrada) {
    if (path.isAbsolute(entrada)) return seguro(entrada) ? path.resolve(entrada) : null;
    for (const root of roots) {
      const cand = path.resolve(root, entrada);
      if (seguro(cand) && fs.existsSync(cand)) return cand;
    }
    return null;
  }

  const herramientas = {
    system_status: {
      riesgo: 'leer',
      definicion: {
        type: 'function',
        function: {
          name: 'system_status',
          description: 'Devuelve memoria libre, memoria total, procesador y tiempo de actividad del equipo. Solo lectura.',
          parameters: { type: 'object', properties: {} }
        }
      },
      ejecutar: async () => ({
        ok: true,
        memoriaLibreGB: +(os.freemem() / 1024 ** 3).toFixed(2),
        memoriaTotalGB: +(os.totalmem() / 1024 ** 3).toFixed(2),
        procesador: os.cpus()[0]?.model || 'desconocido',
        nucleos: os.cpus().length,
        sistema: `${os.platform()} ${os.arch()}`,
        uptimeHoras: +(os.uptime() / 3600).toFixed(1)
      })
    },

    read_allowed_file: {
      riesgo: 'leer',
      definicion: {
        type: 'function',
        function: {
          name: 'read_allowed_file',
          description: 'Lee un archivo de texto solo dentro de las carpetas permitidas: Documentos, Escritorio, Descargas y Mati/notes.',
          parameters: {
            type: 'object',
            properties: { path: { type: 'string', description: 'Ruta absoluta o nombre de archivo dentro de las carpetas permitidas' } },
            required: ['path']
          }
        }
      },
      ejecutar: async (args) => {
        const destino = resolverArchivo(String(args.path || ''));
        if (!destino) return { ok: false, error: 'Ruta fuera de las carpetas permitidas' };
        const stat = fs.statSync(destino);
        if (!stat.isFile()) return { ok: false, error: 'No es un archivo' };
        const texto = fs.readFileSync(destino, 'utf8').slice(0, 6000);
        return { ok: true, path: destino, bytes: stat.size, contenido: texto };
      }
    },

    write_note: {
      riesgo: 'escribir',
      definicion: {
        type: 'function',
        function: {
          name: 'write_note',
          description: 'Escribe una nota de texto nueva dentro de Mati/notes. No modifica archivos del usuario.',
          parameters: {
            type: 'object',
            properties: {
              name: { type: 'string', description: 'Nombre corto sin extensión' },
              content: { type: 'string', description: 'Contenido de la nota' }
            },
            required: ['name', 'content']
          }
        }
      },
      ejecutar: async (args) => {
        const limpio = String(args.name || 'nota').replace(/[^a-zA-Z0-9áéíóúñÁÉÍÓÚÑ_-]/g, '_').slice(0, 60);
        fs.mkdirSync(notesRoot, { recursive: true });
        const destino = path.join(notesRoot, `${limpio}.txt`);
        fs.writeFileSync(destino, String(args.content || ''), 'utf8');
        return { ok: true, path: destino };
      }
    },

    tv_control: {
      riesgo: 'dispositivo',
      definicion: {
        type: 'function',
        function: {
          name: 'tv_control',
          description: 'Controla la tele Quantic webOS por red. Acciones: encender (Wake-on-LAN), estado, apagar, volumen (0-100) y entrada (hdmi 1-4). Las acciones apagar/volumen/entrada necesitan el código de IP Control guardado localmente.',
          parameters: {
            type: 'object',
            properties: {
              accion: { type: 'string', enum: ['encender', 'estado', 'apagar', 'volumen', 'entrada'] },
              nivel: { type: 'integer', minimum: 0, maximum: 100 },
              hdmi: { type: 'integer', minimum: 1, maximum: 4 }
            },
            required: ['accion']
          }
        }
      },
      ejecutar: async (args) => {
        const accion = String(args.accion || 'estado');
        if (accion === 'encender') return tv.encender();
        if (accion === 'estado') return tv.estado();
        if (accion === 'apagar') return tv.apagar();
        if (accion === 'volumen') return tv.volumen(args.nivel);
        if (accion === 'entrada') return tv.entrada(args.hdmi);
        return { ok: false, error: `Acción no soportada: ${accion}` };
      }
    },

    tv_lanzar_app: {
      riesgo: 'dispositivo',
      definicion: {
        type: 'function',
        function: {
          name: 'tv_lanzar_app',
          description: 'Abre una aplicación ya instalada en la tele webOS: smarters/iptv, plex, netflix, youtube, prime, disney, max, paramount, appletv, lgchannels/channels, pluto, mercado/mercadolibre, navegador, ajedrez o reloj.',
          parameters: {
            type: 'object',
            properties: { app: { type: 'string' } },
            required: ['app']
          }
        }
      },
      ejecutar: async (args) => tv.lanzarApp(args.app)
    },

    open_app: {
      riesgo: 'abrirApp',
      definicion: {
        type: 'function',
        function: {
          name: 'open_app',
          description: 'Abre una aplicación permitida: notepad, calc o explorer. No ejecuta comandos arbitrarios.',
          parameters: {
            type: 'object',
            properties: { app: { type: 'string', enum: config.appsPermitidas || [] } },
            required: ['app']
          }
        }
      },
      ejecutar: async (args) => {
        const app = String(args.app || '');
        if (!(config.appsPermitidas || []).includes(app)) return { ok: false, error: `Aplicación no permitida: ${app}` };
        const child = spawn('cmd', ['/c', 'start', '', app], { detached: true, stdio: 'ignore' });
        child.unref();
        return { ok: true, app, mensaje: `Abriendo ${app}` };
      }
    }
  };

  async function ejecutar(nombre, args) {
    const t = herramientas[nombre];
    if (!t) return { ok: false, error: `Herramienta desconocida: ${nombre}` };
    const detalle = JSON.stringify(args || {}).slice(0, 300);
    const ok = await puerta.autorizar(t.riesgo, `${nombre} ${detalle}`);
    if (!ok) {
      log.escribir({ tipo: 'herramienta', nombre, estado: 'denegada', args });
      return { ok: false, error: 'Acción denegada por el usuario o la política' };
    }
    try {
      const resultado = await t.ejecutar(args || {});
      log.escribir({ tipo: 'herramienta', nombre, estado: 'ejecutada', args, resultado: { ok: resultado.ok } });
      return resultado;
    } catch (e) {
      log.escribir({ tipo: 'herramienta', nombre, estado: 'error', args, error: String(e.message) });
      return { ok: false, error: String(e.message) };
    }
  }

  return {
    definiciones: Object.values(herramientas).map(h => h.definicion),
    ejecutar,
    nombres: Object.keys(herramientas)
  };
}

module.exports = { crearRegistro };
