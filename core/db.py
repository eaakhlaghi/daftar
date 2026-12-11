#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
core/db.py — لایهٔ دادهٔ SQLite برای دفتر کارها (گام ۲).

هدف: پشت همان API قدیمی (data.json) بنشیند تا app.js فعلی دست‌نخورده کار کند،
ولی داده‌ها در SQLite و به صورت «کاملاً ساختاریافته» ذخیره شوند — هیچ فیلدی دور
ریخته نمی‌شود؛ هر فیلدِ فرانت‌اند خانهٔ نوع‌دارِ خودش را دارد:

  - فیلدهای ستونی  → جدول‌های record / task
  - آرایهٔ reminders → جدول فرزند reminder (یک ردیف در هر عضو)
  - یادداشت (note)  → جدول comment (یک نظرِ «note» در هر کار)
  - status          → مشتق از progress (داده‌ی اضافی ذخیره نمی‌شود)
  - تنظیمات config/* → جدول سندگونهٔ config (JSON، round-trip بدون اتلاف)

فقط کتابخانهٔ استاندارد پایتون + sqlite3. هیچ پکیجی نصب نمی‌شود.
"""

import os
import json
import time
import sqlite3
import threading
import datetime
import uuid

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SCHEMA = os.path.join(ROOT, "db", "schema.sql")

DONE_STAGE = "انجام‌شده"

# نگاشت «کلید فرانت‌اند» → «ستونِ جدول task» (فیلدهای تک‌مقداریِ ستونی)
TASK_COLS = [
    # (کلید app.js, ستون task, نوع پایتونی: 'int'|'text'|'json'|'intnull')
    ("area",        "area",         "text"),
    ("sub",         "sub",          "text"),
    ("person",      "assignee",     "text"),
    ("priority",    "priority",     "text"),
    ("size",        "size",         "text"),
    ("pct",         "pct",          "int"),
    ("progress",    "progress",     "text"),
    ("due",         "due",          "text"),
    ("rank",        "rank",         "int"),
    ("rankDate",    "rank_date",    "text"),
    ("num",         "num",          "int"),
    ("project",     "project",      "text"),
    ("repeat",      "repeat",       "text"),
    ("repeatEvery", "repeat_every", "int"),
    ("repeatUnit",  "repeat_unit",  "text"),
    ("repeatDays",  "repeat_days",  "json"),
    ("repeatEnd",   "repeat_end",   "text"),
    ("repeatCount", "repeat_count", "int"),
    ("repeatLeft",  "repeat_left",  "intnull"),
    ("repeatUntil", "repeat_until", "text"),
    ("remindLead",  "remind_lead",  "text"),
    ("remindAt",    "remind_at",    "text"),
    ("createdAt",   "created_raw",  "text"),
    ("doneAt",      "done_at",      "text"),
    ("isPrivate",   "is_private",   "int"),
    ("parentId",    "parent_id",    "idnull"),
]

# ستون‌هایی که این لایه ممکن است لازم باشد روی دیتابیسِ موجود هم تضمین کند
# (برای ارتقای daftar.db بدون مهاجرت دوباره).
_TASK_ADD = [
    ("num", "INTEGER"), ("project", "TEXT"), ("repeat", "TEXT"),
    ("repeat_every", "INTEGER"), ("repeat_unit", "TEXT"), ("repeat_days", "TEXT"),
    ("repeat_end", "TEXT"), ("repeat_count", "INTEGER"), ("repeat_left", "INTEGER"),
    ("repeat_until", "TEXT"), ("remind_lead", "TEXT"), ("remind_at", "TEXT"),
    ("created_raw", "TEXT"),
]
_REMINDER_ADD = [("ord", "INTEGER DEFAULT 0")]
_OPTION_ADD = [("weight", "INTEGER"), ("flag", "TEXT")]


def parse_iso(s):
    """رشتهٔ createdAt کلاینت (ISO) → epoch ثانیه. اگر نشد، زمان حال."""
    if not s:
        return int(time.time())
    try:
        t = str(s).replace("Z", "+00:00")
        return int(datetime.datetime.fromisoformat(t).timestamp())
    except Exception:
        return int(time.time())


def gregorian_to_jalali(gy, gm, gd):
    """تبدیلِ تاریخ میلادی → شمسی (الگوریتم استاندارد، فقط حساب)."""
    g_d_m = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334]
    gy2 = gy - 1600
    gm2 = gm - 1
    gd2 = gd - 1
    g_day_no = 365 * gy2 + (gy2 + 3) // 4 - (gy2 + 99) // 100 + (gy2 + 399) // 400
    g_day_no += g_d_m[gm2] + gd2
    if gm > 2 and ((gy % 4 == 0 and gy % 100 != 0) or (gy % 400 == 0)):
        g_day_no += 1
    j_day_no = g_day_no - 79
    j_np = j_day_no // 12053
    j_day_no %= 12053
    jy = 979 + 33 * j_np + 4 * (j_day_no // 1461)
    j_day_no %= 1461
    if j_day_no >= 366:
        jy += (j_day_no - 1) // 365
        j_day_no = (j_day_no - 1) % 365
    if j_day_no < 186:
        jm = 1 + j_day_no // 31
        jd = 1 + j_day_no % 31
    else:
        jm = 7 + (j_day_no - 186) // 30
        jd = 1 + (j_day_no - 186) % 30
    return jy, jm, jd


def current_jalali_yy():
    """دو رقمِ آخرِ سالِ شمسیِ امروز (برای کدِ YY13NNNN)."""
    now = datetime.date.today()
    jy, _, _ = gregorian_to_jalali(now.year, now.month, now.day)
    return "%02d" % (jy % 100)


class Store:
    """دسترسی هم‌زمان‌امن به daftar.db. تمام متدها زیر یک قفلِ reentrant اجرا می‌شوند."""

    def __init__(self, path):
        self.path = path
        self.lock = threading.RLock()
        self.con = sqlite3.connect(path, check_same_thread=False)
        self.con.row_factory = sqlite3.Row
        self.con.execute("PRAGMA foreign_keys = ON")
        self.con.execute("PRAGMA journal_mode = WAL")
        self._ensure_schema()

    # ---------------------------------------------------------------- اسکیما
    def _ensure_schema(self):
        with self.lock:
            with open(SCHEMA, encoding="utf-8") as f:
                self.con.executescript(f.read())
            self._add_missing("task", _TASK_ADD)
            self._add_missing("reminder", _REMINDER_ADD)
            self._add_missing("option", _OPTION_ADD)
            # نسخهٔ داده برای long-poll
            row = self.con.execute(
                "SELECT v FROM meta WHERE k='data_version'").fetchone()
            if row is None:
                self.con.execute(
                    "INSERT INTO meta(k,v) VALUES('data_version','1')")
            self.con.commit()
        # مهاجرتِ خودکارِ پروژه‌های متنیِ موجود به نوع keyword (ایدمپوتنت)
        self.ensure_project_keywords()
        # seedِ یک‌بارهٔ enumهای شخص (پیش‌اسم/نقش/نوع تماس/تاهل)
        self.ensure_person_options()

    def _add_missing(self, table, cols):
        have = {r["name"] for r in
                self.con.execute("PRAGMA table_info(%s)" % table).fetchall()}
        for name, decl in cols:
            if name not in have:
                self.con.execute(
                    "ALTER TABLE %s ADD COLUMN %s %s" % (table, name, decl))

    # ---------------------------------------------------------------- نسخه
    def version(self):
        with self.lock:
            row = self.con.execute(
                "SELECT v FROM meta WHERE k='data_version'").fetchone()
            return int(row["v"]) if row else 0

    def _bump(self):
        v = self.version() + 1
        self.con.execute(
            "INSERT OR REPLACE INTO meta(k,v) VALUES('data_version',?)", (str(v),))
        return v

    def touch(self):
        """افزایش نسخه بدون تغییر داده (مثلاً پس از ساختن رمز/حساب)."""
        with self.lock:
            v = self._bump()
            self.con.commit()
            return v

    # ---------------------------------------------------------------- کارها
    def _row_to_task(self, r, reminders, note, collaborators=None, history=None,
                     childcounts=None, times=None, labels=None):
        """ردیف پیوستهٔ record+task → دیکشنریِ دقیقِ shapeِ app.js."""
        def num(v, d=0):
            try:
                n = int(v)
                return n
            except Exception:
                return d
        progress = r["progress"] or ""
        done_at = r["done_at"] or ""
        status = "done" if (progress == DONE_STAGE or done_at) else "open"
        days = []
        if r["repeat_days"]:
            try:
                days = json.loads(r["repeat_days"]) or []
            except Exception:
                days = []
        return {
            "title":       r["title"] or "",
            "area":        r["area"] or "",
            "sub":         r["sub"] or "",
            "person":      r["assignee"] or "",
            "assigner":    r["assigner"] or "",
            "creator":     r["creator"] or "",
            "isPrivate":   1 if r["is_private"] else 0,
            "collaborators": collaborators or [],
            "priority":    r["priority"] or "",
            "size":        r["size"] or "",
            "pct":         num(r["pct"], 0),
            "progress":    progress,
            "status":      status,
            "due":         r["due"] or "",
            "rank":        num(r["rank"], 0),
            "rankDate":    r["rank_date"] or "",
            "num":         num(r["num"], 0),
            "project":     r["project"] or "",
            "keywordId":   r["keyword_id"] or "",
            "repeat":      r["repeat"] or "",
            "repeatEvery": num(r["repeat_every"], 1),
            "repeatUnit":  r["repeat_unit"] or "week",
            "repeatDays":  days,
            "repeatEnd":   r["repeat_end"] or "never",
            "repeatCount": num(r["repeat_count"], 0),
            "repeatLeft":  (None if r["repeat_left"] is None else num(r["repeat_left"], 0)),
            "repeatUntil": r["repeat_until"] or "",
            "remindLead":  ("" if r["remind_lead"] is None else str(r["remind_lead"])),
            "remindAt":    r["remind_at"] or "",
            "reminders":   reminders,
            "doneAt":      done_at,
            "note":        note,
            "createdAt":   r["created_raw"] or "",
            "returned":       1 if r["returned"] else 0,
            "seenByAssigner": 0 if r["seen_by_assigner"] == 0 else 1,
            "parentId":    r["parent_id"] or "",
            "history":     history or [],
            "childTotal":  (childcounts or {}).get("total", 0),
            "childOpen":   (childcounts or {}).get("open", 0),
            "times":       times or [],
            "labels":      labels or [],
        }

    def _reminders_of(self, record_ids):
        """record_id → آرایهٔ reminders (بازسازیِ دقیق از جدول reminder)."""
        out = {rid: [] for rid in record_ids}
        if not record_ids:
            return out
        rows = self.con.execute(
            "SELECT record_id,kind,at_value,clock FROM reminder "
            "ORDER BY record_id, ord, id").fetchall()
        for row in rows:
            rid = row["record_id"]
            if rid not in out:
                continue
            kind = row["kind"]
            at_value = row["at_value"]
            clock = row["clock"] or ""
            if kind == "date":
                entry = {"lead": None, "at": at_value or "", "time": clock}
            else:
                try:
                    lead = int(at_value)
                except Exception:
                    lead = at_value or ""
                entry = {"lead": lead, "at": "", "time": clock}
            out[rid].append(entry)
        return out

    def _collabs_of(self, record_ids):
        """record_id → فهرست نام همکاران."""
        out = {rid: [] for rid in record_ids}
        if not record_ids:
            return out
        for row in self.con.execute(
                "SELECT record_id, person FROM collaborator "
                "ORDER BY record_id, rowid").fetchall():
            if row["record_id"] in out:
                out[row["record_id"]].append(row["person"])
        return out

    def _labels_of(self, record_ids):
        """record_id → فهرست option_idهای برچسب‌های متصل."""
        out = {rid: [] for rid in record_ids}
        if not record_ids:
            return out
        for row in self.con.execute(
                "SELECT record_id, option_id FROM label_link "
                "ORDER BY record_id, option_id").fetchall():
            if row["record_id"] in out:
                out[row["record_id"]].append(row["option_id"])
        return out

    def _notes_of(self, record_ids):
        """record_id → متنِ یادداشت (بدنهٔ قدیمی‌ترین comment همان کار)."""
        out = {rid: "" for rid in record_ids}
        rows = self.con.execute(
            "SELECT record_id, body FROM comment WHERE id IN "
            "(SELECT MIN(id) FROM comment GROUP BY record_id)").fetchall()
        for row in rows:
            if row["record_id"] in out:
                out[row["record_id"]] = row["body"] or ""
        return out

    def list_tasks(self):
        """دیکشنری id→task (shapeِ app.js) برای همهٔ کارهای فعال."""
        with self.lock:
            rows = self.con.execute(
                "SELECT r.id, r.title, t.area,t.sub,t.assignee,t.assigner,t.creator,"
                "t.is_private,t.priority,t.size,"
                "t.pct,t.progress,t.due,t.rank,t.rank_date,t.num,t.project,r.keyword_id,"
                "t.repeat,t.repeat_every,t.repeat_unit,t.repeat_days,t.repeat_end,"
                "t.repeat_count,t.repeat_left,t.repeat_until,t.remind_lead,"
                "t.remind_at,t.created_raw,t.done_at,"
                "t.returned,t.seen_by_assigner,t.parent_id "
                "FROM record r JOIN task t ON t.id=r.id "
                "WHERE r.type='task' AND r.active=1").fetchall()
            ids = [r["id"] for r in rows]
            rem = self._reminders_of(ids)
            notes = self._notes_of(ids)
            collabs = self._collabs_of(ids)
            hist = self._history_of(ids)
            kids = self._child_counts(ids)
            times = self._times_of(ids)
            labels = self._labels_of(ids)
            out = {}
            for r in rows:
                out[r["id"]] = self._row_to_task(r, rem.get(r["id"], []),
                                                 notes.get(r["id"], ""),
                                                 collabs.get(r["id"], []),
                                                 hist.get(r["id"], []),
                                                 kids.get(r["id"]),
                                                 times.get(r["id"], []),
                                                 labels.get(r["id"], []))
            return out

    def get_task(self, tid):
        with self.lock:
            tasks = self.list_tasks()
            return tasks.get(tid)

    # ---- نوشتن کار (تجزیهٔ دیکشنری app.js به ستون/جدول‌های نوع‌دار) --------
    def _coerce(self, kind, v):
        if v is None:
            return None
        if kind == "int":
            try:
                return int(v)
            except Exception:
                return 0
        if kind == "intnull":
            try:
                return int(v)
            except Exception:
                return None
        if kind == "json":
            return json.dumps(v if v is not None else [], ensure_ascii=False)
        if kind == "idnull":
            return (str(v).strip() or None)
        return str(v)

    def _write_task(self, tid, d, actor, now):
        """نوشتن کاملِ فیلدهای مرئیِ app.js برای یک کار (ساخت یا جایگزینی)."""
        exists = self.con.execute(
            "SELECT 1 FROM record WHERE id=?", (tid,)).fetchone() is not None
        title = str(d.get("title") or "")
        progress = str(d.get("progress") or "")
        created_epoch = parse_iso(d.get("createdAt"))

        if exists:
            self.con.execute(
                "UPDATE record SET title=?,stage=?,updated_by=?,updated_at=?,active=1 "
                "WHERE id=?", (title, progress, actor, now, tid))
        else:
            self.con.execute(
                "INSERT INTO record(id,type,title,stage,created_by,created_at,"
                "updated_by,updated_at,active) VALUES(?,?,?,?,?,?,?,?,1)",
                (tid, "task", title, progress, actor, created_epoch, actor, now))

        # اتصالِ پروژه/کلیدواژه → record.keyword_id (گام ۴)
        if "keywordId" in d:
            kid = (str(d.get("keywordId")).strip() or None)
            self.con.execute("UPDATE record SET keyword_id=? WHERE id=?", (kid, tid))

        # ستون‌های جدول task
        cols, vals = [], []
        for key, col, kind in TASK_COLS:
            cols.append(col)
            vals.append(self._coerce(kind, d.get(key)))
        if exists:
            sets = ",".join("%s=?" % c for c in cols)
            self.con.execute("UPDATE task SET %s WHERE id=?" % sets, vals + [tid])
            # assigner فقط وقتی صریحاً داده شده به‌روز می‌شود (مجوز سمت سرور کنترل می‌شود)
            if "assigner" in d:
                self.con.execute("UPDATE task SET assigner=? WHERE id=?",
                                 (str(d.get("assigner") or ""), tid))
        else:
            assigner = str(d.get("assigner") or actor)   # پیش‌فرض: سازندهٔ کار
            placeholders = ",".join("?" * (len(cols) + 3))
            self.con.execute(
                "INSERT INTO task(id,assigner,creator,%s) VALUES(%s)"
                % (",".join(cols), placeholders),
                [tid, assigner, actor] + vals)

        # همکاران (collaborators) → جدول collaborator (جایگزینیِ کامل وقتی داده شده)
        if "collaborators" in d:
            self.con.execute("DELETE FROM collaborator WHERE record_id=?", (tid,))
            seen = set()
            for p in (d.get("collaborators") or []):
                p = str(p).strip()
                if p and p not in seen:
                    seen.add(p)
                    self.con.execute(
                        "INSERT INTO collaborator(record_id,person) VALUES(?,?)",
                        (tid, p))

        # برچسب‌ها (labels) → جدول label_link (جایگزینیِ کامل وقتی داده شده)
        if "labels" in d:
            self.con.execute("DELETE FROM label_link WHERE record_id=?", (tid,))
            seen = set()
            for oid in (d.get("labels") or []):
                try:
                    oid = int(oid)
                except Exception:
                    continue
                if oid in seen:
                    continue
                seen.add(oid)
                self.con.execute(
                    "INSERT INTO label_link(record_id,option_id) VALUES(?,?)",
                    (tid, oid))

        # reminders (آرایه) → جدول reminder
        self.con.execute("DELETE FROM reminder WHERE record_id=?", (tid,))
        rems = d.get("reminders")
        if isinstance(rems, list):
            for i, e in enumerate(rems):
                if not isinstance(e, dict):
                    continue
                at = e.get("at")
                if at:
                    kind, at_value = "date", str(at)
                else:
                    kind, at_value = "lead", ("" if e.get("lead") in (None, "")
                                              else str(e.get("lead")))
                self.con.execute(
                    "INSERT INTO reminder(record_id,kind,at_value,clock,ord) "
                    "VALUES(?,?,?,?,?)",
                    (tid, kind, at_value, str(e.get("time") or ""), i))

        # note → جدول comment (یک نظرِ یادداشت در هر کار)
        note = d.get("note")
        if note is not None:
            note = str(note)
            row = self.con.execute(
                "SELECT MIN(id) AS mid FROM comment WHERE record_id=?",
                (tid,)).fetchone()
            mid = row["mid"] if row else None
            if note.strip() == "":
                if mid is not None:
                    self.con.execute("DELETE FROM comment WHERE id=?", (mid,))
            elif mid is not None:
                self.con.execute(
                    "UPDATE comment SET body=?,edited_at=? WHERE id=?",
                    (note, now, mid))
            else:
                self.con.execute(
                    "INSERT INTO comment(record_id,author,body,created_at) "
                    "VALUES(?,?,?,?)", (tid, actor, note, now))

    def task_set(self, tid, data, actor):
        with self.lock:
            now = int(time.time())
            self._write_task(tid, data or {}, actor, now)
            v = self._bump()
            self.con.commit()
            return v

    def task_update(self, tid, patch, actor):
        with self.lock:
            cur = self.get_task(tid) or {}
            merged = dict(cur)
            for k, val in (patch or {}).items():
                if isinstance(val, dict) and val.get("__delete__"):
                    merged.pop(k, None)
                else:
                    merged[k] = val
            # گاردِ بسته‌شدن زنجیره‌ای: بستن از راه ویرایش/تیک هم تا زیرتسکِ باز هست ممکن نیست
            was_closed = self._is_closed(cur.get("progress", ""), cur.get("doneAt", ""))
            now_closed = self._is_closed(merged.get("progress", ""), merged.get("doneAt", ""))
            if now_closed and not was_closed and self._open_children_count(tid) > 0:
                raise ValueError("تا همهٔ زیرتسک‌ها بسته نشوند، این کار بسته نمی‌شود.")
            now = int(time.time())
            self._write_task(tid, merged, actor, now)
            # لاگِ تغییرِ دارنده/مرحله که از راه ویرایشِ عادی انجام شود
            if "person" in (patch or {}) and (merged.get("person", "") != cur.get("person", "")):
                self._audit(tid, actor, "assign", "assignee",
                            cur.get("person", ""), merged.get("person", ""), now)
            if "progress" in (patch or {}) and (merged.get("progress", "") != cur.get("progress", "")):
                self._audit(tid, actor, "transition", "progress",
                            cur.get("progress", ""), merged.get("progress", ""), now)
            v = self._bump()
            self.con.commit()
            return v

    # ---------------------------------------------------------------- گردش‌کار + لاگ
    def _audit(self, tid, actor, action, field="", frm="", to="", now=None):
        if now is None:
            now = int(time.time())
        self.con.execute(
            "INSERT INTO audit(record_id,actor,action,field,from_val,to_val,at) "
            "VALUES(?,?,?,?,?,?,?)", (tid, actor, action, field, frm, to, now))

    def _history_of(self, record_ids):
        """record_id → آرایهٔ رویدادهای audit (قدیم به جدید)."""
        out = {rid: [] for rid in record_ids}
        if not record_ids:
            return out
        for r in self.con.execute(
                "SELECT record_id,actor,action,field,from_val,to_val,at "
                "FROM audit ORDER BY id").fetchall():
            if r["record_id"] in out:
                out[r["record_id"]].append({
                    "actor": r["actor"] or "", "action": r["action"] or "",
                    "field": r["field"] or "", "from": r["from_val"] or "",
                    "to": r["to_val"] or "", "at": r["at"] or 0})
        return out

    # ---- زیرتسک درختی + بسته‌شدن زنجیره‌ای -------------------------------
    @staticmethod
    def _is_closed(progress, done_at):
        return (progress == DONE_STAGE) or (done_at not in (None, ""))

    def _child_counts(self, record_ids):
        """record_id → {'total':n, 'open':m} بر پایهٔ زیرتسک‌های فعال."""
        out = {rid: {"total": 0, "open": 0} for rid in record_ids}
        for r in self.con.execute(
                "SELECT t.parent_id AS pid, t.progress AS pg, t.done_at AS da "
                "FROM task t JOIN record r ON r.id=t.id "
                "WHERE r.active=1 AND IFNULL(t.parent_id,'')<>''").fetchall():
            pid = r["pid"]
            if pid in out:
                out[pid]["total"] += 1
                if not self._is_closed(r["pg"], r["da"]):
                    out[pid]["open"] += 1
        return out

    def _open_children_count(self, tid):
        n = 0
        for r in self.con.execute(
                "SELECT t.progress AS pg, t.done_at AS da FROM task t "
                "JOIN record r ON r.id=t.id WHERE r.active=1 AND t.parent_id=?",
                (tid,)).fetchall():
            if not self._is_closed(r["pg"], r["da"]):
                n += 1
        return n

    # ---- تایمر (کلاکیفای سبک) -------------------------------------------
    def _times_of(self, record_ids):
        """record_id → آرایهٔ رکوردهای زمان (قدیم به جدید)."""
        out = {rid: [] for rid in record_ids}
        for r in self.con.execute(
                "SELECT id,record_id,person,started_at,stopped_at,seconds,note "
                "FROM time_entry ORDER BY id").fetchall():
            if r["record_id"] in out:
                out[r["record_id"]].append({
                    "id": r["id"], "person": r["person"] or "",
                    "start": r["started_at"] or 0, "stop": r["stopped_at"] or 0,
                    "seconds": (r["seconds"] if r["seconds"] is not None else 0),
                    "running": 1 if r["stopped_at"] is None else 0,
                    "note": r["note"] or ""})
        return out

    def timer_write(self, action, tid, person, data):
        """تایمرِ یک شخص. action ∈ start|stop|edit|delete.
        هر لحظه فقط یک تایمرِ روشن برای هر شخص (استارت، بقیه را می‌بندد)."""
        data = data or {}
        with self.lock:
            now = int(time.time())
            if action == "start":
                for r in self.con.execute(
                        "SELECT id,started_at FROM time_entry "
                        "WHERE person=? AND stopped_at IS NULL", (person,)).fetchall():
                    self.con.execute(
                        "UPDATE time_entry SET stopped_at=?, seconds=? WHERE id=?",
                        (now, max(0, now - (r["started_at"] or now)), r["id"]))
                self.con.execute(
                    "INSERT INTO time_entry(record_id,person,started_at,stopped_at) "
                    "VALUES(?,?,?,NULL)", (tid, person, now))
            elif action == "stop":
                r = self.con.execute(
                    "SELECT id,started_at FROM time_entry WHERE record_id=? AND person=? "
                    "AND stopped_at IS NULL ORDER BY id DESC LIMIT 1",
                    (tid, person)).fetchone()
                if r:
                    self.con.execute(
                        "UPDATE time_entry SET stopped_at=?, seconds=? WHERE id=?",
                        (now, max(0, now - (r["started_at"] or now)), r["id"]))
            elif action == "edit":
                eid = data.get("id")
                r = self.con.execute(
                    "SELECT person FROM time_entry WHERE id=?", (eid,)).fetchone()
                if not r or r["person"] != person:
                    raise ValueError("فقط زمانِ خودتان را ویرایش می‌کنید.")
                if data.get("seconds") is not None:
                    try:
                        secs = max(0, int(data.get("seconds")))
                    except Exception:
                        secs = 0
                    self.con.execute(
                        "UPDATE time_entry SET seconds=?, stopped_at=COALESCE(stopped_at,?),"
                        " edited_by=? WHERE id=?", (secs, now, person, eid))
                if "note" in data:
                    self.con.execute(
                        "UPDATE time_entry SET note=?, edited_by=? WHERE id=?",
                        (str(data.get("note") or ""), person, eid))
            elif action == "delete":
                eid = data.get("id")
                r = self.con.execute(
                    "SELECT person FROM time_entry WHERE id=?", (eid,)).fetchone()
                if not r or r["person"] != person:
                    raise ValueError("فقط زمانِ خودتان را حذف می‌کنید.")
                self.con.execute("DELETE FROM time_entry WHERE id=?", (eid,))
            else:
                raise ValueError("عملِ تایمرِ نامعتبر: %s" % action)
            v = self._bump()
            self.con.commit()
            return v

    # مراحلِ گردش‌کار (قابل‌ویرایش در option؛ این‌ها پیش‌فرض‌اند)
    STAGE_START = "در حال انجام"
    STAGE_REVIEW = "منتظر بررسی"
    STAGE_APPROVE = "تأیید"

    def task_transition(self, tid, action, actor, data):
        """گذارهای گردش‌کار با ثبت audit. action ∈
        start|done|return|seen|reassign|approve|close."""
        data = data or {}
        with self.lock:
            r = self.con.execute(
                "SELECT progress,assignee,assigner FROM task WHERE id=?",
                (tid,)).fetchone()
            if not r:
                raise ValueError("کار یافت نشد")
            prog = r["progress"] or ""
            assignee = r["assignee"] or ""
            assigner = r["assigner"] or ""
            now = int(time.time())

            def set_prog(val):
                self.con.execute("UPDATE task SET progress=? WHERE id=?", (val, tid))
                self.con.execute("UPDATE record SET stage=?,updated_by=?,updated_at=? "
                                 "WHERE id=?", (val, actor, now, tid))

            if action == "start":
                set_prog(self.STAGE_START)
                self._audit(tid, actor, "transition", "progress", prog, self.STAGE_START, now)
            elif action == "done":
                set_prog(self.STAGE_REVIEW)
                self._audit(tid, actor, "transition", "progress", prog, self.STAGE_REVIEW, now)
            elif action == "return":
                self.con.execute(
                    "UPDATE task SET returned=1, seen_by_assigner=0 WHERE id=?", (tid,))
                self._audit(tid, actor, "return", "assignee", assignee, assigner, now)
            elif action == "seen":
                self.con.execute(
                    "UPDATE task SET seen_by_assigner=1 WHERE id=?", (tid,))
                self._audit(tid, actor, "seen", "", "", "", now)
            elif action == "reassign":
                to = str(data.get("to") or "").strip()
                if not to:
                    raise ValueError("گیرندهٔ تازه لازم است")
                self.con.execute(
                    "UPDATE task SET assignee=?, returned=0, seen_by_assigner=1 WHERE id=?",
                    (to, tid))
                self._audit(tid, actor, "assign", "assignee", assignee, to, now)
            elif action == "approve":
                set_prog(self.STAGE_APPROVE)
                self._audit(tid, actor, "transition", "progress", prog, self.STAGE_APPROVE, now)
            elif action == "close":
                if self._open_children_count(tid) > 0:
                    raise ValueError("تا همهٔ زیرتسک‌ها بسته نشوند، این کار بسته نمی‌شود.")
                set_prog(DONE_STAGE)
                d = str(data.get("date") or "")
                if d:
                    self.con.execute("UPDATE task SET done_at=? WHERE id=?", (d, tid))
                self._audit(tid, actor, "close", "progress", prog, DONE_STAGE, now)
            else:
                raise ValueError("گذارِ نامعتبر: %s" % action)
            v = self._bump()
            self.con.commit()
            return v

    def task_delete(self, tid):
        with self.lock:
            # حذف واقعی (مطابق رفتار API قدیمی)؛ CASCADE فرزندها را پاک می‌کند
            self.con.execute("DELETE FROM record WHERE id=?", (tid,))
            v = self._bump()
            self.con.commit()
            return v

    # ---------------------------------------------------------------- config
    def get_config(self):
        with self.lock:
            out = {}
            for row in self.con.execute("SELECT k,v FROM config").fetchall():
                try:
                    out[row["k"]] = json.loads(row["v"])
                except Exception:
                    out[row["k"]] = {}
            return out

    def config_set(self, key, data):
        with self.lock:
            self.con.execute(
                "INSERT OR REPLACE INTO config(k,v) VALUES(?,?)",
                (key, json.dumps(data, ensure_ascii=False)))
            v = self._bump()
            self.con.commit()
            return v

    def config_update(self, key, data):
        with self.lock:
            row = self.con.execute(
                "SELECT v FROM config WHERE k=?", (key,)).fetchone()
            cur = {}
            if row:
                try:
                    cur = json.loads(row["v"])
                except Exception:
                    cur = {}
            if not isinstance(cur, dict):
                cur = {}
            cur.update(data or {})
            self.con.execute(
                "INSERT OR REPLACE INTO config(k,v) VALUES(?,?)",
                (key, json.dumps(cur, ensure_ascii=False)))
            v = self._bump()
            self.con.commit()
            return v

    def config_delete(self, key):
        with self.lock:
            self.con.execute("DELETE FROM config WHERE k=?", (key,))
            v = self._bump()
            self.con.commit()
            return v

    # ---------------------------------------------------------------- گزینه‌ها (enum قابل‌ویرایش)
    def list_options(self):
        """{set_key: [{id,value,label,color,ord,active,weight,flag}, ...]} مرتب بر ord,id.
        شاملِ گزینه‌های غیرفعال هم هست؛ فرانت‌اند خودش برای انتخابگرها active را فیلتر می‌کند."""
        with self.lock:
            out = {}
            # همهٔ مجموعه‌ها را بیاور، حتی خالی‌ها (مثل label) تا ویرایشگر ببیندشان
            for r in self.con.execute("SELECT key FROM option_set").fetchall():
                out.setdefault(r["key"], [])
            for r in self.con.execute(
                    "SELECT id,set_key,value,label,color,ord,active,weight,flag "
                    "FROM option ORDER BY set_key, ord, id").fetchall():
                out.setdefault(r["set_key"], []).append({
                    "id": r["id"], "value": r["value"], "label": r["label"],
                    "color": r["color"], "ord": r["ord"],
                    "active": 1 if r["active"] else 0,
                    "weight": r["weight"], "flag": r["flag"]})
            return out

    def options_write(self, set_key, op, data):
        """ویرایش یک مجموعهٔ گزینه. op ∈ add|update|delete|reorder. خروجی: نسخهٔ تازه."""
        data = data or {}
        with self.lock:
            # اطمینان از وجود option_set
            self.con.execute(
                "INSERT OR IGNORE INTO option_set(key,title) VALUES(?,?)",
                (set_key, data.get("set_title") or set_key))

            if op == "add":
                row = self.con.execute(
                    "SELECT COALESCE(MAX(ord),-1)+1 AS n FROM option WHERE set_key=?",
                    (set_key,)).fetchone()
                ordv = data.get("ord")
                ordv = row["n"] if ordv is None else int(ordv)
                val = str(data.get("value") or data.get("label") or "").strip()
                self.con.execute(
                    "INSERT INTO option(set_key,value,label,color,ord,active,weight,flag) "
                    "VALUES(?,?,?,?,?,?,?,?)",
                    (set_key, val, data.get("label") or val, data.get("color"),
                     ordv, 1 if data.get("active", 1) else 0,
                     self._optint(data.get("weight")), data.get("flag")))
            elif op == "update":
                oid = data.get("id")
                if oid is None:
                    raise ValueError("option id لازم است")
                # تغییر نامِ مقدار → همان را در کارهای موجود هم بازنویسی کن (بدون یتیم‌شدن)
                if "value" in data:
                    old = self.con.execute(
                        "SELECT value FROM option WHERE id=? AND set_key=?",
                        (oid, set_key)).fetchone()
                    newv = str(data["value"])
                    if old and old["value"] != newv:
                        self._cascade_rename(set_key, old["value"], newv)
                fields, vals = [], []
                for k in ("value", "label", "color", "flag"):
                    if k in data:
                        fields.append("%s=?" % k)
                        vals.append(data[k])
                if "ord" in data:
                    fields.append("ord=?"); vals.append(int(data["ord"]))
                if "active" in data:
                    fields.append("active=?"); vals.append(1 if data["active"] else 0)
                if "weight" in data:
                    fields.append("weight=?"); vals.append(self._optint(data["weight"]))
                # پرچم done یکتاست: اگر این گزینه done شد، بقیهٔ همان مجموعه پاک شوند
                if data.get("flag") == "done":
                    self.con.execute(
                        "UPDATE option SET flag=NULL WHERE set_key=? AND id<>?",
                        (set_key, oid))
                if fields:
                    self.con.execute(
                        "UPDATE option SET %s WHERE id=? AND set_key=?" % ",".join(fields),
                        vals + [oid, set_key])
            elif op == "delete":
                oid = data.get("id")
                self.con.execute(
                    "DELETE FROM option WHERE id=? AND set_key=?", (oid, set_key))
            elif op == "reorder":
                for i, oid in enumerate(data.get("ids") or []):
                    self.con.execute(
                        "UPDATE option SET ord=? WHERE id=? AND set_key=?",
                        (i, oid, set_key))
            else:
                raise ValueError("op گزینه نامعتبر: %s" % op)
            v = self._bump()
            self.con.commit()
            return v

    def _cascade_rename(self, set_key, old, new):
        """تغییر نامِ یک مقدار enum را در کارهای موجود هم اعمال کن."""
        if set_key == "task.priority":
            self.con.execute("UPDATE task SET priority=? WHERE priority=?", (new, old))
        elif set_key == "task.size":
            self.con.execute("UPDATE task SET size=? WHERE size=?", (new, old))
        elif set_key in ("task.stage", "task.progress"):
            self.con.execute("UPDATE task SET progress=? WHERE progress=?", (new, old))
            self.con.execute(
                "UPDATE record SET stage=? WHERE type='task' AND stage=?", (new, old))

    @staticmethod
    def _optint(v):
        if v in (None, ""):
            return None
        try:
            return int(v)
        except Exception:
            return None

    # ---------------------------------------------------------------- چارت سازمانی (unit / unit_member)
    def list_units(self):
        """همهٔ واحدها: [{id,area,parent_id,name,ord}, ...] مرتب."""
        with self.lock:
            return [dict(r) for r in self.con.execute(
                "SELECT id,area,parent_id,name,ord FROM unit "
                "ORDER BY area, ord, name").fetchall()]

    def list_unit_members(self):
        """همهٔ عضویت‌ها: [{unit_id,person,role}, ...]."""
        with self.lock:
            return [dict(r) for r in self.con.execute(
                "SELECT unit_id,person,role FROM unit_member "
                "ORDER BY unit_id, person").fetchall()]

    def _unit_children_map(self):
        """نگاشتِ parent_id → [child_id, ...] برای پیمایشِ درخت."""
        kids = {}
        for r in self.con.execute("SELECT id,parent_id FROM unit").fetchall():
            kids.setdefault(r["parent_id"], []).append(r["id"])
        return kids

    def _descendants(self, unit_id, kids=None):
        """مجموعهٔ شناسهٔ واحد + همهٔ زیرواحدهایش (شاملِ خودش)."""
        if kids is None:
            kids = self._unit_children_map()
        out, stack = set(), [unit_id]
        while stack:
            u = stack.pop()
            if u in out:
                continue
            out.add(u)
            stack.extend(kids.get(u, []))
        return out

    def unit_by_name(self, area, name):
        """شناسهٔ واحدِ هم‌نام در این حوزه (اولین تطبیق) یا None."""
        if not area or not name:
            return None
        with self.lock:
            r = self.con.execute(
                "SELECT id FROM unit WHERE area=? AND name=? ORDER BY ord LIMIT 1",
                (area, name)).fetchone()
            return r["id"] if r else None

    def role_units(self, person, roles):
        """مجموعهٔ شناسهٔ واحدهایی که person در آن‌ها یکی از roles را دارد،
        به‌علاوهٔ همهٔ زیرواحدهای آن‌ها (دیدِ تودرتو)."""
        roles = tuple(roles)
        if not person or not roles:
            return set()
        with self.lock:
            q = ("SELECT unit_id FROM unit_member WHERE person=? AND role IN (%s)"
                 % ",".join("?" * len(roles)))
            direct = [r["unit_id"] for r in self.con.execute(q, (person,) + roles).fetchall()]
            kids = self._unit_children_map()
            out = set()
            for uid in direct:
                out |= self._descendants(uid, kids)
            return out

    def person_units(self, person):
        """مجموعهٔ شناسهٔ واحدهایی که person در آن‌ها عضو است (هر نقشی)."""
        if not person:
            return set()
        with self.lock:
            return {r["unit_id"] for r in self.con.execute(
                "SELECT unit_id FROM unit_member WHERE person=?", (person,)).fetchall()}

    def is_manager(self, person):
        """نقشِ سراسریِ مشتق برای رابط: آیا در هیچ واحدی «مدیر» است؟"""
        with self.lock:
            r = self.con.execute(
                "SELECT 1 FROM unit_member WHERE person=? AND role='manager' LIMIT 1",
                (person,)).fetchone()
            return r is not None

    def unit_write(self, op, data):
        """ویرایشِ ساختارِ چارت. op ∈ add|rename|move|delete|reorder."""
        data = data or {}
        with self.lock:
            if op == "add":
                name = str(data.get("name") or "").strip()
                parent_id = data.get("parent_id") or None
                if not name:
                    raise ValueError("name لازم است")
                if parent_id:
                    pr = self.con.execute(
                        "SELECT area FROM unit WHERE id=?", (parent_id,)).fetchone()
                    if not pr:
                        raise ValueError("واحدِ والد یافت نشد")
                    area = pr["area"]        # فرزند همان حوزهٔ والد
                else:
                    area = str(data.get("area") or "")
                    if not area:
                        raise ValueError("area لازم است")
                nid = "u" + uuid.uuid4().hex[:12]
                mx = self.con.execute(
                    "SELECT COALESCE(MAX(ord),0)+1 AS n FROM unit "
                    "WHERE area=? AND IFNULL(parent_id,'')=IFNULL(?,'')",
                    (area, parent_id)).fetchone()["n"]
                self.con.execute(
                    "INSERT INTO unit(id,area,parent_id,name,ord) VALUES(?,?,?,?,?)",
                    (nid, area, parent_id, name, mx))
            elif op == "rename":
                uid = str(data.get("id") or "")
                name = str(data.get("name") or "").strip()
                if not uid or not name:
                    raise ValueError("id و name لازم است")
                self.con.execute("UPDATE unit SET name=? WHERE id=?", (name, uid))
            elif op == "move":
                uid = str(data.get("id") or "")
                parent_id = data.get("parent_id") or None
                if not uid:
                    raise ValueError("id لازم است")
                if parent_id:
                    if parent_id == uid or parent_id in self._descendants(uid):
                        raise ValueError("این جابه‌جایی حلقه می‌سازد")
                    pr = self.con.execute(
                        "SELECT area FROM unit WHERE id=?", (parent_id,)).fetchone()
                    if not pr:
                        raise ValueError("واحدِ والد یافت نشد")
                    self.con.execute(
                        "UPDATE unit SET parent_id=?, area=? WHERE id=?",
                        (parent_id, pr["area"], uid))
                else:
                    self.con.execute(
                        "UPDATE unit SET parent_id=NULL WHERE id=?", (uid,))
            elif op == "delete":
                uid = str(data.get("id") or "")
                if not uid:
                    raise ValueError("id لازم است")
                row = self.con.execute(
                    "SELECT parent_id FROM unit WHERE id=?", (uid,)).fetchone()
                if row:
                    # فرزندان به والدِ این واحد منتقل می‌شوند (نه حذفِ زنجیره‌ای)
                    self.con.execute(
                        "UPDATE unit SET parent_id=? WHERE parent_id=?",
                        (row["parent_id"], uid))
                    self.con.execute("DELETE FROM unit WHERE id=?", (uid,))
            elif op == "reorder":
                ids = data.get("ids") or []
                for i, uid in enumerate(ids):
                    self.con.execute("UPDATE unit SET ord=? WHERE id=?", (i, uid))
            else:
                raise ValueError("op چارت نامعتبر: %s" % op)
            v = self._bump()
            self.con.commit()
            return v

    def umember_write(self, op, data):
        """ویرایشِ عضویتِ واحد. op ∈ set|remove."""
        data = data or {}
        uid = str(data.get("unit_id") or "")
        person = str(data.get("person") or "")
        if not uid or not person:
            raise ValueError("unit_id و person لازم است")
        with self.lock:
            if op == "set":
                role = data.get("role") or "member"
                if role not in ("manager", "member", "viewer"):
                    raise ValueError("نقش نامعتبر: %s" % role)
                self.con.execute(
                    "INSERT OR REPLACE INTO unit_member(unit_id,person,role) "
                    "VALUES(?,?,?)", (uid, person, role))
            elif op == "remove":
                self.con.execute(
                    "DELETE FROM unit_member WHERE unit_id=? AND person=?",
                    (uid, person))
            else:
                raise ValueError("op عضویت نامعتبر: %s" % op)
            v = self._bump()
            self.con.commit()
            return v

    # ---------------------------------------------------------------- کلیدواژه/پروژه (نوع keyword)
    # نگاشتِ «کلید app.js» → «ستونِ keyword» (نوع: text|int)
    KEYWORD_COLS = [
        ("fa",           "fa",            "text"),
        ("en",           "en",            "text"),
        ("ownerSubject", "owner_subject", "text"),
        ("topic",        "topic",         "text"),
        ("repeatNo",     "repeat_no",     "text"),
        ("internal",     "internal",      "int"),
        ("status",       "status",        "text"),
        ("salesTag",     "sales_tag",     "text"),
        ("definedAt",    "defined_at",    "text"),
        ("endedAt",      "ended_at",      "text"),
        ("note",         "note",          "text"),
    ]

    @staticmethod
    def _compose_fa(data):
        """کلیدواژهٔ فارسیِ سه‌بخشی را بساز: اگر fa صریح داده شده همان؛ وگرنه از
        [صاحب‌موضوع]-[موضوع]-[شمارهٔ‌تکرار] با حذفِ بخش‌های خالی."""
        fa = str(data.get("fa") or "").strip()
        if fa:
            return fa
        parts = [str(data.get(k) or "").strip()
                 for k in ("ownerSubject", "topic", "repeatNo")]
        return "-".join(p for p in parts if p)

    def list_keywords(self):
        """همهٔ پروژه‌های فعال: [{id, fa, en, ownerSubject, ..., taskCount}, ...]."""
        with self.lock:
            counts = {}
            for row in self.con.execute(
                    "SELECT keyword_id, COUNT(*) AS n FROM record "
                    "WHERE type='task' AND active=1 AND keyword_id IS NOT NULL "
                    "GROUP BY keyword_id").fetchall():
                counts[row["keyword_id"]] = row["n"]
            out = []
            rows = self.con.execute(
                "SELECT k.id, k.fa, k.en, k.owner_subject, k.topic, k.repeat_no, "
                "k.internal, k.status, k.sales_tag, k.defined_at, k.ended_at, k.note "
                "FROM keyword k JOIN record r ON r.id=k.id "
                "WHERE r.type='keyword' AND r.active=1 "
                "ORDER BY k.fa").fetchall()
            for r in rows:
                out.append({
                    "id": r["id"], "fa": r["fa"] or "", "en": r["en"] or "",
                    "ownerSubject": r["owner_subject"] or "",
                    "topic": r["topic"] or "", "repeatNo": r["repeat_no"] or "",
                    "internal": (None if r["internal"] is None else int(r["internal"])),
                    "status": r["status"] or "", "salesTag": r["sales_tag"] or "",
                    "definedAt": r["defined_at"] or "", "endedAt": r["ended_at"] or "",
                    "note": r["note"] or "", "taskCount": counts.get(r["id"], 0)})
            return out

    def keyword_write(self, op, data, actor):
        """ویرایشِ رجیسترِ پروژه. op ∈ add|update|delete. خروجی: نسخهٔ تازه."""
        data = data or {}
        now = int(time.time())
        with self.lock:
            if op == "add":
                fa = self._compose_fa(data)
                if not fa:
                    raise ValueError("کلیدواژهٔ پروژه (دست‌کم یک بخش) لازم است")
                dup = self.con.execute(
                    "SELECT k.id FROM keyword k JOIN record r ON r.id=k.id "
                    "WHERE k.fa=? AND r.active=1", (fa,)).fetchone()
                if dup:
                    raise ValueError("پروژه‌ای با همین کلیدواژه از قبل هست: %s" % fa)
                kid = "k" + uuid.uuid4().hex[:12]
                self.con.execute(
                    "INSERT INTO record(id,type,title,created_by,created_at,"
                    "updated_by,updated_at,active) VALUES(?,?,?,?,?,?,?,1)",
                    (kid, "keyword", fa, actor, now, actor, now))
                cols = ["id", "fa"]
                vals = [kid, fa]
                for key, col, knd in self.KEYWORD_COLS:
                    if col == "fa":
                        continue
                    if key in data:
                        cols.append(col)
                        vals.append(self._coerce(knd, data.get(key)))
                self.con.execute(
                    "INSERT INTO keyword(%s) VALUES(%s)"
                    % (",".join(cols), ",".join("?" * len(cols))), vals)
            elif op == "update":
                kid = str(data.get("id") or "")
                if not kid:
                    raise ValueError("id پروژه لازم است")
                # تغییرِ کلیدواژهٔ فارسی → در کَشِ project کارهای متصل هم بازنویسی شود
                if "fa" in data:
                    newfa = str(data.get("fa") or "").strip()
                    if not newfa:
                        raise ValueError("کلیدواژه نمی‌تواند خالی باشد")
                    dup = self.con.execute(
                        "SELECT k.id FROM keyword k JOIN record r ON r.id=k.id "
                        "WHERE k.fa=? AND r.active=1 AND k.id<>?",
                        (newfa, kid)).fetchone()
                    if dup:
                        raise ValueError("کلیدواژهٔ تکراری: %s" % newfa)
                    self.con.execute(
                        "UPDATE task SET project=? WHERE id IN "
                        "(SELECT id FROM record WHERE keyword_id=?)", (newfa, kid))
                    self.con.execute(
                        "UPDATE record SET title=? WHERE id=?", (newfa, kid))
                fields, vals = [], []
                for key, col, knd in self.KEYWORD_COLS:
                    if key in data:
                        fields.append("%s=?" % col)
                        vals.append(self._coerce(knd, data.get(key)))
                if fields:
                    self.con.execute(
                        "UPDATE keyword SET %s WHERE id=?" % ",".join(fields),
                        vals + [kid])
                self.con.execute(
                    "UPDATE record SET updated_by=?,updated_at=? WHERE id=?",
                    (actor, now, kid))
            elif op == "delete":
                kid = str(data.get("id") or "")
                if not kid:
                    raise ValueError("id پروژه لازم است")
                # حذفِ منطقی: از انتخابگرها پنهان می‌شود؛ کارهای متصل متن/پیوندشان را
                # نگه می‌دارند (یتیم نمی‌شوند).
                self.con.execute(
                    "UPDATE record SET active=0,updated_by=?,updated_at=? WHERE id=?",
                    (actor, now, kid))
            else:
                raise ValueError("op پروژه نامعتبر: %s" % op)
            v = self._bump()
            self.con.commit()
            return v

    def ensure_project_keywords(self):
        """مهاجرتِ خودکارِ یک‌باره: هر مقدارِ متنیِ project که هنوز به keyword وصل
        نشده، به یک رکوردِ keyword تبدیل و کارها به آن وصل می‌شوند. ایدمپوتنت:
        فقط کارهایی را دست می‌زند که keyword_id آن‌ها NULL است."""
        with self.lock:
            rows = self.con.execute(
                "SELECT DISTINCT t.project AS p FROM task t "
                "JOIN record r ON r.id=t.id "
                "WHERE r.type='task' AND r.active=1 "
                "AND t.project IS NOT NULL AND t.project<>'' "
                "AND r.keyword_id IS NULL").fetchall()
            changed = False
            now = int(time.time())
            for row in rows:
                fa = row["p"]
                kw = self.con.execute(
                    "SELECT k.id FROM keyword k JOIN record r ON r.id=k.id "
                    "WHERE k.fa=? AND r.active=1", (fa,)).fetchone()
                if kw:
                    kid = kw["id"]
                else:
                    kid = "k" + uuid.uuid4().hex[:12]
                    self.con.execute(
                        "INSERT INTO record(id,type,title,created_by,created_at,"
                        "updated_by,updated_at,active) VALUES(?,?,?,?,?,?,?,1)",
                        (kid, "keyword", fa, "migrate", now, "migrate", now))
                    self.con.execute(
                        "INSERT INTO keyword(id,fa,status) VALUES(?,?,?)",
                        (kid, fa, "در حال اجرا"))
                self.con.execute(
                    "UPDATE record SET keyword_id=? WHERE keyword_id IS NULL "
                    "AND type='task' AND id IN "
                    "(SELECT id FROM task WHERE project=?)", (kid, fa))
                changed = True
            if changed:
                self.con.commit()
            return changed

    # ---------------------------------------------------------------- شخص (نوع person)
    # نگاشتِ «کلید app.js» → «ستونِ person» (نوع: text|int|intnull)
    PERSON_COLS = [
        ("kind",           "kind",            "text"),
        ("prefix",         "prefix",          "text"),
        ("firstName",      "first_name",      "text"),
        ("lastName",       "last_name",       "text"),
        ("fatherName",     "father_name",     "text"),
        ("birthDate",      "birth_date",      "text"),
        ("note",           "note",            "text"),
        ("legacyCode",     "legacy_code",     "text"),
        ("nationalCode",   "national_code",   "text"),
        ("educationLevel", "education_level", "text"),
        ("educationField", "education_field", "text"),
        ("howKnown",       "how_known",       "text"),
        ("orgNationalId",  "org_national_id", "text"),
        ("econCode",       "econ_code",       "text"),
        ("sealPath",       "seal_path",       "text"),
        ("logoPath",       "logo_path",       "text"),
        ("workAddr",       "work_addr",       "text"),
        ("workPostal",     "work_postal",     "text"),
        ("homeAddr",       "home_addr",       "text"),
        ("homePostal",     "home_postal",     "text"),
        ("marital",        "marital",         "text"),
        ("childrenCount",  "children_count",  "intnull"),
        ("personalPhoto",  "personal_photo",  "text"),
        ("idcardPath",     "idcard_path",     "text"),
        ("birthcertPath",  "birthcert_path",  "text"),
        ("eduDocPath",     "edu_doc_path",    "text"),
        ("signaturePath",  "signature_path",  "text"),
        ("insuranceStart", "insurance_start", "text"),
        ("insuranceEnd",   "insurance_end",   "text"),
        ("insuranceNo",    "insurance_no",    "text"),
    ]

    PERSON_OPTION_DEFAULTS = {
        "person.prefix": ("پیش‌اسم",
            ["آقای", "خانم", "آقای دکتر", "خانم دکتر", "آقای مهندس", "خانم مهندس"]),
        "person.role": ("نقش شخص",
            ["مشتری", "تأمین‌کننده", "همکار", "رقیب", "سازمان دولتی", "پرسنل"]),
        "person.contact_kind": ("نوع راه ارتباطی",
            ["موبایل", "تلفن محل کار", "تلفن محل سکونت", "فکس", "ایمیل", "تلگرام",
             "واتس‌آپ", "لینکدین", "وب‌سایت", "شماره شبا", "شماره حساب",
             "شماره کارت بانکی"]),
        "person.marital": ("وضعیت تاهل", ["مجرد", "متاهل"]),
    }

    def ensure_person_options(self):
        """seedِ یک‌بارهٔ enumهای شخص (اگر مجموعه خالی بود). ایدمپوتنت."""
        with self.lock:
            changed = False
            for key, (title, vals) in self.PERSON_OPTION_DEFAULTS.items():
                self.con.execute(
                    "INSERT OR IGNORE INTO option_set(key,title) VALUES(?,?)",
                    (key, title))
                n = self.con.execute(
                    "SELECT COUNT(*) AS n FROM option WHERE set_key=?",
                    (key,)).fetchone()["n"]
                if not n:
                    for i, v in enumerate(vals):
                        self.con.execute(
                            "INSERT INTO option(set_key,value,label,ord,active) "
                            "VALUES(?,?,?,?,1)", (key, v, v, i))
                    changed = True
            if changed:
                self.con.commit()
            return changed

    @staticmethod
    def _person_display(d, existing):
        """نام نمایشی: حقوقی → نام سازمان (last_name)؛ حقیقی → پیش‌اسم+نام+نام‌خانوادگی."""
        def g(k, col):
            return str((d[k] if k in d else (existing or {}).get(col) or "") or "").strip()
        kind = g("kind", "kind") or "حقیقی"
        if kind == "حقوقی":
            return g("lastName", "last_name") or g("firstName", "first_name")
        parts = [g("prefix", "prefix"), g("firstName", "first_name"),
                 g("lastName", "last_name")]
        return " ".join(p for p in parts if p)

    def _next_person_code(self, yy):
        """کدِ تازهٔ YY13NNNN (سریال per سال؛ ارقام لاتین برای مرتب‌سازی)."""
        pfx = "%s13" % yy
        row = self.con.execute(
            "SELECT id FROM record WHERE type='person' AND id LIKE ? "
            "ORDER BY id DESC LIMIT 1", (pfx + "%",)).fetchone()
        nxt = 1
        if row and len(row["id"]) == 8 and row["id"][:4] == pfx and row["id"][4:].isdigit():
            nxt = int(row["id"][4:]) + 1
        return "%s%04d" % (pfx, nxt)

    def _write_person_children(self, pid, d):
        """جایگزینیِ کاملِ تماس‌ها و رابطه‌های سازمانی اگر در داده آمده باشند."""
        if "contacts" in d:
            self.con.execute("DELETE FROM person_contact WHERE person_id=?", (pid,))
            for i, c in enumerate(d.get("contacts") or []):
                self.con.execute(
                    "INSERT INTO person_contact(person_id,kind,value,label,is_primary,ord)"
                    " VALUES(?,?,?,?,?,?)",
                    (pid, str(c.get("kind") or ""), str(c.get("value") or ""),
                     str(c.get("label") or ""), 1 if c.get("isPrimary") else 0,
                     int(c.get("ord", i))))
        if "orgLinks" in d:
            old = [r["id"] for r in self.con.execute(
                "SELECT id FROM org_link WHERE person_id=?", (pid,)).fetchall()]
            if old:
                qs = ",".join("?" * len(old))
                self.con.execute(
                    "DELETE FROM org_link_role WHERE link_id IN (%s)" % qs, old)
                self.con.execute("DELETE FROM org_link WHERE person_id=?", (pid,))
            for lk in d.get("orgLinks") or []:
                org_id = str(lk.get("orgId") or "").strip()
                if not org_id:
                    continue
                cur = self.con.execute(
                    "INSERT INTO org_link(person_id,org_id,post,unit,start_date,"
                    "end_date,note) VALUES(?,?,?,?,?,?,?)",
                    (pid, org_id, str(lk.get("post") or ""), str(lk.get("unit") or ""),
                     str(lk.get("startDate") or ""), str(lk.get("endDate") or ""),
                     str(lk.get("note") or "")))
                lid = cur.lastrowid
                seen = set()
                for role in (lk.get("roles") or []):
                    role = str(role or "").strip()
                    if role and role not in seen:
                        seen.add(role)
                        self.con.execute(
                            "INSERT OR IGNORE INTO org_link_role(link_id,role) "
                            "VALUES(?,?)", (lid, role))

    def list_persons(self):
        """همهٔ اشخاصِ فعال با تماس‌ها و رابطه‌های سازمانی (+نقش)."""
        with self.lock:
            # تماس‌ها per شخص
            contacts = {}
            for r in self.con.execute(
                    "SELECT id,person_id,kind,value,label,is_primary,ord "
                    "FROM person_contact ORDER BY person_id, ord, id").fetchall():
                contacts.setdefault(r["person_id"], []).append({
                    "id": r["id"], "kind": r["kind"] or "", "value": r["value"] or "",
                    "label": r["label"] or "", "isPrimary": bool(r["is_primary"]),
                    "ord": r["ord"]})
            # نقش‌ها per رابطه
            roles = {}
            for r in self.con.execute(
                    "SELECT link_id, role FROM org_link_role").fetchall():
                roles.setdefault(r["link_id"], []).append(r["role"])
            links = {}
            for r in self.con.execute(
                    "SELECT id,person_id,org_id,post,unit,start_date,end_date,note "
                    "FROM org_link ORDER BY person_id, id").fetchall():
                links.setdefault(r["person_id"], []).append({
                    "id": r["id"], "orgId": r["org_id"], "post": r["post"] or "",
                    "unit": r["unit"] or "", "startDate": r["start_date"] or "",
                    "endDate": r["end_date"] or "", "note": r["note"] or "",
                    "roles": roles.get(r["id"], [])})
            out = []
            cols = ", ".join("p." + c for _, c, _ in self.PERSON_COLS)
            for r in self.con.execute(
                    "SELECT p.id, p.display_name, %s "
                    "FROM person p JOIN record r ON r.id=p.id "
                    "WHERE r.type='person' AND r.active=1 "
                    "ORDER BY p.display_name" % cols).fetchall():
                rec = {"id": r["id"], "displayName": r["display_name"] or ""}
                for key, col, _ in self.PERSON_COLS:
                    rec[key] = r[col]
                rec["contacts"] = contacts.get(r["id"], [])
                rec["orgLinks"] = links.get(r["id"], [])
                out.append(rec)
            return out

    def person_write(self, op, data, actor):
        """ویرایشِ نوع شخص. op ∈ add|update|delete. خروجی: نسخهٔ تازه."""
        data = data or {}
        now = int(time.time())
        with self.lock:
            if op == "add":
                yy = str(data.get("yy") or current_jalali_yy())
                pid = self._next_person_code(yy)
                disp = self._person_display(data, None)
                self.con.execute(
                    "INSERT INTO record(id,type,title,created_by,created_at,"
                    "updated_by,updated_at,active) VALUES(?,?,?,?,?,?,?,1)",
                    (pid, "person", disp, actor, now, actor, now))
                cols, vals = ["id", "display_name"], [pid, disp]
                for key, col, knd in self.PERSON_COLS:
                    if key in data:
                        cols.append(col)
                        vals.append(self._coerce(knd, data.get(key)))
                self.con.execute(
                    "INSERT INTO person(%s) VALUES(%s)"
                    % (",".join(cols), ",".join("?" * len(cols))), vals)
                self._write_person_children(pid, data)
                self._audit(pid, actor, "create", None, None, disp, now)
            elif op == "update":
                pid = str(data.get("id") or "")
                if not pid:
                    raise ValueError("id شخص لازم است")
                existing = self.con.execute(
                    "SELECT * FROM person WHERE id=?", (pid,)).fetchone()
                existing = dict(existing) if existing else {}
                fields, vals = [], []
                for key, col, knd in self.PERSON_COLS:
                    if key in data:
                        fields.append("%s=?" % col)
                        vals.append(self._coerce(knd, data.get(key)))
                # نام نمایشی را اگر بخشی از نام/ماهیت تغییر کرد بازمحاسبه کن
                disp = self._person_display(data, existing)
                fields.append("display_name=?"); vals.append(disp)
                if fields:
                    self.con.execute(
                        "UPDATE person SET %s WHERE id=?" % ",".join(fields),
                        vals + [pid])
                self.con.execute(
                    "UPDATE record SET title=?,updated_by=?,updated_at=? WHERE id=?",
                    (disp, actor, now, pid))
                self._write_person_children(pid, data)
                self._audit(pid, actor, "edit", None, None, disp, now)
            elif op == "delete":
                pid = str(data.get("id") or "")
                if not pid:
                    raise ValueError("id شخص لازم است")
                self.con.execute(
                    "UPDATE record SET active=0,updated_by=?,updated_at=? WHERE id=?",
                    (actor, now, pid))
                self._audit(pid, actor, "delete", None, None, None, now)
            else:
                raise ValueError("op شخص نامعتبر: %s" % op)
            v = self._bump()
            self.con.commit()
            return v

    # ---------------------------------------------------------------- کاربران
    def list_users(self):
        with self.lock:
            return [dict(r) for r in self.con.execute(
                "SELECT name,role,token,pass,person_code FROM app_user "
                "ORDER BY rowid").fetchall()]

    def get_user_by_name(self, name):
        with self.lock:
            r = self.con.execute(
                "SELECT name,role,token,pass,person_code FROM app_user "
                "WHERE name=?", (name,)).fetchone()
            return dict(r) if r else None

    def add_user(self, name, role, token):
        with self.lock:
            self.con.execute(
                "INSERT OR IGNORE INTO app_user(name,role,token) VALUES(?,?,?)",
                (name, role, token))
            self.con.commit()

    def remove_user(self, name):
        with self.lock:
            self.con.execute("DELETE FROM app_user WHERE name=?", (name,))
            self.con.commit()

    def set_pass(self, name, pass_hash):
        with self.lock:
            self.con.execute(
                "UPDATE app_user SET pass=? WHERE name=?", (pass_hash, name))
            self.con.commit()

    def clear_pass(self, name):
        with self.lock:
            self.con.execute(
                "UPDATE app_user SET pass=NULL WHERE name=?", (name,))
            self.con.commit()

    # ---------------------------------------------------------------- نشست‌ها
    def new_session(self, sid, name):
        with self.lock:
            self.con.execute(
                "INSERT OR REPLACE INTO session(sid,name,created) VALUES(?,?,?)",
                (sid, name, int(time.time())))
            self.con.commit()

    def session_name(self, sid):
        with self.lock:
            if not sid:
                return None
            r = self.con.execute(
                "SELECT name FROM session WHERE sid=?", (sid,)).fetchone()
            return r["name"] if r else None

    def drop_session(self, sid):
        with self.lock:
            self.con.execute("DELETE FROM session WHERE sid=?", (sid,))
            self.con.commit()

    def drop_sessions_of(self, name):
        with self.lock:
            self.con.execute("DELETE FROM session WHERE name=?", (name,))
            self.con.commit()
