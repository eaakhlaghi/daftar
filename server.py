#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
دفتر کارها — سرور (نسخهٔ SQLite، گام ۲)
فقط کتابخانهٔ استاندارد پایتون. هیچ پکیجی نصب نمی‌شود.

اجرا:   python3 server.py            (پورت ۸۷۰۰)
        python3 server.py 9000       (پورت دلخواه)

کنار این فایل باید index.html و app.css و app.js باشند.
داده در daftar.db (SQLite) است؛ با db/migrate_from_json.py از data.json ساخته می‌شود.
API دقیقاً همان قبلی است تا app.js فعلی دست‌نخورده کار کند:
  GET  /                اپ (پشت ورود)
  GET  /app.css /app.js فایل‌های جانبی
  GET  /logout          خروج از نشست
  GET  /api/state?since=N   وضعیت + long-poll
  POST /api/login       ورود/ساخت رمز
  POST /api/write       ops: set/update/delete روی tasks/* و config/*
  POST /api/users       مدیریت حساب‌ها (فقط مالک)
"""

import json, os, sys, time, threading, secrets, html, hashlib, hmac
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, parse_qs

from core.db import Store

HERE = os.path.dirname(os.path.abspath(__file__))
DBPATH = os.path.join(HERE, "daftar.db")
APP = os.path.join(HERE, "index.html")
CSS = os.path.join(HERE, "app.css")
JS = os.path.join(HERE, "app.js")

LOCK = threading.RLock()
BUMP = threading.Condition(LOCK)

# فونت مشترکِ صفحه‌های تولیدیِ سرور (ورود/خروج/لینک نامعتبر) — مثل خودِ اپ، Vazirmatn
FONT_LINK = ('<link rel="preconnect" href="https://fonts.googleapis.com">'
             '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>'
             '<link href="https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;500;700'
             '&display=swap" rel="stylesheet">')
FONT_FAM = "Vazirmatn,Vazir,Tahoma,sans-serif"

store = Store(DBPATH)

# اگر هیچ کاربری نیست، مالکِ پیش‌فرض را بساز و لینکش را چاپ کن
if not store.list_users():
    tok = secrets.token_urlsafe(18)
    store.add_user("احسان", "owner", tok)
    sys.stderr.write("\nمالک ساخته شد. لینک مالک:\n  /?k=%s\n\n" % tok)

# شمارش تلاش ناموفق ورود، به ازای نام و به ازای آی‌پی
FAILS = {}
MAX_FAILS = 8
LOCK_SECONDS = 300


# ---------------------------------------------------------------- رمز و نشست

PBKDF_ROUNDS = 200000


def hash_pw(pw):
    salt = secrets.token_bytes(16)
    dk = hashlib.pbkdf2_hmac("sha256", pw.encode("utf-8"), salt, PBKDF_ROUNDS)
    return "pbkdf2$%d$%s$%s" % (PBKDF_ROUNDS, salt.hex(), dk.hex())


def check_pw(pw, stored):
    try:
        kind, rounds, salt_hex, want = str(stored).split("$")
        if kind != "pbkdf2":
            return False
        dk = hashlib.pbkdf2_hmac("sha256", pw.encode("utf-8"),
                                 bytes.fromhex(salt_hex), int(rounds))
        return hmac.compare_digest(dk.hex(), want)
    except Exception:
        return False


def has_pw(u):
    return bool(u and u.get("pass"))


def new_session(name):
    sid = secrets.token_urlsafe(24)
    store.new_session(sid, name)
    return sid


def session_user(sid):
    if not sid:
        return None
    name = store.session_name(sid)
    if not name:
        return None
    return store.get_user_by_name(name)


def notify():
    with BUMP:
        BUMP.notify_all()


def fail_key(name, ip):
    return "%s|%s" % (name or "?", ip or "?")


def locked_out(name, ip):
    rec = FAILS.get(fail_key(name, ip))
    if not rec:
        return 0
    n, last = rec
    if n < MAX_FAILS:
        return 0
    left = LOCK_SECONDS - (time.time() - last)
    return int(left) if left > 0 else 0


def note_fail(name, ip):
    k = fail_key(name, ip)
    n, last = FAILS.get(k, (0, 0))
    if time.time() - last > LOCK_SECONDS:
        n = 0
    FAILS[k] = (n + 1, time.time())


def clear_fails(name, ip):
    FAILS.pop(fail_key(name, ip), None)


# ---------------------------------------------------------------- دسترسی

def user_by_token(tok):
    if not tok:
        return None
    for u in store.list_users():
        if secrets.compare_digest(str(u.get("token", "")), str(tok)):
            return u
    return None


def role_of(name):
    """نقش سراسریِ مشتق برای رابط: owner از app_user؛ وگرنه اگر در هر حوزه‌ای
    زیردست داشته باشد manager، وگرنه member. (دسترسیِ واقعی per-area است.)"""
    uu = store.get_user_by_name(name)
    if uu and uu.get("role") == "owner":
        return "owner"
    return "manager" if store.is_manager(name) else "member"


def can_see(u, t, see_set=None, mgr_set=None):
    """دیدنِ واحدمحور: خودش (assignee) + ارجاع‌دهنده/همکار + هر کاری که در واحدی است
    که او در آن یا یکی از والدهایش نقشِ مدیر/ناظر دارد + «خودم»های خودش (و مدیرِ واحدش
    جز وقتی خصوصی). see_set/mgr_set را state_for یک‌بار محاسبه و پاس می‌دهد."""
    if u.get("role") == "owner":
        return True
    name = u.get("name", "")
    if t.get("person", "") == name:          # ارجاع‌شونده (دارندهٔ فعلی)
        return True
    if t.get("assigner", "") == name:        # ارجاع‌دهنده
        return True
    if name in (t.get("collaborators") or []):   # همکار
        return True
    area = t.get("area", "") or ""
    assignee = t.get("person", "") or ""
    uid = store.unit_by_name(area, t.get("sub", "") or "")   # واحدِ کار
    if assignee == "خودم":                   # کار شخصی
        creator = t.get("creator", "") or ""
        if creator == name:
            return True
        if mgr_set is None:
            mgr_set = store.role_units(name, ("manager",))
        if not t.get("isPrivate") and uid and uid in mgr_set:
            return True
        return False
    if see_set is None:
        see_set = store.role_units(name, ("manager", "viewer"))
    return bool(uid and uid in see_set)


def can_assign_to(u, person):
    """به چه کسانی می‌توان کار داد: خودِ شخص، یا اعضای واحدهایی که او مدیرشان است
    (و زیرواحدهایشان)."""
    if u.get("role") == "owner":
        return True
    name = u.get("name", "")
    if not person or person == name:
        return True
    mgr_units = store.role_units(name, ("manager",))
    if not mgr_units:
        return False
    return bool(mgr_units & store.person_units(person))


# فیلدهایی که «دارندهٔ فعلی» (assignee) اجازهٔ تغییرشان را دارد.
MEMBER_FIELDS = {"pct", "progress", "note", "status", "doneAt", "collaborators",
                 "labels", "project", "keywordId"}
# فیلدهایی که «مدیرِ بالادست» مجاز است: عوض‌کردن ارجاع‌شونده + بستن + همکاران؛ نه فیلدهای کار.
MANAGER_FIELDS = {"person", "progress", "status", "doneAt", "collaborators",
                  "labels", "project", "keywordId"}


def may_write(u, op, path, data):
    """خروجی: (مجاز؟, دادهٔ پالوده‌شده, پیام خطا)"""
    if u.get("role") == "owner":
        return True, data, ""

    name = u.get("name", "")

    if (path.startswith("config/") or path.startswith("options/")
            or path.startswith("unit/") or path.startswith("umember/")
            or path.startswith("keyword/") or path.startswith("person/")):
        return False, None, "این بخش فقط به دست مالک تغییر می‌کند."

    # گذارهای گردش‌کار (flow/<tid>)
    if path.startswith("flow/"):
        fid = path.split("/", 1)[1]
        fcur = store.get_task(fid)
        if fcur is None:
            return False, None, "کار یافت نشد."
        action = (data or {}).get("action", "")
        assignee = fcur.get("person", "") or ""
        assigner = fcur.get("assigner", "") or ""
        fuid = store.unit_by_name(fcur.get("area", "") or "", fcur.get("sub", "") or "")
        is_mgr = bool(fuid and fuid in store.role_units(name, ("manager",)))
        if action in ("start", "done", "return"):
            if assignee != name:
                return False, None, "این گذار فقط به دستِ دارندهٔ فعلیِ کار است."
        elif action == "reassign":
            if not (assignee == name or assigner == name or is_mgr):
                return False, None, "اجازهٔ ارجاعِ این کار را ندارید."
            to = (data or {}).get("to", "")
            # گیرنده: زیردستِ من، یا عضوِ همان واحد (دست‌به‌دست)، یا بازگشت به ارجاع‌دهنده
            ok_target = (can_assign_to(u, to) or to == assigner
                         or (fuid and fuid in store.person_units(to)))
            if not ok_target:
                return False, None, "اجازهٔ دادن کار به این شخص را ندارید."
        elif action in ("approve", "close", "seen"):
            if not (assigner == name or is_mgr):
                return False, None, "تأیید/بستن فقط به دستِ ارجاع‌دهنده یا مدیرِ واحد است."
        else:
            return False, None, "گذارِ نامعتبر."
        return True, data, ""

    # تایمرِ شخصی (timer/<tid>): هر کس تایمرِ خودش روی کاری که می‌بیند
    if path.startswith("timer/"):
        tmid = path.split("/", 1)[1]
        tmcur = store.get_task(tmid)
        if tmcur is None:
            return False, None, "کار یافت نشد."
        if not can_see(u, tmcur):
            return False, None, "این کار در دسترس شما نیست."
        return True, data, ""

    if not path.startswith("tasks/"):
        return False, None, "مسیر ناشناخته."

    tid = path.split("/", 1)[1]
    cur = store.get_task(tid)

    if op == "delete":
        return False, None, "حذف کار فقط به دست مالک انجام می‌شود."

    if cur is None:                      # ساختن کار تازه
        person = (data or {}).get("person", "")
        if not can_assign_to(u, person):
            return False, None, "اجازهٔ دادن کار به این شخص را ندارید."
        return True, data, ""

    if not can_see(u, cur):
        return False, None, "این کار در دسترس شما نیست."

    area = cur.get("area", "") or ""
    assignee = cur.get("person", "") or ""
    uid = store.unit_by_name(area, cur.get("sub", "") or "")

    # کار شخصیِ «خودم»: فقط سازنده‌اش ویرایش می‌کند (مدیر فقط می‌بیند)
    if assignee == "خودم":
        if cur.get("creator", "") == name:
            clean = {k: v for k, v in (data or {}).items() if k in MEMBER_FIELDS}
            if not clean:
                return False, None, "این فیلدها به دست شما تغییر نمی‌کنند."
            return True, clean, ""
        return False, None, "این کار شخصیِ شخصِ دیگری است."

    # مدیرِ واحدِ کار: ارجاع‌شونده را عوض می‌کند و می‌بندد، نه فیلدهای کار
    if uid and uid in store.role_units(name, ("manager",)):
        if "person" in (data or {}) and not can_assign_to(u, data["person"]):
            return False, None, "اجازهٔ دادن کار به این شخص را ندارید."
        clean = {k: v for k, v in (data or {}).items() if k in MANAGER_FIELDS}
        if not clean:
            return False, None, "این فیلدها به دست شما تغییر نمی‌کنند."
        return True, clean, ""

    # دارندهٔ فعلی: فقط کار خودش، فقط فیلدهای مجاز
    if assignee != name:
        return False, None, "فقط کارهای خودتان را می‌توانید تغییر دهید."
    # قفلِ برگشت: تا ارجاع‌دهنده کارِ برگشتی را نبیند، دارندهٔ فعلی وضعیت را عوض نمی‌کند
    if cur.get("returned") and not cur.get("seenByAssigner"):
        if any(k in (data or {}) for k in ("progress", "status", "doneAt")):
            return False, None, ("این کار را برگردانده‌اید؛ تا ارجاع‌دهنده آن را نبیند، "
                                 "تغییر وضعیت ممکن نیست.")
    clean = {k: v for k, v in (data or {}).items() if k in MEMBER_FIELDS}
    if not clean:
        return False, None, "این فیلدها به دست شما تغییر نمی‌کنند."
    return True, clean, ""


def state_for(u):
    name = u.get("name", "")
    owner = (u.get("role") == "owner")
    see_set = None if owner else store.role_units(name, ("manager", "viewer"))
    mgr_set = None if owner else store.role_units(name, ("manager",))
    tasks = []
    for tid, t in store.list_tasks().items():
        if owner or can_see(u, t, see_set, mgr_set):
            d = dict(t)
            d["id"] = tid
            tasks.append(d)
    cfg = store.get_config()
    me = {"name": name, "role": u.get("role", "member"),
          "acl": {"role": role_of(name)}, "people": [], "users": []}
    out = {"version": store.version(), "me": me, "tasks": tasks, "config": cfg,
           "options": store.list_options(), "keywords": store.list_keywords()}
    if owner:
        allu = store.list_users()
        me["people"] = [x.get("name", "") for x in allu]
        me["users"] = [{"name": x.get("name", ""), "role": x.get("role", "member"),
                        "token": x.get("token", ""), "haspass": has_pw(x)}
                       for x in allu]
        out["units"] = store.list_units()             # چارت (فقط مالک)
        out["umembers"] = store.list_unit_members()   # عضویت‌ها (فقط مالک)
        out["persons"] = store.list_persons()         # دفترچهٔ اشخاص (فقط مالک)
    return out


# ---------------------------------------------------------------- وب

class H(BaseHTTPRequestHandler):
    server_version = "Daftar/2.0"
    protocol_version = "HTTP/1.1"

    def _login_page(self, u, tok, setting, err):
        """صفحهٔ ورود، راست‌به‌چپ و ساده. setting=True یعنی بار اول و رمز باید ساخته شود."""
        name = html.escape(u.get("name", ""))
        t = html.escape(tok or "")
        title = "ساختن رمز" if setting else "ورود"
        intro = ("اولین بار است که وارد می‌شوید. یک رمز برای خودتان بسازید؛ "
                 "از این به بعد با همین رمز وارد می‌شوید."
                 if setting else "رمز خودتان را وارد کنید.")
        second = ('<label>تکرار رمز<input type="password" name="pass2" '
                  'autocomplete="new-password" required minlength="6"></label>'
                  if setting else "")
        errbox = ('<p class="err">%s</p>' % html.escape(err)) if err else ""
        body = ("""<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">""" + FONT_LINK + """
<title>%s — دفتر کارها</title>
<style>
 :root{color-scheme:light dark}
 body{font-family:Vazirmatn,Vazir,Tahoma,sans-serif;background:#f4f6f8;color:#16202a;
   margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:20px}
 @media (prefers-color-scheme:dark){body{background:#0f1720;color:#e7edf3}
   .card{background:#16202a;border-color:#2a3a4a}
   input{background:#0f1720;color:#e7edf3;border-color:#2a3a4a}}
 .card{background:#fff;border:1px solid #d3dbe2;border-radius:14px;padding:26px 24px;
   width:100%%;max-width:360px;box-shadow:0 8px 28px rgba(0,0,0,.07)}
 h1{font-size:19px;margin:0 0 4px}
 p{font-size:13.5px;color:#5b6b7b;line-height:1.9;margin:0 0 16px}
 label{display:block;font-size:12.5px;color:#5b6b7b;margin-bottom:12px}
 input{display:block;width:100%%;box-sizing:border-box;margin-top:5px;padding:9px 11px;
   font-family:inherit;font-size:15px;border:1px solid #d3dbe2;border-radius:9px}
 button{width:100%%;padding:10px;font-family:inherit;font-size:15px;font-weight:600;
   border:0;border-radius:9px;background:#1d6fa5;color:#fff;cursor:pointer;margin-top:4px}
 .who{font-weight:600;color:#1d6fa5}
 .err{background:#fdecec;border:1px solid #f3b7b7;color:#a32020;border-radius:9px;
   padding:8px 10px;font-size:13px;margin-bottom:14px}
 @media (prefers-color-scheme:dark){.err{background:#3a1c1c;border-color:#6b2b2b;color:#f2b8b8}}
</style></head><body>
<form class="card" method="post" action="api/login">
 <h1>%s</h1>
 <p>خوش آمدید <span class="who">%s</span> — %s</p>
 %s
 <input type="hidden" name="token" value="%s">
 <label>رمز<input type="password" name="pass" autocomplete="%s" required minlength="6" autofocus></label>
 %s
 <button type="submit">%s</button>
</form></body></html>""" % (title, title, name, intro, errbox, t,
                            "new-password" if setting else "current-password",
                            second, title))
        return self._send(200 if not err else 401, body, "text/html; charset=utf-8")

    def _login(self, q, u, how):
        """ورود یا ساختن رمز. ورودی می‌تواند فرم یا JSON باشد."""
        try:
            n = int(self.headers.get("Content-Length") or 0)
            raw = self.rfile.read(n).decode("utf-8") if n else ""
        except Exception:
            raw = ""
        ctype = (self.headers.get("Content-Type") or "").lower()
        data = {}
        if "json" in ctype:
            try:
                data = json.loads(raw or "{}")
            except Exception:
                data = {}
        else:
            for k, v in parse_qs(raw).items():
                data[k] = v[0] if v else ""

        tok = str(data.get("token") or self._tok(q) or "")
        pw = str(data.get("pass") or "")
        pw2 = str(data.get("pass2") or "")
        wants_json = "json" in ctype

        target = u if u else user_by_token(tok)
        if not target:
            if wants_json:
                return self._json(401, {"error": "لینک معتبر نیست."})
            return self._deny()

        name = target.get("name", "")
        ip = self.address_string()
        left = locked_out(name, ip)
        if left:
            msg = "تلاش‌های ناموفق زیاد بود. %d ثانیه دیگر دوباره امتحان کنید." % left
            if wants_json:
                return self._json(429, {"error": msg})
            return self._login_page(target, tok, not has_pw(target), msg)

        with LOCK:
            if not has_pw(target):
                if len(pw) < 6:
                    msg = "رمز باید دست‌کم ۶ نویسه باشد."
                    if wants_json:
                        return self._json(400, {"error": msg})
                    return self._login_page(target, tok, True, msg)
                if pw != pw2:
                    msg = "دو رمز یکسان نیستند."
                    if wants_json:
                        return self._json(400, {"error": msg})
                    return self._login_page(target, tok, True, msg)
                store.set_pass(name, hash_pw(pw))
                store.touch()
                notify()
            else:
                time.sleep(0.4)        # کمی کند کردن حملهٔ حدس رمز
                if not check_pw(pw, target.get("pass")):
                    note_fail(name, ip)
                    msg = "رمز درست نیست."
                    if wants_json:
                        return self._json(401, {"error": msg})
                    return self._login_page(target, tok, False, msg)
            clear_fails(name, ip)
            sid = new_session(name)

        ck = "s=%s; Path=/; Max-Age=31536000; HttpOnly; SameSite=Lax" % sid
        if wants_json:
            return self._json(200, {"ok": True}, [("Set-Cookie", ck)])
        return self._send(302, "", "text/html; charset=utf-8",
                          [("Set-Cookie", ck), ("Location", "./")])

    def _users(self, u, body):
        """ساخت یا برداشتن حساب یک شخص — فقط مالک"""
        if u.get("role") != "owner":
            return self._json(403, {"error": "فقط مالک می‌تواند حساب بسازد."})
        op = body.get("op")
        name = str(body.get("name") or "").strip()
        if op not in ("add", "remove", "resetpass") or not name:
            return self._json(400, {"error": "درخواست نامعتبر."})

        with LOCK:
            found = store.get_user_by_name(name)

            if op == "add":
                if found is None:
                    store.add_user(name, "member", secrets.token_urlsafe(18))
            elif op == "resetpass":
                if found is None:
                    return self._json(404, {"error": "چنین کاربری نیست."})
                store.clear_pass(name)
                store.drop_sessions_of(name)   # نشست‌های بازش بسته می‌شوند
            else:
                if found is not None:
                    if found.get("role") == "owner":
                        return self._json(400, {"error": "حساب مالک برداشته نمی‌شود."})
                    store.remove_user(name)
                    store.drop_sessions_of(name)
            store.touch()
            notify()
        return self._json(200, {"ok": True})

    def log_message(self, fmt, *args):
        sys.stderr.write("%s %s\n" % (self.address_string(), fmt % args))

    # --- کمکی‌ها
    def _cookie(self, name):
        c = self.headers.get("Cookie") or ""
        for part in c.split(";"):
            part = part.strip()
            if part.startswith(name + "="):
                return part[len(name) + 1:]
        return ""

    def _tok(self, q):
        if "k" in q and q["k"]:
            return q["k"][0]
        return self._cookie("k")

    def _api_ok(self, u, how):
        """آیا این درخواست API مجاز است؟ عضو بی‌رمز باید اول رمز بسازد."""
        if not u:
            return False
        if how == "ok":
            return True
        return False

    def _api_user(self, q):
        """کاربرِ یک درخواست API — هویتِ per-window: شناسهٔ نشست از پارامترِ
        sid (که هر پنجره در sessionStorage نگه می‌دارد) بر کوکیِ سراسری ترجیح
        دارد؛ اگر sid نبود، به کوکیِ s برمی‌گردیم."""
        sid = (q.get("sid") or [""])[0]
        if not sid:
            sid = self._cookie("s")
        return session_user(sid)

    def _who(self, q):
        """(کاربر, وضعیت) — وضعیت: ok | need_pass | set_pass | none

        اگر لینک شخصی (?k=) در آدرس باشد و به کاربری غیر از نشستِ فعلی اشاره کند،
        لینک برنده است: نشست قبلی روی همان مرورگر کنار می‌رود و همان کسی که لینکش
        باز شده باید وارد شود. فراخوان‌های API توکن را در آدرس نمی‌فرستند، پس این فقط
        روی باز شدن خودِ صفحه اثر می‌گذارد."""
        su = session_user(self._cookie("s"))
        url_tok = q["k"][0] if ("k" in q and q["k"]) else ""
        if url_tok:
            tu = user_by_token(url_tok)
            if tu and (not su or tu.get("name") != su.get("name")):
                return (tu, "need_pass") if has_pw(tu) else (tu, "set_pass")
        if su:
            return su, "ok"
        u = user_by_token(self._tok(q))
        if not u:
            return None, "none"
        if has_pw(u):
            return u, "need_pass"       # توکن درست است ولی باید رمز بدهد
        return u, "set_pass"            # هنوز رمزی نساخته: فعلاً راه باز است

    def _send(self, code, body, ctype="application/json; charset=utf-8",
              extra=None):
        if isinstance(body, str):
            body = body.encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        for k, v in (extra or []):
            self.send_header(k, v)
        self.end_headers()
        try:
            self.wfile.write(body)
        except Exception:
            pass

    def _json(self, code, obj, extra=None):
        self._send(code, json.dumps(obj, ensure_ascii=False), extra=extra)

    def _deny(self):
        self._send(403, "<!doctype html><html lang=fa dir=rtl><meta charset=utf-8>" + FONT_LINK +
                        "<body style='font-family:" + FONT_FAM + ";direction:rtl;"
                        "text-align:center;padding:60px'>"
                        "<h2>این لینک معتبر نیست</h2>"
                        "<p>لینک شخصی خودتان را باز کنید.</p>",
                   "text/html; charset=utf-8")

    # --- GET
    def do_GET(self):
        p = urlparse(self.path)
        q = parse_qs(p.query)
        tok = self._tok(q)
        u, how = self._who(q)

        if p.path in ("/", "/index.html"):
            if not u:
                return self._deny()
            if how == "need_pass":
                return self._login_page(u, tok, False, "")
            if how == "set_pass":
                return self._login_page(u, tok, True, "")
            try:
                with open(APP, "rb") as f:
                    body = f.read()
            except Exception:
                return self._send(500, "index.html پیدا نشد.",
                                  "text/plain; charset=utf-8")
            # هویتِ per-window: شناسهٔ نشستِ همین صفحه را تزریق کن (کوکی HttpOnly
            # است و JS نمی‌تواند بخواندش؛ هر پنجره این را در sessionStorage نگه می‌دارد).
            inject = ("<script>window.__SID__=%s;</script>"
                      % json.dumps(self._cookie("s"))).encode("utf-8")
            if b"</head>" in body:
                body = body.replace(b"</head>", inject + b"</head>", 1)
            else:
                body = inject + body
            extra = []
            if tok:
                extra.append(("Set-Cookie",
                              "k=%s; Path=/; Max-Age=31536000; SameSite=Lax" % tok))
            return self._send(200, body, "text/html; charset=utf-8", extra)

        if p.path in ("/app.css", "/app.js"):
            if not self._api_ok(u, how):
                return self._json(401, {"error": "unauthorized"})
            path, ctype = ((CSS, "text/css; charset=utf-8")
                           if p.path == "/app.css"
                           else (JS, "application/javascript; charset=utf-8"))
            try:
                with open(path, "rb") as f:
                    body = f.read()
            except Exception:
                return self._send(500, "%s پیدا نشد." % p.path.lstrip("/"),
                                  "text/plain; charset=utf-8")
            return self._send(200, body, ctype)

        if p.path == "/logout":
            # per-window: اگر sid داده شده، همان نشستِ پنجره بسته می‌شود؛ کوکیِ
            # سراسری فقط وقتی پاک می‌شود که همان نشستِ کوکی باشد (پنجره‌های دیگر دست‌نخورده).
            sidp = (q.get("sid") or [""])[0]
            cookie_sid = self._cookie("s")
            sid = sidp or cookie_sid
            store.drop_session(sid)
            extra = []
            if (not sidp) or (sidp == cookie_sid):
                extra = [("Set-Cookie", "s=; Path=/; Max-Age=0; SameSite=Lax")]
            return self._send(200,
                "<!doctype html><html lang=fa dir=rtl><meta charset=utf-8>" + FONT_LINK +
                "<body style='font-family:" + FONT_FAM + ";"
                "direction:rtl;text-align:center;padding:60px'><h2>از حساب بیرون آمدید</h2>"
                "<p>برای ورود دوباره، لینک شخصی خودتان را باز کنید.</p>",
                "text/html; charset=utf-8", extra)

        if p.path == "/api/state":
            u = self._api_user(q)
            if not u:
                return self._json(401, {"error": "unauthorized"})
            since = 0
            try:
                since = int(q.get("since", ["0"])[0])
            except Exception:
                since = 0
            if since:
                # انتظار تا تغییر بعدی، حداکثر ۲۵ ثانیه
                end = time.time() + 25
                with BUMP:
                    while store.version() <= since and time.time() < end:
                        BUMP.wait(timeout=max(0.2, end - time.time()))
                    if store.version() <= since:
                        return self._json(200, {"version": store.version(),
                                                "unchanged": True})
            with LOCK:
                return self._json(200, state_for(u))

        return self._send(404, "not found", "text/plain; charset=utf-8")

    # --- POST
    def do_POST(self):
        p = urlparse(self.path)
        q = parse_qs(p.query)
        u, how = self._who(q)
        if p.path == "/api/login":
            return self._login(q, u, how)
        u = self._api_user(q)                 # هویتِ per-window (sid بر کوکی ترجیح دارد)
        if not u:
            return self._json(401, {"error": "unauthorized"})
        if p.path not in ("/api/write", "/api/users"):
            return self._send(404, "not found", "text/plain; charset=utf-8")

        try:
            n = int(self.headers.get("Content-Length") or 0)
            if n > 2 * 1024 * 1024:
                return self._json(413, {"error": "too large"})
            body = json.loads(self.rfile.read(n).decode("utf-8") or "{}")
        except Exception:
            return self._json(400, {"error": "bad json"})

        if p.path == "/api/users":
            return self._users(u, body)

        ops = body.get("ops") or []
        if not isinstance(ops, list) or not ops or len(ops) > 100:
            return self._json(400, {"error": "bad ops"})

        with LOCK:
            staged = []
            for o in ops:
                op = o.get("op")
                path = str(o.get("path") or "")
                data = o.get("data")
                is_opt = path.startswith("options/")
                is_unit = path.startswith("unit/")
                is_umem = path.startswith("umember/")
                is_flow = path.startswith("flow/")
                is_timer = path.startswith("timer/")
                is_kw = path.startswith("keyword/")
                is_person = path.startswith("person/")
                if is_opt:
                    valid_ops = ("add", "update", "delete", "reorder")
                elif is_unit:
                    valid_ops = ("add", "rename", "move", "delete", "reorder")
                elif is_umem:
                    valid_ops = ("set", "remove")
                elif is_kw or is_person:
                    valid_ops = ("add", "update", "delete")
                elif is_flow or is_timer:
                    valid_ops = ("do",)
                else:
                    valid_ops = ("set", "update", "delete")
                if op not in valid_ops:
                    return self._json(400, {"error": "bad op"})
                if not (path.startswith("tasks/") or path.startswith("config/")
                        or is_opt or is_unit or is_umem or is_flow or is_timer
                        or is_kw or is_person):
                    return self._json(400, {"error": "bad path"})
                ok, clean, msg = may_write(u, op, path, data)
                if not ok:
                    return self._json(403, {"error": msg})
                staged.append((op, path, clean))

            v = store.version()
            try:
                for op, path, data in staged:
                    kind, key = path.split("/", 1)
                    if kind == "config":
                        if op == "delete":
                            v = store.config_delete(key)
                        elif op == "set":
                            v = store.config_set(key, data)
                        else:
                            v = store.config_update(key, data or {})
                    elif kind == "options":
                        v = store.options_write(key, op, data or {})
                    elif kind == "unit":
                        v = store.unit_write(op, data or {})
                    elif kind == "umember":
                        v = store.umember_write(op, data or {})
                    elif kind == "keyword":
                        v = store.keyword_write(op, data or {}, u.get("name", ""))
                    elif kind == "person":
                        v = store.person_write(op, data or {}, u.get("name", ""))
                    elif kind == "flow":
                        v = store.task_transition(
                            key, (data or {}).get("action", ""), u.get("name", ""),
                            data or {})
                    elif kind == "timer":
                        v = store.timer_write(
                            (data or {}).get("action", ""), key, u.get("name", ""),
                            data or {})
                    else:
                        if op == "delete":
                            v = store.task_delete(key)
                        elif op == "set":
                            v = store.task_set(key, data or {}, u.get("name", ""))
                        else:
                            v = store.task_update(key, data or {}, u.get("name", ""))
            except ValueError as e:
                return self._json(400, {"error": str(e)})
        notify()
        return self._json(200, {"ok": True, "version": v})


def main():
    port = 8700
    if len(sys.argv) > 1:
        port = int(sys.argv[1])
    srv = ThreadingHTTPServer(("0.0.0.0", port), H)
    srv.daemon_threads = True
    sys.stderr.write("دفتر کارها (SQLite) روی پورت %d بالا آمد.\n" % port)
    for u in store.list_users():
        sys.stderr.write("  %-12s %-7s %s  →  /?k=%s\n"
                         % (u.get("name", ""), u.get("role", ""),
                            "رمز دارد" if has_pw(u) else "بی‌رمز", u.get("token", "")))
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
