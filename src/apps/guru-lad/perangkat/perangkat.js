// Gunakan perangkat ajar (KKTP) di LAD (operasional.MD 28.4, backend 2cf04f91). Tanpa React dan tanpa axios supaya
// aturannya teruji dengan `node --test` (lihat perangkat.test.js). Perilaku diputuskan dari `keadaan`, `alasan`, dan
// `kode`, tidak pernah dari teks `msg`; nilai yang belum dikenal selalu mendapat tampilan umum.

import { teksServerAman } from '../../../utils/hasilTidakPasti.js';
import { tanggalPanjang } from '../kehadiran/kehadiran.js';
import { detikUlang } from '../sambungan/sambungan.js';

/**
 * Tombol hanya ada bila server menyatakan mampu (`ping.kemampuan`, bidang tidak ada sama dengan `[]`) dan kelasnya
 * kelas nyata dari Abseninaja.
 */
export const perangkatTersedia = (kelas, kemampuan) => Boolean(
  Array.isArray(kemampuan) && kemampuan.includes('perangkat_ajar') && kelas?.sumber === 'ABSENIN' && kelas.jenis === 'NYATA',
);

const teksTerisi = (nilai) => (typeof nilai === 'string' && nilai.trim() !== '' ? nilai : null);
const daftar = (nilai) => (Array.isArray(nilai) ? nilai.filter(Boolean) : []);
const tanggal = (iso) => tanggalPanjang(String(iso ?? '').slice(0, 10));

// ---------------------------------------------------------------- label validasi dan peringatan

const LABEL_VALIDASI = {
  menunggu_validasi: 'Menunggu validasi Waka',
  disetujui: 'Disetujui Waka',
  perlu_revisi: 'Waka meminta revisi',
  belum_dikirim: 'Belum dikirim ke Waka',
};

/**
 * Label status validasi satu calon. Ketiadaan `terkirim` berarti `true` (28.4 "Draf"), jadi draf hanya bila
 * `terkirim === false` atau statusnya `belum_dikirim`.
 */
export function labelValidasi(status, terkirim) {
  if (terkirim === false) return LABEL_VALIDASI.belum_dikirim;
  if (!status) return null;
  return LABEL_VALIDASI[status] ?? 'Status validasi lain';
}

const draf = (data) => data?.sumber?.terkirim === false || data?.validasi?.status === 'belum_dikirim';

export const perluRevisi = (data) => data?.validasi?.status === 'perlu_revisi';

const TINGKAT = { menghalangi: 'error', perlu_dicek: 'warning', info: 'info' };
const PESAN_PERINGATAN = {
  IDENTITAS_BEDA: 'Identitas pada dokumen berbeda dari kelas ini.',
  AMBANG_TIDAK_DITEMUKAN: 'Ambang tidak terbaca; ambang kelas tidak diubah.',
  BAB_TANPA_TP: 'Ada bab tanpa tujuan pembelajaran.',
  TP_GANDA: 'Ada tujuan pembelajaran yang ganda.',
  TEKS_TERLALU_PANJANG: 'Ada teks yang terlalu panjang untuk LAD.',
  ISI_MELEBIHI_BATAS: 'Isi dokumen melebihi batas LAD.',
};
const URUT_SEVERITY = { error: 0, warning: 1, info: 2 };

export const daftarPeringatan = (peringatan) => daftar(peringatan)
  .map((p, i) => ({
    kunci: `${p.kode}-${i}`,
    severity: TINGKAT[p.tingkat] ?? 'info',
    teks: teksTerisi(p.pesan) ?? PESAN_PERINGATAN[p.kode] ?? 'Ada peringatan dari server pada dokumen ini.',
  }))
  .sort((a, b) => URUT_SEVERITY[a.severity] - URUT_SEVERITY[b.severity]);

/** Peringatan `menghalangi`: server akan menolak terapkan (28.1, 28.4), jadi tombolnya dimatikan. */
export const adaPenghalang = (data) => daftar(data?.peringatan).some((p) => p.tingkat === 'menghalangi');

// ---------------------------------------------------------------- keadaan pratinjau

export const TIDAK_DIKENALI_UMUM = 'Susunan dokumen KKTP ini tidak dikenali. Isi struktur kelas secara manual, atau sesuaikan dokumen dengan templat KKTP lalu unggah lagi.';

const DASAR = {
  severity: 'info', teks: null, spanduk: null, catatan: [], tautanPerangkat: false, manual: false, terapkan: false, sembunyikanTombol: false,
};

function catatanSudahDiterapkan(data) {
  const lain = daftar(data.sasaran).filter((x) => x.boleh === true && x.sudah_sama !== true).map((x) => x.nama_kelas);
  return [
    data.diterapkan?.pada ? `Diterapkan ${tanggal(data.diterapkan.pada)}.` : null,
    data.diterapkan?.diubah_manual ? 'Struktur kelas ini sudah disunting sesudah diterapkan.' : null,
    lain.length ? `Belum memakai versi ini: ${lain.join(', ')}. Buka kelas itu untuk melihat pratinjau dan menerapkannya.` : null,
  ].filter(Boolean);
}

const KEADAAN = {
  tidak_berlaku: () => ({ teks: 'Perangkat ajar tidak berlaku untuk kelas ini.', sembunyikanTombol: true }),
  kelas_lepas: () => ({
    severity: 'warning', teks: 'Kelas ini tidak lagi tersambung ke Abseninaja, jadi perangkat ajar tidak dapat diterapkan.',
  }),
  belum_ada_kktp: () => ({
    teks: 'Belum ada unggahan KKTP untuk mata pelajaran dan tingkat kelas ini. Unggah lewat Perangkat Ajar Saya, atau isi struktur kelas secara manual.',
    tautanPerangkat: true,
    manual: true,
  }),
  perlu_memilih: () => ({
    teks: 'Kelas ini belum punya KKTP sendiri, dan kelas paralel memiliki lebih dari satu berkas berbeda. Pilih berkas yang dipakai.',
    manual: true,
  }),
  manual: (data) => ({
    teks: data.alasan === 'BELUM_ADA_WORD'
      ? 'Dokumen KKTP ini hanya berupa PDF, jadi isinya tidak dapat dibaca otomatis. Lampirkan Word lewat Perangkat Ajar Saya, atau isi struktur kelas secara manual sambil membuka PDF.'
      : 'Dokumen KKTP ini belum dapat dibaca otomatis. Periksa di Perangkat Ajar Saya, atau isi struktur kelas secara manual.',
    catatan: data.diterapkan ? [
      `Struktur kelas ini pernah diterapkan dari perangkat ajar pada ${tanggal(data.diterapkan.pada)}.`,
      data.diterapkan.diubah_manual ? 'Struktur itu sudah disunting sesudah diterapkan.' : null,
    ].filter(Boolean) : [],
    tautanPerangkat: true,
    manual: true,
  }),
  // `pesan` sudah memuat alasan dan jalan keluar; ditampilkan apa adanya, tanpa memetakan `sebab`.
  tidak_dikenali: (data) => ({ severity: 'warning', teks: teksTerisi(data.pesan) ?? TIDAK_DIKENALI_UMUM, manual: true }),
  sudah_diterapkan: (data) => ({
    severity: 'success', teks: 'Struktur sudah dari versi ini.', catatan: catatanSudahDiterapkan(data),
  }),
  usang: (data) => ({
    spanduk: draf(data) ? 'Ada KKTP versi baru (belum dikirim)' : 'Ada KKTP versi baru',
    catatan: data.diterapkan?.diubah_manual
      ? ['Struktur kelas ini sudah disunting sesudah diterapkan. Menerapkan versi baru mengganti suntingan itu.'] : [],
    terapkan: true,
    manual: true,
  }),
  siap: () => ({ terapkan: true }),
};

/** Apa yang ditampilkan untuk satu jawaban pratinjau (tabel `keadaan` 28.4). */
export function tampilanPratinjau(data) {
  const buat = Object.hasOwn(KEADAAN, data?.keadaan ?? '') ? KEADAAN[data.keadaan] : () => ({
    severity: 'warning',
    teks: 'Keadaan perangkat ajar ini belum dikenal oleh tampilan web. Muat ulang halaman, atau isi struktur kelas secara manual.',
    manual: true,
  });
  return { ...DASAR, ...buat(data ?? {}) };
}

/** Jawaban 200 yang benar-benar pratinjau; halaman perantara berstatus 200 bukan. */
export const pratinjauSah = (data) => typeof data?.keadaan === 'string';

export function ringkasIsi(isi) {
  const lm = daftar(isi?.lingkup_materi);
  return `${lm.length} lingkup materi, ${lm.reduce((n, x) => n + daftar(x.tp).length, 0)} tujuan pembelajaran (TP).`;
}

// ---------------------------------------------------------------- galat GET pratinjau

const akhiriKalimat = (teks) => (/[.!?]$/.test(teks) ? teks : `${teks}.`);
const pesanServer = (error, cadangan) => akhiriKalimat(teksServerAman(error?.response?.data?.msg) ?? cadangan);

/** 429 dan 503 sibuk: tidak ada yang tertulis; web menunggu jedanya, lalu guru yang mencoba lagi. */
const sibuk = (error) => (
  error?.response?.status === 429
  || (error?.response?.status === 503 && error.response.data?.kode === 'PENGURAIAN_SIBUK')
);
const SEBAB_SIBUK = (error) => (error.response.status === 429
  ? 'Terlalu banyak permintaan.'
  : 'Server sedang membaca dokumen lain.');
const penyimpananGagal = (error) => error?.response?.status === 502 && error.response.data?.kode === 'PENYIMPANAN_GAGAL';

const GALAT_BACA = {
  severity: 'error', ulang: 'sama', detik: 0, muatKelas: false, akses: false,
};

/**
 * Galat GET pratinjau. `ulang`: `sama` (permintaan yang sama), `bawaan` (tanpa `versi_id`), atau `null`. `detik`:
 * jeda sebelum tombol coba lagi aktif. `ke`: hitungan jawaban sibuk berturut-turut.
 */
export function tafsirGalatBaca(error, { versiId = null, ke = 1 } = {}) {
  const buat = (bagian) => ({ ...GALAT_BACA, ...bagian });
  const status = error?.response?.status;
  const kode = error?.response?.data?.kode;
  if (sibuk(error)) return buat({ severity: 'warning', teks: SEBAB_SIBUK(error), detik: detikUlang(error, ke) });
  if (penyimpananGagal(error)) return buat({ teks: 'Berkas KKTP belum dapat diambil dari penyimpanan.' });
  if (!error?.response) return buat({ teks: 'Tidak dapat terhubung ke server atau server terlalu lama menjawab.' });
  if (status === 404 && kode === 'TIDAK_DITEMUKAN') {
    return versiId
      ? buat({ teks: 'Berkas yang dipilih tidak ditemukan lagi.', ulang: 'bawaan' })
      : buat({ teks: 'Perangkat ajar tidak ditemukan di server.' });
  }
  if (status === 404 && !kode) return buat({ teks: 'Kelas tidak ditemukan.', ulang: null, muatKelas: true });
  if (status === 403) return buat({ teks: pesanServer(error, 'Akses ke fitur ini ditolak'), ulang: null, akses: true });
  return buat({ teks: pesanServer(error, 'Pratinjau perangkat ajar belum dapat dibaca') });
}

