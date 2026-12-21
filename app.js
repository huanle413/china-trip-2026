/* Lịch trình tour Trung Quốc – mọi giờ tính theo GIỜ TRUNG QUỐC (UTC+8),
   không phụ thuộc giờ cài trên điện thoại. Thêm ?t=2026-12-25T15:00 vào link để xem thử. */
(function () {
  "use strict";

  var CN = 8, VN = 7, HOUR = 3600e3, MIN = 60e3;
  var WD = ["Chủ Nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];
  var WD_SHORT = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
  var KIND_ICO = { meet: "🧳", flight: "✈️", bus: "🚌", meal: "🍜", visit: "📍", hotel: "🛏️", free: "🛍️" };
  var TILE = "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png";
  var TILE_INSET = "https://{s}.basemaps.cartocdn.com/rastertiles/voyager_nolabels/{z}/{x}/{y}{r}.png";
  var TILE_ATTR = '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> · © <a href="https://carto.com/">CARTO</a>';

  /* ---------- thời gian ---------- */
  var params = new URLSearchParams(location.search);
  var fake = null;
  if (params.get("t")) {
    var f = parseCN(params.get("t"));
    if (!isNaN(f)) fake = { base: f, real: Date.now() };
  }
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
  function dm(ms) { var p = P(ms); return pad(p.d) + "/" + pad(p.mo); }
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
  function imgUrl(key, w) {
    var im = D && D.images[key]; if (!im) return "";
    var enc = encodeURIComponent(im.file);
    return "https://upload.wikimedia.org/wikipedia/commons/thumb/" + im.hash + "/" + enc + "/" + w + "px-" + enc;
  }
  function creditUrl(key) { var im = D.images[key]; return "https://commons.wikimedia.org/wiki/File:" + encodeURIComponent(im.file); }

  /* ---------- dữ liệu ---------- */
  var D = null, RAW = "";
  var segs = [], places = {}, days = [];

  function prepare(data) {
    D = data;
    places = data.places;
    Object.keys(places).forEach(function (id) {
      var p = places[id]; p.id = id;
      if (p.lat != null) p.ll = [p.lat, p.lng];
      else if (data.cities[p.city]) { p.ll = [data.cities[p.city].lat, data.cities[p.city].lng]; p.approx = true; p.cityOnly = true; }
    });
    segs = data.segments.map(function (s, i) {
      s.i = i; s.t0 = parseCN(s.start); s.t1 = parseCN(s.end);
      s.places = s.places || []; s.extra = s.extra || [];
      return s;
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
    var p = P(t), key = p.y + "-" + pad(p.mo) + "-" + pad(p.d);
    for (var i = 0; i < days.length; i++) if (days[i].date === key) return days[i];
    return null;
  }
  function segTimeText(s) {
    if (s.timeText) return s.timeText;
    if (s.tz === "vn") return "khoảng " + hm(s.t0, VN) + " (giờ VN)";
    return "khoảng " + hm(s.t0) + " – " + hm(s.t1);
  }
  function placeNames(s) {
    return s.places.map(function (id) { return places[id] && places[id].name; }).filter(Boolean).join(" · ");
  }

  /* ---------- render: hero / nowbox ---------- */
  function renderHero(st, t) {
    var d = dayOf(t) || (st.phase === "after" ? days[days.length - 1] : days[0]);
    $("heroBg").style.backgroundImage = "url('" + imgUrl(d.img, 1280) + "')";
    $("heroDates").textContent = D.trip.dates;
    $("heroTitle").textContent = D.trip.route;
    renderNow(st, t);
  }

  function renderNow(st, t) {
    var h = "";
    if (st.phase === "before") {
      var first = segs[0];
      h += '<div class="nb-label">Sắp khởi hành</div>';
      h += '<div class="nb-count">còn ' + esc(dur(first.t0 - t)) + "</div>";
      h += '<p class="nb-sub"><b>' + esc(first.title) + "</b><br>" + esc(WD[P(first.t0, VN).wd]) + " " + esc(dm(first.t0 - HOUR)) + " · " + esc(segTimeText(first)) + "</p>";
      h += '<button class="nb-go" data-go="0">Xem lịch trình ↓</button>';
    } else if (st.phase === "after") {
      h += '<div class="nb-label">Chuyến đi đã kết thúc</div>';
      h += '<p class="nb-title">Cả đoàn đã về đến TP.HCM 🎉</p>';
      h += '<p class="nb-sub">Kéo xuống để xem lại toàn bộ hành trình.</p>';
    } else {
      var cur = st.phase === "during" ? segs[st.cur] : null;
      var nx = st.next != null ? segs[st.next] : null;
      if (cur) {
        h += '<div class="nb-label"><span class="live"></span>Bây giờ · ' + esc(cur.slot) + "</div>";
        h += '<p class="nb-title">' + esc(cur.title) + "</p>";
        var pn = placeNames(cur);
        if (pn && pn !== cur.title) h += '<p class="nb-sub">📍 ' + esc(pn) + "</p>";
        h += '<div class="progress"><i style="width:' + Math.round(st.prog * 100) + '%"></i></div>';
        h += '<div class="progress-txt">' + (cur.exact ? "còn khoảng " + esc(dur(cur.t1 - t)) : "đến khoảng " + esc(hm(cur.t1))) + "</div>";
      } else {
        h += '<div class="nb-label">Đang nghỉ giữa chương trình</div>';
      }
      if (nx) h += '<div class="nb-next">Tiếp theo · <b>' + esc(nx.slot) + "</b> (" + esc(nx.timeText || "khoảng " + hm(nx.t0)) + ")<br><b>" + esc(nx.title) + "</b></div>";
      h += '<button class="nb-go" data-go="' + (cur ? cur.i : st.next) + '">Xem chi tiết ↓</button>';
    }
    $("nowbox").innerHTML = h;
  }

  /* ---------- render: ngày + thẻ ---------- */
  function stopHtml(id, small) {
    var p = places[id]; if (!p) return "";
    var ph = p.img ? '<div class="ph" style="background-image:url(\'' + imgUrl(p.img, small ? 330 : 500) + '\')" role="img" aria-label="' + esc(p.name) + '"></div>'
                   : '<div class="ph none" aria-hidden="true">' + (p.hotel ? "🛏️" : "📍") + "</div>";
    var h = '<div class="stop">' + ph + "<div>";
    h += "<h4>" + esc(p.name) + (p.zh ? ' <span class="zh">' + esc(p.zh) + "</span>" : "") + "</h4>";
    if (p.desc) h += "<p>" + esc(p.desc) + "</p>";
    if (p.addressZh) h += '<div class="addr">📮 <span class="zh">' + esc(p.addressZh) + "</span></div>";
    h += "</div></div>";
    return h;
  }

  function renderTimeline() {
    var t = now(), today = dayOf(t);
    var nav = "", tl = "";
    days.forEach(function (d) {
      var p = P(d.t0);
      var isToday = today && today.n === d.n;
      nav += '<button class="day-chip' + (isToday ? " today" : "") + '" data-day="' + d.n + '"><b>Ngày ' + d.n + "</b><small>" + (isToday ? "Hôm nay" : WD_SHORT[p.wd] + " " + pad(p.d) + "/" + pad(p.mo)) + "</small></button>";
      var night = d.night && places[d.night];
      tl += '<section class="day" id="day-' + d.n + '" data-day="' + d.n + '">';
      tl += '<div class="day-banner"><div class="bg" style="background-image:url(\'' + imgUrl(d.img, 960) + '\')"></div>';
      if (isToday) tl += '<span class="today-tag">HÔM NAY</span>';
      tl += '<div class="txt"><div class="dn">Ngày ' + d.n + " · " + WD[p.wd] + " " + pad(p.d) + "/" + pad(p.mo) + "</div>";
      tl += "<h2>" + esc(d.title) + "</h2>";
      tl += '<div class="meta">🍽 ' + esc(d.meals) + (night ? " · 🛏 " + esc(night.name) : "") + "</div></div></div>";
      tl += '<div class="tl">';
      segs.filter(function (s) { return s.day === d.n; }).forEach(function (s) {
        tl += '<div class="item" id="seg-' + s.i + '" data-i="' + s.i + '" data-ico="' + (KIND_ICO[s.kind] || "📍") + '"><article class="card">';
        tl += '<div class="when"><span class="slot">' + esc(s.slot) + '</span><span class="time">' + esc(segTimeText(s)) + '</span><span class="badge" hidden></span></div>';
        tl += "<h3>" + esc(s.title) + "</h3>";
        if (s.note) tl += '<p class="note">' + esc(s.note) + "</p>";
        tl += '<div class="prog-slot"></div>';
        var showStops = s.places.filter(function (id) { return s.kind === "visit" || s.kind === "free" || s.places.length > 1 || (places[id] && (places[id].hotel || s.kind === "bus" || s.kind === "flight" || s.kind === "meet")) ; });
        if (s.kind === "meal" && s.places.length === 1 && !places[s.places[0]].hotel) showStops = [];
        if (showStops.length) tl += '<div class="stops">' + showStops.map(function (id) { return stopHtml(id); }).join("") + "</div>";
        if (s.extra.length) {
          tl += '<div class="extras"><div class="extras-h">' + (s.kind === "free" ? "Lựa chọn tự túc" : "Đọc thêm") + '</div><div class="stops">' + s.extra.map(function (id) { return stopHtml(id, true); }).join("") + "</div></div>";
        }
        tl += "</article></div>";
      });
      tl += "</div></section>";
    });
    $("dayNav").innerHTML = nav;
    $("timeline").innerHTML = tl;
    renderFooter();
  }

  function renderFooter() {
    var L = D.trip.leader;
    var used = {};
    Object.keys(places).forEach(function (k) { if (places[k].img) used[places[k].img] = 1; });
    days.forEach(function (d) { used[d.img] = 1; });
    var credits = Object.keys(used).filter(function (k) { return D.images[k]; }).map(function (k) {
      return '<a href="' + creditUrl(k) + '" target="_blank" rel="noopener">' + esc(D.images[k].file.replace(/_/g, " ")) + "</a>";
    }).join(" · ");
    $("foot").innerHTML =
      "<h3>Liên hệ</h3>" +
      "<p>" + esc(L.role) + ": <b>" + esc(L.name) + '</b><br><a class="tel" href="tel:' + esc(L.phone) + '">📞 ' + esc(L.phoneDisplay) + "</a></p>" +
      "<p>Chuyến bay: " + esc(D.trip.flights) + "</p>" +
      "<p>Giờ trên trang là <b>giờ Trung Quốc</b> (nhanh hơn Việt Nam 1 tiếng) và chỉ là <b>dự kiến theo buổi</b>. Thứ tự tham quan có thể thay đổi theo hướng dẫn viên.</p>" +
      "<p>Cập nhật lần cuối: " + esc(D.updated) + "</p>" +
      '<div class="credits">Ảnh minh họa: Wikimedia Commons (giấy phép CC BY / CC BY-SA, bấm vào tên ảnh để xem tác giả): ' + credits + ". Bản đồ: © OpenStreetMap, © CARTO.</div>";
    var call = $("btnCall"); call.href = "tel:" + L.phone;
  }

  /* ---------- cập nhật trạng thái (mỗi 15 giây) ---------- */
  var lastCur = -2, lastDayKey = "";
  function tick() {
    var t = now(), st = state(t);
    $("clockTime").textContent = hm(t);
    var p = P(t);
    $("clockDate").textContent = WD_SHORT[p.wd] + " " + pad(p.d) + "/" + pad(p.mo) + " · giờ TQ";
    $("clockVN").textContent = "Việt Nam " + hm(t, VN);

    var dk = p.y + "-" + p.mo + "-" + p.d;
    if (dk !== lastDayKey && lastDayKey) { lastDayKey = dk; renderTimeline(); bindCards(); }
    lastDayKey = dk;

    segs.forEach(function (s) {
      var el = $("seg-" + s.i); if (!el) return;
      var stt = segStatus(s, t);
      var isNext = (st.next === s.i) && stt === "future";
      el.classList.toggle("past", stt === "past");
      el.classList.toggle("now", stt === "now");
      el.classList.toggle("next", isNext);
      var b = el.querySelector(".badge");
      if (stt === "now") { b.hidden = false; b.className = "badge now"; b.textContent = "ĐANG DIỄN RA"; }
      else if (isNext) { b.hidden = false; b.className = "badge next"; b.textContent = "TIẾP THEO"; }
      else if (stt === "past") { b.hidden = false; b.className = "badge done"; b.textContent = "Đã xong"; }
      else b.hidden = true;
      var slot = el.querySelector(".prog-slot");
      if (stt === "now") {
        var pr = (t - s.t0) / (s.t1 - s.t0);
        slot.innerHTML = '<div class="progress"><i style="width:' + Math.round(pr * 100) + '%"></i></div><div class="progress-txt">' +
          (s.exact ? "còn khoảng " + esc(dur(s.t1 - t)) : "đến khoảng " + esc(s.tz === "vn" ? hm(s.t1, VN) + " giờ VN" : hm(s.t1))) + "</div>";
      } else slot.innerHTML = "";
    });

    renderHero(st, t);
    updateMapStatus(st, t);

    var curKey = st.phase === "during" ? st.cur : (st.phase === "gap" ? -1 : -3);
    if (curKey !== lastCur) {
      var first = lastCur === -2;
      lastCur = curKey;
      if (!first && Date.now() - lastUserScroll > 3 * MIN) goNow(true);
    }
  }

  /* ---------- bản đồ ---------- */
  var map, inset, insetRect, insetDot, markers = {}, routeLines = [], vehicle = null, focused = null;

  function initMap() {
    map = L.map("map", { zoomControl: false, attributionControl: true, minZoom: 3, maxZoom: 18, zoomSnap: 0.25 });
    L.tileLayer(TILE, { subdomains: "abcd", maxZoom: 19, attribution: TILE_ATTR, detectRetina: true }).addTo(map);
    L.control.zoom({ position: "bottomright" }).addTo(map);
    map.attributionControl.setPrefix(false);
    map.setView([30.9, 120.8], 7);

    inset = L.map("inset", { zoomControl: false, attributionControl: false, dragging: false, scrollWheelZoom: false, doubleClickZoom: false, boxZoom: false, keyboard: false, touchZoom: false, zoomSnap: 0 });
    L.tileLayer(TILE_INSET, { subdomains: "abcd" }).addTo(inset);
    var big = window.matchMedia("(min-width: 960px)").matches;
    inset.setView([33.5, 106], big ? 2.15 : 1.75);
    insetRect = L.rectangle(map.getBounds(), { color: "#9e2a2b", weight: 2, fillOpacity: 0.15, interactive: false }).addTo(inset);
    insetDot = L.marker(map.getCenter(), { icon: L.divIcon({ className: "", html: '<div class="ins-dot"></div>', iconSize: [0, 0] }), interactive: false }).addTo(inset);
    map.on("move zoom", syncInset);
  }
  function syncInset() {
    var b = map.getBounds();
    insetRect.setBounds(b);
    insetDot.setLatLng(map.getCenter());
    // nếu khung quá nhỏ thì chỉ hiện chấm đỏ
    var small = (b.getEast() - b.getWest()) < 3;
    insetRect.setStyle({ opacity: small ? 0 : 1, fillOpacity: small ? 0 : 0.15 });
  }

  function buildMapLayers() {
    Object.keys(markers).forEach(function (k) { map.removeLayer(markers[k]); });
    routeLines.forEach(function (l) { map.removeLayer(l.line); });
    markers = {}; routeLines = [];
    var extraIds = {};
    segs.forEach(function (s) { s.extra.forEach(function (id) { extraIds[id] = 1; }); });
    Object.keys(places).forEach(function (id) {
      var p = places[id];
      if (!p.ll || p.cityOnly) return;
      if (id === "wuzhen_hotel") return; // trùng vị trí Ô Trấn
      var m = L.marker(p.ll, { icon: L.divIcon({ className: "pin" + (extraIds[id] ? " extra" : ""), html: '<span class="dot"></span><span class="lbl">' + esc(p.name) + "</span>", iconSize: null }), keyboard: false, riseOnHover: true });
      m.on("click", function () { var s = segs.find(function (x) { return x.places.indexOf(id) >= 0 || x.extra.indexOf(id) >= 0; }); if (s) scrollToSeg(s.i, true); });
      m.addTo(map); markers[id] = m;
    });
    segs.forEach(function (s) {
      if (!s.route) return;
      var a = places[s.route[0]], b = places[s.route[1]];
      if (!a || !b || !a.ll || !b.ll) return;
      var pts = s.kind === "flight" ? arc(a.ll, b.ll) : [a.ll, b.ll];
      var line = L.polyline(pts, { color: "#9e2a2b", weight: 3, opacity: 0.9, dashArray: "6 8", interactive: false }).addTo(map);
      routeLines.push({ seg: s, line: line, pts: pts });
    });
  }
  function arc(a, b) {
    var mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    var dx = b[1] - a[1], dy = b[0] - a[0];
    var ctrl = [mid[0] + dx * 0.18, mid[1] - dy * 0.18];
    var out = [];
    for (var i = 0; i <= 40; i++) {
      var u = i / 40;
      out.push([(1 - u) * (1 - u) * a[0] + 2 * (1 - u) * u * ctrl[0] + u * u * b[0], (1 - u) * (1 - u) * a[1] + 2 * (1 - u) * u * ctrl[1] + u * u * b[1]]);
    }
    return out;
  }
  function along(pts, u) {
    var segLens = [], total = 0;
    for (var i = 1; i < pts.length; i++) { var l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); segLens.push(l); total += l; }
    var target = total * Math.max(0, Math.min(1, u));
    for (var j = 0; j < segLens.length; j++) {
      if (target <= segLens[j]) { var r = segLens[j] ? target / segLens[j] : 0; return [pts[j][0] + (pts[j + 1][0] - pts[j][0]) * r, pts[j][1] + (pts[j + 1][1] - pts[j][1]) * r]; }
      target -= segLens[j];
    }
    return pts[pts.length - 1];
  }

  function updateMapStatus(st, t) {
    // trạng thái địa điểm
    var nowIds = {}, pastIds = {}, futureIds = {};
    segs.forEach(function (s) {
      var stt = segStatus(s, t);
      s.places.forEach(function (id) { if (stt === "now") nowIds[id] = 1; else if (stt === "past") pastIds[id] = 1; else futureIds[id] = 1; });
    });
    var focusIds = {};
    if (focused != null && segs[focused]) segs[focused].places.concat(segs[focused].extra).forEach(function (id) { focusIds[id] = 1; });
    Object.keys(markers).forEach(function (id) {
      var el = markers[id].getElement(); if (!el) return;
      var isNow = !!nowIds[id] || (id === "wuzhen" && nowIds.wuzhen_hotel);
      el.classList.toggle("now", isNow);
      el.classList.toggle("past", !isNow && !!pastIds[id] && !futureIds[id]);
      el.classList.toggle("focus", !!focusIds[id] || (id === "wuzhen" && focusIds.wuzhen_hotel));
      markers[id].setZIndexOffset(isNow ? 1000 : (focusIds[id] ? 500 : 0));
    });
    // tuyến đường
    routeLines.forEach(function (r) {
      var stt = segStatus(r.seg, t);
      r.line.setStyle(stt === "past" ? { color: "#9e2a2b", dashArray: null, opacity: 0.75, weight: 3 }
        : stt === "now" ? { color: "#c2410c", dashArray: null, opacity: 1, weight: 5 }
          : { color: "#8b7d6b", dashArray: "6 8", opacity: 0.8, weight: 3 });
    });
    // phương tiện đang di chuyển
    var cur = st.phase === "during" ? segs[st.cur] : null;
    var rl = cur && routeLines.find(function (r) { return r.seg === cur; });
    if (rl) {
      var pos = along(rl.pts, st.prog);
      var ico = cur.kind === "flight" ? "✈️" : "🚌";
      if (!vehicle) vehicle = L.marker(pos, { icon: L.divIcon({ className: "", html: '<div class="vehicle">' + ico + "</div>", iconSize: [0, 0] }), interactive: false, zIndexOffset: 2000 }).addTo(map);
      else { vehicle.setLatLng(pos); vehicle.getElement() && (vehicle.getElement().innerHTML = '<div class="vehicle">' + ico + "</div>"); }
    } else if (vehicle) { map.removeLayer(vehicle); vehicle = null; }
  }

  function focusSeg(i, instant) {
    if (focused === i && !instant) return;
    focused = i;
    document.querySelectorAll(".item.focus").forEach(function (e) { e.classList.remove("focus"); });
    var el = $("seg-" + i); if (el) el.classList.add("focus");
    var s = segs[i];
    // day chip
    document.querySelectorAll(".day-chip").forEach(function (c) { c.classList.toggle("active", +c.dataset.day === s.day); });
    var chip = document.querySelector('.day-chip[data-day="' + s.day + '"]');
    if (chip && chip.scrollIntoView) { var nav = $("dayNav"); nav.scrollTo({ left: chip.offsetLeft - 14, behavior: "smooth" }); }
    updateMapStatus(state(now()), now());
    // khung bản đồ
    var lls = [];
    if (s.route) s.route.forEach(function (id) { if (places[id] && places[id].ll) lls.push(places[id].ll); });
    s.places.forEach(function (id) { var p = places[id]; if (p && p.ll) lls.push(p.ll); });
    if (!lls.length) { var c = D.cities.shanghai; lls.push([c.lat, c.lng]); }
    var opts = { animate: !instant, duration: 0.9, padding: [50, 50], maxZoom: 14 };
    var caption = s.title;
    if (lls.length === 1) {
      var p0 = s.places.map(function (id) { return places[id]; }).filter(Boolean)[0];
      var z = p0 && p0.cityOnly ? 11 : (p0 && p0.hotel ? 13 : 14);
      if (s.kind === "free" && !s.places.length) z = 10;
      instant ? map.setView(lls[0], z) : map.flyTo(lls[0], z, { duration: 0.9 });
    } else {
      var b = L.latLngBounds(lls);
      instant ? map.fitBounds(b, opts) : map.flyToBounds(b, opts);
    }
    var cityNames = [];
    s.places.forEach(function (id) { var p = places[id]; var c = p && D.cities[p.city]; if (c && cityNames.indexOf(c.name) < 0) cityNames.push(c.name); });
    $("mapCaption").innerHTML = "<span>" + esc((cityNames.length ? cityNames.join(" → ") + " · " : "") + caption) + "</span>";
  }

  function showOverview() {
    focused = null;
    document.querySelectorAll(".item.focus").forEach(function (e) { e.classList.remove("focus"); });
    var lls = Object.keys(places).map(function (k) { return places[k]; }).filter(function (p) { return p.ll && !p.cityOnly && p.id !== "sgn"; }).map(function (p) { return p.ll; });
    map.flyToBounds(L.latLngBounds(lls), { padding: [30, 30], duration: 0.9 });
    $("mapCaption").innerHTML = "<span>Toàn tuyến: Thượng Hải → Ô Trấn → Hàng Châu → Thượng Hải</span>";
    updateMapStatus(state(now()), now());
  }

  /* ---------- cuộn & tương tác ---------- */
  var raf = 0, lastUserScroll = 0, programmatic = 0;
  function focusLineY() {
    var top = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--top")) || 60;
    var mw = $("mapwrap").getBoundingClientRect();
    var desktop = window.matchMedia("(min-width: 960px)").matches;
    return desktop ? top + window.innerHeight * 0.3 : mw.bottom + 120;
  }
  function onScroll() {
    if (Date.now() > programmatic) lastUserScroll = Date.now();
    if (raf) return;
    raf = requestAnimationFrame(function () {
      raf = 0;
      var y = focusLineY(), best = null;
      var items = document.querySelectorAll(".item");
      for (var k = 0; k < items.length; k++) { if (items[k].getBoundingClientRect().top <= y) best = items[k]; else break; }
      if (!best) { if (focused !== null && $("hero").getBoundingClientRect().bottom > y) { var st = state(now()); if (st.phase === "during") focusSeg(st.cur); else if (focused !== "ov") { showOverview(); focused = "ov"; } } return; }
      var i = +best.dataset.i;
      if (i !== focused) focusSeg(i);
    });
  }
  function scrollToSeg(i, smooth) {
    var el = $("seg-" + i); if (!el) return;
    var y = el.getBoundingClientRect().top + window.scrollY - (focusLineY() - 40);
    programmatic = Date.now() + 1500;
    window.scrollTo({ top: Math.max(0, y), behavior: smooth ? "smooth" : "auto" });
    focusSeg(i, !smooth);
  }
  function goNow(smooth) {
    var st = state(now());
    if (st.phase === "during") scrollToSeg(st.cur, smooth);
    else if (st.phase === "gap") scrollToSeg(st.next, smooth);
    else { programmatic = Date.now() + 1500; window.scrollTo({ top: 0, behavior: smooth ? "smooth" : "auto" }); showOverview(); focused = "ov"; }
  }

  function bindCards() {
    document.querySelectorAll(".day-chip").forEach(function (c) {
      c.addEventListener("click", function () {
        var first = segs.find(function (s) { return s.day === +c.dataset.day; });
        var sec = $("day-" + c.dataset.day);
        if (!sec || !first) return;
        var y = sec.getBoundingClientRect().top + window.scrollY - (focusLineY() - 60);
        programmatic = Date.now() + 1500;
        window.scrollTo({ top: Math.max(0, y), behavior: "smooth" });
        focusSeg(first.i);
      });
    });
    document.querySelectorAll(".item").forEach(function (it) {
      it.addEventListener("click", function (e) { if (e.target.closest("a")) return; focusSeg(+it.dataset.i); });
    });
  }

  /* ---------- màn hình "Đưa tài xế" ---------- */
  function hotelsInOrder() {
    var list = [];
    days.forEach(function (d) { if (d.night && list.indexOf(d.night) < 0) list.push(d.night); });
    return list;
  }
  function tonightHotel(t) {
    var st = state(t);
    if (st.phase === "before") return days[0].night;
    var hs = segs.filter(function (s) { return s.kind === "hotel" && s.t1 > t; });
    return hs.length ? hs[0].places[0] : null;
  }
  function hotelBlock(id, big) {
    var p = places[id]; if (!p) return "";
    var city = D.cities[p.city] || {};
    var h = '<div class="' + (big ? "hotel-big" : "hotel-small") + '">';
    if (big) h += '<span class="tag">Khách sạn tối nay</span>';
    if (p.zh) h += '<div class="zh-name">' + esc(p.zh) + "</div>";
    else h += '<div class="zh-name">' + esc(city.zh || "") + " 酒店</div>";
    if (p.addressZh) h += '<div class="zh-addr">' + esc(p.addressZh) + "</div>";
    h += '<div class="vi">' + esc(p.name) + (p.address ? " · " + esc(p.address) : "") + (p.pending ? " · <b>Chưa có tên chính xác – hỏi trưởng đoàn</b>" : "") + "</div>";
    return h + "</div>";
  }
  function openDriver() {
    var t = now(), tn = tonightHotel(t), L = D.trip.leader;
    var h = "";
    if (tn) h += hotelBlock(tn, true);
    else h += '<div class="hotel-big"><span class="tag">Hôm nay</span><div class="zh-name">今天回越南</div><div class="vi">Hôm nay về nước – liên hệ trưởng đoàn nếu cần.</div></div>';
    h += '<div class="sec-h">Câu nói hữu ích</div>';
    D.phrases.forEach(function (ph) { h += '<div class="phrase"><div class="z">' + esc(ph.zh) + '</div><div class="v">' + esc(ph.vi) + "</div></div>"; });
    h += '<a class="guide-call" href="tel:' + esc(L.phone) + '"><div class="who">导游 / ' + esc(L.role) + " " + esc(L.name) + '</div><div class="num">📞 ' + esc(L.phone.replace(/^\+84/, "+84 ").replace(/(\d{3})(\d{3})(\d{3})$/, "$1 $2 $3")) + "</div></a>";
    var others = hotelsInOrder().filter(function (id) { return id !== tn; });
    if (others.length) { h += '<div class="sec-h">Các khách sạn khác trong tour</div>'; others.forEach(function (id) { h += hotelBlock(id, false); }); }
    $("driverBody").innerHTML = h;
    var dlg = $("driver");
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute("open", "");
  }

  /* ---------- khởi động ---------- */
  function load(cb) {
    fetch("itinerary.json", { cache: "no-cache" }).then(function (r) { return r.text(); }).then(function (txt) { cb(txt); }).catch(function () { cb(null); });
  }

  function boot(txt) {
    RAW = txt;
    prepare(JSON.parse(txt));
    if (fake) {
      var bar = $("demo"); bar.hidden = false;
      bar.innerHTML = "Đang xem thử lúc " + esc(params.get("t").replace("T", " ")) + ' (giờ TQ) · <a href="' + location.pathname + '">Về giờ thật</a>';
    }
    renderTimeline();
    initMap();
    buildMapLayers();
    bindCards();
    tick();
    requestAnimationFrame(function () { goNow(false); });

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", function () { map.invalidateSize(); });
    $("btnNow").addEventListener("click", function () { goNow(true); });
    $("btnOverview").addEventListener("click", function () { showOverview(); focused = "ov"; });
    $("btnMapSize").addEventListener("click", function () {
      document.body.classList.toggle("map-small");
      $("btnMapSize").textContent = document.body.classList.contains("map-small") ? "▾" : "▴";
      setTimeout(function () { map.invalidateSize(); }, 320);
    });
    $("btnDriver").addEventListener("click", openDriver);
    $("driverClose").addEventListener("click", function () { var d = $("driver"); d.close ? d.close() : d.removeAttribute("open"); });
    $("nowbox").addEventListener("click", function (e) {
      var b = e.target.closest("[data-go]"); if (!b) return;
      var i = +b.dataset.go; if (!isNaN(i)) scrollToSeg(i, true);
    });

    setInterval(tick, 15000);
    document.addEventListener("visibilitychange", function () { if (!document.hidden) { tick(); refresh(); } });
    setInterval(refresh, 5 * MIN);
  }

  function refresh() {
    load(function (txt) {
      if (!txt || txt === RAW) return;
      try { JSON.parse(txt); } catch (e) { return; }
      RAW = txt; prepare(JSON.parse(txt));
      renderTimeline(); buildMapLayers(); bindCards(); lastCur = -2; tick();
      if (typeof focused === "number" && segs[focused]) focusSeg(focused, true);
    });
  }

  load(function (txt) {
    if (!txt) { document.body.insertAdjacentHTML("afterbegin", '<p style="padding:90px 20px">Không tải được lịch trình. Kiểm tra kết nối mạng rồi mở lại trang.</p>'); return; }
    boot(txt);
  });

  if ("serviceWorker" in navigator && location.protocol === "https:") {
    window.addEventListener("load", function () { navigator.serviceWorker.register("sw.js").catch(function () {}); });
  }
})();
