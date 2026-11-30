/* Rooms + class schedule module (from ClassRoom) merged into Campus Facility Reports.
   RoomStore = data, RoomUI = rendering. script.js exposes window.App and calls RoomUI.refresh() on every render. */
(function () {
  var RK = "ups-informatika-f-rooms", SK = "ups-informatika-f-schedule";
  var DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
  var SEED_ROOMS = [["F204", 40, "Projector, AC, Wi-Fi"], ["F205", 35, "Projector, AC"], ["F207", 30, "Whiteboard, Wi-Fi"], ["F208", 45, "Projector, AC, Wi-Fi"], ["F209", 40, "Projector, AC"], ["F210", 50, "Smart TV, AC, Wi-Fi"], ["F211", 36, "Projector, AC"], ["Lab Jarkom", 30, "PC, Switch, AC"], ["Lab A", 32, "PC, AC"], ["Lab B", 32, "PC, AC"], ["Lab C", 32, "PC, AC"]]
    .map(function (r) { return { name: r[0], cap: r[1], fac: r[2] } });
  var SEED_SCHED = [["Monday", "08:00", "10:00", "Basis Data", "Andi Pratama, M.Kom.", "F205"], ["Monday", "10:00", "12:00", "Pemrograman Web", "Dewi Lestari, M.Kom.", "F208"], ["Monday", "13:00", "15:00", "Sistem Operasi", "Budi Santoso, M.T.", "F210"],
    ["Tuesday", "08:00", "10:00", "Matematika Diskrit", "Rina Amelia, M.Kom.", "F204"], ["Tuesday", "10:00", "12:00", "Jaringan Komputer", "Andi Pratama, M.Kom.", "Lab Jarkom"], ["Wednesday", "08:00", "10:00", "Algoritma dan Pemrograman", "Dewi Lestari, M.Kom.", "Lab A"],
    ["Wednesday", "13:00", "15:00", "Interaksi Manusia Komputer", "Rina Amelia, M.Kom.", "F209"], ["Thursday", "09:00", "11:00", "Rekayasa Perangkat Lunak", "Budi Santoso, M.T.", "F208"], ["Friday", "08:00", "10:00", "Pendidikan Pancasila", "Siti Rahma, M.Pd.", "F204"]]
    .map(function (s, i) { return { id: i + 1, day: s[0], start: s[1], end: s[2], subject: s[3], lecturer: s[4], room: s[5], kelas: "", sem: "" } });

  var CK = "ups-informatika-f-claims";
  var $ = function (id) { return document.getElementById(id) };
  function read(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); if (Array.isArray(v)) return v } catch (e) { } return JSON.parse(JSON.stringify(d)) }
  function write(k, v) { try { localStorage.setItem(k, JSON.stringify(v)) } catch (e) { } }
  var rooms = read(RK, SEED_ROOMS), sched = read(SK, SEED_SCHED), claims = read(CK, []), day = "Monday", admTab = "claims", cur = "dashboard", M = null;
  if (!rooms.length) rooms = JSON.parse(JSON.stringify(SEED_ROOMS));
  function pad(n) { return ("0" + n).slice(-2) }
  function ymd(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) }
  function today() { return ymd(new Date()) }
  function nowHM() { var d = new Date(); return pad(d.getHours()) + ":" + pad(d.getMinutes()) }
  function dayOf(date) { return DAYS[new Date(date + "T00:00:00").getDay() - 1] || null }
  var todayName = dayOf(today()); if (todayName) day = todayName;
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] }) }
  function App() { return window.App }
  function find(n) { return rooms.filter(function (r) { return r.name === n })[0] }
  function byStart(a, b) { return a.start.localeCompare(b.start) }
  /* Everything happening on a date: weekly classes for that weekday plus one-off room claims. */
  function items(date, room) {
    var d = dayOf(date), out = [];
    sched.forEach(function (s) { if (s.day === d && (!room || s.room === room)) out.push(Object.assign({ claim: false }, s)) });
    claims.forEach(function (c) { if (c.date === date && (!room || c.room === room)) out.push(Object.assign({ claim: true }, c)) });
    return out.sort(byStart);
  }
  function inUse(n) { var t = nowHM(); return items(today(), n).some(function (i) { return i.start <= t && t < i.end }) }
  function openReports(n) { return App().reports().filter(function (x) { return x.room === n && x.status !== "Done" }) }
  function status(n) {
    if (openReports(n).some(function (x) { return x.urgensi === "High" })) return ["Maintenance", "new"];
    return inUse(n) ? ["In use", "prog"] : ["Available", "done"];
  }
  function clash(type, o, id) {
    var d = type === "claim" ? dayOf(o.date) : o.day, hit = null;
    function ov(x) { return x.room === o.room && o.start < x.end && o.end > x.start }
    sched.forEach(function (s) { if (!(type === "sched" && s.id === id) && s.day === d && ov(s)) hit = hit || s });
    if (type === "claim") claims.forEach(function (c) { if (c.id !== id && c.date === o.date && ov(c)) hit = hit || c });
    return hit;
  }
  function meta(i) { return esc(i.room) + " · until " + i.end + " · " + esc(i.lecturer) + (i.kelas ? " · Class " + esc(i.kelas) : "") + (i.sem ? " · Sem " + i.sem : "") + (i.claim ? " · claimed" : "") }
  function chip(label, val) { return '<div class="rmchip"><b>' + val + "</b><span>" + label + "</span></div>" }
  function tag(st) { return '<span class="tag s-' + st[1] + '">' + st[0] + "</span>" }
  function cell(v) { return "<td>" + esc(v) + "</td>" }

  /* ---------- Create / edit form (one modal for claims, weekly classes and rooms) ---------- */
  var T = { claim: ["Claim a room", "Edit room claim"], sched: ["Add weekly class", "Edit weekly class"], room: ["Add room", "Edit room"] };
  var CLS = [["subject", "Course", "text", "wide"], ["lecturer", "Lecturer", "text", "wide"], ["kelas", "Class (e.g. 3A)", "text"], ["sem", "Semester", "sem"]];
  var FIELDS = {
    claim: [["date", "Date", "date"], ["room", "Room", "room"], ["start", "Start", "time"], ["end", "End", "time"]].concat(CLS),
    sched: [["day", "Day", "day"], ["room", "Room", "room"], ["start", "Start", "time"], ["end", "End", "time"]].concat(CLS),
    room: [["name", "Room name", "text"], ["cap", "Capacity", "number"], ["fac", "Facilities", "text", "wide"]]
  };
  function coll(t) { return t === "claim" ? claims : t === "sched" ? sched : rooms }
  function key(t, x) { return t === "room" ? x.name : x.id }
  function ref(s) { var i = s.indexOf(":"), t = s.slice(0, i), v = s.slice(i + 1); return [t, t === "room" ? v : +v] }
  function control(f, v, locked) {
    var k = f[0], t = f[2], h;
    if (t === "room" || t === "day" || t === "sem") {
      var opts = t === "room" ? rooms.map(function (r) { return r.name }) : t === "day" ? DAYS : ["1", "2", "3", "4", "5", "6", "7", "8"];
      h = '<select data-k="' + k + '">' + opts.map(function (o) { return "<option" + (String(v) === o ? " selected" : "") + ">" + esc(o) + "</option>" }).join("") + "</select>";
    } else h = '<input data-k="' + k + '" type="' + t + '" value="' + esc(v == null ? "" : v) + '"' + (locked ? " readonly" : "") + (t === "number" ? ' min="1"' : "") + ">";
    return '<label class="' + (f[3] || "") + '">' + f[1] + h + "</label>";
  }
  function openForm(type, id, pre) {
    var item = id != null ? coll(type).filter(function (x) { return key(type, x) === id })[0] : null, d = new Date();
    var v = item || { date: today(), day: todayName || "Monday", room: pre || App().roomFilter() || (rooms[0] && rooms[0].name), start: nowHM(), end: pad(Math.min(23, d.getHours() + 2)) + ":" + pad(d.getMinutes()), sem: 1, cap: "" };
    M = { type: type, id: id != null ? id : null };
    $("fmTitle").textContent = T[type][item ? 1 : 0];
    $("fmForm").innerHTML = FIELDS[type].map(function (f) { return control(f, v[f[0]], item && type === "room" && f[0] === "name") }).join("") + '<button class="btn sm" type="submit">' + (item ? "Save changes" : type === "claim" ? "Claim room" : "Save") + "</button>";
    $("fmModal").hidden = false; hint();
  }
  function closeForm() { $("fmModal").hidden = true; M = null }
  function collect() { var o = {}; $("fmForm").querySelectorAll("[data-k]").forEach(function (e) { o[e.dataset.k] = e.value.trim() }); return o }
  function hint() {
    var h = $("fmHint"), o = collect();
    if (!M || M.type === "room" || !o.start || o.start >= o.end) { h.hidden = true; return }
    var c = clash(M.type, o, M.id); h.hidden = false; h.className = "hint" + (c ? " warn" : "");
    h.textContent = c ? "Clash: " + o.room + " is used by " + c.subject + " (" + c.start + "–" + c.end + ")." : "Room " + o.room + " is free for this slot.";
  }
  function check(o) {
    var t = M.type;
    if (t === "room") return !o.name ? "Enter a room name" : !(+o.cap > 0) ? "Capacity must be at least 1" : (M.id == null && find(o.name)) ? "Room " + o.name + " already exists" : "";
    if (!o.subject || !o.lecturer) return "Fill in the course and lecturer";
    if (!o.start || !o.end || o.start >= o.end) return "End time must be after start time";
    if (t === "claim") {
      if (!o.date) return "Pick a date";
      if (M.id == null) {
        if (o.date < today()) return "That date has already passed";
        if (o.date === today() && o.end <= nowHM()) return "That time has already ended";
        if (o.date === today() && status(o.room)[0] === "Maintenance") return "Room " + o.room + " has an urgent damage report open";
      }
    }
    var c = clash(t, o, M.id); return c ? "Clash: " + o.room + " is used by " + c.subject + " (" + c.start + "–" + c.end + ")" : "";
  }
  function persist() { write(RK, rooms); write(SK, sched); write(CK, claims); App().sync() }
  $("fmForm").onsubmit = function (e) {
    e.preventDefault();
    var o = collect(), er = check(o); if (er) return App().toast(er);
    var t = M.type, list = coll(t), it = M.id != null ? list.filter(function (x) { return key(t, x) === M.id })[0] : null;
    if (t === "room") o.cap = +o.cap; else o.sem = +o.sem;
    if (it) Object.assign(it, o); else { if (t !== "room") o.id = Date.now(); list.push(o) }
    var msg = it ? "Changes saved" : t === "claim" ? "Room " + o.room + " claimed" : "Added";
    closeForm(); persist(); App().toast(msg);
  };
  $("fmForm").oninput = hint; $("fmForm").onchange = hint;
  $("fmClose").onclick = closeForm; $("fmModal").onclick = function (e) { if (e.target === this) closeForm() };
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !$("fmModal").hidden) closeForm() });
  function del(t, id) {
    var label = t === "room" ? "room " + id : t === "claim" ? "room claim" : "weekly class";
    var message = t === "room"
      ? "Delete room " + id + "?\nIts classes and claims will be removed too. Existing reports are kept."
      : "Delete this " + label + "?";
    App().confirm({
      title: "Delete " + label,
      message: message,
      onConfirm: function () {
        if (t === "room") { rooms = rooms.filter(function (r) { return r.name !== id }); sched = sched.filter(function (s) { return s.room !== id }); claims = claims.filter(function (c) { return c.room !== id }) }
        else if (t === "claim") claims = claims.filter(function (c) { return c.id !== id });
        else sched = sched.filter(function (s) { return s.id !== id });
        persist(); App().toast("Deleted");
      }
    });
  }

  /* ---------- Admin tables ---------- */
  function admin() {
    var t = admTab;
    document.querySelectorAll("#admTabs [data-adm]").forEach(function (b) { b.classList.toggle("on", b.dataset.adm === t) });
    $("admSec").hidden = t !== "sec"; var box = $("admBody"); if (t === "sec") { box.innerHTML = ""; return }
    var type = t === "claims" ? "claim" : t === "sched" ? "sched" : "room", list, head, row;
    if (type === "claim") { list = claims.slice().sort(function (a, b) { return (a.date + a.start).localeCompare(b.date + b.start) }); head = ["Date", "Time", "Course", "Lecturer", "Class", "Sem", "Room"]; row = function (c) { return [c.date, c.start + "–" + c.end, c.subject, c.lecturer, c.kelas || "—", c.sem || "—", c.room] } }
    else if (type === "sched") { list = sched.slice().sort(function (a, b) { return DAYS.indexOf(a.day) - DAYS.indexOf(b.day) || byStart(a, b) }); head = ["Day", "Time", "Course", "Lecturer", "Class", "Sem", "Room"]; row = function (s) { return [s.day, s.start + "–" + s.end, s.subject, s.lecturer, s.kelas || "—", s.sem || "—", s.room] } }
    else { list = rooms; head = ["Room", "Capacity", "Facilities"]; row = function (r) { return [r.name, r.cap, r.fac || "—"] } }
    box.innerHTML = '<div class="admtop"><button class="btn sm" type="button" data-add="' + type + '">+ Add</button><span class="sub">' + list.length + ' item(s)</span></div><div class="tablewrap"><table class="sched"><thead><tr>' + head.map(function (h) { return "<th>" + h + "</th>" }).join("") + "<th></th></tr></thead><tbody>" +
      (list.length ? list.map(function (x) { var k = type + ":" + esc(key(type, x)); return "<tr>" + row(x).map(cell).join("") + '<td class="acts"><button class="btn sm" type="button" data-edit="' + k + '">Edit</button> <button class="btn sm del" type="button" data-del="' + k + '">Delete</button></td></tr>' }).join("") : '<tr><td colspan="' + (head.length + 1) + '" class="empty">Nothing here yet.</td></tr>') + "</tbody></table></div>";
  }

  /* All rooms are always visible here, even while another room is filtered. */
  function renderAllRooms() {
    var box = $("allRoomsBody"); if (!box) return;
    box.innerHTML = rooms.map(function (r) {
      var open = openReports(r.name), urgent = open.some(function (x) { return x.urgensi === "High" });
      var count = '<span class="tag s-' + (urgent ? "new" : open.length ? "prog" : "done") + '">' + open.length + "</span>";
      return "<tr><td><b>" + esc(r.name) + "</b></td>" + cell(r.cap) + cell(r.fac || "—") + "<td>" + tag(status(r.name)) + "</td><td>" + count +
        '</td><td class="acts"><button class="btn sm" type="button" data-room="' + esc(r.name) + '">View</button></td></tr>';
    }).join("") || '<tr><td colspan="6" class="empty">No rooms yet. Add one in the admin console.</td></tr>';
  }

  /* ---------- Page rendering ---------- */
  /* Small renderers keep refresh() as a short list of what updates on screen. */
  function renderRoomDetail(sel, t0) {
    var r = sel && find(sel);
    if (!r) { $("rmDetail").innerHTML = '<p class="sub">Pick a room on the floor plan to see its capacity, status, reports, and today’s usage. Lists on the Schedule page then show only that room.</p>'; return; }
    var o = openReports(r.name), ag = items(t0, r.name);
    $("rmDetail").innerHTML = "<h3>Room " + esc(r.name) + " " + tag(status(r.name)) + ' <button class="btn sm" type="button" data-claim="' + esc(r.name) + '">Claim this room</button></h3><p>Capacity ' + r.cap + " people · " + esc(r.fac || "No facilities listed") + "</p><p>" +
      (o.length ? o.length + " open report" + (o.length > 1 ? "s" : "") + " for this room." : "No open reports.") + " " + (ag.length ? "Today: " + ag.map(function (i) { return i.start + "–" + i.end + " " + esc(i.subject) + (i.claim ? " (claimed)" : "") }).join(", ") : "No classes or claims today.") + "</p>";
  }

  function renderSchedule(sel) {
    $("dayTabs").innerHTML = DAYS.map(function (d) { return '<button type="button" class="daytab' + (d === day ? " on" : "") + '" data-day="' + d + '">' + d + (d === todayName ? " (today)" : "") + "</button>" }).join("");
    var list = sched.filter(function (s) { return s.day === day && (!sel || s.room === sel) }).sort(byStart);
    $("schedBody").innerHTML = list.length ? list.map(function (s) {
      return "<tr><td><b>" + s.start + "–" + s.end + "</b></td>" + cell(s.subject) + cell(s.lecturer) + cell(s.kelas || "—") + cell(s.sem || "—") + cell(s.room) + "<td>" + tag(find(s.room) ? status(s.room) : ["Room removed", "new"]) + "</td></tr>";
    }).join("") : '<tr><td colspan="7" class="empty">No classes on ' + day + (sel ? " in " + esc(sel) : "") + ".</td></tr>";
  }

  function renderClaims(sel, t0, nowT) {
    var cl = claims.filter(function (c) { return c.date >= t0 && (!sel || c.room === sel) }).sort(function (a, b) { return (a.date + a.start).localeCompare(b.date + b.start) });
    $("claimBody").innerHTML = cl.length ? cl.map(function (c) {
      var st = c.date > t0 ? ["Upcoming", "new"] : c.end <= nowT ? ["Ended", "done"] : c.start <= nowT ? ["Ongoing", "prog"] : ["Later today", "new"];
      return "<tr><td><b>" + c.date + "</b></td><td>" + c.start + "–" + c.end + "</td>" + cell(c.subject) + cell(c.lecturer) + cell(c.kelas || "—") + cell(c.sem || "—") + cell(c.room) + "<td>" + tag(st) + "</td></tr>";
    }).join("") : '<tr><td colspan="8" class="empty">No upcoming claims' + (sel ? " for " + esc(sel) : "") + ". Use “Claim a room” to book one.</td></tr>";
  }

  function renderFeeds(t0) {
    var tl = items(t0);
    $("todayList").innerHTML = tl.length ? tl.map(function (i) { return '<div class="ag"><b>' + i.start + "</b><div><strong>" + esc(i.subject) + "</strong><small>" + meta(i) + "</small></div></div>" }).join("") : '<p class="sub">' + (todayName ? "No classes or claims today." : "Weekend: no classes scheduled.") + "</p>";
    var op = App().reports().filter(function (x) { return x.status !== "Done" }).sort(function (a, b) { return b.ts - a.ts }).slice(0, 4);
    $("recentList").innerHTML = op.length ? op.map(function (x) { return '<div class="ag"><span class="tag s-' + (x.status === "New" ? "new" : "prog") + '">' + x.status + "</span><div><strong>" + esc(x.room + ", " + x.fasilitas) + "</strong><small>" + esc(x.tiket + " · " + x.urgensi + " urgency") + "</small></div></div>" }).join("") : '<p class="sub">No open reports. Every room is in good condition.</p>';
  }

  function refresh() {
    renderAllRooms();
    var sel = App().roomFilter(), names = rooms.map(function (r) { return r.name }), t0 = today(), nowT = nowHM();
    var avail = names.filter(function (n) { return status(n)[0] === "Available" }).length;
    $("rmStats").innerHTML = chip("Rooms", rooms.length) + chip("Total capacity", rooms.reduce(function (a, r) { return a + r.cap }, 0)) + chip("Available now", avail) + chip("In use now", names.filter(inUse).length);

    renderRoomDetail(sel, t0);
    renderSchedule(sel);
    renderClaims(sel, t0, nowT);
    renderFeeds(t0);

    document.querySelectorAll(".rfbar").forEach(function (b) { b.hidden = !sel; b.innerHTML = sel ? "<span>Showing room <b>" + esc(sel) + '</b> only.</span><button class="btn sm" type="button" data-clearroom>Show all rooms</button>' : "" });
    admin();
    if (cur === "admin" && !App().isAdmin()) nav("dashboard");
  }

  var TITLES = { dashboard: "Dashboard", rooms: "Rooms & availability", schedule: "Schedule & claims", reports: "Damage reports", admin: "Admin console" };
  window.nav = function (p) {
    cur = p;
    document.querySelectorAll(".page").forEach(function (e) { e.classList.toggle("on", e.id === "page-" + p) });
    document.querySelectorAll(".snav [data-page]").forEach(function (b) { b.classList.toggle("on", b.dataset.page === p) });
    $("crumb").textContent = TITLES[p]; window.scrollTo(0, 0);
  };
  document.addEventListener("click", function (e) {
    var t = e.target.closest("[data-clearroom],[data-close],[data-page],[data-day],[data-adm],[data-claim],[data-add],[data-edit],[data-del],[data-room]"); if (!t) return;
    var d = t.dataset, q;
    if (d.room !== undefined) { App().setRoom(d.room); nav("rooms") }
    else if (d.clearroom !== undefined) App().setRoom("");
    else if (d.close) $(d.close).hidden = true;
    else if (d.page) nav(d.page);
    else if (d.day) { day = d.day; refresh() }
    else if (d.adm) { admTab = d.adm; refresh() }
    else if (d.claim !== undefined) openForm("claim", null, d.claim)
    else if (d.add) openForm(d.add)
    else if (d.edit) { q = ref(d.edit); openForm(q[0], q[1]) }
    else if (d.del) { q = ref(d.del); del(q[0], q[1]) }
  });
  window.RoomStore = { names: function () { return rooms.map(function (r) { return r.name }) } };
  window.RoomUI = { refresh: refresh };
})();
