# Dashboard Prestasi Kompetisi Mahasiswa

Dashboard pelaporan hasil kompetisi mahasiswa berbasis web (statis, tanpa build step),
dibangun dari data pada `data kompetisi 20252026.xlsx`.

## Menjalankan

Cukup buka `index.html` langsung di browser, atau jalankan static server, misalnya:

```bash
python3 -m http.server 8000
```

lalu buka `http://localhost:8000`.

Tidak ada dependensi internet saat runtime — Chart.js sudah di-vendor secara lokal di
`vendor/chart.umd.min.js`.

## Struktur

- `index.html` — struktur halaman & markup dashboard
- `assets/style.css` — desain sistem (tema terang/gelap, layout responsif, animasi)
- `assets/data.js` — data kompetisi hasil konversi dari xlsx (`window.COMPETITION_DATA`)
- `assets/app.js` — logika filter, agregasi, rendering chart & tabel
- `vendor/chart.umd.min.js` — Chart.js v4 (vendored)
- `data/competition-data.json` — data mentah dalam format JSON (referensi/arsip)

## Catatan logika data

- Satu **prestasi** = satu **Proposal No** yang unik. Baris dengan Proposal No yang
  sama (anggota tim) digabung menjadi satu entri prestasi dan dihitung satu kali di
  seluruh KPI, chart, dan tabel.
- Semua chart dan KPI bereaksi terhadap kombinasi filter yang aktif (lingkup, status,
  kategori, cabang, kategori Simkatmawa, bentuk pelaksanaan, jenis peserta,
  keterwakilan, dosen pembimbing, rentang tanggal, dan pencarian bebas teks).
- Tombol **Ekspor CSV** mengekspor data prestasi yang sedang tampil sesuai filter aktif.

## Memperbarui data

Untuk mengganti data dengan file Excel yang baru, jalankan ulang skrip konversi berikut
(butuh `openpyxl`) lalu regenerasi `assets/data.js`:

```bash
python3 - <<'PY'
import openpyxl, json

wb = openpyxl.load_workbook('data kompetisi 20252026.xlsx', data_only=True)
ws = wb['Sheet1']
rows = list(ws.iter_rows(min_row=1, values_only=True))
keys = ['proposalNo','nim','nama','competitionName','organizer','startDate','endDate',
        'scope','participant','represent','category','bentuk','cabang','simkatmawa',
        'supervisor1','supervisor2','status','creditPoint','link']

def to_iso(d):
    if not d:
        return None
    dd, mm, yyyy = d.split('-')
    return f'{yyyy}-{mm}-{dd}'

out = []
for r in rows[1:]:
    d = dict(zip(keys, r))
    d['startDate'] = to_iso(d['startDate'])
    d['endDate'] = to_iso(d['endDate'])
    d['creditPoint'] = int(d['creditPoint'])
    out.append(d)

with open('data/competition-data.json', 'w', encoding='utf-8') as f:
    json.dump(out, f, ensure_ascii=False, indent=2)

with open('assets/data.js', 'w', encoding='utf-8') as f:
    f.write('window.COMPETITION_DATA = ')
    json.dump(out, f, ensure_ascii=False)
    f.write(';\n')
PY
```
