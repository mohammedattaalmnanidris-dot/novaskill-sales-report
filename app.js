const { DATA, period, scenario, staff } = Calc;
const $ = (id) => document.getElementById(id);
const nf = (v, d = 0) => v.toLocaleString("ru-RU", { minimumFractionDigits: d, maximumFractionDigits: d });
const pct = (v) => (v > 0 ? "+" : "") + nf(v * 100) + "\u00a0%";
const plural = (n, one, few, many) => {
  const a = n % 10, b = n % 100;
  return a === 1 && b !== 11 ? one : a > 1 && a < 5 && (b < 12 || b > 14) ? few : many;
};
const mgrs = (n) => `${n} ${plural(n, "менеджер", "менеджера", "менеджеров")}`;
const state = { month: "aug", funnel: "warm", day: "normal", managers: 7 };
const S = staff();

function segment(id, items, key, render) {
  const el = $(id);
  el.innerHTML = items.map(([k, t]) => `<button type="button" data-k="${k}">${t}</button>`).join("");
  el.onclick = (e) => { const b = e.target.closest("button"); if (b) { state[key] = b.dataset.k; render(); } };
}
const mark = (id, k) => document.querySelectorAll(`#${id} button`).forEach((b) => b.setAttribute("aria-pressed", b.dataset.k === k));

/* 1. Поток */
function columns(id, field, color, soft) {
  const W = 440, H = 220, base = 180, max = Math.max(...DATA.order.map((k) => DATA.months[k][field]));
  const slot = W / 3;
  $(id).innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="group" aria-label="${field === "hot" ? "Горячие заявки" : "Тёплые контакты"} по месяцам">
    <line x1="0" x2="${W}" y1="${base}" y2="${base}" stroke="#c2c9d0"/>` + DATA.order.map((k, i) => {
    const v = DATA.months[k][field], h = v / max * 145, w = 24, x = slot * i + slot / 2 - w / 2, y = base - h, on = k === state.month;
    return `<g class="bar" role="button" tabindex="0" data-k="${k}" data-f="${field}" aria-pressed="${on}" aria-label="${DATA.months[k].name}: ${v}">
      <rect x="${slot * i}" y="0" width="${slot}" height="${H}" fill="transparent"/>
      <path class="mark" fill="${on ? color : soft}" d="M${x} ${base}V${y + 4}q0-4 4-4h${w - 8}q4 0 4 4V${base}z"/>
      <text class="v" x="${x + w / 2}" y="${y - 9}" text-anchor="middle">${v}</text>
      <text x="${x + w / 2}" y="${base + 24}" text-anchor="middle" ${on ? 'style="fill:var(--ink);font-weight:650"' : ""}>${DATA.months[k].name}</text></g>`;
  }).join("") + "</svg>";
}
function renderPeriod() {
  const p = period(state.month);
  mark("period", state.month);
  const vs = (d) => d == null ? "начало наблюдения" : `${pct(d)} к ${p.prev.name === "Июнь" ? "июню" : "июлю"}`;
  $("tiles").innerHTML = [
    [nf(p.contacts), `новых контактов в день, ${vs(p.dContacts)}`],
    [nf(p.hot), `горячих заявок в день, ${vs(p.dHot)}`],
    [`≈ ${nf(p.evening)}`, `из них приходят с 18:30 до 22:30, около ${nf(p.eveningPerHour)} в час`],
    [nf(p.managers), `${plural(p.managers, "менеджер нужен", "менеджера нужны", "менеджеров нужно")} в смене на ${nf(p.hours)} ч работы`],
  ].map(([b, s]) => `<div><b>${b}</b><span>${s}</span></div>`).join("");
  columns("chContacts", "contacts", "var(--blue)", "var(--blue-soft)");
  columns("chHot", "hot", "var(--orange)", "var(--orange-soft)");
}
document.querySelector(".charts").addEventListener("click", (e) => pick(e.target.closest(".bar")));
document.querySelector(".charts").addEventListener("keydown", (e) => {
  const b = e.target.closest(".bar");
  if (b && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); pick(b); }
});
function pick(b) {
  if (!b) return;
  const { k, f } = b.dataset;
  state.month = k; renderPeriod();
  document.querySelector(`.bar[data-k="${k}"][data-f="${f}"]`).focus({ preventScroll: true });
}
const tip = $("tip");
document.querySelector(".charts").addEventListener("pointermove", (e) => {
  const b = e.pointerType === "mouse" && e.target.closest(".bar");
  if (!b) { tip.hidden = true; return; }
  const p = period(b.dataset.k), hot = b.dataset.f === "hot", d = hot ? p.dHot : p.dContacts;
  tip.textContent = `${p.name}: ${hot ? p.hot : p.contacts} в день` + (d == null ? "" : `, ${pct(d)} к прошлому месяцу`)
    + (hot ? `. Одна на ${nf(p.perHot, 1)} контакта` : "");
  tip.hidden = false;
  tip.style.left = Math.min(e.clientX + 14, innerWidth - 254) + "px"; tip.style.top = e.clientY + 16 + "px";
});
document.querySelector(".charts").addEventListener("pointerleave", () => { tip.hidden = true; });

/* 3. Воронка */
function renderFunnel() {
  mark("funnelSwitch", state.funnel);
  const f = DATA.funnel[state.funnel], color = state.funnel === "hot" ? "var(--orange)" : "var(--blue)";
  $("fSub").textContent = `Сколько из 100 ${f.of} доходит до каждого этапа.`;
  $("funnel").innerHTML = f.steps.map((v, i) => `<li><span>${DATA.stages[i]}</span>
    <div class="track"><i style="width:${v * 0.86}%;background:${color}"></i><b>${v}</b></div>
    <small>${i ? `${nf(v / f.steps[i - 1] * 100)} % от предыдущего` : ""}</small></li>`).join("");
  $("fNote").textContent = state.funnel === "warm"
    ? "Главная потеря: из 64 начатых диалогов до заказа доходят 18. Здесь нужны сценарий разговора и повторное касание."
    : "До полной оплаты доходят 43 из 100, это в 6 раз больше, чем у тёплых контактов (7). Поэтому горячую заявку менеджер берёт первой.";
}

/* 4. Сценарий */
const STATUS = {
  deficit: ["!", "Дефицит", (r) => `не хватает ${nf(r.need - r.have)} ч в день`],
  balance: ["✓", "Баланс", (r) => `свободно ${nf(r.have - r.need)} ч в день`],
  reserve: ["+", "Резерв", (r) => `свободно ${nf(r.have - r.need)} ч в день`],
};
function renderSim() {
  mark("day", state.day);
  const n = state.managers, r = scenario(n, state.day), [icon, name, text] = STATUS[r.status];
  $("mgr").value = n; $("mgr").setAttribute("aria-valuetext", `${mgrs(n)}, ${name.toLowerCase()}`);
  $("mgrOut").textContent = n; $("minus").disabled = n <= 4; $("plus").disabled = n >= 30;
  $("status").className = "status " + r.status;
  $("status").innerHTML = `<i aria-hidden="true">${icon}</i><span><b>${name}</b>, ${text(r)}</span>`;
  const max = Math.max(r.need, r.have);
  $("bars").innerHTML = [["Нужно полезных часов", r.need, "var(--navy)"], ["Есть у смены", r.have, "var(--blue)"]]
    .map(([t, v, c]) => `<div><span>${t}</span><b>${nf(v)} ч</b><em><i style="width:${v / max * 100}%;background:${c}"></i></em></div>`).join("");
  $("mini").innerHTML = [[`${nf(r.load * 100)} %`, "загрузка менеджера"], [`${nf(r.perManager, 1)} ч`, "работы на человека при норме 7 ч"],
    [nf(r.contactsPer), "контактов на человека в день"]].map(([b, s]) => `<div><dt>${s}</dt><dd>${b}</dd></div>`).join("");
  $("fit").hidden = n === r.required;
  $("fit").textContent = `Поставить нужное число: ${r.required}`;
}
const setN = (n) => { state.managers = Math.min(30, Math.max(4, n)); renderSim(); };
$("mgr").oninput = (e) => setN(+e.target.value);
$("minus").onclick = () => setN(state.managers - 1);
$("plus").onclick = () => setN(state.managers + 1);
$("fit").onclick = () => { setN(scenario(1, state.day).required); $("mgr").focus({ preventScroll: true }); };

/* Тексты, которые зависят от расчёта */
$("hShift").textContent = S.shift; $("hBase").textContent = S.base52; $("hStaff").textContent = S.withReserve;
$("vendor").textContent = `9,2 менеджера по 7 полезных часов дают около ${nf(S.vendorHours)} ч при потребности 48 ч. Часов достаточно, поэтому простое увеличение смены скорость не исправит.`;
$("calc").innerHTML = [
  [nf(S.exact, 1), `48 ч ÷ 7 ч. Округляем до ${S.shift} человек в смене`],
  [S.weekly, `смен в неделю: ${S.shift} × 7 дней`],
  [S.base52, `базовый штат 5/2: ${S.weekly} ÷ 5 = ${nf(S.weekly / 5, 1)}`],
  [S.withReserve, `с резервом 20 %: ${nf(S.weekly / 5, 1)} × 1,2 = ${nf(S.weekly / 5 * 1.2, 1)}`],
].map(([b, s]) => `<li><b>${b}</b><span>${s}</span></li>`).join("");
const L = scenario(1, "launch").required, P = scenario(1, "peak").required;
$("calcNote").textContent = `Если сотрудник работает 6 смен в неделю, базовый штат равен ${S.base61}: ${S.weekly} ÷ 6 = ${nf(S.weekly / 6, 1)}. В день запуска нужно ${L} человек, на максимальном пике ${P}. Такая смена нужна только на 1–2 дня, поэтому запуски закрывает подрядчик.`;
$("finalText").textContent = `Нанять ${S.withReserve} менеджеров, поставить основную смену на вечер и отдавать подрядчику только дни запусков.`;
$("recBig").textContent = `Переходить на собственную команду: ${S.shift} менеджеров в смене, ${S.withReserve} в штате. Подрядчика сохранить для запусков.`;
$("recWhy").innerHTML = [
  "Только 6 % клиентов получают ответ за 15 минут, медиана 8 ч 40 мин.",
  `У подрядчика около ${nf(S.vendorHours)} ч мощности при потребности 48 ч. Вероятная причина задержек в графике и приоритетах, а ими удобнее управлять внутри компании.`,
  "Из 100 горячих заявок оплачивают 43, из 100 тёплых контактов 7. Поэтому скорость важнее всего для горячих заявок.",
].map((t) => `<li>${t}</li>`).join("");
$("recPlan").innerHTML = [
  "Пилот: 4 своих менеджера на вечернее окно 18:30–22:30, все горячие заявки идут им. Подрядчик ведёт остальное.",
  `Набор до ${S.base52} человек и передача обычного потока. Цель: ответ на горячую заявку за 15 минут.`,
  `Доведение штата до ${S.withReserve}. Договор с подрядчиком остаётся на дни запусков: нужно ${L} человек в смене, на пике до ${P}.`,
].map((t) => `<li>${t}</li>`).join("");

const dlg = $("rec");
document.querySelectorAll("[data-open-rec]").forEach((b) => b.onclick = () => { dlg.showModal(); dlg.scrollTop = 0; });
dlg.addEventListener("click", (e) => { if (e.target === dlg || e.target.closest("[data-close]")) dlg.close(); });
document.querySelector("[data-goto]").onclick = () => { dlg.close(); state.day = "normal"; setN(S.shift); $("t4").scrollIntoView({ block: "start" }); };

segment("period", DATA.order.map((k) => [k, DATA.months[k].name]), "month", renderPeriod);
segment("funnelSwitch", Object.entries(DATA.funnel).map(([k, v]) => [k, v.name]), "funnel", renderFunnel);
segment("day", Object.entries(DATA.days).map(([k, v]) => [k, v.name]), "day", renderSim);
renderPeriod(); renderFunnel(); renderSim();
