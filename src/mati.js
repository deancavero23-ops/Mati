'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawn, execFileSync } = require('child_process');
const { auditor } = require('./audit');
const { crearPuerta } = require('./permissions');
const { crearRegistro } = require('./tools');
const { elegirModelo } = require('./router');
const { crearCerebroOllama } = require('./brain-ollama');
const { crearCerebrosExternos } = require('./cerebros-externos');

function parsear(argv) {
  const opts = { yes: false, json: false, voice: false, model: null, brain: null };
  const words = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--yes' || a === '-y') opts.yes = true;
    else if (a === '--json') opts.json = true;
    else if (a === '--voice') opts.voice = true;
    else if (a === '--model' || a === '-m') opts.model = argv[++i];
    else if (a === '--brain' || a === '-b') opts.brain = argv[++i];
    else words.push(a);
  }
  return { opts, prompt: words.join(' ') };
}

function hablar(config, texto) {
  const tmp = path.resolve(__dirname, '..', 'tmp');
  fs.mkdirSync(tmp, { recursive: true });
  const txt = path.join(tmp, 'mati-respuesta.txt');
  const wav = path.join(tmp, 'mati-respuesta.wav');
  fs.writeFileSync(txt, texto, 'utf8');
  execFileSync('powershell.exe', [
    '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', config.voz.script,
    '-Archivo', txt, '-Salida', wav, '-Estilo', config.voz.estilo || 'dulce'
  ], { stdio: 'ignore' });
  const seguro = wav.replace(/'/g, "''");
  spawn('powershell.exe', ['-NoProfile', '-Command', `Start-Process -FilePath '${seguro}'`], { detached: true, stdio: 'ignore' }).unref();
  return wav;
}

async function main() {
  const { opts, prompt: promptArg } = parsear(process.argv.slice(2));
  let prompt = promptArg.trim();
  if (!prompt && !process.stdin.isTTY) {
    let buf = '';
    for await (const chunk of process.stdin) buf += chunk;
    prompt = buf.trim();
  }
  if (!prompt) {
    console.error('Uso: node src/mati.js "pregunta" [--yes] [--json] [--voice] [--model NAME] [--brain ID]');
    process.exit(2);
  }

  const config = JSON.parse(fs.readFileSync(path.resolve(__dirname, '..', 'config.json'), 'utf8'));
  const log = auditor(config.bitacora);
  const puerta = crearPuerta(config, log, opts);
  const registro = crearRegistro(config, puerta, log);
  const decision = elegirModelo(config, prompt, opts, log);

  const cerebros = { 'ollama-local': crearCerebroOllama(config, log), ...crearCerebrosExternos() };
  const idCerebro = opts.brain || config.cerebroPorDefecto || 'ollama-local';
  const cerebro = cerebros[idCerebro];
  if (!cerebro) throw new Error(`Cerebro desconocido: ${idCerebro}`);

  log.escribir({ tipo: 'sesion', cerebro: idCerebro, modelo: decision.modelo, prompt: prompt.slice(0, 300) });

  const messages = [
    { role: 'system', content: 'Sos Mati, un asistente local en español. Respondé breve y claro. Si el usuario pregunta por memoria, RAM, CPU, estado del equipo o archivos, usá la herramienta correspondiente ANTES de responder; no inventes datos. Para leer una nota usá read_allowed_file. Para abrir notepad, calc o explorer usá open_app. Nunca reveles secretos ni accedas a rutas fuera de las permitidas.' },
    { role: 'user', content: prompt }
  ];

  const resultado = await cerebro.chat(decision.modelo, messages, registro, opts);

  if (opts.voice || config.voz.hablarPorDefecto) hablar(config, resultado.texto);

  const salida = {
    ok: true,
    cerebro: idCerebro,
    modelo: decision.modelo,
    motivo: decision.motivo,
    ramLibreGB: decision.ramLibreGB,
    prompt,
    pasos: resultado.pasos,
    respuesta: resultado.texto,
    bitacora: path.resolve(__dirname, '..', config.bitacora)
  };

  if (opts.json) console.log(JSON.stringify(salida, null, 2));
  else {
    console.log(`Mati (${decision.modelo}): ${resultado.texto}`);
    if (resultado.pasos.length) console.log(`Herramientas usadas: ${resultado.pasos.map(p => p.herramienta).join(', ')}`);
  }
}

main().catch(e => {
  console.error('Mati error:', e.message);
  process.exit(1);
});
