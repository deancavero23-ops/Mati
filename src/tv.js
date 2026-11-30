'use strict';
const dgram = require('dgram');
const fs = require('fs');
const net = require('net');
const path = require('path');
const { crearControlIP } = require('./tv-ip-control');
const webos = require('./tv-webos');

function crearControlTV(config) {
  const tv = config.tv || {};
  const archivoCodigo = path.resolve(__dirname, '..', 'tmp', 'tv-ip-code.txt');

  function codigoGuardado() {
    const directo = String(tv.codigo || '').trim();
    if (directo) return directo;
    try {
      return fs.readFileSync(archivoCodigo, 'utf8').trim();
    } catch {
      return '';
    }
  }

  function ipControl() {
    return crearControlIP(config, codigoGuardado());
  }

  function claveWebOS() {
    try {
      const datos = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'tmp', 'tv-client-key.json'), 'utf8'));
      return datos && datos.clientKey ? datos : null;
    } catch {
      return null;
    }
  }

  function bytesDeMac(mac) {
    const partes = String(mac || '').trim().split(/[:-]/);
    if (partes.length !== 6 || partes.some(p => !/^[0-9a-fA-F]{2}$/.test(p))) {
      throw new Error('MAC inválida. Usá formato AA:BB:CC:DD:EE:FF');
    }
    return partes.map(p => parseInt(p, 16));
  }

  function paqueteWoL(mac) {
    const bytes = bytesDeMac(mac);
    const paquete = Buffer.alloc(6 + 16 * 6, 0xff);
    bytes.forEach((b, i) => {
      for (let n = 1; n <= 16; n++) paquete[6 * n + i] = b;
    });
    return paquete;
  }

  function enviar(paquete, ip, puerto) {
    return new Promise(resolve => {
      const socket = dgram.createSocket('udp4');
      socket.on('error', err => resolve({ ok: false, error: String(err.message) }));
      socket.send(paquete, 0, paquete.length, puerto, ip, err => {
        try { socket.close(); } catch {}
        resolve(err ? { ok: false, error: String(err.message) } : { ok: true, enviadoA: ip, puerto });
      });
    });
  }

  function probe(ip, puerto) {
    return new Promise(resolve => {
      const socket = net.createConnection({ host: ip, port: puerto });
      const fin = resultado => {
        socket.destroy();
        resolve(resultado);
      };
      socket.setTimeout(1200);
      socket.once('connect', () => fin(true));
      socket.once('timeout', () => fin(false));
      socket.once('error', () => fin(false));
    });
  }

  async function encender() {
    const guardada = claveWebOS();
    if (guardada) {
      try {
        const r = await webos.ejecutar(
          guardada.url,
          guardada.clientKey,
          'ssap://com.webos.service.tvpower/power/turnOnScreen',
          { standbyMode: 'active' }
        );
        return { ok: true, accion: 'encender', metodo: 'webOS', respuesta: r };
      } catch {
        // Si está en standby profundo, seguimos con Wake-on-LAN.
      }
    }
    if (!tv.mac) return { ok: false, error: 'Falta tv.mac en config.json' };
    const paquete = paqueteWoL(tv.mac);
    const puerto = tv.puertoWoL || 9;
    const global = await enviar(paquete, '255.255.255.255', puerto);
    const local = await enviar(paquete, tv.broadcast || '192.168.31.255', puerto);
    await new Promise(res => setTimeout(res, 1000));
    const enRed = tv.ip ? await probe(tv.ip, tv.puertoIPControl || 9761) : false;
    return {
      ok: global.ok || local.ok,
      accion: 'encender',
      metodo: 'Wake-on-LAN',
      mac: tv.mac,
      enRed,
      mensaje: enRed ? 'La tele volvió a responder en la red' : 'Paquete enviado; la tele todavía no responde'
    };
  }

  async function estado() {
    if (!tv.ip) return { ok: false, error: 'Falta tv.ip en config.json' };
    const puertos = [tv.puertoIPControl || 9761, tv.apiPuerto || 3001];
    const abiertos = [];
    for (const puerto of puertos) {
      if (await probe(tv.ip, puerto)) abiertos.push(puerto);
    }
    let detalle = null;
    let metodo = 'TCP';
    let aviso = null;
    const guardada = claveWebOS();
    const codigo = codigoGuardado();
    const puertoIP = tv.puertoIPControl || 9761;
    if (guardada) {
      try {
        detalle = await webos.ejecutar(
          guardada.url || `wss://${tv.ip}:${tv.apiPuerto || 3001}`,
          guardada.clientKey,
          'ssap://com.webos.service.tvpower/power/getPowerState'
        );
        metodo = 'webOS (client-key)';
      } catch (e) {
        aviso = String(e.message);
      }
    } else if (abiertos.includes(puertoIP)) {
      try {
        const control = ipControl();
        detalle = (await control.estado()).respuesta;
        metodo = control.metodo;
      } catch (e) {
        aviso = String(e.message);
      }
    } else if (codigo) {
      try {
        detalle = await webos.consultar(
          `wss://${tv.ip}:${tv.apiPuerto || 3001}`,
          codigo,
          'ssap://com.webos.service.tvpower/power/getPowerState'
        );
        metodo = 'webOS con clave';
      } catch (e) {
        aviso = String(e.message);
      }
    }
    return {
      ok: true,
      accion: 'estado',
      ip: tv.ip,
      modelo: tv.modelo || null,
      puertosAbiertos: abiertos,
      enRed: abiertos.length > 0,
      metodo,
      codigoGuardado: Boolean(codigo),
      estadoTelevision: detalle,
      mensaje: abiertos.length ? 'La tele responde en la red' : 'La tele no responde todavía',
      ...(aviso ? { aviso } : {})
    };
  }

  function urlWebOS() {
    const guardada = claveWebOS();
    return guardada || null;
  }

  const APPS = {
    smarters: 'com.smarterstvplayers.net',
    iptv: 'com.smarterstvplayers.net',
    plex: 'cdp-30',
    netflix: 'netflix',
    youtube: 'youtube.leanback.v4',
    prime: 'amazon',
    disney: 'com.disney.disneyplus-prod',
    max: 'com.wbd.stream',
    paramount: 'com.pplus.webapp.prod-intl',
    appletv: 'com.apple.appletv',
    lgchannels: 'com.webos.app.lgchannels',
    channels: 'com.webos.app.lgchannels',
    pluto: 'com.plutotv.app',
    mercado: 'com.mercadolibre.mercadoplay',
    mercadolibre: 'com.mercadolibre.mercadoplay',
    mercadplay: 'com.mercadolibre.mercadoplay',
    mercadoplay: 'com.mercadolibre.mercadoplay',
    mercadolibreplay: 'com.mercadolibre.mercadoplay',
    navegador: 'com.webos.app.browser',
    ajedrez: 'com.busidol.game.chess',
    reloj: 'clock-o-clock'
  };

  async function lanzarApp(nombre) {
    const guardada = urlWebOS();
    if (!guardada) return { ok: false, error: 'La tele todavía no está emparejada con Mati' };
    const clave = String(nombre || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const id = APPS[clave];
    if (!id) return { ok: false, error: `App no conocida: ${nombre}. Probá: ${Object.keys(APPS).join(', ')}` };
    const r = await webos.ejecutar(guardada.url, guardada.clientKey, 'ssap://system.launcher/launch', { id });
    return { ok: true, accion: 'lanzarApp', app: nombre, id, metodo: 'webOS', respuesta: r };
  }

  async function apagar() {
    const guardada = urlWebOS();
    if (guardada) {
      const r = await webos.ejecutar(guardada.url, guardada.clientKey, 'ssap://system/turnOff');
      return { ok: true, accion: 'apagar', metodo: 'webOS', respuesta: r };
    }
    return ipControl().apagar();
  }

  async function volumen(nivel) {
    const n = Math.max(0, Math.min(100, Number(nivel) || 0));
    const guardada = urlWebOS();
    if (guardada) {
      const r = await webos.ejecutar(guardada.url, guardada.clientKey, 'ssap://audio/setVolume', { volume: n });
      return { ok: true, accion: 'volumen', nivel: n, metodo: 'webOS', respuesta: r };
    }
    return ipControl().volumen(n);
  }

  async function entrada(hdmi) {
    const n = Math.max(1, Math.min(4, Number(hdmi) || 1));
    const guardada = urlWebOS();
    if (guardada) {
      const r = await webos.ejecutar(guardada.url, guardada.clientKey, 'ssap://tv/switchInput', { inputId: `HDMI_${n}` });
      return { ok: true, accion: 'entrada', hdmi: n, metodo: 'webOS', respuesta: r };
    }
    return ipControl().entrada(n);
  }

  return { encender, estado, apagar, volumen, entrada, lanzarApp, bytesDeMac, codigoGuardado };
}

module.exports = { crearControlTV };
