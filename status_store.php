<?php
/* Fungsi bersama untuk api.php dan update.php.
   File status.json berisi: {"F204":{"occupied":true,"ts":1234567890}, ...} */

if (!function_exists("hash_equals")) {
    function hash_equals($a, $b) { return (string)$a === (string)$b; }
}

function ss_respond($data, $code = 200) {
    http_response_code($code);
    header("Content-Type: application/json; charset=utf-8");
    header("Cache-Control: no-store, no-cache, must-revalidate, max-age=0");
    header("Access-Control-Allow-Origin: *");
    header("Access-Control-Allow-Headers: Content-Type, X-Device-Token");
    header("Access-Control-Allow-Methods: GET, POST, OPTIONS");
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

function ss_valid_room($r) {
    return is_string($r) && preg_match('/^[A-Za-z0-9][A-Za-z0-9 _-]{0,31}$/', $r) === 1;
}

function ss_to_bool($v) {
    if ($v === true || $v === 1 || $v === "1" || strtolower((string)$v) === "true") return true;
    if ($v === false || $v === 0 || $v === "0" || strtolower((string)$v) === "false") return false;
    return null;
}

function ss_file() { return __DIR__ . "/status.json"; }

function ss_read() {
    $file = ss_file();
    if (!file_exists($file)) return array();
    $raw = @file_get_contents($file);
    $data = $raw ? json_decode($raw, true) : null;
    return is_array($data) ? $data : array();
}

function ss_write($update) {
    $file = ss_file();
    $fp = @fopen($file, "c+");
    if (!$fp) return false;
    if (!flock($fp, LOCK_EX)) { fclose($fp); return false; }
    rewind($fp);
    $raw = stream_get_contents($fp);
    $data = ($raw !== false && $raw !== "") ? json_decode($raw, true) : null;
    if (!is_array($data)) $data = array();
    foreach ($update as $k => $v) $data[$k] = $v;
    rewind($fp);
    ftruncate($fp, 0);
    $ok = fwrite($fp, json_encode($data, JSON_UNESCAPED_UNICODE)) !== false;
    fflush($fp);
    flock($fp, LOCK_UN);
    fclose($fp);
    return $ok;
}
