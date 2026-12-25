(function(){
  "use strict";

  /* ============ تقویم شمسی (الگوریتم jalaali، با تقسیم بُرشی) ============ */
  function div(a,b){ return ~~(a/b); }
  function mod(a,b){ return a - ~~(a/b)*b; }
  function g2d(gy,gm,gd){
    var d = div((gy + div(gm-8,6) + 100100)*1461,4) + div(153*mod(gm+9,12)+2,5) + gd - 34840408;
    d = d - div(div(gy + 100100 + div(gm-8,6),100)*3,4) + 752;
    return d;
  }
  function d2g(jdn){
    var j = 4*jdn + 139361631;
    j = j + div(div(4*jdn + 183187720,146097)*3,4)*4 - 3908;
    var i = div(mod(j,1461),4)*5 + 308;
    var gd = div(mod(i,153),5) + 1;
    var gm = mod(div(i,153),12) + 1;
    var gy = div(j,1461) - 100100 + div(8-gm,6);
    return {gy:gy, gm:gm, gd:gd};
  }
  function jalCal(jy){
    var breaks=[-61,9,38,199,426,686,756,818,1111,1181,1210,1635,2060,2097,2192,2262,2324,2394,2456,3178];
    var bl=breaks.length, gy=jy+621, leapJ=-14, jp=breaks[0], jm, jump, leap, leapG, march, n, i;
    if(jy < jp || jy >= breaks[bl-1]) return null;
    for(i=1;i<bl;i+=1){
      jm = breaks[i]; jump = jm - jp;
      if(jy < jm) break;
      leapJ = leapJ + div(jump,33)*8 + div(mod(jump,33),4);
      jp = jm;
    }
    n = jy - jp;
    leapJ = leapJ + div(n,33)*8 + div(mod(n,33)+3,4);
    if(mod(jump,33) === 4 && jump - n === 4) leapJ += 1;
    leapG = div(gy,4) - div((div(gy,100)+1)*3,4) - 150;
    march = 20 + leapJ - leapG;
    if(jump - n < 6) n = n - jump + div(jump+4,33)*33;
    leap = mod(mod(n+1,33)-1,4);
    if(leap === -1) leap = 4;
    return {leap:leap, gy:gy, march:march};
  }
  function j2d(jy,jm,jd){
    var r = jalCal(jy);
    if(!r) return null;
    return g2d(r.gy,3,r.march) + (jm-1)*31 - div(jm,7)*(jm-7) + jd - 1;
  }
  function d2j(jdn){
    var gy = d2g(jdn).gy, jy = gy - 621, r = jalCal(jy);
    if(!r) return null;
    var jdn1f = g2d(gy,3,r.march), jd, jm, k;
    k = jdn - jdn1f;
    if(k >= 0){
      if(k <= 185) return {jy:jy, jm:1+div(k,31), jd:mod(k,31)+1};
      k -= 186;
    } else {
      jy -= 1; k += 179;
      if(r.leap === 1) k += 1;
    }
    jm = 7 + div(k,30); jd = mod(k,30) + 1;
    return {jy:jy, jm:jm, jd:jd};
  }
  function jIsLeap(jy){ var r = jalCal(jy); return r ? r.leap === 0 : false; }
  function jMonthLen(jy,jm){
    if(jm <= 6) return 31;
    if(jm <= 11) return 30;
    return jIsLeap(jy) ? 30 : 29;
  }
  var J_MONTHS = ["فروردین","اردیبهشت","خرداد","تیر","مرداد","شهریور","مهر","آبان","آذر","دی","بهمن","اسفند"];

  function pad2(n){ return String(n).padStart(2,"0"); }
  function isoOf(gy,gm,gd){ return gy + "-" + pad2(gm) + "-" + pad2(gd); }
  function isoToJ(iso){
    if(!iso) return null;
    var p = String(iso).split("-");
    if(p.length !== 3) return null;
    var gy = parseInt(p[0],10), gm = parseInt(p[1],10), gd = parseInt(p[2],10);
    if(isNaN(gy)||isNaN(gm)||isNaN(gd)) return null;
    return d2j(g2d(gy,gm,gd));
  }
  function jToIso(jy,jm,jd){
    var dn = j2d(jy,jm,jd);
    if(dn === null) return "";
    var g = d2g(dn);
    return isoOf(g.gy,g.gm,g.gd);
  }
  function toFa(s){ return String(s).replace(/[0-9]/g, function(d){ return "۰۱۲۳۴۵۶۷۸۹"[+d]; }); }
  function toLatinDigits(s){
    return String(s)
      .replace(/[۰-۹]/g, function(d){ return String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)); })
      .replace(/[٠-٩]/g, function(d){ return String("٠١٢٣٤٥٦٧٨٩".indexOf(d)); });
  }
  function fmtDate(iso){
    var j = isoToJ(iso);
    if(!j) return iso || "";
    return toFa(j.jd) + " " + J_MONTHS[j.jm-1] + " " + toFa(j.jy);
  }
  function fmtShort(iso){
    var j = isoToJ(iso);
    if(!j) return iso || "";
    return toFa(j.jy + "/" + pad2(j.jm) + "/" + pad2(j.jd));
  }
  function todayISO(){
    var n = new Date();
    return isoOf(n.getFullYear(), n.getMonth()+1, n.getDate());
  }
  function shiftDays(iso, n){
    var p = String(iso).split("-");
    var g = d2g(g2d(parseInt(p[0],10), parseInt(p[1],10), parseInt(p[2],10)) + n);
    return isoOf(g.gy,g.gm,g.gd);
  }
  function daysLeft(iso){
    if(!iso) return null;
    var p = String(iso).split("-");
    if(p.length !== 3) return null;
    var a = g2d(parseInt(p[0],10), parseInt(p[1],10), parseInt(p[2],10));
    var t = todayISO().split("-");
    var b = g2d(parseInt(t[0],10), parseInt(t[1],10), parseInt(t[2],10));
    return a - b;
  }
  function addJMonths(iso, months){
    var j = isoToJ(iso);
    if(!j) return "";
    var total = (j.jy*12) + (j.jm-1) + months;
    var ny = div(total,12), nm = mod(total,12) + 1;
    return jToIso(ny, nm, Math.min(j.jd, jMonthLen(ny,nm)));
  }
  function parseJInput(raw){
    var s = toLatinDigits(String(raw||"").trim());
    if(!s) return {iso:"", ok:true};
    var low = s.replace(/\s+/g,"");
    if(low === "امروز") return {iso: todayISO(), ok:true};
    if(low === "فردا") return {iso: shiftDays(todayISO(),1), ok:true};
    if(low === "پس‌فردا" || low === "پسفردا") return {iso: shiftDays(todayISO(),2), ok:true};
    if(low === "دیروز") return {iso: shiftDays(todayISO(),-1), ok:true};
    var parts = s.split(/[\/\-\.\s]+/).filter(function(x){ return x !== ""; });
    var jy, jm, jd, cur = isoToJ(todayISO());
    if(parts.length === 3){ jy = +parts[0]; jm = +parts[1]; jd = +parts[2]; }
    else if(parts.length === 2){ jy = cur ? cur.jy : 1405; jm = +parts[0]; jd = +parts[1]; }
    else return {iso:"", ok:false, why:"تاریخ را مثل ۱۴۰۵/۹/۱ بنویسید."};
    if(isNaN(jy)||isNaN(jm)||isNaN(jd)) return {iso:"", ok:false, why:"تاریخ خوانده نشد."};
    if(jy < 100) jy += 1400;
    if(jm < 1 || jm > 12) return {iso:"", ok:false, why:"ماه باید بین ۱ و ۱۲ باشد."};
    var len = jMonthLen(jy,jm);
    if(jd < 1 || jd > len) return {iso:"", ok:false, why: J_MONTHS[jm-1] + " " + toFa(jy) + " " + toFa(len) + " روز دارد."};
    var iso = jToIso(jy,jm,jd);
    if(!iso) return {iso:"", ok:false, why:"سال خارج از محدوده است."};
    return {iso: iso, ok:true};
  }
  function makeJDate(opts){
    opts = opts || {};
    var wrap = document.createElement("div");
    wrap.className = "jwrap";
    var input = document.createElement("input");
    input.type = "text"; input.autocomplete = "off";
    input.placeholder = opts.placeholder || "۱۴۰۵/۹/۱";
    if(opts.ariaLabel) input.setAttribute("aria-label", opts.ariaLabel);
    var hint = document.createElement("div");
    hint.className = "jhint";
    var quick = document.createElement("div");
    quick.className = "jquick";
    var current = "";
    function setHint(){
      var r = parseJInput(input.value);
      if(!r.ok){
        input.classList.add("bad");
        hint.className = "jhint bad";
        hint.textContent = r.why || "تاریخ نامعتبر";
        current = "";
      } else {
        input.classList.remove("bad");
        hint.className = "jhint";
        current = r.iso;
        if(r.iso){
          var d = daysLeft(r.iso);
          hint.textContent = fmtDate(r.iso) + (d === 0 ? " — امروز" : d > 0 ? " — " + toFa(d) + " روز بعد" : " — " + toFa(Math.abs(d)) + " روز قبل");
        } else hint.textContent = "";
      }
      if(opts.onChange) opts.onChange(current, r.ok);
    }
    input.addEventListener("input", setHint);
    input.addEventListener("blur", function(){
      var r = parseJInput(input.value);
      if(r.ok && r.iso) input.value = fmtShort(r.iso);
      setHint();
    });
    [["امروز",0],["فردا",1],["+۱ هفته",7],["پاک",null]].forEach(function(p){
      var b = document.createElement("button");
      b.type="button"; b.className="ghost mini"; b.textContent=p[0];
      b.addEventListener("click", function(){
        input.value = (p[1] === null) ? "" : fmtShort(shiftDays(todayISO(), p[1]));
        setHint();
      });
      quick.appendChild(b);
    });
    wrap.appendChild(input); wrap.appendChild(hint); wrap.appendChild(quick);
    return {
      el: wrap, input: input,
      get: function(){ return parseJInput(input.value); },
      set: function(iso){ input.value = iso ? fmtShort(iso) : ""; setHint(); },
      clear: function(){ input.value = ""; setHint(); }
    };
  }

  /* ============ داده ============ */

  var PRIOS = ["بالا","متوسط","پایین"];
  var PROGS = ["شروع‌نشده","در حال انجام","منتظر بررسی","تأیید","انجام‌شده"];
  var DONE_STAGE = "انجام‌شده";
  function stageStatus(s){ return s === DONE_STAGE ? "done" : "open"; }
  function normStage(o){
    var s = o.progress;
    var map = {"نشده":"شروع‌نشده","در جریان":"در حال انجام","منتظر دیگران":"منتظر بررسی"};
    if(map[s]) s = map[s];
    if(o.status === "done") s = DONE_STAGE;
    if(PROGS.indexOf(s) < 0) s = "شروع‌نشده";
    return s;
  }

  /* حجم کار: پنج سطح، و هر سطح یک وزن عددی دارد تا «باقی‌مانده» قابل جمع‌زدن باشد */
  var SIZES = [["خیلی کم",1],["کم",2],["متوسط",3],["زیاد",5],["خیلی زیاد",8]];
  var SIZE_NAMES = SIZES.map(function(s){ return s[0]; });
  function sizeW(name){
    for(var i=0;i<SIZES.length;i++){ if(SIZES[i][0] === name) return SIZES[i][1]; }
    return 3;
  }
  function sizeOf(t){ return SIZE_NAMES.indexOf(t.size) >= 0 ? t.size : "متوسط"; }
  function pctOf(t){
    if(t.status === "done") return 100;
    var n = Number(t.pct);
    if(!isFinite(n) || n <= 0) return 0;
    return Math.min(100, Math.round(n/5)*5);
  }
  function taskLoad(t){ return sizeW(sizeOf(t)); }
  function taskLeft(t){
    if(t.status === "done") return 0;
    return taskLoad(t) * (100 - pctOf(t)) / 100;
  }
  function sumLeft(list){
    var s = 0;
    list.forEach(function(t){ s += taskLeft(t); });
    return s;
  }
  function fmtW(n){
    var r = Math.round(n*10)/10;
    return toFa(Math.abs(r - Math.round(r)) < 0.05 ? String(Math.round(r)) : r.toFixed(1));
  }
  var PROG_LABEL = {"شروع‌نشده":"شروع‌نشده","در حال انجام":"در حال انجام","منتظر بررسی":"منتظر بررسی","تأیید":"تأیید","انجام‌شده":"انجام‌شده"};
  var LEADS = [
    {v:"",  l:"بدون یادآور"},
    {v:"0", l:"یادآور: روز مهلت"},
    {v:"1", l:"یادآور: ۱ روز قبل"},
    {v:"3", l:"یادآور: ۳ روز قبل"},
    {v:"7", l:"یادآور: ۱ هفته قبل"}
  ];
  var REPEATS = [
    {v:"",       l:"بدون تکرار"},
    {v:"هفتگی",  l:"تکرار: هفتگی"},
    {v:"ماهانه", l:"تکرار: ماهانه"},
    {v:"فصلی",   l:"تکرار: فصلی"},
    {v:"سالانه", l:"تکرار: سالانه"},
    {v:"دلخواه", l:"تکرار: دلخواه…"}
  ];
  var REPEAT_DAYS = {"هفتگی":7};
  var REPEAT_MONTHS = {"ماهانه":1,"فصلی":3,"سالانه":12};
  var CUSTOM_REPEAT = "دلخواه";
  var RUNITS = [{v:"day", l:"روز"}, {v:"week", l:"هفته"}, {v:"month", l:"ماه"}, {v:"year", l:"سال"}];
  /* هفته از شنبه شروع می‌شود */
  var WDAYS = ["شنبه","یک‌شنبه","دوشنبه","سه‌شنبه","چهارشنبه","پنج‌شنبه","جمعه"];
  var WDAYS_SHORT = ["ش","ی","د","س","چ","پ","ج"];
  var NO_SUB = "بدون واحد";

  var DEFAULT_CATS = {areas:[
    {name:"دانشگاه", subs:["پژوهش","تدریس","اجرایی"]},
    {name:"شرکت فتح‌نور میهن", subs:["مدیریت عامل","کارهای مالی","کارهای ساختاری و نظم‌دهی اوتوماسیون","مدیریت پروژه‌های فنی","مدیریت نیروی انسانی"]},
    {name:"خانواده", subs:["مالی مشهد","مالی ساختمان","تعمیرات خانه","شخصی","ورزش"]}
  ]};

  var db = null, downloads = null, writable = true;

  /* ============ هویت و سطح دسترسی ============ */
  var ME = {name:"", role:"member", acl:{role:"member", seeAreas:[], seePeople:[], assignTo:[]}};
  function isOwner(){ return ME.role === "owner"; }
  function canEditAll(){ return isOwner() || (ME.acl && ME.acl.role === "manager"); }
  function canTouch(t){ return canEditAll() || !!(t && t.person && t.person === ME.name); }
  /* کسانی که روی سرور حساب و لینک دارند؛ بقیه فقط یک نام‌اند */
  function userRec(name){
    var us = ME.users || [];
    for(var i = 0; i < us.length; i++){ if(us[i].name === name) return us[i]; }
    return null;
  }
  function hasLogin(name){ return !!userRec(name); }
  function loginURL(name){
    var r = userRec(name);
    if(!r || !r.token) return "";
    return location.origin + location.pathname + "?k=" + encodeURIComponent(r.token);
  }
  /* آدرس سرور برای ساختن لینک شخصی افراد.
     «داخلی» برای همکاران داخل شبکهٔ شرکت، «بیرونی» برای دسترسی از بیرون.
     اگر آی‌پی یا پورت سرور عوض شد، فقط همین دو خط را عوض کنید. */
  var LINK_HOSTS = [
    {label: "داخلی",  base: "http://192.168.1.3:8700"},
    {label: "بیرونی", base: "http://2.187.128.202:8700"}
  ];
  function loginURLon(name, base){
    var r = userRec(name);
    if(!r || !r.token) return "";
    return base + "/?k=" + encodeURIComponent(r.token);
  }
  function hasPass(name){
    var r = userRec(name);
    return !!(r && r.haspass);
  }
  function resetPass(name, btn){
    if(!isOwner()) return;
    confirmable(btn, "مطمئنید؟", function(){
      fetch(withSid("api/users"), {
        method:"POST", credentials:"same-origin",
        headers:{"Content-Type":"application/json"},
        body: JSON.stringify({op:"resetpass", name:name})
      }).then(function(r){
        return r.json().then(function(j){
          if(!r.ok) throw new Error(j && j.error ? j.error : "خطا");
          return j;
        }, function(){ throw new Error("پاسخ نامعتبر"); });
      }).then(function(){
        note("رمز " + name + " پاک شد و نشست‌هایش بسته شد؛ بار بعد رمز تازه می‌سازد.");
      }, function(e){
        note("انجام نشد: " + (e && e.message ? e.message : ""), true);
      });
    });
  }

  function setLogin(name, on, el){
    if(!isOwner()) return;
    if(el) el.disabled = true;
    fetch(withSid("api/users"), {
      method:"POST", credentials:"same-origin",
      headers:{"Content-Type":"application/json"},
      body: JSON.stringify({op: on ? "add" : "remove", name: name})
    }).then(function(r){
      return r.json().then(function(j){
        if(!r.ok) throw new Error(j && j.error ? j.error : "خطا");
        return j;
      }, function(){ throw new Error("پاسخ نامعتبر"); });
    }).then(function(){
      note(on ? ("حساب " + name + " ساخته شد؛ لینکش را از همین‌جا کپی کنید.")
              : ("حساب " + name + " برداشته شد؛ لینک قبلی‌اش دیگر کار نمی‌کند."));
    }, function(e){
      if(el){ el.disabled = false; el.checked = !on; }
      note("انجام نشد: " + (e && e.message ? e.message : ""), true);
    });
  }
  function applyRole(){
    var own = isOwner();
    ["btn-cats","btn-access","btn-opts"].forEach(function(id){ var b=$(id); if(b) b.hidden = !own; });
    if(!own){ ["catspanel","accesspanel","optspanel"].forEach(function(id){ var p=$(id); if(p) p.hidden = true; }); }
    var lo = $("x-logout"); if(lo) lo.title = "خروج " + (ME.name || "");
    /* مالک تا رمز نگذاشته، با توکن وارد می‌شود؛ پیشنهاد ساختن رمز را نشانش می‌دهیم */
    var sp = $("x-setpass");
    if(sp) sp.hidden = !(isOwner() && ME.name && !hasPass(ME.name));
    /* بخش‌های راهنما که فقط به یک نقش مربوط‌اند */
    var hp = $("helppanel");
    if(hp){
      hp.querySelectorAll(".owned").forEach(function(e){ e.hidden = !isOwner(); });
      hp.querySelectorAll(".membered").forEach(function(e){ e.hidden = isOwner(); });
    }
    var im = $("x-import"); if(im) im.hidden = !isOwner();
    var az = $("addzone");  if(az) az.hidden = !(isOwner() || (ME.acl && ME.acl.role === "manager"));
    var h1 = document.querySelector("header h1");
    var sb = document.querySelector("header .sub");
    if(h1 && !isOwner()) h1.textContent = ME.name ? ("کارهای " + ME.name) : "کارهای من";
    if(sb && !isOwner()) sb.textContent =
      "کارهایی که به شما سپرده شده. درصد پیشرفت و وضعیت را همین‌جا به‌روز کنید؛ همان لحظه دیده می‌شود.";
    /* چیپِ هویتِ کاربر در هدر */
    var uName=$("user-name"), uRole=$("user-role"), uAva=$("user-ava");
    if(uName) uName.textContent = ME.name || "—";
    if(uRole) uRole.textContent = roleFa(ME);
    if(uAva) uAva.textContent = ME.name ? pmInitials({displayName: ME.name}) : "؟";
    /* اگر کاربر در صفحهٔ تنظیماتِ کاربری است، تازه‌اش کن */
    if(document.body.classList.contains("view-user")) renderUserModule();
  }
  function roleFa(me){
    if(me && me.role === "owner") return "مالک";
    var r = (me && me.acl && me.acl.role) || (me && me.role) || "member";
    return {manager:"مدیر", member:"عضو", viewer:"بیننده"}[r] || r;
  }
  var tasks = [], lastSig = "", cats = DEFAULT_CATS, people = [], units = [], umembers = [];
  var OPTIONS = {};
  var KEYWORDS = [];   // رجیسترِ پروژه/کلیدواژه (نوع keyword) — دادهٔ مرجع
  var PERSONS = [];    // دفترچهٔ اشخاص (نوع person) — فقط برای مالک
  var filter = {status:"open", area:"all", sub:"all", prio:"all", person:"all",
                prog:"all", project:"all", q:"", tab:"all"};
  var editingId = null, draft = null;
  var cardExp = {};   // کارت‌های تخته که کاربر «کامل باز» کرده (پیش‌فرض: بسته)
  var loadTimer = null, tasksLoaded = false;
  var addDue = null;
  var boardGroup = "stage";   // sub | stage — چیدمان ستون‌های تخته (پیش‌فرض: مرحله)
  try { var bg0 = localStorage.getItem("boardGroup"); if(bg0 === "sub" || bg0 === "stage") boardGroup = bg0; } catch(e){}
  var VIEW = "board";
  try {
    var v0 = localStorage.getItem("view");
    if(v0 === "list" || v0 === "rows") VIEW = v0;
  } catch(e){}
  var panelHidden = false;
  try { panelHidden = localStorage.getItem("panel") === "off"; } catch(e){}

  var $ = function(id){ return document.getElementById(id); };
  var statusBox = $("status"), listEl = $("list"), toastBox = $("toast");
  var toastTimer = null;

  function note(text, alert){
    if(toastTimer){ clearTimeout(toastTimer); toastTimer = null; }
    toastBox.innerHTML = "";
    if(!text) return;
    var d = document.createElement("div");
    d.className = "toastmsg" + (alert ? " alert" : "");
    var sp = document.createElement("span");
    sp.textContent = text;
    d.appendChild(sp);
    var x = document.createElement("button");
    x.type = "button"; x.className = "toastx"; x.textContent = "×";
    x.title = "بستن";
    x.addEventListener("click", function(){ note(""); });
    d.appendChild(x);
    toastBox.appendChild(d);
    /* خطاها کمی بیشتر می‌مانند؛ بقیه خودشان محو می‌شوند */
    toastTimer = setTimeout(function(){
      d.classList.add("out");
      setTimeout(function(){ if(d.parentNode === toastBox) toastBox.innerHTML = ""; }, 350);
    }, alert ? 8000 : 4500);
  }

  /* ============ یادآورها ============ */
  /* هر یادآور: {lead: عدد روز قبل از مهلت یا null، at: تاریخ معین یا ""، time: "HH:MM"} */

  var DEF_TIME = "09:00";

  function okTime(v){
    var m = /^(\d{1,2}):(\d{2})$/.exec(toLatinDigits(String(v || "")).trim());
    if(!m) return "";
    var h = Number(m[1]), mi = Number(m[2]);
    if(h < 0 || h > 23 || mi < 0 || mi > 59) return "";
    return (h < 10 ? "0" : "") + h + ":" + (mi < 10 ? "0" : "") + mi;
  }
  function faTime(v){ return toFa(okTime(v) || DEF_TIME); }
  function nowHM(){
    var d = new Date();
    return (d.getHours() < 10 ? "0" : "") + d.getHours() + ":" +
           (d.getMinutes() < 10 ? "0" : "") + d.getMinutes();
  }

  function normRemind(r){
    if(!r || typeof r !== "object") return null;
    var time = okTime(r.time) || DEF_TIME;
    if(r.at) return {lead: null, at: String(r.at), time: time};
    var n = Number(r.lead);
    if(isFinite(n) && n >= 0) return {lead: Math.round(n), at: "", time: time};
    return null;
  }

  /* فهرست یادآورهای یک کار. دادهٔ قدیمی (یک remindLead یا یک remindAt) به یک
     عضو این فهرست تبدیل می‌شود تا چیزی از دست نرود. */
  function remindersOf(t){
    var out = [];
    if(Array.isArray(t.reminders)){
      t.reminders.forEach(function(r){
        var n = normRemind(r);
        if(n) out.push(n);
      });
    }
    if(!out.length){
      if(t.remindAt) out.push({lead: null, at: t.remindAt, time: DEF_TIME});
      else if(t.remindLead !== "" && t.remindLead !== null && t.remindLead !== undefined){
        var n2 = Number(t.remindLead);
        if(isFinite(n2)) out.push({lead: Math.round(n2), at: "", time: DEF_TIME});
      }
    }
    return out;
  }

  /* تاریخ مؤثر یک یادآور؛ خالی اگر به مهلت تکیه دارد و مهلتی نیست */
  function remindIso(t, r){
    if(r.at) return r.at;
    if(!t.due) return "";
    return shiftDays(t.due, -(r.lead || 0));
  }

  /* همهٔ لحظه‌های یادآور، مرتب از نزدیک‌ترین */
  function remindMoments(t){
    var out = [];
    remindersOf(t).forEach(function(r){
      var iso = remindIso(t, r);
      if(iso) out.push({iso: iso, time: r.time, r: r});
    });
    out.sort(function(a, b){
      return a.iso === b.iso ? a.time.localeCompare(b.time) : a.iso.localeCompare(b.iso);
    });
    return out;
  }
  function momentPassed(m){
    var d = daysLeft(m.iso);
    if(d === null) return false;
    if(d < 0) return true;
    if(d > 0) return false;
    return m.time <= nowHM();
  }
  /* نزدیک‌ترین یادآور نرسیده؛ اگر همه رسیده‌اند، آخرینِ رسیده */
  function nextMoment(t){
    var ms = remindMoments(t);
    if(!ms.length) return null;
    for(var i = 0; i < ms.length; i++){ if(!momentPassed(ms[i])) return ms[i]; }
    return ms[ms.length - 1];
  }
  function dueMoment(t){
    if(t.status === "done") return null;
    var ms = remindMoments(t), last = null;
    ms.forEach(function(m){ if(momentPassed(m)) last = m; });
    return last;
  }

  /* سازگاری با کد قدیمی: یک تاریخ یادآور برای نمایش */
  function remindDate(t){
    var m = nextMoment(t);
    return m ? m.iso : "";
  }
  function remindDue(t){ return !!dueMoment(t); }

  /* فیلدهای قدیمی را با یادآور اول همگام نگه می‌داریم تا خروجی و کد قدیمی نشکند */
  /* متن خوانا از همهٔ یادآورها، برای خروجی */
  function remindText(t){
    var ms = remindMoments(t);
    if(!ms.length) return "";
    return ms.map(function(m){
      return fmtShort(m.iso) + " " + faTime(m.time);
    }).join(" ؛ ");
  }

  function remindPatch(list){
    var clean = [];
    (list || []).forEach(function(r){
      var n = normRemind(r);
      if(n) clean.push(n);
    });
    var p = {reminders: clean};
    if(!clean.length){ p.remindLead = ""; p.remindAt = ""; }
    else if(clean[0].at){ p.remindAt = clean[0].at; p.remindLead = ""; }
    else { p.remindAt = ""; p.remindLead = String(clean[0].lead); }
    return p;
  }
  function jdnOf(iso){
    var p = String(iso).split("-");
    return g2d(parseInt(p[0],10), parseInt(p[1],10), parseInt(p[2],10));
  }
  function isoOfJdn(n){ var g = d2g(n); return isoOf(g.gy, g.gm, g.gd); }
  /* شمارهٔ روز هفته، با شنبه = ۰ */
  function wdayOf(iso){
    var d = new Date(iso + "T00:00:00Z");
    return (d.getUTCDay() + 1) % 7;
  }
  function repEvery(t){
    var n = parseInt(t.repeatEvery, 10);
    return (isFinite(n) && n >= 1) ? n : 1;
  }
  function repUnit(t){
    return RUNITS.some(function(u){ return u.v === t.repeatUnit; }) ? t.repeatUnit : "week";
  }
  function repDays(t){
    return Array.isArray(t.repeatDays)
      ? t.repeatDays.map(Number).filter(function(d){ return d >= 0 && d <= 6; }).sort()
      : [];
  }

  /* تاریخ تکرار بعدی، بدون در نظر گرفتن قاعدهٔ پایان */
  function rawNextDue(t){
    var base = t.due || todayISO();
    if(t.repeat === CUSTOM_REPEAT){
      var every = repEvery(t), unit = repUnit(t);
      if(unit === "day") return shiftDays(base, every);
      if(unit === "month") return addJMonths(base, every);
      if(unit === "year") return addJMonths(base, 12 * every);
      var days = repDays(t);
      if(!days.length) return shiftDays(base, 7 * every);
      /* شنبهٔ همان هفتهٔ تاریخ پایه، تا فاصلهٔ هفته‌ها درست شمرده شود */
      var bj = jdnOf(base), weekStart = bj - wdayOf(base);
      for(var k = 1; k <= 400; k++){
        var cj = bj + k, iso = isoOfJdn(cj);
        var weeks = Math.floor((cj - wdayOf(iso) - weekStart) / 7);
        if(weeks % every !== 0) continue;
        if(days.indexOf(wdayOf(iso)) >= 0) return iso;
      }
      return "";
    }
    if(REPEAT_DAYS[t.repeat]) return shiftDays(base, REPEAT_DAYS[t.repeat]);
    if(REPEAT_MONTHS[t.repeat]) return addJMonths(base, REPEAT_MONTHS[t.repeat]);
    return "";
  }

  /* قاعدهٔ پایان: بی‌پایان، بعد از N بار، یا تا یک تاریخ */
  function repeatLeftOf(t){
    var n = parseInt(t.repeatLeft, 10);
    return isFinite(n) ? n : null;
  }
  function nextDue(t){
    if(!t.repeat) return "";
    var nd = rawNextDue(t);
    if(!nd) return "";
    if(t.repeatEnd === "until" && t.repeatUntil && nd > t.repeatUntil) return "";
    if(t.repeatEnd === "count"){
      var left = repeatLeftOf(t);
      if(left !== null && left <= 1) return "";
    }
    return nd;
  }
  /* توصیف تکرار به فارسی، برای نمایش */
  function repeatText(t){
    if(!t.repeat) return "";
    if(t.repeat !== CUSTOM_REPEAT) return t.repeat;
    var every = repEvery(t), unit = repUnit(t);
    var ul = (RUNITS.filter(function(u){ return u.v === unit; })[0] || {}).l || "";
    var out = (every === 1 ? "هر " : "هر " + toFa(every) + " ") + ul;
    if(unit === "week"){
      var ds = repDays(t);
      if(ds.length) out += " — " + ds.map(function(d){ return WDAYS[d]; }).join("، ");
    }
    if(t.repeatEnd === "count"){
      var left = repeatLeftOf(t);
      if(left !== null) out += " · " + toFa(Math.max(0, left)) + " بار مانده";
    } else if(t.repeatEnd === "until" && t.repeatUntil){
      out += " · تا " + fmtShort(t.repeatUntil);
    }
    return out;
  }

  function areaNames(){ return (cats.areas||[]).map(function(a){ return a.name; }); }
  function subsOf(name){
    var a = (cats.areas||[]).filter(function(x){ return x.name === name; })[0];
    return a && a.subs ? a.subs.slice() : [];
  }
  function allPeople(){
    var set = {};
    people.forEach(function(p){ if(p) set[p] = 1; });
    tasks.forEach(function(t){ if(t.person) set[t.person] = 1; });
    return Object.keys(set).sort(function(a,b){ return a.localeCompare(b,"fa"); });
  }

  function fillSelect(sel, items, placeholder, keepValue){
    var keep = keepValue !== undefined ? keepValue : sel.value;
    sel.innerHTML = "";
    if(placeholder !== null && placeholder !== undefined){
      var o = document.createElement("option");
      o.value=""; o.textContent=placeholder;
      sel.appendChild(o);
    }
    items.forEach(function(it){
      var o = document.createElement("option");
      o.value=it; o.textContent=it;
      sel.appendChild(o);
    });
    if(items.indexOf(keep) >= 0) sel.value = keep;
  }
  function fillPairs(sel, pairs, keepValue){
    var keep = keepValue !== undefined ? keepValue : sel.value;
    sel.innerHTML = "";
    pairs.forEach(function(p){
      var o = document.createElement("option");
      o.value=p.v; o.textContent=p.l;
      sel.appendChild(o);
    });
    sel.value = keep;
    if(sel.value !== keep) sel.value = pairs.length ? pairs[0].v : "";
  }
  function badge(text, cls){
    var b = document.createElement("span");
    b.className = "badge" + (cls ? " " + cls : "");
    b.textContent = text;
    return b;
  }

  /* رنگ هر دسته از نام خودش ساخته می‌شود، پس دستهٔ تازه هم خودبه‌خود رنگ می‌گیرد */
  function hueOf(s){
    var h = 0, str = String(s || "");
    for(var i=0;i<str.length;i++){ h = (h*31 + str.charCodeAt(i)) % 360; }
    return h;
  }
  function tint(el, name){
    el.style.setProperty("--tint-c", "hsl(" + hueOf(name) + " 70% 50%)");
  }
  var PRIO_CLASS = {"بالا":"prio-high","متوسط":"prio-mid","پایین":"prio-low"};

  /* انتخاب اولویت، همان‌جا کنار نام کار */
  function prioSelect(t){
    var s = document.createElement("select");
    s.className = "prio " + (PRIO_CLASS[t.priority] || "prio-mid");
    s.setAttribute("aria-label","اولویت");
    PRIOS.forEach(function(p){
      var o = document.createElement("option");
      o.value = p; o.textContent = p;
      s.appendChild(o);
    });
    s.value = PRIOS.indexOf(t.priority) >= 0 ? t.priority : "متوسط";
    s.disabled = !writable || !canEditAll();
    s.addEventListener("change", function(){ setPriority(t, s.value, s); });
    s.addEventListener("mousedown", function(ev){ ev.stopPropagation(); });
    return s;
  }

  /* ============ حجم و درصد، همان‌جا روی خود کار ============ */

  function updateTask(t, patch, el){
    if(!guard()) return;
    if(el) el.disabled = true;
    db.doc("tasks/" + t.id).update(patch).then(function(){
      if(el) el.disabled = false;
      note("");
    }, function(e){
      if(el) el.disabled = false;
      renderList();
      onWriteError(e);
    });
  }

  function sizeSelect(t){
    var s = document.createElement("select");
    s.className = "prog";
    s.setAttribute("aria-label","حجم کار");
    s.title = "حجم کار";
    SIZES.forEach(function(p){
      var o = document.createElement("option");
      o.value = p[0];
      o.textContent = "حجم " + p[0];
      s.appendChild(o);
    });
    s.value = sizeOf(t);
    s.disabled = !writable || !canEditAll();
    s.addEventListener("change", function(){ updateTask(t, {size: s.value}, s); });
    s.addEventListener("mousedown", function(ev){ ev.stopPropagation(); });
    return s;
  }

  function pctSelect(t){
    var cur = pctOf(t);
    var vals = [0,10,20,30,40,50,60,70,80,90,100];
    if(vals.indexOf(cur) < 0){ vals.push(cur); vals.sort(function(a,b){ return a-b; }); }
    var s = document.createElement("select");
    s.className = "prog";
    s.setAttribute("aria-label","درصد پیشرفت");
    s.title = "درصد پیشرفت";
    vals.forEach(function(v){
      var o = document.createElement("option");
      o.value = String(v);
      o.textContent = toFa(v) + "٪";
      s.appendChild(o);
    });
    s.value = String(cur);
    s.disabled = !writable || t.status === "done" || !canTouch(t);
    s.addEventListener("change", function(){
      var v = Number(s.value);
      var patch = {pct: v};
      /* درصد که از صفر رد شد، وضعیت «شروع نشده» دیگر درست نیست */
      if(v > 0 && t.progress === "شروع‌نشده"){ patch.progress = "در حال انجام"; patch.status = "open"; }
      updateTask(t, patch, s);
    });
    s.addEventListener("mousedown", function(ev){ ev.stopPropagation(); });
    return s;
  }

  function progSelect(t){
    var s = document.createElement("select");
    s.className = "prog";
    s.setAttribute("aria-label","وضعیت پیشرفت");
    s.title = "وضعیت پیشرفت";
    PROGS.forEach(function(p){
      var o = document.createElement("option");
      o.value = p; o.textContent = PROG_LABEL[p];
      s.appendChild(o);
    });
    s.value = PROGS.indexOf(t.progress) >= 0 ? t.progress : "شروع‌نشده";
    s.disabled = !writable || !canTouch(t);
    s.addEventListener("change", function(){ setProgress(t, s.value, s); });
    s.addEventListener("mousedown", function(ev){ ev.stopPropagation(); });
    return s;
  }

  function pctBar(t){
    var p = pctOf(t);
    var b = document.createElement("span");
    b.className = "bar";
    b.title = toFa(p) + "٪ پیش رفته";
    var i = document.createElement("i");
    i.style.width = p + "%";
    b.appendChild(i);
    return b;
  }

  /* ============ اولویت روزانه ============ */

  /* ترتیبِ اولویت ماندگار است: روزِ بعد همان ترتیب حفظ می‌شود (بدونِ کهنه‌شدن) */
  function rankOf(t){
    return t.rank ? t.rank : 0;
  }
  function rankStale(t){
    return false;
  }
  function rankedToday(){
    return tasks.filter(function(t){ return rankOf(t) > 0 && t.status !== "done"; })
                .sort(function(a,b){ return rankOf(a) - rankOf(b); });
  }
  function setRank(t, n, el){
    var v = parseInt(n, 10);
    if(!isFinite(v) || v <= 0) updateTask(t, {rank: 0, rankDate: ""}, el);
    else updateTask(t, {rank: v, rankDate: todayISO()}, el);
  }
  function clearRanksToday(){
    var mine = tasks.filter(function(t){ return !!t.rank; });
    if(!mine.length){ note("شماره‌ای برای پاک کردن نبود."); return; }
    if(!guard()) return;
    var ops = mine.map(function(t){
      return {op:"update", path:"tasks/" + t.id, data:{rank: 0, rankDate: ""}};
    });
    db.batch(ops).then(function(){
      note("شماره‌های ترتیبِ اولویت پاک شد.");
    }, onWriteError);
  }

  /* شمارهٔ اولویت را در فهرستی که داده می‌شود، از ۱ تا N از نو می‌نویسد */
  function renumberRanks(order){
    if(!guard()) return;
    var today = todayISO(), ops = [];
    order.forEach(function(t, i){
      var want = i + 1;
      if(t.rank === want && t.rankDate === today) return;
      ops.push({op:"update", path:"tasks/" + t.id, data:{rank: want, rankDate: today}});
    });
    if(!ops.length) return;
    db.batch(ops).then(function(){ note(""); }, onWriteError);
  }

  /* کار کشیده‌شده را کنار کار هدف می‌گذارد و همهٔ شماره‌ها را از نو می‌نویسد */
  function reorderRank(dragId, targetId, after){
    if(dragId === targetId) return;
    var drag = tasks.filter(function(t){ return t.id === dragId; })[0];
    var target = tasks.filter(function(t){ return t.id === targetId; })[0];
    if(!drag || !target) return;

    var order = rankedToday().filter(function(t){ return t.id !== dragId; });
    var at = -1;
    for(var i = 0; i < order.length; i++){ if(order[i].id === targetId){ at = i; break; } }
    if(at < 0){
      /* هدف شماره‌دار نیست: کشیده‌شده را ته فهرست بگذار */
      order.push(drag);
    } else {
      order.splice(after ? at + 1 : at, 0, drag);
    }
    renumberRanks(order);
  }

  /* ============ ویرایش درجا ============ */

  var INLINE = null;        /* {host, restore} سلولی که همین حالا باز است */
  var RENDER_HELD = false;  /* رندر تا بسته شدن سلول عقب می‌افتد */

  function inlineClose(){
    if(INLINE && INLINE.restore){
      var f = INLINE.restore;
      INLINE = null;
      f();
    } else INLINE = null;
    if(RENDER_HELD){ RENDER_HELD = false; renderList(); }
  }

  function subsOfArea(areaName){
    var a = (cats.areas || []).filter(function(x){ return x.name === areaName; })[0];
    return a && Array.isArray(a.subs) ? a.subs.slice() : [];
  }

  /* کلیک روی مقدار، آن را به ورودی تبدیل می‌کند. Enter یا خروج از فوکوس ذخیره،
     Escape لغو. opts.kind: text | select | date | textarea */
  function inlineCell(t, field, opts){
    opts = opts || {};
    var host = document.createElement("span");
    host.className = "inl" + (opts.cls ? " " + opts.cls : "");
    var allowed = writable && !opts.readonly
      && (opts.member ? canTouch(t) : canEditAll())
      && !(t.status === "done" && opts.openOnly);

    function valueNow(){
      var v = t[field];
      return (v === undefined || v === null) ? "" : String(v);
    }

    function show(){
      host.innerHTML = "";
      var txt = opts.display ? opts.display(t) : valueNow();
      var v = document.createElement("span");
      v.className = "inl-v" + (txt ? "" : " ph");
      v.textContent = txt || (opts.placeholder || "—");
      if(opts.vcls) v.className += " " + opts.vcls;
      host.appendChild(v);
      if(allowed){
        host.classList.add("can");
        host.title = "برای ویرایش کلیک کنید";
        v.addEventListener("click", function(ev){ ev.stopPropagation(); open(); });
      }
    }

    function commit(raw, keepOpenOnError){
      var patch = null;
      if(opts.kind === "date"){
        var txt = String(raw || "").trim();
        if(!txt) patch = {};
        else {
          var r = parseJInput(txt);
          if(!r.ok){
            if(keepOpenOnError) return false;
            note(r.why || "تاریخ نامعتبر", true);
            inlineClose();
            return false;
          }
          patch = {};
          patch[field] = r.iso;
        }
        if(!Object.keys(patch).length){ patch[field] = ""; }
      } else {
        var val = String(raw === undefined || raw === null ? "" : raw);
        if(opts.trim !== false) val = val.trim();
        if(opts.required && !val){
          note("این مقدار نمی‌تواند خالی باشد.", true);
          inlineClose();
          return false;
        }
        patch = {};
        patch[field] = val;
      }
      if(opts.patch) patch = opts.patch(patch, t);
      var changed = Object.keys(patch).some(function(k){
        return String(patch[k]) !== String(t[k] === undefined ? "" : t[k]);
      });
      INLINE = null;
      if(!changed){ show(); if(RENDER_HELD){ RENDER_HELD = false; renderList(); } return true; }
      updateTask(t, patch);
      return true;
    }

    function open(){
      if(INLINE && INLINE.host === host) return;
      inlineClose();
      INLINE = {host: host, restore: show};
      host.innerHTML = "";
      host.classList.add("editing");

      var el;
      if(opts.kind === "select"){
        el = document.createElement("select");
        var list = (typeof opts.options === "function") ? opts.options(t) : (opts.options || []);
        if(opts.allowEmpty){
          var o0 = document.createElement("option");
          o0.value = ""; o0.textContent = opts.emptyLabel || "—";
          el.appendChild(o0);
        }
        list.forEach(function(v){
          var o = document.createElement("option");
          o.value = v; o.textContent = v;
          el.appendChild(o);
        });
        el.value = valueNow();
        el.addEventListener("change", function(){ commit(el.value); });
      } else if(opts.kind === "textarea"){
        el = document.createElement("textarea");
        el.rows = 3;
        el.value = valueNow();
        el.addEventListener("keydown", function(ev){
          if(ev.key === "Escape"){ ev.preventDefault(); inlineClose(); }
          else if(ev.key === "Enter" && (ev.ctrlKey || ev.metaKey)){ ev.preventDefault(); commit(el.value); }
        });
      } else {
        el = document.createElement("input");
        el.type = "text";
        el.autocomplete = "off";
        if(opts.list) el.setAttribute("list", opts.list);
        el.value = (opts.kind === "date")
          ? (valueNow() ? fmtShort(valueNow()) : "")
          : valueNow();
        if(opts.kind === "date") el.placeholder = "۱۴۰۵/۹/۱";
        el.addEventListener("keydown", function(ev){
          if(ev.key === "Escape"){ ev.preventDefault(); inlineClose(); }
          else if(ev.key === "Enter"){
            ev.preventDefault();
            if(commit(el.value, true) === false){ el.classList.add("bad"); el.focus(); }
          }
        });
      }
      el.className = "inl-in";
      if(opts.inWidth) el.style.width = opts.inWidth;
      el.addEventListener("mousedown", function(ev){ ev.stopPropagation(); });
      el.addEventListener("click", function(ev){ ev.stopPropagation(); });
      el.addEventListener("dragstart", function(ev){ ev.preventDefault(); ev.stopPropagation(); });
      el.addEventListener("blur", function(){
        if(!INLINE || INLINE.host !== host) return;
        commit(el.value);
      });
      host.appendChild(el);
      el.focus();
      if(el.select) try { el.select(); } catch(e){}
    }

    show();
    return host;
  }

  /* سلول‌های آماده، تا هر سه نما یک رفتار داشته باشند */
  function cellTitle(t){
    return inlineCell(t, "title", {required:true, cls:"inl-title",
      vcls: PRIO_CLASS[t.priority] || "prio-mid", placeholder:"(بی‌عنوان)"});
  }
  function cellPerson(t){
    return inlineCell(t, "person", {list:"people-list", placeholder:"بدون شخص"});
  }
  function cellProject(t){
    return inlineCell(t, "project", {list:"project-list", placeholder:"بدون پروژه",
      /* متنِ پروژه که عوض شد، پیوندِ keyword هم خودکار هم‌تراز شود */
      patch:function(pt){ pt.keywordId = keywordIdByFa(pt.project); return pt; }});
  }
  function cellNote(t){
    return inlineCell(t, "note", {kind:"textarea", member:true, placeholder:"بدون یادداشت"});
  }
  function cellDue(t){
    return inlineCell(t, "due", {kind:"date", placeholder:"بدون مهلت",
      display:function(x){ return x.due ? fmtShort(x.due) : ""; }});
  }
  function cellArea(t){
    return inlineCell(t, "area", {kind:"select", options:areaNames(),
      allowEmpty:true, emptyLabel:"بدون حوزه", placeholder:"بدون حوزه",
      /* حوزه که عوض شود، واحدٔ قبلی بی‌معنا می‌شود */
      patch:function(pt){ pt.sub = ""; return pt; }});
  }
  function cellSub(t){
    return inlineCell(t, "sub", {kind:"select",
      options:function(x){ return subsOfArea(x.area); },
      allowEmpty:true, emptyLabel:"بدون واحد", placeholder:"بدون واحد"});
  }

  var DRAG_ID = "";

  /* عنصر را هم قابل کشیدن می‌کند و هم هدف رها کردن، فقط وقتی چیدمان روی اولویت روزانه است.
     sameGroupOnly برای تخته است: کشیدن بین ستون‌ها باید به دست خود ستون بیفتد. */
  function rankDrag(el, t, sameGroupOnly){
    if(!writable) return;
    /* فقط در چیدمان اولویت روزانه؛ وگرنه سطرها کشیدنی نشوند تا انتخاب متن سخت نشود.
       کارت‌های تخته خودشان draggable را ست می‌کنند، پس جابه‌جایی بین ستون‌ها همیشه هست. */
    if(sortKey !== "rank") return;
    if(!el.draggable){
      el.draggable = true;
      el.addEventListener("dragstart", function(ev){
        DRAG_ID = t.id;
        ev.dataTransfer.setData("text/plain", t.id);
        ev.dataTransfer.effectAllowed = "move";
        el.classList.add("dragging");
      });
      el.addEventListener("dragend", function(){
        DRAG_ID = "";
        el.classList.remove("dragging");
      });
    }

    function sameGroup(){
      if(!sameGroupOnly) return true;
      var d = tasks.filter(function(x){ return x.id === DRAG_ID; })[0];
      if(!d) return false;
      return (d.area || "") === (t.area || "") && (d.sub || "") === (t.sub || "");
    }
    function side(ev){
      var r = el.getBoundingClientRect();
      return (ev.clientY - r.top) > r.height / 2;
    }
    function clear(){ el.classList.remove("drop-before", "drop-after"); }

    el.addEventListener("dragover", function(ev){
      if(!DRAG_ID || DRAG_ID === t.id || !sameGroup()) return;
      ev.preventDefault();
      ev.stopPropagation();
      ev.dataTransfer.dropEffect = "move";
      clear();
      el.classList.add(side(ev) ? "drop-after" : "drop-before");
    });
    el.addEventListener("dragleave", clear);
    el.addEventListener("drop", function(ev){
      var id = DRAG_ID || ev.dataTransfer.getData("text/plain");
      if(!id || id === t.id || !sameGroup()){ clear(); return; }
      ev.preventDefault();
      ev.stopPropagation();
      clear();
      reorderRank(id, t.id, side(ev));
    });
  }

  function rankInput(t){
    var w = document.createElement("span");
    w.className = "rankbox" + (rankStale(t) ? " stale" : "");
    var inp = document.createElement("input");
    inp.type = "number"; inp.min = "0"; inp.step = "1";
    inp.className = "rankin";
    inp.value = rankOf(t) ? String(rankOf(t)) : "";
    inp.placeholder = "—";
    inp.title = "ترتیبِ اولویت — عدد بنویسید یا با کشیدن جابه‌جا کنید (ماندگار؛ روزِ بعد هم حفظ می‌شود)";
    inp.disabled = !writable || t.status === "done";
    inp.addEventListener("change", function(){ setRank(t, inp.value, inp); });
    inp.addEventListener("mousedown", function(ev){ ev.stopPropagation(); });
    inp.addEventListener("dragstart", function(ev){ ev.preventDefault(); ev.stopPropagation(); });
    w.appendChild(inp);
    return w;
  }

  /* ============ شمارهٔ تسک و پروژه ============ */

  function nextNum(){
    var m = 0;
    tasks.forEach(function(t){ if(t.num > m) m = t.num; });
    return m + 1;
  }
  function allProjects(){
    var seen = {}, out = [];
    // اول پروژه‌های رجیسترشده (نوع keyword)، سپس هر متنِ پروژهٔ دیگری که روی کارهاست
    KEYWORDS.forEach(function(k){
      var v = (k.fa || "").trim();
      if(v && !seen[v]){ seen[v] = 1; out.push(v); }
    });
    tasks.forEach(function(t){
      var v = (t.project || "").trim();
      if(v && !seen[v]){ seen[v] = 1; out.push(v); }
    });
    return out.sort(function(a,b){ return a.localeCompare(b,"fa"); });
  }
  /* نگاشتِ متنِ پروژه → شناسهٔ رکوردِ keyword (یا رشتهٔ خالی اگر رجیستر نشده) */
  function keywordIdByFa(fa){
    fa = (fa || "").trim();
    if(!fa) return "";
    for(var i = 0; i < KEYWORDS.length; i++){
      if((KEYWORDS[i].fa || "").trim() === fa) return KEYWORDS[i].id;
    }
    return "";
  }
  /* کارهای قدیمی شماره ندارند؛ یک بار، به ترتیب ثبت، شماره می‌گیرند */
  var numbering = false;
  function backfillNums(){
    if(numbering || !isOwner() || !writable || !db || !db.batch) return;
    var missing = tasks.filter(function(t){ return !t.num; });
    if(!missing.length) return;
    numbering = true;
    missing.sort(function(a,b){
      var c = String(a.createdAt||"").localeCompare(String(b.createdAt||""));
      return c || String(a.id).localeCompare(String(b.id));
    });
    var n = nextNum(), ops = [];
    missing.forEach(function(t){
      ops.push({op:"update", path:"tasks/" + t.id, data:{num: n}});
      n++;
    });
    note("در حال شماره‌گذاری " + toFa(ops.length) + " کار…");
    db.batch(ops).then(function(){
      numbering = false;
      note("");
    }, function(){ numbering = false; });
  }

  /* ============ فیلتر ============ */

  function matchQuery(t){
    if(!filter.q) return true;
    var q = toLatinDigits(filter.q).toLowerCase();
    var hay = [t.title, t.note, t.person, t.area, t.sub, t.project,
               t.num ? ("#" + t.num) : ""].join(" ");
    return toLatinDigits(hay).toLowerCase().indexOf(q) >= 0;
  }
  /* بدون در نظر گرفتن حوزه/واحد — برای شمارش روی تب‌ها */
  function passesBase(t){
    if(filter.tab === "mine"
       && t.person !== ME.name
       && !(t.person === "خودم" && t.creator === ME.name)) return false;
    if(filter.tab === "deleg" && !(t.assigner === ME.name && t.person !== ME.name)) return false;
    if(filter.tab === "collab" && (t.collaborators || []).indexOf(ME.name) < 0) return false;
    if(filter.status === "open" && t.status === "done") return false;
    if(filter.status === "done" && t.status !== "done") return false;
    if(filter.prio !== "all" && t.priority !== filter.prio) return false;
    if(filter.person !== "all" && t.person !== filter.person) return false;
    if(filter.project !== "all" && (t.project || "") !== filter.project) return false;
    if(filter.prog !== "all" && t.progress !== filter.prog) return false;
    return matchQuery(t);
  }
  function visible(t){
    if(!passesBase(t)) return false;
    if(filter.area !== "all" && t.area !== filter.area) return false;
    if(filter.sub !== "all" && (t.sub || NO_SUB) !== filter.sub) return false;
    return true;
  }

  function sortTasks(a,b){
    var pa = PRIOS.indexOf(a.priority), pb = PRIOS.indexOf(b.priority);
    if(pa < 0) pa = 1; if(pb < 0) pb = 1;
    if(pa !== pb) return pa - pb;
    var da = daysLeft(a.due), dbb = daysLeft(b.due);
    if(da === null && dbb !== null) return 1;
    if(dbb === null && da !== null) return -1;
    if(da !== null && dbb !== null && da !== dbb) return da - dbb;
    return String(a.createdAt||"").localeCompare(String(b.createdAt||""));
  }

  /* ============ ترتیب چیدمان ============ */

  var SORTS = [
    ["rank","اولویت روزانه"],
    ["smart","چیدمان هوشمند"],
    ["left","حجم باقی‌مانده"],
    ["load","حجم کل کار"],
    ["prio","اولویت"],
    ["due","نزدیک‌ترین مهلت"],
    ["pct","کم‌ترین پیشرفت"],
    ["person","ارجاع‌شونده"],
    ["assigner","ارجاع‌دهنده"],
    ["project","پروژه"],
    ["num","شمارهٔ تسک"],
    ["area","حوزه"],
    ["sub","واحد"],
    ["status","وضعیت"],
    ["title","نام کار"],
    ["created","تازه‌ترین ثبت"]
  ];
  var sortKey = "smart", sortDir = 1;
  try {
    var sv0 = localStorage.getItem("sort");
    if(sv0 && SORTS.some(function(s){ return s[0] === sv0; })) sortKey = sv0;
    if(localStorage.getItem("sortdir") === "-1") sortDir = -1;
  } catch(e){}

  /* هر کلید اول معیار خودش را می‌سنجد و برای مساوی‌ها به چیدمان هوشمند برمی‌گردد */
  function sortNow(a,b){ return sortDir * sortCmp(a,b); }
  function sortCmp(a,b){
    var d;
    if(sortKey === "rank"){
      var ra = rankOf(a), rb = rankOf(b);
      if(ra && rb && ra !== rb) return ra - rb;
      if(ra && !rb) return -1;
      if(rb && !ra) return 1;
    }
    if(sortKey === "left"){ d = taskLeft(b) - taskLeft(a); if(d) return d; }
    else if(sortKey === "load"){ d = taskLoad(b) - taskLoad(a); if(d) return d; }
    else if(sortKey === "pct"){ d = pctOf(a) - pctOf(b); if(d) return d; }
    else if(sortKey === "due"){
      var da = daysLeft(a.due), db2 = daysLeft(b.due);
      if(da === null && db2 !== null) return 1;
      if(db2 === null && da !== null) return -1;
      if(da !== null && db2 !== null && da !== db2) return da - db2;
    }
    else if(sortKey === "person"){
      var pa = a.person || "", pb = b.person || "";
      if(!pa && pb) return 1;
      if(!pb && pa) return -1;
      if(pa !== pb) return pa.localeCompare(pb,"fa");
    }
    else if(sortKey === "assigner"){
      var aa = a.assigner || "", ab = b.assigner || "";
      if(!aa && ab) return 1;
      if(!ab && aa) return -1;
      if(aa !== ab) return aa.localeCompare(ab,"fa");
    }
    else if(sortKey === "num"){
      var na = a.num || 0, nb = b.num || 0;
      if(na !== nb) return na - nb;
    }
    else if(sortKey === "project"){
      var ja = a.project || "", jb = b.project || "";
      if(!ja && jb) return 1;
      if(!jb && ja) return -1;
      if(ja !== jb) return ja.localeCompare(jb,"fa");
    }
    else if(sortKey === "area"){
      /* ترتیب حوزه‌ها همان ترتیب تنظیمات است، نه الفبایی */
      var ordA = areaNames();
      var ia = ordA.indexOf(a.area || ""), ib = ordA.indexOf(b.area || "");
      if(ia < 0) ia = 99;
      if(ib < 0) ib = 99;
      if(ia !== ib) return ia - ib;
      var an = a.area || "", bn = b.area || "";
      if(an !== bn) return an.localeCompare(bn,"fa");
    }
    else if(sortKey === "sub"){
      var sa = a.sub || "", sb = b.sub || "";
      if(!sa && sb) return 1;
      if(!sb && sa) return -1;
      if(sa !== sb) return sa.localeCompare(sb,"fa");
    }
    else if(sortKey === "status"){
      var qa = a.status === "done" ? 1 : 0, qb = b.status === "done" ? 1 : 0;
      if(qa !== qb) return qa - qb;
      var ga = PROGS.indexOf(a.progress), gb = PROGS.indexOf(b.progress);
      if(ga < 0) ga = 0;
      if(gb < 0) gb = 0;
      if(ga !== gb) return ga - gb;
    }
    else if(sortKey === "title"){
      var ta = a.title || "", tb = b.title || "";
      if(ta !== tb) return ta.localeCompare(tb,"fa");
    }
    else if(sortKey === "created"){
      var ca = String(a.createdAt||""), cb2 = String(b.createdAt||"");
      if(ca !== cb2) return cb2.localeCompare(ca);
    }
    return sortTasks(a,b);
  }
  function setSort(v, toggle){
    if(toggle && v === sortKey) sortDir = -sortDir;
    else if(v !== sortKey){ sortKey = v; sortDir = 1; }
    try {
      localStorage.setItem("sort", sortKey);
      localStorage.setItem("sortdir", String(sortDir));
    } catch(e){}
    syncSortUI();
    renderList();
  }
  function flipSort(){
    sortDir = -sortDir;
    try { localStorage.setItem("sortdir", String(sortDir)); } catch(e){}
    syncSortUI();
    renderList();
  }
  function syncSortUI(){
    var sel = $("x-sort");
    if(sel && sel.value !== sortKey) sel.value = sortKey;
    var btn = $("x-sortdir");
    if(btn){
      btn.textContent = sortDir === 1 ? "↓" : "↑";
      btn.title = sortDir === 1
        ? "ترتیب نزولی — برای برعکس کردن بزنید"
        : "ترتیب صعودی — برای برعکس کردن بزنید";
      btn.setAttribute("aria-label", btn.title);
    }
  }

  /* ============ تب‌های حوزه و واحد ============ */

  function makeTab(label, count, pressed, onClick){
    var b = document.createElement("button");
    b.type = "button"; b.className = "tab";
    b.setAttribute("role","tab");
    b.setAttribute("aria-pressed", pressed ? "true" : "false");
    b.appendChild(document.createTextNode(label));
    if(count !== null && count !== undefined){
      var c = document.createElement("span");
      c.className = "c"; c.textContent = toFa(count);
      b.appendChild(c);
    }
    b.addEventListener("click", onClick);
    return b;
  }

  function renderTabs(){
    var base = tasks.filter(passesBase);

    /* حوزه‌ها: ترتیب تنظیمات، به‌علاوه حوزه‌های یتیم */
    var order = areaNames();
    var present = {};
    base.forEach(function(t){ present[t.area || "بدون حوزه"] = 1; });
    var names = order.slice();
    Object.keys(present).forEach(function(n){ if(names.indexOf(n) < 0) names.push(n); });

    var strip = $("areatabs");
    strip.innerHTML = "";
    strip.appendChild(makeTab("همه", base.length, filter.area === "all", function(){
      filter.area = "all"; filter.sub = "all"; renderTabs(); renderList();
    }));
    names.forEach(function(n){
      var c = base.filter(function(t){ return (t.area || "بدون حوزه") === n; }).length;
      var tb = makeTab(n, c, filter.area === n, function(){
        filter.area = n; filter.sub = "all"; renderTabs(); renderList();
      });
      tint(tb, n);
      tb.classList.add("tinted");
      strip.appendChild(tb);
    });

    /* واحد‌ها: فقط وقتی یک حوزه انتخاب شده */
    var substrip = $("substrip"), subs = $("subtabs");
    subs.innerHTML = "";
    if(filter.area === "all" || VIEW === "board"){
      substrip.hidden = true;
    } else {
      var inArea = base.filter(function(t){ return (t.area || "بدون حوزه") === filter.area; });
      var subOrder = subsOf(filter.area);
      var seen = {};
      inArea.forEach(function(t){ seen[t.sub || NO_SUB] = 1; });
      var subNames = subOrder.slice();
      Object.keys(seen).forEach(function(s){ if(subNames.indexOf(s) < 0) subNames.push(s); });
      if(!subNames.length){
        substrip.hidden = true;
      } else {
        substrip.hidden = false;
        subs.appendChild(makeTab("همه", inArea.length, filter.sub === "all", function(){
          filter.sub = "all"; renderTabs(); renderList();
        }));
        subNames.forEach(function(s){
          var c = inArea.filter(function(t){ return (t.sub || NO_SUB) === s; }).length;
          var tb2 = makeTab(s, c, filter.sub === s, function(){
            filter.sub = s; renderTabs(); renderList();
          });
          tint(tb2, s);
          tb2.classList.add("tinted");
          subs.appendChild(tb2);
        });
      }
    }
    updateArrows();
  }

  function updateArrows(){
    [["areatabs","area-prev","area-next"],["subtabs","sub-prev","sub-next"]].forEach(function(ids){
      var el = $(ids[0]);
      var over = el.scrollWidth > el.clientWidth + 4;
      $(ids[1]).hidden = !over;
      $(ids[2]).hidden = !over;
    });
  }
  function wireArrows(stripId, prevId, nextId){
    $(prevId).addEventListener("click", function(){ $(stripId).scrollBy({left: 180, behavior:"smooth"}); });
    $(nextId).addEventListener("click", function(){ $(stripId).scrollBy({left: -180, behavior:"smooth"}); });
  }

  /* ============ نمایش ============ */

  function renderPickers(){
    fillSelect($("f-area"), areaNames(), null);
    fillSelect($("f-sub"), subsOf($("f-area").value), "— بدون واحد —");
    if(!$("f-remind").options.length) fillPairs($("f-remind"), LEADS, "");
    if(!$("f-repeat").options.length) fillPairs($("f-repeat"), REPEATS, "");

    var pf = $("x-person"), keepP = filter.person, ps = allPeople();
    if(pf){
      pf.innerHTML = "";
      var o2 = document.createElement("option"); o2.value="all"; o2.textContent="هر شخصی"; pf.appendChild(o2);
      ps.forEach(function(n){ var o=document.createElement("option"); o.value=n; o.textContent=n; pf.appendChild(o); });
      pf.value = (keepP === "all" || ps.indexOf(keepP) >= 0) ? keepP : "all";
      filter.person = pf.value;
    }

    var dl = $("people-list");
    dl.innerHTML = "";
    ps.forEach(function(n){ var o=document.createElement("option"); o.value=n; dl.appendChild(o); });

    var jf = $("x-project"), keepJ = filter.project, js = allProjects();
    if(jf){
      jf.innerHTML = "";
      var o3 = document.createElement("option"); o3.value="all"; o3.textContent="هر پروژه‌ای"; jf.appendChild(o3);
      js.forEach(function(n){ var o=document.createElement("option"); o.value=n; o.textContent=n; jf.appendChild(o); });
      jf.value = (keepJ === "all" || js.indexOf(keepJ) >= 0) ? keepJ : "all";
      filter.project = jf.value;
    }

    var dl2 = $("project-list");
    dl2.innerHTML = "";
    js.forEach(function(n){ var o=document.createElement("option"); o.value=n; dl2.appendChild(o); });
  }

  function renderCounts(){
    var open = tasks.filter(function(t){ return t.status !== "done"; });
    var over = open.filter(function(t){ var d = daysLeft(t.due); return d !== null && d < 0; });
    var high = open.filter(function(t){ return t.priority === "بالا"; });
    var wait = open.filter(function(t){ return t.progress === "منتظر بررسی"; });
    var rem = open.filter(remindDue);
    var html = "باز <b>" + toFa(open.length) + "</b>";
    if(rem.length) html += " · یادآور <b>" + toFa(rem.length) + "</b>";
    if(high.length) html += " · اولویت بالا <b>" + toFa(high.length) + "</b>";
    if(over.length) html += " · از مهلت گذشته <b>" + toFa(over.length) + "</b>";
    if(wait.length) html += " · منتظر بررسی <b>" + toFa(wait.length) + "</b>";
    html += " · انجام‌شده <b>" + toFa(tasks.length - open.length) + "</b>";
    html += " · حجم ماندهٔ کل <b>" + fmtW(sumLeft(open)) + "</b>";
    $("counts").innerHTML = html;
  }

  function renderReminders(){
    var box = $("reminders");
    box.innerHTML = "";
    var due = tasks.filter(remindDue).sort(sortTasks);
    if(!due.length) return;
    var panel = document.createElement("div");
    panel.className = "remindbox";
    var h = document.createElement("h2");
    h.textContent = "یادآورهای امروز (" + toFa(due.length) + ")";
    panel.appendChild(h);
    var ul = document.createElement("ul");
    due.forEach(function(t){
      var li = document.createElement("li");
      var cb = document.createElement("input");
      cb.type="checkbox"; cb.className="cb";
      cb.setAttribute("aria-label","انجام شد");
      cb.disabled = !writable || !canTouch(t) || t.childOpen > 0;
    if(t.childOpen > 0) cb.title = "ابتدا زیرتسک‌های باز را ببندید";
      cb.addEventListener("change", function(){ toggleTask(t, cb.checked, cb); });
      li.appendChild(cb);

      var d = document.createElement("div");
      d.style.flex = "1";
      var tt = document.createElement("div");
      tt.textContent = t.title;
      d.appendChild(tt);
      var w = document.createElement("div");
      w.className = "where";
      var bits = [];
      var hit = dueMoment(t);
      if(hit) bits.push("یادآور " + fmtShort(hit.iso) + " ساعت " + faTime(hit.time));
      var nrem = remindersOf(t).length;
      if(nrem > 1) bits.push("از " + toFa(nrem) + " یادآور");
      if(t.area) bits.push(t.area + (t.sub ? " › " + t.sub : ""));
      if(t.due){
        var dl = daysLeft(t.due);
        bits.push(dl === 0 ? "مهلت امروز"
          : dl < 0 ? "مهلت " + fmtDate(t.due) + " — " + toFa(Math.abs(dl)) + " روز گذشته"
          : "مهلت " + fmtDate(t.due) + " — " + toFa(dl) + " روز مانده");
      }
      if(t.person) bits.push(t.person);
      w.textContent = bits.join(" · ");
      d.appendChild(w);
      li.appendChild(d);

      var snooze = document.createElement("button");
      snooze.type="button"; snooze.className="ghost"; snooze.textContent="فردا یادم بیار";
      snooze.disabled = !writable;
      snooze.addEventListener("click", function(){ snoozeTask(t, snooze); });
      li.appendChild(snooze);

      var off = document.createElement("button");
      off.type="button"; off.className="ghost"; off.textContent="بی‌خیال";
      off.title="حذف یادآور این کار";
      off.disabled = !writable;
      off.addEventListener("click", function(){ clearRemind(t, off); });
      li.appendChild(off);
      ul.appendChild(li);
    });
    panel.appendChild(ul);
    box.appendChild(panel);
  }

  function dueBadge(t){
    var d = daysLeft(t.due), cls = "", label = "مهلت " + fmtDate(t.due);
    if(d !== null){
      if(d < 0){ cls="crit"; label = fmtDate(t.due) + " · " + toFa(Math.abs(d)) + " روز گذشته"; }
      else if(d === 0){ cls="warn"; label = "مهلت امروز"; }
      else if(d <= 3){ cls="warn"; label = fmtDate(t.due) + " · " + toFa(d) + " روز مانده"; }
    }
    return badge(label, cls);
  }

  /* یک تکهٔ کوچک با برچسب، که داخلش سلول ویرایش درجا می‌نشیند */
  function labelled(lbl, el, cls){
    var b = document.createElement("span");
    b.className = "badge inlb" + (cls ? " " + cls : "");
    if(lbl){
      var k = document.createElement("i");
      k.className = "inlb-k";
      k.textContent = lbl;
      b.appendChild(k);
    }
    b.appendChild(el);
    return b;
  }
  function dueClass(t){
    var d = daysLeft(t.due);
    if(d === null) return null;
    if(d < 0) return "crit";
    if(d === 0) return "warn";
    if(d <= 3) return "warn";
    return null;
  }

  function taskRow(t){
    if(editingId === t.id) return editRow(t);
    var li = document.createElement("li");
    var cls = [];
    if(t.status === "done") cls.push("done");
    else if(t.priority === "بالا") cls.push("p-high");
    else if(t.priority === "متوسط") cls.push("p-mid");
    if(!cardExp[t.id]) cls.push("collapsed");
    li.className = cls.join(" ");
    rankDrag(li, t, false);

    var cb = document.createElement("input");
    cb.type="checkbox"; cb.className="cb";
    cb.checked = t.status === "done";
    cb.setAttribute("aria-label","انجام شد");
    cb.disabled = !writable || !canTouch(t) || t.childOpen > 0;
    if(t.childOpen > 0) cb.title = "ابتدا زیرتسک‌های باز را ببندید";
    cb.addEventListener("change", function(){ toggleTask(t, cb.checked, cb); });
    li.appendChild(cb);

    var body = document.createElement("div");
    body.className = "body";
    var trow = document.createElement("div");
    trow.className = "titlerow";
    if(t.status !== "done") trow.appendChild(rankInput(t));
    if(t.status !== "done") trow.appendChild(prioSelect(t));
    var nt = numTag(t);
    if(nt) trow.appendChild(nt);
    var title = document.createElement("div");
    title.className = "t " + (PRIO_CLASS[t.priority] || "prio-mid");
    title.appendChild(cellTitle(t));
    trow.appendChild(title);
    /* دکمهٔ باز/بستنِ جزئیاتِ ردیف (پیش‌فرض بسته؛ همهٔ ردیف‌ها هم‌اندازه) */
    var tog = document.createElement("button");
    tog.type = "button"; tog.className = "cardtog";
    tog.setAttribute("aria-label", "باز/بستنِ جزئیات");
    (function(host, btn){
      function sync(){
        var col = host.classList.contains("collapsed");
        btn.textContent = col ? "⋯" : "▴";
        btn.title = col ? "باز کردنِ جزئیات" : "بستنِ جزئیات";
        btn.setAttribute("aria-expanded", col ? "false" : "true");
      }
      btn.addEventListener("click", function(ev){
        ev.stopPropagation();
        var col = host.classList.toggle("collapsed");
        cardExp[t.id] = !col;
        sync();
      });
      btn.addEventListener("mousedown", function(ev){ ev.stopPropagation(); });
      sync();
    })(li, tog);
    trow.appendChild(tog);
    body.appendChild(trow);

    var meta = document.createElement("div");
    meta.className = "meta";
    if(t.status === "done"){
      if(t.doneAt) meta.appendChild(badge("انجام‌شده " + fmtDate(t.doneAt), "ok"));
    } else {
      var ps = document.createElement("select");
      ps.className="prog";
      ps.setAttribute("aria-label","پیشرفت");
      PROGS.forEach(function(p){
        var o=document.createElement("option");
        o.value=p; o.textContent=PROG_LABEL[p];
        ps.appendChild(o);
      });
      ps.value = PROGS.indexOf(t.progress) >= 0 ? t.progress : "شروع‌نشده";
      ps.disabled = !writable || !canTouch(t);
      ps.addEventListener("change", function(){ setProgress(t, ps.value, ps); });
      meta.appendChild(ps);
      meta.appendChild(sizeSelect(t));
      meta.appendChild(pctSelect(t));
      meta.appendChild(pctBar(t));
      meta.appendChild(badge("ماندهٔ " + fmtW(taskLeft(t)), taskLeft(t) >= 5 ? "warn" : null));
      meta.appendChild(labelled("پروژه", cellProject(t)));
      meta.appendChild(labelled("مهلت", cellDue(t), t.due ? dueClass(t) : null));
      var r = remindDate(t);
      if(r){
        var nm = nextMoment(t);
        var extra = remindersOf(t).length > 1 ? " +" + toFa(remindersOf(t).length - 1) : "";
        meta.appendChild(remindDue(t)
          ? badge("یادآور رسیده" + extra, "warn")
          : badge("یادآور " + fmtShort(r) + " " + faTime(nm ? nm.time : DEF_TIME) + extra));
      }
    }
    if(t.repeat) meta.appendChild(badge("تکرار " + repeatText(t), "accent"));
    meta.appendChild(labelled("ارجاع‌شونده", cellPerson(t)));
    addRoleMeta(meta, t);
    if(t.returned)
      meta.appendChild(badge(t.seenByAssigner ? "برگشت‌خورده"
                             : "برگشت‌خورده — منتظر ارجاع‌دهنده", "warn"));
    if(t.childTotal)
      meta.appendChild(badge(toFa(t.childTotal) + " زیرتسک"
                             + (t.childOpen ? " · " + toFa(t.childOpen) + " باز" : ""),
                             t.childOpen ? "warn" : "ok"));
    if((t.times || []).length) meta.appendChild(timerLiveSpan(t));
    var _lc = labelChips(t); if(_lc.children.length) meta.appendChild(_lc);
    if(filter.area === "all") meta.appendChild(labelled("حوزه", cellArea(t)));
    meta.appendChild(labelled("واحد", cellSub(t)));
    if(meta.children.length) body.appendChild(meta);

    if(writable){
      var fb = flowButtons(t);
      if(fb.children.length) body.appendChild(fb);
    }

    if(t.note){
      var n = document.createElement("div");
      n.className="desc"; n.textContent=t.note;
      body.appendChild(n);
    }
    li.appendChild(body);

    if(writable && canTouch(t)){
      var acts = document.createElement("div");
      acts.className="acts";
      var ed = document.createElement("button");
      ed.type="button"; ed.className="ghost"; ed.textContent="ویرایش";
      ed.addEventListener("click", function(){ openEdit(t); });
      acts.appendChild(ed);
      if(isOwner()){
        var del = document.createElement("button");
        del.type="button"; del.className="ghost danger"; del.textContent="حذف";
        del.addEventListener("click", function(){ deleteTask(t, del); });
        acts.appendChild(del);
      }
      li.appendChild(acts);
    }
    return li;
  }

  /* نمایش ارجاع‌دهنده و همکاران کنار «شخص» در نماها (خواندنی) */
  function addRoleMeta(meta, t){
    if(t.assigner)
      meta.appendChild(labelled("ارجاع‌دهنده", document.createTextNode(t.assigner)));
    var cs = t.collaborators || [];
    if(cs.length)
      meta.appendChild(labelled("همکار", document.createTextNode(cs.join("، "))));
  }

  function field(labelText, el){
    var w = document.createElement("div");
    w.className = "fieldwrap grow";
    var l = document.createElement("label");
    l.className="lbl"; l.textContent=labelText;
    w.appendChild(l); w.appendChild(el);
    return w;
  }

  function editRow(t){
    var li = document.createElement("li");
    li.className = "editing";
    li.appendChild(buildEditForm(t));
    return li;
  }

  function buildEditForm(t){
    var form = document.createElement("form");
    form.className = "editform";

    var title = document.createElement("input");
    title.type="text"; title.value = draft.title;
    title.addEventListener("input", function(){ draft.title = title.value; });

    var area = document.createElement("select");
    fillSelect(area, areaNames(), null, draft.area);
    var sub = document.createElement("select");
    fillSelect(sub, subsOf(draft.area), "— بدون واحد —", draft.sub);
    area.addEventListener("change", function(){
      draft.area = area.value; draft.sub = "";
      fillSelect(sub, subsOf(draft.area), "— بدون واحد —", "");
    });
    sub.addEventListener("change", function(){ draft.sub = sub.value; });

    var prio = document.createElement("select");
    fillSelect(prio, PRIOS, null, draft.priority);
    prio.addEventListener("change", function(){ draft.priority = prio.value; });

    var person = document.createElement("input");
    person.type="text"; person.value = draft.person; person.setAttribute("list","people-list");
    person.addEventListener("input", function(){ draft.person = person.value; });

    /* سه نقش: ارجاع‌دهنده (فقط مالک/مدیر) و همکاران (مالک/مدیر + دارندهٔ فعلی) */
    var assigner = document.createElement("input");
    assigner.type="text"; assigner.value = draft.assigner || "";
    assigner.setAttribute("list","people-list");
    assigner.disabled = !canEditAll();
    assigner.addEventListener("input", function(){ draft.assigner = assigner.value; });

    var collab = document.createElement("input");
    collab.type="text"; collab.value = (draft.collaborators || []).join("، ");
    collab.placeholder = "نام‌ها را با ، جدا کنید";
    collab.addEventListener("input", function(){
      draft.collaborators = collab.value.split(/[،,]/).map(function(s){ return s.trim(); })
                               .filter(function(s){ return s; });
    });

    /* کار شخصیِ خصوصی — معنا دارد وقتی «شخص = خودم» */
    var privWrap = document.createElement("label");
    privWrap.className = "inlinechk";
    var priv = document.createElement("input");
    priv.type = "checkbox"; priv.checked = !!draft.isPrivate;
    priv.addEventListener("change", function(){ draft.isPrivate = priv.checked ? 1 : 0; });
    privWrap.appendChild(priv);
    privWrap.appendChild(document.createTextNode(" خصوصی (فقط خودم — وقتی «شخص = خودم»)"));

    var prog = document.createElement("select");
    fillSelect(prog, PROGS.slice(), null, PROGS.indexOf(draft.progress) >= 0 ? draft.progress : "شروع‌نشده");
    prog.addEventListener("change", function(){ draft.progress = prog.value; });

    /* حجم و درصد پیشرفت، با محاسبهٔ همان‌لحظهٔ حجم باقی‌مانده */
    var szSel = document.createElement("select");
    fillSelect(szSel, SIZE_NAMES.slice(), null, SIZE_NAMES.indexOf(draft.size) >= 0 ? draft.size : "متوسط");
    var pctIn = document.createElement("input");
    pctIn.type = "range"; pctIn.min = "0"; pctIn.max = "100"; pctIn.step = "5";
    pctIn.value = String(pctOf({pct: draft.pct, status: "open"}));
    pctIn.setAttribute("aria-label","درصد پیشرفت");
    var pctLbl = document.createElement("div");
    pctLbl.className = "lbl";
    function showLoad(){
      var p = Number(pctIn.value);
      var w = sizeW(szSel.value);
      pctLbl.textContent = "پیشرفت " + toFa(p) + "٪ — از حجم " + toFa(w)
        + " واحد، ماندهٔ " + fmtW(w * (100 - p) / 100) + " واحد.";
    }
    szSel.addEventListener("change", function(){ draft.size = szSel.value; showLoad(); });
    pctIn.addEventListener("input", function(){
      draft.pct = Number(pctIn.value);
      if(draft.pct > 0 && draft.progress === "شروع‌نشده"){ draft.progress = "در حال انجام"; prog.value = "در حال انجام"; }
      showLoad();
    });
    showLoad();

    var repeat = document.createElement("select");
    fillPairs(repeat, REPEATS, draft.repeat || "");
    var cusBox = document.createElement("div");
    cusBox.className = "cusbox";

    /* ویرایشگر تکرار دلخواه: هر N یکا، روزهای هفته، و قاعدهٔ پایان */
    function renderCustom(){
      if(!cusBox) return;
      cusBox.innerHTML = "";
      if(draft.repeat !== CUSTOM_REPEAT){ cusBox.style.display = "none"; return; }
      cusBox.style.display = "";

      var r1c = document.createElement("div");
      r1c.className = "remrow";
      var lab = document.createElement("span");
      lab.className = "inlb-k"; lab.textContent = "هر";
      r1c.appendChild(lab);
      var ev = document.createElement("input");
      ev.type = "number"; ev.min = "1"; ev.step = "1"; ev.className = "w60";
      ev.value = String(repEvery(draft));
      ev.addEventListener("change", function(){
        var n = parseInt(ev.value, 10);
        draft.repeatEvery = (isFinite(n) && n >= 1) ? n : 1;
        ev.value = String(draft.repeatEvery);
        refreshHint();
      });
      r1c.appendChild(ev);
      var un = document.createElement("select");
      fillPairs(un, RUNITS, repUnit(draft));
      un.addEventListener("change", function(){
        draft.repeatUnit = un.value;
        renderCustom(); refreshHint();
      });
      r1c.appendChild(un);
      cusBox.appendChild(r1c);

      if(repUnit(draft) === "week"){
        var r2c = document.createElement("div");
        r2c.className = "remrow";
        var lb2 = document.createElement("span");
        lb2.className = "inlb-k"; lb2.textContent = "روزهای هفته";
        r2c.appendChild(lb2);
        WDAYS_SHORT.forEach(function(sh, i){
          var on = repDays(draft).indexOf(i) >= 0;
          var l = document.createElement("label");
          l.className = "pk" + (on ? " on" : "");
          l.title = WDAYS[i];
          var cb2 = document.createElement("input");
          cb2.type = "checkbox"; cb2.checked = on;
          cb2.addEventListener("change", function(){
            var cur = repDays(draft);
            if(cb2.checked){ if(cur.indexOf(i) < 0) cur.push(i); }
            else cur = cur.filter(function(x){ return x !== i; });
            draft.repeatDays = cur.sort(function(a,b){ return a-b; });
            renderCustom(); refreshHint();
          });
          l.appendChild(cb2);
          l.appendChild(document.createTextNode(sh));
          r2c.appendChild(l);
        });
        cusBox.appendChild(r2c);
      }

      var r3c = document.createElement("div");
      r3c.className = "remrow";
      var lb3 = document.createElement("span");
      lb3.className = "inlb-k"; lb3.textContent = "پایان";
      r3c.appendChild(lb3);
      var endSel = document.createElement("select");
      fillPairs(endSel, [{v:"never", l:"بی‌پایان"}, {v:"count", l:"بعد از چند بار"},
                         {v:"until", l:"تا تاریخ"}], draft.repeatEnd || "never");
      endSel.addEventListener("change", function(){
        draft.repeatEnd = endSel.value;
        if(endSel.value === "count" && !draft.repeatCount){
          draft.repeatCount = 5; draft.repeatLeft = 5;
        }
        if(endSel.value === "until" && !draft.repeatUntil){
          draft.repeatUntil = addJMonths(draft.due || todayISO(), 3);
        }
        renderCustom(); refreshHint();
      });
      r3c.appendChild(endSel);

      if(draft.repeatEnd === "count"){
        var cnt = document.createElement("input");
        cnt.type = "number"; cnt.min = "1"; cnt.step = "1"; cnt.className = "w60";
        cnt.value = String(draft.repeatCount || 5);
        cnt.setAttribute("aria-label", "تعداد تکرار");
        cnt.addEventListener("change", function(){
          var n = parseInt(cnt.value, 10);
          draft.repeatCount = (isFinite(n) && n >= 1) ? n : 1;
          draft.repeatLeft = draft.repeatCount;
          cnt.value = String(draft.repeatCount);
          refreshHint();
        });
        r3c.appendChild(cnt);
        var cl = document.createElement("span");
        cl.className = "inlb-k"; cl.textContent = "بار";
        r3c.appendChild(cl);
      } else if(draft.repeatEnd === "until"){
        var uj = makeJDate({ariaLabel:"تا تاریخ", onChange:function(iso, ok){
          if(ok){ draft.repeatUntil = iso; refreshHint(); }
        }});
        uj.set(draft.repeatUntil || "");
        r3c.appendChild(uj.el);
      }
      cusBox.appendChild(r3c);
    }

    repeat.addEventListener("change", function(){
      draft.repeat = repeat.value;
      if(draft.repeat === CUSTOM_REPEAT && !draft.repeatUnit) draft.repeatUnit = "week";
      renderCustom(); refreshHint();
    });

    /* همهٔ عناصر پیش از هر فراخوانی set ساخته می‌شوند، چون set باعث صدا زدن refreshHint می‌شود */
    var dueJ = makeJDate({ariaLabel:"مهلت", onChange:function(iso,ok){ if(ok) draft.due = iso; renderRems(); refreshHint(); }});
    var hint = document.createElement("div");
    hint.className = "lbl";
    var remBox = document.createElement("div");
    remBox.className = "rembox";
    dueJ.set(draft.due);

    /* ویرایشگر چند یادآور: هر سطر یک یادآور، با ساعت خودش */
    function renderRems(){
      if(!remBox) return;
      remBox.innerHTML = "";
      if(!draft.reminders.length){
        var e = document.createElement("div");
        e.className = "lbl";
        e.textContent = "یادآوری تنظیم نشده.";
        remBox.appendChild(e);
      }
      draft.reminders.forEach(function(r, i){
        var row = document.createElement("div");
        row.className = "remrow";

        var kind = document.createElement("select");
        fillPairs(kind, [{v:"lead", l:"قبل از مهلت"}, {v:"at", l:"تاریخ معین"}],
                  r.at ? "at" : "lead");
        row.appendChild(kind);

        var mid = document.createElement("span");
        mid.className = "remmid";
        if(r.at){
          var j = makeJDate({ariaLabel:"تاریخ یادآور", onChange:function(iso, ok){
            if(ok){ draft.reminders[i].at = iso; refreshHint(); }
          }});
          j.set(r.at);
          mid.appendChild(j.el);
        } else {
          var dsel = document.createElement("select");
          fillPairs(dsel, [{v:"0", l:"همان روز"}, {v:"1", l:"۱ روز قبل"},
                           {v:"2", l:"۲ روز قبل"}, {v:"3", l:"۳ روز قبل"},
                           {v:"7", l:"۷ روز قبل"}, {v:"14", l:"۱۴ روز قبل"},
                           {v:"30", l:"۳۰ روز قبل"}], String(r.lead || 0));
          dsel.addEventListener("change", function(){
            draft.reminders[i].lead = Number(dsel.value);
            refreshHint();
          });
          mid.appendChild(dsel);
        }
        row.appendChild(mid);

        var tm = document.createElement("input");
        tm.type = "time"; tm.className = "remtime";
        tm.value = okTime(r.time) || DEF_TIME;
        tm.setAttribute("aria-label", "ساعت یادآور");
        tm.addEventListener("change", function(){
          draft.reminders[i].time = okTime(tm.value) || DEF_TIME;
          refreshHint();
        });
        row.appendChild(tm);

        kind.addEventListener("change", function(){
          if(kind.value === "at"){
            draft.reminders[i] = {lead: null, at: draft.due || todayISO(), time: draft.reminders[i].time};
          } else {
            draft.reminders[i] = {lead: 1, at: "", time: draft.reminders[i].time};
          }
          renderRems(); refreshHint();
        });

        var x = document.createElement("button");
        x.type = "button"; x.className = "ghost danger"; x.textContent = "×";
        x.title = "حذف این یادآور";
        x.addEventListener("click", function(){
          draft.reminders.splice(i, 1);
          renderRems(); refreshHint();
        });
        row.appendChild(x);
        remBox.appendChild(row);
      });

      var add = document.createElement("button");
      add.type = "button"; add.className = "mini";
      add.textContent = "+ افزودن یادآور";
      add.addEventListener("click", function(){
        draft.reminders.push(draft.due ? {lead: 1, at: "", time: DEF_TIME}
                                       : {lead: null, at: todayISO(), time: DEF_TIME});
        renderRems(); refreshHint();
      });
      remBox.appendChild(add);
    }

    function refreshHint(){
      if(!hint) return;
      var bits = [];
      var fake = {due: draft.due, reminders: draft.reminders, status: "open"};
      var ms = remindMoments(fake);
      if(ms.length){
        bits.push("یادآور: " + ms.map(function(m){
          return fmtShort(m.iso) + " ساعت " + faTime(m.time);
        }).join("، "));
      }
      var needsDue = draft.reminders.some(function(r){ return !r.at; });
      if(needsDue && !draft.due) bits.push("برای یادآور نسبت به مهلت، مهلت لازم است.");
      if(draft.repeat){
        var nx = nextDue({due: draft.due, repeat: draft.repeat, repeatEvery: draft.repeatEvery,
                          repeatUnit: draft.repeatUnit, repeatDays: draft.repeatDays});
        if(nx) bits.push("با تیک خوردن، نسخه بعدی برای " + fmtDate(nx) + " ساخته می‌شود.");
      }
      hint.textContent = bits.join("  ·  ");
    }
    renderRems();
    renderCustom();

    var r1 = document.createElement("div"); r1.className="row";
    r1.appendChild(field("عنوان کار", title));
    form.appendChild(r1);
    var r2 = document.createElement("div"); r2.className="row";
    r2.appendChild(field("حوزه", area));
    r2.appendChild(field("واحد", sub));
    form.appendChild(r2);
    var r3 = document.createElement("div"); r3.className="row";
    var proj = document.createElement("input");
    proj.type = "text"; proj.value = draft.project || "";
    proj.setAttribute("list", "project-list");
    proj.placeholder = "بدون پروژه";
    proj.addEventListener("input", function(){ draft.project = proj.value; });

    r3.appendChild(field("اولویت", prio));
    r3.appendChild(field("ارجاع‌شونده", person));
    r3.appendChild(field("پروژه", proj));
    r3.appendChild(field("مرحله", prog));
    form.appendChild(r3);
    var r3d = document.createElement("div"); r3d.className="row";
    r3d.appendChild(field("ارجاع‌دهنده", assigner));
    r3d.appendChild(field("همکاران", collab));
    r3d.appendChild(field("حریم", privWrap));
    form.appendChild(r3d);
    var r3b = document.createElement("div"); r3b.className="row";
    r3b.appendChild(field("حجم کار", szSel));
    r3b.appendChild(field("درصد پیشرفت", pctIn));
    form.appendChild(r3b);
    var r3c = document.createElement("div"); r3c.className="row";
    r3c.appendChild(pctLbl);
    form.appendChild(r3c);
    var r4 = document.createElement("div"); r4.className="row";
    r4.appendChild(field("مهلت (شمسی)", dueJ.el));
    r4.appendChild(field("تکرار", repeat));
    form.appendChild(r4);
    var r4b = document.createElement("div"); r4b.className="row";
    r4b.appendChild(cusBox);
    form.appendChild(r4b);
    var r5 = document.createElement("div"); r5.className="row";
    r5.appendChild(field("یادآورها", remBox));
    form.appendChild(r5);
    var r5b = document.createElement("div"); r5b.className="row";
    r5b.appendChild(hint);
    form.appendChild(r5b);

    var descEl = document.createElement("textarea");
    descEl.value = draft.note;
    descEl.placeholder = "توضیحات، لینک، شماره نسخه، هر چیزی که لازم است یادتان بماند…";
    /* کادر توضیحات خودش با متن بلند می‌شود تا اسکرول تودرتو پیش نیاید */
    function autoGrow(){
      descEl.style.height = "auto";
      descEl.style.height = (descEl.scrollHeight + 2) + "px";
    }
    descEl.addEventListener("input", function(){ draft.note = descEl.value; autoGrow(); });
    setTimeout(autoGrow, 0);
    var r6 = document.createElement("div"); r6.className="row";
    r6.appendChild(field("توضیحات", descEl));
    form.appendChild(r6);

    var r7 = document.createElement("div"); r7.className="row";
    var save = document.createElement("button");
    save.type="submit"; save.className="primary"; save.textContent="ذخیره";
    var cancel = document.createElement("button");
    cancel.type="button"; cancel.textContent="انصراف";
    cancel.addEventListener("click", function(){ editingId=null; draft=null; renderList(); });
    var sp = document.createElement("span"); sp.className="spacer";
    r7.appendChild(save); r7.appendChild(cancel); r7.appendChild(sp);
    form.appendChild(r7);

    form.addEventListener("submit", function(ev){
      ev.preventDefault();
      var dr = dueJ.get();
      if(!dr.ok){ note("مهلت نامعتبر است.", true); return; }
      draft.due = dr.iso;
      saveEdit(t, save);
    });
    refreshHint();
    return form;
  }

  function renderListView(){
    listEl.innerHTML = "";
    var shown = tasks.filter(visible);
    if(editingId && shown.every(function(t){ return t.id !== editingId; })){
      var ed = tasks.filter(function(t){ return t.id === editingId; })[0];
      if(ed) shown = shown.concat([ed]);
    }
    if(!shown.length){
      var e = document.createElement("div");
      e.className = "empty";
      e.textContent = filter.q ? "چیزی با این جستجو پیدا نشد."
        : tasks.length ? "در این دسته کاری نیست." : "هنوز کاری ثبت نشده. دکمه «کار تازه» را بزنید.";
      listEl.appendChild(e);
      return;
    }

    /* با انتخاب یک حوزه، تیتر حوزه لازم نیست؛ گروه‌بندی بر اساس واحد */
    if(filter.area !== "all"){
      var bySub = {};
      shown.forEach(function(t){ var k=t.sub||NO_SUB; (bySub[k]=bySub[k]||[]).push(t); });
      var subOrder = subsOf(filter.area);
      Object.keys(bySub).sort(function(a,b){
        var ia=subOrder.indexOf(a), ib=subOrder.indexOf(b);
        if(ia<0) ia=99; if(ib<0) ib=99;
        return ia-ib || a.localeCompare(b,"fa");
      }).forEach(function(sk){
        var sec = document.createElement("section");
        sec.className = "area";
        tint(sec, sk);
        if(filter.sub === "all"){
          var sh = document.createElement("div");
          sh.className="sub-h tinted";
          sh.textContent = sk + " (" + toFa(bySub[sk].length)
            + (sumLeft(bySub[sk]) > 0 ? " — ماندهٔ " + fmtW(sumLeft(bySub[sk])) : "") + ")";
          sec.appendChild(sh);
        }
        var ul = document.createElement("ul");
        ul.className="tasks";
        bySub[sk].sort(sortNow).forEach(function(t){ ul.appendChild(taskRow(t)); });
        sec.appendChild(ul);
        listEl.appendChild(sec);
      });
      return;
    }

    var order = areaNames(), groups = {};
    shown.forEach(function(t){ var k=t.area||"بدون حوزه"; (groups[k]=groups[k]||[]).push(t); });
    Object.keys(groups).sort(function(a,b){
      var ia=order.indexOf(a), ib=order.indexOf(b);
      if(ia<0) ia=99; if(ib<0) ib=99;
      return ia-ib || a.localeCompare(b,"fa");
    }).forEach(function(areaName){
      var sec = document.createElement("section");
      sec.className="area";
      tint(sec, areaName);
      var h = document.createElement("h2");
      h.className="area-h tinted";
      h.appendChild(document.createTextNode(areaName));
      var n = document.createElement("span");
      n.className="n";
      n.textContent = "(" + toFa(groups[areaName].length)
        + (sumLeft(groups[areaName]) > 0 ? " — ماندهٔ " + fmtW(sumLeft(groups[areaName])) : "") + ")";
      h.appendChild(n);
      sec.appendChild(h);
      var ul = document.createElement("ul");
      ul.className="tasks";
      groups[areaName].sort(sortNow).forEach(function(t){ ul.appendChild(taskRow(t)); });
      sec.appendChild(ul);
      listEl.appendChild(sec);
    });
  }

  /* ============ تخته (ترلویی) ============ */

  /* ستون‌ها: در نمای «همه» حوزه‌ها، و داخل یک حوزه واحد‌های همان حوزه */
  function boardColumns(shown){
    var cols = [], seen = {}, i;
    if(boardGroup === "stage"){
      PROGS.forEach(function(s){ cols.push({key:s, label:s}); });
      return {byStage:true, cols:cols};
    }
    if(filter.area === "all"){
      var order = areaNames();
      order.forEach(function(n){ cols.push({key:n, label:n}); seen[n]=1; });
      shown.forEach(function(t){
        var k = t.area || "بدون حوزه";
        if(!seen[k]){ seen[k]=1; cols.push({key:k, label:k}); }
      });
      return {byArea:true, cols:cols};
    }
    subsOf(filter.area).forEach(function(s){ cols.push({key:s, label:s}); seen[s]=1; });
    shown.forEach(function(t){
      var k = t.sub || NO_SUB;
      if(!seen[k]){ seen[k]=1; cols.push({key:k, label:k}); }
    });
    if(!cols.length) cols.push({key:NO_SUB, label:NO_SUB});
    return {byArea:false, cols:cols};
  }

  function numTag(t){
    if(!t.num) return null;
    var n = document.createElement("span");
    n.className = "numtag";
    n.textContent = "#" + toFa(t.num);
    n.title = "شمارهٔ تسک";
    return n;
  }
  function taskStatusLabel(t){
    if(t.status === "done") return "انجام‌شده";
    if(t.returned) return "برگشت‌خورده";
    var p = t.progress || "";
    if(p === "در حال انجام") return "در حال انجام";
    if(p === "منتظر بررسی") return "منتظر بررسی";
    if(p === "تأیید") return "تأیید";
    return "ارجاع‌شده";
  }
  function statusBadge(t){
    var kind = t.status === "done" ? "ok"
             : t.returned ? "warn"
             : (t.progress === "منتظر بررسی" || t.progress === "تأیید") ? "accent"
             : null;
    return badge(taskStatusLabel(t), kind);
  }
  function flowDo(id, action, extra){
    if(!guard()) return;
    var d = {action: action};
    if(extra) for(var k in extra) d[k] = extra[k];
    return db.batch([{op:"do", path:"flow/" + id, data:d}]).then(function(){ note(""); }, onWriteError);
  }
  function flowReassign(t){
    var to = prompt("ارجاعِ «" + (t.title || "") + "» به چه کسی؟", "");
    if(to && to.trim()) flowDo(t.id, "reassign", {to: to.trim()});
  }

  /* ---- برچسب (لیبل رنگی) ---- */
  function labelOpts(){ return optActive("label"); }
  function labelById(id){
    var a = OPTIONS["label"] || [];
    for(var i = 0; i < a.length; i++){ if(a[i].id === id) return a[i]; }
    return null;
  }
  function setLabels(t, ids){
    if(!guard()) return;
    db.doc("tasks/" + t.id).update({labels: ids}).then(function(){ note(""); }, onWriteError);
  }
  function labelChips(t){
    var box = document.createElement("span"); box.className = "labelchips";
    (t.labels || []).forEach(function(id){
      var o = labelById(id); if(!o) return;
      var col = o.color || "#888";
      var chip = document.createElement("span"); chip.className = "lchip";
      chip.style.borderColor = col; chip.style.color = col;
      chip.appendChild(document.createTextNode(o.label || o.value));
      if(writable && canTouch(t)){
        var x = document.createElement("button"); x.type = "button"; x.className = "lx";
        x.textContent = "×"; x.title = "برداشتن برچسب";
        x.addEventListener("click", function(){
          setLabels(t, (t.labels || []).filter(function(i){ return i !== id; }));
        });
        chip.appendChild(x);
      }
      box.appendChild(chip);
    });
    if(writable && canTouch(t)){
      var avail = labelOpts().filter(function(o){ return (t.labels || []).indexOf(o.id) < 0; });
      if(avail.length){
        var sel = document.createElement("select"); sel.className = "laddsel";
        sel.setAttribute("aria-label", "افزودن برچسب");
        var def = document.createElement("option"); def.value = ""; def.textContent = "＋برچسب";
        sel.appendChild(def);
        avail.forEach(function(o){
          var op = document.createElement("option"); op.value = o.id; op.textContent = o.label || o.value;
          sel.appendChild(op);
        });
        sel.addEventListener("change", function(){
          if(sel.value) setLabels(t, (t.labels || []).concat([parseInt(sel.value, 10)]));
        });
        sel.addEventListener("mousedown", function(ev){ ev.stopPropagation(); });
        box.appendChild(sel);
      }
    }
    return box;
  }

  /* ---- تایمر (کلاکیفای سبک) ---- */
  function nowSec(){ return Math.floor(Date.now() / 1000); }
  function fmtDur(s){
    s = Math.max(0, Math.round(s));
    var h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
    if(h) return toFa(h) + ":" + toFa(m < 10 ? "0" + m : m);
    if(m) return toFa(m) + " دقیقه";
    return toFa(s) + " ثانیه";
  }
  function timerDo(id, action, extra){
    if(!guard()) return;
    var d = {action: action};
    if(extra) for(var k in extra) d[k] = extra[k];
    return db.batch([{op:"do", path:"timer/" + id, data:d}]).then(function(){ note(""); }, onWriteError);
  }
  function timeBase(t){
    // مجموعِ ثانیه‌های متوقف‌شده + فهرست استارت‌های در حال اجرا (برای شمارشِ زنده)
    var stopped = 0, starts = [], mineRunning = false;
    (t.times || []).forEach(function(e){
      if(e.running){ starts.push(e.start); if(e.person === ME.name) mineRunning = true; }
      else stopped += (e.seconds || 0);
    });
    return {stopped: stopped, starts: starts, mineRunning: mineRunning,
            hasAny: (t.times || []).length > 0};
  }
  function timerLiveSpan(t){
    var tb = timeBase(t);
    var span = document.createElement("span");
    span.className = "timer-live" + (tb.starts.length ? " running" : "");
    span.setAttribute("data-base", tb.stopped);
    span.setAttribute("data-starts", JSON.stringify(tb.starts));
    var live = tb.stopped + tb.starts.reduce(function(a, s){ return a + (nowSec() - s); }, 0);
    span.textContent = "⏱ " + fmtDur(live);
    span.title = "زمانِ صرف‌شده روی این کار";
    return span;
  }
  function flowButtons(t){
    var box = document.createElement("div"); box.className = "flowbtns";
    if(t.status === "done") return box;
    var mine = t.person === ME.name;
    var iAssign = (t.assigner && t.assigner === ME.name) || canEditAll();
    var prog = t.progress || "";
    function mk(label, action, extra, cls){
      var b = document.createElement("button"); b.type = "button";
      b.className = "chip flowb " + (cls || ""); b.textContent = label;
      b.addEventListener("click", function(){
        if(action === "subtask") addSubtask(t);
        else if(action === "reassign") flowReassign(t);
        else flowDo(t.id, action, extra);
      });
      return b;
    }
    if(mine){
      if(prog === "شروع‌نشده" || t.returned) box.appendChild(mk("شروع", "start"));
      if(prog === "در حال انجام") box.appendChild(mk("اعلام انجام", "done"));
      if(t.assigner && !t.returned) box.appendChild(mk("برگرداندن", "return", null, "warn"));
      box.appendChild(mk("ارجاع به…", "reassign"));
    }
    if(iAssign){
      if(t.returned && !t.seenByAssigner) box.appendChild(mk("رسیدگی کردم", "seen", null, "ok"));
      if(prog === "منتظر بررسی") box.appendChild(mk("تأیید", "approve", null, "ok"));
      var closeBtn = mk("بستن", "close", {date: todayISO()}, "ok");
      if(t.childOpen){ closeBtn.disabled = true; closeBtn.title = "ابتدا زیرتسک‌های باز را ببندید"; }
      box.appendChild(closeBtn);
      if(!mine) box.appendChild(mk("ارجاع به…", "reassign"));
    }
    var tb0 = timeBase(t);
    var tbtn = document.createElement("button"); tbtn.type = "button";
    tbtn.className = "chip flowb timerbtn " + (tb0.mineRunning ? "warn" : "");
    tbtn.textContent = tb0.mineRunning ? "⏱ توقفِ تایمر" : "⏱ تایمر";
    tbtn.addEventListener("click", function(){ timerDo(t.id, tb0.mineRunning ? "stop" : "start"); });
    box.appendChild(tbtn);
    box.appendChild(mk("＋ زیرتسک", "subtask"));
    return box;
  }

  function cardFor(t){
    if(editingId === t.id){
      var holder = document.createElement("ul");
      holder.className = "tasks";
      holder.appendChild(editRow(t));
      return holder;
    }
    var c = document.createElement("div");
    var cls = ["cardx"];
    if(t.status === "done") cls.push("done");
    else if(t.priority === "بالا") cls.push("p-high");
    else if(t.priority === "متوسط") cls.push("p-mid");
    if(!cardExp[t.id]) cls.push("collapsed");
    c.className = cls.join(" ");
    c.setAttribute("data-id", t.id);
    if(writable){
      c.draggable = true;
      c.addEventListener("dragstart", function(ev){
        DRAG_ID = t.id;
        ev.dataTransfer.setData("text/plain", t.id);
        ev.dataTransfer.effectAllowed = "move";
        c.classList.add("dragging");
      });
      c.addEventListener("dragend", function(){
        DRAG_ID = "";
        c.classList.remove("dragging");
      });
      rankDrag(c, t, true);
    }

    var cb = document.createElement("input");
    cb.type="checkbox"; cb.className="cb";
    cb.checked = t.status === "done";
    cb.setAttribute("aria-label","انجام شد");
    cb.disabled = !writable || !canTouch(t) || t.childOpen > 0;
    if(t.childOpen > 0) cb.title = "ابتدا زیرتسک‌های باز را ببندید";
    cb.addEventListener("change", function(){ toggleTask(t, cb.checked, cb); });
    c.appendChild(cb);

    var body = document.createElement("div");
    body.className = "body";
    var trow = document.createElement("div");
    trow.className = "titlerow";
    if(t.status !== "done") trow.appendChild(rankInput(t));
    if(t.status !== "done") trow.appendChild(prioSelect(t));
    var nt = numTag(t);
    if(nt) trow.appendChild(nt);
    var title = document.createElement("div");
    title.className = "t " + (PRIO_CLASS[t.priority] || "prio-mid");
    title.appendChild(cellTitle(t));
    trow.appendChild(title);
    /* دکمهٔ باز/بستنِ جزئیاتِ کارت (پیش‌فرض بسته؛ یک کلیک کامل باز می‌کند) */
    var tog = document.createElement("button");
    tog.type = "button"; tog.className = "cardtog";
    tog.setAttribute("aria-label", "باز/بستنِ جزئیات");
    (function(card, btn){
      function sync(){
        var col = card.classList.contains("collapsed");
        btn.textContent = col ? "⋯" : "▴";
        btn.title = col ? "باز کردنِ جزئیات" : "بستنِ جزئیات";
        btn.setAttribute("aria-expanded", col ? "false" : "true");
      }
      btn.addEventListener("click", function(ev){
        ev.stopPropagation();
        var col = card.classList.toggle("collapsed");
        cardExp[t.id] = !col;
        sync();
      });
      btn.addEventListener("mousedown", function(ev){ ev.stopPropagation(); });
      sync();
    })(c, tog);
    trow.appendChild(tog);
    body.appendChild(trow);

    var meta = document.createElement("div");
    meta.className = "meta";
    if(t.status === "done"){
      if(t.doneAt) meta.appendChild(badge("انجام‌شده " + fmtShort(t.doneAt), "ok"));
    } else {
      var ps = document.createElement("select");
      ps.className="prog";
      ps.setAttribute("aria-label","پیشرفت");
      PROGS.forEach(function(p){
        var o=document.createElement("option");
        o.value=p; o.textContent=PROG_LABEL[p];
        ps.appendChild(o);
      });
      ps.value = PROGS.indexOf(t.progress) >= 0 ? t.progress : "شروع‌نشده";
      ps.disabled = !writable || !canTouch(t);
      ps.addEventListener("change", function(){ setProgress(t, ps.value, ps); });
      ps.addEventListener("mousedown", function(ev){ ev.stopPropagation(); });
      meta.appendChild(ps);
      meta.appendChild(sizeSelect(t));
      meta.appendChild(pctSelect(t));
      meta.appendChild(pctBar(t));
      meta.appendChild(badge("ماندهٔ " + fmtW(taskLeft(t)), taskLeft(t) >= 5 ? "warn" : null));
      meta.appendChild(labelled("پروژه", cellProject(t)));
      meta.appendChild(labelled("مهلت", cellDue(t), t.due ? dueClass(t) : null));
      var r = remindDate(t);
      if(r && remindDue(t)) meta.appendChild(badge("یادآور رسیده","warn"));
    }
    if(t.repeat) meta.appendChild(badge("تکرار " + repeatText(t), "accent"));
    meta.appendChild(labelled("ارجاع‌شونده", cellPerson(t)));
    addRoleMeta(meta, t);
    if(t.returned)
      meta.appendChild(badge(t.seenByAssigner ? "برگشت‌خورده"
                             : "برگشت‌خورده — منتظر ارجاع‌دهنده", "warn"));
    if(t.childTotal)
      meta.appendChild(badge(toFa(t.childTotal) + " زیرتسک"
                             + (t.childOpen ? " · " + toFa(t.childOpen) + " باز" : ""),
                             t.childOpen ? "warn" : "ok"));
    if((t.times || []).length) meta.appendChild(timerLiveSpan(t));
    var _lc = labelChips(t); if(_lc.children.length) meta.appendChild(_lc);
    if(filter.area === "all") meta.appendChild(labelled("حوزه", cellArea(t)));
    meta.appendChild(labelled("واحد", cellSub(t)));
    if(meta.children.length) body.appendChild(meta);

    if(writable){
      var fb = flowButtons(t);
      if(fb.children.length) body.appendChild(fb);
    }

    if(t.note){
      var n = document.createElement("div");
      n.className="desc"; n.textContent=t.note;
      body.appendChild(n);
    }
    c.appendChild(body);

    if(writable){
      var acts = document.createElement("div");
      acts.className="acts";
      var ed = document.createElement("button");
      ed.type="button"; ed.className="ghost"; ed.textContent="✎"; ed.title="ویرایش";
      ed.addEventListener("click", function(){ openEdit(t); });
      var del = document.createElement("button");
      del.type="button"; del.className="ghost danger"; del.textContent="×"; del.title="حذف";
      del.addEventListener("click", function(){ deleteTask(t, del); });
      acts.appendChild(ed); acts.appendChild(del);
      c.appendChild(acts);
    }
    return c;
  }

  function moveTask(id, col, spec){
    if(!guard()) return;
    var t = tasks.filter(function(x){ return x.id === id; })[0];
    if(!t) return;
    var patch;
    if(spec && spec.byStage){
      var ns = col.key;
      if((t.progress || "") === ns) return;
      patch = {progress: ns, status: stageStatus(ns)};
      patch.doneAt = (ns === DONE_STAGE) ? todayISO() : {"__delete__":true};
    } else if(spec && spec.byArea){
      var newArea = (col.key === "بدون حوزه") ? "" : col.key;
      if((t.area || "") === newArea) return;
      patch = {area: newArea, sub: ""};
    } else {
      var newSub = (col.key === NO_SUB) ? "" : col.key;
      if((t.sub || "") === newSub) return;
      patch = {sub: newSub};
    }
    db.doc("tasks/" + id).update(patch).then(function(){ note(""); }, onWriteError);
  }

  function renderBoardView(){
    listEl.innerHTML = "";
    var shown = tasks.filter(visible);
    if(editingId && shown.every(function(t){ return t.id !== editingId; })){
      var ed = tasks.filter(function(t){ return t.id === editingId; })[0];
      if(ed) shown = shown.concat([ed]);
    }
    var spec = boardColumns(shown);
    var board = document.createElement("div");
    board.className = "board";
    board.id = "boardscroll";

    spec.cols.forEach(function(col){
      var mine = shown.filter(function(t){
        return spec.byStage ? ((t.progress || "شروع‌نشده") === col.key)
             : spec.byArea  ? ((t.area || "بدون حوزه") === col.key)
                            : ((t.sub || NO_SUB) === col.key);
      }).sort(sortNow);

      var c = document.createElement("section");
      c.className = "col";
      tint(c, col.key);
      /* همهٔ ستون‌های تخته هم‌اندازه‌اند (پهنای یکسان از CSS) */
      var h = document.createElement("div");
      h.className = "col-h";
      h.appendChild(document.createTextNode(col.label));
      var cnt = document.createElement("span");
      cnt.className = "c"; cnt.textContent = toFa(mine.length);
      h.appendChild(cnt);
      var lf = sumLeft(mine);
      if(lf > 0){
        var lb = document.createElement("span");
        lb.className = "c";
        lb.textContent = "ماندهٔ " + fmtW(lf);
        lb.title = "جمع حجم باقی‌ماندهٔ این ستون";
        h.appendChild(lb);
      }
      c.appendChild(h);

      /* ستونی که فرم ویرایش در آن باز است سقف ارتفاع ندارد، تا خود صفحه اسکرول شود */
      if(editingId && mine.some(function(t){ return t.id === editingId; })) c.classList.add("editing-col");
      var bodyEl = document.createElement("div");
      bodyEl.className = "col-body";
      if(mine.length){
        mine.forEach(function(t){ bodyEl.appendChild(cardFor(t)); });
      } else {
        var e = document.createElement("div");
        e.className = "col-empty";
        e.textContent = "خالی";
        bodyEl.appendChild(e);
      }
      if(writable){
        bodyEl.addEventListener("dragover", function(ev){
          ev.preventDefault();
          ev.dataTransfer.dropEffect = "move";
          bodyEl.classList.add("over");
        });
        bodyEl.addEventListener("dragleave", function(){ bodyEl.classList.remove("over"); });
        bodyEl.addEventListener("drop", function(ev){
          ev.preventDefault();
          bodyEl.classList.remove("over");
          var id = ev.dataTransfer.getData("text/plain");
          if(id) moveTask(id, col, spec);
        });
      }
      c.appendChild(bodyEl);
      board.appendChild(c);
    });

    listEl.appendChild(board);
    if(!shown.length){
      var em = document.createElement("div");
      em.className = "empty";
      em.style.marginTop = "10px";
      em.textContent = filter.q ? "چیزی با این جستجو پیدا نشد."
        : tasks.length ? "با این فیلتر کاری نیست." : "هنوز کاری ثبت نشده. دکمه «کار تازه» را بزنید.";
      listEl.appendChild(em);
    }
  }

  /* ============ پهنای ستون‌ها، با کشیدن خط جداکننده ============ */

  var COLW = {};
  try { COLW = JSON.parse(localStorage.getItem("colw") || "{}") || {}; } catch(e){ COLW = {}; }
  function saveColW(){
    try { localStorage.setItem("colw", JSON.stringify(COLW)); } catch(e){}
  }
  function colwGet(key, dflt){
    var v = Number(COLW[key]);
    return (isFinite(v) && v >= 60) ? v : dflt;
  }

  /* یک دستهٔ کشیدن می‌سازد: جهت راست‌به‌چپ، پس حرکت به چپ پهن می‌کند */
  function makeGrip(cls, key, dflt, minW, maxW, apply){
    var g = document.createElement("button");
    g.type = "button";
    g.className = cls;
    g.title = "برای تغییر پهنا بکشید — دوبار کلیک: اندازهٔ پیش‌فرض";
    g.setAttribute("aria-label", "تغییر پهنای ستون");
    g.addEventListener("mousedown", function(ev){
      ev.preventDefault();
      ev.stopPropagation();
      var startX = ev.clientX;
      var startW = colwGet(key, dflt);
      var rtl = getComputedStyle(document.documentElement).direction === "rtl";
      g.classList.add("dragging");
      document.body.classList.add("col-resizing");

      function move(e){
        var dx = e.clientX - startX;
        var w = startW + (rtl ? -dx : dx);
        w = Math.max(minW, Math.min(maxW, Math.round(w)));
        COLW[key] = w;
        apply(w);
      }
      function up(){
        document.removeEventListener("mousemove", move);
        document.removeEventListener("mouseup", up);
        g.classList.remove("dragging");
        document.body.classList.remove("col-resizing");
        saveColW();
      }
      document.addEventListener("mousemove", move);
      document.addEventListener("mouseup", up);
    });
    g.addEventListener("dblclick", function(ev){
      ev.preventDefault();
      ev.stopPropagation();
      delete COLW[key];
      saveColW();
      apply(dflt);
    });
    g.addEventListener("click", function(ev){ ev.stopPropagation(); });
    return g;
  }

  /* ============ نمای سطری: هر کار دقیقاً یک خط ============ */

  var ROWCOLS = [
    {label:"✓",        sort:"status",   cls:"num", key:"done",  w:38},
    {label:"امروز",    sort:"rank",     cls:"num", key:"rank",  w:62},
    {label:"شماره",    sort:"num",      cls:"num", key:"num",   w:62},
    {label:"کار",      sort:"title",    cls:"ttl", key:"title", w:330},
    {label:"پروژه",    sort:"project",  cls:"",    key:"proj",  w:140},
    {label:"اولویت",   sort:"prio",     cls:"",    key:"prio",  w:110},
    {label:"حوزه",     sort:"area",     cls:"",    key:"area",  w:140},
    {label:"واحد",  sort:"sub",      cls:"",    key:"sub",   w:170},
    {label:"ارجاع‌شونده", sort:"person",   cls:"",    key:"who",   w:120},
    {label:"ارجاع‌دهنده", sort:"assigner", cls:"",    key:"from",  w:120},
    {label:"وضعیت",    sort:"status",   cls:"",    key:"vstat", w:130},
    {label:"مهلت",     sort:"due",      cls:"num", key:"due",   w:110},
    {label:"حجم",      sort:"load",     cls:"",    key:"size",  w:120},
    {label:"پیشرفت",   sort:"pct",      cls:"num", key:"pct",   w:130},
    {label:"مانده",    sort:"left",     cls:"num", key:"left",  w:70},
    {label:"یادداشت",  sort:null,       cls:"",    key:"note",  w:220},
    {label:"",         sort:null,       cls:"num", key:"acts",  w:120}
  ];
  /* یک <colgroup> پهناها را نگه می‌دارد تا کشیدن سرستون روی همهٔ سطرها اثر کند */
  function rowsColGroup(){
    var cg = document.createElement("colgroup");
    ROWCOLS.forEach(function(c){
      var el = document.createElement("col");
      el.style.width = colwGet("r:" + c.key, c.w) + "px";
      cg.appendChild(el);
    });
    return cg;
  }
  function rowsTotalW(){
    var t = 0;
    ROWCOLS.forEach(function(c){ t += colwGet("r:" + c.key, c.w); });
    return t;
  }

  /* فیلتر کلمه‌ای برای هر ستونِ نمای سطری */
  var colFilters = {};
  var colFilterFocus = null;
  function normDigits(s){
    return String(s == null ? "" : s)
      .replace(/[۰-۹]/g, function(d){ return "۰۱۲۳۴۵۶۷۸۹".indexOf(d); })
      .replace(/[٠-٩]/g, function(d){ return "٠١٢٣٤٥٦٧٨٩".indexOf(d); });
  }
  function colText(t, key){
    switch(key){
      case "rank":  return t.rank != null ? String(t.rank) : "";
      case "num":   return t.num ? String(t.num) : "";
      case "title": return t.title || "";
      case "proj":  return t.project || "";
      case "prio":  return t.priority || "";
      case "area":  return t.area || "";
      case "sub":   return t.sub || "";
      case "who":   return t.person || "";
      case "from":  return t.assigner || "";
      case "vstat": return taskStatusLabel(t);
      case "due":   return t.due ? fmtShort(t.due) : "";
      case "size":  return sizeOf(t);
      case "pct":   return pctOf(t) + "٪ " + (t.progress || "");
      case "left":  return fmtW(taskLeft(t));
      case "note":  return t.note || "";
      default:      return "";
    }
  }
  function passesColFilters(t){
    for(var k in colFilters){
      var raw = (colFilters[k] || "").trim();
      if(!raw) continue;
      var text = normDigits(colText(t, k)).toLowerCase();
      /* فاصله = «یا»  ·  + = «و»  ·  ! جلوی یک کلمه = حذف
         کلمه‌های !دارِ تنها (با فاصله) همه باید نباشند؛ گروه‌های مثبت با فاصله «یا» می‌شوند. */
      var neg = [], groups = [];
      raw.split(/\s+/).forEach(function(tok){
        if(tok.indexOf("+") >= 0){                      // گروهِ «و»
          var g = [];
          tok.split("+").forEach(function(p){
            p = p.trim(); if(!p) return;
            if(p.charAt(0) === "!") g.push({neg:true,  term:normDigits(p.slice(1)).toLowerCase()});
            else                    g.push({neg:false, term:normDigits(p).toLowerCase()});
          });
          g = g.filter(function(x){ return x.term; });
          if(g.length) groups.push(g);
        } else if(tok.charAt(0) === "!"){               // حذفِ تنها
          var w = tok.slice(1).trim();
          if(w) neg.push(normDigits(w).toLowerCase());
        } else {                                        // مثبتِ تنها = گروه تک‌کلمه‌ای
          groups.push([{neg:false, term:normDigits(tok).toLowerCase()}]);
        }
      });
      for(var i = 0; i < neg.length; i++){
        if(text.indexOf(neg[i]) >= 0) return false;
      }
      if(groups.length){
        var any = groups.some(function(g){
          return g.every(function(it){
            var has = text.indexOf(it.term) >= 0;
            return it.neg ? !has : has;
          });
        });
        if(!any) return false;
      }
    }
    return true;
  }
  function anyColFilter(){
    for(var k in colFilters){ if((colFilters[k] || "").trim()) return true; }
    return false;
  }

  function renderRowsView(){
    listEl.innerHTML = "";
    var base = tasks.filter(visible);
    if(editingId && base.every(function(t){ return t.id !== editingId; })){
      var ed = tasks.filter(function(t){ return t.id === editingId; })[0];
      if(ed) base = base.concat([ed]);
    }
    if(!base.length){
      var e = document.createElement("div");
      e.className = "empty";
      e.textContent = filter.q ? "چیزی با این جستجو پیدا نشد."
        : tasks.length ? "با این فیلتر کاری نیست." : "هنوز کاری ثبت نشده. دکمه «کار تازه» را بزنید.";
      listEl.appendChild(e);
      return;
    }
    var shown = base.filter(function(t){ return t.id === editingId || passesColFilters(t); });
    shown = shown.slice().sort(sortNow);

    var tbl = document.createElement("table");
    tbl.className = "rows";
    var cg = rowsColGroup();
    tbl.appendChild(cg);
    tbl.style.minWidth = rowsTotalW() + "px";
    var thead = document.createElement("thead");
    var hr = document.createElement("tr");
    ROWCOLS.forEach(function(c, ci){
      var th = document.createElement("th");
      if(c.cls) th.className = c.cls;
      if(ci > 0){
        th.appendChild(makeGrip("thgrip", "r:" + c.key, c.w, 40, 900, function(nw){
          cg.children[ci].style.width = nw + "px";
          tbl.style.minWidth = rowsTotalW() + "px";
        }));
      }
      th.appendChild(document.createTextNode(c.label));
      if(c.sort){
        if(sortKey === c.sort){
          th.classList.add("on");
          th.appendChild(document.createTextNode(sortDir === 1 ? " ▾" : " ▴"));
          th.title = "یک بار دیگر بزنید تا ترتیب برعکس شود";
        } else {
          th.title = "چیدمان بر اساس " + (c.label || "این ستون");
        }
        th.addEventListener("click", function(){ setSort(c.sort, true); });
      } else {
        th.style.cursor = "default";
      }
      hr.appendChild(th);
    });
    thead.appendChild(hr);

    var ffr = document.createElement("tr");
    ffr.className = "rowfilters";
    ROWCOLS.forEach(function(c){
      var fh = document.createElement("th");
      if(c.cls) fh.className = c.cls;
      if(c.key !== "done" && c.key !== "acts"){
        var inp = document.createElement("input");
        inp.type = "text"; inp.className = "colfilter";
        inp.setAttribute("data-k", c.key);
        inp.value = colFilters[c.key] || "";
        inp.placeholder = "…";
        inp.title = "فاصله = یا · + = و · !کلمه = حذف. مثال: مقاله اکسل · مقاله+اکسل · !مقاله !اکسل";
        inp.setAttribute("aria-label", "فیلتر " + (c.label || c.key));
        inp.addEventListener("input", function(){
          colFilters[c.key] = inp.value;
          colFilterFocus = c.key;
          renderRowsView();
        });
        inp.addEventListener("mousedown", function(ev){ ev.stopPropagation(); });
        inp.addEventListener("click", function(ev){ ev.stopPropagation(); });
        fh.appendChild(inp);
      } else if(c.key === "acts"){
        var rb = document.createElement("button");
        rb.type = "button"; rb.className = "ghost"; rb.textContent = "پاک‌کردن فیلترها";
        rb.title = "همهٔ فیلترهای ستون‌ها پاک می‌شود";
        rb.disabled = !anyColFilter();
        rb.addEventListener("click", function(){
          colFilters = {}; colFilterFocus = null; renderRowsView();
        });
        rb.addEventListener("mousedown", function(ev){ ev.stopPropagation(); });
        fh.appendChild(rb);
      }
      ffr.appendChild(fh);
    });
    thead.appendChild(ffr);
    tbl.appendChild(thead);

    var tb = document.createElement("tbody");
    shown.forEach(function(t){
      var tr = document.createElement("tr");
      if(editingId === t.id){
        var td = document.createElement("td");
        td.colSpan = ROWCOLS.length;
        td.style.whiteSpace = "normal";
        td.appendChild(buildEditForm(t));
        tr.appendChild(td);
        tb.appendChild(tr);
        return;
      }
      if(t.status === "done") tr.className = "done";
      rankDrag(tr, t, false);

      function cell(node, cls){
        var d = document.createElement("td");
        if(cls) d.className = cls;
        if(node !== null && node !== undefined){
          if(typeof node === "string") d.appendChild(document.createTextNode(node));
          else d.appendChild(node);
        }
        tr.appendChild(d);
        return d;
      }

      var cb = document.createElement("input");
      cb.type = "checkbox"; cb.checked = t.status === "done";
      cb.setAttribute("aria-label","انجام شد");
      cb.disabled = !writable || !canTouch(t) || t.childOpen > 0;
    if(t.childOpen > 0) cb.title = "ابتدا زیرتسک‌های باز را ببندید";
      cb.addEventListener("change", function(){ toggleTask(t, cb.checked, cb); });
      cell(cb, "num");

      cell(t.status === "done" ? "—" : rankInput(t), "num");
      cell(t.num ? toFa(t.num) : "—", "num");

      var ttl = cell(cellTitle(t), "ttl " + (PRIO_CLASS[t.priority] || "prio-mid"));
      ttl.title = (t.title || "") + (t.note ? " — " + t.note : "");

      cell(cellProject(t));

      cell(t.status === "done" ? "—" : prioSelect(t));
      cell(cellArea(t));
      cell(cellSub(t));
      cell(cellPerson(t));
      cell(t.assigner || "—");
      cell(statusBadge(t));
      cell(t.status === "done"
        ? (t.due ? fmtShort(t.due) : "—")
        : labelled("", cellDue(t), t.due ? dueClass(t) : null), "num");
      cell(t.status === "done" ? sizeOf(t) : sizeSelect(t));

      var pc = document.createElement("span");
      pc.appendChild(pctBar(t));
      if(t.status !== "done"){ pc.appendChild(document.createTextNode(" ")); pc.appendChild(pctSelect(t)); }
      else pc.appendChild(document.createTextNode(" " + toFa(100) + "٪"));
      pc.appendChild(document.createTextNode(" ")); pc.appendChild(progSelect(t));
      cell(pc, "num");

      cell(fmtW(taskLeft(t)), "num");
      cell(cellNote(t), "nt");

      if(writable && canTouch(t)){
        var acts = document.createElement("span");
        var ed2 = document.createElement("button");
        ed2.type = "button"; ed2.className = "ghost"; ed2.textContent = "ویرایش";
        ed2.addEventListener("click", function(){ openEdit(t); });
        acts.appendChild(ed2);
        if(isOwner()){
          var del = document.createElement("button");
          del.type = "button"; del.className = "ghost danger"; del.textContent = "حذف";
          del.addEventListener("click", function(){ deleteTask(t, del); });
          acts.appendChild(del);
        }
        cell(acts, "num");
      } else cell("—", "num");

      tb.appendChild(tr);
    });
    if(!shown.length){
      var er = document.createElement("tr");
      var ec = document.createElement("td");
      ec.colSpan = ROWCOLS.length;
      ec.className = "empty"; ec.style.textAlign = "center";
      ec.textContent = "با این فیلترِ ستون‌ها کاری نیست.";
      er.appendChild(ec); tb.appendChild(er);
    }
    tbl.appendChild(tb);

    var tf = document.createElement("tfoot");
    var fr = document.createElement("tr");
    var f1 = document.createElement("td");
    f1.colSpan = ROWCOLS.length - 2;
    f1.textContent = toFa(shown.length) + " کار در این نما";
    fr.appendChild(f1);
    var f2 = document.createElement("td");
    f2.className = "num"; f2.textContent = "جمع مانده";
    fr.appendChild(f2);
    var f3 = document.createElement("td");
    f3.className = "num"; f3.innerHTML = "<b>" + fmtW(sumLeft(shown)) + "</b>";
    fr.appendChild(f3);
    tf.appendChild(fr);
    tbl.appendChild(tf);

    var wrap = document.createElement("div");
    wrap.className = "rowswrap";
    wrap.appendChild(tbl);
    listEl.appendChild(wrap);
    if(colFilterFocus){
      var a = listEl.querySelector('.colfilter[data-k="' + colFilterFocus + '"]');
      if(a){ a.focus(); var v = a.value; try{ a.setSelectionRange(v.length, v.length); }catch(_){} }
    }
  }

  function renderList(){
    if(INLINE){ RENDER_HELD = true; return; }
    var draw = function(){
      if(VIEW === "board") renderBoardView();
      else if(VIEW === "rows") renderRowsView();
      else renderListView();
    };
    try { draw(); }
    catch(e){
      /* یک خطای یک ردیف نباید کل فهرست را خالی کند: ویرایش را ببند و یک بار دیگر تلاش کن */
      try { console.error(e); } catch(_){}
      editingId = null; draft = null;
      try { draw(); note("فرم ویرایش بسته شد چون خطایی رخ داد؛ فهرست سر جایش است.", true); }
      catch(e2){
        listEl.innerHTML = "";
        var d = document.createElement("div");
        d.className = "empty";
        d.textContent = "نمایش فهرست با خطا مواجه شد. صفحه را دوباره باز کنید.";
        listEl.appendChild(d);
      }
    }
  }

  function setView(v){
    VIEW = v;
    try { localStorage.setItem("view", v); } catch(e){}
    $("v-board").setAttribute("aria-pressed", v === "board" ? "true" : "false");
    $("v-list").setAttribute("aria-pressed", v === "list" ? "true" : "false");
    $("v-rows").setAttribute("aria-pressed", v === "rows" ? "true" : "false");
    if(v === "board") filter.sub = "all";
    try { applyWidth(); } catch(e){}
    renderTabs();
    renderList();
  }

  function renderPeople(){
    var box = $("people");
    box.innerHTML = "";
    allPeople().forEach(function(p){
      var on = hasLogin(p);
      var tag = document.createElement("span");
      tag.className = "subtag" + (on ? " haslogin" : "");
      tag.appendChild(document.createTextNode(p));

      if(isOwner()){
        var lb = document.createElement("label");
        lb.className = "whois ck";
        lb.title = on
          ? "تیک را بردارید تا حسابش برداشته شود و فقط یک نام بماند"
          : "تیک بزنید تا حساب و لینک بگیرد و کارهای خودش را ببیند";
        var cb = document.createElement("input");
        cb.type = "checkbox";
        cb.checked = on;
        cb.addEventListener("change", function(){ setLogin(p, cb.checked, cb); });
        lb.appendChild(cb);
        lb.appendChild(document.createTextNode("کاربر"));
        tag.appendChild(lb);

        if(on){
          var pw = document.createElement("i");
          pw.className = "whois";
          pw.textContent = hasPass(p) ? "رمز دارد" : "بی‌رمز";
          pw.title = hasPass(p)
            ? "رمز ساخته است و با همان وارد می‌شود"
            : "هنوز رمزی نساخته؛ بار اول که لینکش را باز کند، رمز می‌سازد";
          tag.appendChild(pw);

          if(hasPass(p)){
            var rp = document.createElement("button");
            rp.type = "button"; rp.className = "ghost"; rp.textContent = "بازنشانی رمز";
            rp.title = "رمزش را پاک می‌کند و نشست‌هایش را می‌بندد";
            rp.addEventListener("click", function(){ resetPass(p, rp); });
            tag.appendChild(rp);
          }

          LINK_HOSTS.forEach(function(h){
            var cp = document.createElement("button");
            cp.type = "button"; cp.className = "ghost";
            cp.textContent = "کپی لینک " + h.label;
            cp.title = "لینک " + h.label + " " + p + " — " + h.base;
            cp.addEventListener("click", function(){
              var u = loginURLon(p, h.base);
              if(!u) return;
              if(navigator.clipboard && navigator.clipboard.writeText){
                navigator.clipboard.writeText(u).then(function(){
                  note("لینک " + h.label + " " + p + " کپی شد.");
                }, function(){ note(u); });
              } else note(u);
            });
            tag.appendChild(cp);
          });
        }
      } else {
        var bq = document.createElement("i");
        bq.className = "whois";
        bq.textContent = on ? "کاربر" : "نام";
        tag.appendChild(bq);
      }

      if(people.indexOf(p) >= 0){
        var x = document.createElement("button");
        x.type="button"; x.className="ghost"; x.textContent="×"; x.title="حذف از فهرست";
        x.addEventListener("click", function(){ removePerson(p); });
        tag.appendChild(x);
      }
      box.appendChild(tag);
    });
    if(!box.children.length){
      var s = document.createElement("span");
      s.className="sub"; s.textContent="هنوز شخصی ثبت نشده.";
      box.appendChild(s);
    }
  }

  /* ============ دسترسی‌ها ============ */

  var ROLES = [["manager","مدیر حوزه"],["member","عضو"],["viewer","ناظر"]];
  function isRole(r){ for(var i=0;i<ROLES.length;i++){ if(ROLES[i][0]===r) return true; } return false; }

  var UNIT_ROLES = [["manager","مدیر"],["member","عضو"],["viewer","ناظر"]];
  function unitsOfArea(area){
    return units.filter(function(u){ return u.area === area; });
  }
  function unitChildren(parentId, area){
    return units.filter(function(u){
      return u.area === area && (u.parent_id || null) === (parentId || null);
    }).sort(function(a,b){ return (a.ord||0) - (b.ord||0); });
  }
  function membersOfUnit(uid){
    return umembers.filter(function(m){ return m.unit_id === uid; });
  }
  function unitWrite(op, data){
    if(!guard()) return;
    return db.batch([{op:op, path:"unit/", data:data || {}}]).then(function(){
      note("");
      if($("accesspanel") && !$("accesspanel").hidden) renderAcl();
    }, onWriteError);
  }
  function umemberWrite(op, data){
    if(!guard()) return;
    return db.batch([{op:op, path:"umember/", data:data || {}}]).then(function(){
      note("");
      if($("accesspanel") && !$("accesspanel").hidden) renderAcl();
    }, onWriteError);
  }

  function pkChip(label, on, onToggle){
    var l = document.createElement("label");
    l.className = "pk" + (on ? " on" : "");
    var cb = document.createElement("input");
    cb.type = "checkbox"; cb.checked = on;
    cb.addEventListener("change", function(){ onToggle(cb.checked); });
    l.appendChild(cb);
    l.appendChild(document.createTextNode(label));
    return l;
  }
  function pkGroup(label, items, value, onChange){
    var row = document.createElement("div");
    row.className = "pickrow";
    var lb = document.createElement("span");
    lb.className = "pklabel"; lb.textContent = label;
    row.appendChild(lb);

    var every = value === "all";
    var allChip = pkChip("همه", every, function(on){ onChange(on ? "all" : []); });
    allChip.classList.add("all");
    row.appendChild(allChip);

    items.forEach(function(it){
      var on = every || value.indexOf(it) >= 0;
      var c = pkChip(it, on, function(checked){
        var cur = value.slice();
        if(checked){ if(cur.indexOf(it) < 0) cur.push(it); }
        else { cur = cur.filter(function(x){ return x !== it; }); }
        onChange(cur);
      });
      if(every){ c.querySelector("input").disabled = true; c.title = "با برداشتن تیک «همه» می‌توانید تک‌تک را انتخاب کنید"; }
      row.appendChild(c);
    });
    if(!items.length){
      var s = document.createElement("span");
      s.className = "sub"; s.textContent = "—";
      row.appendChild(s);
    }
    return row;
  }

  function unitMemberRow(uid){
    var everyone = allPeople();
    var wrap = document.createElement("div"); wrap.className = "unit-members";
    membersOfUnit(uid).forEach(function(m){
      var row = document.createElement("div"); row.className = "umrow";
      var nm = document.createElement("span"); nm.className = "uname"; nm.textContent = m.person;
      row.appendChild(nm);
      var roleSel = document.createElement("select"); roleSel.className = "w120";
      roleSel.setAttribute("aria-label", "نقشِ " + m.person);
      UNIT_ROLES.forEach(function(rr){
        var o = document.createElement("option"); o.value = rr[0]; o.textContent = rr[1];
        roleSel.appendChild(o);
      });
      roleSel.value = m.role || "member";
      roleSel.addEventListener("change", function(){
        umemberWrite("set", {unit_id:uid, person:m.person, role:roleSel.value});
      });
      row.appendChild(roleSel);
      var del = document.createElement("button");
      del.type = "button"; del.className = "chip"; del.textContent = "✕";
      del.title = "برداشتنِ " + m.person + " از این واحد";
      del.addEventListener("click", function(){
        umemberWrite("remove", {unit_id:uid, person:m.person});
      });
      row.appendChild(del);
      wrap.appendChild(row);
    });
    // افزودن عضو
    var add = document.createElement("div"); add.className = "umrow";
    var sel = document.createElement("select"); sel.className = "w150";
    sel.setAttribute("aria-label", "افزودن عضو به واحد");
    var ph = document.createElement("option"); ph.value = ""; ph.textContent = "+ افزودن عضو…";
    sel.appendChild(ph);
    var have = membersOfUnit(uid).map(function(m){ return m.person; });
    everyone.forEach(function(p){
      if(have.indexOf(p) >= 0) return;
      var o = document.createElement("option"); o.value = p; o.textContent = p;
      sel.appendChild(o);
    });
    sel.addEventListener("change", function(){
      if(sel.value) umemberWrite("set", {unit_id:uid, person:sel.value, role:"member"});
    });
    add.appendChild(sel);
    wrap.appendChild(add);
    return wrap;
  }

  function unitNode(u, area){
    var node = document.createElement("div"); node.className = "unit-node";
    var head = document.createElement("div"); head.className = "unit-head";
    var nm = document.createElement("strong"); nm.textContent = u.name;
    head.appendChild(nm);

    var mcount = membersOfUnit(u.id).length;
    var cnt = document.createElement("span"); cnt.className = "cat-count";
    cnt.textContent = mcount ? toFa(mcount) + " نفر" : "بدون عضو";
    head.appendChild(cnt);

    var bAdd = document.createElement("button");
    bAdd.type = "button"; bAdd.className = "chip"; bAdd.textContent = "+ زیرواحد";
    bAdd.addEventListener("click", function(){
      var n = prompt("نام زیرواحدِ تازه زیر «" + u.name + "»:");
      if(n && n.trim()) unitWrite("add", {parent_id:u.id, name:n.trim()});
    });
    head.appendChild(bAdd);

    var bRen = document.createElement("button");
    bRen.type = "button"; bRen.className = "chip"; bRen.textContent = "تغییر نام";
    bRen.addEventListener("click", function(){
      var n = prompt("نام تازهٔ واحد:", u.name);
      if(n && n.trim() && n.trim() !== u.name) unitWrite("rename", {id:u.id, name:n.trim()});
    });
    head.appendChild(bRen);

    var bDel = document.createElement("button");
    bDel.type = "button"; bDel.className = "chip"; bDel.textContent = "حذف واحد";
    bDel.title = "حذفِ این واحد؛ زیرواحدهایش یک پله بالا می‌آیند و کارها دست‌نمی‌خورند";
    bDel.addEventListener("click", function(){
      if(confirm("واحدِ «" + u.name + "» حذف شود؟ (کارها و زیرواحدها می‌مانند)"))
        unitWrite("delete", {id:u.id});
    });
    head.appendChild(bDel);
    node.appendChild(head);

    node.appendChild(unitMemberRow(u.id));

    var kids = unitChildren(u.id, area);
    if(kids.length){
      var kidsBox = document.createElement("div"); kidsBox.className = "unit-kids";
      kids.forEach(function(c){ kidsBox.appendChild(unitNode(c, area)); });
      node.appendChild(kidsBox);
    }
    return node;
  }

  function renderAcl(){
    var box = $("acl");
    if(!box) return;
    box.innerHTML = "";
    if(!isOwner()){
      var g0 = document.createElement("p");
      g0.className = "sub";
      g0.textContent = "ویرایش چارت سازمانی فقط به دست مالک انجام می‌شود.";
      box.appendChild(g0);
      return;
    }
    var areaNames = (cats.areas || []).map(function(a){ return a.name; });
    if(!areaNames.length){
      var s0 = document.createElement("p"); s0.className = "sub";
      s0.textContent = "هنوز حوزه‌ای ندارید. ابتدا در «⚙ ویرایش دسته‌ها» حوزه بسازید.";
      box.appendChild(s0); return;
    }

    areaNames.forEach(function(area){
      var block = document.createElement("div");
      block.className = "aclblock";
      tint(block, area);

      var head = document.createElement("div"); head.className = "row";
      var nm = document.createElement("strong"); nm.textContent = area; nm.style.flex = "0 0 auto";
      head.appendChild(nm);
      var bAdd = document.createElement("button");
      bAdd.type = "button"; bAdd.className = "chip"; bAdd.textContent = "+ واحد";
      bAdd.addEventListener("click", function(){
        var n = prompt("نام واحدِ تازه در حوزهٔ «" + area + "»:");
        if(n && n.trim()) unitWrite("add", {area:area, name:n.trim()});
      });
      head.appendChild(bAdd);
      block.appendChild(head);

      var roots = unitChildren(null, area);
      if(!roots.length){
        var e0 = document.createElement("span");
        e0.className = "sub"; e0.textContent = "هنوز واحدی در این حوزه نیست.";
        block.appendChild(e0);
      }
      roots.forEach(function(u){ block.appendChild(unitNode(u, area)); });
      box.appendChild(block);
    });
  }

  /* تأیید دو‌مرحله‌ای روی خود دکمه — پنجرهٔ هشدار در این قالب کار نمی‌کند */
  function confirmable(btn, askLabel, onYes){
    var original = btn.textContent, armed = false, timer = null;
    btn.addEventListener("click", function(){
      if(armed){
        armed = false;
        if(timer) clearTimeout(timer);
        btn.textContent = original;
        onYes();
        return;
      }
      armed = true;
      btn.textContent = askLabel;
      timer = setTimeout(function(){ armed = false; btn.textContent = original; }, 4000);
    });
  }

  function renderCats(){
    var box = $("cats");
    box.innerHTML = "";
    (cats.areas||[]).forEach(function(a, idx){
      var block = document.createElement("div");
      block.className="areablock";
      tint(block, a.name);
      var line = document.createElement("div");
      line.className="row";
      var nameIn = document.createElement("input");
      nameIn.type="text"; nameIn.value=a.name; nameIn.className="grow";
      nameIn.setAttribute("aria-label","نام حوزه");
      nameIn.addEventListener("change", function(){
        var v = nameIn.value.trim();
        if(!v){ nameIn.value = a.name; return; }
        renameArea(idx, v);
      });
      line.appendChild(nameIn);
      [["↑",-1],["↓",1]].forEach(function(pair){
        var b = document.createElement("button");
        b.type="button"; b.textContent=pair[0];
        b.addEventListener("click", function(){ moveArea(idx, pair[1]); });
        line.appendChild(b);
      });
      var na = countInArea(a.name);
      var acnt = document.createElement("span");
      acnt.className = "cat-count";
      acnt.textContent = na ? toFa(na) + " کار" : "خالی";
      line.appendChild(acnt);
      var rm = document.createElement("button");
      rm.type="button"; rm.className="ghost danger"; rm.textContent="حذف حوزه";
      rm.title = na ? "حذف حوزه — " + toFa(na) + " کار بی‌حوزه می‌شوند" : "حذف حوزه";
      confirmable(rm, "حذف؟", function(){ removeArea(idx); });
      line.appendChild(rm);
      block.appendChild(line);

      var subs = document.createElement("div");
      subs.className="sublist";
      (a.subs||[]).forEach(function(s, si){
        var rowS = document.createElement("div");
        rowS.className = "subrow";
        tint(rowS, s);
        var dot = document.createElement("span");
        dot.className = "catdot";
        rowS.appendChild(dot);

        var subIn = document.createElement("input");
        subIn.type = "text"; subIn.value = s;
        subIn.setAttribute("aria-label","نام واحد");
        subIn.addEventListener("change", function(){
          var v = subIn.value.trim();
          if(!v){ subIn.value = s; return; }
          renameSub(idx, si, v);
        });
        rowS.appendChild(subIn);

        var n = countInSub(a.name, s);
        var cnt = document.createElement("span");
        cnt.className = "cat-count";
        cnt.textContent = n ? toFa(n) + " کار" : "خالی";
        rowS.appendChild(cnt);

        [["↑",-1],["↓",1]].forEach(function(pair){
          var b = document.createElement("button");
          b.type="button"; b.className="mini"; b.textContent=pair[0];
          b.title = pair[1] < 0 ? "بالاتر" : "پایین‌تر";
          b.addEventListener("click", function(){ moveSub(idx, si, pair[1]); });
          rowS.appendChild(b);
        });
        var x = document.createElement("button");
        x.type="button"; x.className="ghost danger mini"; x.textContent="حذف";
        x.title = n ? "حذف واحد — " + toFa(n) + " کار بی‌واحد می‌شوند" : "حذف واحد";
        confirmable(x, "حذف؟", function(){ removeSub(idx, si); });
        rowS.appendChild(x);
        subs.appendChild(rowS);
      });
      block.appendChild(subs);

      var f = document.createElement("form");
      f.className="row"; f.style.marginTop="8px";
      var w = document.createElement("div"); w.className="grow";
      var ns = document.createElement("input");
      ns.type="text"; ns.placeholder="واحد تازه…"; ns.setAttribute("aria-label","واحد تازه");
      w.appendChild(ns);
      var b2 = document.createElement("button"); b2.type="submit"; b2.textContent="افزودن";
      f.appendChild(w); f.appendChild(b2);
      f.addEventListener("submit", function(ev){
        ev.preventDefault();
        var v = ns.value.trim(); if(!v) return;
        ns.value=""; addSub(idx, v);
      });
      block.appendChild(f);
      box.appendChild(block);
    });
  }

  /* ============ پنجرهٔ وضعیت امروز (زنده) ============ */

  function tpRow(parent, label, count, onClick, tintName){
    var b = document.createElement("button");
    b.type = "button"; b.className = "tp-row";
    if(tintName){
      tint(b, tintName);
      var d = document.createElement("span");
      d.className = "dot";
      b.appendChild(d);
    }
    var t = document.createElement("span");
    t.className = "t2"; t.textContent = label;
    b.appendChild(t);
    if(count !== null && count !== undefined){
      var n = document.createElement("span");
      n.className = "n"; n.textContent = toFa(count);
      b.appendChild(n);
    }
    b.addEventListener("click", onClick);
    if(parent.className === "tp-sect") b.classList.add("tp-opt");
    parent.appendChild(b);
    return b;
  }
  function tpSection(parent, title, count){
    var s = document.createElement("div");
    s.className = "tp-sect";
    var h = document.createElement("h3");
    h.textContent = (count === undefined || count === null)
      ? title : (title + " (" + toFa(count) + ")");
    s.appendChild(h);
    parent.appendChild(s);
    return s;
  }

  /* پنجره نباید اسکرول بخورد: سطرهای اضافی از ته حذف می‌شوند تا جا شود */
  function fitToday(){
    var box = $("today");
    if(!box || box.hidden) return;
    if(box.scrollHeight <= box.clientHeight + 1) return;
    var guard = 300;
    while(box.scrollHeight > box.clientHeight + 1 && guard-- > 0){
      var opts = box.querySelectorAll(".tp-opt");
      if(!opts.length) break;
      var last = opts[opts.length - 1];
      var sect = last.parentNode;
      sect.removeChild(last);
      if(sect.className === "tp-sect" && !sect.querySelector(".tp-row,.tp-bar,.tp-empty")){
        if(sect.parentNode) sect.parentNode.removeChild(sect);
      }
    }
  }

  function renderToday(){
    var box = $("today");
    if(!box) return;
    if(panelHidden){ box.hidden = true; return; }
    box.hidden = false;
    box.innerHTML = "";

    var open = tasks.filter(function(t){ return t.status !== "done"; });
    var today = todayISO();
    var dueToday = open.filter(function(t){ return t.due && daysLeft(t.due) === 0; });
    var overdue  = open.filter(function(t){ var d = daysLeft(t.due); return d !== null && d < 0; });
    var remToday = open.filter(remindDue);
    var doneToday = tasks.filter(function(t){ return t.status === "done" && t.doneAt === today; });
    var waiting = open.filter(function(t){ return t.progress === "منتظر بررسی"; });
    var doing   = open.filter(function(t){ return t.progress === "در حال انجام" || t.progress === "تأیید"; });
    var notYet  = open.filter(function(t){ return t.progress === "شروع‌نشده"; });
    var soon = open.filter(function(t){ var d = daysLeft(t.due); return d !== null && d > 0 && d <= 7; });

    var head = document.createElement("div");
    head.className = "tp-h";
    var h2 = document.createElement("h2");
    h2.textContent = "وضعیت امروز";
    var dt = document.createElement("span");
    dt.className = "tp-date";
    dt.textContent = fmtDate(today);
    head.appendChild(h2); head.appendChild(dt);
    box.appendChild(head);

    var tiles = document.createElement("div");
    tiles.className = "tp-tiles";
    [[open.length,"فعال",""],[dueToday.length,"مهلت امروز","warn"],
     [overdue.length,"عقب‌افتاده","crit"],[doneToday.length,"انجام امروز","ok"],
     [fmtW(sumLeft(open)),"حجم مانده",""],
     [fmtW(sumLeft(dueToday.concat(overdue))),"ماندهٔ امروز","warn"]].forEach(function(p){
      var d = document.createElement("div");
      d.className = "tp-tile" + (p[2] ? " " + p[2] : "");
      var b = document.createElement("b");
      b.textContent = typeof p[0] === "number" ? toFa(p[0]) : String(p[0]);
      var s = document.createElement("span"); s.textContent = p[1];
      d.appendChild(b); d.appendChild(s);
      tiles.appendChild(d);
    });
    box.appendChild(tiles);

    /* پیشرفت کارهای باز */
    var ps = tpSection(box, "پیشرفت کارهای باز");
    var total = Math.max(open.length, 1);
    var bar = document.createElement("div");
    bar.className = "tp-bar";
    [[doing.length,"var(--accent)"],[waiting.length,"var(--warn)"],[notYet.length,"var(--line)"]].forEach(function(p){
      if(!p[0]) return;
      var i = document.createElement("i");
      i.style.width = (p[0]/total*100) + "%";
      i.style.background = p[1];
      bar.appendChild(i);
    });
    ps.appendChild(bar);
    var lg = document.createElement("div");
    lg.className = "tp-legend";
    [["در حال انجام/تأیید",doing.length,"var(--accent)"],["منتظر بررسی",waiting.length,"var(--warn)"],["شروع‌نشده",notYet.length,"var(--line)"]]
      .forEach(function(p){
        var s = document.createElement("span");
        var i = document.createElement("i"); i.style.background = p[2];
        s.appendChild(i);
        s.appendChild(document.createTextNode(p[0] + " " + toFa(p[1])));
        lg.appendChild(s);
      });
    ps.appendChild(lg);

    function taskList(sect, items, max){
      if(!items.length){
        var e = document.createElement("div");
        e.className = "tp-empty"; e.textContent = "موردی نیست.";
        sect.appendChild(e);
        return;
      }
      items.slice().sort(sortTasks).slice(0, max).forEach(function(t){
        var lbl = t.title;
        var d = daysLeft(t.due);
        if(d !== null && d < 0) lbl += " · " + toFa(Math.abs(d)) + " روز گذشته";
        else if(d !== null && d > 0) lbl += " · " + toFa(d) + " روز";
        tpRow(sect, lbl, null, function(){
          filter.q = ""; $("x-search").value = "";
          openEdit(t);
        }, t.sub || t.area);
      });
      if(items.length > max){
        var m = document.createElement("div");
        m.className = "tp-empty tp-opt";
        m.textContent = "و " + toFa(items.length - max) + " مورد دیگر";
        sect.appendChild(m);
      }
    }

    var plan = rankedToday();
    if(plan.length){
      var sp = tpSection(box, "برنامهٔ امروز", plan.length);
      plan.slice(0, 8).forEach(function(t){
        tpRow(sp, toFa(rankOf(t)) + ". " + t.title, null, function(){
          filter.q = ""; $("x-search").value = "";
          openEdit(t);
        }, t.sub || t.area);
      });
      if(plan.length > 8){
        var mm = document.createElement("div");
        mm.className = "tp-empty tp-opt";
        mm.textContent = "و " + toFa(plan.length - 8) + " مورد دیگر";
        sp.appendChild(mm);
      }
    }
    if(overdue.length) taskList(tpSection(box, "عقب‌افتاده", overdue.length), overdue, 5);
    if(dueToday.length || remToday.length){
      var s1 = tpSection(box, "امروز");
      var merged = dueToday.slice();
      remToday.forEach(function(t){ if(merged.indexOf(t) < 0) merged.push(t); });
      s1.firstChild.textContent = "امروز (" + toFa(merged.length) + ")";
      taskList(s1, merged, 6);
    }
    if(soon.length) taskList(tpSection(box, "هفت روز آینده", soon.length), soon, 5);

    if(waiting.length){
      var s2 = tpSection(box, "منتظر بررسی", waiting.length);
      var byPerson = {};
      waiting.forEach(function(t){ var k = t.person || "بی‌نام"; byPerson[k] = (byPerson[k]||0)+1; });
      Object.keys(byPerson).sort(function(a,b){ return byPerson[b]-byPerson[a]; }).slice(0,6).forEach(function(p){
        tpRow(s2, p, byPerson[p], function(){
          filter.prog = "منتظر بررسی"; if($("x-prog")) $("x-prog").value = "منتظر بررسی";
          if(p !== "بی‌نام"){ filter.person = p; }
          renderTabs(); renderList(); renderToday();
        });
      });
    }

    var s3 = tpSection(box, "به تفکیک حوزه");
    var order = areaNames(), groups = {};
    open.forEach(function(t){ var k = t.area || "بدون حوزه"; groups[k] = (groups[k]||0)+1; });
    var keys = Object.keys(groups).sort(function(a,b){
      var ia = order.indexOf(a), ib = order.indexOf(b);
      if(ia < 0) ia = 99; if(ib < 0) ib = 99;
      return ia - ib || a.localeCompare(b,"fa");
    });
    if(!keys.length){
      var e2 = document.createElement("div");
      e2.className = "tp-empty"; e2.textContent = "کار بازی نیست.";
      s3.appendChild(e2);
    }
    keys.forEach(function(k){
      tpRow(s3, k, groups[k], function(){
        filter.area = k; filter.sub = "all";
        renderTabs(); renderList(); renderToday();
      }, k);
    });

    var foot = document.createElement("div");
    foot.className = "tp-live";
    foot.style.marginTop = "8px";
    foot.textContent = "زنده — با هر تغییر به‌روز می‌شود";
    box.appendChild(foot);

    fitToday();
  }

  /* ===== گزینه‌های ویرایش‌پذیر (enum از DB) ===== */
  function optAll(k){ return OPTIONS[k] || []; }
  function optActive(k){ return optAll(k).filter(function(o){ return o.active; }); }
  function optValues(k){ return optActive(k).map(function(o){ return o.value; }); }
  function syncOptions(){
    var st = optValues("task.stage"); if(st.length) PROGS = st;
    var pr = optValues("task.priority"); if(pr.length) PRIOS = pr;
    var sz = optActive("task.size");
    if(sz.length){
      SIZES = sz.map(function(o){ return [o.value, (o.weight != null ? o.weight : 3)]; });
      SIZE_NAMES = SIZES.map(function(s){ return s[0]; });
    }
    var done = optActive("task.stage").filter(function(o){ return o.flag === "done"; })[0];
    DONE_STAGE = done ? done.value : (PROGS.length ? PROGS[PROGS.length - 1] : "انجام‌شده");
    fillOptionSelects();
  }
  function fillOptionSelects(){
    var mk = function(k){ return optActive(k).map(function(o){ return {v:o.value, l:o.label || o.value}; }); };
    var a = $("f-prio"); if(a){ var p = mk("task.priority"); if(p.length) fillPairs(a, p, a.value); }
    var s = $("f-size"); if(s){ var z = mk("task.size");     if(z.length) fillPairs(s, z, s.value); }
    var g = $("f-prog"); if(g){ var t = mk("task.stage");    if(t.length) fillPairs(g, t, g.value); }
  }
  function optWrite(op, setKey, data){
    return db.batch([{op:op, path:"options/" + setKey, data:data || {}}]).then(function(){
      if(!$("optspanel").hidden) renderOpts();
    }, onWriteError);
  }
  var OPT_SETS = [
    ["task.stage",    "مرحله‌ها", {done:true}],
    ["task.priority", "اولویت",   {color:true}],
    ["task.size",     "حجم کار",  {weight:true}],
    ["label",         "برچسب‌ها", {color:true}]
  ];
  function renderOpts(){
    var box = $("opts"); if(!box) return;
    box.innerHTML = "";
    OPT_SETS.forEach(function(cfg){
      var setKey = cfg[0], title = cfg[1], feat = cfg[2];
      var list = optAll(setKey);
      var sect = document.createElement("div"); sect.className = "optset";
      var h = document.createElement("h4"); h.className = "sect"; h.textContent = title;
      sect.appendChild(h);
      list.forEach(function(o, idx){
        var row = document.createElement("div"); row.className = "optrow row";
        var name = document.createElement("input");
        name.type = "text"; name.value = o.label || o.value; name.className = "w150";
        name.addEventListener("change", function(){
          var t = name.value.trim();
          if(t && t !== o.value) optWrite("update", setKey, {id:o.id, value:t, label:t});
        });
        row.appendChild(name);
        if(feat.color){
          var col = document.createElement("input"); col.type = "color"; col.value = o.color || "#888888";
          col.addEventListener("change", function(){ optWrite("update", setKey, {id:o.id, color:col.value}); });
          row.appendChild(col);
        }
        if(feat.weight){
          var w = document.createElement("input"); w.type = "number"; w.min = "1"; w.className = "w120";
          w.value = (o.weight != null ? o.weight : ""); w.placeholder = "وزن";
          w.addEventListener("change", function(){ optWrite("update", setKey, {id:o.id, weight:w.value}); });
          row.appendChild(w);
        }
        if(feat.done){
          var dl = document.createElement("label"); dl.className = "mini";
          var dr = document.createElement("input"); dr.type = "radio"; dr.name = "donestage";
          dr.checked = (o.flag === "done");
          dr.addEventListener("change", function(){ if(dr.checked) optWrite("update", setKey, {id:o.id, flag:"done"}); });
          dl.appendChild(dr); dl.appendChild(document.createTextNode(" پایانی"));
          row.appendChild(dl);
        }
        var al = document.createElement("label"); al.className = "mini";
        var ac = document.createElement("input"); ac.type = "checkbox"; ac.checked = !!o.active;
        ac.addEventListener("change", function(){ optWrite("update", setKey, {id:o.id, active:ac.checked}); });
        al.appendChild(ac); al.appendChild(document.createTextNode(" فعال"));
        row.appendChild(al);
        var up = document.createElement("button"); up.type = "button"; up.className = "mini";
        up.textContent = "↑"; up.disabled = (idx === 0);
        up.addEventListener("click", function(){
          var ids = list.map(function(x){ return x.id; });
          ids.splice(idx, 1); ids.splice(idx - 1, 0, o.id);
          optWrite("reorder", setKey, {ids:ids});
        });
        var dn = document.createElement("button"); dn.type = "button"; dn.className = "mini";
        dn.textContent = "↓"; dn.disabled = (idx === list.length - 1);
        dn.addEventListener("click", function(){
          var ids = list.map(function(x){ return x.id; });
          ids.splice(idx, 1); ids.splice(idx + 1, 0, o.id);
          optWrite("reorder", setKey, {ids:ids});
        });
        row.appendChild(up); row.appendChild(dn);
        var del = document.createElement("button"); del.type = "button"; del.className = "mini";
        del.textContent = "✕"; del.title = "حذف";
        del.addEventListener("click", function(){
          if(confirm("حذف «" + (o.label || o.value) + "»؟")) optWrite("delete", setKey, {id:o.id});
        });
        row.appendChild(del);
        sect.appendChild(row);
      });
      var addRow = document.createElement("div"); addRow.className = "optrow row";
      var ni = document.createElement("input"); ni.type = "text"; ni.className = "w150"; ni.placeholder = "افزودن…";
      var ab = document.createElement("button"); ab.type = "button"; ab.textContent = "افزودن";
      var addFn = function(){ var t = ni.value.trim(); if(t){ optWrite("add", setKey, {value:t, label:t}); ni.value = ""; } };
      ab.addEventListener("click", addFn);
      ni.addEventListener("keydown", function(e){ if(e.key === "Enter"){ e.preventDefault(); addFn(); } });
      addRow.appendChild(ni); addRow.appendChild(ab);
      sect.appendChild(addRow);
      box.appendChild(sect);
    });
  }

  /* ---- رجیسترِ پروژه/کلیدواژه (نوع keyword) ---- */
  var KW_STATUS = ["در حال اجرا", "مستمر", "بسته‌شده"];
  var KW_SALES  = ["هیچ‌کدام", "فاکتور", "قرارداد"];
  function kwWrite(op, data){
    return db.batch([{op:op, path:"keyword/" + (data && data.id ? data.id : ""), data:data || {}}])
      .then(function(){
        if(!$("kwpanel").hidden) renderKeywords();
        if(document.body.classList.contains("view-projects")) renderProjectsModule();
      }, onWriteError);
  }
  function renderKeywords(){
    var box = $("kwlist"); if(!box) return;
    box.innerHTML = "";
    if(!KEYWORDS.length){
      var em = document.createElement("p"); em.className = "sub";
      em.textContent = "هنوز پروژه‌ای تعریف نشده. از فرمِ پایین اضافه کنید.";
      box.appendChild(em);
    }
    KEYWORDS.slice().sort(function(a,b){ return (a.fa||"").localeCompare(b.fa||"","fa"); })
      .forEach(function(k){
        var row = document.createElement("div"); row.className = "optrow row";
        var fa = document.createElement("input");
        fa.type = "text"; fa.value = k.fa || ""; fa.className = "w200"; fa.title = "کلیدواژهٔ فارسی";
        fa.addEventListener("change", function(){
          var v = fa.value.trim();
          if(v && v !== k.fa) kwWrite("update", {id:k.id, fa:v});
          else fa.value = k.fa || "";
        });
        row.appendChild(fa);
        var stsel = document.createElement("select"); stsel.title = "وضعیت";
        KW_STATUS.forEach(function(s){ var o=document.createElement("option"); o.value=s; o.textContent=s; stsel.appendChild(o); });
        stsel.value = KW_STATUS.indexOf(k.status) >= 0 ? k.status : "در حال اجرا";
        stsel.addEventListener("change", function(){ kwWrite("update", {id:k.id, status:stsel.value}); });
        row.appendChild(stsel);
        var slsel = document.createElement("select"); slsel.title = "برچسب فروش";
        KW_SALES.forEach(function(s){ var o=document.createElement("option"); o.value=s; o.textContent=s; slsel.appendChild(o); });
        slsel.value = KW_SALES.indexOf(k.salesTag) >= 0 ? k.salesTag : "هیچ‌کدام";
        slsel.addEventListener("change", function(){ kwWrite("update", {id:k.id, salesTag:slsel.value}); });
        row.appendChild(slsel);
        var il = document.createElement("label"); il.className = "mini";
        var ic = document.createElement("input"); ic.type = "checkbox"; ic.checked = (k.internal === 1);
        ic.addEventListener("change", function(){ kwWrite("update", {id:k.id, internal: ic.checked ? 1 : 0}); });
        il.appendChild(ic); il.appendChild(document.createTextNode(" داخلی"));
        row.appendChild(il);
        var cnt = document.createElement("span"); cnt.className = "mini";
        cnt.textContent = toFa(k.taskCount || 0) + " کار";
        row.appendChild(cnt);
        var del = document.createElement("button"); del.type = "button"; del.className = "mini";
        del.textContent = "✕"; del.title = "حذف از فهرست";
        del.addEventListener("click", function(){
          if(confirm("حذفِ پروژهٔ «" + (k.fa || "") + "»؟ (کارهای متصل متنشان را نگه می‌دارند)"))
            kwWrite("delete", {id:k.id});
        });
        row.appendChild(del);
        box.appendChild(row);
      });
    renderKwAdd();
  }
  function renderKwAdd(){
    var box = $("kwadd"); if(!box) return;
    box.innerHTML = "";
    var h = document.createElement("h4"); h.className = "sect"; h.textContent = "افزودن پروژه";
    box.appendChild(h);
    var row = document.createElement("div"); row.className = "optrow row";
    function mk(ph, w){ var i=document.createElement("input"); i.type="text"; i.placeholder=ph; i.className=w||"w120"; return i; }
    var o = mk("صاحب‌موضوع", "w150"), tp = mk("موضوع", "w150"), rn = mk("شمارهٔ‌تکرار", "w120");
    row.appendChild(o); row.appendChild(document.createTextNode(" - "));
    row.appendChild(tp); row.appendChild(document.createTextNode(" - "));
    row.appendChild(rn);
    var ab = document.createElement("button"); ab.type = "button"; ab.textContent = "افزودن";
    ab.addEventListener("click", function(){
      var d = {ownerSubject:o.value.trim(), topic:tp.value.trim(), repeatNo:rn.value.trim(),
               status:"در حال اجرا"};
      if(!(d.ownerSubject || d.topic || d.repeatNo)){ note("دست‌کم یک بخش لازم است.", true); return; }
      kwWrite("add", d).then(function(){ o.value=""; tp.value=""; rn.value=""; });
    });
    row.appendChild(ab);
    box.appendChild(row);
  }

  /* ---------- دفترچهٔ اشخاص (نوع person) ---------- */
  var PERSON_KINDS = ["حقیقی", "حقوقی"];
  function pOpts(setKey, fallback){
    var arr = (OPTIONS && OPTIONS[setKey]) || [];
    var vals = arr.filter(function(o){ return o.active; }).map(function(o){ return o.value; });
    return vals.length ? vals : (fallback || []);
  }
  function orgChoices(){
    return PERSONS.filter(function(p){ return p.kind === "حقوقی"; });
  }
  function personWrite(op, data){
    return db.batch([{op:op, path:"person/" + (data && data.id ? data.id : ""), data:data || {}}])
      .then(function(){
        if(!$("personspanel").hidden) renderPersons();
        if(document.body.classList.contains("view-persons")){ pmState.editing = false; renderPersonsModule(); }
      }, onWriteError);
  }
  function mkInput(ph, val, cls){
    var i = document.createElement("input"); i.type = "text";
    i.placeholder = ph || ""; i.value = val || ""; i.className = cls || "w150"; return i;
  }
  function mkSelect(vals, val, title){
    var s = document.createElement("select"); if(title) s.title = title;
    vals.forEach(function(v){ var o=document.createElement("option"); o.value=v; o.textContent=v; s.appendChild(o); });
    if(val != null && vals.indexOf(val) >= 0) s.value = val;
    return s;
  }
  function renderPersons(){
    var box = $("personlist"); if(!box) return;
    box.innerHTML = "";
    if(!PERSONS.length){
      var em = document.createElement("p"); em.className = "sub";
      em.textContent = "هنوز شخصی ثبت نشده. از دکمهٔ «افزودن شخص» استفاده کنید.";
      box.appendChild(em);
    }
    PERSONS.slice().sort(function(a,b){ return (a.displayName||"").localeCompare(b.displayName||"","fa"); })
      .forEach(function(p){
        var row = document.createElement("div"); row.className = "optrow row";
        var nm = document.createElement("b"); nm.textContent = p.displayName || "(بی‌نام)";
        nm.className = "w200"; row.appendChild(nm);
        var kb = document.createElement("span"); kb.className = "mini";
        kb.textContent = p.kind || "حقیقی"; row.appendChild(kb);
        var code = document.createElement("span"); code.className = "mini"; code.textContent = toFa(p.id || "");
        row.appendChild(code);
        var prim = (p.contacts || []).filter(function(c){ return c.isPrimary; })[0] || (p.contacts || [])[0];
        if(prim){ var ct = document.createElement("span"); ct.className = "mini"; ct.textContent = (prim.kind||"") + ": " + fmtContactVal(prim.value||""); row.appendChild(ct); }
        if((p.orgLinks||[]).length){ var og = document.createElement("span"); og.className="mini"; og.textContent = toFa((p.orgLinks||[]).length) + " سازمان"; row.appendChild(og); }
        var ed = document.createElement("button"); ed.type="button"; ed.className="mini"; ed.textContent="ویرایش";
        ed.addEventListener("click", function(){ renderPersonEditor(p); });
        row.appendChild(ed);
        var del = document.createElement("button"); del.type="button"; del.className="mini"; del.textContent="✕"; del.title="حذف از فهرست";
        del.addEventListener("click", function(){
          if(confirm("حذفِ «" + (p.displayName||"") + "» از دفترچه؟")) personWrite("delete", {id:p.id});
        });
        row.appendChild(del);
        box.appendChild(row);
      });
    renderPersonEditor(null);
  }
  function renderPersonEditor(p, boxArg, onCancel){
    var box = boxArg || $("personadd"); if(!box) return;
    box.innerHTML = "";
    var editing = !!p;
    var h = document.createElement("h4"); h.className = "sect";
    h.textContent = editing ? ("ویرایشِ " + (p.displayName || "")) : "افزودن شخص";
    box.appendChild(h);

    var kindSel = mkSelect(PERSON_KINDS, (p && p.kind) || "حقیقی", "ماهیت");
    var r1 = document.createElement("div"); r1.className = "optrow row";
    r1.appendChild(document.createTextNode("ماهیت: ")); r1.appendChild(kindSel);
    box.appendChild(r1);

    var prefSel = mkSelect(pOpts("person.prefix", ["آقای","خانم"]), (p && p.prefix) || "", "پیش‌اسم");
    var first = mkInput("نام", p && p.firstName, "w150");
    var last  = mkInput("نام خانوادگی / نام سازمان", p && p.lastName, "w200");
    var father= mkInput("نام پدر", p && p.fatherName, "w120");
    var nat   = mkInput("کد ملی / شناسه", p && (p.nationalCode || p.orgNationalId), "w150");
    var r2 = document.createElement("div"); r2.className = "optrow row";
    [prefSel, first, last, father, nat].forEach(function(e){ r2.appendChild(e); });
    box.appendChild(r2);

    // تماس‌ها
    var ch = document.createElement("div"); ch.className="sub"; ch.textContent="راه‌های ارتباطی:"; box.appendChild(ch);
    var cwrap = document.createElement("div"); box.appendChild(cwrap);
    var contacts = (p && p.contacts ? p.contacts.slice() : []).map(function(c){ return {kind:c.kind, value:c.value, isPrimary:c.isPrimary}; });
    function drawContacts(){
      cwrap.innerHTML = "";
      contacts.forEach(function(c, idx){
        var cr = document.createElement("div"); cr.className="optrow row";
        var ks = mkSelect(pOpts("person.contact_kind", ["موبایل","ایمیل"]), c.kind || "موبایل", "نوع");
        ks.addEventListener("change", function(){ c.kind = ks.value; });
        var vi = mkInput("مقدار", c.value, "w200");
        vi.addEventListener("input", function(){ c.value = vi.value; });
        var pl = document.createElement("label"); pl.className="mini";
        var pc = document.createElement("input"); pc.type="checkbox"; pc.checked = !!c.isPrimary;
        pc.addEventListener("change", function(){ c.isPrimary = pc.checked; });
        pl.appendChild(pc); pl.appendChild(document.createTextNode(" اصلی"));
        var rm = document.createElement("button"); rm.type="button"; rm.className="mini"; rm.textContent="✕";
        rm.addEventListener("click", function(){ contacts.splice(idx,1); drawContacts(); });
        [ks, vi, pl, rm].forEach(function(e){ cr.appendChild(e); });
        cwrap.appendChild(cr);
      });
      var addc = document.createElement("button"); addc.type="button"; addc.className="mini"; addc.textContent="+ تماس";
      addc.addEventListener("click", function(){ contacts.push({kind:"موبایل", value:"", isPrimary:false}); drawContacts(); });
      cwrap.appendChild(addc);
    }
    drawContacts();

    // رابطه‌های سازمانی (+نقش)
    var oh = document.createElement("div"); oh.className="sub"; oh.textContent="سازمان‌ها و نقش‌ها:"; box.appendChild(oh);
    var owrap = document.createElement("div"); box.appendChild(owrap);
    var links = (p && p.orgLinks ? p.orgLinks.slice() : []).map(function(l){ return {orgId:l.orgId, post:l.post, roles:(l.roles||[]).slice()}; });
    function drawLinks(){
      owrap.innerHTML = "";
      var orgs = orgChoices();
      links.forEach(function(l, idx){
        var lr = document.createElement("div"); lr.className="optrow row";
        var os = document.createElement("select"); os.title="سازمان";
        var ph = document.createElement("option"); ph.value=""; ph.textContent="— سازمان —"; os.appendChild(ph);
        orgs.forEach(function(o){ var op=document.createElement("option"); op.value=o.id; op.textContent=o.displayName||o.id; os.appendChild(op); });
        os.value = l.orgId || "";
        os.addEventListener("change", function(){ l.orgId = os.value; });
        var post = mkInput("پست سازمانی", l.post, "w150");
        post.addEventListener("input", function(){ l.post = post.value; });
        lr.appendChild(os); lr.appendChild(post);
        pOpts("person.role", ["مشتری","تأمین‌کننده","همکار"]).forEach(function(role){
          var rl = document.createElement("label"); rl.className="mini";
          var rc = document.createElement("input"); rc.type="checkbox"; rc.checked = l.roles.indexOf(role) >= 0;
          rc.addEventListener("change", function(){
            var i = l.roles.indexOf(role);
            if(rc.checked && i < 0) l.roles.push(role);
            else if(!rc.checked && i >= 0) l.roles.splice(i,1);
          });
          rl.appendChild(rc); rl.appendChild(document.createTextNode(" " + role));
          lr.appendChild(rl);
        });
        var rm = document.createElement("button"); rm.type="button"; rm.className="mini"; rm.textContent="✕ سازمان";
        rm.addEventListener("click", function(){ links.splice(idx,1); drawLinks(); });
        lr.appendChild(rm);
        owrap.appendChild(lr);
      });
      var addo = document.createElement("button"); addo.type="button"; addo.className="mini"; addo.textContent="+ سازمان";
      addo.addEventListener("click", function(){ links.push({orgId:"", post:"", roles:[]}); drawLinks(); });
      owrap.appendChild(addo);
    }
    drawLinks();

    // ذخیره / انصراف
    var note4 = mkInput("توضیحات", p && p.note, "w300");
    box.appendChild(note4);
    var bar = document.createElement("div"); bar.className="optrow row"; bar.style.marginTop="8px";
    var save = document.createElement("button"); save.type="button"; save.textContent = editing ? "ذخیره" : "افزودن";
    save.addEventListener("click", function(){
      var d = {
        kind: kindSel.value, prefix: prefSel.value, firstName: first.value.trim(),
        lastName: last.value.trim(), fatherName: father.value.trim(),
        note: note4.value.trim(),
        contacts: contacts.filter(function(c){ return (c.value||"").trim(); }),
        orgLinks: links.filter(function(l){ return l.orgId; })
      };
      if(kindSel.value === "حقوقی") d.orgNationalId = nat.value.trim();
      else d.nationalCode = nat.value.trim();
      if(!(d.firstName || d.lastName)){ note("نام لازم است.", true); return; }
      if(editing){ d.id = p.id; personWrite("update", d); }
      else personWrite("add", d).then(function(){ renderPersonEditor(null); });
    });
    bar.appendChild(save);
    if(editing || onCancel){
      var cancel = document.createElement("button"); cancel.type="button"; cancel.className="mini"; cancel.textContent="انصراف";
      cancel.addEventListener("click", function(){ if(onCancel) onCancel(); else renderPersonEditor(null, boxArg); });
      bar.appendChild(cancel);
    }
    box.appendChild(bar);
  }

  /* ----- گام ۶c: ماژولِ تمام‌صفحهٔ اشخاص ----- */
  var pmState = {q:"", kind:"all", selId:null, editing:false};
  function pmEl(tag, cls, txt){
    var e = document.createElement(tag);
    if(cls) e.className = cls;
    if(txt != null) e.textContent = txt;
    return e;
  }
  function pmPersonById(id){
    for(var i=0;i<PERSONS.length;i++){ if(PERSONS[i].id === id) return PERSONS[i]; }
    return null;
  }
  function pmOrgName(orgId){
    var o = pmPersonById(orgId);
    return o ? (o.displayName || orgId) : orgId;
  }
  function pmInitials(p){
    var s = (p.displayName || p.firstName || p.lastName || "").trim();
    if(!s) return "؟";
    var parts = s.split(/\s+/);
    if(parts.length >= 2) return (parts[0].charAt(0) + "." + parts[1].charAt(0));
    return parts[0].slice(0,2);
  }
  function pmPrimary(p){
    var cs = p.contacts || [];
    return cs.filter(function(c){ return c.isPrimary; })[0] || cs[0] || null;
  }
  function fmtContactVal(v){
    v = String(v || "");
    // مقدارِ تلفن‌مانند (فقط رقم/فاصله/علائمِ تماس): فاصله‌های داخلی حذف تا برعکس نشود
    if(/^[\d\s۰-۹٠-٩()+\-]+$/.test(v)) v = v.replace(/\s+/g, "");
    return toFa(v);
  }
  function pmRoleSummary(p){
    var ls = p.orgLinks || [];
    if(!ls.length) return "— بدون سازمان";
    var l = ls[0], bits = [pmOrgName(l.orgId)];
    if(l.post) bits.push(l.post);
    else if((l.roles||[]).length) bits.push(l.roles.join("، "));
    return bits.join(" · ");
  }
  function pmFiltered(){
    var q = pmState.q.trim().toLowerCase();
    return PERSONS.filter(function(p){
      if(pmState.kind !== "all" && (p.kind||"حقیقی") !== pmState.kind) return false;
      if(!q) return true;
      var hay = [p.displayName, p.firstName, p.lastName, p.note];
      (p.contacts||[]).forEach(function(c){ hay.push(c.value); });
      (p.orgLinks||[]).forEach(function(l){ hay.push(pmOrgName(l.orgId)); hay.push(l.post); (l.roles||[]).forEach(function(r){ hay.push(r); }); });
      return hay.join(" ").toLowerCase().indexOf(q) >= 0;
    }).sort(function(a,b){ return (a.displayName||"").localeCompare(b.displayName||"","fa"); });
  }
  function renderPersonsModule(){
    var root = $("mod-persons"); if(!root) return;
    root.hidden = false;
    root.innerHTML = "";

    var head = pmEl("div","pm-head");
    var ttl = pmEl("div","pm-ttl");
    ttl.appendChild(pmEl("span",null,"اشخاص"));
    ttl.appendChild(pmEl("span","pm-count", toFa(PERSONS.length)));
    head.appendChild(ttl);
    head.appendChild(pmEl("div","sp"));
    var sw = pmEl("div","pm-search");
    sw.appendChild(pmEl("span","mg","⌕"));
    var si = document.createElement("input"); si.type="text"; si.placeholder="جست‌وجوی نام، سازمان، تلفن…"; si.value = pmState.q;
    si.addEventListener("input", function(){ pmState.q = si.value; pmRefreshList(); });
    sw.appendChild(si); head.appendChild(sw);
    var add = pmEl("button","pm-add","＋ افزودن شخص");
    add.type="button";
    add.addEventListener("click", function(){ pmState.selId=null; pmState.editing=true; pmRefreshDetail(); });
    head.appendChild(add);
    root.appendChild(head);

    var filt = pmEl("div","pm-filters");
    [["all","همه"],["حقیقی","حقیقی"],["حقوقی","حقوقی"]].forEach(function(f){
      var c = pmEl("button","pm-chip",f[1]); c.type="button";
      c.setAttribute("aria-pressed", pmState.kind===f[0] ? "true":"false");
      c.addEventListener("click", function(){ pmState.kind=f[0]; pmState.selId=null; renderPersonsModule(); });
      filt.appendChild(c);
    });
    root.appendChild(filt);

    var grid = pmEl("div","pm-grid");
    var listBox = pmEl("div","pm-list"); listBox.id="pm-listbox";
    var detBox = pmEl("div"); detBox.id="pm-detailbox";
    grid.appendChild(listBox); grid.appendChild(detBox);
    root.appendChild(grid);

    pmRefreshList();
    pmRefreshDetail();
  }
  function pmRefreshList(){
    var box = $("pm-listbox"); if(!box) return;
    box.innerHTML = "";
    var rows = pmFiltered();
    if(!rows.length){ box.appendChild(pmEl("p","pm-empty","موردی یافت نشد.")); return; }
    if(pmState.selId && !pmPersonById(pmState.selId)) pmState.selId = null;
    rows.forEach(function(p){
      var row = pmEl("button","pm-row"); row.type="button";
      row.setAttribute("aria-selected", pmState.selId===p.id ? "true":"false");
      row.appendChild(pmEl("span","pm-ava", pmInitials(p)));
      var main = pmEl("div","pm-main");
      var nm = pmEl("div","pm-name", p.displayName || "(بی‌نام)");
      if((p.kind||"حقیقی")==="حقوقی") nm.appendChild(pmEl("span","pm-tag","حقوقی"));
      main.appendChild(nm);
      main.appendChild(pmEl("p","pm-sub", pmRoleSummary(p)));
      row.appendChild(main);
      var prim = pmPrimary(p);
      var meta = pmEl("span","pm-meta", prim ? fmtContactVal(prim.value||"") : "—"); meta.dir = "ltr";
      row.appendChild(meta);
      row.addEventListener("click", function(){ pmState.selId=p.id; pmState.editing=false; pmRefreshList(); pmRefreshDetail(); });
      box.appendChild(row);
    });
  }
  function pmRefreshDetail(){
    var box = $("pm-detailbox"); if(!box) return;
    box.innerHTML = "";
    if(pmState.editing){
      var card0 = pmEl("div","pm-detail");
      renderPersonEditor(pmState.selId ? pmPersonById(pmState.selId) : null, card0,
        function(){ pmState.editing=false; pmRefreshDetail(); });
      box.appendChild(card0);
      return;
    }
    if(!pmState.selId){
      box.appendChild(pmEl("div","pm-empty","یک شخص را از فهرست انتخاب کنید، یا «افزودن شخص» را بزنید."));
      return;
    }
    var p = pmPersonById(pmState.selId);
    if(!p){ box.appendChild(pmEl("div","pm-empty","این شخص دیگر در فهرست نیست.")); return; }

    var card = pmEl("div","pm-detail");
    var dh = pmEl("div","pm-dhead");
    dh.appendChild(pmEl("span","pm-ava", pmInitials(p)));
    var dinfo = pmEl("div"); dinfo.style.flex="1";
    var dn = pmEl("div","pm-dname", p.displayName || "(بی‌نام)");
    dn.appendChild(pmEl("span","pm-tag", p.kind||"حقیقی"));
    dinfo.appendChild(dn);
    var codeTxt = ((p.kind==="حقوقی") ? ("شناسهٔ ملی " + toFa(p.orgNationalId||"—")) : ("کد ملی " + toFa(p.nationalCode||"—")))
                 + " · شناسهٔ شخص " + toFa(p.id||"");
    dinfo.appendChild(pmEl("div","pm-dcodes", codeTxt));
    dh.appendChild(dinfo);
    var edit = pmEl("button",null,"✎ ویرایش"); edit.type="button";
    edit.addEventListener("click", function(){ pmState.editing=true; pmRefreshDetail(); });
    dh.appendChild(edit);
    card.appendChild(dh);

    var cs = p.contacts || [];
    card.appendChild(pmEl("div","pm-sec","راه‌های ارتباطی"));
    if(cs.length){
      var tab = pmEl("table","pm-ctab");
      cs.forEach(function(c){
        var tr = document.createElement("tr");
        var kd = c.kind || "تماس"; if(c.isPrimary) kd += " (اصلی)";
        tr.appendChild(pmEl("td","k", kd));
        var vtd = pmEl("td","v", fmtContactVal(c.value||"")); vtd.dir = "ltr";
        tr.appendChild(vtd);
        tab.appendChild(tr);
      });
      card.appendChild(tab);
    } else card.appendChild(pmEl("p","pm-note","—"));

    var ls = p.orgLinks || [];
    card.appendChild(pmEl("div","pm-sec","سازمان‌ها و نقش‌ها"));
    if(ls.length){
      ls.forEach(function(l){
        var o = pmEl("div","pm-org");
        var nm = pmEl("span",null, pmOrgName(l.orgId));
        o.appendChild(nm);
        var rtxt = l.post || (l.roles||[]).join("، ");
        if(rtxt) o.appendChild(pmEl("span","role", rtxt));
        card.appendChild(o);
      });
    } else card.appendChild(pmEl("p","pm-note","—"));

    if((p.note||"").trim()){
      card.appendChild(pmEl("div","pm-sec","توضیحات"));
      card.appendChild(pmEl("div","pm-note", p.note));
    }
    box.appendChild(card);
  }

  /* ----- گام ۶c: ماژولِ تمام‌صفحهٔ پروژه‌ها (نوع keyword) ----- */
  var pjState = {q:"", status:"all", selId:null, adding:false};
  function pjFocused(){
    var r = $("mod-projects");
    return !!(r && document.activeElement && r.contains(document.activeElement));
  }
  function pjStatusCls(s){
    if(s === "مستمر") return "cont";
    if(s === "بسته‌شده") return "closed";
    return "run";
  }
  function pjById(id){ for(var i=0;i<KEYWORDS.length;i++){ if(KEYWORDS[i].id===id) return KEYWORDS[i]; } return null; }
  function pjFiltered(){
    var q = pjState.q.trim().toLowerCase();
    return KEYWORDS.filter(function(k){
      if(pjState.status !== "all" && (k.status||"در حال اجرا") !== pjState.status) return false;
      if(!q) return true;
      return (k.fa||"").toLowerCase().indexOf(q) >= 0;
    }).sort(function(a,b){ return (a.fa||"").localeCompare(b.fa||"","fa"); });
  }
  function renderProjectsModule(){
    var root = $("mod-projects"); if(!root) return;
    root.hidden = false;
    root.innerHTML = "";

    var head = pmEl("div","pm-head");
    var ttl = pmEl("div","pm-ttl");
    ttl.appendChild(pmEl("span",null,"پروژه‌ها"));
    ttl.appendChild(pmEl("span","pm-count", toFa(KEYWORDS.length)));
    head.appendChild(ttl);
    head.appendChild(pmEl("div","sp"));
    var sw = pmEl("div","pm-search");
    sw.appendChild(pmEl("span","mg","⌕"));
    var si = document.createElement("input"); si.type="text"; si.placeholder="جست‌وجوی کلیدواژه…"; si.value = pjState.q;
    si.addEventListener("input", function(){ pjState.q = si.value; pjRefreshList(); });
    sw.appendChild(si); head.appendChild(sw);
    var add = pmEl("button","pm-add","＋ افزودن پروژه"); add.type="button";
    add.addEventListener("click", function(){ pjState.selId=null; pjState.adding=true; pjRefreshDetail(); });
    head.appendChild(add);
    root.appendChild(head);

    var filt = pmEl("div","pm-filters");
    [["all","همه"],["در حال اجرا","در حال اجرا"],["مستمر","مستمر"],["بسته‌شده","بسته‌شده"]].forEach(function(f){
      var c = pmEl("button","pm-chip",f[1]); c.type="button";
      c.setAttribute("aria-pressed", pjState.status===f[0] ? "true":"false");
      c.addEventListener("click", function(){ pjState.status=f[0]; pjState.selId=null; pjState.adding=false; renderProjectsModule(); });
      filt.appendChild(c);
    });
    root.appendChild(filt);

    var grid = pmEl("div","pm-grid");
    var listBox = pmEl("div","pm-list"); listBox.id="pj-listbox";
    var detBox = pmEl("div"); detBox.id="pj-detailbox";
    grid.appendChild(listBox); grid.appendChild(detBox);
    root.appendChild(grid);

    pjRefreshList();
    pjRefreshDetail();
  }
  function pjRefreshList(){
    var box = $("pj-listbox"); if(!box) return;
    box.innerHTML = "";
    var rows = pjFiltered();
    if(!rows.length){ box.appendChild(pmEl("p","pm-empty","موردی یافت نشد.")); return; }
    if(pjState.selId && !pjById(pjState.selId)) pjState.selId = null;
    rows.forEach(function(k){
      var row = pmEl("button","pm-row"); row.type="button";
      row.setAttribute("aria-selected", pjState.selId===k.id ? "true":"false");
      row.appendChild(pmEl("span","pm-ava","📁"));
      var main = pmEl("div","pm-main");
      main.appendChild(pmEl("div","pm-name", k.fa || "(بی‌نام)"));
      main.appendChild(pmEl("p","pm-sub", toFa(k.taskCount||0) + " کار" + (k.salesTag && k.salesTag!=="هیچ‌کدام" ? " · " + k.salesTag : "")));
      row.appendChild(main);
      row.appendChild(pmEl("span","pm-stat " + pjStatusCls(k.status), k.status || "در حال اجرا"));
      row.addEventListener("click", function(){ pjState.selId=k.id; pjState.adding=false; pjRefreshList(); pjRefreshDetail(); });
      box.appendChild(row);
    });
  }
  function pjRefreshDetail(){
    var box = $("pj-detailbox"); if(!box) return;
    box.innerHTML = "";
    if(pjState.adding){ box.appendChild(pjAddCard()); return; }
    if(!pjState.selId){ box.appendChild(pmEl("div","pm-empty","یک پروژه را انتخاب کنید، یا «افزودن پروژه» را بزنید.")); return; }
    var k = pjById(pjState.selId);
    if(!k){ box.appendChild(pmEl("div","pm-empty","این پروژه دیگر در فهرست نیست.")); return; }
    box.appendChild(pjEditCard(k));
  }
  function pjAddCard(){
    var card = pmEl("div","pm-detail");
    card.appendChild(pmEl("div","pm-dname","افزودن پروژه"));
    card.appendChild(pmEl("div","pm-sec","کلیدواژهٔ سه‌بخشی: صاحب‌موضوع - موضوع - شمارهٔ‌تکرار"));
    var o = mkInput("صاحب‌موضوع","","w300"); o.style.marginBottom="6px";
    var tp = mkInput("موضوع","","w300"); tp.style.marginBottom="6px";
    var rn = mkInput("شمارهٔ‌تکرار («صفر» = مستمر)","","w300"); rn.style.marginBottom="6px";
    card.appendChild(o); card.appendChild(tp); card.appendChild(rn);
    var bar = pmEl("div",null); bar.style.marginTop="8px";
    var save = pmEl("button","pm-add","افزودن"); save.type="button";
    save.addEventListener("click", function(){
      var d = {ownerSubject:o.value.trim(), topic:tp.value.trim(), repeatNo:rn.value.trim(), status:"در حال اجرا"};
      if(!(d.ownerSubject || d.topic || d.repeatNo)){ note("دست‌کم یک بخش لازم است.", true); return; }
      kwWrite("add", d).then(function(){ pjState.adding=false; });
    });
    bar.appendChild(save);
    var cancel = pmEl("button",null,"انصراف"); cancel.type="button"; cancel.style.marginInlineStart="8px";
    cancel.addEventListener("click", function(){ pjState.adding=false; pjRefreshDetail(); });
    bar.appendChild(cancel);
    card.appendChild(bar);
    return card;
  }
  function pjEditCard(k){
    var card = pmEl("div","pm-detail");
    var dh = pmEl("div","pm-dhead");
    dh.appendChild(pmEl("span","pm-ava","📁"));
    var dinfo = pmEl("div"); dinfo.style.flex="1";
    dinfo.appendChild(pmEl("div","pm-dname", k.fa || "(بی‌نام)"));
    dinfo.appendChild(pmEl("div","pm-dcodes", "کد " + toFa(k.id||"") + " · " + toFa(k.taskCount||0) + " کارِ متصل"));
    dh.appendChild(dinfo);
    card.appendChild(dh);

    card.appendChild(pmEl("div","pm-sec","کلیدواژه"));
    var fa = mkInput("کلیدواژه", k.fa, "w300");
    fa.addEventListener("change", function(){
      var v = fa.value.trim();
      if(v && v !== k.fa) kwWrite("update", {id:k.id, fa:v});
      else fa.value = k.fa || "";
    });
    card.appendChild(fa);

    card.appendChild(pmEl("div","pm-sec","وضعیت"));
    var stsel = mkSelect(KW_STATUS, KW_STATUS.indexOf(k.status)>=0 ? k.status : "در حال اجرا", "وضعیت");
    stsel.addEventListener("change", function(){ kwWrite("update", {id:k.id, status:stsel.value}); });
    card.appendChild(stsel);

    card.appendChild(pmEl("div","pm-sec","برچسب فروش"));
    var slsel = mkSelect(KW_SALES, KW_SALES.indexOf(k.salesTag)>=0 ? k.salesTag : "هیچ‌کدام", "برچسب فروش");
    slsel.addEventListener("change", function(){ kwWrite("update", {id:k.id, salesTag:slsel.value}); });
    card.appendChild(slsel);

    var il = pmEl("label","pm-sec"); il.style.display="flex"; il.style.alignItems="center"; il.style.gap="6px"; il.style.cursor="pointer";
    var ic = document.createElement("input"); ic.type="checkbox"; ic.checked = (k.internal === 1); ic.style.width="auto";
    ic.addEventListener("change", function(){ kwWrite("update", {id:k.id, internal: ic.checked ? 1 : 0}); });
    il.appendChild(ic); il.appendChild(document.createTextNode("پروژهٔ داخلی"));
    card.appendChild(il);

    var del = pmEl("button",null,"✕ حذف از فهرست"); del.type="button"; del.style.marginTop="14px";
    del.addEventListener("click", function(){
      if(confirm("حذفِ پروژهٔ «" + (k.fa||"") + "»؟ (کارهای متصل متنشان را نگه می‌دارند)")){
        pjState.selId=null; kwWrite("delete", {id:k.id});
      }
    });
    card.appendChild(del);
    return card;
  }

  /* ----- گام ۶c: صفحهٔ تنظیماتِ کاربری ----- */
  function renderUserModule(){
    var root = $("mod-user"); if(!root) return;
    root.hidden = false;
    // کنترل‌های زندهٔ تم/بزرگ‌نمایی/رمز را پیش از پاک‌کردنِ کارت به میزبانِ امن برگردان تا هندلرهاشان نمیرند
    var host = $("user-ctl-host");
    if(host){ ["themectl-grp","zoomctl-grp","x-setpass"].forEach(function(id){ var e=$(id); if(e) host.appendChild(e); }); }
    root.innerHTML = "";
    var head = pmEl("div","pm-head");
    var ttl = pmEl("div","pm-ttl"); ttl.appendChild(pmEl("span",null,"تنظیماتِ کاربری"));
    head.appendChild(ttl); root.appendChild(head);

    var card = pmEl("div","pm-detail"); card.style.maxWidth="520px";
    var dh = pmEl("div","pm-dhead");
    dh.appendChild(pmEl("span","pm-ava", ME.name ? pmInitials({displayName:ME.name}) : "؟"));
    var dinfo = pmEl("div"); dinfo.style.flex="1";
    dinfo.appendChild(pmEl("div","pm-dname", ME.name || "—"));
    dinfo.appendChild(pmEl("div","pm-dcodes", "نقش: " + roleFa(ME)));
    dh.appendChild(dinfo);
    card.appendChild(dh);

    // ترجیحاتِ شخصی: تم، بزرگ‌نمایی، رمز (نودهای زنده از میزبان)
    var th = $("themectl-grp");
    if(th){ card.appendChild(pmEl("div","pm-sec","تمِ ظاهری")); card.appendChild(th); }
    var zm = $("zoomctl-grp");
    if(zm){ card.appendChild(pmEl("div","pm-sec","بزرگ‌نماییِ صفحه")); card.appendChild(zm); }
    var sp = $("x-setpass");
    if(sp && !sp.hidden){ card.appendChild(pmEl("div","pm-sec","رمزِ عبور")); card.appendChild(sp); }

    card.appendChild(pmEl("div","pm-sec","دربارهٔ این نشست"));
    card.appendChild(pmEl("p","pm-note",
      "با این آی‌دی وارد شده‌اید. هویتِ هر پنجره جداست؛ برای ورود با کاربرِ دیگر، از همین پنجره خارج شوید و لینکِ شخصیِ آن کاربر را باز کنید."));

    var bar = pmEl("div",null); bar.style.marginTop="16px";
    var lo = document.createElement("a"); lo.href = "logout"; lo.textContent = "خروج از حساب";
    lo.setAttribute("style","display:inline-block;text-decoration:none;background:transparent;border:1px solid var(--crit);color:var(--crit);border-radius:8px;padding:8px 16px;font-weight:500");
    bar.appendChild(lo);
    card.appendChild(bar);
    root.appendChild(card);
  }

  function renderAll(){
    renderPickers();
    renderCounts();
    renderReminders();
    renderTabs();
    renderList();
    renderToday();
    renderCats();
    renderPeople();
    renderAcl();
  }

  /* ============ نوشتن ============ */

  function guard(){
    if(!db){ note("این صفحه الان به پایگاه داده وصل نیست، پس تغییرات ذخیره نمی‌شود. صفحه را دوباره باز کنید.", true); return false; }
    if(!writable){ note("این نمایش اجازه نوشتن ندارد.", true); return false; }
    return true;
  }
  function onWriteError(e){
    var code = e && e.code;
    if(code === "invalid_argument"){
      writable = false;
      note("اجازه نوشتن در این نمایش وجود ندارد؛ فهرست فقط خواندنی شد.", true);
      renderAll();
    } else if(code === "quota_exceeded"){
      note("ظرفیت پایگاه داده پر است. چند کار قدیمی را حذف کنید.", true);
    } else if(code === "resource_exhausted"){
      note("تعداد درخواست‌ها زیاد شد. چند لحظه صبر کنید و دوباره بزنید.", true);
    } else {
      note("ذخیره نشد. چند لحظه بعد دوباره امتحان کنید.", true);
    }
  }
  function rememberPerson(name){
    if(!name || !db) return;
    if(people.indexOf(name) >= 0) return;
    db.doc("config/people").set({names: people.concat([name])}).then(function(){}, function(){});
  }
  function addTask(data){
    if(!guard()) return;
    db.collection("tasks").add(data).then(function(){ note(""); rememberPerson(data.person); }, onWriteError);
  }
  function addSubtask(t){
    if(!guard()) return;
    var title = prompt("عنوانِ زیرتسکِ «" + (t.title || "") + "»:", "");
    if(!title || !title.trim()) return;
    addTask({
      title: title.trim(), area: t.area || "", sub: t.sub || "",
      person: t.person || "", assigner: ME.name, project: t.project || "",
      keywordId: t.keywordId || "",
      priority: "متوسط", size: "متوسط", pct: 0, progress: "شروع‌نشده",
      num: nextNum(), parentId: t.id, status: "open",
      createdAt: new Date().toISOString()
    });
  }
  function toggleTask(t, done, cb){
    if(!guard()){ cb.checked = !done; return; }
    cb.disabled = true;
    var patch = done
      ? {status:"done", progress:"انجام‌شده", doneAt: todayISO()}
      : {status:"open", progress:"در حال انجام", doneAt:{"__delete__":true}};
    db.doc("tasks/" + t.id).update(patch).then(function(){
      cb.disabled = false; note("");
      if(done && t.repeat){
        var nd = nextDue(t);
        var left = repeatLeftOf(t);
        var nextTask = {
          title:t.title, area:t.area, sub:t.sub, due:nd,
          priority:t.priority, person:t.person, project:t.project||"",
          keywordId:t.keywordId||"",
          size:sizeOf(t), pct:0, progress:"شروع‌نشده", num:nextNum(),
          repeat:t.repeat, repeatEvery:repEvery(t), repeatUnit:repUnit(t),
          repeatDays:repDays(t), repeatEnd:t.repeatEnd||"never",
          repeatCount:t.repeatCount||0,
          repeatLeft: (t.repeatEnd === "count" && left !== null) ? left - 1 : null,
          repeatUntil:t.repeatUntil||"",
          status:"open", note:t.note||"", createdAt:new Date().toISOString()
        };
        var rp2 = remindPatch(remindersOf(t));
        nextTask.reminders = rp2.reminders;
        nextTask.remindAt = rp2.remindAt;
        nextTask.remindLead = rp2.remindLead;
        db.collection("tasks").add(nextTask).then(function(){
          note("نسخه بعدی این کار برای " + fmtDate(nd) + " ساخته شد.");
        }, function(){ note("کار تیک خورد، ولی ساختن نسخه بعدی انجام نشد.", true); });
      }
    }, function(e){ cb.disabled=false; cb.checked=!done; onWriteError(e); });
  }
  function setPriority(t, value, sel){
    if(!guard()){ sel.value = t.priority || "متوسط"; return; }
    sel.disabled = true;
    db.doc("tasks/" + t.id).update({priority: value}).then(function(){
      sel.disabled = false; note("");
    }, function(e){ sel.disabled = false; sel.value = t.priority || "متوسط"; onWriteError(e); });
  }

  function setProgress(t, value, sel){
    if(!guard()){ sel.value = t.progress || "شروع‌نشده"; return; }
    sel.disabled = true;
    var patch = {progress:value, status: stageStatus(value)};
    patch.doneAt = (value === DONE_STAGE) ? todayISO() : {"__delete__":true};
    db.doc("tasks/" + t.id).update(patch).then(function(){
      sel.disabled=false; note("");
    }, function(e){ sel.disabled=false; sel.value=t.progress||"شروع‌نشده"; onWriteError(e); });
  }
  /* فقط همان یادآوری که رسیده به فردا می‌رود؛ بقیه دست نمی‌خورند */
  function snoozeTask(t, btn){
    if(!guard()) return;
    btn.disabled = true;
    var hit = dueMoment(t);
    var list = remindersOf(t);
    var moved = false;
    if(hit){
      for(var i = 0; i < list.length; i++){
        if(list[i] === hit.r || (list[i].at === hit.r.at && list[i].lead === hit.r.lead
            && list[i].time === hit.r.time)){
          list[i] = {lead: null, at: shiftDays(todayISO(), 1), time: hit.time};
          moved = true;
          break;
        }
      }
    }
    if(!moved) list = [{lead: null, at: shiftDays(todayISO(), 1), time: DEF_TIME}];
    db.doc("tasks/" + t.id).update(remindPatch(list))
      .then(function(){ note(""); }, function(e){ btn.disabled=false; onWriteError(e); });
  }
  function clearRemind(t, btn){
    if(!guard()) return;
    btn.disabled = true;
    db.doc("tasks/" + t.id).update(remindPatch([]))
      .then(function(){ note(""); }, function(e){ btn.disabled=false; onWriteError(e); });
  }
  function deleteTask(t, btn){
    if(!guard()) return;
    btn.disabled = true;
    db.doc("tasks/" + t.id).delete().then(function(){ note(""); }, function(e){ btn.disabled=false; onWriteError(e); });
  }
  function openEdit(t){
    editingId = t.id;
    draft = {
      title:t.title||"", area:t.area||"", sub:t.sub||"", due:t.due||"",
      priority: PRIOS.indexOf(t.priority)>=0 ? t.priority : "متوسط",
      person:t.person||"", project:t.project||"",
      assigner:t.assigner||"", collaborators:(t.collaborators||[]).slice(),
      isPrivate: t.isPrivate ? 1 : 0,
      reminders: remindersOf(t),
      repeatEvery: repEvery(t), repeatUnit: repUnit(t), repeatDays: repDays(t),
      repeatEnd: t.repeatEnd || "never", repeatCount: t.repeatCount || 0,
      repeatLeft: (t.repeatLeft === null || t.repeatLeft === undefined) ? null : t.repeatLeft,
      repeatUntil: t.repeatUntil || "",
      size: sizeOf(t), pct: pctOf(t),
      progress: PROGS.indexOf(t.progress) >= 0 ? t.progress : "شروع‌نشده",
      remindLead:(t.remindLead===undefined||t.remindLead===null)?"":String(t.remindLead),
      remindAt:t.remindAt||"", repeat:t.repeat||"", note:t.note||""
    };
    renderList();
    /* فرم تازه باز‌شده را در دید بیاور */
    setTimeout(function(){
      var el = listEl.querySelector(".editing-col") || listEl.querySelector(".editing");
      if(el && el.scrollIntoView) el.scrollIntoView({block:"nearest", inline:"nearest"});
    }, 0);
  }
  function saveEdit(t, btn){
    if(!guard()) return;
    var title = (draft.title||"").trim();
    if(!title){ note("عنوان کار نمی‌تواند خالی باشد.", true); return; }
    btn.disabled = true;
    var person = (draft.person||"").trim();
    var patch = {
      title:title, area:draft.area||"", sub:draft.sub||"", due:draft.due||"",
      priority:draft.priority||"متوسط", person:person,
      project: (draft.project||"").trim(),
      keywordId: keywordIdByFa(draft.project),
      size: SIZE_NAMES.indexOf(draft.size) >= 0 ? draft.size : "متوسط",
      pct: pctOf({pct: draft.pct, status: "open"}),
      repeat: draft.repeat||"", note: draft.note||"",
      repeatEvery: repEvery(draft), repeatUnit: repUnit(draft), repeatDays: repDays(draft),
      repeatEnd: draft.repeatEnd || "never",
      repeatCount: draft.repeatCount || 0,
      repeatLeft: draft.repeatEnd === "count"
        ? (draft.repeatLeft === null ? (draft.repeatCount || 0) : draft.repeatLeft)
        : null,
      repeatUntil: draft.repeatUntil || "",
      collaborators: (draft.collaborators || []),
      assigner: (draft.assigner || "").trim(),
      isPrivate: draft.isPrivate ? 1 : 0
    };
    var rp = remindPatch(draft.reminders);
    patch.reminders = rp.reminders;
    patch.remindAt = rp.remindAt;
    patch.remindLead = rp.remindLead;
    patch.progress = draft.progress || "شروع‌نشده";
    patch.status = stageStatus(patch.progress);
    if(patch.status === "done"){ if(t.status !== "done") patch.doneAt = todayISO(); }
    else patch.doneAt = {"__delete__":true};
    db.doc("tasks/" + t.id).update(patch).then(function(){
      btn.disabled=false; editingId=null; draft=null;
      note(""); rememberPerson(person); renderList();
    }, function(e){ btn.disabled=false; onWriteError(e); });
  }
  function saveCats(next){
    if(!guard()) return;
    db.doc("config/categories").set({areas:next}).then(function(){ note(""); }, onWriteError);
  }
  function saveCatsP(next){
    if(!guard()) return Promise.reject(new Error("no db"));
    return db.doc("config/categories").set({areas:next});
  }
  function cloneAreas(){ return JSON.parse(JSON.stringify(cats.areas||[])); }

  /* به‌روزرسانی پی‌درپی کارها، یکی‌یکی، با نمایش پیشرفت */
  function runSeq(items, fn, label, done){
    var i = 0;
    function step(){
      if(i >= items.length){ note(""); if(done) done(); return; }
      var it = items[i++];
      fn(it).then(function(){
        if(items.length > 3) note(label + " " + toFa(i) + " از " + toFa(items.length));
        setTimeout(step, 30);
      }, function(e){ onWriteError(e); });
    }
    step();
  }

  function countInArea(name){ return tasks.filter(function(t){ return (t.area||"") === name; }).length; }
  function countInSub(area, sub){
    return tasks.filter(function(t){ return (t.area||"") === area && (t.sub||"") === sub; }).length;
  }

  function addArea(name){
    var a = cloneAreas();
    if(a.some(function(x){ return x.name===name; })){ note("حوزه‌ای با این نام هست.", true); return; }
    a.push({name:name, subs:[]}); saveCats(a);
  }

  /* تغییر نام حوزه: هم در تنظیمات، هم روی همهٔ کارهای همان حوزه */
  function renameArea(idx, name){
    var a = cloneAreas();
    if(!a[idx]) return;
    var old = a[idx].name;
    if(old === name) return;
    if(a.some(function(x,i){ return i !== idx && x.name === name; })){
      note("حوزه‌ای با این نام هست.", true); renderCats(); return;
    }
    a[idx].name = name;
    var affected = tasks.filter(function(t){ return (t.area||"") === old; });
    if(filter.area === old) filter.area = name;
    saveCatsP(a).then(function(){
      if(!affected.length){ note(""); return; }
      runSeq(affected, function(t){ return db.doc("tasks/" + t.id).update({area: name}); },
        "انتقال کارها به نام تازه", null);
    }, onWriteError);
  }

  function removeArea(idx){
    var a = cloneAreas();
    if(!a[idx]) return;
    var old = a[idx].name;
    a.splice(idx,1);
    if(filter.area === old){ filter.area = "all"; filter.sub = "all"; }
    saveCats(a);
  }
  function moveArea(idx,delta){
    var a=cloneAreas(), j=idx+delta;
    if(j<0||j>=a.length) return;
    var tmp=a[idx]; a[idx]=a[j]; a[j]=tmp; saveCats(a);
  }

  function addSub(idx,name){
    var a=cloneAreas(); if(!a[idx]) return;
    a[idx].subs = a[idx].subs||[];
    if(a[idx].subs.indexOf(name)>=0){ note("واحد‌ای با این نام در این حوزه هست.", true); return; }
    a[idx].subs.push(name); saveCats(a);
  }

  /* تغییر نام واحد: هم در تنظیمات، هم روی کارهای همان واحد در همان حوزه */
  function renameSub(idx, si, name){
    var a = cloneAreas();
    if(!a[idx] || !a[idx].subs) return;
    var old = a[idx].subs[si], areaName = a[idx].name;
    if(old === name) return;
    if(a[idx].subs.some(function(s,k){ return k !== si && s === name; })){
      note("واحد‌ای با این نام در این حوزه هست.", true); renderCats(); return;
    }
    a[idx].subs[si] = name;
    var affected = tasks.filter(function(t){ return (t.area||"") === areaName && (t.sub||"") === old; });
    if(filter.sub === old) filter.sub = name;
    saveCatsP(a).then(function(){
      if(!affected.length){ note(""); return; }
      runSeq(affected, function(t){ return db.doc("tasks/" + t.id).update({sub: name}); },
        "انتقال کارها به نام تازه", null);
    }, onWriteError);
  }

  function removeSub(idx,si){
    var a=cloneAreas();
    if(!a[idx]||!a[idx].subs) return;
    var old = a[idx].subs[si];
    a[idx].subs.splice(si,1);
    if(filter.sub === old) filter.sub = "all";
    saveCats(a);
  }
  function moveSub(idx, si, delta){
    var a = cloneAreas();
    if(!a[idx] || !a[idx].subs) return;
    var j = si + delta;
    if(j < 0 || j >= a[idx].subs.length) return;
    var tmp = a[idx].subs[si]; a[idx].subs[si] = a[idx].subs[j]; a[idx].subs[j] = tmp;
    saveCats(a);
  }
  function addPerson(name){
    if(!guard()) return;
    if(people.indexOf(name)>=0) return;
    db.doc("config/people").set({names: people.concat([name])}).then(function(){ note(""); }, onWriteError);
  }
  function removePerson(name){
    if(!guard()) return;
    dropAcl(name);
    db.doc("config/people").set({names: people.filter(function(p){ return p!==name; })}).then(function(){ note(""); }, onWriteError);
  }

  /* ============ خروجی اکسل ============ */

  function csvCell(v){
    var s = (v===null||v===undefined) ? "" : String(v);
    if(/[",\n\r]/.test(s)) return '"' + s.replace(/"/g,'""') + '"';
    return s;
  }
  function buildCSV(rows){
    var head = ["اولویت امروز","شماره","پروژه","حوزه","واحد","کار","اولویت","شخص مربوط","وضعیت","پیشرفت",
                "حجم کار","وزن حجم","درصد پیشرفت","حجم باقی‌مانده",
                "مهلت (شمسی)","مهلت (میلادی)","یادآور (شمسی)","تکرار","تاریخ انجام (شمسی)","توضیحات","شناسه"];
    var lines = [head.map(csvCell).join(",")];
    rows.forEach(function(t){
      var r = remindDate(t);
      lines.push([
        rankOf(t) || "", t.num || "", t.project || "",
        t.area, t.sub, t.title, t.priority, t.person,
        (t.progress || "شروع‌نشده"),
        (PROG_LABEL[t.progress] || t.progress || ""),
        sizeOf(t), taskLoad(t), pctOf(t), Math.round(taskLeft(t)*10)/10,
        t.due ? fmtShort(t.due) : "", t.due || "",
        remindText(t), t.repeat || "",
        t.doneAt ? fmtShort(t.doneAt) : "", t.note, t.id
      ].map(csvCell).join(","));
    });
    return "﻿" + lines.join("\r\n") + "\r\n";
  }
  /* ===== خروجی اکسل بر اساس استاندارد بایگانی EAA =====
     قواعد اعمال‌شده: ستون A و سطر ۱ خالی، شروع محتوا از B2، هر ناحیه یک Table واقعی،
     شیت نخست «اطلاعات سند» با بلوک معرفی + جدول اطلاعات + ۱۰ سطر تاریخچه بازنگری،
     جهت شیت راست‌به‌چپ، فونت وزیر، ارقام فارسی، تاریخ سال/ماه/روز در ران LTR،
     و فهرست بسته برای ستون‌های با مقدار محدود.
     نام فایل: الگوی فایل کاری غیررسمی YYMMDD-Subject-CreatorX.xlsx */

  var EXCELJS_URL = "https://cdnjs.cloudflare.com/ajax/libs/exceljs/4.4.0/exceljs.min.js";
  var excelLoading = null;
  function loadExcelLib(){
    if(window.ExcelJS) return Promise.resolve(window.ExcelJS);
    if(excelLoading) return excelLoading;
    excelLoading = new Promise(function(res, rej){
      var s = document.createElement("script");
      s.src = EXCELJS_URL;
      s.async = true;
      s.onload = function(){ window.ExcelJS ? res(window.ExcelJS) : rej(new Error("lib missing")); };
      s.onerror = function(){ rej(new Error("load failed")); };
      document.head.appendChild(s);
      setTimeout(function(){ if(!window.ExcelJS) rej(new Error("timeout")); }, 20000);
    });
    return excelLoading;
  }

  var C_HEAD = "FF8EA9DB", C_L1 = "FFD9E1F2";
  function ltr(s){ return "‎" + String(s) + "‎"; }
  function exportName(ext){
    var j = isoToJ(todayISO());
    return pad2(j.jy % 100) + pad2(j.jm) + pad2(j.jd) + "-Tasks-EAA0." + ext;
  }

  function styleBlock(ws, top, left, nCols, nRows){
    var thin = {style:"thin", color:{argb:"FFB4C7E7"}};
    for(var i=0;i<=nRows;i++){
      for(var j=0;j<nCols;j++){
        var c = ws.getCell(top + i, left + j);
        c.border = {top:thin, left:thin, bottom:thin, right:thin};
        if(i === 0){
          c.font = {name:"Vazir", size:11, bold:true, color:{argb:"FFFFFFFF"}};
          c.fill = {type:"pattern", pattern:"solid", fgColor:{argb:C_HEAD}};
          c.alignment = {horizontal:"center", vertical:"middle", wrapText:true};
        } else {
          c.font = {name:"Vazir", size:10};
          c.alignment = {horizontal:"right", vertical:"middle", wrapText:true};
        }
      }
    }
    ws.getRow(top).height = 26;
  }

  function buildInfoSheet(wb, rows, scope){
    var ws = wb.addWorksheet("اطلاعات سند", {views:[{rightToLeft:true}]});
    ws.getColumn(1).width = 2.5;
    ws.getRow(1).height = 8;
    [[2,28],[3,54],[4,20],[5,18],[6,18],[7,18]].forEach(function(p){ ws.getColumn(p[0]).width = p[1]; });

    var title = "فهرست کارها — دفتر کارهای احسان";
    var tc = ws.getCell(2,2);
    tc.value = title;
    tc.font = {name:"Vazir", size:16, bold:true};
    tc.alignment = {horizontal:"right", vertical:"middle"};
    ws.mergeCells(2,2,2,5);
    ws.getRow(2).height = 30;

    var today = ltr(fmtShort(todayISO()));
    var intro = [
      "این فایل خروجی اپ «دفتر کارهای احسان» است و وضعیت کارها را در لحظهٔ استخراج نشان می‌دهد.",
      "دامنهٔ استخراج: " + scope + " — در مجموع " + toFa(rows.length) + " کار.",
      "این یک فایل کاری شخصی است و کد موضوعی بایگانی ندارد؛ مرجع به‌روز، خود اپ است."
    ];
    var r = 4;
    intro.forEach(function(line){
      var c = ws.getCell(r,2);
      c.value = line;
      c.font = {name:"Vazir", size:11};
      c.alignment = {horizontal:"right", vertical:"middle", wrapText:true};
      ws.mergeCells(r,2,r,5);
      ws.getRow(r).height = 32;
      r++;
    });
    r += 1;

    var infoRows = [
      ["دسته‌بندی", "فایل کاری — فهرست کارها"],
      ["شماره سند", "بدون کد موضوعی (فایل کاری غیررسمی)"],
      ["موضوع سند", title],
      ["واحد مالک", "شخصی"],
      ["تاریخ ایجاد", today],
      ["نسخه فعلی", "EAA0"],
      ["محل بایگانی", "فضای کاری شخصی — وارد بایگانی نمی‌شود"]
    ];
    ws.addTable({
      name:"TasksInfo", ref:"B" + r, headerRow:true,
      style:{theme:"TableStyleLight9", showRowStripes:true},
      columns:[{name:"عنوان"},{name:"مقدار"}],
      rows: infoRows
    });
    styleBlock(ws, r, 2, 2, infoRows.length);
    r += infoRows.length + 3;

    var revRows = [[toFa(1), today, "EAA", "ایجاد نسخه اولیه", "", today]];
    for(var i=2;i<=10;i++) revRows.push([toFa(i), "", "", "", "", ""]);
    ws.addTable({
      name:"TasksRev", ref:"B" + r, headerRow:true,
      style:{theme:"TableStyleLight9", showRowStripes:true},
      columns:[{name:"ردیف"},{name:"تاریخ ویرایش"},{name:"ویرایش‌کننده"},
               {name:"موارد ویرایش"},{name:"ارجاع‌شونده"},{name:"تاریخ ارجاع"}],
      rows: revRows
    });
    styleBlock(ws, r, 2, 6, revRows.length);
    [[2,8],[3,16],[4,16],[5,40],[6,16],[7,16]].forEach(function(p){ ws.getColumn(p[0]).width = p[1]; });
    return ws;
  }

  function buildTasksSheet(wb, rows){
    var ws = wb.addWorksheet("فهرست کارها", {views:[{rightToLeft:true, state:"frozen", ySplit:2}]});
    ws.getColumn(1).width = 2.5;
    ws.getRow(1).height = 8;

    var cols = [
      {name:"ردیف", w:7},
      {name:"اولویت امروز", w:12},
      {name:"شماره", w:9},
      {name:"پروژه", w:18},
      {name:"حوزه", w:20},
      {name:"واحد", w:24},
      {name:"کار", w:42},
      {name:"اولویت", w:10},
      {name:"شخص مربوط", w:16},
      {name:"وضعیت", w:12},
      {name:"پیشرفت", w:14},
      {name:"حجم کار", w:12},
      {name:"درصد پیشرفت", w:12},
      {name:"حجم باقی‌مانده", w:14},
      {name:"مهلت", w:14},
      {name:"یادآور", w:14},
      {name:"تکرار", w:10},
      {name:"تاریخ انجام", w:14},
      {name:"توضیحات", w:52},
      {name:"شناسه", w:22}
    ];
    cols.forEach(function(c, i){ ws.getColumn(2 + i).width = c.w; });

    var data = rows.map(function(t, i){
      var rd = remindDate(t);
      return [
        toFa(i + 1),
        rankOf(t) ? toFa(rankOf(t)) : "",
        t.num ? toFa(t.num) : "",
        t.project || "",
        t.area || "",
        t.sub || "",
        t.title || "",
        t.priority || "",
        t.person || "",
        (t.progress || "شروع‌نشده"),
        (PROG_LABEL[t.progress] || t.progress || ""),
        sizeOf(t),
        toFa(pctOf(t)) + "٪",
        fmtW(taskLeft(t)),
        t.due ? ltr(fmtShort(t.due)) : "",
        remindText(t),
        t.repeat || "",
        t.doneAt ? ltr(fmtShort(t.doneAt)) : "",
        t.note || "",
        t.id || ""
      ];
    });

    ws.addTable({
      name:"TasksList", ref:"B2", headerRow:true,
      style:{theme:"TableStyleLight9", showRowStripes:true},
      columns: cols.map(function(c){ return {name:c.name}; }),
      rows: data
    });
    styleBlock(ws, 2, 2, cols.length, data.length);

    /* فهرست بسته برای ستون‌های با مقدار محدود — تا ۲۰۰ سطر بعد از داده‌ها */
    var lists = {
      9:  PRIOS,                                  /* I — اولویت */
      11: ["شروع‌نشده","در حال انجام","منتظر بررسی","تأیید","انجام‌شده"],  /* K — وضعیت/مرحله */
      12: ["شروع‌نشده","در حال انجام","منتظر بررسی","تأیید","انجام‌شده"], /* L — مرحله */
      13: SIZE_NAMES,                             /* M — حجم کار */
      18: ["هفتگی","ماهانه","فصلی","سالانه"],       /* R — تکرار */
      6:  areaNames()                             /* F — حوزه */
    };
    var last = 2 + Math.max(data.length, 1) + 200;
    Object.keys(lists).forEach(function(colIdx){
      var items = lists[colIdx].filter(function(s){ return s && s.indexOf(",") < 0; });
      if(!items.length) return;
      var f = '"' + items.join(",") + '"';
      if(f.length > 255) return;
      for(var rr = 3; rr <= last; rr++){
        ws.getCell(rr, Number(colIdx)).dataValidation = {
          type:"list", allowBlank:true, formulae:[f], showErrorMessage:true,
          errorTitle:"مقدار نامعتبر", error:"از فهرست کشویی انتخاب کنید."
        };
      }
    });
    return ws;
  }

  function scopeLabel(){
    var bits = [];
    bits.push(filter.status === "open" ? "کارهای باز" : filter.status === "done" ? "کارهای انجام‌شده" : "همهٔ کارها");
    if(filter.area !== "all") bits.push("حوزهٔ " + filter.area);
    if(filter.sub !== "all") bits.push("واحدٔ " + filter.sub);
    if(filter.prio !== "all") bits.push("اولویت " + filter.prio);
    if(filter.person !== "all") bits.push("شخص " + filter.person);
    if(filter.prog !== "all") bits.push("پیشرفت " + filter.prog);
    if(filter.q) bits.push("جستجوی «" + filter.q + "»");
    return bits.join("، ");
  }

  function exportCSV(btn){
    if(!downloads){ note("خروجی در این نمایش ممکن نیست.", true); return; }
    var rows = tasks.filter(visible).sort(sortNow);
    if(!rows.length){ note("این فهرست خالی است؛ چیزی برای خروجی نیست.", true); return; }
    btn.disabled = true;
    note("در حال ساختن فایل اکسل…");

    loadExcelLib().then(function(ExcelJS){
      var wb = new ExcelJS.Workbook();
      wb.creator = "EAA";
      wb.created = new Date();
      buildInfoSheet(wb, rows, scopeLabel());
      buildTasksSheet(wb, rows);
      return wb.xlsx.writeBuffer();
    }).then(function(buf){
      return downloads.save({filename: exportName("xlsx"), data: buf});
    }).then(function(){
      btn.disabled = false; note("");
    }).catch(function(e){
      btn.disabled = false;
      if(e && e.code === "declined"){ note(""); return; }
      /* اگر کتابخانهٔ اکسل بالا نیامد، نسخهٔ CSV را بده و صریح بگو */
      downloads.save({filename: exportName("csv"), data: buildCSV(rows)}).then(function(){
        note("ساخت فایل xlsx ممکن نشد؛ خروجی CSV گرفته شد (اکسل بازش می‌کند، ولی قالب استاندارد را ندارد).", true);
      }, function(e2){
        if(e2 && e2.code === "declined") note("");
        else note("ذخیره فایل انجام نشد.", true);
      });
    });
  }


  /* ============ ورودی اکسل ============ */
  /* همان فایلی را می‌خواند که خروجی داده است: ستون «شناسه» می‌گوید کدام سطر
     کدام کار است. سطر بی‌شناسه، کار تازه حساب می‌شود. */

  var IMP_MAP = {
    "اولویت امروز":"rank", "شماره":"num", "پروژه":"project",
    "حوزه":"area", "واحد":"sub", "کار":"title", "اولویت":"priority",
    "شخص مربوط":"person", "شخص":"person", "وضعیت":"status", "پیشرفت":"progress",
    "حجم کار":"size", "حجم":"size", "درصد پیشرفت":"pct",
    "مهلت (شمسی)":"due", "مهلت":"due", "مهلت (میلادی)":"dueISO",
    "یادآور (شمسی)":"remindAt", "یادآور":"remindAt",
    "تکرار":"repeat", "تاریخ انجام (شمسی)":"doneAt", "تاریخ انجام":"doneAt",
    "توضیحات":"note", "شناسه":"id"
  };
  var IMP_SKIP = {"ردیف":1, "وزن حجم":1, "حجم باقی‌مانده":1, "مهلت (میلادی)":1};

  function cleanCell(v){
    if(v === null || v === undefined) return "";
    if(typeof v === "object"){
      if(v.text !== undefined) return String(v.text);
      if(v.result !== undefined) return String(v.result);
      if(v.richText) return v.richText.map(function(r){ return r.text; }).join("");
      return "";
    }
    /* نشانه‌های جهت‌نما که در خروجی به تاریخ‌ها اضافه شده‌اند */
    return String(v).replace(/[‎‏]/g, "").trim();
  }

  function jToISO(raw){
    var t = cleanCell(raw);
    if(!t) return "";
    var r = parseJInput(t);
    return (r && r.ok) ? r.iso : "";
  }
  function pctFromCell(raw){
    var t = toLatinDigits(cleanCell(raw)).replace(/[^0-9.]/g, "");
    if(t === "") return null;
    var n = Number(t);
    if(!isFinite(n)) return null;
    if(n > 0 && n <= 1) n = n * 100;            /* اکسل درصد را ۰٫۴ می‌دهد */
    return Math.max(0, Math.min(100, Math.round(n/5)*5));
  }

  /* یک سطر خام → شیء کار، فقط فیلدهای شناخته‌شده */
  function rowToTask(obj){
    var t = {};
    if(obj.title !== undefined) t.title = cleanCell(obj.title);
    if(obj.area !== undefined) t.area = cleanCell(obj.area);
    if(obj.sub !== undefined) t.sub = cleanCell(obj.sub);
    if(obj.person !== undefined) t.person = cleanCell(obj.person);
    if(obj.project !== undefined) t.project = cleanCell(obj.project);
    if(obj.num !== undefined){
      var nn = parseInt(toLatinDigits(cleanCell(obj.num)).replace(/[^0-9]/g, ""), 10);
      if(isFinite(nn) && nn > 0) t.num = nn;
    }
    if(obj.rank !== undefined){
      var rr = parseInt(toLatinDigits(cleanCell(obj.rank)).replace(/[^0-9]/g, ""), 10);
      if(isFinite(rr) && rr > 0){ t.rank = rr; t.rankDate = todayISO(); }
      else { t.rank = 0; t.rankDate = ""; }
    }
    if(obj.note !== undefined) t.note = cleanCell(obj.note);
    if(obj.priority !== undefined){
      var p = cleanCell(obj.priority);
      t.priority = PRIOS.indexOf(p) >= 0 ? p : "متوسط";
    }
    if(obj.size !== undefined){
      var z = cleanCell(obj.size);
      t.size = SIZE_NAMES.indexOf(z) >= 0 ? z : "متوسط";
    }
    if(obj.repeat !== undefined){
      var rp = cleanCell(obj.repeat);
      t.repeat = ["هفتگی","ماهانه","فصلی","سالانه"].indexOf(rp) >= 0 ? rp : "";
    }
    if(obj.due !== undefined) t.due = jToISO(obj.due);
    if(obj.remindAt !== undefined){
      /* خروجی می‌تواند چند یادآور را با ؛ در یک خانه بنویسد؛ آن حالت قابل برگشت نیست
         و دست‌نخورده رها می‌شود تا یادآورهای موجود پاک نشوند */
      var rtxt = cleanCell(obj.remindAt);
      if(rtxt.indexOf("؛") < 0){
        var only = rtxt.replace(/[۰-۹0-9]{1,2}:[۰-۹0-9]{2}/, "").trim();
        var riso = only ? jToISO(only) : "";
        if(riso){
          var rt = okTime((/([۰-۹0-9]{1,2}:[۰-۹0-9]{2})/.exec(rtxt) || [])[1] || DEF_TIME) || DEF_TIME;
          t.reminders = [{lead: null, at: riso, time: rt}];
          t.remindAt = riso;
          t.remindLead = "";
        } else if(!rtxt){
          t.reminders = [];
          t.remindAt = "";
          t.remindLead = "";
        }
      }
    }
    if(obj.doneAt !== undefined) t.doneAt = jToISO(obj.doneAt);
    if(obj.pct !== undefined){
      var pc = pctFromCell(obj.pct);
      if(pc !== null) t.pct = pc;
    }
    var st = cleanCell(obj.status), pg = cleanCell(obj.progress);
    if(st || pg){
      var done = (st === "انجام‌شده" || st === "انجام شد" || pg === "انجام‌شده" || pg === "انجام شد");
      t.status = done ? "done" : "open";
      if(done){
        t.progress = "انجام‌شده";
        t.pct = 100;
        if(!t.doneAt) t.doneAt = todayISO();
      } else {
        var stg = normStage({progress: pg, status: st});
        t.progress = stg;
        t.status = stageStatus(stg);
        if(stg === DONE_STAGE){ t.pct = 100; if(!t.doneAt) t.doneAt = todayISO(); }
      }
    }
    return t;
  }

  function readSheetRows(ws){
    var rows = [], head = null, headRow = -1;
    ws.eachRow(function(row, n){
      var vals = [];
      row.eachCell({includeEmpty:true}, function(cell, c){ vals[c] = cleanCell(cell.value); });
      var txt = vals.join("|");
      if(head === null){
        if(txt.indexOf("کار") >= 0 && txt.indexOf("حوزه") >= 0){
          head = vals; headRow = n;
        }
        return;
      }
      if(n <= headRow) return;
      var empty = true;
      for(var i = 0; i < vals.length; i++){ if(vals[i]) { empty = false; break; } }
      if(empty) return;
      var obj = {};
      for(var c = 0; c < head.length; c++){
        var h = head[c];
        if(!h || IMP_SKIP[h]) continue;
        var key = IMP_MAP[h];
        if(key) obj[key] = vals[c];
      }
      rows.push(obj);
    });
    return rows;
  }

  function parseCSVText(text){
    var out = [], row = [], cell = "", q = false, i;
    text = text.replace(/^﻿/, "");
    for(i = 0; i < text.length; i++){
      var ch = text[i];
      if(q){
        if(ch === '"'){
          if(text[i+1] === '"'){ cell += '"'; i++; }
          else q = false;
        } else cell += ch;
      } else if(ch === '"'){ q = true; }
      else if(ch === ','){ row.push(cell); cell = ""; }
      else if(ch === '\n'){ row.push(cell); out.push(row); row = []; cell = ""; }
      else if(ch !== '\r'){ cell += ch; }
    }
    if(cell !== "" || row.length){ row.push(cell); out.push(row); }

    var head = null, rows = [];
    out.forEach(function(vals){
      if(head === null){
        if(vals.join("|").indexOf("کار") >= 0){ head = vals; }
        return;
      }
      if(!vals.join("")) return;
      var obj = {};
      for(var c = 0; c < head.length; c++){
        var h = (head[c] || "").trim();
        if(!h || IMP_SKIP[h]) continue;
        var key = IMP_MAP[h];
        if(key) obj[key] = vals[c];
      }
      rows.push(obj);
    });
    return rows;
  }

  /* مقایسه با وضعیت فعلی: چه چیزی تازه است، چه چیزی عوض شده */
  function planImport(rows){
    var byId = {};
    tasks.forEach(function(t){ byId[t.id] = t; });
    var plan = {creates:[], updates:[], same:0, bad:0};

    rows.forEach(function(obj){
      var id = cleanCell(obj.id);
      var t = rowToTask(obj);
      if(!t.title){ plan.bad++; return; }
      var cur = id ? byId[id] : null;
      if(!cur){
        t.progress = t.progress || "شروع‌نشده";
        t.status = stageStatus(t.progress);
        if(t.pct === undefined) t.pct = 0;
        if(!t.num) t.num = nextNum() + plan.creates.length;
        t.createdAt = new Date().toISOString();
        plan.creates.push(t);
        return;
      }
      var diff = {}, fields = ["title","area","sub","person","project","priority","size","rank",
                               "pct","progress","status","doneAt","due","remindAt",
                               "repeat","note"];
      fields.forEach(function(f){
        if(t[f] === undefined) return;
        var a = t[f], b = cur[f];
        if(f === "pct") { a = Number(a); b = Number(b); }
        if(String(a) !== String(b === undefined ? "" : b)) diff[f] = t[f];
      });
      if(Object.keys(diff).length) plan.updates.push({id:id, diff:diff, title:cur.title});
      else plan.same++;
    });
    return plan;
  }

  function askImport(plan){
    var box = $("status");
    box.innerHTML = "";
    var d = document.createElement("div");
    d.className = "msg alert";
    var bits = [];
    if(plan.creates.length) bits.push(toFa(plan.creates.length) + " کار تازه");
    if(plan.updates.length) bits.push(toFa(plan.updates.length) + " کار تغییریافته");
    if(plan.same) bits.push(toFa(plan.same) + " بدون تغییر");
    if(plan.bad) bits.push(toFa(plan.bad) + " سطر بی‌عنوان (رد می‌شود)");
    var p = document.createElement("div");
    p.textContent = "از این فایل خوانده شد: " + bits.join("، ") + ".";
    d.appendChild(p);

    if(plan.updates.length){
      var ul = document.createElement("div");
      ul.className = "sub";
      ul.style.marginTop = "6px";
      ul.textContent = "تغییرها: " + plan.updates.slice(0, 6).map(function(u){
        return u.title + " (" + Object.keys(u.diff).length + " فیلد)";
      }).join(" · ") + (plan.updates.length > 6 ? " … " : "");
      d.appendChild(ul);
    }

    var row = document.createElement("div");
    row.className = "row";
    row.style.marginTop = "8px";
    var ok = document.createElement("button");
    ok.type = "button"; ok.className = "primary"; ok.textContent = "اعمال کن";
    var no = document.createElement("button");
    no.type = "button"; no.textContent = "انصراف";
    no.addEventListener("click", function(){ note(""); });
    ok.addEventListener("click", function(){
      ok.disabled = true; no.disabled = true;
      applyImport(plan);
    });
    row.appendChild(ok); row.appendChild(no);
    d.appendChild(row);
    box.appendChild(d);
  }

  function applyImport(plan){
    var ops = [];
    plan.creates.forEach(function(t){
      var id = "t" + Date.now().toString(36) + Math.random().toString(36).slice(2,7);
      ops.push({op:"set", path:"tasks/" + id, data:t});
    });
    plan.updates.forEach(function(u){
      ops.push({op:"update", path:"tasks/" + u.id, data:u.diff});
    });
    if(!ops.length){ note("چیزی برای اعمال نبود."); return; }
    note("در حال اعمال " + toFa(ops.length) + " تغییر…");
    db.batch(ops).then(function(){
      note("انجام شد: " + toFa(plan.creates.length) + " کار تازه، "
           + toFa(plan.updates.length) + " به‌روزرسانی.");
    }, function(e){
      note("اعمال ورودی انجام نشد: " + (e && e.message ? e.message : ""), true);
    });
  }

  function importFile(file){
    if(!file) return;
    var isCSV = /\.csv$/i.test(file.name);
    note("در حال خواندن " + file.name + "…");
    var fr = new FileReader();
    fr.onerror = function(){ note("خواندن فایل انجام نشد.", true); };
    fr.onload = function(){
      try {
        if(isCSV){
          var plan = planImport(parseCSVText(String(fr.result)));
          askImport(plan);
          return;
        }
        loadExcelLib().then(function(ExcelJS){
          var wb = new ExcelJS.Workbook();
          return wb.xlsx.load(fr.result).then(function(){
            var ws = wb.getWorksheet("فهرست کارها");
            if(!ws){
              wb.eachSheet(function(sh){
                if(!ws && sh.name.indexOf("اطلاعات") < 0) ws = sh;
              });
            }
            if(!ws) throw new Error("شیت کارها پیدا نشد.");
            var rows = readSheetRows(ws);
            if(!rows.length) throw new Error("سطری خوانده نشد؛ سرستون‌ها را عوض نکنید.");
            askImport(planImport(rows));
          });
        }).catch(function(e){
          note("خواندن فایل اکسل انجام نشد: " + (e && e.message ? e.message : ""), true);
        });
      } catch(e){
        note("فایل خوانده نشد: " + (e && e.message ? e.message : ""), true);
      }
    };
    if(isCSV) fr.readAsText(file, "utf-8");
    else fr.readAsArrayBuffer(file);
  }

  /* ============ رویدادها ============ */

  addDue = makeJDate({ariaLabel:"مهلت", placeholder:"مهلت: ۱۴۰۵/۹/۱"});
  $("f-due-slot").appendChild(addDue.el);

  function openAddExtras(){
    /* حوزه و واحد را روی دسته‌ای که باز است بگذار */
    if(filter.area !== "all" && areaNames().indexOf(filter.area) >= 0){
      $("f-area").value = filter.area;
      fillSelect($("f-sub"), subsOf(filter.area), "— بدون واحد —", filter.sub !== "all" ? filter.sub : "");
    }
    if(addDue) addDue.set(todayISO());
    $("f-title").focus();
  }
  function setAddOpen(open){
    if(open) openToolPanel("addpanel");
    else closeToolPanels(null);
  }
  $("addclose").addEventListener("click", function(){ setAddOpen(false); });

  $("addform").addEventListener("submit", function(ev){
    ev.preventDefault();
    var title = $("f-title").value.trim();
    if(!title) return;
    var dr = addDue.get();
    if(!dr.ok){ note("مهلت نامعتبر است.", true); return; }
    var lead = $("f-remind").value;
    if(lead !== "" && !dr.iso){ note("برای یادآور نسبت به مهلت، اول مهلت را بنویسید.", true); return; }
    addTask({
      title:title,
      area: $("f-area").value || "",
      sub: $("f-sub").value || "",
      due: dr.iso,
      priority: $("f-prio").value || "متوسط",
      person: $("f-person").value.trim(),
      project: $("f-project").value.trim(),
      keywordId: keywordIdByFa($("f-project").value),
      num: nextNum(),
      size: $("f-size").value || "متوسط",
      pct: Number($("f-pct").value) || 0,
      progress: (Number($("f-pct").value) > 0 && ($("f-prog").value || "شروع‌نشده") === "شروع‌نشده") ? "در حال انجام" : ($("f-prog").value || "شروع‌نشده"),
      remindLead: lead, remindAt: "",
      reminders: (lead === "" ? [] : [{lead: Number(lead), at: "", time: DEF_TIME}]),
      repeat: $("f-repeat").value || "",
      status: stageStatus($("f-prog").value || "شروع‌نشده"),
      doneAt: ($("f-prog").value === DONE_STAGE ? todayISO() : ""),
      note: ($("f-note").value || "").trim(),
      createdAt: new Date().toISOString()
    });
    $("f-title").value=""; $("f-person").value=""; $("f-project").value="";
    addDue.set(todayISO());
    $("f-remind").value=""; $("f-repeat").value="";
    $("f-prog").value="شروع‌نشده"; $("f-pct").value="0"; $("f-note").value="";
    $("f-title").focus();
  });

  $("f-area").addEventListener("change", function(){
    fillSelect($("f-sub"), subsOf($("f-area").value), "— بدون واحد —", "");
  });
  $("addarea").addEventListener("submit", function(ev){
    ev.preventDefault();
    var v = $("f-newarea").value.trim(); if(!v) return;
    $("f-newarea").value=""; addArea(v);
  });
  $("addperson").addEventListener("submit", function(ev){
    ev.preventDefault();
    var v = $("f-newperson").value.trim(); if(!v) return;
    $("f-newperson").value=""; addPerson(v);
  });

  Array.prototype.forEach.call(document.querySelectorAll(".chip[data-st]"), function(btn){
    btn.addEventListener("click", function(){
      filter.status = btn.getAttribute("data-st");
      Array.prototype.forEach.call(document.querySelectorAll(".chip[data-st]"), function(b){
        b.setAttribute("aria-pressed", b === btn ? "true" : "false");
      });
      renderTabs(); renderList();
    });
  });
  Array.prototype.forEach.call(document.querySelectorAll(".chip[data-tab]"), function(btn){
    btn.addEventListener("click", function(){
      filter.tab = btn.getAttribute("data-tab");
      Array.prototype.forEach.call(document.querySelectorAll(".chip[data-tab]"), function(b){
        b.setAttribute("aria-pressed", b === btn ? "true" : "false");
      });
      renderTabs(); renderList();
    });
  });
  function setBoardGroup(g){
    boardGroup = g;
    try { localStorage.setItem("boardGroup", g); } catch(e){}
    var a = $("bg-sub"), b = $("bg-stage");
    if(a) a.setAttribute("aria-pressed", g === "sub" ? "true" : "false");
    if(b) b.setAttribute("aria-pressed", g === "stage" ? "true" : "false");
    renderList();
  }
  if($("bg-sub")) $("bg-sub").addEventListener("click", function(){ setBoardGroup("sub"); });
  if($("bg-stage")) $("bg-stage").addEventListener("click", function(){ setBoardGroup("stage"); });
  /* همگام‌سازیِ اولیهٔ دکمه‌های چیدمانِ تخته با پیش‌فرض/انتخابِ ذخیره‌شده */
  if($("bg-sub")) $("bg-sub").setAttribute("aria-pressed", boardGroup === "sub" ? "true" : "false");
  if($("bg-stage")) $("bg-stage").setAttribute("aria-pressed", boardGroup === "stage" ? "true" : "false");
  if($("opt-done")) $("opt-done").addEventListener("change", function(){
    filter.status = this.checked ? "all" : "open";
    renderTabs(); renderList();
  });
  $("x-search").addEventListener("input", function(){ filter.q = this.value.trim(); renderTabs(); renderList(); });
  $("x-export").addEventListener("click", function(){ exportCSV(this); });
  confirmable($("x-rankclear"), "مطمئنید؟", clearRanksToday);
  $("x-import").addEventListener("click", function(){ $("x-file").click(); });
  $("x-file").addEventListener("change", function(){
    var f = this.files && this.files[0];
    this.value = "";
    importFile(f);
  });
  $("v-board").addEventListener("click", function(){ setView("board"); });
  $("v-list").addEventListener("click", function(){ setView("list"); });
  $("v-rows").addEventListener("click", function(){ setView("rows"); });
  fillPairs($("x-sort"), SORTS.map(function(s){ return {v:s[0], l:"چیدمان: " + s[1]}; }), sortKey);
  $("x-sort").addEventListener("change", function(){ setSort(this.value); });
  $("x-sortdir").addEventListener("click", flipSort);
  syncSortUI();
  $("v-panel").addEventListener("click", function(){
    panelHidden = !panelHidden;
    try { localStorage.setItem("panel", panelHidden ? "off" : "on"); } catch(e){}
    $("v-panel").setAttribute("aria-pressed", panelHidden ? "false" : "true");
    renderToday();
  });
  $("v-panel").setAttribute("aria-pressed", panelHidden ? "false" : "true");
  // ----- پنل‌های بالای صفحه: کار تازه / تنظیمات داشبورد / دسته‌ها / دسترسی‌ها / راهنما -----
  var TOOLPANELS = [
    ["addtoggle","addpanel", openAddExtras],
    ["btn-dash","dashpanel", null],
    ["btn-cats","catspanel", function(){ renderCats(); renderPeople(); }],
    ["btn-access","accesspanel", function(){ renderAcl(); }],
    ["btn-opts","optspanel", function(){ renderOpts(); }],
    ["btn-kw","kwpanel", function(){ renderKeywords(); }],
    ["btn-persons","personspanel", function(){ renderPersons(); }],
    ["btn-help","helppanel", null]
  ];
  (function(){
    var az = $("addzone");
    TOOLPANELS.forEach(function(p){ var el=$(p[1]); if(el && az && el.parentNode !== az) az.appendChild(el); });
  })();

  /* خروجِ per-window: نشستِ همین پنجره (sid) بسته می‌شود و sessionStorage پاک */
  (function wireLogout(){
    var links = document.querySelectorAll('a[href="logout"], a[href="./logout"]');
    for(var i = 0; i < links.length; i++){
      links[i].addEventListener("click", function(ev){
        ev.preventDefault();
        var sid = getSid();
        try { sessionStorage.removeItem("sid"); } catch(e){}
        location.href = "logout" + (sid ? ("?sid=" + encodeURIComponent(sid)) : "");
      });
    }
  })();

  /* شمارشِ زندهٔ تایمرهای روشن — هر ثانیه بدون رندرِ دوباره */
  setInterval(function(){
    var now = Math.floor(Date.now() / 1000);
    var els = document.querySelectorAll(".timer-live.running");
    for(var i = 0; i < els.length; i++){
      var el = els[i], base = Number(el.getAttribute("data-base")) || 0, starts = [];
      try { starts = JSON.parse(el.getAttribute("data-starts") || "[]"); } catch(e){}
      var live = base;
      for(var j = 0; j < starts.length; j++) live += (now - starts[j]);
      el.textContent = "⏱ " + fmtDur(live);
    }
  }, 1000);
  function closeToolPanels(except){
    TOOLPANELS.forEach(function(p){
      var el = $(p[1]), btn = $(p[0]);
      var on = (p[1] === except);
      if(el) el.hidden = !on;
      if(btn) btn.setAttribute("aria-expanded", on ? "true" : "false");
    });
  }
  function openToolPanel(pid){
    var onOpen = null;
    TOOLPANELS.forEach(function(p){ if(p[1] === pid) onOpen = p[2]; });
    closeToolPanels(pid);
    if(onOpen) onOpen();
    var el = $(pid);
    if(el && el.scrollIntoView) setTimeout(function(){ el.scrollIntoView({behavior:"smooth", block:"nearest"}); }, 20);
  }
  TOOLPANELS.forEach(function(p){
    var btn = $(p[0]); if(!btn) return;
    btn.addEventListener("click", function(){
      var el = $(p[1]); if(!el) return;
      if(el.hidden) openToolPanel(p[1]);
      else closeToolPanels(null);
    });
  });
  Array.prototype.forEach.call(document.querySelectorAll(".pclose"), function(b){
    b.addEventListener("click", function(){ closeToolPanels(null); });
  });

  /* ----- گام ۶a: قابِ ناوبری — سایدبار + روترِ ماژول -----
     نماها را فقط با کلاسِ body عوض می‌کند و به پنهان‌سازیِ نقش‌محورِ addzone دست نمی‌زند. */
  (function wireShell(){
    var sidebar = $("sidebar"); if(!sidebar) return;
    var titleEl = $("mod-title"), soonTitle = $("soon-title");
    function setView(v){
      var cl = document.body.classList, rm = [];
      for(var i=0;i<cl.length;i++){ if(cl[i].indexOf("view-")===0) rm.push(cl[i]); }
      rm.forEach(function(c){ cl.remove(c); });
      cl.add("view-" + v);
    }
    function setActive(key){
      var items = sidebar.querySelectorAll(".navitem");
      for(var i=0;i<items.length;i++){
        items[i].setAttribute("aria-current", items[i].getAttribute("data-key")===key ? "page" : "false");
      }
    }
    function goModule(el){
      if(!el) return;
      var key = el.getAttribute("data-key");
      var label = el.getAttribute("data-label") || (el.textContent || "").trim();
      var act = el.getAttribute("data-act") || "soon";
      setActive(key);
      if(titleEl) titleEl.textContent = label;
      closeToolPanels(null);
      if(act === "tasks"){ setView("tasks"); }
      else if(act.indexOf("module:") === 0){ var mod = act.slice(7); setView(mod); if(mod === "persons") renderPersonsModule(); else if(mod === "projects") renderProjectsModule(); }
      else if(act.indexOf("panel:") === 0){ setView("panel"); openToolPanel(act.slice(6)); }
      else { setView("soon"); if(soonTitle) soonTitle.textContent = label; }
      document.body.classList.remove("nav-open");
      try { if(key) location.hash = "#m/" + key; } catch(e){}
      try { window.scrollTo(0,0); } catch(e){}
    }
    sidebar.addEventListener("click", function(ev){
      var el = ev.target && ev.target.closest ? ev.target.closest(".navitem") : null;
      if(el){ ev.preventDefault(); goModule(el); }
    });
    var burger = $("navtoggle");
    if(burger) burger.addEventListener("click", function(){ document.body.classList.toggle("nav-open"); });
    /* چیپِ هویتِ کاربر → صفحهٔ تنظیماتِ کاربری */
    var uchip = $("userchip");
    if(uchip) uchip.addEventListener("click", function(){
      setActive("");
      if(titleEl) titleEl.textContent = "تنظیماتِ کاربری";
      closeToolPanels(null);
      setView("user");
      renderUserModule();
      document.body.classList.remove("nav-open");
      try { location.hash = "#m/user"; } catch(e){}
      try { window.scrollTo(0,0); } catch(e){}
    });
    /* بستنِ منوی موبایل با کلیک بیرون */
    document.addEventListener("click", function(ev){
      if(!document.body.classList.contains("nav-open")) return;
      if(sidebar.contains(ev.target) || (burger && burger.contains(ev.target))) return;
      document.body.classList.remove("nav-open");
    });
    /* ماژولِ اولیه: از hash یا پیش‌فرضِ «وظایف» */
    var startKey = "tasks";
    try { var h = (location.hash||"").match(/^#m\/(.+)$/); if(h) startKey = h[1]; } catch(e){}
    if(startKey === "user" && uchip){ uchip.click(); }
    else {
      var startEl = sidebar.querySelector('.navitem[data-key="' + startKey + '"]')
                 || sidebar.querySelector('.navitem[data-key="tasks"]');
      goModule(startEl);
    }
  })();
  /* تاریخ که عوض شود، «امروز» هم باید عوض شود */
  setInterval(function(){ try { renderToday(); } catch(e){} }, 60000);

  /* انتخاب تم: روشن، تیره، یا مانند دستگاه */
  var THEMES = ["auto","light","dark"];
  var theme = "auto";
  try { var ts = localStorage.getItem("theme"); if(THEMES.indexOf(ts) >= 0) theme = ts; } catch(e){}
  function applyTheme(){
    var root = document.documentElement;
    if(theme === "auto") root.removeAttribute("data-theme");
    else root.setAttribute("data-theme", theme);
    THEMES.forEach(function(k){
      var b = $("t-" + k);
      if(b) b.setAttribute("aria-pressed", theme === k ? "true" : "false");
    });
    try { localStorage.setItem("theme", theme); } catch(e){}
  }
  THEMES.forEach(function(k){
    var b = $("t-" + k);
    if(b) b.addEventListener("click", function(){ theme = k; applyTheme(); });
  });
  /* اگر میزبان بعداً تم خودش را روی صفحه بگذارد، انتخاب شما حفظ می‌شود */
  try {
    new MutationObserver(function(){
      if(theme === "auto") return;
      if(document.documentElement.getAttribute("data-theme") !== theme){
        document.documentElement.setAttribute("data-theme", theme);
      }
    }).observe(document.documentElement, {attributes:true, attributeFilter:["data-theme"]});
  } catch(e){}
  applyTheme();

  var ZOOMS = [0.55,0.65,0.75,0.85,1,1.15,1.3];
  var zi = 4;
  try {
    var saved = parseFloat(localStorage.getItem("zoom"));
    var k = ZOOMS.indexOf(saved);
    if(k >= 0) zi = k;
  } catch(e){}
  /* تخته تمام عرض مانیتور را می‌گیرد؛ نمای فهرست برای خوانایی سطرها سقف دارد */
  function applyWidth(){
    document.documentElement.style.setProperty("--maxw",
      VIEW === "board" ? "4000px" : (VIEW === "rows" ? "2400px" : "1500px"));
  }
  function applyZoom(){
    applyWidth();
    var z = ZOOMS[zi];
    document.documentElement.style.setProperty("--z", String(z));
    $("z-val").textContent = toFa(Math.round(z*100)) + "٪";
    $("z-out").disabled = (zi === 0);
    $("z-in").disabled = (zi === ZOOMS.length - 1);
    try { localStorage.setItem("zoom", String(z)); } catch(e){}
    updateArrows();
    try { renderToday(); } catch(e){}
  }
  $("z-out").addEventListener("click", function(){ if(zi > 0){ zi--; applyZoom(); } });
  $("z-in").addEventListener("click", function(){ if(zi < ZOOMS.length-1){ zi++; applyZoom(); } });
  $("z-val").addEventListener("click", function(){ zi = 4; applyZoom(); });
  applyZoom();
  wireArrows("areatabs","area-prev","area-next");
  wireArrows("subtabs","sub-prev","sub-next");
  window.addEventListener("resize", updateArrows);
  window.addEventListener("resize", function(){ renderToday(); });

  /* ============ راه‌اندازی ============ */

  $("v-board").setAttribute("aria-pressed", VIEW === "board" ? "true" : "false");
  $("v-list").setAttribute("aria-pressed", VIEW === "list" ? "true" : "false");
  $("v-rows").setAttribute("aria-pressed", VIEW === "rows" ? "true" : "false");
  renderAll();
  note("در حال اتصال…");
  loadTimer = setTimeout(function(){
    note("داده‌ها هنوز نرسیده‌اند؛ چیزی که می‌بینید ممکن است به‌روز نباشد.", true);
  }, 10000);
  function clearLoading(){
    if(loadTimer){ clearTimeout(loadTimer); loadTimer=null; }
    note("");
  }

  /* ============ اتصال به سرور ============ */

  downloads = {
    save: function(o){
      return new Promise(function(res){
        var blob = (typeof o.data === "string")
          ? new Blob(["﻿" + o.data], {type:"text/csv;charset=utf-8"})
          : new Blob([o.data], {type:"application/octet-stream"});
        var a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = o.filename;
        document.body.appendChild(a);
        a.click();
        setTimeout(function(){ URL.revokeObjectURL(a.href); a.parentNode.removeChild(a); res(); }, 200);
      });
    }
  };
  $("x-export").hidden = false;

  /* هویتِ per-window: سرور شناسهٔ نشستِ همین صفحه را در window.__SID__ تزریق می‌کند
     (کوکیِ نشست HttpOnly است). هر پنجره آن را در sessionStorage نگه می‌دارد و با هر
     درخواستِ API می‌فرستد؛ پس دو پنجره روی یک مرورگر دو هویت دارند. */
  (function initSid(){
    var pageSid = (typeof window.__SID__ === "string") ? window.__SID__ : "";
    var urlHasK = /[?&]k=/.test(location.search);
    var stored = "";
    try { stored = sessionStorage.getItem("sid") || ""; } catch(e){}
    if((urlHasK || !stored) && pageSid){
      try { sessionStorage.setItem("sid", pageSid); } catch(e){}
    }
  })();
  function getSid(){ try { return sessionStorage.getItem("sid") || ""; } catch(e){ return ""; } }
  function withSid(url){
    var sid = getSid();
    if(!sid) return url;
    return url + (url.indexOf("?") >= 0 ? "&" : "?") + "sid=" + encodeURIComponent(sid);
  }
  function apiGet(url){
    return fetch(withSid(url), {credentials:"same-origin"}).then(function(r){
      if(r.status === 401 || r.status === 403) throw new Error("unauthorized");
      if(!r.ok) throw new Error("http " + r.status);
      return r.json();
    });
  }
  function apiWrite(ops){
    return fetch(withSid("api/write"), {
      method:"POST", credentials:"same-origin",
      headers:{"Content-Type":"application/json"},
      body: JSON.stringify({ops: ops})
    }).then(function(r){
      return r.json().then(function(j){
        if(!r.ok) throw new Error((j && j.error) ? j.error : ("http " + r.status));
        return j;
      }, function(){ throw new Error("http " + r.status); });
    });
  }

  function RestDB(){
    var ver = 0, docSubs = {}, colSubs = [], cur = {tasks:[], config:{}};
    var self = this;

    function fireDoc(path, cb, cached){
      var key = path.split("/")[1];
      var d = cur.config[key];
      cb({exists: !!d, data: function(){ return d || {}; },
          metadata:{fromCache: !!cached}});
    }
    function fireAll(){
      colSubs.forEach(function(cb){
        cb({docs: cur.tasks.map(function(t){
              return {id: t.id, data: function(){ return t; }};
            }),
            metadata:{fromCache:false}});
      });
      Object.keys(docSubs).forEach(function(path){
        docSubs[path].forEach(function(cb){ fireDoc(path, cb, false); });
      });
    }
    function apply(st){
      ver = st.version || 0;
      if(st.me){ ME = st.me; applyRole(); }
      if(st.options){ OPTIONS = st.options; }
      KEYWORDS = st.keywords || [];
      PERSONS = st.persons || [];
      units = st.units || [];
      umembers = st.umembers || [];
      syncOptions();
      cur = {tasks: st.tasks || [], config: st.config || {}};
      fireAll();
      if(document.body.classList.contains("view-persons") && !pmState.editing) renderPersonsModule();
      if(document.body.classList.contains("view-projects") && !pjFocused()) renderProjectsModule();
    }
    function refresh(){ return apiGet("api/state?since=0").then(apply); }
    function poll(){
      apiGet("api/state?since=" + ver).then(function(st){
        if(st.unchanged) ver = st.version || ver;
        else apply(st);
        setTimeout(poll, 120);
      }, function(e){
        if(String(e.message) === "unauthorized"){
          writable = false;
          note("این لینک معتبر نیست. لینک شخصی خودتان را باز کنید.", true);
          return;
        }
        note("ارتباط با سرور قطع شده؛ دوباره تلاش می‌کنم.", true);
        setTimeout(poll, 4000);
      });
    }

    self.start = function(){ return refresh().then(function(){ poll(); }); };
    self.doc = function(path){
      return {
        set:    function(d){ return apiWrite([{op:"set",    path:path, data:d}]).then(refresh); },
        update: function(d){ return apiWrite([{op:"update", path:path, data:d}]).then(refresh); },
        "delete": function(){ return apiWrite([{op:"delete", path:path}]).then(refresh); },
        onSnapshot: function(cb){
          (docSubs[path] = docSubs[path] || []).push(cb);
          fireDoc(path, cb, true);
        }
      };
    };
    self.batch = function(ops){
      var i = 0, chunks = [];
      for(i = 0; i < ops.length; i += 50) chunks.push(ops.slice(i, i + 50));
      return chunks.reduce(function(pr, c){
        return pr.then(function(){ return apiWrite(c); });
      }, Promise.resolve()).then(refresh);
    };
    self.collection = function(){
      return {
        add: function(d){
          var id = "t" + Date.now().toString(36) + Math.random().toString(36).slice(2,7);
          return apiWrite([{op:"set", path:"tasks/" + id, data:d}]).then(refresh);
        },
        onSnapshot: function(cb){ colSubs.push(cb); }
      };
    };
  }

  db = new RestDB();

  db.doc("config/categories").onSnapshot(function(snap){
    if(snap.exists){
      var d = snap.data();
      if(d && Array.isArray(d.areas)) cats = {areas:d.areas};
    }
    if(!snap.metadata.fromCache && tasksLoaded) clearLoading();
    renderAll();
  });

  db.doc("config/people").onSnapshot(function(snap){
    if(snap.exists){
      var d = snap.data();
      if(d && Array.isArray(d.names)) people = d.names.slice();
    }
    renderPickers(); renderPeople(); renderAcl();
  });

  db.doc("config/access").onSnapshot(function(){
    renderAcl();   // سلسله‌مراتب از st.org خوانده می‌شود؛ این فقط ماشهٔ باز-رسم است
  });

  db.collection("tasks").onSnapshot(function(snap){
    var next = snap.docs.map(function(d){
      var o = d.data() || {};
      var stg = normStage(o);
      return {
        id:d.id,
        title:o.title||"", area:o.area||"", sub:o.sub||"", due:o.due||"",
        priority: PRIOS.indexOf(o.priority)>=0 ? o.priority : "متوسط",
        person:o.person||"", assigner:o.assigner||"",
        creator:o.creator||"", isPrivate: o.isPrivate ? 1 : 0,
        collaborators: Array.isArray(o.collaborators) ? o.collaborators.slice() : [],
        progress: stg,
        num: (function(v){ var n = parseInt(v, 10); return isFinite(n) && n > 0 ? n : 0; })(o.num),
        rank: (function(v){ var n = parseInt(v, 10); return isFinite(n) && n > 0 ? n : 0; })(o.rank),
        rankDate: o.rankDate || "",
        project: o.project || "",
        keywordId: o.keywordId || "",
        size: SIZE_NAMES.indexOf(o.size) >= 0 ? o.size : "متوسط",
        pct: (function(v){ var n=Number(v); return isFinite(n) && n>0 ? Math.min(100, Math.round(n/5)*5) : 0; })(o.pct),
        remindLead:(o.remindLead===undefined||o.remindLead===null)?"":String(o.remindLead),
        remindAt:o.remindAt||"",
        reminders: Array.isArray(o.reminders) ? o.reminders : null,
        repeat:o.repeat||"",
        repeatEvery: (function(v){ var n=parseInt(v,10); return isFinite(n)&&n>=1?n:1; })(o.repeatEvery),
        repeatUnit: o.repeatUnit || "week",
        repeatDays: Array.isArray(o.repeatDays) ? o.repeatDays : [],
        repeatEnd: (o.repeatEnd === "count" || o.repeatEnd === "until") ? o.repeatEnd : "never",
        repeatCount: (function(v){ var n=parseInt(v,10); return isFinite(n)&&n>=1?n:0; })(o.repeatCount),
        repeatLeft: (function(v){ var n=parseInt(v,10); return isFinite(n)?n:null; })(o.repeatLeft),
        repeatUntil: o.repeatUntil || "",
        status: stageStatus(stg),
        doneAt:o.doneAt||"", note:o.note||"", createdAt:o.createdAt||"",
        returned: o.returned ? 1 : 0,
        seenByAssigner: (o.seenByAssigner === 0) ? 0 : 1,
        parentId: o.parentId || "",
        history: Array.isArray(o.history) ? o.history : [],
        childTotal: (function(v){ var n=parseInt(v,10); return isFinite(n)&&n>0?n:0; })(o.childTotal),
        childOpen: (function(v){ var n=parseInt(v,10); return isFinite(n)&&n>0?n:0; })(o.childOpen),
        times: Array.isArray(o.times) ? o.times : [],
        labels: Array.isArray(o.labels)
          ? o.labels.map(function(x){ return parseInt(x,10); }).filter(function(n){ return isFinite(n); })
          : []
      };
    });
    var sig = JSON.stringify(next);
    tasksLoaded = true;
    clearLoading();
    if(sig === lastSig) return;
    lastSig = sig;
    tasks = next;
    renderAll();
    backfillNums();
  });

  db.start().then(function(){}, function(){
    clearLoading(); writable = false;
    note("به سرور وصل نشد. صفحه را دوباره باز کنید.", true);
  });

})();
