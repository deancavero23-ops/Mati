'use strict';
const fs = require('fs');
const path = require('path');

function auditor(ruta) {
  const archivo = path.resolve(__dirname, '..', ruta);
  fs.mkdirSync(path.dirname(archivo), { recursive: true });
  return {
    archivo,
    escribir(entry) {
      const fila = JSON.stringify({ ts: new Date().toISOString(), ...entry });
      fs.appendFileSync(archivo, fila + '\n', 'utf8');
      return fila;
    },
    leer(limit = 50) {
      if (!fs.existsSync(archivo)) return [];
      return fs.readFileSync(archivo, 'utf8').trim().split('\n').filter(Boolean)
        .slice(-limit).map(l => { try { return JSON.parse(l); } catch { return { raw: l }; } });
    }
  };
}

module.exports = { auditor };
