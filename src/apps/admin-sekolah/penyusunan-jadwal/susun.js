// Aturan hitung Penyusunan Jadwal tanpa React: jam per hari, baris kisi, bentrok guru, jam otomatis, dan penanda langkah.
// Bahannya jawaban rute yang sudah ada (dropdown waktu, hari, offering, guru-mapel, dan daftar jadwal `limit=all`).

export const KBM = 'KBM';
export const LAMA_BAWAAN = 45;
const URUTAN_HARI = ['senin', 'selasa', 'rabu', 'kamis', 'jumat', 'sabtu', 'minggu'];

export const daftar = (n) => (Array.isArray(n) ? n : []);

/** "07:00:00", "07:00", atau "07.00" menjadi "07.00". */
export const jamTitik = (s) => String(s ?? '').trim().slice(0, 5).replace(':', '.');
/** "10:15:00 - 11:35:00" dari server menjadi "10.15 - 11.35". */
export const waktuTitik = (s) => String(s ?? '').split('-').map(jamTitik).filter(Boolean).join(' - ');

export const menit = (jam) => {
  const [h, m] = jamTitik(jam).split('.').map(Number);
  return (h || 0) * 60 + (m || 0);
};

export const jamDariMenit = (n) => {
  const x = Math.max(0, Math.min(n, 1439));
  return `${String(Math.floor(x / 60)).padStart(2, '0')}.${String(x % 60).padStart(2, '0')}`;
};

const urutanHari = (nama) => {
  const i = URUTAN_HARI.indexOf(String(nama ?? '').toLowerCase().replace(/'/g, ''));
  return i < 0 ? URUTAN_HARI.length : i;
};

/** Hari yang punya jam, berurutan Senin sampai Minggu: `[{ id, nama, jam: [{ id, mulai, selesai, jenis }] }]`. */
export function susunHari(waktu, hari) {
  const nama = new Map(daftar(hari).map((h) => [String(h.id), h.nama_hari]));
  const per = new Map();
  daftar(waktu).forEach((w) => {
    const kunci = String(w.hari_id);
    if (!nama.has(kunci)) return;
    if (!per.has(kunci)) per.set(kunci, { id: w.hari_id, nama: nama.get(kunci), jam: [] });
    per.get(kunci).jam.push({
      id: w.id, mulai: jamTitik(w.jam_mulai), selesai: jamTitik(w.jam_selesai), jenis: w.kategori_waktu || '',
    });
  });
  const hasil = [...per.values()].sort((a, b) => urutanHari(a.nama) - urutanHari(b.nama));
  hasil.forEach((h) => h.jam.sort((a, b) => a.mulai.localeCompare(b.mulai)));
  return hasil;
}

export const jumlahKbm = (hari) => hari.reduce((n, h) => n + h.jam.filter((w) => w.jenis === KBM).length, 0);

/** Satu baris kisi per jam mulai; jam selesai baris = yang paling banyak dipakai. */
export function barisKisi(hari) {
  const per = new Map();
  hari.forEach((h) => h.jam.forEach((w) => {
    const hitung = per.get(w.mulai) ?? new Map();
    hitung.set(w.selesai, (hitung.get(w.selesai) ?? 0) + 1);
    per.set(w.mulai, hitung);
  }));
  return [...per.keys()].sort().map((mulai) => ({
    mulai, selesai: [...per.get(mulai)].sort((a, b) => b[1] - a[1])[0][0],
  }));
}

/** Daftar jadwal hanya mengirim nama: jam dicocokkan lewat hari dan jam mulai, kelas lewat namanya. */
const mulaiBaris = (row) => jamTitik(String(row?.waktu ?? '').split('-')[0]);
export const kunciSel = (kelas, hari, mulai) => `${kelas}|${hari}|${mulai}`;
export const barisKbm = (jadwal) => daftar(jadwal).filter((r) => r.kategori === KBM && r.kelas);

export function petaJadwal(jadwal) {
  return new Map(barisKbm(jadwal).map((r) => [kunciSel(r.kelas, r.hari, mulaiBaris(r)), r]));
}

export const barisDiSel = (jadwal, kelas, hari, mulai) => (
  barisKbm(jadwal).filter((r) => r.kelas === kelas && r.hari === hari && mulaiBaris(r) === mulai)
);

/**
 * Sel yang sasarannya tidak pasti: daftar jadwal tidak mengirim id hari, jadi dua hari bernama sama (atau dua baris pada
 * sel yang sama) tidak terbedakan. Kunci sel -> semua barisnya; sel tanpa baris tidak masuk (mengisinya memakai id jam).
 */
export function selGanda(hari, jadwal, kelas) {
  const jam = new Map();
  hari.forEach((h) => h.jam.forEach((w) => {
    if (w.jenis !== KBM) return;
    const kunci = kunciSel(kelas, h.nama, w.mulai);
    jam.set(kunci, (jam.get(kunci) ?? 0) + 1);
  }));
  const baris = new Map();
  barisKbm(jadwal).filter((r) => r.kelas === kelas).forEach((r) => {
    const kunci = kunciSel(kelas, r.hari, mulaiBaris(r));
    baris.set(kunci, [...(baris.get(kunci) ?? []), r]);
  });
  return new Map([...baris].filter(([kunci, isi]) => isi.length > 1 || jam.get(kunci) > 1));
}

/** Guru di kelas lain pada jam yang sama: nama guru -> nama kelas. */
export function guruSibuk(jadwal, hari, mulai, kelas) {
  return new Map(barisKbm(jadwal)
    .filter((r) => r.hari === hari && mulaiBaris(r) === mulai && r.kelas !== kelas && r.nama_guru && r.nama_guru !== '-')
    .map((r) => [r.nama_guru, r.kelas]));
}

export const jamOffering = (jadwal, kode) => barisKbm(jadwal).filter((r) => r.kode_offering === kode).length;

export const jamGuruOffering = (jadwal, kode, nama) => (
  barisKbm(jadwal).filter((r) => r.kode_offering === kode && r.nama_guru === nama).length
);

/** Guru per mapel kelas: id offering -> penugasan. */
export function pengampuPerOffering(guruMapel) {
  const per = new Map();
  daftar(guruMapel).forEach((g) => {
    const kunci = String(g.offering_id);
    per.set(kunci, [...(per.get(kunci) ?? []), g]);
  });
  return per;
}

/** Empat penanda langkah. `null` = angkanya belum diketahui. */
export function penandaLangkah({ mapel, offering, guruMapel, hari, jadwal, kelas }) {
  const tanpaKelas = mapel && mapel.filter((m) => Number(m.jumlah_kelas) === 0).length;
  const pengampu = guruMapel && pengampuPerOffering(guruMapel);
  const terisiGuru = offering && pengampu ? offering.filter((o) => pengampu.has(String(o.id))).length : null;
  const kbm = hari && jumlahKbm(hari);
  const total = hari && kelas ? kbm * kelas.length : null;
  const terisi = jadwal ? barisKbm(jadwal).length : null;
  const belum = offering && terisiGuru !== null ? offering.length - terisiGuru : null;
  return [
    {
      layar: 'mata-pelajaran', judul: 'Mata pelajaran',
      angka: mapel ? `${mapel.length} mapel` : null,
      ket: mapel ? (tanpaKelas ? `${tanpaKelas} belum punya kelas` : (mapel.length ? 'Lengkap' : 'Belum ada mapel')) : null,
      beres: Boolean(mapel?.length) && tanpaKelas === 0,
    },
    {
      layar: 'guru-mapel', judul: 'Guru mapel',
      angka: belum === null ? null : `${terisiGuru} dari ${offering.length} terisi`,
      ket: belum === null ? null : (belum ? `${belum} belum ada guru` : (offering.length ? 'Lengkap' : 'Belum ada mapel kelas')),
      beres: belum === 0 && offering.length > 0,
    },
    {
      layar: 'waktu', judul: 'Jam pelajaran',
      angka: hari ? `${kbm} jam per minggu` : null,
      ket: hari ? (hari.length ? rentangHari(hari) : 'Belum ada jam') : null,
      beres: Boolean(kbm),
    },
    {
      layar: 'jadwal-mapel', judul: 'Jadwal',
      angka: total === null || terisi === null ? null : `${terisi} dari ${total} jam`,
      ket: total === null || terisi === null ? null : (terisi < total ? `${total - terisi} jam masih kosong`
        : (total ? 'Lengkap' : (kbm ? 'Belum ada kelas' : 'Belum ada jam'))),
      beres: total > 0 && terisi !== null && terisi >= total,
    },
  ];
}

const rentangHari = (hari) => (hari.length === 1 ? hari[0].nama : `${hari[0].nama} sampai ${hari[hari.length - 1].nama}`);

/**
 * Jam baru menyambung jam yang paling akhir di hari yang dipilih; lamanya mengikuti jam KBM terakhir.
 * `acuan` null = hari yang dipilih belum berisi.
 */
export function jamLanjutan(hari, dipilih) {
  const semua = hari.filter((h) => dipilih.includes(String(h.id)))
    .flatMap((h) => h.jam.map((w) => ({ ...w, hari: h.nama })));
  semua.sort((a, b) => b.selesai.localeCompare(a.selesai) || urutanHari(a.hari) - urutanHari(b.hari));
  const kbm = semua.find((w) => w.jenis === KBM);
  const lama = kbm ? menit(kbm.selesai) - menit(kbm.mulai) : LAMA_BAWAAN;
  const acuan = semua[0] ?? null;
  const mulai = acuan ? acuan.selesai : '07.00';
  return { mulai, selesai: jamDariMenit(menit(mulai) + lama), lama, acuan };
}

/** Pesan penahan Simpan pada isian jam; '' = boleh. `kecuali` = id jam yang sedang diubah. */
export function galatJam(hari, dipilih, mulai, selesai, kecuali) {
  if (!mulai || !selesai) return 'Isi jam mulai dan selesai.';
  if (selesai <= mulai) return 'Jam selesai harus sesudah jam mulai.';
  for (const h of hari) {
    if (!dipilih.includes(String(h.id))) continue;
    const x = h.jam.find((w) => String(w.id) !== String(kecuali) && w.mulai < selesai && w.selesai > mulai);
    if (x) return `Bertabrakan dengan jam ${x.mulai} - ${x.selesai} hari ${h.nama}.`;
  }
  return '';
}

/** Pesan galat server untuk ditampilkan: `errors`, `conflicts`, `detail` (bentrok jadwal), lalu `msg`. */
export function pesanGalat(err, cadangan) {
  const data = err?.response?.data ?? {};
  const rinci = (Array.isArray(data.errors) ? data.errors : [])
    .concat(Array.isArray(data.conflicts) ? data.conflicts : [])
    .concat(Array.isArray(data.detail) ? data.detail : [])
    .map((x) => (typeof x === 'string' ? x : x?.msg || x?.message))
    .filter(Boolean);
  return rinci.length ? rinci.join(', ') : data.msg || data.message || cadangan;
}
