// Sumber A: GET /dasbor/ringkasan (empat angka). Pemetaan respons dan teks turunannya.
import { angkaAtauNull, ambilAtauBelumTersedia, formatAngka, galatBentuk } from './muat.js';
import { angkaTanggal, detikDariJam, detikDiZona, hariPendek, namaHari, tanggalDiZona } from '../aturan/waktu.js';

export const JALUR_RINGKASAN = '/api/v1/admin-sekolah/dasbor/ringkasan';

const BIDANG = Object.freeze({
  muridTerdaftar: 'murid_terdaftar', muridWajib: 'murid_wajib', hadir: 'hadir_termasuk_terlambat', terlambat: 'terlambat', sakit: 'sakit', izin: 'izin',
  tanpaKeterangan: 'tanpa_keterangan', belumTercatat: 'belum_tercatat', sesiWajib: 'sesi_wajib', sesiBerakhir: 'sesi_berakhir',
  sesiTerisi: 'sesi_terisi', sesiBelumDiisi: 'sesi_belum_diisi',
});

const BIDANG_MURID = Object.freeze(['hadir', 'terlambat', 'sakit', 'izin', 'tanpaKeterangan', 'belumTercatat']);

export function petakanHari(hari) {
  if (!hari || typeof hari !== 'object') return null;
  const hasil = { tanggal: hari.tanggal ?? null, hariSekolah: hari.hari_sekolah !== false, lengkap: hari.lengkap !== false };
  for (const [nama, asal] of Object.entries(BIDANG)) hasil[nama] = angkaAtauNull(hari[asal]);
  if (hari.persen_hadir !== undefined) hasil.persenServer = angkaAtauNull(hari.persen_hadir);
  // Tidak ada murid wajib (mis. hari sekolah tanpa satu pun pemindaian): nolnya berarti tidak ada data, bukan tidak ada yang absen.
  if (hasil.muridWajib === 0) for (const nama of BIDANG_MURID) hasil[nama] = null;
  return hasil;
}

export function petakanRingkasan(badan) {
  const data = badan?.data;
  const hariIni = petakanHari(data?.hari_ini);
  if (!hariIni) throw galatBentuk();
  const berikut = data.sekolah_berikutnya;
  return {
    tanggal: data.tanggal ?? hariIni.tanggal,
    zona: data.zona ?? null,
    dihitungPada: data.dihitung_pada ?? null,
    hariIni,
    seri: (Array.isArray(data.seri) ? data.seri : []).map(petakanHari).filter(Boolean).slice(-7),
    pembanding: petakanHari(data.pembanding),
    // Bidang opsional: hanya ada bila server mengirimnya, tidak pernah dihitung di web.
    ...(berikut?.tanggal && { sekolahBerikutnya: { tanggal: berikut.tanggal, jamMulai: berikut.jam_mulai ?? null } }),
    ...(data.jam_sekolah_belum_diatur === true && { jamSekolahBelumDiatur: true }),
  };
}

export const ambilRingkasan = (klien) => ambilAtauBelumTersedia(klien, JALUR_RINGKASAN, petakanRingkasan);

export const JALUR_JAM = '/api/v1/admin-sekolah/pengaturan-jam';

/** Jam pulang sekolah; null bila belum diatur atau endpoint menjawab 404. */
export async function ambilJamPulang(klien) {
  try {
    return (await klien.get(JALUR_JAM))?.data?.data?.jam_pulang || null;
  } catch (galat) {
    if (galat?.response?.status === 404) return null;
    throw galat;
  }
}

/**
 * Hari yang dihitung sudah selesai: waktu `dihitung_pada` menurut zona sekolah melewati jam pulang. Jam perangkat tidak
 * dipakai, dan `lengkap` juga tidak (menurut kontrak hari ini tidak pernah lengkap). Tanpa jam pulang: belum selesai.
 */
export function hariSelesai(ringkasan, jamPulang, zonaSekolah) {
  const pulang = detikDariJam(jamPulang);
  const dihitung = new Date(ringkasan?.dihitungPada ?? NaN);
  if (pulang === null || Number.isNaN(dihitung.getTime())) return false;
  const zona = ringkasan.zona || zonaSekolah;
  const tanggal = tanggalDiZona(zona, dihitung);
  if (tanggal !== ringkasan.tanggal) return tanggal > ringkasan.tanggal;
  return detikDiZona(zona, dihitung) >= pulang;
}

/** SATU-SATUNYA penyebut persen hadir: murid yang wajib hadir pada hari itu (null pada hari tidak wajib). */
export const penyebutHadir = (hari) => hari?.muridWajib ?? null;
// Belum satu pun murid tercatat (sebelum absensi pertama): '-' dan bukan 0%. Tanpa `belum_tercatat` aturan ini tidak berlaku.
// Angkanya `persen_hadir` server bila dikirim; server lama dihitung di sini.
export const persenHadir = (hari) => {
  if (!hari || hari.hadir === null || !(penyebutHadir(hari) > 0) || hari.belumTercatat === penyebutHadir(hari)) return null;
  return hari.persenServer !== undefined ? hari.persenServer : (hari.hadir / penyebutHadir(hari)) * 100;
};
export const formatPersen = (nilai) => (nilai === null ? '-' : nilai.toFixed(1).replace('.', ','));

/**
 * Selisih terhadap hari yang sama pekan lalu, dengan panah dan kata. `arah` null berarti tidak ada panah.
 */
export function teksSelisih(sekarang, lalu, hari, satuan = '') {
  const acuan = `${hari || 'pekan'} lalu`;
  if (sekarang === null || lalu === null) return { arah: null, teks: `Belum ada data ${acuan}` };
  const beda = Math.round((sekarang - lalu) * 10) / 10;
  if (beda === 0) return { arah: 'sama', teks: `sama dengan ${acuan}` };
  const arah = beda > 0 ? 'naik' : 'turun';
  const angka = Math.abs(beda).toLocaleString('id-ID');
  return { arah, teks: `${arah} ${angka}${satuan ? ` ${satuan}` : ''} dari ${acuan}` };
}

/** Hanya lewat tooltip dan deskripsi pembaca layar; teks kartu mengikuti desain (keputusan pemilik). */
export const CATATAN_BELUM_FINAL = 'Angka hari ini belum final';

const METRIK = [
  { kunci: 'hadir', label: 'Hadir hari ini', nilai: persenHadir, format: formatPersen, satuanSelisih: 'poin', teks: (v) => `${formatPersen(v)}%` },
  { kunci: 'tanpaKeterangan', label: 'Tanpa keterangan', nilai: (h) => h?.tanpaKeterangan ?? null, format: formatAngka, teks: (v) => `${formatAngka(v)} murid` },
  { kunci: 'terlambat', label: 'Terlambat', nilai: (h) => h?.terlambat ?? null, format: formatAngka, teks: (v) => `${formatAngka(v)} murid` },
  { kunci: 'sesiBelumDiisi', label: 'Sesi belum diisi', nilai: (h) => h?.sesiBelumDiisi ?? null, format: formatAngka, teks: (v) => `${formatAngka(v)} sesi` },
];

function satuan(kunci, hari, nilai) {
  if (nilai === null) return { panjang: '', ringkas: '' };
  if (kunci === 'hadir') return { panjang: `% dari ${formatAngka(penyebutHadir(hari))} murid`, ringkas: '%' };
  if (kunci === 'sesiBelumDiisi') {
    return { panjang: hari.sesiWajib === null ? 'sesi' : `dari ${formatAngka(hari.sesiWajib)} sesi`, ringkas: 'sesi' };
  }
  return { panjang: 'murid', ringkas: 'murid' };
}

/** Selama hari berjalan angkanya belum bisa dibandingkan: tampilkan angka pembanding apa adanya. */
function teksPembanding(sekarang, lalu, hari, metrik) {
  if (lalu === null) return teksSelisih(sekarang, lalu, hari);
  return { arah: null, teks: `${hari || 'pekan'} lalu ${metrik.teks(lalu)}` };
}

/** Empat sel ringkasan siap tampil. `selesai`: hari ini sudah lewat jam pulang, jadi naik atau turun boleh disebut. */
export function susunSel(ringkasan, { selesai = false } = {}) {
  const { hariIni, pembanding, seri, tanggal } = ringkasan;
  const hari = namaHari(pembanding?.tanggal ?? tanggal);
  // Hari Ekstrakurikuler: ada KBM tetapi tidak wajib hadir, jadi angka kehadiran null sedangkan bidang sesi berisi.
  const adaSesi = hariIni.sesiWajib !== null || hariIni.sesiBelumDiisi !== null;
  const libur = !hariIni.hariSekolah && !adaSesi;
  return METRIK.map((metrik) => {
    const dariSesi = metrik.kunci === 'sesiBelumDiisi';
    const kosong = !hariIni.hariSekolah && !(dariSesi && adaSesi);
    const sekarang = kosong ? null : metrik.nilai(hariIni);
    const unit = satuan(metrik.kunci, hariIni, sekarang);
    let selisih;
    if (kosong) selisih = { arah: null, teks: libur ? 'Tidak ada kegiatan sekolah hari ini' : 'Tidak wajib hadir hari ini' };
    else if (sekarang === null) selisih = { arah: null, teks: 'Belum ada data hari ini' };
    else if (selesai) selisih = teksSelisih(sekarang, metrik.nilai(pembanding), hari, metrik.satuanSelisih);
    else selisih = teksPembanding(sekarang, metrik.nilai(pembanding), hari, metrik);
    return {
      kunci: metrik.kunci,
      label: metrik.label,
      nilai: metrik.format(sekarang),
      satuan: libur ? 'hari libur' : unit.panjang,
      satuanRingkas: libur ? 'hari libur' : unit.ringkas,
      selisih,
      catatan: !hariIni.lengkap && sekarang !== null ? CATATAN_BELUM_FINAL : null,
      seri: seri.map((h) => {
        // Riwayat sesi mengikuti KBM, bukan hari wajib hadir.
        const nilai = h.hariSekolah || dariSesi ? metrik.nilai(h) : null;
        const kapan = `${hariPendek(h.tanggal)} ${angkaTanggal(h.tanggal)}`.trim();
        return {
          nilai,
          teks: `${kapan}: ${nilai === null ? 'belum ada data' : metrik.teks(nilai)}`,
          // Hari yang belum lengkap hanya hari ini: tooltip titiknya membawa catatan.
          catatan: !h.lengkap && nilai !== null ? CATATAN_BELUM_FINAL : null,
        };
      }),
    };
  });
}

/** Ruas garis yang bersambung: hari tanpa data memutus garis, tidak disambung melewati celah. */
export const ruasGaris = (titik) => titik.reduce((ruas, t) => {
  const akhir = ruas.at(-1);
  if (akhir && akhir.at(-1).indeks === t.indeks - 1) akhir.push(t);
  else ruas.push([t]);
  return ruas;
}, []);

/**
 * Titik sparkline pada bidang `lebar` x `tinggi`. Posisi mendatar mengikuti urutan hari, jadi hari tanpa data
 * meninggalkan celah (bukan angka 0). null bila tidak ada satu pun angka.
 */
export function titikGaris(seri, lebar, tinggi, tepi = 4) {
  const ada = seri.map((t) => t.nilai).filter((n) => n !== null);
  if (ada.length === 0) return null;
  const min = Math.min(...ada);
  const rentang = Math.max(...ada) - min;
  return seri.map((t, i) => (t.nilai === null ? null : {
    indeks: i,
    x: seri.length === 1 ? lebar - tepi : tepi + (i * (lebar - tepi * 2)) / (seri.length - 1),
    y: rentang === 0 ? tinggi / 2 : tinggi - tepi - ((t.nilai - min) / rentang) * (tinggi - tepi * 2),
  })).filter(Boolean);
}
