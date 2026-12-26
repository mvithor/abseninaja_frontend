// GET yang wajib terekam supaya simpanan tiruan demo bisa jalan, diturunkan dari jawaban yang sudah direkam. Tidak
// bergantung pada apa yang sempat diklik saat menjelajah. Murni. Aturan alamat dan baris diambil dari modul aplikasi.
import {
  URL_ARSIP_EKSKUL, URL_ARSIP_EKSKUL_ADMIN, jalurUnduhEkskul,
} from '../../src/apps/guru-sekolah/arsip/arsipEkskul.js';
import { URL_ARSIP_PERANGKAT, jalurBerkasArsipPerangkat } from '../../src/apps/guru-sekolah/arsip/arsipPerangkat.js';
import { URL_ARSIP_REKAP, jalurUnduhRekap } from '../../src/apps/guru-sekolah/arsip/arsipRekap.js';
import { bolehGanti, bolehTunjuk, susunBarisPiket } from '../../src/apps/guru-sekolah/piket/aturanPiket.js';
import { TAJUK_PILIH_ANAK } from '../../src/components/wali-mobile/mobileConfig.js';
import { HARI_INI } from './varian.mjs';

const ADMIN = '/api/v1/admin-sekolah';
const ABSENSI = '/api/v1/guru/absensi-mapel';
const JURNAL = '/api/v1/guru/jurnal-harian';
const JADWAL = '/api/v1/guru/jadwal-hari-ini';
const WAKA = '/api/v1/waka-kurikulum/perangkat-ajar';
const MENUNGGU = 'menunggu_validasi';

const larik = (v) => (Array.isArray(v) ? v : []);
const ada = (v) => v !== undefined && v !== null && v !== '';
const kode = (v) => encodeURIComponent(v);
const berhasil = (j) => j.status >= 200 && j.status < 300;
const semester = (query) => new URLSearchParams(query).get('semester_ajaran_id');

/** Daftar izin dan rincian tiap izin Menunggu: antrean dasbor membaca rincian sebelum mengirim keputusan. */
function wajibAdmin(jawaban) {
  return ['siswa', 'pegawai'].flatMap((jenis) => {
    const daftar = `${ADMIN}/perizinan-${jenis}`;
    const menunggu = jawaban.filter((j) => j.jalur === daftar).flatMap((j) => larik(j.data?.data))
      .filter((izin) => izin?.status === 'Menunggu' && ada(izin.id));
    return [daftar, ...menunggu.map((izin) => `${daftar}/${kode(izin.id)}`)];
  }).concat(`${ADMIN}/laporan/realisasi-mengajar`);
}

/** Tab Tugas dan Informasi di halaman notifikasi guru: penjelajah hanya membuka tab bawaan. */
function wajibNotifikasi(jawaban) {
  if (!jawaban.some((j) => j.jalur === '/api/v1/guru/notifikasi')) return [];
  return ['TASK', 'INFO'].map((tab) => `/api/v1/guru/notifikasi?tab=${tab}&page=1&limit=20`);
}

/** Tiap jam hari ini: daftar murid, isian tersimpan, dan pilihan jurnal; ditambah status, riwayat, dan rincian jurnal. */
function wajibGuru(jawaban) {
  const jadwal = jawaban.find((j) => j.jalur === JADWAL)?.data;
  const tanggal = jadwal?.meta?.tanggal;
  const blok = larik(jadwal?.data);
  const jam = new Set(tanggal ? blok.flatMap((b) => [b.id, ...larik(b.jadwal_ids)]).filter(ada) : []);
  const jurnal = new Set(blok.flatMap((b) => [b.jurnal_id, ...larik(b.jam).map((x) => x.jurnal_id)]).filter(ada));
  return [
    JADWAL,
    `${ABSENSI}/status-kehadiran`,
    `${JURNAL}/history`,
    ...[...jam].flatMap((id) => {
      const q = `jadwal_pelajaran_id=${kode(id)}&tanggal=${kode(tanggal)}`;
      return [`${ABSENSI}/roster?${q}`, `${ABSENSI}/id-list?${q}`, `${JURNAL}/pilihan?${q}`];
    }),
    ...[...jurnal].flatMap((id) => [`${JURNAL}/${kode(id)}`, `${JURNAL}/pilihan?jurnal_id=${kode(id)}`]),
  ];
}

/** Rincian guru yang punya dokumen menunggu validasi, lalu berkas dan riwayat dokumen itu. */
function wajibWaka(jawaban) {
  const rute = [];
  const rincian = (guruId, sem) => {
    if (ada(guruId)) rute.push(`${WAKA}/guru/${kode(guruId)}${sem ? `?semester_ajaran_id=${kode(sem)}` : ''}`);
  };
  for (const j of jawaban.filter(berhasil)) {
    if (j.jalur === `${WAKA}/guru`) {
      larik(j.data?.data)
        .filter((g) => Object.values(g.ringkasan_jenis ?? {}).some((r) => r?.[MENUNGGU] > 0))
        .forEach((g) => rincian(g.guru_id, semester(j.query)));
    } else if (j.jalur === `${WAKA}/ringkasan`) {
      larik(j.data?.data?.antrean_terbaru).forEach((a) => rincian(a.guru?.id, semester(j.query)));
    } else if (j.jalur.startsWith(`${WAKA}/guru/`)) {
      larik(j.data?.data?.penugasan).flatMap((p) => larik(p.dokumen))
        .filter((d) => d?.status === MENUNGGU && ada(d.id))
        .forEach((d) => rute.push(`${WAKA}/dokumen/${kode(d.id)}/file`, `${WAKA}/dokumen/${kode(d.id)}/riwayat`));
    }
  }
  return rute;
}

const GURU = '/api/v1/guru';
const MOBILE = '/api/v1/mobile/wali-siswa';
const MAKS_TUGAS = 120;
/** Nama tajuk huruf kecil, seperti tajuk yang dikirim peramban dan dibaca `fiturDari`. */
export const TAJUK_ANAK = Object.freeze({ 'x-client-features': TAJUK_PILIH_ANAK['X-Client-Features'] });

const di = (jawaban, pola) => jawaban.filter((j) => berhasil(j) && pola.test(j.jalur));

/** Tombol Pilih pengganti dan Ganti di dasbor piket memuat calon untuk jam pada barisnya. */
function wajibPiket(jawaban) {
  return di(jawaban, /^\/api\/v1\/guru\/piket\/dasbor$/).flatMap((j) => susunBarisPiket(j.data?.data)
    .filter((b) => bolehTunjuk(b) || bolehGanti(b))
    .map((b) => `${GURU}/piket/kandidat?${new URLSearchParams({ jadwal_ids: b.jadwalIds.join(',') })}`));
}

/** Semua berkas yang bisa diunduh dari Arsip guru dan rekap ekskul admin (bukan hanya yang sempat diklik). */
function wajibArsip(jawaban) {
  const rute = [];
  for (const j of di(jawaban, new RegExp(`^${URL_ARSIP_REKAP}$`))) {
    for (const butir of larik(j.data?.data)) {
      for (const jenis of ['jurnal', 'absensi', 'nilai']) {
        if (butir.tersedia?.[jenis]) rute.push(jalurUnduhRekap(butir.offering_id, jenis));
      }
    }
  }
  for (const alamat of [URL_ARSIP_EKSKUL, URL_ARSIP_EKSKUL_ADMIN]) {
    for (const j of di(jawaban, new RegExp(`^${alamat}$`))) {
      for (const butir of larik(j.data?.data)) {
        for (const jenis of ['jurnal', 'absensi']) {
          if (butir.tersedia?.[jenis]) rute.push(jalurUnduhEkskul(alamat, butir, jenis));
        }
      }
    }
  }
  for (const j of di(jawaban, new RegExp(`^${URL_ARSIP_PERANGKAT}$`))) {
    for (const d of larik(j.data?.data?.dokumen)) {
      for (const format of ['pdf', 'word']) {
        const jalur = d[format] ? jalurBerkasArsipPerangkat(d.dokumen_id, d.versi_terakhir, format) : null;
        if (jalur) rute.push(jalur);
      }
    }
  }
  return rute;
}

/** Perangkat ajar guru: riwayat tiap dokumen, berkas tiap versi, dan pratinjau finalisasi. */
function wajibPerangkatGuru(jawaban) {
  const daftar = di(jawaban, /^\/api\/v1\/guru\/perangkat-ajar$/);
  const rute = [];
  for (const j of daftar) {
    const dokumen = larik(j.data?.data).flatMap((p) => larik(p.dokumen)).filter((d) => ada(d?.id) && d.versi_terakhir);
    const sem = semester(j.query);
    if (dokumen.length && sem) rute.push(`${GURU}/perangkat-ajar/finalisasi?semester_ajaran_id=${kode(sem)}`);
    for (const d of dokumen) {
      const dasar = `${GURU}/perangkat-ajar/dokumen/${kode(d.id)}`;
      rute.push(`${dasar}/riwayat`, `${dasar}/file?versi=${d.versi_terakhir}`);
    }
  }
  for (const j of di(jawaban, /^\/api\/v1\/guru\/perangkat-ajar\/dokumen\/[^/]+\/riwayat$/)) {
    const dasar = j.jalur.slice(0, -'/riwayat'.length);
    for (const v of larik(j.data?.data)) if (ada(v?.versi)) rute.push(`${dasar}/file?versi=${v.versi}`);
  }
  return rute;
}

/** Orang tua: rincian tiap prestasi, tugas, dan izin yang tampil di daftar. */
/**
 * Daftar tugas yang dijawab untuk anak lain: tanpa tajuk pilih anak server mengabaikan `siswa_id`, dan layar menolak
 * jawaban itu. Perekam memintanya lagi dengan `TAJUK_ANAK`.
 */
export function ruteWajibPilihAnak(jawaban) {
  return di(jawaban, /^\/api\/v1\/mobile\/wali-siswa\/tugas-mapel-anak$/)
    .filter((j) => {
      const anak = new URLSearchParams(j.query).get('siswa_id');
      return !j.fitur && anak && j.data?.siswa_id && j.data.siswa_id !== anak;
    })
    .map((j) => `${j.jalur}?${j.query}`);
}

function wajibWali(jawaban) {
  const id = (pola) => [...new Set(di(jawaban, pola).flatMap((j) => larik(j.data?.data)).map((x) => x?.id).filter(ada))];
  const prestasi = id(/^\/api\/v1\/mobile\/wali-siswa\/prestasi-anak(\/(akademik|non-akademik))?$/);
  // Rincian tugas diminta per anak: tanpa `siswa_id` server menolak tugas milik anak kedua. Pemilik daftar diambil dari
  // jawabannya: tanpa fitur pilih anak, server menjawab tugas anak pertama walau anak lain yang diminta.
  const tugas = [...new Set(di(jawaban, /^\/api\/v1\/mobile\/wali-siswa\/tugas-mapel-anak$/).flatMap((j) => {
    const anak = j.data?.siswa_id ?? new URLSearchParams(j.query).get('siswa_id');
    return larik(j.data?.data).filter((x) => ada(x?.id))
      .map((x) => `${MOBILE}/tugas-mapel-anak/${kode(x.id)}${anak ? `?siswa_id=${kode(anak)}` : ''}`);
  }))].slice(0, MAKS_TUGAS);
  return [
    ...prestasi.map((x) => `${MOBILE}/prestasi-anak/${kode(x)}`),
    ...tugas,
    ...di(jawaban, /^\/api\/v1\/wali\/anak\/[^/]+\/perizinan$/)
      .flatMap((j) => larik(j.data?.data).filter((x) => ada(x?.id)).map((x) => `${j.jalur}/${kode(x.id)}`)),
  ];
}

/** Admin: rincian verifikasi berkas tiap pendaftar, dari daftar berkas maupun daftar pendaftar. */
function wajibPpdb(jawaban) {
  return di(jawaban, /^\/api\/v1\/admin-sekolah\/ppdb-(berkas|pendaftar)$/).flatMap((j) => larik(j.data?.data))
    .filter((x) => ada(x?.id)).map((x) => `${ADMIN}/ppdb-berkas/${kode(x.id)}`);
}

const BK = '/api/v1/guru-bk';
/** Sama dengan `ALASAN_PERHATIAN` di src/apps/guru-bk/perhatian/aturanPerhatian.js (kartu saringan daftar). */
const ALASAN_BK = ['', 'TANPA_KETERANGAN', 'TERLAMBAT', 'TUGAS', 'NILAI'];
const KEPSEK = '/api/v1/kepala-sekolah';

/** Jurnal Harian: tiap gabungan saringan status, penulis, dan lingkup pada rentang bawaan (30 hari). */
function saringanJurnal() {
  const mulai = new Date(Date.parse(HARI_INI) - 29 * 864e5).toISOString().slice(0, 10);
  return ['saya', 'semua'].flatMap((lingkup) => ['', 'saya'].flatMap((penulis) => (
    ['', 'selesai', 'tindak_lanjut', 'dirujuk'].flatMap((status) => (status && status !== 'dirujuk' ? [50] : [1, 50]).map((limit) => (
      `${BK}/jurnal?${new URLSearchParams({
        tanggal_mulai: mulai, tanggal_selesai: HARI_INI, lingkup, ...(penulis && { penulis }), ...(status && { status }), page: 1, limit,
      })}`)))
  )));
}

/** Dialog "Unduh Profil": kedua centangnya. */
const unduhProfil = (id) => [true, false].flatMap((riwayat) => [false, true].map((rahasia) => (
  `${BK}/pemetaan/siswa/${kode(id)}/export?include_riwayat=${riwayat}&include_rahasia=${rahasia}`)));

/**
 * Guru BK: daftar Murid Perlu Perhatian dengan saringan kelas dan alasan, lalu alasan, profil, dan riwayat tiap murid di
 * daftar (dibuka dari baris mana pun), rincian tiap catatan di riwayat, serta sesi yang menunggu hasil.
 */
function wajibBk(jawaban) {
  const murid = [...new Set(di(jawaban, new RegExp(`^${BK}/perlu-perhatian$`))
    .flatMap((j) => larik(j.data?.data?.murid)).map((m) => m?.siswa_id).filter(ada))];
  const kelasSaya = di(jawaban, new RegExp(`^${BK}/konteks$`)).flatMap((j) => larik(j.data?.data?.kelas));
  const kelasSemua = di(jawaban, new RegExp(`^${BK}/referensi/kelas$`)).flatMap((j) => larik(j.data?.data));
  const saringan = [['saya', kelasSaya], ['semua', kelasSemua]].flatMap(([lingkup, kelas]) => (
    ['', ...kelas.map((k) => k?.id).filter(ada)].flatMap((id) => ALASAN_BK.map((alasan) => `${BK}/perlu-perhatian?${
      new URLSearchParams({ lingkup, ...(id && { kelas_id: id }), ...(alasan && { alasan }), page: 1, limit: 20 })}`))
  ));
  const catatan = [...new Set(di(jawaban, new RegExp(`^${BK}/riwayat/[^/]+$`))
    .flatMap((j) => larik(j.data?.data?.penanganan)).map((c) => c?.id).filter(ada))];
  return [
    `${BK}/konteks`,
    `${BK}/perlu-perhatian?lingkup=saya&page=1&limit=20`,
    `${BK}/jadwal?lingkup=saya&status=terjadwal&tanggal_selesai=${HARI_INI}`,
    ...murid.flatMap((id) => [
      `${BK}/perlu-perhatian/${kode(id)}`, `${BK}/pemetaan/siswa/${kode(id)}`, `${BK}/riwayat/${kode(id)}`,
    ]),
    ...saringan,
    ...catatan.map((id) => `${BK}/jurnal/${kode(id)}`),
    ...saringanJurnal(),
    ...murid.flatMap(unduhProfil),
  ];
}

/** Kepala sekolah (baca saja): alasan dan riwayat tindak lanjut tiap murid di daftar perlu perhatian. */
function wajibKepsek(jawaban) {
  return di(jawaban, new RegExp(`^${KEPSEK}/murid/perlu-perhatian$`)).flatMap((j) => {
    const p = new URLSearchParams(j.query);
    const rentang = p.get('dari') && p.get('sampai')
      ? `?${new URLSearchParams({ dari: p.get('dari'), sampai: p.get('sampai') })}` : '';
    return larik(j.data?.data).filter((m) => ada(m?.siswa_id)).flatMap((m) => [
      `${KEPSEK}/murid/perlu-perhatian/${kode(m.siswa_id)}/rincian${rentang}`,
      `${KEPSEK}/murid/${kode(m.siswa_id)}/tindak-lanjut?limit=10&halaman=1`,
    ]);
  });
}

const PERAN = {
  'guru-bk': wajibBk,
  'kepala-sekolah': wajibKepsek,
  'admin-sekolah': wajibAdmin,
  'admin-ppdb': wajibAdmin,
  guru: wajibGuru,
  'guru-piket': wajibGuru,
  'waka-kurikulum': wajibWaka,
};

/** Jalur beserta query yang wajib ada pada rekaman peran itu, tanpa kembar. */
export function ruteWajib(peran, jawaban) {
  const daftar = larik(jawaban);
  // Kepala sekolah, waka, dan lainnya yang juga mengajar punya portal guru.
  const mengajar = peran !== 'guru' && peran !== 'guru-piket' && daftar.some((j) => j.jalur === JADWAL);
  return [...new Set([
    ...(PERAN[peran]?.(daftar) ?? []), ...(mengajar ? wajibGuru(daftar) : []),
    ...wajibNotifikasi(daftar), ...wajibPiket(daftar), ...wajibArsip(daftar), ...wajibPerangkatGuru(daftar), ...wajibWali(daftar), ...wajibPpdb(daftar),
  ])];
}
