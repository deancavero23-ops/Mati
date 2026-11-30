'use strict';
const crypto = require('crypto');
const net = require('net');

const SALT = Buffer.from([
  0x63, 0x61, 0xb8, 0x0e, 0x9b, 0xdc, 0xa6, 0x63,
  0x8d, 0x07, 0x20, 0xf2, 0xcc, 0x56, 0x8f, 0xb9
]);

function claveDe(codigo) {
  if (!codigo || String(codigo).length < 4) throw new Error('Falta el código de IP Control');
  return crypto.pbkdf2Sync(String(codigo), SALT, 16384, 16, 'sha256');
}

function padding(texto) {
  const buf = Buffer.from(texto, 'utf8');
  const n = 16 - (buf.length % 16);
  const relleno = Buffer.alloc(n, n);
  return Buffer.concat([buf, relleno]);
}

function quitarPadding(buf) {
  if (!buf.length) return '';
  const n = buf[buf.length - 1];
  if (n > 0 && n <= 16 && buf.length >= n) return buf.subarray(0, buf.length - n).toString('utf8');
  return buf.toString('utf8');
}

function cifrar(comando, clave) {
  const iv = crypto.randomBytes(16);
  const ecb = crypto.createCipheriv('aes-128-ecb', clave, null);
  ecb.setAutoPadding(false);
  const ivCifrado = Buffer.concat([ecb.update(iv), ecb.final()]);

  const cbc = crypto.createCipheriv('aes-128-cbc', clave, iv);
  cbc.setAutoPadding(false);
  const cuerpo = Buffer.concat([cbc.update(padding(comando)), cbc.final()]);

  return Buffer.concat([ivCifrado, cuerpo]);
}

function descifrar(datos, clave) {
  if (!datos.length || datos.length < 32) return '';
  const ecb = crypto.createDecipheriv('aes-128-ecb', clave, null);
  ecb.setAutoPadding(false);
  const iv = Buffer.concat([ecb.update(datos.subarray(0, 16)), ecb.final()]);

  const cbc = crypto.createDecipheriv('aes-128-cbc', clave, iv);
  cbc.setAutoPadding(false);
  const plano = Buffer.concat([cbc.update(datos.subarray(16)), cbc.final()]);
  const texto = quitarPadding(plano);
  const corte = texto.indexOf('\n');
  return corte >= 0 ? texto.slice(0, corte).trim() : texto.trim();
}

function abrir(comando, config, payload, minimo) {
  return new Promise((resolve, reject) => {
    const puerto = config.tv.puertoIPControl || 9761;
    const socket = net.createConnection({ host: config.tv.ip, port: puerto });
    const timer = setTimeout(() => {
      socket.destroy();
      reject(new Error('Timeout hablando con la tele por IP Control'));
    }, 5000);

    let recibido = Buffer.alloc(0);
    socket.on('connect', () => socket.write(payload));
    socket.on('data', chunk => {
      recibido = Buffer.concat([recibido, chunk]);
      if (recibido.length >= minimo) {
        clearTimeout(timer);
        socket.destroy();
        resolve(recibido);
      }
    });
    socket.on('error', err => {
      clearTimeout(timer);
      reject(err);
    });
    socket.once('close', () => {
      clearTimeout(timer);
      if (recibido.length >= minimo) resolve(recibido);
    });
  });
}

function crearControlIP(config, codigo) {
  const usaCifrado = Boolean(String(codigo || '').trim());
  const clave = usaCifrado ? claveDe(codigo) : null;

  async function enviar(comando) {
    const datos = await abrir(comando, config, usaCifrado ? cifrar(comando, clave) : Buffer.from(comando, 'ascii'), usaCifrado ? 32 : 1);
    if (!usaCifrado) return datos.toString('utf8').trim();
    return descifrar(datos, clave);
  }

  return {
    metodo: usaCifrado ? 'IP Control cifrado' : 'IP Control sin cifrar',
    estado: async () => ({
      ok: true,
      accion: 'estado',
      metodo: usaCifrado ? 'IP Control cifrado' : 'IP Control sin cifrar',
      respuesta: await enviar('GET_IPCONTROL_STATE\r'),
      ip: config.tv.ip
    }),
    apagar: async () => ({
      ok: true,
      accion: 'apagar',
      metodo: usaCifrado ? 'IP Control cifrado' : 'IP Control sin cifrar',
      respuesta: await enviar('POWER off\r')
    }),
    volumen: async nivel => {
      const n = Math.max(0, Math.min(100, Number(nivel) || 0));
      return {
        ok: true,
        accion: 'volumen',
        nivel: n,
        respuesta: await enviar(`VOLUME_CONTROL ${n}\r`)
      };
    },
    entrada: async hdmi => {
      const n = Math.max(1, Math.min(4, Number(hdmi) || 1));
      return {
        ok: true,
        accion: 'entrada',
        hdmi: n,
        respuesta: await enviar(`INPUT_SELECT hdmi${n}\r`)
      };
    }
  };
}

module.exports = { crearControlIP, claveDe, cifrar, descifrar };
