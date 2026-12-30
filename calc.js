// Исходные цифры задания и все расчёты. Страница берёт числа только отсюда, поэтому они не расходятся.
(function (root) {
  const DATA = {
    months: {
      jun: { name: "Июнь", inName: "в июне", contacts: 92, hot: 9 },
      jul: { name: "Июль", inName: "в июле", contacts: 127, hot: 14 },
      aug: { name: "Август", inName: "в августе", contacts: 176, hot: 18 },
    },
    order: ["jun", "jul", "aug"],
    eveningShare: 0.64, eveningHours: 4,
    days: {
      normal: { name: "Обычный день", contacts: 176 },
      launch: { name: "День запуска", contacts: 420 },
      peak: { name: "Максимальный пик", contacts: 690 },
    },
    funnel: {
      warm: { name: "Тёплые контакты", of: "тёплых контактов", steps: [100, 64, 18, 7] },
      hot: { name: "Горячие заявки", of: "горячих заявок", steps: [100, 82, 61, 43] },
    },
    stages: ["Обращение", "Начали диалог", "Оформили заказ или внесли деньги", "Полностью оплатили за 14 дней"],
    needHours: 48,      // полезных часов в день при текущем (августовском) потоке
    shiftHours: 7,      // полезных часов менеджера за смену
    vendorShift: 9.2,
    reserve: 0.2,       // допущение автора: отпуска, болезни, небольшие пики
  };
  const hoursFor = (contacts) => DATA.needHours * contacts / DATA.months.aug.contacts;
  const managersFor = (contacts) => Math.ceil(hoursFor(contacts) / DATA.shiftHours - 1e-9);

  function period(key) {
    const m = DATA.months[key], i = DATA.order.indexOf(key), prev = i ? DATA.months[DATA.order[i - 1]] : null;
    return {
      ...m, perHot: m.contacts / m.hot, evening: m.contacts * DATA.eveningShare,
      eveningPerHour: m.contacts * DATA.eveningShare / DATA.eveningHours,
      hours: hoursFor(m.contacts), managers: managersFor(m.contacts),
      dContacts: prev && m.contacts / prev.contacts - 1, dHot: prev && m.hot / prev.hot - 1, prev,
    };
  }
  function scenario(managers, day) {
    const contacts = DATA.days[day].contacts, need = hoursFor(contacts), have = managers * DATA.shiftHours;
    const load = need / have;
    return {
      need, have, load, perManager: need / managers, contactsPer: contacts / managers,
      required: managersFor(contacts),
      status: load > 1 ? "deficit" : load >= 0.85 ? "balance" : "reserve",
    };
  }
  function staff() {
    const exact = DATA.needHours / DATA.shiftHours, shift = Math.ceil(exact), weekly = shift * 7;
    return {
      exact, shift, weekly, base52: Math.ceil(weekly / 5), base61: Math.ceil(weekly / 6),
      withReserve: Math.ceil(weekly / 5 * (1 + DATA.reserve)),
      vendorHours: DATA.vendorShift * DATA.shiftHours, vendorLoad: DATA.needHours / (DATA.vendorShift * DATA.shiftHours),
    };
  }
  const api = { DATA, period, scenario, staff, hoursFor, managersFor };
  if (typeof module !== "undefined") module.exports = api; else root.Calc = api;
})(this);
