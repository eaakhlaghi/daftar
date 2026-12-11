# -*- coding: utf-8 -*-
"""ایمپورترِ یک‌بارهٔ رجیستر کلیدواژه/پروژه از اکسلِ فیزلبز → daftar.db.

فقط کتابخانهٔ استاندارد (zipfile + xml). هیچ نصبی لازم نیست.

کاربرد:
    python db/import_keywords.py <مسیر-اکسل> [مسیر-daftar.db]

- برگهٔ «Keywords» خوانده می‌شود (۴۶۲ رکوردِ واقعی).
- هر کلیدواژه با `fa`ِ کامل (همراه توضیحِ داخل پرانتز) به‌عنوان کلید یکتا وارد
  می‌شود؛ `owner_subject/topic/repeat_no` از بخشِ سه‌جزئی (بدون پرانتز) استخراج
  می‌گردد.
- **ایدمپوتنت:** اگر کلیدواژه‌ای با همان `fa`ِ فعال از قبل باشد، فیلدهایش به‌روز
  می‌شود؛ وگرنه رکوردِ تازه ساخته می‌شود. کارها و مهاجرتِ خودکار دست‌نخورده
  می‌مانند.
"""
import os
import re
import sys
import time
import uuid
import sqlite3
import zipfile
import xml.etree.ElementTree as ET

# چاپِ فارسی روی کنسولِ ویندوز (cp1252) نشکند
try:
    sys.stdout.reconfigure(encoding="utf-8")
except Exception:
    pass

NS = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"

# ستون‌های برگهٔ Keywords (۱-مبنا؛ ستونِ ۱ خالی است)
C_INTEXT, C_FA, C_EN, C_DEFINED, C_NOTE, C_STATUS, C_SALES, C_ENDED = 3, 4, 5, 6, 7, 8, 9, 10

STATUS_OK = {"در حال اجرا", "مستمر", "بسته‌شده"}
# یکدست‌سازیِ تگِ فروش با enum رابط (app.js): «هیچکدام» → «هیچ‌کدام»
SALES_MAP = {"هیچکدام": "هیچ‌کدام"}
SALES_OK = {"فاکتور", "قرارداد", "هیچ‌کدام"}


def _col(ref):
    m = re.match(r"([A-Z]+)(\d+)", ref)
    n = 0
    for ch in m.group(1):
        n = n * 26 + (ord(ch) - 64)
    return n, int(m.group(2))


def read_keywords(xlsx_path):
    """برگهٔ Keywords را به فهرستی از dict برمی‌گرداند."""
    z = zipfile.ZipFile(xlsx_path)
    shared = []
    t = ET.fromstring(z.read("xl/sharedStrings.xml"))
    for si in t.findall(NS + "si"):
        shared.append("".join(x.text or "" for x in si.iter(NS + "t")))
    # نگاشتِ نامِ برگه → فایلِ worksheet
    wb = ET.fromstring(z.read("xl/workbook.xml"))
    rels = ET.fromstring(z.read("xl/_rels/workbook.xml.rels"))
    rid2target = {}
    for rel in rels:
        rid2target[rel.attrib["Id"]] = rel.attrib["Target"]
    sheet_file = None
    rid_key = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id"
    for s in wb.findall(".//" + NS + "sheet"):
        if s.attrib.get("name") == "Keywords":
            tgt = rid2target[s.attrib[rid_key]]
            sheet_file = "xl/" + tgt.lstrip("/")
            break
    if not sheet_file:
        raise SystemExit("برگهٔ «Keywords» پیدا نشد.")
    ws = ET.fromstring(z.read(sheet_file))
    rows = {}
    for c in ws.iter(NS + "c"):
        ref = c.attrib.get("r")
        if not ref:
            continue
        col, row = _col(ref)
        v = c.find(NS + "v")
        if v is None:
            val = ""
        elif c.attrib.get("t") == "s":
            val = shared[int(v.text)]
        else:
            val = v.text or ""
        rows.setdefault(row, {})[col] = (val or "").strip()
    recs = []
    for r in sorted(rows):
        if r < 3:  # ۱ و ۲ عنوان
            continue
        d = rows[r]
        fa = d.get(C_FA, "")
        en = d.get(C_EN, "")
        if not fa and not en:
            continue
        recs.append(d)
    return recs


def _parts(fa):
    """سه‌جزءِ کلیدواژه از بخشِ پیش از پرانتز؛ بردبار در برابر استثناها."""
    core = re.split(r"[(（]", fa)[0].strip()
    segs = [s for s in core.split("-") if s.strip()]
    if len(segs) >= 3:
        return segs[0], "-".join(segs[1:-1]), segs[-1]
    if len(segs) == 2:
        return segs[0], segs[1], ""
    if len(segs) == 1:
        return segs[0], "", ""
    return "", "", ""


def build_field(d):
    fa = d.get(C_FA, "").strip()
    owner, topic, rep = _parts(fa)
    intext = d.get(C_INTEXT, "")
    internal = 1 if intext == "داخلی" else (0 if intext == "خارجی" else None)
    status = d.get(C_STATUS, "").strip()
    if status not in STATUS_OK:
        status = status or "در حال اجرا"
    sales = d.get(C_SALES, "").strip()
    sales = SALES_MAP.get(sales, sales)
    if sales and sales not in SALES_OK:
        sales = ""  # مقادیرِ ناشناخته را خالی بگذار
    return {
        "fa": fa,
        "en": d.get(C_EN, "").strip(),
        "owner_subject": owner,
        "topic": topic,
        "repeat_no": rep,
        "internal": internal,
        "status": status,
        "sales_tag": sales,
        "defined_at": d.get(C_DEFINED, "").strip(),
        "ended_at": d.get(C_ENDED, "").strip(),
        "note": d.get(C_NOTE, "").strip(),
    }


COLS = ["fa", "en", "owner_subject", "topic", "repeat_no", "internal",
        "status", "sales_tag", "defined_at", "ended_at", "note"]


def main():
    if len(sys.argv) < 2:
        raise SystemExit(__doc__)
    xlsx_path = sys.argv[1]
    db_path = sys.argv[2] if len(sys.argv) > 2 else os.path.join(
        os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "daftar.db")
    if not os.path.exists(xlsx_path):
        raise SystemExit("اکسل پیدا نشد: %s" % xlsx_path)
    if not os.path.exists(db_path):
        raise SystemExit("داده پیدا نشد: %s" % db_path)

    recs = read_keywords(xlsx_path)
    con = sqlite3.connect(db_path, timeout=30)
    con.row_factory = sqlite3.Row
    con.execute("PRAGMA busy_timeout=30000")
    con.execute("PRAGMA foreign_keys=ON")
    now = int(time.time())
    ins = upd = skipped = 0
    for d in recs:
        f = build_field(d)
        if not f["fa"]:
            skipped += 1
            continue
        existing = con.execute(
            "SELECT k.id FROM keyword k JOIN record r ON r.id=k.id "
            "WHERE k.fa=? AND r.active=1", (f["fa"],)).fetchone()
        if existing:
            kid = existing["id"]
            con.execute(
                "UPDATE keyword SET %s WHERE id=?" % ",".join(c + "=?" for c in COLS),
                [f[c] for c in COLS] + [kid])
            con.execute(
                "UPDATE record SET title=?,updated_by='import',updated_at=? WHERE id=?",
                (f["fa"], now, kid))
            upd += 1
        else:
            kid = "k" + uuid.uuid4().hex[:12]
            con.execute(
                "INSERT INTO record(id,type,title,created_by,created_at,"
                "updated_by,updated_at,active) VALUES(?,?,?,?,?,?,?,1)",
                (kid, "keyword", f["fa"], "import", now, "import", now))
            con.execute(
                "INSERT INTO keyword(id,%s) VALUES(?,%s)"
                % (",".join(COLS), ",".join("?" * len(COLS))),
                [kid] + [f[c] for c in COLS])
            ins += 1
    # نسخهٔ داده را بالا ببر تا long-poll سرورِ در حالِ اجرا آزاد شود
    row = con.execute("SELECT v FROM meta WHERE k='data_version'").fetchone()
    v = (int(row["v"]) if row else 1) + 1
    con.execute("INSERT OR REPLACE INTO meta(k,v) VALUES('data_version',?)", (str(v),))
    con.commit()
    total = con.execute(
        "SELECT COUNT(*) AS n FROM keyword k JOIN record r ON r.id=k.id "
        "WHERE r.type='keyword' AND r.active=1").fetchone()["n"]
    con.close()
    print("ردیفِ خوانده‌شده از اکسل: %d" % len(recs))
    print("تازه‌واردشده: %d | به‌روزشده: %d | ردشده: %d" % (ins, upd, skipped))
    print("کلِ کلیدواژه‌های فعال در رجیستر: %d" % total)
    print("نسخهٔ داده: %d" % v)


if __name__ == "__main__":
    main()
