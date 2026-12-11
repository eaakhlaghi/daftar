# -*- coding: utf-8 -*-
"""مهاجرتِ یک‌بارهٔ دفترچهٔ اشخاص (PhoneBook V3) → نوع person در daftar.db.

فقط کتابخانهٔ استاندارد (zipfile + xml). هیچ نصبی لازم نیست.

کاربرد:
    python db/import_phonebook.py <مسیر-اکسلِ-دفترچه> [مسیر-daftar.db]

نگاشت:
- هر ردیفِ شیتِ «اشخاص» → یک رکوردِ person. کدِ قدیمیِ YY19NNNN در
  legacy_code؛ کدِ تازهٔ YY13NNNN (YY همان سالِ قدیمی، سریالِ تازه per سال).
- ماهیت: «حقوقی» اگر نقشِ ردیف = «شخص حقوقی»؛ وگرنه «حقیقی».
- شیتِ «راه‌های ارتباطی» → person_contact (گروه بر کدِ قدیمی).
- شیتِ «پست‌های سازمانی» → org_link به سازمانِ «شرکت فتح‌نور میهن»
  (یک رکوردِ حقوقی که اگر نبود ساخته می‌شود) با نقشِ «پرسنل».
- **ایدمپوتنت:** کلیدِ یکتا = legacy_code؛ اجرای دوباره به‌روز می‌کند نه تکرار.

موردِ باز (به فازِ بعد): اتصالِ اشخاص به سازمان‌های بیرونی («نام سازمان
مرتبط») — چون نیازمندِ ساختِ رکوردِ سازمان برای هر نامِ آزاد است و کیفیتِ
دادهٔ آن یکدست نیست.
"""
import os
import re
import sys
import time
import sqlite3
import zipfile
import xml.etree.ElementTree as ET

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from core.db import current_jalali_yy  # سالِ شمسیِ جاری (برای کدِ fallback)

try:
    sys.stdout.reconfigure(encoding="utf-8")
except Exception:
    pass

M = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
RK = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id"

COMPANY_LEGACY = "ORG-FNM"          # کلیدِ ایدمپوتنتِ رکوردِ سازمانِ شرکت
COMPANY_NAME = "شرکت فتح‌نور میهن"


def _colnum(ref):
    m = re.match(r"([A-Z]+)(\d+)", ref)
    n = 0
    for ch in m.group(1):
        n = n * 26 + (ord(ch) - 64)
    return n, int(m.group(2))


def read_sheets(xlsx_path):
    z = zipfile.ZipFile(xlsx_path)
    shared = []
    if "xl/sharedStrings.xml" in z.namelist():
        t = ET.fromstring(z.read("xl/sharedStrings.xml"))
        for si in t.findall(M + "si"):
            shared.append("".join(x.text or "" for x in si.iter(M + "t")))
    wb = ET.fromstring(z.read("xl/workbook.xml"))
    rels = ET.fromstring(z.read("xl/_rels/workbook.xml.rels"))
    tgt = {r.attrib["Id"]: r.attrib["Target"] for r in rels}

    def cell_text(c):
        t = c.attrib.get("t")
        if t == "inlineStr":
            return "".join(x.text or "" for x in c.iter(M + "t"))
        v = c.find(M + "v")
        if v is None:
            return ""
        if t == "s":
            return shared[int(v.text)]
        return v.text or ""

    sheets = {}
    for s in wb.findall(".//" + M + "sheet"):
        name = s.attrib["name"]
        f = tgt[s.attrib[RK]].replace("\\", "/").lstrip("/")
        f = f if f.startswith("xl/") else "xl/" + f
        ws = ET.fromstring(z.read(f))
        rows = {}
        for c in ws.iter(M + "c"):
            ref = c.attrib.get("r")
            if not ref:
                continue
            col, row = _colnum(ref)
            val = (cell_text(c) or "").strip()
            if val:
                rows.setdefault(row, {})[col] = val
        sheets[name] = rows
    return sheets


# نگاشتِ ستون‌های شیتِ «اشخاص» (۱-مبنا؛ ستونِ ۱ خالی است)
AC = {
    "code": 2, "prefix": 8, "first": 9, "last": 10, "father": 11, "birth": 12,
    "role": 13, "org_name": 14, "edu_level": 19, "edu_field": 20, "how_known": 21,
    "national_code": 22, "org_national_id": 23, "econ_code": 24,
    "work_addr": 25, "work_postal": 26, "home_addr": 27, "home_postal": 28,
    "marital": 29, "children": 30, "ins_start": 38, "ins_end": 39,
    "ins_no": 40, "note": 41,
}


def main():
    if len(sys.argv) < 2:
        raise SystemExit(__doc__)
    xlsx = sys.argv[1]
    db = sys.argv[2] if len(sys.argv) > 2 else os.path.join(
        os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "daftar.db")
    if not os.path.exists(xlsx):
        raise SystemExit("اکسل پیدا نشد: %s" % xlsx)
    if not os.path.exists(db):
        raise SystemExit("داده پیدا نشد: %s" % db)

    sheets = read_sheets(xlsx)
    persons_rows = sheets.get("اشخاص", {})
    contacts_rows = sheets.get("راه‌های ارتباطی", {})
    posts_rows = sheets.get("پست‌های سازمانی", {})

    con = sqlite3.connect(db, timeout=30)
    con.row_factory = sqlite3.Row
    con.execute("PRAGMA busy_timeout=30000")
    con.execute("PRAGMA foreign_keys=ON")
    now = int(time.time())

    # شمارنده‌های سریالِ تازه per (yy,13): از بیشینهٔ موجود در DB شروع کن
    serial = {}

    def next_code(yy):
        if yy not in serial:
            pfx = "%s13" % yy
            row = con.execute(
                "SELECT id FROM record WHERE type='person' AND id LIKE ? "
                "ORDER BY id DESC LIMIT 1", (pfx + "%",)).fetchone()
            serial[yy] = (int(row["id"][4:]) if row and row["id"][4:].isdigit()
                          else 0)
        serial[yy] += 1
        return "%s13%04d" % (yy, serial[yy])

    def find_by_legacy(lc):
        r = con.execute(
            "SELECT id FROM person WHERE legacy_code=?", (lc,)).fetchone()
        return r["id"] if r else None

    def upsert_person(legacy, kind, fields, disp):
        pid = find_by_legacy(legacy)
        if pid:
            sets = ",".join("%s=?" % k for k in fields)
            con.execute("UPDATE person SET %s,display_name=? WHERE id=?" % sets,
                        list(fields.values()) + [disp, pid])
            con.execute(
                "UPDATE record SET title=?,updated_by='migrate',updated_at=? "
                "WHERE id=?", (disp, now, pid))
            return pid, False
        yy = legacy[:2] if legacy[:2].isdigit() else current_jalali_yy()
        pid = next_code(yy)
        con.execute(
            "INSERT INTO record(id,type,title,created_by,created_at,"
            "updated_by,updated_at,active) VALUES(?,?,?,?,?,?,?,1)",
            (pid, "person", disp, "migrate", now, "migrate", now))
        cols = ["id", "kind", "legacy_code", "display_name"] + list(fields.keys())
        vals = [pid, kind, legacy, disp] + list(fields.values())
        con.execute("INSERT INTO person(%s) VALUES(%s)"
                    % (",".join(cols), ",".join("?" * len(cols))), vals)
        return pid, True

    # ۱) سازمانِ شرکت (برای پست‌های پرسنلی)
    org_id, _ = upsert_person(COMPANY_LEGACY, "حقوقی",
                              {"last_name": COMPANY_NAME}, COMPANY_NAME)

    # ۲) اشخاص
    old2new = {}
    ins = upd = 0
    for r in sorted(persons_rows):
        if r < 3:  # ۱ و ۲ عنوان
            continue
        d = persons_rows[r]
        legacy = d.get(AC["code"], "")
        if not legacy:
            continue
        role = d.get(AC["role"], "")
        kind = "حقوقی" if role == "شخص حقوقی" else "حقیقی"
        prefix = d.get(AC["prefix"], "")
        first = d.get(AC["first"], "")
        last = d.get(AC["last"], "")
        if kind == "حقوقی":
            # نامِ سازمانِ حقوقی در ستونِ «نام سازمان (شخص حقوقی)» است
            last = d.get(AC["org_name"], "") or last or first
            disp = last
        else:
            disp = " ".join(x for x in (prefix, first, last) if x)
        if not disp.strip():
            continue  # ردیفِ خالیِ دفترچه را وارد نکن
        fields = {
            "prefix": prefix, "first_name": first, "last_name": last,
            "father_name": d.get(AC["father"], ""),
            "birth_date": d.get(AC["birth"], ""),
            "national_code": d.get(AC["national_code"], ""),
            "org_national_id": d.get(AC["org_national_id"], ""),
            "econ_code": d.get(AC["econ_code"], ""),
            "education_level": d.get(AC["edu_level"], ""),
            "education_field": d.get(AC["edu_field"], ""),
            "how_known": d.get(AC["how_known"], ""),
            "work_addr": d.get(AC["work_addr"], ""),
            "work_postal": d.get(AC["work_postal"], ""),
            "home_addr": d.get(AC["home_addr"], ""),
            "home_postal": d.get(AC["home_postal"], ""),
            "marital": d.get(AC["marital"], ""),
            "insurance_start": d.get(AC["ins_start"], ""),
            "insurance_end": d.get(AC["ins_end"], ""),
            "insurance_no": d.get(AC["ins_no"], ""),
            "note": d.get(AC["note"], ""),
        }
        ch = d.get(AC["children"], "")
        fields_children = int(ch) if ch.isdigit() else None
        pid, created = upsert_person(legacy, kind, fields, disp)
        con.execute("UPDATE person SET children_count=? WHERE id=?",
                    (fields_children, pid))
        old2new[legacy] = pid
        ins += 1 if created else 0
        upd += 0 if created else 1

    # ۳) راه‌های ارتباطی — جایگزینیِ کاملِ تماس‌های اشخاصِ مهاجرت‌شده
    for pid in old2new.values():
        con.execute("DELETE FROM person_contact WHERE person_id=?", (pid,))
    cc = 0
    for r in sorted(contacts_rows):
        if r < 3:
            continue
        d = contacts_rows[r]
        legacy = d.get(2, "")
        pid = old2new.get(legacy)
        if not pid:
            continue
        kind = d.get(4, "")
        value = d.get(5, "")
        if not value:
            continue
        con.execute(
            "INSERT INTO person_contact(person_id,kind,value,label,is_primary,ord)"
            " VALUES(?,?,?,?,?,?)",
            (pid, kind, value, d.get(6, ""),
             1 if d.get(7, "") == "بله" else 0, r))
        cc += 1

    # ۴) پست‌های سازمانی → org_link به سازمانِ شرکت، نقشِ «پرسنل»
    for pid in old2new.values():
        old = [x["id"] for x in con.execute(
            "SELECT id FROM org_link WHERE person_id=?", (pid,)).fetchall()]
        if old:
            qs = ",".join("?" * len(old))
            con.execute("DELETE FROM org_link_role WHERE link_id IN (%s)" % qs, old)
            con.execute("DELETE FROM org_link WHERE person_id=?", (pid,))
    pc = 0
    for r in sorted(posts_rows):
        if r < 3:
            continue
        d = posts_rows[r]
        legacy = d.get(2, "")
        pid = old2new.get(legacy)
        if not pid:
            continue
        cur = con.execute(
            "INSERT INTO org_link(person_id,org_id,post,unit,start_date,end_date,"
            "note) VALUES(?,?,?,?,?,?,?)",
            (pid, org_id, d.get(4, ""), d.get(5, ""), d.get(6, ""),
             d.get(7, ""), d.get(8, "")))
        con.execute("INSERT OR IGNORE INTO org_link_role(link_id,role) "
                    "VALUES(?,?)", (cur.lastrowid, "پرسنل"))
        pc += 1

    row = con.execute("SELECT v FROM meta WHERE k='data_version'").fetchone()
    v = (int(row["v"]) if row else 1) + 1
    con.execute("INSERT OR REPLACE INTO meta(k,v) VALUES('data_version',?)", (str(v),))
    con.commit()
    total = con.execute(
        "SELECT COUNT(*) AS n FROM person p JOIN record r ON r.id=p.id "
        "WHERE r.type='person' AND r.active=1").fetchone()["n"]
    con.close()
    print("اشخاص: تازه %d | به‌روز %d" % (ins, upd))
    print("تماس‌ها: %d | پست‌ها(org_link): %d" % (cc, pc))
    print("کلِ اشخاصِ فعال: %d | نسخهٔ داده: %d" % (total, v))


if __name__ == "__main__":
    main()
