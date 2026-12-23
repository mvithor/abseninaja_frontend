// Aturan murni kartu Presensi hari ini dan kalender kehadiran pada Dashboard guru. Data dari GET /presensi-pegawai/hari-ini
// dan /presensi-pegawai/riwayat?bulan=. Kalender hanya presensi sekolah ("Presensi pagi"): isian mengajar tidak membuat guru Hadir.
import {
  LABEL_TANPA_KETERANGAN, LABEL_TANPA_PULANG, adalahTanpaKeterangan, adalahTanpaPulang, aturanMasuk, aturanPulang, catatanMasuk, catatanPulang, jamDiZona, jamRencana, kendaliHariIni, labelLokasi, labelStatus, tanpaLokasiSekolah, teksTerlambat,
} from '../../presensi-pegawai/aturanPresensi.js';
import { keteranganPresensiMulai, sebelumPresensiMulai } from '../../presensi-pegawai/presensiMulai.js';
import { formatTanggal, geserHari } from '../../agenda-akademik/aturanAgenda.js';

export const sapaanWaktu = (zona = 'Asia/Jakarta', sekarang = new Date()) => {
  const jam = Number(new Intl.DateTimeFormat('en-GB', { timeZone: zona, hour: '2-digit', hour12: false }).format(sekarang)) % 24;
  if (jam < 11) return 'Selamat pagi';
  if (jam < 15) return 'Selamat siang';
  if (jam < 18) return 'Selamat sore';
  return 'Selamat malam';
};

/** Jam 'HH:mm' menjadi 'HH.mm' seperti rancangan. */
export const titikJam = (hm) => (typeof hm === 'string' ? hm.replace(':', '.') : hm);

export const bulanDariTanggal = (ymd) => String(ymd).slice(0, 7);

const TAG = {
  HADIR: { nada: 'm', ikon: 'chk' },
  TERLAMBAT: { nada: 'ms', ikon: 'clk' },
  LIBUR: { nada: null, ikon: 'cal' },
  IZIN: { nada: null, ikon: 'doc' },
  SAKIT: { nada: null, ikon: 'pls' },
};

export const tagPresensi = (data) => {
  const status = data?.status;
  if (status && TAG[status]) return { ...TAG[status], teks: labelStatus(status) };
  return { nada: null, ikon: 'dash', teks: adalahTanpaKeterangan(data) ? LABEL_TANPA_KETERANGAN : 'Belum presensi' };
};

/** Tag "Tidak presensi pulang" di samping tag status; null bila server tidak menandainya. */
export const tagTanpaPulang = (data) => (adalahTanpaPulang(data) ? { nada: 'ms', ikon: 'out', teks: LABEL_TANPA_PULANG } : null);

export const nilaiPresensi = (data, zona) => ({
  masuk: titikJam(jamDiZona(data?.masuk_at, zona)) ?? '-',
  pulang: titikJam(jamDiZona(data?.pulang_at, zona)) ?? '-',
  lokasi: (data?.masuk_at ? labelLokasi(data?.hasil_lokasi) : null) ?? '-',
  terlambat: data?.status === 'TERLAMBAT' && Number.isFinite(data?.terlambat_menit) && data.terlambat_menit > 0
    ? `Terlambat ${teksTerlambat(data.terlambat_menit)}`
    : null,
});

export const aksiPresensi = (data, zonaSekolah) => {
  const kendali = kendaliHariIni(data);
  if (kendali.tombol === 'MASUK') {
    const lokasi = tanpaLokasiSekolah(data) ? '' : ' Lokasi dibaca sekali saat tombol ditekan.';
    return {
      tombol: 'MASUK',
      label: 'Presensi masuk',
      nonaktif: !aturanMasuk(data, zonaSekolah).boleh,
      catatan: catatanMasuk(data, zonaSekolah) ?? `Tekan saat tiba di sekolah.${lokasi}`,
    };
  }
  if (kendali.tombol === 'PULANG') {
    const rencana = jamRencana(data?.jam_pulang);
    const izin = data?.status === 'IZIN' || data?.status === 'SAKIT';
    const biasa = rencana ? `Jam pulang menurut jadwal sekolah ${titikJam(rencana)}.` : 'Tekan Pulang saat selesai bertugas.';
    return {
      tombol: 'PULANG',
      label: 'Presensi pulang',
      nonaktif: !aturanPulang(data, zonaSekolah).boleh,
      catatan: catatanPulang(data, '.', zonaSekolah) ?? (izin ? kendali.keterangan : biasa),
    };
  }
  const catatan = {
    LIBUR: 'Tidak ada presensi pada hari libur.',
    SELESAI: 'Presensi hari ini lengkap. Terima kasih.',
    IZIN: 'Tidak perlu presensi pada hari ini.',
    SAKIT: 'Tidak perlu presensi pada hari ini.',
  }[data?.keadaan] ?? kendali.keterangan;
  return { tombol: null, label: null, catatan, ...(data?.keadaan === 'SELESAI' && { selesai: true }) };
};

/** Teks tombol Masuk atau Pulang selama mengirim dan selama jeda 429. */
export const teksTombolPresensi = ({ fase, sisaDetik, label, tanpaLokasi = false }) => {
  if (fase) return tanpaLokasi ? 'Mengirim...' : 'Membaca lokasi, lalu mengirim...';
  return sisaDetik > 0 ? `Coba lagi dalam ${sisaDetik} detik` : label;
};

const IKON_KELAS = { hadir: 'chk', terlambat: 'clk', izin: 'doc', sakit: 'pls', belum: 'dash' };
const KELAS_STATUS = { HADIR: 'hadir', TERLAMBAT: 'terlambat', IZIN: 'izin', SAKIT: 'sakit', LIBUR: 'libur' };
const LABEL_KELAS = { hadir: 'Hadir', terlambat: 'Terlambat', izin: 'Izin', sakit: 'Sakit', belum: 'Belum presensi' };

/**
 * Kalender bulan `bulan` (YYYY-MM), kolom pertama Senin. Hari sesudah `hariIni` berstatus depan. Ringkasan menghitung hari
 * sekolah yang sudah berlalu (bukan libur, bukan hari depan).
 * Riwayat sendiri berisi satu baris per tanggal sejak presensi dicatat dan pegawai mulai bekerja, juga hari yang belum
 * presensi. Jadi tanggal lampau tanpa baris tidak dinilai (petaknya seperti hari depan); `keterangan` menjelaskannya bila
 * sebabnya `presensiMulai`. Hari ini tanpa baris tetap belum presensi bila bulan itu sudah punya baris (cache sebelum tengah
 * malam). `kosong`: bulan itu tanpa satu baris pun.
 */
export function kalenderPresensi(bulan, daftar, hariIni, zona, presensiMulai) {
  const peta = new Map((Array.isArray(daftar) ? daftar : []).map((baris) => [baris.tanggal, baris]));
  const pertama = `${bulan}-01`;
  const [tahun, nomor] = bulan.split('-').map(Number);
  const jumlahHari = new Date(Date.UTC(tahun, nomor, 0)).getUTCDate();
  const kosongAwal = (new Date(Date.UTC(tahun, nomor - 1, 1)).getUTCDay() + 6) % 7;
  const ringkas = { hadir: 0, terlambat: 0, izin: 0, sakit: 0, belum: 0, hari: 0, hadirTotal: 0 };
  const sel = [];
  for (let i = 0; i < jumlahHari; i += 1) {
    const tanggal = geserHari(pertama, i);
    const baris = peta.get(tanggal);
    const nama = formatTanggal(tanggal);
    let kelas;
    let label;
    if (tanggal > hariIni) {
      kelas = 'depan';
      label = `${nama}: belum berlangsung`;
    } else if (!baris && (tanggal < hariIni || peta.size === 0 || sebelumPresensiMulai(tanggal, presensiMulai))) {
      kelas = 'depan';
      label = `${nama}: presensi belum dicatat`;
    } else if (baris?.status === 'LIBUR') {
      kelas = 'libur';
      label = `${nama}: libur`;
    } else {
      kelas = KELAS_STATUS[baris?.status] ?? 'belum';
      const masuk = titikJam(jamDiZona(baris?.masuk_at, zona));
      const sebutan = kelas === 'belum' && adalahTanpaKeterangan(baris) ? LABEL_TANPA_KETERANGAN : LABEL_KELAS[kelas];
      label = `${nama}: ${sebutan}${masuk ? `, masuk ${masuk}` : ''}${adalahTanpaPulang(baris) ? `. ${LABEL_TANPA_PULANG}` : ''}`;
      ringkas[kelas] += 1;
      ringkas.hari += 1;
    }
    sel.push({
      tanggal, hari: i + 1, kelas, label, ikon: IKON_KELAS[kelas] ?? null, sekarang: tanggal === hariIni,
    });
  }
  ringkas.hadirTotal = ringkas.hadir + ringkas.terlambat;
  return {
    kosongAwal, sel, ringkas, persen: ringkas.hari ? Math.round((ringkas.hadirTotal / ringkas.hari) * 100) : 0,
    keterangan: keteranganPresensiMulai(presensiMulai, pertama), kosong: peta.size === 0,
  };
}
