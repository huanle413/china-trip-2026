/* Lịch trình tour Trung Quốc – mọi giờ tính theo GIỜ TRUNG QUỐC (UTC+8),
   không phụ thuộc giờ cài trên điện thoại. Thêm ?t=2026-12-25T15:00 vào link để xem thử. */
(function () {
  "use strict";

  var CN = 8, VN = 7, HOUR = 3600e3, MIN = 60e3;
  var WD = ["Chủ Nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];
  var WD_SHORT = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
  var KIND = { meet: "Tập trung", flight: "Chuyến bay", bus: "Di chuyển", meal: "Ăn uống", visit: "Tham quan", hotel: "Nghỉ đêm", free: "Tự do" };
  var VEHICLE = { flight: "✈️", bus: "🚌", meal: "🚌" };
  var GL_STYLE = "https://tiles.openfreemap.org/styles/liberty"; // màu giống Google Maps: đất sáng, công viên xanh, nước xanh dương
  var GL_ATTR = '<a href="https://openfreemap.org" target="_blank">OpenFreeMap</a> © <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a>';
  // Dự phòng khi máy không chạy được bản đồ vector: bản đồ ảnh Esri, tên địa danh bằng chữ Latin/tiếng Anh
  var RASTER = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}";
  var RASTER_ATTR = "Bản đồ © Esri, HERE, Garmin, © OpenStreetMap";
  // Tên trên bản đồ: ưu tiên tiếng Việt, rồi tiếng Anh, rồi phiên âm Latin. KHÔNG BAO GIỜ hiện chữ Hán:
  // chỗ nào không có tên Latin thì để trống.
  var NAME_EXPR = ["coalesce", ["get", "name:vi"], ["get", "name:en"],
    ["case", ["all", ["has", "name:latin"], ["!=", ["get", "name:latin"], ["coalesce", ["get", "name:nonlatin"], ["get", "name"], ""]]], ["get", "name:latin"], ""]];
  var ROUTE_BLUE = "#1a73e8", ROUTE_BLUE_DARK = "#1558b0", ROUTE_GREY = "#9aa0a6";
  var FLOWER = '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="currentColor"><circle cx="12" cy="6" r="3.6"/><circle cx="17.2" cy="9" r="3.6"/><circle cx="17.2" cy="15" r="3.6"/><circle cx="12" cy="18" r="3.6"/><circle cx="6.8" cy="15" r="3.6"/><circle cx="6.8" cy="9" r="3.6"/></g><circle cx="12" cy="12" r="2.6" fill="#f1d58e"/></svg>';
  var ICON_PIN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>';
  var ICON_BED = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M3 18V7M3 14h18v4M21 14v-2a3 3 0 0 0-3-3h-7v5"/><circle cx="7" cy="11" r="2"/></svg>';
  var ARROW = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 5v7H5" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>';

  /* ---------- thời gian ---------- */
  var params = new URLSearchParams(location.search);
  var fake = null;
  if (params.get("t")) { var f0 = parseCN(params.get("t")); if (!isNaN(f0)) fake = { base: f0, real: Date.now() }; }
  function now() { return fake ? fake.base + (Date.now() - fake.real) : Date.now(); }
  function parseCN(s) {
    var m = /(\d{4})-(\d\d)-(\d\d)(?:[T ](\d\d):(\d\d))?/.exec(s || "");
    if (!m) return NaN;
    return Date.UTC(+m[1], +m[2] - 1, +m[3], (+m[4] || 0) - CN, +m[5] || 0);
  }
  function P(ms, off) {
    var d = new Date(ms + (off == null ? CN : off) * HOUR);
    return { y: d.getUTCFullYear(), mo: d.getUTCMonth() + 1, d: d.getUTCDate(), h: d.getUTCHours(), mi: d.getUTCMinutes(), wd: d.getUTCDay() };
  }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function hm(ms, off) { var p = P(ms, off); return pad(p.h) + ":" + pad(p.mi); }
  function dmy(ms, off) { var p = P(ms, off); return pad(p.d) + "." + pad(p.mo); }
  function dur(ms) {
    ms = Math.max(0, ms);
    var d = Math.floor(ms / (24 * HOUR)), h = Math.floor(ms % (24 * HOUR) / HOUR), m = Math.floor(ms % HOUR / MIN);
    if (d > 0) return d + " ngày " + h + " giờ";
    if (h > 0) return h + " giờ " + pad(m) + " phút";
    return m + " phút";
  }

  /* ---------- tiện ích ---------- */
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  // "A · B · C" -> "A · B · <em>C</em>"  (nhấn nghiêng phần cuối, kiểu tạp chí)
  function fancy(t) {
    var s = String(t), m = s.match(/^(.*(?: · | → ))(.+)$/);
    return m ? esc(m[1]) + "<em>" + esc(m[2]) + "</em>" : esc(s);
  }
  function imgUrl(key, w) {
    var im = D && D.images[key]; if (!im) return "";
    var enc = encodeURIComponent(im.file);
    return "https://upload.wikimedia.org/wikipedia/commons/thumb/" + im.hash + "/" + enc + "/" + w + "px-" + enc;
  }
  function creditUrl(key) { return "https://commons.wikimedia.org/wiki/File:" + encodeURIComponent(D.images[key].file); }
  function n2(i) { return pad(i); }

  /* ---------- dữ liệu ---------- */
  var D = null, RAW = "", segs = [], places = {}, days = [];

  function prepare(data) {
    D = data; places = data.places; data.routes = data.routes || {};
    Object.keys(places).forEach(function (id) {
      var p = places[id]; p.id = id;
      if (p.lat != null) p.ll = [p.lat, p.lng];
      else if (data.cities[p.city]) { p.ll = [data.cities[p.city].lat, data.cities[p.city].lng]; p.cityOnly = true; }
    });
    segs = data.segments.map(function (s) {
      s.t0 = parseCN(s.start); s.t1 = parseCN(s.end); s.places = s.places || []; s.extra = s.extra || []; return s;
    }).sort(function (a, b) { return a.t0 - b.t0; });
    segs.forEach(function (s, i) { s.i = i; });
    days = data.days.map(function (d) { d.t0 = parseCN(d.date + "T00:00"); return d; });
  }
  function state(t) {
    if (!segs.length) return { phase: "empty" };
    if (t < segs[0].t0) return { phase: "before", next: 0 };
    if (t >= segs[segs.length - 1].t1) return { phase: "after" };
    for (var i = 0; i < segs.length; i++) {
      var s = segs[i];
      if (t >= s.t0 && t < s.t1) return { phase: "during", cur: i, next: i + 1 < segs.length ? i + 1 : null, prog: (t - s.t0) / (s.t1 - s.t0) };
    }
    for (var j = 0; j < segs.length; j++) if (segs[j].t0 > t) return { phase: "gap", next: j };
    return { phase: "after" };
  }
  function segStatus(s, t) { return t >= s.t1 ? "past" : (t >= s.t0 ? "now" : "future"); }
  function dayOf(t) {
    for (var q = 0; q < segs.length; q++) if (t >= segs[q].t0 && t < segs[q].t1) { for (var r = 0; r < days.length; r++) if (days[r].n === segs[q].day) return days[r]; }
    var p = P(t), key = p.y + "-" + pad(p.mo) + "-" + pad(p.d);
    for (var i = 0; i < days.length; i++) if (days[i].date === key) return days[i];
    return null;
  }
  function segTime(s) {
    if (s.timeText) return s.timeText;
    if (s.tz === "vn") return "khoảng " + hm(s.t0, VN) + " (giờ VN)";
    return hm(s.t0) + " – " + hm(s.t1);
  }
  function routeKey(s) { return s.route ? s.route.join("-") : null; }
  function routePts(s) {
    if (!s.route) return null;
    var a = places[s.route[0]], b = places[s.route[1]];
    if (!a || !b || !a.ll || !b.ll) return null;
    var r = D.routes[routeKey(s)];
    if (r && r.pts && r.pts.length > 1) return r.pts;
    return s.kind === "flight" ? arc(a.ll, b.ll) : [a.ll, b.ll];
  }
  function cityName(id) { var p = places[id]; var c = p && D.cities[p.city]; return c ? c.name : ""; }
  function placeName(id) { return places[id] ? places[id].name : ""; }

  /* ---------- hero / "bây giờ" ---------- */
  function renderHero(st, t) {
    var d = dayOf(t) || (st.phase === "after" ? days[days.length - 1] : days[0]);
    var img = imgUrl(d.img, 1280);
    var el = $("heroImg");
    if (el.dataset.src !== img) { el.style.backgroundImage = "url('" + img + "')"; el.dataset.src = img; }
    var p = P(d.t0);
    $("heroCap").textContent = (cityName(d.night) || d.title) + " / Ngày " + n2(d.n) + " · " + pad(p.d) + "." + pad(p.mo);
    renderNow(st, t);
  }
  function renderNow(st, t) {
    var h = "";
    if (st.phase === "before") {
      var first = segs[0];
      h += '<p class="eyebrow mono">Sắp khởi hành</p>';
      h += "<h1>Còn <em>" + esc(dur(first.t0 - t)) + ".</em></h1>";
      h += '<p class="lede">' + esc(first.title) + " · " + esc(WD[P(first.t0, VN).wd]) + " " + esc(dmy(first.t0, VN)) + ", " + esc(segTime(first)) + ".</p>";
      h += '<button class="btn" data-go="0">Xem lịch trình ' + ARROW + "</button>";
    } else if (st.phase === "after") {
      h += '<p class="eyebrow mono">Chuyến đi đã kết thúc</p>';
      h += "<h1>Cả đoàn đã về <em>Sài Gòn.</em></h1>";
      h += '<p class="lede">Kéo xuống để xem lại toàn bộ hành trình 5 ngày.</p>';
    } else {
      var cur = st.phase === "during" ? segs[st.cur] : null;
      var nx = st.next != null ? segs[st.next] : null;
      if (cur) {
        h += '<p class="eyebrow mono"><span class="live"></span>Bây giờ · ' + esc(cur.slot) + " · " + esc(segTime(cur)) + "</p>";
        h += "<h1>" + fancy(cur.title) + "</h1>";
        var sub = cur.route ? placeName(cur.route[0]) + " → " + placeName(cur.route[1]) : cur.places.map(placeName).filter(Boolean).join(" · ");
        if (sub && sub !== cur.title) h += '<p class="lede">' + esc(sub) + "</p>";
        h += '<div class="progress"><i style="width:' + Math.round(st.prog * 100) + '%"></i></div>';
        h += '<div class="progress-txt">' + (cur.exact ? "còn khoảng " + esc(dur(cur.t1 - t)) : "đến khoảng " + esc(cur.tz === "vn" ? hm(cur.t1, VN) + " giờ VN" : hm(cur.t1))) + "</div>";
      } else {
        h += '<p class="eyebrow mono">Đang nghỉ giữa chương trình</p>';
      }
      if (nx) h += '<div class="next"><span class="mono">Tiếp theo · ' + esc(nx.slot) + " · " + esc(nx.timeText || "khoảng " + hm(nx.t0)) + '</span><div class="next-title">' + esc(nx.title) + "</div></div>";
      h += '<button class="btn" data-go="' + (cur ? cur.i : st.next) + '">Xem chi tiết ' + ARROW + "</button>";
    }
    $("nowbox").innerHTML = h;
  }
  function renderBand() {
    var names = ["Thượng Hải", "Ô Trấn", "Hồ Thanh Sơn", "Tây Hồ", "Hàng Châu", "Bến Thượng Hải", "Lục Gia Chủy"];
    var one = names.map(function (n) { return '<span class="band-item">' + esc(n) + FLOWER + "</span>"; }).join("");
    $("band").innerHTML = one + one;
  }

  /* ---------- ngày + các dòng lịch ---------- */
  function stopHtml(id, small) {
    var p = places[id]; if (!p) return "";
    var ph = p.img ? '<div class="ph" style="background-image:url(\'' + imgUrl(p.img, small ? 330 : 500) + '\')" role="img" aria-label="' + esc(p.name) + '"></div>'
                   : '<div class="ph none" aria-hidden="true">' + (p.hotel ? ICON_BED : ICON_PIN) + "</div>";
    var h = '<div class="stop">' + ph + "<div>";
    h += "<h4>" + esc(p.name) + "</h4>";
    if (p.desc) h += "<p>" + esc(p.desc) + "</p>";
    if (p.address) h += '<div class="addr">' + esc(p.address) + "</div>";
    return h + "</div></div>";
  }
  function stopsFor(s) {
    if (s.kind === "meal" && s.places.length === 1 && !(places[s.places[0]] || {}).hotel) return [];
    return s.places;
  }
  function renderTimeline() {
    var t = now(), today = dayOf(t), nav = "", tl = "";
    days.forEach(function (d) {
      var p = P(d.t0), isToday = today && today.n === d.n, night = d.night && places[d.night];
      nav += '<button class="day-chip' + (isToday ? " today" : "") + '" data-day="' + d.n + '"><span class="mono">' + (isToday ? "Hôm nay" : "Ngày " + n2(d.n)) + "</span><b>" + WD_SHORT[p.wd] + " " + pad(p.d) + "." + pad(p.mo) + "</b></button>";
      tl += '<section class="day" id="day-' + d.n + '"><header class="day-head">';
      tl += '<p class="mono">' + n2(d.n) + " / " + WD[p.wd] + " " + pad(p.d) + "." + pad(p.mo) + (isToday ? ' <span class="tag-today">Hôm nay</span>' : "") + "</p>";
      tl += "<h2>" + fancy(d.title) + "</h2>";
      tl += '<p class="day-meta">' + esc(d.meals) + (night ? " · Nghỉ đêm: " + esc(night.name) : " · " + esc(d.nightText || "Bay về TP.HCM")) + "</p></header>";
      tl += '<figure class="day-photo"><div class="bg" style="background-image:url(\'' + imgUrl(d.img, 960) + '\')"></div><figcaption class="mono">' + esc(d.title) + "</figcaption></figure>";
      tl += '<ol class="rows">';
      var k = 0;
      segs.filter(function (s) { return s.day === d.n; }).forEach(function (s) {
        k++;
        var r = D.routes[routeKey(s)];
        tl += '<li class="row" id="seg-' + s.i + '" data-i="' + s.i + '"><div class="row-num mono">' + n2(k) + '</div><div class="row-body">';
        tl += '<div class="row-top"><span class="mono slot">' + esc(s.slot) + " · " + esc(KIND[s.kind] || "") + '</span><span class="row-time">' + esc(segTime(s)) + "</span></div>";
        tl += "<h3>" + esc(s.title) + "</h3>";
        tl += '<span class="badge" hidden></span>';
        if (s.note) tl += '<p class="note">' + esc(s.note) + "</p>";
        if (s.route && s.kind !== "flight") tl += '<div class="route-info">' + esc(placeName(s.route[0])) + " → " + esc(placeName(s.route[1])) + (r && r.km ? " · khoảng " + r.km + " km" : "") + "</div>";
        tl += '<div class="prog-slot"></div>';
        var st = stopsFor(s);
        if (st.length) tl += '<div class="stops">' + st.map(function (id) { return stopHtml(id); }).join("") + "</div>";
        if (s.extra.length) tl += '<div class="extras"><div class="extras-h mono">' + (s.kind === "free" ? "Lựa chọn tự túc" : "Đọc thêm") + '</div><div class="stops">' + s.extra.map(function (id) { return stopHtml(id, true); }).join("") + "</div></div>";
        tl += "</div></li>";
      });
      tl += "</ol></section>";
    });
    $("dayNav").innerHTML = nav;
    $("timeline").innerHTML = tl;
    renderFooter();
  }
  function renderFooter() {
    var L0 = D.trip.leader;
    $("foot").innerHTML =
      '<p class="mono">Liên hệ / Khi cần</p>' +
      "<h2>Có gì cần, gọi <em>trưởng đoàn.</em></h2>" +
      '<a class="tel" href="tel:' + esc(L0.phone) + '">' + esc(L0.phoneDisplay) + "</a>" +
      "<p>" + esc(L0.role) + " " + esc(L0.name) + "</p>" +
      '<hr class="rule">' +
      '<p class="mono">Chuyến bay</p><p>' + esc(D.trip.flights) + "</p>" +
      "<p>Giờ trên trang là <b>giờ Trung Quốc</b> (nhanh hơn Việt Nam 1 tiếng) và chỉ là dự kiến theo buổi. Thứ tự tham quan có thể thay đổi theo hướng dẫn viên.</p>" +
      '<p class="mono" style="margin-top:14px">Cập nhật ' + esc(D.updated) + "</p>" +
      '<hr class="rule"><div class="credits">Ảnh minh họa: Wikimedia Commons (CC BY / CC BY-SA).<br>Bản đồ: OpenFreeMap, © OpenMapTiles, © OpenStreetMap contributors (dự phòng: Esri). Tuyến đường: OSRM.</div>';
  }

  /* ---------- cập nhật mỗi 15 giây ---------- */
  var lastCur = -2, lastDayKey = "";
  function tick() {
    var t = now(), st = state(t), p = P(t);
    $("clockTime").textContent = hm(t);
    $("clockMeta").textContent = WD_SHORT[p.wd] + " " + pad(p.d) + "." + pad(p.mo) + " · VN " + hm(t, VN);
    var dk = p.y + "-" + p.mo + "-" + p.d;
    if (lastDayKey && dk !== lastDayKey) { lastDayKey = dk; renderTimeline(); bindRows(); }
    lastDayKey = dk;

    segs.forEach(function (s) {
      var el = $("seg-" + s.i); if (!el) return;
      var stt = segStatus(s, t), isNext = st.next === s.i && stt === "future";
      el.classList.toggle("past", stt === "past");
      el.classList.toggle("now", stt === "now");
      var b = el.querySelector(".badge");
      if (stt === "now") { b.hidden = false; b.className = "badge now"; b.textContent = "● Đang diễn ra"; }
      else if (isNext) { b.hidden = false; b.className = "badge next"; b.textContent = "Tiếp theo"; }
      else if (stt === "past") { b.hidden = false; b.className = "badge done"; b.textContent = "✓ Đã xong"; }
      else b.hidden = true;
      var slot = el.querySelector(".prog-slot");
      if (stt === "now") {
        var pr = (t - s.t0) / (s.t1 - s.t0);
        slot.innerHTML = '<div class="progress"><i style="width:' + Math.round(pr * 100) + '%"></i></div><div class="progress-txt">' +
          (s.exact ? "còn khoảng " + esc(dur(s.t1 - t)) : "đến khoảng " + esc(s.tz === "vn" ? hm(s.t1, VN) + " giờ VN" : hm(s.t1))) + "</div>";
      } else if (slot.innerHTML) slot.innerHTML = "";
    });
    renderHero(st, t);
    updateMapStatus(st, t);

    var curKey = st.phase === "during" ? st.cur : (st.phase === "gap" ? -1 : -3);
    if (curKey !== lastCur) {
      var first = lastCur === -2; lastCur = curKey;
      if (!first && Date.now() - lastUserScroll > 3 * MIN) goNow(true);
    }
  }

  /* ---------- bản đồ ---------- */
  var map, inset, insetRect, insetDot, markers = {}, routeLines = [], vehicle = null, focused = null;

  // Sửa style bản đồ TRƯỚC khi vẽ, để không bao giờ lóe lên chữ Hán
  function transformStyle(style, noLabels) {
    (style.layers || []).forEach(function (l) {
      if (l.type !== "symbol") return;
      l.layout = l.layout || {}; l.paint = l.paint || {};
      if (noLabels) { l.layout.visibility = "none"; return; }
      var tf = l.layout["text-field"];
      if (tf && JSON.stringify(tf).indexOf("name") >= 0) l.layout["text-field"] = NAME_EXPR;
      if (tf) {
        l.paint["text-halo-color"] = "#ffffff";
        l.paint["text-halo-width"] = 1.6;
        // chữ to hơn cho người lớn tuổi dễ đọc
        var id = l.id;
        if (/city|capital/.test(id)) l.layout["text-size"] = ["interpolate", ["linear"], ["zoom"], 4, 13, 8, 17, 12, 20];
        else if (/town|village|place|label_other/.test(id)) l.layout["text-size"] = ["interpolate", ["linear"], ["zoom"], 8, 13, 13, 16];
        else if (/water/.test(id)) l.layout["text-size"] = 14;
        else if (/highway-name|road|street|transportation_name/.test(id) && !/shield/.test(id)) l.layout["text-size"] = ["interpolate", ["linear"], ["zoom"], 12, 12, 16, 15];
      }
    });
    return style;
  }
  function webglOK() {
    try { var c = document.createElement("canvas"); return !!(window.maplibregl && L.maplibreGL && (c.getContext("webgl2") || c.getContext("webgl"))); } catch (e) { return false; }
  }
  var styleCache = null;
  function getStyle() {
    if (!styleCache) styleCache = fetch(GL_STYLE).then(function (r) { if (!r.ok) throw new Error("style"); return r.json(); });
    return styleCache.then(function (s) { return JSON.parse(JSON.stringify(s)); });
  }
  function baseLayer(target, noLabels) {
    if (!webglOK()) { rasterLayer(target, noLabels); return; }
    var settled = false;
    var timer = setTimeout(function () { if (!settled) { settled = true; rasterLayer(target, noLabels); } }, 9000);
    getStyle().then(function (style) {
      if (settled) return;
      settled = true; clearTimeout(timer);
      var gl = L.maplibreGL({ style: transformStyle(style, noLabels), attribution: noLabels ? "" : GL_ATTR, interactive: false });
      gl.addTo(target);
      if (!noLabels) window.__tripGL = gl.getMaplibreMap();
    }).catch(function () { if (!settled) { settled = true; clearTimeout(timer); rasterLayer(target, noLabels); } });
  }
  function rasterLayer(target, noLabels) {
    L.tileLayer(RASTER, { maxZoom: 18, attribution: noLabels ? "" : RASTER_ATTR, className: "tiles" }).addTo(target);
  }
  function initMap() {
    map = L.map("map", { zoomControl: false, attributionControl: false, minZoom: 3, maxZoom: 17, zoomSnap: 0.25 });
    map.setView([30.9, 120.8], 7);
    baseLayer(map, false);
    L.control.zoom({ position: "bottomright" }).addTo(map);

    inset = L.map("inset", { zoomControl: false, attributionControl: false, dragging: false, scrollWheelZoom: false, doubleClickZoom: false, boxZoom: false, keyboard: false, touchZoom: false, zoomSnap: 0 });
    var big = window.matchMedia("(min-width: 960px)").matches;
    inset.setView([33.5, 106], big ? 2.1 : 1.7);
    baseLayer(inset, true);
    insetRect = L.rectangle(map.getBounds(), { color: "#6a1e2c", weight: 2, fillOpacity: 0.15, interactive: false }).addTo(inset);
    insetDot = L.marker(map.getCenter(), { icon: L.divIcon({ className: "", html: '<div class="ins-dot"></div>', iconSize: [0, 0] }), interactive: false }).addTo(inset);
    map.on("move zoom", syncInset);
  }
  function mapVisible() { return !document.body.classList.contains("map-off") || window.matchMedia("(min-width: 960px)").matches; }
  function syncInset() {
    if (!mapVisible()) return;
    var b = map.getBounds(); insetRect.setBounds(b); insetDot.setLatLng(map.getCenter());
    var small = (b.getEast() - b.getWest()) < 3;
    insetRect.setStyle({ opacity: small ? 0 : 1, fillOpacity: small ? 0 : 0.15 });
  }
  function buildMapLayers() {
    Object.keys(markers).forEach(function (k) { map.removeLayer(markers[k]); });
    routeLines.forEach(function (r) { map.removeLayer(r.casing); map.removeLayer(r.line); });
    markers = {}; routeLines = [];
    var extraIds = {};
    segs.forEach(function (s) { s.extra.forEach(function (id) { extraIds[id] = 1; }); });
    segs.forEach(function (s) {
      var pts = routePts(s); if (!pts) return;
      var casing = L.polyline(pts, { color: "#ffffff", weight: 7, opacity: 0.9, interactive: false, lineJoin: "round", lineCap: "round" }).addTo(map);
      var line = L.polyline(pts, { color: ROUTE_GREY, weight: 3.5, opacity: 0.9, dashArray: "1 7", lineCap: "round", lineJoin: "round", interactive: false }).addTo(map);
      routeLines.push({ seg: s, casing: casing, line: line, pts: pts });
    });
    Object.keys(places).forEach(function (id) {
      var p = places[id];
      if (!p.ll || p.cityOnly) return;
      var m = L.marker(p.ll, { icon: L.divIcon({ className: "pin" + (extraIds[id] ? " extra" : ""), html: '<span class="dot"></span><span class="drop"></span><span class="lbl">' + esc(p.name) + "</span>", iconSize: null }), keyboard: false, riseOnHover: true });
      m.on("click", function () { var s = segs.find(function (x) { return x.places.indexOf(id) >= 0 || x.extra.indexOf(id) >= 0; }); if (s) scrollToSeg(s.i, true); });
      m.addTo(map); markers[id] = m;
    });
  }
  function arc(a, b) {
    var mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], dx = b[1] - a[1], dy = b[0] - a[0];
    var c = [mid[0] + dx * 0.18, mid[1] - dy * 0.18], out = [];
    for (var i = 0; i <= 40; i++) { var u = i / 40; out.push([(1 - u) * (1 - u) * a[0] + 2 * (1 - u) * u * c[0] + u * u * b[0], (1 - u) * (1 - u) * a[1] + 2 * (1 - u) * u * c[1] + u * u * b[1]]); }
    return out;
  }
  function along(pts, u) {
    var lens = [], total = 0;
    for (var i = 1; i < pts.length; i++) { var l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); lens.push(l); total += l; }
    var target = total * Math.max(0, Math.min(1, u));
    for (var j = 0; j < lens.length; j++) {
      if (target <= lens[j]) { var r = lens[j] ? target / lens[j] : 0; return [pts[j][0] + (pts[j + 1][0] - pts[j][0]) * r, pts[j][1] + (pts[j + 1][1] - pts[j][1]) * r]; }
      target -= lens[j];
    }
    return pts[pts.length - 1];
  }
  function updateMapStatus(st, t) {
    var pastIds = {}, futIds = {}, focusIds = {};
    segs.forEach(function (s) {
      var stt = segStatus(s, t);
      s.places.concat(s.route || []).forEach(function (id) { if (stt === "past") pastIds[id] = 1; else futIds[id] = 1; });
    });
    if (typeof focused === "number" && segs[focused]) segs[focused].places.concat(segs[focused].extra, segs[focused].route || []).forEach(function (id) { focusIds[id] = 1; });
    var cur = st.phase === "during" ? segs[st.cur] : null;
    Object.keys(markers).forEach(function (id) {
      var el = markers[id].getElement(); if (!el) return;
      var w = id === "wuzhen";
      var isNow = cur && (cur.places.indexOf(id) >= 0);
      var isFocus = !!focusIds[id];
      el.classList.toggle("now", !!isNow);
      el.classList.toggle("focus", !!isFocus);
      el.classList.toggle("past", !isNow && !!pastIds[id] && !futIds[id]);
      markers[id].setZIndexOffset(isNow ? 1000 : (isFocus ? 500 : 0));
    });
    // Tuyến đang đi hoặc đang xem: tô xanh dương đậm như chỉ đường Google Maps; các tuyến khác màu xám
    var hiSeg = (typeof focused === "number" && segs[focused] && segs[focused].route) ? segs[focused] : (cur && cur.route ? cur : null);
    routeLines.forEach(function (r) {
      var stt = segStatus(r.seg, t), hi = hiSeg === r.seg, fl = r.seg.kind === "flight";
      if (hi) {
        r.casing.setStyle(fl ? { opacity: 0 } : { color: ROUTE_BLUE_DARK, weight: 11, opacity: 1 });
        r.line.setStyle(fl ? { color: ROUTE_BLUE, weight: 4, opacity: 1, dashArray: "2 9" } : { color: ROUTE_BLUE, weight: 7, opacity: 1, dashArray: null });
        r.casing.bringToFront(); r.line.bringToFront();
      } else {
        r.casing.setStyle({ color: "#ffffff", weight: 7, opacity: fl ? 0 : 0.9 });
        r.line.setStyle(stt === "past" ? { color: "#8e949a", weight: 3.5, opacity: 0.9, dashArray: fl ? "2 9" : null }
          : { color: "#aab0b6", weight: 3.5, opacity: 0.9, dashArray: "1 7" });
      }
    });
    Object.keys(markers).forEach(function (id) {
      var el = markers[id].getElement(); if (!el) return;
      var isO = !!hiSeg && hiSeg.route[0] === id, isD = !!hiSeg && hiSeg.route[1] === id;
      el.classList.toggle("origin", isO && !isD);
      el.classList.toggle("dest", isD);
      if (isO || isD) markers[id].setZIndexOffset(1500);
    });
    var rl = cur && routeLines.find(function (r) { return r.seg === cur; });
    if (rl) {
      var pos = along(rl.pts, st.prog), html = '<div class="vehicle">' + (VEHICLE[cur.kind] || "🚌") + "</div>";
      if (!vehicle) vehicle = L.marker(pos, { icon: L.divIcon({ className: "", html: html, iconSize: [0, 0] }), interactive: false, zIndexOffset: 2000 }).addTo(map);
      else vehicle.setLatLng(pos);
    } else if (vehicle) { map.removeLayer(vehicle); vehicle = null; }
  }
  function setCaption(txt) { $("mapCaption").innerHTML = txt ? "<span>" + esc(txt) + "</span>" : ""; }

  function focusSeg(i, instant) {
    if (focused === i && !instant) return;
    focused = i;
    document.querySelectorAll(".row.focus").forEach(function (e) { e.classList.remove("focus"); });
    var el = $("seg-" + i); if (el) el.classList.add("focus");
    var s = segs[i];
    document.querySelectorAll(".day-chip").forEach(function (c) { c.classList.toggle("active", +c.dataset.day === s.day); });
    var chip = document.querySelector('.day-chip[data-day="' + s.day + '"]');
    if (chip) $("dayNav").scrollTo({ left: chip.offsetLeft - 20, behavior: "smooth" });
    updateMapStatus(state(now()), now());

    if (!mapVisible()) return; // bản đồ đang ẩn: không di chuyển bản đồ
    var lls = [], pts = routePts(s);
    if (pts) lls = lls.concat(pts);
    s.places.forEach(function (id) { var p = places[id]; if (p && p.ll && !(pts && p.cityOnly)) lls.push(p.ll); });
    if (!lls.length) { var c = D.cities.shanghai; lls.push([c.lat, c.lng]); }
    var desktop = window.matchMedia("(min-width: 960px)").matches;
    var opts = { animate: !instant, duration: 0.9, paddingTopLeft: [desktop ? 60 : 30, desktop ? 120 : 100], paddingBottomRight: [desktop ? 190 : 120, desktop ? 160 : (document.body.classList.contains("map-lg") ? 84 : 40)], maxZoom: 14 };
    if (lls.length === 1) {
      var p0 = s.places.map(function (id) { return places[id]; }).filter(Boolean)[0];
      var z = p0 && p0.cityOnly ? 11 : (p0 && p0.hotel ? 13 : 14);
      if (!s.places.length) z = 10;
      instant ? map.setView(lls[0], z) : map.flyTo(lls[0], z, { duration: 0.9 });
    } else {
      var b = L.latLngBounds(lls);
      instant ? map.fitBounds(b, opts) : map.flyToBounds(b, opts);
    }
    if (s.route) { var rr = D.routes[routeKey(s)]; setCaption((s.kind === "flight" ? "✈️ " : "🚌 ") + placeName(s.route[0]) + " → " + placeName(s.route[1]) + (rr && rr.km ? " · " + rr.km + " km" : "")); }
    else {
      var cities = [];
      s.places.forEach(function (id) { var n = cityName(id); if (n && cities.indexOf(n) < 0) cities.push(n); });
      setCaption((cities.length ? cities.join(", ") + " · " : "") + s.title);
    }
  }
  function showOverview() {
    focused = "ov";
    document.querySelectorAll(".row.focus").forEach(function (e) { e.classList.remove("focus"); });
    if (!mapVisible()) return;
    var lls = Object.keys(places).map(function (k) { return places[k]; }).filter(function (p) { return p.ll && !p.cityOnly && p.id !== "sgn" && p.id !== "songcheng" && p.id !== "disney"; }).map(function (p) { return p.ll; });
    map.flyToBounds(L.latLngBounds(lls), { padding: [40, 40], duration: 0.9 });
    setCaption("Toàn tuyến: Thượng Hải → Ô Trấn → Hàng Châu → Thượng Hải");
    updateMapStatus(state(now()), now());
  }

  /* ---------- cuộn ---------- */
  var raf = 0, lastUserScroll = 0, programmatic = 0;
  function focusLineY() {
    var desktop = window.matchMedia("(min-width: 960px)").matches;
    return desktop ? 76 + window.innerHeight * 0.28 : $("mapwrap").getBoundingClientRect().bottom + 110;
  }
  var lastY = 0;
  function autoHideTop() {
    var y = window.scrollY, d = y - lastY;
    if (Math.abs(d) < 6) return;
    if (Date.now() < programmatic) { lastY = y; return; } // trang tự cuộn (nút Lịch trình…): không ẩn
    if (d > 0 && y > 60) document.body.classList.add("top-hidden");   // vuốt xuống: ẩn thanh tiêu đề
    else if (d < 0) document.body.classList.remove("top-hidden");      // vuốt lên: hiện lại
    lastY = y;
  }
  function onScroll() {
    autoHideTop();
    if (Date.now() > programmatic) lastUserScroll = Date.now();
    if (raf) return;
    raf = requestAnimationFrame(function () {
      raf = 0;
      var y = focusLineY(), best = null, rows = document.querySelectorAll(".row");
      for (var k = 0; k < rows.length; k++) { if (rows[k].getBoundingClientRect().top <= y) best = rows[k]; else break; }
      if (!best) {
        if ($("hero").getBoundingClientRect().bottom > y) {
          var st = state(now());
          if (st.phase === "during") { if (focused !== st.cur) focusSeg(st.cur); }
          else if (focused !== "ov") showOverview();
        }
        return;
      }
      var i = +best.dataset.i;
      if (i !== focused) focusSeg(i);
    });
  }
  function scrollToSeg(i, smooth) {
    var el = $("seg-" + i); if (!el) return;
    var y = el.getBoundingClientRect().top + window.scrollY - (focusLineY() - 30);
    programmatic = Date.now() + 1500;
    window.scrollTo({ top: Math.max(0, y), behavior: smooth ? "smooth" : "auto" });
    focusSeg(i, !smooth);
  }
  function goNow(smooth) {
    var st = state(now());
    if (st.phase === "during") scrollToSeg(st.cur, smooth);
    else if (st.phase === "gap") scrollToSeg(st.next, smooth);
    else { programmatic = Date.now() + 1500; window.scrollTo({ top: 0, behavior: smooth ? "smooth" : "auto" }); showOverview(); }
  }
  function bindRows() {
    document.querySelectorAll(".day-chip").forEach(function (c) {
      c.addEventListener("click", function () {
        var first = segs.find(function (s) { return s.day === +c.dataset.day; }), sec = $("day-" + c.dataset.day);
        if (!sec || !first) return;
        var y = sec.getBoundingClientRect().top + window.scrollY - (focusLineY() - 80);
        programmatic = Date.now() + 1500;
        window.scrollTo({ top: Math.max(0, y), behavior: "smooth" });
        focusSeg(first.i);
      });
    });
    document.querySelectorAll(".row").forEach(function (r) {
      r.addEventListener("click", function (e) { if (e.target.closest("a")) return; focusSeg(+r.dataset.i); });
    });
  }

  /* ---------- màn hình "Đưa tài xế" ---------- */
  function hotelsInOrder() { var list = []; days.forEach(function (d) { if (d.night && list.indexOf(d.night) < 0) list.push(d.night); }); return list; }
  function tonightHotel(t) {
    if (state(t).phase === "before") return hotelsInOrder()[0];
    var hs = segs.filter(function (s) { return s.kind === "hotel" && s.t1 > t; });
    if (hs.length) return hs[0].places[0];
    // sáng ngày về: vẫn hiện khách sạn đêm qua cho tới khi trả phòng (khoảng 3 tiếng)
    var past = segs.filter(function (s) { return s.kind === "hotel" && s.t1 <= t && t - s.t1 < 3 * HOUR; });
    return past.length ? past[past.length - 1].places[0] : null;
  }
  function hotelBlock(id, big) {
    var p = places[id]; if (!p) return "";
    var city = D.cities[p.city] || {}, h = '<div class="' + (big ? "hotel-big" : "hotel-small") + '">';
    if (big) h += '<span class="mono">Khách sạn tối nay</span>';
    h += '<div class="zh-name">' + esc(p.zh || (city.zh || "") + " 酒店") + "</div>";
    if (p.addressZh) h += '<div class="zh-addr">' + esc(p.addressZh) + "</div>";
    h += '<div class="vi">' + esc(p.name) + (p.address ? " · " + esc(p.address) : "") + (p.pending ? " · <b>Chưa có tên chính xác – hỏi trưởng đoàn</b>" : "") + "</div>";
    return h + "</div>";
  }
  function fmtPhone(ph) { return ph.replace(/^\+84(\d{3})(\d{3})(\d{3})$/, "+84 $1 $2 $3"); }
  function openSheet(title, html) {
    $("sheetTitle").textContent = title;
    $("sheetBody").innerHTML = html;
    var dlg = $("sheet"); dlg.scrollTop = 0;
    if (dlg.showModal) { if (!dlg.open) dlg.showModal(); } else dlg.setAttribute("open", "");
  }
  // Tab "Giao tiếp": khách sạn tối nay + các nhóm câu nói, bấm vào nhóm nào thì xổ ra nhóm đó
  function openTalk() {
    var t = now(), tn = tonightHotel(t), h = "";
    h += tn ? hotelBlock(tn, true) : '<div class="hotel-big"><span class="mono">Hôm nay</span><div class="zh-name">今天回越南</div><div class="vi">Hôm nay về nước – liên hệ trưởng đoàn nếu cần.</div></div>';
    h += '<p class="sec-h mono">Câu giao tiếp theo tình huống · bấm để mở</p>';
    (D.phraseGroups || []).forEach(function (g) {
      h += '<details class="pg"><summary><span>' + esc(g.title) + '</span><span class="pg-n">' + g.items.length + " câu</span></summary>";
      g.items.forEach(function (ph) {
        h += '<div class="phrase"><div class="z">' + esc(ph.zh) + "</div>" + (ph.py ? '<div class="py">' + esc(ph.py) + "</div>" : "") + '<div class="v">' + esc(ph.vi) + "</div></div>";
      });
      h += "</details>";
    });
    var others = hotelsInOrder().filter(function (id) { return id !== tn; });
    if (others.length) { h += '<details class="pg"><summary><span>Các khách sạn khác trong tour</span></summary>'; others.forEach(function (id) { h += hotelBlock(id, false); }); h += "</details>"; }
    openSheet("Đưa màn hình này cho tài xế hoặc người địa phương", h);
    // chỉ mở một nhóm một lúc cho gọn
    document.querySelectorAll("#sheetBody details.pg").forEach(function (d) {
      d.addEventListener("toggle", function () { if (d.open) document.querySelectorAll("#sheetBody details.pg").forEach(function (o) { if (o !== d) o.open = false; }); });
    });
  }
  // Tab "Liên hệ": chỉ gọi khi bấm vào ô số điện thoại
  function openContact() {
    var L0 = D.trip.leader, C = D.company || {}, h = "";
    h += '<div class="contact-card"><span class="mono">Công ty du lịch</span><div class="c-name">' + esc(C.name || "") + "</div>" + (C.program ? '<div class="c-sub">' + esc(C.program) + "</div>" : "") + "</div>";
    if (C.phone) h += '<a class="call-block" href="tel:' + esc(C.phone) + '"><span class="mono">Tổng đài công ty · bấm để gọi</span><span class="num">' + esc(C.phoneDisplay || C.phone) + "</span>" + (C.hint ? '<span class="hint">' + esc(C.hint) + "</span>" : "") + "</a>";
    h += '<div class="contact-card"><span class="mono">' + esc(L0.role) + '</span><div class="c-name">' + esc(L0.name) + "</div></div>";
    h += '<a class="call-block" href="tel:' + esc(L0.phone) + '"><span class="mono">Số điện thoại · bấm để gọi</span><span class="num">' + esc(L0.phoneDisplay || fmtPhone(L0.phone)) + '</span><span class="hint">Gọi từ Trung Quốc: ' + esc(fmtPhone(L0.phone)) + "</span></a>";
    h += '<p class="sec-h mono">Số khẩn cấp tại Trung Quốc</p>';
    h += '<div class="sos"><a href="tel:110"><b>110</b><span>Cảnh sát</span></a><a href="tel:120"><b>120</b><span>Cấp cứu</span></a><a href="tel:119"><b>119</b><span>Cứu hỏa</span></a></div>';
    openSheet("Liên hệ", h);
  }

  /* ---------- cỡ bản đồ: Lớn / Vừa / Nhỏ / Ẩn ---------- */
  function setMapSize(size, save) {
    ["lg", "off"].forEach(function (k) { document.body.classList.toggle("map-" + k, size === k); });
    $("btnShowMap").hidden = size !== "off";
    document.querySelectorAll("#sizeMenu > button[data-size]").forEach(function (b) { b.classList.toggle("on", b.dataset.size === size); });
    if (save) { try { localStorage.setItem("mapSize", size); } catch (e) {} }
    setTimeout(function () { if (!mapVisible()) return; map.invalidateSize(); inset.invalidateSize(); if (typeof focused === "number") focusSeg(focused, true); else showOverview(); }, 330);
  }
  function closeSizeMenu() { $("sizeMenu").hidden = true; $("btnMapSize").setAttribute("aria-expanded", "false"); }
  function initMapSize() {
    var saved = "md"; try { saved = localStorage.getItem("mapSize") || "md"; if (saved === "sm") saved = "md"; } catch (e) {}
    setMapSize(saved, false);
    $("btnMapSize").addEventListener("click", function (e) {
      e.stopPropagation();
      var m = $("sizeMenu"), open = m.hidden;
      m.hidden = !open; this.setAttribute("aria-expanded", String(open));
    });
    document.querySelectorAll("#sizeMenu > button[data-size]").forEach(function (b) {
      b.addEventListener("click", function (e) {
        e.stopPropagation();
        setMapSize(b.dataset.size, true); closeSizeMenu();
      });
    });
    $("btnShowMap").addEventListener("click", function () { setMapSize("md", true); });
    document.addEventListener("click", function (e) { if (!e.target.closest("#sizeMenu") && !$("sizeMenu").hidden) closeSizeMenu(); });
  }

  /* ---------- khởi động ---------- */
  function load(cb) { fetch("itinerary.json", { cache: "no-cache" }).then(function (r) { return r.text(); }).then(cb).catch(function () { cb(null); }); }
  function syncTop() {
    var h = document.querySelector(".masthead").offsetHeight;
    if (h) document.documentElement.style.setProperty("--top", h + "px");
  }
  function boot(txt) {
    syncTop();
    RAW = txt; prepare(JSON.parse(txt));
    if (fake) { var bar = $("demo"); bar.hidden = false; document.body.classList.add("demo-on"); bar.innerHTML = "Xem thử lúc " + esc(params.get("t").replace("T", " ")) + ' (giờ TQ) · <a href="' + location.pathname + '">Về giờ thật</a>'; }
    renderBand(); renderTimeline(); initMap(); buildMapLayers(); bindRows(); tick();
    requestAnimationFrame(function () { goNow(false); });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", function () { syncTop(); map.invalidateSize(); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { syncTop(); map.invalidateSize(); });
    $("btnNow").addEventListener("click", function () { var d = $("sheet"); if (d.open) { d.close ? d.close() : d.removeAttribute("open"); } goNow(true); });
    $("toTop").addEventListener("click", function (e) { e.preventDefault(); programmatic = Date.now() + 1500; window.scrollTo({ top: 0, behavior: "smooth" }); });
    $("btnOverview").addEventListener("click", showOverview);
    initMapSize();
    $("btnTalk").addEventListener("click", openTalk);
    $("btnContact").addEventListener("click", openContact);
    $("sheetClose").addEventListener("click", function () { var d = $("sheet"); d.close ? d.close() : d.removeAttribute("open"); });
    $("nowbox").addEventListener("click", function (e) { var b = e.target.closest("[data-go]"); if (b) scrollToSeg(+b.dataset.go, true); });
    setInterval(tick, 15000);
    document.addEventListener("visibilitychange", function () { if (!document.hidden) { tick(); refresh(); } });
    setInterval(refresh, 5 * MIN);
  }
  function refresh() {
    load(function (txt) {
      if (!txt || txt === RAW) return;
      try { JSON.parse(txt); } catch (e) { return; }
      RAW = txt; prepare(JSON.parse(txt));
      renderTimeline(); buildMapLayers(); bindRows(); lastCur = -2; tick();
      if (typeof focused === "number" && segs[focused]) focusSeg(focused, true);
    });
  }
  load(function (txt) {
    if (!txt) { document.body.insertAdjacentHTML("afterbegin", '<p style="padding:100px 20px">Không tải được lịch trình. Kiểm tra kết nối mạng rồi mở lại trang.</p>'); return; }
    boot(txt);
  });
  if ("serviceWorker" in navigator && location.protocol === "https:") {
    // Khi có bản trang mới, tự tải lại một lần để mọi người luôn thấy giao diện mới nhất
    var hadController = !!navigator.serviceWorker.controller, reloaded = false;
    navigator.serviceWorker.addEventListener("controllerchange", function () { if (hadController && !reloaded) { reloaded = true; location.reload(); } });
    window.addEventListener("load", function () { navigator.serviceWorker.register("sw.js").then(function (reg) { reg.update(); }).catch(function () {}); });
  }
})();
