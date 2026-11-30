'use strict';

// Adaptadores de ejemplo. El resto de Mati no cambia al cambiar de cerebro.
// Anthropic es cloud: rompe offline. OpenCode puede usar el proveedor configurado.

function crearCerebroNoConfigurado(id, offline, mensaje) {
  return {
    id,
    offline,
    supportsTools: true,
    async chat() { throw new Error(`${id}: ${mensaje}`); }
  };
}

function crearCerebrosExternos() {
  return {
    anthropic: crearCerebroNoConfigurado('anthropic', false, 'requiere API key e internet. No apto para modo offline.'),
    opencode: crearCerebroNoConfigurado('opencode', false, 'conectar mediante OpenCode SDK/API y elegir proveedor en config.')
  };
}

module.exports = { crearCerebrosExternos };
