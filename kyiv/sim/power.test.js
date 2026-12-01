// node kyiv/sim/power.test.js
const assert = require('assert');
const { powerState } = require('./power');
const grid = require('../data/grid.json');

// мирное лето 2022 — света хватает всем
const calm = powerState(grid, { date: '2022-10-01', season: 'summer', damage: {}, nationalFactor: 1 });
assert.strictEqual(calm.cityOff, 0, 'без ударов отключений нет');
assert.strictEqual(calm.criticalServed, 1);

// зима после потери Трипольской ТЭС и ударов по ТЭЦ — графики
const winter = powerState(grid, { date: '2025-01-10', season: 'winter', damage: { tpp5: 1, tpp6: 0.7 }, nationalFactor: 0.6 });
assert(winter.cityOff > 0 && winter.cityOff < 24, 'зимой с ударами есть отключения, но не сутки');
assert.strictEqual(winter.criticalServed, 1, 'критическая инфраструктура запитана первой');
assert(winter.schedule.every(q => q.filter(on => !on).length === winter.cityOff), 'у каждой очереди одинаковое время без света');

// узел кольца разбит — его районы темнее остальных
const ring = powerState(grid, { date: '2022-10-01', season: 'summer', damage: { 'ring-n': 1 }, nationalFactor: 1 });
assert.strictEqual(ring.districts.desnianskyi.offHours, 24);
assert(ring.districts.solomianskyi.offHours < 24);

// полный блэкаут — без света даже насосы
const black = powerState(grid, { date: '2022-11-23', season: 'winter', damage: { tpp5: 1, tpp6: 1, darnytsia: 1, 'kyiv-hpp': 1, trypillia: 1 }, nationalFactor: 0 });
assert.strictEqual(black.cityOff, 24);
assert(black.criticalServed < 1 && black.districts.obolonskyi.water < 1, 'без света падает вода');

console.log('power OK', { calm: calm.cityOff, winter: winter.cityOff, supply: winter.supplyMW, demand: winter.demandMW });
