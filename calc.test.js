// node --test
const test = require("node:test"), a = require("node:assert/strict"), C = require("./calc.js");
test("штат: 7 в смене, 10 при 5/2, 9 при 6 сменах, 12 с резервом", () => {
  const s = C.staff();
  a.deepEqual([s.shift, s.weekly, s.base52, s.base61, s.withReserve], [7, 49, 10, 9, 12]);
});
test("август: 9,8 контакта на горячую заявку, 7 менеджеров", () => {
  const p = C.period("aug");
  a.equal(p.perHot.toFixed(1), "9.8"); a.equal(p.managers, 7); a.equal(Math.round(p.evening), 113);
});
test("июнь и июль масштабируются от августа", () => a.deepEqual(["jun", "jul"].map(k => C.period(k).managers), [4, 5]));
test("статусы: 6 дефицит, 7 и 8 баланс, 9 резерв", () =>
  a.deepEqual([6, 7, 8, 9].map(n => C.scenario(n, "normal").status), ["deficit", "balance", "balance", "reserve"]));
test("запуск и пик требуют 17 и 27 человек", () =>
  a.deepEqual(["launch", "peak"].map(d => C.scenario(10, d).required), [17, 27]));
