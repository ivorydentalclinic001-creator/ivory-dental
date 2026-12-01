// ===== عيادة آيفوري – نظام حجز المواعيد =====
// الحجوزات بتتسجل في شيت "Bookings" في ملف جوجل شيت «حجوزات عيادة آيفوري».
// عشان تلغي حجز وترجّع الميعاد متاح: اكتب "ملغي" في عمود الحالة.

const SHEET_NAME = 'Bookings';
const NOTIFY_EMAIL = 'ivorydentalclinic001@gmail.com'; // إيميل يوصله إشعار بكل حجز جديد (سيبه فاضي '' لو مش عايز)
const TZ = 'Africa/Cairo';
const OPEN_DAYS = [6, 0, 1, 2, 3, 4]; // السبت للخميس (الجمعة إجازة)
const START_HOUR = 14, END_HOUR = 21;  // من ٢ الضهر لـ ٩ بالليل (آخر ميعاد يبدأ ٨)
const SLOT_HOURS = 1.5;               // مدة كل ميعاد: ساعة ونص
const DAYS_AHEAD = 14;
const CANCELLED = 'ملغي';

function doGet(e) {
  if (e && e.parameter && e.parameter.action === 'taken') return json_({ taken: getTaken() });
  return json_({ ok: true, service: 'Ivory booking API' });
}

function doPost(e) {
  let data = {};
  try { data = JSON.parse((e && e.postData && e.postData.contents) || '{}'); } catch (err) {}
  return json_(book(data));
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// بيفتح شيت الحجوزات، ولو مش موجود بيعمله أول مرة
function spreadsheet_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('SHEET_ID');
  if (id) { try { return SpreadsheetApp.openById(id); } catch (e) {} }
  const active = SpreadsheetApp.getActive();
  if (active) return active;
  const created = SpreadsheetApp.create('حجوزات عيادة آيفوري');
  props.setProperty('SHEET_ID', created.getId());
  return created;
}

// شغّل الدالة دي مرة واحدة من المحرر عشان تعمل الشيت وتاخد الصلاحيات
function setup() {
  const sh = getSheet_();
  Logger.log('شيت الحجوزات: ' + sh.getParent().getUrl());
}

function getSheet_() {
  const ss = spreadsheet_();
  let sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) {
    sh = ss.insertSheet(SHEET_NAME);
    sh.appendRow(['وقت الحجز', 'اليوم', 'الساعة', 'الخدمة', 'الاسم', 'الموبايل', 'ملاحظات', 'الحالة']);
    sh.setFrozenRows(1);
    sh.getRange('A1:H1').setFontWeight('bold');
    sh.setRightToLeft(true);
  }
  if (!sh.getRange('I1').getValue()) {
    sh.getRange('I1:K1').setValues([['السن', 'النوع', 'Easy Doctor']]).setFontWeight('bold');
  }
  return sh;
}

// المواعيد المحجوزة (غير الملغية) بصيغة "YYYY-MM-DD|HH:MM"
function getTaken() {
  const sh = getSheet_();
  const last = sh.getLastRow();
  if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, 8).getDisplayValues()
    .filter(r => r[1] && r[2] && String(r[7]).trim() !== CANCELLED)
    .map(r => r[1] + '|' + r[2]);
}

function book(data) {
  data = data || {};
  const clean = v => String(v == null ? '' : v).replace(/^[=+\-@]+/, '').trim().slice(0, 300);
  const date = clean(data.date), time = clean(data.time);
  const name = clean(data.name), phone = clean(data.phone), service = clean(data.service), notes = clean(data.notes);
  const age = parseInt(data.age, 10) || '', gender = ['ذكر', 'أنثى'].indexOf(clean(data.gender)) >= 0 ? clean(data.gender) : '';

  // تحقق من البيانات
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time) || !name || phone.replace(/\D/g, '').length < 10) {
    return { ok: false, reason: 'invalid', message: 'البيانات ناقصة، راجعها وجرّب تاني.' };
  }
  const [y, m, d] = date.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  const slotHour = hh + mm / 60;
  const dayOfWeek = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  if (OPEN_DAYS.indexOf(dayOfWeek) < 0 || slotHour < START_HOUR || slotHour > END_HOUR - 1 || (mm !== 0 && mm !== 30)) {
    return { ok: false, reason: 'invalid', message: 'الميعاد ده بره مواعيد العيادة.' };
  }
  const nowKey = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm');
  const maxKey = Utilities.formatDate(new Date(Date.now() + DAYS_AHEAD * 864e5), TZ, 'yyyy-MM-dd');
  if (date + ' ' + time <= nowKey || date > maxKey) {
    return { ok: false, reason: 'invalid', message: 'الميعاد ده مش متاح، اختار ميعاد تاني.' };
  }

  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
  } catch (e) {
    return { ok: false, reason: 'busy', message: 'فيه ضغط دلوقتي، جرّب تاني بعد ثواني.' };
  }
  try {
    // كل حجز بياخد ساعة ونص: ممنوع أي ميعاد يتداخل مع حجز موجود
    const booked = getTaken().filter(k => k.indexOf(date + '|') === 0)
      .map(k => { const p = k.split('|')[1].split(':').map(Number); return p[0] + p[1] / 60; });
    if (booked.some(b => Math.abs(b - slotHour) < SLOT_HOURS - 1e-9)) {
      return { ok: false, reason: 'taken', message: 'الميعاد ده لسه اتحجز حالاً، اختار ميعاد تاني.' };
    }
    // الميعاد لازم يكون على راس ساعة، أو لازق في حجز موجود (قبله أو بعده على طول)
    const onHour = mm === 0;
    const adjacent = booked.some(b => Math.abs(Math.abs(b - slotHour) - SLOT_HOURS) < 1e-9);
    if (!onHour && !adjacent) {
      return { ok: false, reason: 'invalid', message: 'الميعاد ده مش متاح، اختار ميعاد تاني.' };
    }
    const sh = getSheet_();
    const row = sh.getLastRow() + 1;
    const range = sh.getRange(row, 1, 1, 11);
    range.setNumberFormat('@');
    range.setValues([[Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm'), date, time, service, name, phone, notes, 'جديد', String(age), gender, '']]);
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }

  if (NOTIFY_EMAIL) {
    try {
      MailApp.sendEmail(NOTIFY_EMAIL, 'حجز جديد: ' + name + ' – ' + date + ' ' + time,
        'حجز جديد من موقع العيادة\n\nالاسم: ' + name + '\nالموبايل: ' + phone + '\nالسن: ' + age + ' – ' + gender + '\nالخدمة: ' + service +
        '\nاليوم: ' + date + '\nالساعة: ' + time + (notes ? '\nملاحظات: ' + notes : '') +
        '\n\nكل الحجوزات في الشيت: ' + spreadsheet_().getUrl());
    } catch (e) { /* الحجز اتسجل حتى لو الإيميل فشل */ }
  }
  return { ok: true };
}
