// Энергосистема Киева: сколько света хватает городу и какие графики отключений.
// Чистая функция без DOM — работает и в браузере (window.KyivPower), и в node (require).
(function (root) {
  const clamp01 = x => Math.max(0, Math.min(1, x));

  // grid — kyiv/data/grid.json; s — состояние:
  // { date:'2025-01-10', season:'winter'|'summer', damage:{id:0..1}, nationalFactor:0..1 (сколько энергосистема страны может дать Киеву) }
  function powerState(grid, s) {
    const dmg = id => clamp01((s.damage || {})[id] || 0);
    const plants = grid.plants.filter(p => !(p.destroyed && s.date >= p.destroyed));
    const localMW = plants.reduce((a, p) => a + p.mw * (1 - dmg(p.id)), 0);
    const importMW = grid.imports.reduce((a, r) => a + r.mw * (1 - dmg(r.id)), 0) * clamp01(s.nationalFactor ?? 1);
    const supplyMW = localMW + importMW;

    const kw = grid.demand_kw_per_person[s.season || 'winter'];
    const demandMW = grid.districts.reduce((a, d) => a + d.pop * kw / 1000, 0);
    const criticalMW = demandMW * grid.critical_share; // больницы, насосы водоканала, метро, котельные — первыми

    const criticalServed = clamp01(supplyMW / criticalMW);
    const deficit = clamp01(1 - (supplyMW - criticalMW) / (demandMW - criticalMW)); // доля времени без света у обычных потребителей
    const cityOff = Math.round(24 * deficit);

    const districts = {};
    for (const d of grid.districts) {
      // если разбит свой узел кольца — район темнеет сильнее города, даже когда мощности хватает
      const offHours = Math.max(cityOff, Math.round(24 * dmg(d.ring)));
      districts[d.id] = { offHours, water: criticalServed * (1 - dmg(d.ring) / 2) };
    }

    // 6 очередей; у очереди q отключение идёт блоком, сдвинутым на q*(24/queues) часов
    const n = grid.queues, schedule = [];
    for (let q = 0; q < n; q++) {
      const hours = Array(24).fill(true);
      for (let h = 0; h < cityOff; h++) hours[(q * 24 / n + h) % 24 | 0] = false;
      schedule.push(hours);
    }
    return { supplyMW: Math.round(supplyMW), demandMW: Math.round(demandMW), deficit, criticalServed, cityOff, districts, schedule };
  }

  const api = { powerState };
  if (typeof module !== 'undefined') module.exports = api; else root.KyivPower = api;
})(this);
