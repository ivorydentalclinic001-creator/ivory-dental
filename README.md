# Ivory Dental Clinic – موقع حجز المواعيد

موقع عيادة آيفوري لطب الأسنان (شبين الكوم – ميدان شرف – برج التميز – الدور السادس).
المرضى بيحجزوا أونلاين، والمواعيد المحجوزة بتتقفل تلقائياً عند الباقيين.

## مكونات المشروع
- `index.html` و `logo.jpg`: الموقع نفسه، مستضاف مجاناً على **GitHub Pages**.
- `apps-script/Code.gs`: الجزء اللي بيسجل الحجوزات في **Google Sheet** ويمنع الحجز المكرر ويبعت إيميل بكل حجز. مستضاف مجاناً على **Google Apps Script**.

## التشغيل (مرة واحدة)

### ١) تشغيل نظام الحجوزات على جوجل
1. افتح https://sheets.new بحساب العيادة وسمّيه «حجوزات آيفوري».
2. Extensions ← Apps Script، وامسح اللي في `Code.gs` وانسخ مكانه محتوى `apps-script/Code.gs`.
3. Save، وبعدين Deploy ← New deployment ← Web app:
   - Execute as: **Me**
   - Who has access: **Anyone**
4. Deploy ووافق على الصلاحيات (لو ظهر «Google hasn't verified this app»: Advanced ← Go to…).
5. انسخ رابط الـ Web app (آخره `/exec`).

### ٢) ربط الموقع بالنظام
في `index.html` دوّر على السطر:
```js
const API_URL='';
```
وحط الرابط بين العلامتين، مثلاً:
```js
const API_URL='https://script.google.com/macros/s/XXXXXXXX/exec';
```

### ٣) نشر الموقع على GitHub Pages
Settings ← Pages ← Source: **Deploy from a branch** ← Branch: `main` / `(root)` ← Save.
بعد دقيقة الموقع هيبقى على: `https://<اسم-الحساب>.github.io/<اسم-الريبو>/`

## إدارة الحجوزات
- كل حجز بيظهر في شيت **Bookings** وبيوصل إيميل على ivorydentalclinic001@gmail.com.
- لإلغاء حجز وإرجاع الميعاد متاح: اكتب **ملغي** في عمود «الحالة».
- المواعيد: السبت للخميس من ٢ الضهر لـ ١٠ بالليل، كل ساعة ونص (`SLOT` في index.html و`SLOT_HOURS` في Code.gs)، والجمعة إجازة.
  لتغييرها عدّل `OPEN_DAYS` و`START_HOUR` و`END_HOUR` في `Code.gs` **و** `OPEN` و`START` و`END` في `index.html`.
- لو عدّلت `Code.gs` بعد النشر: Deploy ← Manage deployments ← Edit ← Version: New version ← Deploy (عشان الرابط يفضل زي ما هو).
