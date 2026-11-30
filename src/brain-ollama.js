'use strict';

function crearCerebroOllama(config, log) {
  const host = config.ollama.host.replace(/\/$/, '');

  async function chat(modelo, mensajes, registro, opts = {}) {
    const pasos = [];
    let historial = [...mensajes];
    const maxLlamadas = opts.maximoLlamadasHerramienta || config.router.maximoLlamadasHerramienta || 3;

    for (let i = 0; i <= maxLlamadas; i++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 180000);
      let resp;
      try {
        resp = await fetch(`${host}/api/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            model: modelo,
            stream: false,
            messages: historial,
            tools: registro.definiciones,
            options: config.ollama.opciones || {}
          })
        });
      } finally {
        clearTimeout(timer);
      }

      if (!resp.ok) throw new Error(`Ollama HTTP ${resp.status}: ${(await resp.text()).slice(0, 300)}`);
      const data = await resp.json();
      const msg = data.message || {};
      const content = String(msg.content || '');
      const calls = msg.tool_calls || [];

      if (!calls.length) {
        log.escribir({ tipo: 'cerebro', proveedor: 'ollama-local', modelo, estado: 'respuesta', caracteres: content.length });
        return { texto: content, pasos, modelo };
      }

      historial.push({ role: 'assistant', content, tool_calls: calls });
      for (const call of calls) {
        const fn = call.function || {};
        const nombre = fn.name;
        let args = fn.arguments || {};
        if (typeof args === 'string') { try { args = JSON.parse(args); } catch { args = {}; } }
        const resultado = await registro.ejecutar(nombre, args);
        pasos.push({ herramienta: nombre, args, resultado });
        historial.push({ role: 'tool', content: JSON.stringify(resultado) });
      }
    }

    throw new Error('Se alcanzó el límite de llamadas a herramientas');
  }

  return { id: 'ollama-local', offline: true, supportsTools: true, chat };
}

module.exports = { crearCerebroOllama };
