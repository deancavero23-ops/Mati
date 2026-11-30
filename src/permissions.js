'use strict';
const readline = require('readline');

const NIVELES = { leer: 'BAJO', escribir: 'MEDIO', abrirApp: 'MEDIO', dispositivo: 'ALTO', sistema: 'ALTO', red: 'ALTO' };

function crearPuerta(config, log, opts = {}) {
  async function autorizar(tool, detalle = '') {
    const riesgo = NIVELES[tool] || 'ALTO';
    const politica = config.permisos?.[tool] || 'preguntar';
    let decision = 'denegado';

    if (riesgo === 'BAJO' && politica !== 'denegar') decision = 'permitido';
    else if (opts.yes) decision = 'permitido-por-flag';
    else if (politica === 'permitir' && riesgo !== 'ALTO') decision = 'permitido';
    else if (!process.stdin.isTTY) decision = 'denegado-sin-consola';
    else {
      const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
      const respuesta = await new Promise(res => rl.question(`Mati quiere ejecutar ${tool} (${riesgo}). ${detalle} ¿Permitir? [s/N] `, res));
      rl.close();
      decision = /^s/i.test(respuesta.trim()) ? 'permitido-usuario' : 'denegado-usuario';
    }

    const permitido = decision.startsWith('permitido');
    log.escribir({ tipo: 'permiso', tool, riesgo, decision, detalle: String(detalle).slice(0, 300) });
    return permitido;
  }
  return { autorizar, NIVELES };
}

module.exports = { crearPuerta };
