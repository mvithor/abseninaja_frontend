// Sumber B: GET /dasbor/tidak-hadir-per-kelas (peta panas). Saring, cari, urut, dan 8 teratas dilakukan di sini.
import { angkaAtauNull, ambilAtauBelumTersedia, galatBentuk } from './muat.js';

export const JALUR_PETA = '/api/v1/admin-sekolah/dasbor/tidak-hadir-per-kelas';
export const KELAS_DI_KARTU = 8;

const larik = (nilai) => (Array.isArray(nilai) ? nilai : []);
// Tanpa satu pun sel berangka, total 0 dari server bukan "tidak ada yang absen".
const tanpaAngka = (harian) => harian.every((s) => s.tidakHadir === null);

export function petakanPeta(badan) {
  const data = badan?.data;
  if (!Array.isArray(data?.hari) || !Array.isArray(data?.kelas)) throw galatBentuk();
  const hari = data.hari.slice(-7).map((h) => ({ tanggal: h.tanggal, lengkap: h.lengkap !== false }));
  const kelas = data.kelas.map((k) => {
    const perTanggal = new Map(larik(k.harian).map((h) => [h.tanggal, h]));
    // Urutan sel mengikuti `hari`, bukan urutan larik server.
    const harian = hari.map(({ tanggal, lengkap }) => {
      const h = perTanggal.get(tanggal);
      // Server baru mengirim `murid_wajib` dan `belum_tercatat` per sel. Murid wajib 0 = hari itu tidak dihitung (tanpa
      // pemindaian), null = kelas libur; semua murid wajib belum tercatat = belum ada yang diketahui.
      const belum = h?.murid_wajib > 0 && h.belum_tercatat === h.murid_wajib;
      const tanpaHitungan = h?.murid_wajib === 0 || belum;
      const angka = (nilai) => (tanpaHitungan ? null : angkaAtauNull(nilai));
      const tidakHadir = h && h.kbm !== false ? angka(h.tidak_hadir) : null;
      return {
        tanggal,
        lengkap,
        // null: barisnya tidak dikirim, jadi tidak diketahui (bukan "tidak wajib hadir").
        kbm: h ? h.kbm !== false : null,
        tidakHadir,
        sakit: angka(h?.sakit),
        izin: angka(h?.izin),
        tanpaKeterangan: angka(h?.tanpa_keterangan),
        ...(h?.murid_wajib !== undefined && { muridWajib: angkaAtauNull(h.murid_wajib) }),
      };
    });
    // Hanya bila server mengirim `murid_wajib`: server lama tampil seperti sebelumnya.
    const totalTidakDiketahui = harian.some((s) => s.muridWajib !== undefined) && tanpaAngka(harian);
    return {
      id: k.kelas_id,
      nama: String(k.nama_kelas ?? '-'),
      tingkatId: k.tingkat_id ?? null,
      tingkat: String(k.tingkat ?? ''),
      jumlahMurid: angkaAtauNull(k.jumlah_murid),
      total: totalTidakDiketahui ? null : angkaAtauNull(k.total),
      harian,
    };
  });
  // `tanggal`: hari ini menurut server (zona sekolah); server lama belum mengirimnya.
  return { hari, kelas, ...(data.tanggal ? { tanggal: data.tanggal } : {}) };
}

export const ambilPeta = (klien) => ambilAtauBelumTersedia(klien, JALUR_PETA, petakanPeta);

/**
 * Cadangan untuk server yang petanya belum mengirim `murid_wajib`: hari tanpa data dikenali dari seri ringkasan (dasbor
 * yang sama), dan selnya menjadi "belum ada data", bukan 0 murid tidak hadir. Sel yang membawa `muridWajib` tidak diubah.
 */
export function tandaiTanpaData(kelas, ringkasan) {
  const kosong = new Set([ringkasan?.hariIni, ...(ringkasan?.seri ?? [])].filter((h) => h?.muridWajib === 0).map((h) => h.tanggal));
  if (kosong.size === 0) return kelas;
  return kelas.map((k) => {
    let dikosongkan = false;
    const harian = k.harian.map((s) => {
      if (s.muridWajib !== undefined || !kosong.has(s.tanggal)) return s;
      if (s.tidakHadir !== null) dikosongkan = true;
      return { ...s, tidakHadir: null, sakit: null, izin: null, tanpaKeterangan: null };
    });
    return { ...k, harian, ...(dikosongkan && tanpaAngka(harian) && { total: null }) };
  });
}

/** Lima tingkat: 0-1, 2-3, 4-5, 6-7, 8+. null = sel kosong bertanda. */
export function tingkatWarna(jumlah) {
  if (jumlah === null || jumlah === undefined) return null;
  if (jumlah >= 8) return 4;
  return Math.max(0, Math.floor(jumlah / 2));
}

export const LEGENDA_PETA = Object.freeze(['0-1', '2-3', '4-5', '6-7', '8+']);

const bandingNama = (a, b) => a.nama.localeCompare(b.nama, 'id', { numeric: true });
// Total yang tidak diketahui diletakkan paling bawah, bukan dianggap 0. Total sama: hari terakhir yang lebih banyak dulu
// (rancangan).
const hariTerakhir = (k) => k.harian?.at(-1)?.tidakHadir ?? -1;
const bandingBanyak = (a, b) => (b.total ?? -1) - (a.total ?? -1) || hariTerakhir(b) - hariTerakhir(a) || bandingNama(a, b);

export const delapanTeratas = (kelas) => [...kelas].sort(bandingBanyak).slice(0, KELAS_DI_KARTU);

export function saringKelas(kelas, { tingkatId = '', cari = '', urut = 'terbanyak' } = {}) {
  const kata = cari.trim().toLowerCase();
  return kelas
    .filter((k) => (tingkatId === '' || String(k.tingkatId) === String(tingkatId)) && k.nama.toLowerCase().includes(kata))
    .sort(urut === 'nama' ? bandingNama : bandingBanyak);
}

export function daftarTingkat(kelas) {
  const peta = new Map();
  for (const k of kelas) if (k.tingkatId !== null) peta.set(k.tingkatId, k.tingkat);
  return [...peta].map(([id, nama]) => ({ id, nama })).sort(bandingNama);
}

/** Navigasi papan ketik di kisi: panah, Home, End. Mengembalikan null untuk tombol lain. */
export function geserSel({ baris, kolom }, tombol, jumlahBaris, jumlahKolom) {
  const jepit = (nilai, maks) => Math.min(Math.max(nilai, 0), maks - 1);
  const arah = {
    ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1],
    Home: [0, -jumlahKolom], End: [0, jumlahKolom],
  }[tombol];
  if (!arah) return null;
  return { baris: jepit(baris + arah[0], jumlahBaris), kolom: jepit(kolom + arah[1], jumlahKolom) };
}
