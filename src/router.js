'use strict';
const os = require('os');

function elegirModelo(config, prompt, opts = {}, log) {
  const libres = os.freemem() / 1024 ** 3;
  const m = config.ollama.modelos;
  let modelo = m.principal;
  let motivo = 'modelo principal';

  const texto = String(prompt).toLowerCase();
  const requiereHerramienta = ['memoria', 'ram', 'estado', 'libre', 'leer', 'nota', 'archivo', 'abrir', 'bloc', 'calculadora', 'tele', 'tv', 'prender', 'encender', 'apagar', 'volumen', 'app', 'netflix', 'youtube', 'plex', 'smarters', 'pluto', 'mercado', 'tubi', 'canal'].some(p => texto.includes(p));

  if (opts.model) {
    modelo = opts.model;
    motivo = 'forzado por usuario';
  } else if (requiereHerramienta) {
    // El modelo 1.5B puede inventar acciones: las consultas con herramienta
    // siempre van al principal, aunque haya poca RAM libre.
    modelo = m.principal;
    motivo = `consulta con herramienta (${libres.toFixed(2)} GB libres)`;
  } else if (libres < config.router.umbralRAMLibreGB) {
    modelo = m.respaldo;
    motivo = `poca RAM libre (${libres.toFixed(2)} GB)`;
  } else {
    const rapido = (config.router.palabrasRapidas || []).some(p => texto.includes(p));
    if (rapido && texto.length < 90) {
      modelo = m.rapido;
      motivo = 'consulta simple';
    }
  }

  log.escribir({ tipo: 'router', modelo, motivo, ramLibreGB: +libres.toFixed(2) });
  return { modelo, motivo, ramLibreGB: +libres.toFixed(2) };
}

module.exports = { elegirModelo };
