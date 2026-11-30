'use strict';

// Servidor local: solo escucha en 127.0.0.1. No expone Mati a la red.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const PUERTO = 8765;
const RAIZ = __dirname;
const MAXIMO = 10000;

function responder(res, codigo, datos) {
  res.writeHead(codigo, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(datos));
}

function pagina(res) {
  const archivo = path.join(RAIZ, 'interfaz.html');
  fs.readFile(archivo, (err, contenido) => {
    if (err) return responder(res, 500, { ok: false, error: 'No se pudo leer interfaz.html' });
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(contenido);
  });
}

function ejecutarMati(prompt, permitir, voz) {
  return new Promise((resolve, reject) => {
    const args = ['src/mati.js', prompt, '--json'];
    if (permitir) args.push('--yes');
    if (voz) args.push('--voice');

    const hijo = spawn(process.execPath, args, {
      cwd: RAIZ,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env }
    });

    let salida = '';
    let errores = '';
    let terminado = false;

    const timer = setTimeout(() => {
      if (terminado) return;
      terminado = true;
      try { hijo.kill(); } catch {}
      reject(new Error('Mati tardó demasiado en responder'));
    }, 180000);

    hijo.stdout.on('data', c => { salida += c; });
    hijo.stderr.on('data', c => { errores += c; });
    hijo.on('error', e => {
      if (terminado) return;
      terminado = true;
      clearTimeout(timer);
      reject(e);
    });
    hijo.on('close', () => {
      if (terminado) return;
      terminado = true;
      clearTimeout(timer);
      try {
        const inicio = salida.indexOf('{');
        const fin = salida.lastIndexOf('}');
        if (inicio < 0 || fin < inicio) throw new Error(errores.trim() || 'Mati no devolvió JSON');
        resolve(JSON.parse(salida.slice(inicio, fin + 1)));
      } catch (e) {
        reject(new Error(e.message));
      }
    });
  });
}

const servidor = http.createServer((req, res) => {
  const url = new URL(req.url, `http://127.0.0.1:${PUERTO}`);

  if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/interfaz.html')) {
    return pagina(res);
  }
  if (req.method === 'GET' && url.pathname === '/api/ping') {
    return responder(res, 200, { ok: true, nombre: 'Mati', puerto: PUERTO });
  }
  if (req.method === 'POST' && url.pathname === '/api/mati') {
    let cuerpo = '';
    req.on('data', c => {
      cuerpo += c;
      if (cuerpo.length > MAXIMO) req.destroy();
    });
    req.on('end', async () => {
      try {
        const datos = JSON.parse(cuerpo || '{}');
        const prompt = String(datos.prompt || '').trim();
        if (!prompt || prompt.length > 500) throw new Error('Escribí una consulta de hasta 500 caracteres');
        const resultado = await ejecutarMati(prompt, !!datos.permitir, !!datos.voz);
        responder(res, 200, resultado);
      } catch (e) {
        responder(res, 400, { ok: false, error: e.message });
      }
    });
    return;
  }
  responder(res, 404, { ok: false, error: 'No encontrado' });
});

servidor.listen(PUERTO, '127.0.0.1', () => {
  console.log(`Mati UI: http://127.0.0.1:${PUERTO}/`);
});
