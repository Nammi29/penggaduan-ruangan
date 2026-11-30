# Panduan Cek Ruangan (Arduino Uno + ESP-01)

Sistem tetap berupa **web biasa**. Arduino Anda membaca sensor IR dan menampilkan status ke LCD, lalu ESP-01 yang sudah di-flash dengan **core Arduino** mengirim `0`/`1` lewat Serial ke `update.php` di hosting. Web membaca status dari `api.php` tiap 5 detik.

Sketch Arduino dan ESP yang Anda kirim **sudah saya simpan apa adanya** di folder `arduino/` — tidak perlu diubah kecuali token/alamat hosting. Ada perbaikan kecil (status tidak terkirim dobel saat startup, heartbeat 60 detik, WiFi timeout, dan `&room=F204` pada URL ESP).

## File yang dibuat / dipakai

| File | Fungsi |
| --- | --- |
| `cek-ruangan.html` | Halaman web status ruangan |
| `cek-ruangan.js` | Polling status + riwayat perubahan |
| `api.php` | Endpoint **baca** untuk web |
| `update.php` | Endpoint **tulis** yang cocok dengan ESP Anda (`?status=0&token=...`) |
| `status_store.php` | Fungsi bersama `api.php` dan `update.php` |
| `status.json` | Dibuat otomatis di hosting sebagai penyimpan status terakhir |
| `arduino/cek_ruangan_esp01/cek_ruangan_esp01.ino` | Sketch Uno: baca sensor IR + LCD + kirim `0`/`1` ke ESP |
| `arduino/esp01_update/esp01_update.ino` | Sketch ESP-01: terima `0`/`1` Serial → GET `update.php` |

## Alur data

```
Sensor IR (D2) -> Arduino -> LCD I2C
                     | Serial "0"/"1" (9600)
                     v
              ESP-01 (core Arduino)
                     | HTTP GET
                     v
      update.php -> status.json -> api.php?action=get -> cek-ruangan.html
```

## Rangkaian sesuai kode Anda

### Sensor IR
| Sensor | Arduino Uno |
| --- | --- |
| VCC | 5V |
| GND | GND |
| OUT | D2 |

Jika status terbalik, ubah `SENSOR_AKTIF_LOW` menjadi `false`.

### LCD I2C 16x2
| LCD | Arduino Uno |
| --- | --- |
| VCC | 5V |
| GND | GND |
| SDA | A4 |
| SCL | A5 |

Alamat di kode Anda `0x27`. Jika blank, coba `0x3F`.

### ESP-01 (sudah di-flash core Arduino)
| ESP-01 | Arduino Uno / catatan |
| --- | --- |
| VCC | **3.3V regulator**, jangan 5V |
| GND | GND |
| EN / CH_PD | 3.3V |
| TX | D10 (RX SoftwareSerial di kode Anda) |
| RX | D11 lewat pembagi tegangan: D11 → 1kΩ → RX ESP, RX ESP → 2kΩ → GND |

Kode Anda: `SoftwareSerial esp(10, 11);` → RX = 10, TX = 11.

> RX ESP-01 tidak tahan 5V. Wajib pembagi tegangan.

Saat **upload kode ke ESP-01**, lepas dulu kabel Serial dari Arduino karena pin Serial ESP dipakai booting/upload.

## Hosting

Upload file-file ini ke folder `/monitoring/` sesuai alamat di kode ESP Anda:

```
cek-ruangan.html
cek-ruangan.js
style.css
api.php
update.php
status_store.php
```

1. Pastikan folder bisa ditulis agar `update.php` bisa membuat `status.json`.
2. Samakan token:
   - ESP: `const char* token = "TOKEN_RAHASIA_123";`
   - `update.php`: `$TOKEN = "TOKEN_RAHASIA_123";`
3. Buka `http://domainkamu.com/monitoring/cek-ruangan.html?room=F204`.
4. Pastikan `cek-ruangan.js` berisi `var API_URL = "api.php";` (sudah bawaan).

Jika ESP tidak mengirim parameter `room`, `update.php` memakai `$DEFAULT_ROOM = "F204"`. Ingin ruangan lain, ubah nilai tersebut atau tambahkan `&room=F208` pada URL ESP.

## Sketch yang dipakai

Buka dua file ini di Arduino IDE:

1. `arduino/cek_ruangan_esp01/cek_ruangan_esp01.ino` → upload ke **Arduino Uno** (lepas ESP dulu).
2. `arduino/esp01_update/esp01_update.ino` → upload ke **ESP-01** lewat USB-TTL (lepas kabel Serial dari Uno).

Sebelum upload, isi di sketch ESP: `ssid`, `password`, `server`, `token`, dan `room`. Samakan `token` dengan `$TOKEN` di `update.php`.

## Kode ESP Anda

Kode yang Anda kirim sudah benar secara alur. URL-nya:

```cpp
const char* server = "http://domainkamu.com/monitoring/update.php";
```

Artinya `update.php` harus berada di folder `monitoring/`. Jika Anda lebih nyaman meletakkan file di root, ubah menjadi:

```cpp
const char* server = "http://domainkamu.com/update.php";
```

Respons dari server bisa dilihat di Serial Monitor (`HTTP Response: 200`). Kode `401` berarti token beda, `400` berarti status bukan `0`/`1`.

## Uji tanpa perangkat

Ubah di `cek-ruangan.js`:

```js
var DEMO = true;
```

Halaman akan menyimulasikan pergantian kosong/terisi.

## Catatan HTTPS

Kode ESP Anda memakai `http://` port 80. Jika domain hosting memaksa HTTPS, `http.begin()` bisa gagal. Solusinya:

- pakai `http://` khusus untuk endpoint `update.php`, atau
- ganti ke `https://` dengan `WiFiClientSecure` dan `setInsecure()` pada ESP, atau
- pakai reverse proxy yang melayani HTTP di backend.

## Troubleshooting

| Gejala | Penyebab / solusi |
| --- | --- |
| Web "Tidak terhubung" | `api.php` belum di-upload / salah `API_URL` |
| Web "Belum ada data" | ESP belum berhasil GET ke `update.php`; cek Serial Monitor |
| HTTP 401 | Token ESP beda dengan `$TOKEN` di `update.php` |
| HTTP 400 | Parameter `status` bukan `0`/`1`, atau `room` tidak valid |
| LCD blank | Salah alamat I2C / kabel SDA-SCL tertukar |
| Status terbalik | Ubah `SENSOR_AKTIF_LOW` |
| ESP tidak kirim | Cek baud Serial 9600 di Arduino dan ESP, serta kabel TX/RX |
| `status.json` tidak dibuat | Folder hosting belum writable |

Token di `update.php` dan `token` di ESP, serta `API_URL` di `cek-ruangan.js`, harus konsisten.
