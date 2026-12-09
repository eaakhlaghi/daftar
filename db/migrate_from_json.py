#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
مهاجرت از data.json/users.json به daftar.db (SQLite).
اجرا:  python3 db/migrate_from_json.py
کنار آن باید data.json باشد؛ users.json اختیاری است.
idempotent: دیتابیس از نو ساخته می‌شود (نسخهٔ قبلی به daftar.db.bak منتقل می‌شود).
"""
import json, os, sqlite3, time, sys

HERE   = os.path.dirname(os.path.abspath(__file__))
ROOT   = os.path.dirname(HERE)
SCHEMA = os.path.join(HERE, "schema.sql")
DATA   = os.path.join(ROOT, "data.json")
USERS  = os.path.join(ROOT, "users.json")
DB     = os.path.join(ROOT, "daftar.db")

OWNER  = "احسان"   # مالکِ پیش‌فرض برای تسک‌های قدیمی (assigner/creator)

def load(path, default):
    try:
        with open(path, encoding="utf-8") as f: return json.load(f)
    except Exception: return default

def ts(s):
    return int(time.time())

def main():
    data = load(DATA, {"tasks": {}, "config": {}})
    users = load(USERS, {"users": []})
    if os.path.exists(DB):
        os.replace(DB, DB + ".bak")
    con = sqlite3.connect(DB)
    con.executescript(open(SCHEMA, encoding="utf-8").read())
    cur = con.cursor()

    cfg = data.get("config", {})

    # ---- option sets (enumهای قابل‌ویرایش) ----
    def put_set(key, title, values):
        cur.execute("INSERT OR REPLACE INTO option_set(key,title) VALUES(?,?)", (key, title))
        for i, v in enumerate(values):
            cur.execute("INSERT INTO option(set_key,value,label,ord) VALUES(?,?,?,?)",
                        (key, v, v, i))
    put_set("task.progress", "پیشرفت", ["نشده", "در جریان", "منتظر دیگران", "انجام‌شده"])
    put_set("task.size",     "حجم",   ["خیلی کم", "کم", "متوسط", "زیاد", "خیلی زیاد"])
    put_set("task.priority", "اولویت", ["بالا", "متوسط", "پایین"])
    put_set("task.stage",    "مرحله",  ["شروع‌نشده", "در حال انجام", "منتظر بررسی", "تأیید", "انجام‌شده"])
    put_set("label",         "برچسب",  [])

    # ---- حوزه/زیردسته (از categories) در option ----
    put_set("area", "حوزه", [])
    for a in (cfg.get("categories", {}) or {}).get("areas", []):
        cur.execute("INSERT INTO option(set_key,value,label) VALUES('area',?,?)",
                    (a.get("name"), a.get("name")))
        key = "sub." + (a.get("name") or "")
        cur.execute("INSERT OR REPLACE INTO option_set(key,title) VALUES(?,?)", (key, "زیردستهٔ " + (a.get("name") or "")))
        for s in a.get("subs", []):
            cur.execute("INSERT INTO option(set_key,value,label) VALUES(?,?,?)", (key, s, s))

    # ---- کاربران و اشخاص ----
    names = set((cfg.get("people", {}) or {}).get("names", []))
    for u in users.get("users", []):
        names.add(u.get("name"))
        cur.execute("INSERT OR REPLACE INTO app_user(name,role,token,pass) VALUES(?,?,?,?)",
                    (u.get("name"), u.get("role", "member"), u.get("token"), u.get("pass")))
    if not users.get("users"):
        cur.execute("INSERT OR IGNORE INTO app_user(name,role) VALUES(?,?)", (OWNER, "owner"))

    # ---- سلسله‌مراتب per-area از access.roles (سطح اول؛ مدیر = مالک) ----
    roles = ((cfg.get("access", {}) or {}).get("roles") or {})
    for a in (cfg.get("categories", {}) or {}).get("areas", []):
        area = a.get("name")
        cur.execute("INSERT OR REPLACE INTO org_member(area,person,manager,role) VALUES(?,?,?,?)",
                    (area, OWNER, None, "manager"))
        for person, r in roles.items():
            if person == OWNER: continue
            cur.execute("INSERT OR REPLACE INTO org_member(area,person,manager,role) VALUES(?,?,?,?)",
                        (area, person, OWNER, r.get("role", "member")))

    # ---- کارها ----
    n = 0
    for tid, t in (data.get("tasks") or {}).items():
        created = t.get("createdAt")
        created_i = ts(created) if created else int(time.time())
        stage = "انجام‌شده" if t.get("status") == "done" else (t.get("progress") or "شروع‌نشده")
        cur.execute("""INSERT INTO record(id,type,title,stage,created_by,created_at,updated_by,updated_at,active)
                       VALUES(?,?,?,?,?,?,?,?,1)""",
                    (tid, "task", t.get("title", ""), stage, OWNER, created_i, OWNER, created_i))
        assignee = t.get("person") or ""      # «خودم» همان رزرو است
        cur.execute("""INSERT INTO task(id,area,sub,assigner,assignee,creator,priority,size,pct,progress,due,
                                        repeat_json,done_at)
                       VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)""",
                    (tid, t.get("area"), t.get("sub"), OWNER, assignee, OWNER,
                     t.get("priority"), t.get("size"), t.get("pct", 0), t.get("progress"),
                     t.get("due"), json.dumps(t.get("repeat") or "", ensure_ascii=False),
                     t.get("doneAt")))
        note = (t.get("note") or "").strip()
        if note:
            cur.execute("INSERT INTO comment(record_id,author,body,created_at) VALUES(?,?,?,?)",
                        (tid, OWNER, note, created_i))
        n += 1

    cur.execute("INSERT OR REPLACE INTO meta(k,v) VALUES('schema_version','1')")
    cur.execute("INSERT OR REPLACE INTO meta(k,v) VALUES('migrated_at',?)", (str(int(time.time())),))
    con.commit()

    # ---- گزارش ----
    def c(q): return cur.execute(q).fetchone()[0]
    print("daftar.db ساخته شد.")
    print("  رکوردها:", c("select count(*) from record"))
    print("  کارها:", c("select count(*) from task"), "(منبع: %d)" % n)
    print("  اشخاص (app_user):", c("select count(*) from app_user"))
    print("  org_member:", c("select count(*) from org_member"))
    print("  نظرات (از note):", c("select count(*) from comment"))
    print("  optionها:", c("select count(*) from option"))
    con.close()

if __name__ == "__main__":
    main()
