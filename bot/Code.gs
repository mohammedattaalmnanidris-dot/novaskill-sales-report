/**
 * Telegram-бот: каждый присланный email записывается на лист «Задача 2» этой таблицы.
 * Свойства скрипта (Настройки проекта → Свойства скрипта):
 *   BOT_TOKEN  — токен от @BotFather
 *   WEBAPP_URL — адрес веб-приложения после развёртывания (заканчивается на /exec)
 * Затем один раз запустить функцию setup.
 */
const SHEET_ID = '1s3fu7Zf_RpbOCdoBik7zFiFR-LeyyxyTu76TPetxppA';
const SHEET_NAME = 'Задача 2';
const EMAIL = /[\p{L}\p{N}][\p{L}\p{N}._%+\-]*@[\p{L}\p{N}](?:[\p{L}\p{N}\-]*[\p{L}\p{N}])?(?:\.[\p{L}\p{N}](?:[\p{L}\p{N}\-]*[\p{L}\p{N}])?)*\.[\p{L}]{2,}/gu;

const props = () => PropertiesService.getScriptProperties();

function setup() {
  const url = (props().getProperty('WEBAPP_URL') || '').trim();
  if (!/^https:\/\/script\.google\.com\/.+\/exec$/.test(url)) throw new Error('Заполните WEBAPP_URL: адрес должен заканчиваться на /exec');
  let key = props().getProperty('HOOK_KEY');
  if (!key) { key = Utilities.getUuid(); props().setProperty('HOOK_KEY', key); }
  tg('setWebhook', { url: url + '?key=' + key, allowed_updates: ['message'], drop_pending_updates: true, max_connections: 5 });
  tg('setMyCommands', { commands: [{ command: 'start', description: 'Как пользоваться ботом' }] });
  console.log('Готово. Бот: @' + tg('getMe', {}).username);
}

function doPost(e) {
  // Ответ через HtmlService: ContentService отвечает редиректом 302, и Telegram повторяет запрос.
  const done = HtmlService.createHtmlOutput('ok');
  const key = props().getProperty('HOOK_KEY');
  if (!key || !e || !e.parameter || e.parameter.key !== key) return done;
  let chat = null;
  try {
    const update = JSON.parse(e.postData.contents), msg = update.message;
    if (!msg) return done;
    chat = msg.chat.id;
    const cache = CacheService.getScriptCache(), id = 'u' + update.update_id;
    if (cache.get(id)) return done;       // Telegram прислал то же событие повторно
    const answer = handle(msg.text || msg.caption || '');
    cache.put(id, '1', 21600);
    tg('sendMessage', { chat_id: chat, text: answer });
  } catch (err) {
    console.error(err);
    if (chat) try { tg('sendMessage', { chat_id: chat, text: 'Не получилось сохранить. Отправьте email ещё раз через минуту.' }); } catch (_) {}
  }
  return done;
}

function handle(text) {
  if (/^\/start/.test(text)) return 'Здравствуйте! Отправьте email, и он появится в Google Таблице на листе «Задача 2». Можно прислать несколько адресов в одном сообщении.';
  const emails = [...new Set(text.match(EMAIL) || [])].filter((m) => m.length <= 254 && !m.includes('..')).slice(0, 20);
  if (!emails.length) return 'Не вижу email в сообщении. Пример: name@example.com';
  save(emails);
  return (emails.length === 1 ? 'Записал: ' : 'Записал адреса: ') + emails.join(', ');
}

function save(emails) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);                   // два сообщения одновременно не попадут в одну строку
  try {
    const sheet = SpreadsheetApp.openById(SHEET_ID).getSheetByName(SHEET_NAME);
    const now = Utilities.formatDate(new Date(), 'Europe/Moscow', 'dd.MM.yyyy HH:mm:ss');
    sheet.getRange(sheet.getLastRow() + 1, 1, emails.length, 2).setNumberFormat('@').setValues(emails.map((m) => [now, m]));
    SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
}

function tg(method, body) {
  const res = UrlFetchApp.fetch('https://api.telegram.org/bot' + props().getProperty('BOT_TOKEN') + '/' + method,
    { method: 'post', contentType: 'application/json', payload: JSON.stringify(body), muteHttpExceptions: true });
  const data = JSON.parse(res.getContentText());
  if (!data.ok) throw new Error('Telegram ' + method + ': ' + data.description);
  return data.result;
}
