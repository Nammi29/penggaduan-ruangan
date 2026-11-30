<?php
/* Endpoint baca untuk cek-ruangan.html.
   ESP-01 dengan mode AT mengirim POST JSON ke file ini (alternatif).
   Jika ESP-01 sudah di-flash dengan core Arduino seperti kode Anda, gunakan update.php. */

require_once __DIR__ . "/status_store.php";

$TOKEN = "ganti-token-rahasia";   // TODO: ganti, samakan dengan DEVICE_TOKEN sketch mode AT
$MAXLEN = 2048;

$method = isset($_SERVER["REQUEST_METHOD"]) ? $_SERVER["REQUEST_METHOD"] : "GET";
if ($method === "OPTIONS") ss_respond(array("ok" => true), 204);

$action = isset($_GET["action"]) ? $_GET["action"] : "get";

if ($action === "get") {
    $all = ss_read();
    $room = isset($_GET["room"]) ? trim($_GET["room"]) : "";
    if ($room === "") ss_respond($all);
    if (!ss_valid_room($room)) ss_respond(array("ok" => false, "error" => "Invalid room"), 400);
    if (!isset($all[$room])) ss_respond(array("room" => $room, "occupied" => null, "ts" => 0));
    $v = $all[$room];
    ss_respond(array(
        "room" => $room,
        "occupied" => isset($v["occupied"]) ? $v["occupied"] : null,
        "ts" => isset($v["ts"]) ? $v["ts"] : 0
    ));
}

if ($action === "post") {
    if ($method !== "POST") ss_respond(array("ok" => false, "error" => "POST required"), 405);
    $raw = @file_get_contents("php://input", false, null, 0, $MAXLEN + 1);
    if ($raw === false || strlen($raw) > $MAXLEN) ss_respond(array("ok" => false, "error" => "Payload too large"), 413);
    $json = json_decode($raw, true);
    if (!is_array($json)) ss_respond(array("ok" => false, "error" => "Invalid JSON"), 400);

    $token = isset($json["token"]) ? $json["token"] : (isset($_SERVER["HTTP_X_DEVICE_TOKEN"]) ? $_SERVER["HTTP_X_DEVICE_TOKEN"] : "");
    if (!hash_equals($TOKEN, (string)$token)) ss_respond(array("ok" => false, "error" => "Unauthorized"), 401);

    $room = isset($json["room"]) ? trim($json["room"]) : "";
    if (!ss_valid_room($room)) ss_respond(array("ok" => false, "error" => "Invalid room"), 400);

    $occupied = ss_to_bool(isset($json["occupied"]) ? $json["occupied"] : null);
    if ($occupied === null) ss_respond(array("ok" => false, "error" => "Invalid occupied value"), 400);

    $ts = time();
    if (!ss_write(array($room => array("occupied" => $occupied, "ts" => $ts)))) {
        ss_respond(array("ok" => false, "error" => "Could not write status.json"), 500);
    }
    ss_respond(array("ok" => true, "room" => $room, "occupied" => $occupied, "ts" => $ts));
}

ss_respond(array("ok" => false, "error" => "Unknown action"), 400);
