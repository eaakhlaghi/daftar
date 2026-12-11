-- =====================================================================
-- دفتر کارها / سامانهٔ یکپارچه — اسکیمای پایهٔ SQLite
-- طراحی: هستهٔ «رکورد نوع‌دار» (typed record) + موتورهای مشترک.
-- هر موجودیت DB_Map (کار، کلیدواژه، شخص، نامه، جلسه، فاکتور، کالا ...)
-- در این هسته «یک نوع رکورد» است، نه یک برنامهٔ جدا.
-- فقط SQLite استاندارد پایتون؛ هیچ پکیجی لازم نیست.
-- =====================================================================

PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;

-- نسخهٔ اسکیما (برای مهاجرت‌های بعدی)
CREATE TABLE IF NOT EXISTS meta (
  k TEXT PRIMARY KEY,
  v TEXT
);

-- تنظیمات اپ به‌صورت سند (categories/people/access …) — round-trip بدون اتلاف
-- برای API فعلی (config/*). جدول‌های نرمالِ option/org_member برای گام ۳‌اند.
CREATE TABLE IF NOT EXISTS config (
  k TEXT PRIMARY KEY,   -- 'categories' | 'people' | 'access' | ...
  v TEXT                -- مقدار JSON
);

-- ---------------------------------------------------------------------
-- ۱) ستون فقرات مشترک هر رکورد
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS record (
  id          TEXT PRIMARY KEY,            -- کد یکتا (۸ رقمی YYSSNNNN) یا شناسهٔ داخلی
  type        TEXT NOT NULL,               -- 'task' | 'keyword' | 'person' | 'letter' ...
  keyword_id  TEXT REFERENCES record(id),  -- پروژه/کلیدواژه
  title       TEXT NOT NULL DEFAULT '',
  stage       TEXT,                         -- مرحلهٔ فعلی (از option: <type>.stage)
  created_by  TEXT,
  created_at  INTEGER,
  updated_by  TEXT,
  updated_at  INTEGER,
  active      INTEGER NOT NULL DEFAULT 1    -- حذف منطقی (soft delete)
);
CREATE INDEX IF NOT EXISTS ix_record_type    ON record(type, active);
CREATE INDEX IF NOT EXISTS ix_record_keyword ON record(keyword_id);

-- ---------------------------------------------------------------------
-- ۲) نوع «کار» (task)  — ۱:۱ با record که type='task'
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS task (
  id          TEXT PRIMARY KEY REFERENCES record(id) ON DELETE CASCADE,
  area        TEXT,                 -- حوزه
  sub         TEXT,                 -- زیردسته
  assigner    TEXT,                 -- ارجاع‌دهنده (کد شخص)
  assignee    TEXT,                 -- ارجاع‌شونده (یک نفر، کد شخص)
  priority    TEXT,                 -- option: task.priority
  size        TEXT,                 -- option: task.size
  pct         INTEGER DEFAULT 0,    -- درصد پیشرفت
  progress    TEXT,                 -- option: task.progress (نشده/در جریان/منتظر دیگران/...)
  due         TEXT,                 -- مهلت (تاریخ شمسی)
  rank        INTEGER,              -- اولویت روزانه
  rank_date   TEXT,                 -- تاریخ ثبت اولویت روزانه (فقط اگر امروز باشد معتبر)
  num         INTEGER,              -- شمارهٔ ردیفی کار (نمایش فهرست)
  project     TEXT,                 -- پروژه/کلیدواژه به‌صورت متن (گام ۴: اتصال به نوع keyword)
  est_minutes INTEGER,              -- مدت پیش‌بینی‌شده (دقیقه)
  -- تکرار (ساختاریافته؛ هر فیلد فرانت‌اند خانهٔ خودش):
  repeat       TEXT,                -- پیش‌تنظیم تکرار (رشتهٔ f-repeat)
  repeat_json  TEXT,                -- (قدیمی) پیکربندی خام تکرار؛ حفظ‌شده
  repeat_every INTEGER,             -- هر چند واحد
  repeat_unit  TEXT,                -- day | week | month ...
  repeat_days  TEXT,                -- آرایهٔ روزهای هفته به‌صورت JSON
  repeat_end   TEXT,                -- never | count | until
  repeat_count INTEGER,             -- تعداد تکرار
  repeat_left  INTEGER,             -- باقی‌ماندهٔ تکرار (ممکن است NULL)
  repeat_until TEXT,                -- تاریخ پایان تکرار
  -- یادآور تک‌مقداریِ قدیمی (آرایهٔ reminders در جدول reminder است):
  remind_lead  TEXT,               -- چند روز قبل از مهلت
  remind_at    TEXT,               -- تاریخ معیّن یادآوری
  created_raw  TEXT,               -- رشتهٔ دقیق createdAt سمت کلاینت (ISO)
  parent_id   TEXT REFERENCES task(id),  -- تسک بالاسری (زیرتسک)
  returned        INTEGER DEFAULT 0, -- کار برگشت‌خورده به ارجاع‌دهنده
  seen_by_assigner INTEGER DEFAULT 1,-- آیا ارجاع‌دهنده کارِ برگشتی را دیده؟ (۰=هنوز ندیده → ارجاع‌شونده قفلِ وضعیت است)
  creator     TEXT,                 -- تعریف‌کنندهٔ نهاییِ کار (رأس زنجیرهٔ بسته‌شدن)
  is_private  INTEGER DEFAULT 0,    -- کار شخصیِ «خودم» با تیکِ خصوصی: فقط سازنده (و مالک)
  done_at     TEXT
);
-- دست‌به‌دست: assignee = دارندهٔ فعلی. هر تعویض دارنده یک ردیف در audit (action='assign', from→to).
-- یادداشت/زمانِ هر دارنده در comment/time_entry با author/person خودش می‌ماند.
-- بسته‌شدن: فقط اگر همهٔ زیرتسک‌ها (parent_id) بسته باشند؛ سپس زنجیرهٔ رو به بالا تا creator.
CREATE INDEX IF NOT EXISTS ix_task_assignee ON task(assignee);
CREATE INDEX IF NOT EXISTS ix_task_assigner ON task(assigner);

-- ---------------------------------------------------------------------
-- ۳) جدول‌های فرزند مشترک (برای همهٔ نوع‌ها، با کلید record_id)
-- ---------------------------------------------------------------------

-- همکاران (چندمقداری) — همکار فقط یادداشت/پیوست/تایمر خودش
CREATE TABLE IF NOT EXISTS collaborator (
  record_id TEXT NOT NULL REFERENCES record(id) ON DELETE CASCADE,
  person    TEXT NOT NULL,
  PRIMARY KEY (record_id, person)
);

-- برچسب‌ها (لیبل) — تعریف در option (set_key='label')، اتصال اینجا
CREATE TABLE IF NOT EXISTS label_link (
  record_id TEXT NOT NULL REFERENCES record(id) ON DELETE CASCADE,
  option_id INTEGER NOT NULL,
  PRIMARY KEY (record_id, option_id)
);

-- نظرات (چندتایی، با نویسنده) — جایگزین فیلد تکیِ note؛ هر کس فقط مال خودش را ویرایش می‌کند
CREATE TABLE IF NOT EXISTS comment (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  record_id  TEXT NOT NULL REFERENCES record(id) ON DELETE CASCADE,
  author     TEXT NOT NULL,
  body       TEXT NOT NULL,
  created_at INTEGER,
  edited_at  INTEGER
);
CREATE INDEX IF NOT EXISTS ix_comment_record ON comment(record_id);

-- پیوست‌ها (مرحلهٔ اول فقط ثبتِ مسیر؛ doc_id اگر پیوست یک سند ثبت‌شده باشد)
CREATE TABLE IF NOT EXISTS attachment (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  record_id  TEXT NOT NULL REFERENCES record(id) ON DELETE CASCADE,
  author     TEXT NOT NULL,
  title      TEXT,
  path       TEXT,          -- مسیر فایل روی /mnt/raid/Comp یا محل بایگانی فیزیکی
  doc_id     TEXT,          -- کد سند ثبت‌شده (اختیاری)
  created_at INTEGER
);
CREATE INDEX IF NOT EXISTS ix_attachment_record ON attachment(record_id);

-- یادآورها (چندتایی، هرکدام با ساعت)
CREATE TABLE IF NOT EXISTS reminder (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  record_id TEXT NOT NULL REFERENCES record(id) ON DELETE CASCADE,
  kind      TEXT,     -- 'date' | 'lead'  (تاریخ معین یا چند روز قبل از مهلت)
  at_value  TEXT,     -- تاریخ (kind='date') یا تعداد روز (kind='lead')
  clock     TEXT,     -- ساعت مثل 09:30
  ord       INTEGER DEFAULT 0  -- ترتیب در آرایهٔ reminders
);
CREATE INDEX IF NOT EXISTS ix_reminder_record ON reminder(record_id);

-- تایمر/زمان (کلاکیفای سبک) — هر شخص تایمر خودش؛ هر لحظه فقط یک تایمر روشن برای هر شخص
CREATE TABLE IF NOT EXISTS time_entry (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  record_id  TEXT NOT NULL REFERENCES record(id) ON DELETE CASCADE,
  person     TEXT NOT NULL,
  started_at INTEGER,
  stopped_at INTEGER,       -- NULL یعنی در حال اجرا
  seconds    INTEGER,       -- پس از استاپ محاسبه می‌شود (قابل ویرایش دستی)
  note       TEXT,
  edited_by  TEXT
);
CREATE INDEX IF NOT EXISTS ix_time_record ON time_entry(record_id);
CREATE INDEX IF NOT EXISTS ix_time_person ON time_entry(person);

-- روابط رکورد-به-رکورد (پیرو، سند مربوطه، وابستگی ...)
CREATE TABLE IF NOT EXISTS relation (
  id      INTEGER PRIMARY KEY AUTOINCREMENT,
  from_id TEXT NOT NULL REFERENCES record(id) ON DELETE CASCADE,
  to_id   TEXT NOT NULL,
  kind    TEXT            -- 'follows' | 'related_doc' | 'depends_on' ...
);

-- ---------------------------------------------------------------------
-- ۴) لاگ تغییرات و گردش‌کار (audit) — که/کِی/از→به
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS audit (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  record_id TEXT,
  actor     TEXT,
  action    TEXT,      -- 'create'|'edit'|'transition'|'assign'|'return'|'close'|'comment'|'attach'|'time'
  field     TEXT,
  from_val  TEXT,
  to_val    TEXT,
  at        INTEGER
);
CREATE INDEX IF NOT EXISTS ix_audit_record ON audit(record_id);

-- ---------------------------------------------------------------------
-- ۵) enum/لوک‌آپِ قابل‌ویرایش (مرحله، پیشرفت، اولویت، حجم، برچسب ...)
--    مقادیر دیگر در کد هاردکد نیستند؛ از همین‌جا خوانده و در تنظیمات ویرایش می‌شوند.
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS option_set (
  key   TEXT PRIMARY KEY,   -- 'task.stage' | 'task.progress' | 'task.priority' | 'task.size' | 'label'
  title TEXT
);
CREATE TABLE IF NOT EXISTS option (
  id      INTEGER PRIMARY KEY AUTOINCREMENT,
  set_key TEXT NOT NULL REFERENCES option_set(key) ON DELETE CASCADE,
  value   TEXT NOT NULL,     -- مقدار ذخیره‌شده روی رکورد
  label   TEXT,              -- نمایش
  color   TEXT,              -- رنگ (برای برچسب/اولویت)
  ord     INTEGER DEFAULT 0,
  active  INTEGER DEFAULT 1,
  weight  INTEGER,           -- وزن عددی (برای حجم کار: جمع «باقی‌مانده»)
  flag    TEXT               -- پرچم نقش گزینه، مثل 'done' برای مرحلهٔ پایانی
);
CREATE INDEX IF NOT EXISTS ix_option_set ON option(set_key, active);
-- مجموعهٔ «برچسب» همیشه موجود باشد تا ویرایشگر و انتخابگر آن را ببینند
INSERT OR IGNORE INTO option_set(key, title) VALUES ('label', 'برچسب‌ها');

-- ---------------------------------------------------------------------
-- ۶) فیلدهای سفارشی per-type/پروژه (ایدهٔ ورکت: بودجه، شماره سفارش ...)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS field_def (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  type       TEXT,       -- نوع رکورد که این فیلد برایش تعریف شده
  key        TEXT,
  title      TEXT,
  datatype   TEXT,       -- 'text'|'number'|'date'|'option'|'person'
  option_set TEXT,       -- اگر datatype='option'
  ord        INTEGER DEFAULT 0
);
CREATE TABLE IF NOT EXISTS field_value (
  record_id TEXT NOT NULL REFERENCES record(id) ON DELETE CASCADE,
  field_id  INTEGER NOT NULL REFERENCES field_def(id) ON DELETE CASCADE,
  value     TEXT,
  PRIMARY KEY (record_id, field_id)
);

-- ---------------------------------------------------------------------
-- ۷) نوع «کلیدواژه/پروژه» (keyword) — فرمت سه‌بخشی EAA
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS keyword (
  id            TEXT PRIMARY KEY REFERENCES record(id) ON DELETE CASCADE,
  fa            TEXT UNIQUE,   -- کلیدواژهٔ فارسی (کلید یکتا) مثل «شریف-نانوپروفایلومتر-یک»
  en            TEXT,          -- کد انگلیسی مثل MB-Catalog-2
  owner_subject TEXT,          -- بخش ۱: زمینه/صاحب موضوع
  topic         TEXT,          -- بخش ۲: موضوع
  repeat_no     TEXT,          -- بخش ۳: شمارهٔ تکرار («صفر» = مستمر)
  internal      INTEGER,       -- داخلی(1)/خارجی(0)
  status        TEXT,          -- بسته‌شده | در حال اجرا | مستمر
  sales_tag     TEXT,          -- فاکتور | قرارداد | هیچ‌کدام
  defined_at    TEXT,
  ended_at      TEXT,
  note          TEXT
);

-- ---------------------------------------------------------------------
-- ۷.۵) نوع «شخص» (person) — کد موضوعی ۱۳؛ یک نوع، دو ماهیت (حقیقی/حقوقی).
--   سازمان = شخص با kind='حقوقی'. نقش تراکنشی است (روی org_link_role)، نه فیلدِ شخص.
--   تصاویر فقط «مسیر فایل» روی فایل‌سرورند. تاریخچهٔ ویرایش در audit.
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS person (
  id            TEXT PRIMARY KEY REFERENCES record(id) ON DELETE CASCADE,
  kind          TEXT,          -- 'حقیقی' | 'حقوقی'
  prefix        TEXT,          -- پیش‌اسم (option: person.prefix)
  first_name    TEXT,
  last_name     TEXT,
  father_name   TEXT,
  birth_date    TEXT,
  display_name  TEXT,          -- خودکار: پیش‌اسم+نام+نام‌خانوادگی (حقوقی: نام سازمان)
  legacy_code   TEXT,          -- کد قدیمیِ دفترچه (YY19NNNN) برای ردیابی/ایدمپوتنتِ مهاجرت
  note          TEXT,
  -- حقیقی:
  national_code   TEXT,        -- کد ملی
  education_level TEXT,
  education_field TEXT,
  how_known       TEXT,        -- نحوهٔ آشنایی با شرکت
  -- حقوقی (سازمان):
  org_national_id TEXT,        -- شناسهٔ ملی
  econ_code       TEXT,        -- کد اقتصادی
  seal_path       TEXT,        -- تصویر مهر (مسیر فایل)
  logo_path       TEXT,        -- تصویر لوگو (مسیر فایل)
  -- نشانی:
  work_addr    TEXT, work_postal TEXT,
  home_addr    TEXT, home_postal TEXT,
  -- پرسنلی (وقتی به سازمانِ خودِ شرکت وصل است):
  marital        TEXT,         -- option: person.marital
  children_count INTEGER,
  personal_photo TEXT, idcard_path TEXT, birthcert_path TEXT,
  edu_doc_path   TEXT, signature_path TEXT,
  insurance_start TEXT, insurance_end TEXT, insurance_no TEXT
);
CREATE INDEX IF NOT EXISTS ix_person_kind   ON person(kind);
CREATE INDEX IF NOT EXISTS ix_person_legacy ON person(legacy_code);

-- راه‌های ارتباطیِ چندمقداری (موبایل، ایمیل، شبا، ...)
CREATE TABLE IF NOT EXISTS person_contact (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  person_id  TEXT NOT NULL REFERENCES record(id) ON DELETE CASCADE,
  kind       TEXT,            -- option: person.contact_kind
  value      TEXT,
  label      TEXT,
  is_primary INTEGER DEFAULT 0,
  ord        INTEGER DEFAULT 0
);
CREATE INDEX IF NOT EXISTS ix_pcontact_person ON person_contact(person_id);

-- رابطهٔ شخص↔سازمان (یک شخص = ۰/۱/چند سازمان). پست و واحد توصیفی‌اند.
CREATE TABLE IF NOT EXISTS org_link (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  person_id  TEXT NOT NULL REFERENCES record(id) ON DELETE CASCADE,
  org_id     TEXT NOT NULL REFERENCES record(id),  -- شخصی با kind='حقوقی'
  post       TEXT,            -- پست سازمانی (توصیفی)
  unit       TEXT,            -- واحد سازمانی (توصیفی)
  start_date TEXT,
  end_date   TEXT,
  note       TEXT
);
CREATE INDEX IF NOT EXISTS ix_orglink_person ON org_link(person_id);
CREATE INDEX IF NOT EXISTS ix_orglink_org    ON org_link(org_id);

-- نقشِ تراکنشیِ هر رابطه (چند نقشِ هم‌زمان مجاز). role از option: person.role
CREATE TABLE IF NOT EXISTS org_link_role (
  link_id INTEGER NOT NULL REFERENCES org_link(id) ON DELETE CASCADE,
  role    TEXT NOT NULL,
  PRIMARY KEY (link_id, role)
);

-- ---------------------------------------------------------------------
-- ۸) هویت، نشست، دسترسی
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS app_user (
  name        TEXT PRIMARY KEY,
  role        TEXT,          -- owner | manager | member | viewer
  token       TEXT,          -- لینک شخصی (?k=)
  pass        TEXT,          -- هش pbkdf2
  person_code TEXT           -- اتصال به شخص (کد ۱۳) وقتی دفترچه ساخته شد
);
CREATE TABLE IF NOT EXISTS session (
  sid     TEXT PRIMARY KEY,
  name    TEXT,
  created INTEGER
);
-- چارت سازمانی: درختِ واحدها (دپارتمان‌ها) per-area، با تودرتویی.
-- حوزه (area) ریشهٔ چارت است؛ واحدها زیرِ آن و می‌توانند زیرواحد داشته باشند.
CREATE TABLE IF NOT EXISTS unit (
  id        TEXT PRIMARY KEY,     -- شناسهٔ داخلی واحد
  area      TEXT NOT NULL,        -- حوزه (ریشهٔ چارت)
  parent_id TEXT,                 -- واحدِ والد (NULL = مستقیم زیرِ حوزه)
  name      TEXT NOT NULL,        -- نام واحد (در هر حوزه یکتا نگه داشته می‌شود)
  ord       INTEGER DEFAULT 0
);
CREATE INDEX IF NOT EXISTS ix_unit_area   ON unit(area);
CREATE INDEX IF NOT EXISTS ix_unit_parent ON unit(parent_id);

-- عضویتِ افراد در واحدها با نقش. یک شخص می‌تواند در چند واحد باشد (چند ردیف).
CREATE TABLE IF NOT EXISTS unit_member (
  unit_id TEXT NOT NULL REFERENCES unit(id) ON DELETE CASCADE,
  person  TEXT NOT NULL,
  role    TEXT,              -- manager | member | viewer (در این واحد)
  PRIMARY KEY (unit_id, person)
);
CREATE INDEX IF NOT EXISTS ix_unitmember_person ON unit_member(person);

-- ---------------------------------------------------------------------
-- مدل دسترسی (واحدمحور، تودرتو؛ در کد اعمال می‌شود):
-- کار به واحدِ خود (area + sub←نام واحد) تعلق دارد.
-- دیدن (غیرمالک): کارِ خودش (assignee) + کارهایی که ارجاع‌دهنده/همکارشان است
--   + هر کاری که در واحدی است که او در آن یا در یکی از والدهایش نقشِ مدیر/ناظر دارد.
--   «مدیر» می‌تواند ارجاع‌شونده را عوض کند و ببندد؛ «ناظر» فقط خواندنی؛ «عضو» فقط کار خودش.
--   کار «خودم» (assignee=خودم): سازنده + مدیرِ واحدِ کار؛ با is_private=1 فقط سازنده (و مالک).
-- ویرایش فیلدها: فقط دارندهٔ فعلی (assignee)، آن‌هم بخش‌های مربوط به خودش.
-- =====================================================================
