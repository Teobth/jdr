const { loadData, saveAndBroadcast } = require('../core/persistence');
const { FILES } = require('../core/config');

/** Niveau de dépérissement du site : 1 (intact) à 4 (en ruine). Propre à chaque histoire. */
const borner = (n) => Math.min(4, Math.max(1, Math.round(Number(n)) || 1));

class AtmosphereStore {
    constructor(wss) {
        this.wss = wss;
        this.data = { niveau: borner(loadData(FILES.ATMOSPHERE, {})?.niveau) };
    }

    getNiveau() {
        return this.data.niveau;
    }

    regler(niveau) {
        const n = Number(niveau);
        if (!Number.isInteger(n) || n < 1 || n > 4) return;
        this.data = { niveau: n };
        saveAndBroadcast(this.wss, FILES.ATMOSPHERE, 'UPDATE_ATMOSPHERE', this.data);
    }
}

module.exports = { AtmosphereStore };
