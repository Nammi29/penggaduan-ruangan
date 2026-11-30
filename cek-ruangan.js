/* Halaman cek ruangan: ambil status sensor IR dari backend (api.php) lewat fetch.
   Web murni, tanpa framework. Untuk uji tanpa hardware: DEMO = true. */
(function () {
  "use strict";

  /* ===== PENGATURAN ===== */
  var API_URL = "api.php";       // endpoint backend, satu folder dengan file ini
  var REFRESH_MS = 5000;         // jeda polling, milidetik
  var DEMO = false;              // true = simulasi tanpa ESP-01
  var ROOMS = ["F204", "F205", "F207", "F208", "F209", "F210", "F211", "Lab Jarkom", "Lab A", "Lab B", "Lab C"];
  var LOGKEY = "ups-cek-ruangan-log";
  var ROOMKEY = "ups-cek-ruangan-room";
  /* ====================== */

  var $ = function (id) { return document.getElementById(id) };
  var lastStatus = null, hasData = false, demoCount = 0;

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }

  function paramRoom() {
    try { return new URLSearchParams(location.search).get("room") || "" } catch (e) { return "" }
  }

  function currentRoom() { return $("roomSelect").value || paramRoom() || ROOMS[0] }

  function initRooms() {
    var sel = $("roomSelect"), room = paramRoom() || (function () { try { return localStorage.getItem(ROOMKEY) || "" } catch (e) { return "" } })();
    ROOMS.concat(room && ROOMS.indexOf(room) < 0 ? [room] : []).forEach(function (r) {
      var o = document.createElement("option"); o.textContent = r; sel.appendChild(o);
    });
    if (room && ROOMS.indexOf(room) > -1) sel.value = room;
  }

  function stamp(ts) {
    if (!ts) return "—";
    var d = new Date(ts < 1e12 ? ts * 1000 : ts);
    if (isNaN(d.getTime())) return "—";
    return d.toLocaleString("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit" });
  }

  function setConn(on, text) {
    $("conn").className = "conn " + (on ? "on" : "off");
    $("connText").textContent = text;
  }

  function setStatus(state, title, detail, tag, tagClass) {
    $("statusPanel").setAttribute("data-state", state);
    $("statusText").textContent = title;
    $("statusDetail").textContent = detail;
    $("statusTag").textContent = tag;
    $("statusTag").className = "tag " + (tagClass || "s-new");
  }

  function readLog() { try { var v = JSON.parse(localStorage.getItem(LOGKEY)); return Array.isArray(v) ? v : [] } catch (e) { return [] } }
  function writeLog(v) { try { localStorage.setItem(LOGKEY, JSON.stringify(v.slice(0, 20))) } catch (e) { } }

  function renderLog() {
    var box = $("log"); box.textContent = "";
    var rows = readLog().filter(function (x) { return !currentRoom() || x.room === currentRoom() });
    if (!rows.length) { box.appendChild(el("div", "empty", "Belum ada perubahan status.")); return; }
    rows.forEach(function (x) {
      var row = el("div", "logrow");
      var left = el("span");
      left.appendChild(el("b", "", x.room));
      left.appendChild(document.createTextNode(" — " + (x.occupied ? "Terisi" : "Kosong")));
      row.appendChild(left);
      row.appendChild(el("span", "", stamp(x.ts)));
      box.appendChild(row);
    });
  }

  function noteChange(room, occupied, ts) {
    var key = room + ":" + occupied;
    if (lastStatus === key) return;
    lastStatus = key;
    var rows = readLog();
    rows.unshift({ room: room, occupied: !!occupied, ts: ts || Date.now() / 1000 });
    writeLog(rows);
    renderLog();
  }

  function render(data) {
    var room = data.room || currentRoom(), ts = data.ts || 0;
    hasData = true;
    setConn(true, "Terhubung");
    $("updated").textContent = "Diperbarui: " + stamp(ts);
    if (data.occupied === true || data.occupied === "1" || data.occupied === 1) {
      setStatus("busy", "Ruangan terisi", "Sensor IR mendeteksi ada objek/gerakan di " + room + ".", "Terisi", "s-new");
      noteChange(room, true, ts);
    } else if (data.occupied === false || data.occupied === "0" || data.occupied === 0) {
      setStatus("free", "Ruangan kosong", "Sensor IR tidak mendeteksi objek di " + room + ".", "Kosong", "s-done");
      noteChange(room, false, ts);
    } else {
      setStatus("warn", "Belum ada data", "ESP-01 belum mengirim status untuk " + room + ".", "Menunggu", "s-prog");
    }
  }

  function fail(message) {
    setConn(false, "Tidak terhubung");
    if (!hasData) { setStatus("warn", "Tidak terhubung", message, "Error", "s-new"); $("updated").textContent = "Diperbarui: —" }
    else $("statusDetail").textContent = message + " Menampilkan data terakhir.";
  }

  function demo() {
    var room = currentRoom(), occupied = demoCount % 4 < 2;
    demoCount++;
    render({ room: room, occupied: occupied, ts: Math.floor(Date.now() / 1000) });
  }

  function poll() {
    if (DEMO) { demo(); return }
    var room = currentRoom();
    fetch(API_URL + "?action=get&room=" + encodeURIComponent(room) + "&_=" + Date.now(), { cache: "no-store" })
      .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json() })
      .then(function (j) {
        if (j && j.ok === false) throw new Error(j.error || "API menolak permintaan");
        render(j || {});
      })
      .catch(function (e) { fail("Gagal menghubungi " + API_URL + " (" + e.message + ").") });
  }

  function init() {
    initRooms();
    if (DEMO) $("modeInfo").textContent = "Simulasi (DEMO = true)";
    $("btnRefresh").onclick = poll;
    $("roomSelect").onchange = function () {
      var r = currentRoom();
      try { localStorage.setItem(ROOMKEY, r) } catch (e) { }
      history.replaceState(null, "", location.pathname + "?room=" + encodeURIComponent(r));
      lastStatus = null; hasData = false; renderLog(); poll();
    };
    document.addEventListener("visibilitychange", function () { if (!document.hidden) poll() });
    renderLog(); poll();
    setInterval(poll, REFRESH_MS);
  }

  init();
})();
