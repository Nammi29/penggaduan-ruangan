<?php
/* Endpoint penulisan yang kompatibel dengan kode ESP-01 Anda:
   http://domainkamu.com/monitoring/update.php?status=0&token=TOKEN_RAHASIA_123

   Hasil disimpan ke status.json dengan format yang sama seperti api.php,
   sehingga halaman cek-ruangan.html bisa langsung membacanya lewat api.php?action=get. */

require_once __DIR__ . "/status_store.php";

$TOKEN = "TOKEN_RAHASIA_123";   // TODO: ganti, samakan dengan const char* token di ESP
$DEFAULT_ROOM = "F204";          // ruangan default jika ESP tidak mengirim param room

$status = isset($_GET["status"]) ? trim($_GET["status"]) : "";
$token  = isset($_GET["token"]) ? $_GET["token"] : "";

if (!hash_equals($TOKEN, (string)$token)) {
    ss_respond(array("ok" => false, "error" => "Unauthorized"), 401);
}

$occupied = ss_to_bool($status);
if ($occupied === null) {
    ss_respond(array("ok" => false, "error" => "Status harus 0 atau 1"), 400);
}

$room = isset($_GET["room"]) ? trim($_GET["room"]) : $DEFAULT_ROOM;
if (!ss_valid_room($room)) {
    ss_respond(array("ok" => false, "error" => "Invalid room"), 400);
}

$ts = time();
if (!ss_write(array($room => array("occupied" => $occupied, "ts" => $ts)))) {
    ss_respond(array("ok" => false, "error" => "Could not write status.json"), 500);
}

ss_respond(array("ok" => true, "room" => $room, "occupied" => $occupied, "ts" => $ts));
