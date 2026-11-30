/* Page logic: user/admin views, PIN gate, floor plan, report form + photo, tickets, search, recap/CSV, theme, and firefly effects. */
(function () {
  var ROOMS = window.RoomStore.names();
  var STATUS = ["New", "In Progress", "Done"], STC = { "New": "new", "In Progress": "prog", "Done": "done" }, URG = { Low: 1, Medium: 2, High: 3 };
  var KEY = "ups-informatika-f-pengaduan", TKEY = "ups-informatika-f-tema", PINKEY = "ups-informatika-f-admin-pin", RKEY = "ups-informatika-f-role";
  var RM = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var reports = [], roomFilter = "", foto = "", role = "user";
  var $ = function (id) { return document.getElementById(id) };
  var root = document.documentElement;

  function isAdmin() { return role === "admin" }
  function getPin() { try { return localStorage.getItem(PINKEY) || "1234" } catch (e) { return "1234" } }
  function setPin(v) { try { localStorage.setItem(PINKEY, v); return true } catch (e) { return false } }
  function getRole() { try { return sessionStorage.getItem(RKEY) === "admin" ? "admin" : "user" } catch (e) { return "user" } }
  function setRole(r) { try { sessionStorage.setItem(RKEY, r) } catch (e) { } }
  function openPin() { $("pinModal").hidden = false; $("pinIn").value = ""; $("pinIn").focus() }
  function closePin() { $("pinModal").hidden = true }
  function submitPin() {
    if ($("pinIn").value.trim() === getPin()) { closePin(); switchRole("admin") }
    else { toast("Incorrect PIN"); $("pinIn").select() }
  }
  function switchRole(r) { role = r; setRole(r); applyRole(); toast(r === "admin" ? "Admin console opened" : "Switched to user view") }
  function openSheet() {
    $("sheetBackdrop").hidden = false; $("formCard").classList.add("open");
    $("formCard").setAttribute("aria-hidden", "false"); document.body.classList.add("sheet-open");
    setTimeout(function () { $("sheetBackdrop").classList.add("on") }, 10);
  }
  function closeSheet() {
    $("formCard").classList.remove("open"); $("formCard").setAttribute("aria-hidden", "true");
    $("sheetBackdrop").classList.remove("on"); document.body.classList.remove("sheet-open");
    setTimeout(function () { if (!$("formCard").classList.contains("open")) $("sheetBackdrop").hidden = true }, 280);
  }
  function applyRole() {
    document.body.setAttribute("data-role", role);
    var u = !isAdmin();
    $("roleUser").classList.toggle("on", u); $("roleAdmin").classList.toggle("on", !u);
    $("roleUser").setAttribute("aria-pressed", u ? "true" : "false");
    $("roleAdmin").setAttribute("aria-pressed", u ? "false" : "true");
    $("roleBadge").textContent = u ? "User" : "Admin";
    if (!u) closeSheet();
    render();
  }

  /* One shared delete dialog so every delete flow has the same design and layout. */
  var onConfirm = null;
  function confirmAction(o) {
    onConfirm = o.onConfirm || null;
    $("confirmTitle").textContent = o.title || "Confirm delete";
    $("confirmSub").textContent = o.subtitle || "This cannot be undone.";
    $("confirmMsg").textContent = o.message || "";
    $("confirmOk").textContent = o.confirmLabel || "Delete";
    $("confirmModal").hidden = false;
    $("confirmCancel").focus();
  }
  function closeConfirm() { $("confirmModal").hidden = true; onConfirm = null }
  function acceptConfirm() { var f = onConfirm; closeConfirm(); if (f) f() }

  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; }
  function toast(m) { var t = $("toast"); t.textContent = m; t.classList.add("show"); setTimeout(function () { t.classList.remove("show") }, 2400); }
  function burst() {
    if (RM) return;
    for (var i = 0; i < 12; i++) {
      var s = el("span", "spark"), a = Math.random() * Math.PI * 2, d = 40 + Math.random() * 90;
      s.style.left = "50%"; s.style.top = "60%";
      s.style.setProperty("--dx", Math.cos(a) * d + "px"); s.style.setProperty("--dy", Math.sin(a) * d + "px");
      document.body.appendChild(s); setTimeout(function () { s.remove() }, 1000);
    }
  }
  function fmt(ts, short) { try { return new Date(ts).toLocaleString("en-GB", short ? { day: "numeric", month: "short" } : { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }); } catch (e) { return "" } }
  function mk(room, n) { return "IF-" + room.replace(/\s+/g, "").toUpperCase() + "-" + ("00" + n).slice(-3); }
  var MAP = { "Baru": "New", "Diproses": "In Progress", "Selesai": "Done", "Kerusakan": "Damage", "Kekurangan": "Shortage", "Kebersihan": "Cleanliness", "Lainnya": "Other", "Rendah": "Low", "Sedang": "Medium", "Tinggi": "High", "Proyektor / LCD": "Projector", "Komputer / PC": "Computer / PC", "Jaringan / Wi-Fi / LAN": "Network / Wi-Fi / LAN", "Listrik / Stop kontak": "Power / Outlets", "Lampu": "Lights", "Meja / Kursi": "Desks / Chairs", "Papan tulis": "Whiteboard", "Pintu / Jendela": "Doors / Windows" };
  function mig(x) { ["status", "kategori", "urgensi", "fasilitas"].forEach(function (k) { if (MAP[x[k]]) x[k] = MAP[x[k]] }); if (x.hist) x.hist.forEach(function (e) { if (MAP[e.s]) e.s = MAP[e.s] }); }
  function load() {
    try { var r = localStorage.getItem(KEY); if (r) { var p = JSON.parse(r); if (Array.isArray(p)) reports = p; } } catch (e) { reports = []; }
    var max = 0; reports.forEach(function (x) { if (x.n > max) max = x.n });
    for (var i = reports.length - 1; i >= 0; i--) { var x = reports[i]; mig(x); if (!x.n) x.n = ++max; if (!x.tiket) x.tiket = mk(x.room, x.n); if (!x.hist) x.hist = [{ s: x.status, t: x.ts }]; }
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(reports)); return true } catch (e) { return false } }
  function num(id, v) {
    var n = $(id), from = +n.textContent || 0; if (from === v || RM) { n.textContent = v; return; }
    var t0 = performance.now(); (function f(t) { var p = Math.min(1, (t - t0) / 500); n.textContent = Math.round(from + (v - from) * p); if (p < 1) requestAnimationFrame(f); })(t0);
  }
  function copy(t) {
    var ok = false, a = document.createElement("textarea"); a.value = t; a.style.cssText = "position:fixed;opacity:0"; document.body.appendChild(a); a.select();
    try { ok = document.execCommand("copy") } catch (e) { } a.remove();
    if (!ok && navigator.clipboard) { navigator.clipboard.writeText(t).then(function () { toast("Copied") }, function () { toast("Copy failed") }); return; }
    toast(ok ? "Copied to clipboard" : "Copy failed");
  }

  function renderStats() {
    var c = function (s) { return reports.filter(function (x) { return x.status === s }).length };
    num("sTotal", reports.length); num("sBaru", c("New")); num("sProses", c("In Progress")); num("sSelesai", c("Done"));
  }

  function renderRooms() {
    var box = $("rooms"); box.textContent = ""; var good = 0, urgentCount = 0;
    function tile(name, st, cls, cnt, key) {
      var b = el("button", "room tile " + cls); b.type = "button"; b.setAttribute("aria-pressed", roomFilter === key ? "true" : "false");
      b.appendChild(el("span", "n", name)); b.appendChild(el("span", "st", st));
      if (cnt) b.appendChild(el("i", "", String(cnt)));
      b.onclick = function () { roomFilter = (roomFilter === key ? "" : key); render(); }; box.appendChild(b);
    }
    tile("All", ROOMS.length + " rooms", "all", 0, "");
    ROOMS.forEach(function (r) {
      var open = reports.filter(function (x) { return x.room === r && x.status !== "Done" });
      var hot = open.some(function (x) { return x.urgensi === "High" });
      if (!open.length) good++; else if (hot) urgentCount++;
      tile(r, hot ? "Urgent" : open.length ? open.length + (open.length > 1 ? " reports" : " report") : "All good", (/^Lab/.test(r) ? "lab " : "") + (hot ? "hot" : open.length ? "open" : "ok"), open.length, r);
    });
    var total = ROOMS.length, p = total ? Math.round(good / total * 100) : 100;
    $("ring").style.setProperty("--p", p); $("ringVal").textContent = p + "%";
    var level = (p >= 80 && !urgentCount) ? ["Safe", "safe"]
      : (p >= 50 && urgentCount <= 1) ? ["Needs attention", "warn"] : ["Critical", "bad"];
    var badge = $("condBadge");
    badge.textContent = "Condition: " + level[0] + " · " + good + "/" + total + " rooms OK"
      + (urgentCount ? " · " + urgentCount + " urgent" : "");
    badge.className = "cond " + level[1];
  }

  /* Build one report card. Kept separate so filtering stays easy to read. */
  function reportItem(x) {
    var it = el("article", "item"), h = el("header"), left = el("div"), t = el("h3");
    t.appendChild(el("span", "tk", x.tiket));
    t.appendChild(document.createTextNode(x.room + ", " + x.fasilitas));
    left.appendChild(t);
    left.appendChild(el("div", "meta", x.kategori + " · " + x.urgensi + " urgency · " + x.nama + (x.nim ? " (" + x.nim + ")" : "") + " · " + fmt(x.ts)));
    h.appendChild(left);
    h.appendChild(el("span", "tag s-" + STC[x.status], x.status));
    it.appendChild(h);
    if (x.foto) { var im = el("img", "foto"); im.src = x.foto; im.alt = "Photo evidence"; im.onclick = function () { im.classList.toggle("big") }; it.appendChild(im); }
    it.appendChild(el("p", "", x.deskripsi || ""));
    it.appendChild(el("div", "hist", "History: " + (x.hist || []).map(function (h) { return h.s + " (" + fmt(h.t, 1) + ")" }).join(" → ")));
    var days = Math.floor((Date.now() - x.ts) / 864e5);
    if (x.status !== "Done") it.appendChild(el("div", "age" + (days >= 3 ? " late" : ""),
      "Open for " + (days ? days + (days > 1 ? " days" : " day") : "less than a day") + (x.votes ? ", +" + x.votes + " supporters" : "")));

    var a = el("div", "actions");
    if (isAdmin()) {
      var nx = el("button", "btn sm", x.status === "Done" ? "Reopen" : "Mark " + STATUS[STATUS.indexOf(x.status) + 1]); nx.type = "button";
      nx.onclick = function () { x.status = x.status === "Done" ? "New" : STATUS[STATUS.indexOf(x.status) + 1]; x.hist.push({ s: x.status, t: Date.now() }); save(); render(); if (x.status === "Done") burst(); };
      var dl = el("button", "btn sm del", "Delete"); dl.type = "button";
      dl.onclick = function () { confirmAction({
        title: "Delete report",
        message: "Delete ticket " + x.tiket + " for " + x.room + "?\nThis cannot be undone.",
        onConfirm: function () { reports = reports.filter(function (r) { return r.id !== x.id }); save(); render(); toast("Report deleted"); }
      }); };
      a.appendChild(nx); a.appendChild(dl);
    }
    if (x.status !== "Done") { var up = el("button", "btn sm", "+1 Me too"); up.type = "button"; up.onclick = function () { x.votes = (x.votes || 0) + 1; save(); render(); toast("Your support was recorded") }; a.appendChild(up); }
    var cp = el("button", "btn sm", "Copy ticket"); cp.type = "button"; cp.onclick = function () { copy(x.tiket) }; a.appendChild(cp);
    it.appendChild(a);
    return it;
  }

  function renderList() {
    var box = $("list"); box.textContent = "";
    var st = $("fStatus").value, q = $("fCari").value.trim().toLowerCase();
    var rows = reports.filter(function (x) {
      return (!roomFilter || x.room === roomFilter) && (!st || x.status === st) && (!q || (x.tiket + " " + x.nama + " " + x.fasilitas + " " + x.deskripsi + " " + x.room).toLowerCase().indexOf(q) > -1);
    });
    if ($("fSort").value === "urgensi") rows = rows.slice().sort(function (a, b) { return (URG[b.urgensi] + (b.votes || 0) * .5) - (URG[a.urgensi] + (a.votes || 0) * .5) || b.ts - a.ts });
    $("listTitle").textContent = roomFilter ? ("Reports for " + roomFilter) : "Reports";
    if (!rows.length) { box.appendChild(el("div", "empty", "No reports yet" + (roomFilter || st || q ? " match these filters." : ". Be the first to submit one."))); return; }
    rows.forEach(function (x) { box.appendChild(reportItem(x)) });
  }
  function render() { renderStats(); renderRooms(); renderList(); if (window.RoomUI) RoomUI.refresh(); }

  function rekap() {
    var open = reports.filter(function (x) { return x.status !== "Done" });
    var t = "*Facilities recap, Building F - Informatics, UPS Tegal*\n" + fmt(Date.now()) + "\nUnresolved: " + open.length + " of " + reports.length + " reports\n";
    ROOMS.forEach(function (r) { var l = open.filter(function (x) { return x.room === r }); if (l.length) { t += "\n*" + r + "*\n"; l.forEach(function (x) { t += "- " + (x.fasilitas || "Other") + " (" + (x.urgensi || "Medium") + "): " + (x.deskripsi || "").slice(0, 80) + " [" + (x.tiket || "") + "]\n" }); } });
    return open.length ? t : t + "\nAll facilities are in good condition.";
  }
  function init() {
    try { var th = localStorage.getItem(TKEY); if (th) root.setAttribute("data-theme", th); } catch (e) { }
    $("btnTema").onclick = function () {
      var cur = root.getAttribute("data-theme") || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"), nx = cur === "dark" ? "light" : "dark";
      root.setAttribute("data-theme", nx); try { localStorage.setItem(TKEY, nx) } catch (e) { }
    };
    var sel = $("fRoom"); ROOMS.forEach(function (r) { var o = document.createElement("option"); o.textContent = r; sel.appendChild(o); });
    role = getRole(); load(); save(); applyRole();
    $("fStatus").onchange = renderList; $("fSort").onchange = renderList; $("fCari").oninput = renderList;
    $("btnRekap").onclick = function () { copy(rekap()) };
    $("btnNewReport").onclick = function (e) { e.preventDefault(); openSheet(); setTimeout(function () { $("fNama").focus() }, 300) };
    $("btnFab").onclick = function () { openSheet(); setTimeout(function () { $("fNama").focus() }, 300) };
    $("btnCloseSheet").onclick = closeSheet;
    $("sheetBackdrop").onclick = closeSheet;
    $("btnDev").onclick = function () { $("devModal").hidden = false };
    $("btnDevClose").onclick = function () { $("devModal").hidden = true };
    $("devModal").onclick = function (e) { if (e.target === this) this.hidden = true };
    $("roleUser").onclick = function () { if (isAdmin()) switchRole("user") };
    $("roleAdmin").onclick = function () { if (isAdmin()) toast("Already in admin view"); else openPin() };
    $("btnLogout").onclick = function () { switchRole("user") };
    $("pinOk").onclick = submitPin;
    $("pinCancel").onclick = closePin;
    $("pinModal").onclick = function (e) { if (e.target === this) closePin() };
    $("confirmOk").onclick = acceptConfirm;
    $("confirmCancel").onclick = closeConfirm;
    $("confirmModal").onclick = function (e) { if (e.target === this) closeConfirm() };
    $("pinIn").onkeydown = function (e) { if (e.key === "Enter") submitPin(); else if (e.key === "Escape") closePin() };
    $("btnPin").onclick = function () {
      var v = $("pinBaru").value.trim();
      if (!/^\d{4,8}$/.test(v)) { toast("PIN must be 4 to 8 digits"); return; }
      if (!setPin(v)) { toast("Could not save PIN"); return; }
      $("pinBaru").value = ""; toast("Admin PIN updated");
    };
    $("fFoto").onchange = function () {
      var f = this.files && this.files[0]; foto = ""; $("prev").className = "prev"; if (!f) return;
      var rd = new FileReader(); rd.onload = function () {
        var im = new Image(); im.onload = function () {
          var k = Math.min(1, 640 / Math.max(im.width, im.height)), c = document.createElement("canvas"); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
          c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); foto = c.toDataURL("image/jpeg", .72); $("prev").src = foto; $("prev").className = "prev on";
        };
        im.onerror = function () { toast("That file is not a valid image") }; im.src = rd.result;
      };
      rd.readAsDataURL(f);
    };
    $("btnKirim").onclick = function () {
      var nama = $("fNama").value.trim(), desk = $("fDesk").value.trim();
      if (!nama) { toast("Reporter name is required"); $("fNama").focus(); return; }
      if (desk.length < 10) { toast("Description needs at least 10 characters"); $("fDesk").focus(); return; }
      var room = $("fRoom").value, n = reports.reduce(function (m, x) { return Math.max(m, x.n || 0) }, 0) + 1, ts = Date.now();
      var r = { id: ts + "-" + Math.random().toString(36).slice(2, 7), n: n, tiket: mk(room, n), nama: nama, nim: $("fNim").value.trim(), room: room, kategori: $("fKat").value, urgensi: $("fUrg").value, fasilitas: $("fFas").value, deskripsi: desk, foto: foto, status: "New", ts: ts, hist: [{ s: "New", t: ts }] };
      reports.unshift(r); var msg = "Report submitted. Ticket " + r.tiket;
      if (!save()) { r.foto = ""; if (!save()) { reports.shift(); toast("Storage is full, delete some old reports"); return; } msg = "Photo too large, report saved without it"; }
      $("fDesk").value = ""; $("deskCount").textContent = "0/500"; $("fUrg").value = "Medium"; $("fFoto").value = ""; $("prev").className = "prev"; foto = "";
      roomFilter = ""; $("fStatus").value = ""; $("fCari").value = "";
      render(); closeSheet(); if (window.nav) nav("reports"); toast(msg);
    };

  }
  var KB = [["AC", /\b(ac|a\/c|air ?con\w*|pendingin|dingin|panas)\b/], ["Projector", /(projector|proyektor|lcd|infokus|screen|layar)/], ["Computer / PC", /(computer|\bpc\b|monitor|keyboard|mouse|\bcpu\b|laptop|lemot|slow)/],
  ["Network / Wi-Fi / LAN", /(wifi|wi-fi|internet|network|jaringan|\blan\b|router|switch|connection|koneksi)/], ["Power / Outlets", /(power|electric|outlet|socket|plug|short circuit|korslet|listrik|stop kontak|colokan|\bmcb\b)/],
  ["Lights", /(light|lamp|bulb|dark|lampu|gelap|neon)/], ["Desks / Chairs", /(desk|chair|table|meja|kursi|bangku)/], ["Whiteboard", /(whiteboard|marker|papan tulis|spidol)/], ["Doors / Windows", /(door|window|lock|hinge|handle|pintu|jendela|kunci|engsel|gagang)/]];
  var HOT = /(short circuit|korslet|\bfire\b|smoke|\bapi\b|asap|burn|shock|menyetrum|leak|bocor|collapse|roboh|ambruk|shatter|pecah|dangerous|berbahaya|totally dead|mati total)/;
  var sug = null;
  function saran() {
    var t = $("fDesk").value.toLowerCase(), s = $("saran"); sug = null; s.textContent = "";
    $("deskCount").textContent = $("fDesk").value.length + "/500";
    var fas = null; KB.some(function (k) { if (k[1].test(t)) { fas = k[0]; return true } });
    var urg = HOT.test(t) ? "High" : /(broken|damaged|not working|doesn.t work|won.t (turn on|start)|dead|fault|error|rusak|mati|tidak (bisa|berfungsi|menyala))/.test(t) ? "Medium" : null;
    if (t.length < 8 || (!fas && !urg)) { sug = null; s.hidden = true; return; }
    sug = { f: fas, u: urg }; s.hidden = false;
    s.appendChild(document.createTextNode("Assistant suggestion: " + [fas && "facility " + fas, urg && "urgency " + urg].filter(Boolean).join(", ") + ". "));
    var b = el("button", "btn sm", "Apply"); b.type = "button";
    b.onclick = function () { if (sug.f) $("fFas").value = sug.f; if (sug.u) $("fUrg").value = sug.u; checkDup(); toast("Suggestion applied"); };
    s.appendChild(b);
  }
  function checkDup() {
    var d = $("dup"), room = $("fRoom").value, f = $("fFas").value; d.textContent = "";
    var x = reports.filter(function (r) { return r.status !== "Done" && r.room === room && r.fasilitas === f })[0];
    if (!x) { d.hidden = true; return; }
    d.hidden = false; d.appendChild(document.createTextNode("A similar report already exists: " + x.tiket + " (" + x.status + "). Just back it to raise its priority. "));
    var b = el("button", "btn sm", "Back it +1"); b.type = "button";
    b.onclick = function () { x.votes = (x.votes || 0) + 1; save(); render(); checkDup(); toast("Support added to " + x.tiket); };
    d.appendChild(b);
  }
  function slug(r) { return r.toLowerCase().replace(/\s+/g, "-") }
  function fromHash() {
    var h = location.hash.slice(1);
    ROOMS.forEach(function (r) { if (slug(r) === h) { $("fRoom").value = r; checkDup(); openSheet(); toast("Form set for room " + r); } });
  }
  function buildQr() {
    var g = $("qrGrid"); g.textContent = "";
    if (!window.qrcode) { g.textContent = "QR library did not load. Check your internet connection and reload."; return; }
    var base = ($("qrUrl").value.trim() || location.href).split("#")[0];
    ROOMS.forEach(function (r) {
      var f = el("figure", "qr");
      try { var q = qrcode(0, "M"); q.addData(base + "#" + slug(r)); q.make(); f.innerHTML = q.createSvgTag(4, 2); } catch (e) { f.textContent = "Failed"; }
      f.appendChild(el("figcaption", "", r)); g.appendChild(f);
    });
  }
  var ci = 0, cl = [];
  function cmds() {
    var go = function (id) { return function () { var p = $(id).closest(".page"); if (p) nav(p.id.slice(5)); $(id).scrollIntoView({ behavior: RM ? "auto" : "smooth" }) } };
    var list = [{ t: "View the report list", f: go("daftar") }, { t: "View class schedule", f: go("jadwal") }, { t: "Claim a room", f: function () { document.querySelector("[data-claim]").click() } },
    { t: "Switch light or dark theme", f: function () { $("btnTema").click() } },
    { t: "Show all rooms", f: function () { roomFilter = ""; render() } }];
    if (isAdmin()) {
      list.push({ t: "Copy recap for WhatsApp", f: function () { copy(rekap()) } },
        { t: "Show door QR codes", f: function () { if ($("qrPanel").hidden) $("btnQr").click(); go("qrPanel")(); } },
        { t: "Switch to user view", f: function () { switchRole("user") } });
    } else {
      list.push({ t: "Create a new report", f: function () { openSheet(); setTimeout(function () { $("fNama").focus() }, 300) } },
        { t: "Open admin console", f: openPin });
    }
    return list.concat(ROOMS.map(function (r) { return { t: "Filter room " + r, f: function () { roomFilter = r; render(); go("daftar")(); } } }));
  }
  function cmdRender() {
    var q = $("cmdIn").value.trim().toLowerCase(), u = $("cmdList"); u.textContent = "";
    cl = cmds().filter(function (c) { return !q || c.t.toLowerCase().indexOf(q) > -1 }); ci = Math.min(ci, Math.max(0, cl.length - 1));
    cl.forEach(function (c, i) { var li = el("li", i === ci ? "on" : "", c.t); li.onclick = function () { cmdRun(c) }; u.appendChild(li); });
  }
  function cmdRun(c) { cmdClose(); c.f(); }
  function cmdOpen() { $("cmd").hidden = false; $("cmdIn").value = ""; ci = 0; cmdRender(); $("cmdIn").focus(); }
  function cmdClose() { $("cmd").hidden = true; }
  function extra() {
    $("fRoom").onchange = checkDup;
    $("fFas").onchange = checkDup;
    $("fDesk").oninput = saran;
    $("deskCount").textContent = $("fDesk").value.length + "/500";
    checkDup();

    $("btnQr").onclick = function () {
      var p = $("qrPanel"); p.hidden = !p.hidden;
      if (!p.hidden) { if (!$("qrUrl").value) $("qrUrl").value = location.href.split("#")[0]; buildQr(); }
    };
    $("qrUrl").oninput = buildQr;
    $("btnCmd").onclick = cmdOpen; $("cmd").onclick = function (e) { if (e.target === this) cmdClose() }; $("cmdIn").oninput = function () { ci = 0; cmdRender() };
    $("cmdIn").onkeydown = function (e) {
      if (e.key === "ArrowDown") { ci = Math.min(ci + 1, cl.length - 1); cmdRender(); e.preventDefault(); }
      else if (e.key === "ArrowUp") { ci = Math.max(ci - 1, 0); cmdRender(); e.preventDefault(); }
      else if (e.key === "Enter" && cl[ci]) cmdRun(cl[ci]);
    };
    document.addEventListener("keydown", function (e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); $("cmd").hidden ? cmdOpen() : cmdClose(); }
      else if (e.key === "Escape" && !$("confirmModal").hidden) closeConfirm();
      else if (e.key === "Escape" && !$("cmd").hidden) cmdClose();
      else if (e.key === "Escape" && !$("devModal").hidden) $("devModal").hidden = true;
      else if (e.key === "Escape" && !$("sheetBackdrop").hidden) closeSheet();
    });
    window.addEventListener("hashchange", fromHash); fromHash();
  }

  /* Bridge for rooms.js: room list is dynamic, so the form select and filters are rebuilt on change. */
  window.App = {
    setRoom: function (v) { roomFilter = v; render() },
    isAdmin: isAdmin,
    confirm: confirmAction,
    reports: function () { return reports }, roomFilter: function () { return roomFilter }, toast: toast,
    sync: function () {
      ROOMS = RoomStore.names(); var s = $("fRoom"), v = s.value; s.textContent = "";
      ROOMS.forEach(function (r) { var o = document.createElement("option"); o.textContent = r; s.appendChild(o); });
      if (ROOMS.indexOf(v) > -1) s.value = v; if (ROOMS.indexOf(roomFilter) < 0) roomFilter = "";
      render(); checkDup();
    }
  };
  init(); extra();
})();

(function () {
  var c = document.getElementById("ff"); if (!c) return;
  if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var r = Math.random; for (var i = 0; i < 26; i++) {
    var s = document.createElement("span"), z = 3 + r() * 5;
    s.style.left = (r() * 100) + "%"; s.style.top = (r() * 100) + "%"; s.style.width = s.style.height = z + "px";
    s.style.animationDuration = (8 + r() * 9) + "s," + (2 + r() * 3) + "s"; s.style.animationDelay = (-r() * 10) + "s," + (-r() * 4) + "s"; c.appendChild(s);
  }
})();
