'use strict';

const PERMISOS = [
  'LAUNCH', 'LAUNCH_WEBAPP', 'APP_TO_APP', 'CLOSE', 'TEST_OPEN', 'TEST_PROTECTED',
  'CONTROL_AUDIO', 'CONTROL_DISPLAY', 'CONTROL_INPUT_JOYSTICK',
  'CONTROL_INPUT_MEDIA_RECORDING', 'CONTROL_INPUT_MEDIA_PLAYBACK', 'CONTROL_INPUT_TV',
  'CONTROL_POWER', 'CONTROL_TV_SCREEN', 'READ_APP_STATUS', 'READ_CURRENT_CHANNEL',
  'READ_INPUT_DEVICE_LIST', 'READ_NETWORK_STATE', 'READ_RUNNING_APPS',
  'READ_TV_CHANNEL_LIST', 'WRITE_NOTIFICATION_TOAST', 'READ_POWER_STATE',
  'READ_COUNTRY_INFO', 'READ_SETTINGS', 'CONTROL_INPUT_TEXT',
  'CONTROL_MOUSE_AND_KEYBOARD', 'WRITE_SETTINGS', 'READ_INSTALLED_APPS',
  'READ_UPDATE_INFO', 'CONTROL_WOL'
];

const MANIFIESTO = { appVersion: '1.1', manifestVersion: 1, permissions: PERMISOS };

// Consulta local a la API webOS de la tele. El certificado es autofirmado,
// por eso se desactiva la verificación solo dentro de este proceso.
function ejecutar(url, clientKey, uri, payload, timeoutMs = 10000) {
  return new Promise((resolve, reject) => {
    process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
    const ws = new WebSocket(url);
    const temporizador = setTimeout(() => {
      try { ws.close(); } catch {}
      reject(new Error('Timeout consultando la tele por webOS'));
    }, timeoutMs);

    const terminar = (error, valor) => {
      clearTimeout(temporizador);
      try { ws.close(); } catch {}
      if (error) reject(error);
      else resolve(valor);
    };

    ws.onopen = () => {
      ws.send(JSON.stringify({
        type: 'register',
        id: 'mati-reg',
        payload: {
          'client-key': String(clientKey),
          manifest: MANIFIESTO
        }
      }));
    };

    ws.onmessage = evento => {
      let mensaje;
      try { mensaje = JSON.parse(evento.data); } catch { return; }
      if (mensaje.type === 'error' && mensaje.id === 'mati-reg') {
        return terminar(new Error(mensaje.error || 'Registro rechazado'));
      }
      if (mensaje.type === 'registered') {
        ws.send(JSON.stringify({ type: 'request', id: 2, uri, ...(payload ? { payload } : {}) }));
        return;
      }
      if (mensaje.id === 2) {
        if (mensaje.type === 'error') return terminar(new Error(mensaje.error || 'Consulta rechazada'));
        terminar(null, mensaje.payload);
      }
    };

    ws.onerror = () => terminar(new Error('No se pudo conectar con la tele por webOS'));
  });
}

function consultar(url, clientKey, uri, timeoutMs) {
  return ejecutar(url, clientKey, uri, null, timeoutMs);
}

module.exports = { ejecutar, consultar };
