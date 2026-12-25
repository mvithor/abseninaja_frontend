// Aturan murni isian nilai (kontrak bagian 4): kirim hanya murid dan bidang yang berubah, sertakan `sebelumnya` berisi
// nilai yang dilihat guru saat mulai mengubah. Angka kosong = `null` (mengosongkan, berbeda dari 0). Komentar dikosongkan
// dengan teks kosong, karena `null` pada teks tidak mengubah isi server. Komentar kosong dan `null` sama.
//
// Bentuk: murid = { id, nama, angka: number|null, catatan: string|null, terkunci?: boolean }
//         draf  = { [id]: { angka?: string, catatan?: string, dasar: { angka, catatan } } }
//         bidang = { angka: 'nilai'|'score', catatan: 'catatan'|'feedback'|null }

export const MAKS_MURID_PER_KIRIM = 200;
export const MAKS_HURUF_CATATAN = 2000;

export const teksAngka = (angka) => (angka === null || angka === undefined ? '' : String(angka));

/** Teks isian menjadi angka bulat 0..maks; kosong = null. */
export function bacaAngka(teks, maks = 100) {
  const bersih = String(teks ?? '').trim();
  if (bersih === '') return { angka: null, galat: '' };
  if (!/^\d+$/.test(bersih)) return { angka: null, galat: 'Isi dengan bilangan bulat.' };
  const angka = Number(bersih);
  if (angka > maks) return { angka: null, galat: `Paling tinggi ${maks}.` };
  return { angka, galat: '' };
}

const samaCatatan = (a, b) => (a ?? '') === (b ?? '');

/** Bidang isian satu murid yang berbeda dari nilai yang dilihat saat mulai diubah. */
function bidangBerubah(entri, maks) {
  const berubah = {};
  if (entri.angka !== undefined) {
    const { angka, galat } = bacaAngka(entri.angka, maks);
    if (galat) berubah.angka = { galat };
    else if (angka !== (entri.dasar.angka ?? null)) berubah.angka = { nilai: angka };
  }
  if (entri.catatan !== undefined && !samaCatatan(entri.catatan.trim() === '' ? '' : entri.catatan, entri.dasar.catatan)) {
    berubah.catatan = { nilai: entri.catatan.trim() === '' ? '' : entri.catatan };
  }
  return berubah;
}

const teksDasar = (bidang, dasar) => (bidang === 'angka' ? teksAngka(dasar.angka) : dasar.catatan ?? '');

/**
 * Catat satu ketikan. Dasar dipotret per bidang, saat bidang itu pertama diubah. Bidang yang dikembalikan ke dasarnya
 * dilepas dari draf, supaya muatan server berikutnya tampil (bukan teks lama yang tertinggal di layar).
 */
export function tulisDraf(draf, murid, bidang, teks) {
  const lama = draf[murid.id] ?? { dasar: {} };
  const dasar = lama[bidang] === undefined ? { ...lama.dasar, [bidang]: murid[bidang] ?? null } : lama.dasar;
  const entri = { ...lama, dasar, [bidang]: teks };
  if (teks === teksDasar(bidang, dasar)) delete entri[bidang];
  const hasil = { ...draf, [murid.id]: entri };
  if (entri.angka === undefined && entri.catatan === undefined) delete hasil[murid.id];
  return hasil;
}

/**
 * Draf yang masih bisa dikirim: muridnya ada di daftar dan tidak terkunci. Murid yang dilewati server lalu terkunci atau
 * keluar kelas tidak boleh menahan layar sebagai "belum disimpan".
 */
export const drafBerlaku = (draf, murid) => {
  const boleh = new Set(murid.filter((m) => !m.terkunci).map((m) => String(m.id)));
  return Object.fromEntries(Object.entries(draf).filter(([id]) => boleh.has(id)));
};

/**
 * @returns {{ entries: Array, sebelumnya: Array, salah: Array, berubah: string[], sisa: number }}
 * `salah`: id murid yang angkanya tidak sah (kiriman ditahan). `sisa`: murid di luar batas satu kiriman.
 */
export function susunKiriman(draf, bidang, maks = 100) {
  const entries = [];
  const sebelumnya = [];
  const salah = [];
  const berubah = [];
  let sisa = 0;
  Object.entries(draf).forEach(([id, entri]) => {
    const ubah = bidangBerubah(entri, maks);
    if (!ubah.angka && !ubah.catatan) return;
    berubah.push(id);
    if (ubah.angka?.galat) { salah.push(id); return; }
    if (entries.length >= MAKS_MURID_PER_KIRIM) { sisa += 1; return; }
    const baru = { siswa_id: id };
    const lama = { siswa_id: id };
    if (ubah.angka) {
      baru[bidang.angka] = ubah.angka.nilai;
      lama[bidang.angka] = entri.dasar.angka ?? null;
    }
    if (ubah.catatan && bidang.catatan) {
      baru[bidang.catatan] = ubah.catatan.nilai;
      lama[bidang.catatan] = entri.dasar.catatan ?? null;
    }
    entries.push(baru);
    sebelumnya.push(lama);
  });
  return { entries, sebelumnya, salah, berubah, sisa };
}

/**
 * "Pakai isian saya": `sebelumnya` diganti keadaan tersimpan dari `konflik`. Bidang yang tidak pernah diubah guru dibuang
 * dari draf lebih dulu, supaya dasar baru tidak membuatnya tampak berubah.
 */
export function pakaiDasarKonflik(draf, konflik, bidang, maks = 100) {
  const hasil = { ...draf };
  konflik.forEach((k) => {
    const id = String(k.siswa_id);
    const entri = hasil[id];
    if (!entri) return;
    const ubah = bidangBerubah(entri, maks);
    const baru = {
      dasar: { angka: k[bidang.angka] ?? null, catatan: bidang.catatan ? k[bidang.catatan] ?? null : null },
    };
    // Isian yang sama dengan yang tersimpan bukan lagi perubahan: tidak ditahan di draf.
    if (ubah.angka && entri.angka !== teksDasar('angka', baru.dasar)) baru.angka = entri.angka;
    if (ubah.catatan && entri.catatan !== teksDasar('catatan', baru.dasar)) baru.catatan = entri.catatan;
    if (baru.angka === undefined && baru.catatan === undefined) delete hasil[id];
    else hasil[id] = baru;
  });
  return hasil;
}

export const buangDraf = (draf, ids) => {
  const buang = new Set(ids.map(String));
  return Object.fromEntries(Object.entries(draf).filter(([id]) => !buang.has(id)));
};

/**
 * Murid yang tidak tersimpan walau jawaban 200. Dua bentuk di server: rute penilaian menjawab `summary.invalid` dan
 * `results`; `POST nilai/submit` menjawab larik id `dilewati` (kode SEBAGIAN_NILAI_DILEWATI).
 */
export function dilewati(jawaban) {
  const larik = Array.isArray(jawaban?.dilewati) ? jawaban.dilewati : [];
  const hasil = (jawaban?.results ?? []).filter((r) => r?.status === 'invalid' && r.siswa_id).map((r) => r.siswa_id);
  const ids = [...new Set([...larik, ...hasil].map(String))];
  return { jumlah: Math.max(Number(jawaban?.summary?.invalid) || 0, ids.length), ids };
}

/** Nilai yang baru saja diterima server, untuk ditampilkan sampai muatan berikutnya tiba. */
export function nilaiTerkirim(entries, bidang) {
  return Object.fromEntries(entries.map((en) => {
    const nilai = {};
    if (bidang.angka in en) nilai.angka = en[bidang.angka];
    // Server memangkas spasi tepi komentar; tanpa ini simpan berikutnya menyebut `sebelumnya` yang tidak pernah tersimpan.
    if (bidang.catatan && bidang.catatan in en) nilai.catatan = en[bidang.catatan]?.trim() || null;
    return [String(en.siswa_id), nilai];
  }));
}
