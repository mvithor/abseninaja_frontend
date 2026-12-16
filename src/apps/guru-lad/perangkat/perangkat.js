// Gunakan perangkat ajar (KKTP) di LAD (operasional.MD 28.4, kontrak final backend e8cb4125). Tanpa React dan tanpa axios supaya
// aturannya teruji dengan `node --test` (lihat perangkat.test.js). Perilaku diputuskan dari `keadaan`, `alasan`, dan
// `kode`, tidak pernah dari teks `msg`; nilai yang belum dikenal selalu mendapat tampilan umum.

import { adalahHasilTidakPasti, teksServerAman } from '../../../utils/hasilTidakPasti.js';
import { tanggalDiSekolah } from '../../../utils/waktuSekolah.js';
import { jalurBerkasArsipPerangkat } from '../../guru-sekolah/arsip/arsipPerangkat.js';
import { pesanDariRespons } from '../galat.js';
import { tanggalPanjang } from '../kehadiran/kehadiran.js';
import { tampilAngka } from '../rentang.js';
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
const tanggal = (iso, zona) => tanggalPanjang(tanggalDiSekolah(iso, zona));

// ---------------------------------------------------------------- dokumen asli

/** Kalimat wajib pada setiap pratinjau (28.4 "Kewajiban web"); teksnya tidak boleh diubah. */
export const KALIMAT_PERIKSA_DOKUMEN = 'Periksa dokumen Word aslinya sebelum menerapkan. Pratinjau ini hanya menampilkan isi tabel KKTP; kop, catatan, dan tulisan lain di dokumen tidak ditampilkan.';
export const GALAT_BUKA_WORD = 'Dokumen Word asli belum dapat dibuka dari sini. Periksa berkas Word di menu Perangkat Ajar.';

/**
 * Word asli versi yang dipratinjau (28.11, Arsip guru). Bukan `dokumen/:id/file`, yang mengalirkan PDF. Tanpa dokumen
 * atau versi tidak ada alamatnya: tanpa `versi` server memberi versi terakhir, yang belum tentu yang dipratinjau.
 */
export function urlWordAsli(sumber) {
  const { dokumen_id: id, versi } = sumber ?? {};
  return jalurBerkasArsipPerangkat(id, versi, 'word');
}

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
  SKALA_TIDAK_PASTI: 'Skala nilai di dokumen tidak terbaca pasti; batas nilai kelas tetap.',
  MENYEBUT_SEMESTER: 'Ada teks yang menyebut semester; cocokkan dengan dokumen Word.',
  MENYEBUT_JUMLAH: 'Ada teks yang diawali jumlah, total, atau rekap; cocokkan dengan dokumen Word.',
  NOMOR_TERCETAK_BEDA: 'Nomor yang tercetak berbeda dari kode TP.',
  KOP_DUA_SEMESTER: 'Kop dokumen menyebut dua semester.',
  TEKS_LAIN_DI_DOKUMEN: 'Dokumen memuat tulisan di luar tabel KKTP yang tidak ditampilkan di sini.',
};
/** Peringatan tentang tulisan yang tidak ditampilkan: didahulukan dan ditonjolkan (28.4). */
export const TEKS_LAIN = 'TEKS_LAIN_DI_DOKUMEN';
const URUT_SEVERITY = { error: 0, warning: 1, info: 2 };

export const daftarPeringatan = (peringatan) => daftar(peringatan)
  .map((p, i) => ({
    kunci: `${p.kode}-${i}`,
    kode: p.kode,
    severity: TINGKAT[p.tingkat] ?? 'info',
    teks: teksTerisi(p.pesan) ?? PESAN_PERINGATAN[p.kode] ?? 'Ada peringatan dari server pada dokumen ini.',
    tp: daftar(p.tp),
  }))
  .sort((a, b) => URUT_SEVERITY[a.severity] - URUT_SEVERITY[b.severity] || Number(b.kode === TEKS_LAIN) - Number(a.kode === TEKS_LAIN));

/**
 * `perTp`: kode TP ke peringatan yang menunjuknya (ditandai pada barisnya). `atas`: peringatan tanpa `tp`, dan yang
 * `tp`-nya tidak ada di daftar sehingga tidak hilang.
 */
export function pisahPeringatan(data) {
  const ada = new Set(daftar(data?.isi?.lingkup_materi).flatMap((x) => daftar(x.tp).map((t) => t.kode)));
  const atas = [];
  const perTp = new Map();
  for (const p of daftarPeringatan(data?.peringatan)) {
    const kode = p.tp.filter((k) => ada.has(k));
    if (!kode.length) atas.push(p);
    for (const k of kode) perTp.set(k, [...(perTp.get(k) ?? []), p]);
  }
  return { atas, perTp };
}

/** Peringatan `menghalangi`: server akan menolak terapkan (28.1, 28.4), jadi tombolnya dimatikan. */
export const adaPenghalang = (data) => daftar(data?.peringatan).some((p) => p.tingkat === 'menghalangi');

// ---------------------------------------------------------------- keadaan pratinjau

export const TIDAK_DIKENALI_UMUM = 'Susunan dokumen KKTP ini tidak dikenali. Isi struktur kelas secara manual, atau sesuaikan dokumen dengan templat KKTP lalu unggah lagi.';

const DASAR = {
  severity: 'info', teks: null, spanduk: null, catatan: [], tautanPerangkat: false, manual: false, terapkan: false, sembunyikanTombol: false,
};

/** Sasaran yang benar-benar akan ditulis bila dipilih: boleh, dan belum memakai versi ini. */
const dapatDitulis = (data) => daftar(data?.sasaran).filter((x) => x.boleh === true && x.sudah_sama !== true);

function catatanSudahDiterapkan(data, zona) {
  const lain = dapatDitulis(data).map((x) => x.nama_kelas);
  const arahan = data.isi ? 'Centang kelas itu di bawah untuk menerapkannya.' : 'Buka kelas itu untuk melihat pratinjau dan menerapkannya.';
  return [
    data.diterapkan?.pada ? `Diterapkan ${tanggal(data.diterapkan.pada, zona)}.` : null,
    data.diterapkan?.diubah_manual ? 'Struktur kelas ini sudah disunting sesudah diterapkan.' : null,
    lain.length ? `Belum memakai versi ini: ${lain.join(', ')}. ${arahan}` : null,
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
  manual: (data, zona) => ({
    teks: data.alasan === 'BELUM_ADA_WORD'
      ? 'Dokumen KKTP ini hanya berupa PDF, jadi isinya tidak dapat dibaca otomatis. Lampirkan Word lewat Perangkat Ajar Saya, atau isi struktur kelas secara manual sambil membuka PDF.'
      : 'Dokumen KKTP ini belum dapat dibaca otomatis. Periksa di Perangkat Ajar Saya, atau isi struktur kelas secara manual.',
    catatan: data.diterapkan ? [
      `Struktur kelas ini pernah diterapkan dari perangkat ajar pada ${tanggal(data.diterapkan.pada, zona)}.`,
      data.diterapkan.diubah_manual ? 'Struktur itu sudah disunting sesudah diterapkan.' : null,
    ].filter(Boolean) : [],
    tautanPerangkat: true,
    manual: true,
  }),
  // `pesan` sudah memuat alasan dan jalan keluar; ditampilkan apa adanya, tanpa memetakan `sebab`.
  tidak_dikenali: (data) => ({ severity: 'warning', teks: teksTerisi(data.pesan) ?? TIDAK_DIKENALI_UMUM, manual: true }),
  // `isi` terisi hanya bila ada kelas paralel yang belum menerapkan versi ini (28.4).
  sudah_diterapkan: (data, zona) => ({
    severity: 'success',
    teks: 'Struktur sudah dari versi ini.',
    catatan: catatanSudahDiterapkan(data, zona),
    terapkan: Boolean(data.isi) && dapatDitulis(data).length > 0,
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
export function tampilanPratinjau(data, zona) {
  const buat = Object.hasOwn(KEADAAN, data?.keadaan ?? '') ? KEADAAN[data.keadaan] : () => ({
    severity: 'warning',
    teks: 'Keadaan perangkat ajar ini belum dikenal oleh tampilan web. Muat ulang halaman, atau isi struktur kelas secara manual.',
    manual: true,
  });
  return { ...DASAR, ...buat(data ?? {}, zona) };
}

/** Jawaban 200 yang benar-benar pratinjau; halaman perantara berstatus 200 bukan. */
export const pratinjauSah = (data) => typeof data?.keadaan === 'string';

export function ringkasIsi(isi) {
  const lm = daftar(isi?.lingkup_materi);
  return `${lm.length} lingkup materi, ${lm.reduce((n, x) => n + daftar(x.tp).length, 0)} tujuan pembelajaran (TP).`;
}

// ---------------------------------------------------------------- sasaran dan persetujuan

/** Batas `sasaran` pada terapkan (28.1), termasuk kelas pada jalur. */
export const MAKS_SASARAN = 30;

const ALASAN_SASARAN = {
  KELAS_LEPAS: 'Tidak lagi tersambung ke Abseninaja',
  MAPEL_TINGKAT_BEDA: 'Mata pelajaran, tingkat, atau tahun ajaran berbeda',
  STRUKTUR_SUDAH_DINILAI: 'Sudah berisi nilai; sunting strukturnya secara manual',
};
const alasanSasaran = (kode) => ALASAN_SASARAN[kode] ?? 'Tidak dapat diterapkan pada kelas ini';

const ambangTeks = (a) => {
  const nilai = [a?.ambang_bagian, a?.kktp, a?.ambang_pengayaan];
  return nilai.every((x) => x !== null && x !== undefined) ? nilai.map((x) => tampilAngka(Number(x))).join(' / ') : null;
};

const jalurnya = (x, kelasId) => Number(x.kelas_mapel_id) === Number(kelasId);

/** Sasaran yang akan dikirim, urut seperti pratinjau: kelas pada jalur, lalu yang dicentang dan `boleh`. */
export const sasaranTerpilih = (data, kelasId, pilih) => daftar(data?.sasaran)
  .filter((x) => x.boleh === true && (jalurnya(x, kelasId) || pilih.includes(x.kelas_mapel_id)));

export function ubahPilihan(data, kelasId, pilih, id, nyala) {
  const tanpa = pilih.filter((x) => x !== id);
  if (!nyala) return tanpa;
  return sasaranTerpilih(data, kelasId, tanpa).length < MAKS_SASARAN ? [...tanpa, id] : pilih;
}

export function barisSasaran(data, kelasId, pilih, pakai = false) {
  const penuh = sasaranTerpilih(data, kelasId, pilih).length >= MAKS_SASARAN;
  return daftar(data?.sasaran).map((x) => {
    const jalur = jalurnya(x, kelasId);
    const boleh = x.boleh === true;
    const dicentang = boleh && (jalur || pilih.includes(x.kelas_mapel_id));
    const ambang = ambangTeks(x.ambang_sekarang);
    return {
      id: x.kelas_mapel_id,
      nama: x.nama_kelas,
      jalur,
      dicentang,
      nonaktif: !boleh || jalur || (!dicentang && penuh),
      keterangan: [
        jalur ? 'Kelas yang sedang dibuka, wajib ikut.' : null,
        boleh ? null : `${alasanSasaran(x.alasan)}.`,
        boleh && x.sudah_sama ? 'Sudah memakai versi ini; tidak akan diubah.' : null,
        boleh && !x.sudah_sama && x.perlu_ganti ? 'Struktur lama akan diganti, sesudah dikonfirmasi.' : null,
        boleh && !x.sudah_sama && pakai && x.ganti_wajib_bila_pakai_ambang ? 'Batas nilai khusus akan diganti, sesudah dikonfirmasi.' : null,
        ambang ? `Batas nilai sekarang: ${ambang}.` : null,
      ].filter(Boolean),
    };
  });
}

const terisi = (teks) => typeof teks === 'string' && teks !== '';

/** Pratinjau yang keadaannya menawarkan terapkan. */
export const tawarkanTerapkan = (data) => Boolean(data) && tampilanPratinjau(data).terapkan;

// ---------------------------------------------------------------- ambang dari dokumen

/** Kotak "pakai ambang dari dokumen" (28.4): hanya bila ambangnya terbaca dan ada kelas yang dapat ditulis. */
export const tawarkanAmbang = (data) => Boolean(
  tawarkanTerapkan(data) && ambangTeks(data.isi?.ambang) && dapatDitulis(data).length > 0,
);

export const ambangDokumen = (data) => ambangTeks(data?.isi?.ambang);

/** Ambang lama tiap kelas yang dapat ditulis, ditandai bila ambang dokumen berbeda. */
export const barisAmbang = (data) => dapatDitulis(data).map((x) => ({
  id: x.kelas_mapel_id,
  nama: x.nama_kelas,
  lama: ambangTeks(x.ambang_sekarang) ?? 'belum diketahui',
  berubah: x.ambang_akan_berubah === true,
}));

/** Centang guru berlaku hanya bila kotaknya memang ditawarkan pratinjau ini. */
const pakaiDariPilihan = (data, pakaiAmbang) => pakaiAmbang === true && tawarkanAmbang(data);

/** Kalimat mengapa Terapkan belum boleh, atau `null`. Tidak ada penerapan sebagian dan tidak ada yang bawaan. */
export function halanganTerapkan(data, kelasId, { pilih, diperiksa, revisi }) {
  if (!tawarkanTerapkan(data)) return 'Pratinjau ini tidak dapat diterapkan.';
  if (!data.isi || !terisi(data.sumber?.versi_id) || !terisi(data.sumber?.sha256)) {
    return 'Isi perangkat ajar tidak lengkap, jadi tidak dapat diterapkan.';
  }
  if (adaPenghalang(data)) return 'Ada peringatan yang menghalangi penerapan. Perbaiki dokumen, atau isi struktur secara manual.';
  const jalur = daftar(data.sasaran).find((x) => jalurnya(x, kelasId));
  if (!jalur) return 'Kelas ini tidak ada pada daftar sasaran, jadi tidak dapat diterapkan.';
  if (jalur.boleh !== true) return `Kelas ini tidak dapat diterapkan: ${alasanSasaran(jalur.alasan)}.`;
  const terpilih = sasaranTerpilih(data, kelasId, pilih);
  if (terpilih.length > MAKS_SASARAN) return `Paling banyak ${MAKS_SASARAN} kelas sekali terapkan.`;
  if (!terpilih.every((x) => terisi(x.penanda_struktur))) return 'Data kelas sasaran tidak lengkap. Muat ulang pratinjau.';
  if (terpilih.every((x) => x.sudah_sama === true)) return 'Pilih paling sedikit satu kelas yang belum memakai versi ini.';
  if (perluRevisi(data) && !revisi) return 'Centang bahwa catatan revisi Waka sudah dibaca.';
  if (!diperiksa) return 'Centang bahwa isi sudah diperiksa.';
  return null;
}

/** Badan terapkan, tepat bidang kontrak. Isi struktur tidak pernah dikirim; server mengurai ulang berkasnya. */
export const susunBadan = (data, kelasId, {
  pilih, diperiksa, revisi, pakaiAmbang,
}, ganti) => ({
  versi_id: data.sumber.versi_id,
  sha256: data.sumber.sha256,
  sasaran: sasaranTerpilih(data, kelasId, pilih).map((x) => ({ kelas_mapel_id: x.kelas_mapel_id, penanda_struktur: x.penanda_struktur })),
  sudah_diperiksa: diperiksa === true,
  ganti: ganti === true,
  revisi_diketahui: perluRevisi(data) && revisi === true,
  pakai_ambang: pakaiDariPilihan(data, pakaiAmbang),
});

/**
 * Isi kotak konfirmasi sebelum `ganti: true` (penegasan 28.4): kelas terpilih yang `perlu_ganti`, atau, bila ambang
 * dokumen dipakai, yang `ganti_wajib_bila_pakai_ambang`. Kelas `sudah_sama` tidak pernah ditulis. `baru` `null`:
 * batas nilainya tetap.
 */
export const daftarGanti = (data, terpilih, pakaiAmbang = false) => {
  const pakai = pakaiDariPilihan(data, pakaiAmbang);
  return terpilih
    .filter((x) => x.sudah_sama !== true && (x.perlu_ganti === true || (pakai && x.ganti_wajib_bila_pakai_ambang === true)))
    .map((x) => ({
      id: x.kelas_mapel_id,
      nama: x.nama_kelas,
      lama: ambangTeks(x.ambang_sekarang) ?? 'belum diketahui',
      baru: pakai ? ambangDokumen(data) : null,
      struktur: x.punya_struktur === true,
    }));
};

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


// ---------------------------------------------------------------- jawaban terapkan

/** Berhasil hanya bila server sendiri menyebut hasil tiap kelas; halaman perantara berstatus 200 bukan bukti. */
export const hasilSah = (jawaban) => Array.isArray(jawaban?.hasil) && jawaban.hasil.length > 0
  && jawaban.hasil.every((x) => typeof x?.hasil === 'string');

const namaKelas = (sasaran) => {
  const peta = new Map(daftar(sasaran).map((x) => [Number(x.kelas_mapel_id), x.nama_kelas]));
  return (id) => peta.get(Number(id)) ?? `Kelas ${id}`;
};

export function ringkasHasil(jawaban, sasaran) {
  const nama = namaKelas(sasaran);
  const diterapkan = jawaban.hasil.filter((x) => x.hasil === 'diterapkan').length;
  const semuaSama = jawaban.hasil.every((x) => x.hasil === 'tidak_berubah');
  let judul = 'Penerapan selesai.';
  if (diterapkan) judul = `Struktur diterapkan pada ${diterapkan} kelas.`;
  else if (semuaSama) judul = 'Tidak ada yang berubah: kelas yang dipilih sudah memakai versi ini.';
  return {
    severity: diterapkan ? 'success' : 'info',
    judul,
    baris: jawaban.hasil.map((x) => {
      if (x.hasil === 'diterapkan') {
        const ambang = typeof x.ambang_diterapkan === 'boolean'
          ? `; ${x.ambang_diterapkan ? 'batas nilai ikut diganti' : 'batas nilai kelas tetap'}` : '';
        return `${nama(x.kelas_mapel_id)}: diterapkan, ${x.lingkup_materi} lingkup materi dan ${x.tp} TP; pertemuan ditautkan ${x.pertemuan_ditautkan}, dilepas ${x.pertemuan_dilepas}${ambang}.`;
      }
      return `${nama(x.kelas_mapel_id)}: ${x.hasil === 'tidak_berubah' ? 'tidak berubah, sudah memakai versi ini' : 'selesai diproses'}.`;
    }),
  };
}

export const BELUM_PASTI = 'Belum pasti apakah struktur sudah diterapkan. Data kelas dimuat ulang. Mengirim ulang aman: kelas yang sudah tersimpan tidak diubah lagi.';
export const BELUM_PASTI_DITUTUP = 'Belum pasti apakah struktur sudah diterapkan. Periksa struktur kelas, atau buka lagi Gunakan perangkat ajar untuk melihat keadaannya.';

const BELUM = 'jadi belum ada yang diterapkan.';
const MUAT = 'Pratinjau dimuat ulang; periksa lagi lalu centang.';

/** Galat 409 yang berarti pratinjaunya usang. Semua sasaran ditulis atau tidak sama sekali. */
const KALIMAT_409 = {
  VERSI_BERUBAH: `Ada versi KKTP yang lebih baru, ${BELUM}`,
  STRUKTUR_BERUBAH: `Struktur kelas berubah sejak pratinjau, ${BELUM}`,
  STRUKTUR_SUDAH_DINILAI: `Ada kelas yang sudah berisi nilai, ${BELUM} Sunting struktur kelas itu secara manual, atau terapkan tanpa kelas itu.`,
  STRUKTUR_SUDAH_ADA: `Ada kelas yang sudah berisi bab atau ambang khusus, ${BELUM} Penggantiannya perlu disetujui.`,
  PERLU_KONFIRMASI_REVISI: `Waka meminta revisi, ${BELUM} Baca catatannya, lalu centang bila tetap diterapkan.`,
  MAPEL_TINGKAT_BEDA: `Perangkat ajar ini untuk mata pelajaran, tingkat, atau semester lain, ${BELUM}`,
  KELAS_MANUAL: `Ada kelas yang dibuat manual, ${BELUM}`,
  KELAS_LEPAS: `Ada kelas yang tidak lagi tersambung ke Abseninaja, ${BELUM}`,
};
const KELAS_BERUBAH = ['KELAS_MANUAL', 'KELAS_LEPAS'];

const KENDALA_KELAS = {
  VERSI_BERUBAH: 'ada versi KKTP yang lebih baru',
  STRUKTUR_BERUBAH: 'struktur berubah sejak pratinjau',
  STRUKTUR_SUDAH_DINILAI: 'sudah berisi nilai',
  STRUKTUR_SUDAH_ADA: 'sudah berisi bab atau ambang khusus',
  PERLU_KONFIRMASI_REVISI: 'menunggu persetujuan atas catatan revisi',
  MAPEL_TINGKAT_BEDA: 'mata pelajaran, tingkat, atau semester berbeda',
  KELAS_MANUAL: 'dibuat manual',
  KELAS_LEPAS: 'tidak lagi tersambung ke Abseninaja',
  TIDAK_DIKENALI: 'dokumen tidak dikenali',
  ISI_MELEBIHI_BATAS: 'isi melebihi batas LAD',
  AMBANG_TIDAK_TERSEDIA: 'batas nilai tidak tersedia di dokumen',
};

const GALAT_TERAPKAN = {
  jenis: 'lain', severity: 'error', detik: 0, muatKelas: false, akses: false, rincian: Object.freeze([]),
};

export const GALAT_BELUM_PASTI = Object.freeze({
  ...GALAT_TERAPKAN, jenis: 'belumPasti', severity: 'warning', teks: BELUM_PASTI,
});

/**
 * Galat POST terapkan menurut tabel 28.4. `jenis`:
 * - `ulang`: belum ada yang tertulis; badan yang sama dikirim lagi oleh guru, sesudah `detik`.
 * - `belumPasti`: tidak diketahui nasibnya; kirim ulang badan yang sama aman (idempoten).
 * - `muatSama`, `muatBawaan`: pratinjau usang; dibaca lagi (tanpa `versi_id` untuk `muatBawaan`).
 * - `buntu`: pratinjau ini tidak dapat diterapkan.
 * - `lain`: ditolak; pratinjaunya tetap.
 * `sasaran`: daftar pratinjau, untuk menyebut nama kelas yang bermasalah.
 */
export function tafsirGalatTerapkan(error, { ke = 1, sasaran = [], sesudahBelumPasti = false } = {}) {
  const t = tafsirSatuKiriman(error, ke, sasaran);
  const kode = error?.response?.data?.kode;
  if (!sesudahBelumPasti || t.jenis === 'belumPasti' || DIPERIKSA_SESUDAH_TERSIMPAN.includes(kode)) return t;
  const sebab = sibuk(error) || penyimpananGagal(error)
    ? 'Server belum memproses kiriman ulang. Kirim ulang lagi sesudahnya.'
    : 'Kiriman ulang ditolak. Periksa struktur kelas.';
  return { ...t, severity: 'warning', teks: `Belum pasti apakah kiriman sebelumnya sudah diterapkan. ${sebab}` };
}

/**
 * Kode urutan 6 ke atas (28.4): server memeriksanya sesudah "sudah diterapkan", jadi jawaban ini atas kiriman ulang
 * membuktikan kiriman sebelumnya tidak tersimpan. Jawaban lain (429, urutan 1 sampai 4, penyimpanan) tidak.
 */
const DIPERIKSA_SESUDAH_TERSIMPAN = [
  'VERSI_BERUBAH', 'PERLU_KONFIRMASI_REVISI', 'TIDAK_DIKENALI', 'ISI_MELEBIHI_BATAS', 'AMBANG_TIDAK_TERSEDIA', 'STRUKTUR_BERUBAH', 'STRUKTUR_SUDAH_DINILAI', 'STRUKTUR_SUDAH_ADA',
];

function tafsirSatuKiriman(error, ke, sasaran) {
  const status = error?.response?.status;
  const data = error?.response?.data;
  const kode = data?.kode;
  const nama = namaKelas(sasaran);
  const rincian = daftar(data?.sasaran).map((x) => `${nama(x.kelas_mapel_id)}: ${KENDALA_KELAS[x.kode] ?? 'bermasalah'}`);
  const buat = (bagian) => ({ ...GALAT_TERAPKAN, rincian, ...bagian });

  if (sibuk(error)) {
    return buat({ jenis: 'ulang', severity: 'warning', teks: `${SEBAB_SIBUK(error).slice(0, -1)}, ${BELUM}`, detik: detikUlang(error, ke) });
  }
  if (penyimpananGagal(error)) return buat({ jenis: 'ulang', teks: `Berkas KKTP belum dapat diambil dari penyimpanan, ${BELUM}` });
  if (adalahHasilTidakPasti(error)) return GALAT_BELUM_PASTI;
  if (status === 409 && Object.hasOwn(KALIMAT_409, kode ?? '')) {
    return buat({
      jenis: kode === 'VERSI_BERUBAH' ? 'muatBawaan' : 'muatSama',
      severity: 'warning',
      teks: `${KALIMAT_409[kode]} ${MUAT}`,
      muatKelas: KELAS_BERUBAH.includes(kode),
    });
  }
  if (status === 422 && kode === 'TIDAK_DIKENALI') {
    return buat({ jenis: 'buntu', severity: 'warning', teks: teksTerisi(data?.pesan) ?? TIDAK_DIKENALI_UMUM });
  }
  if (status === 422 && kode === 'ISI_MELEBIHI_BATAS') {
    return buat({ jenis: 'buntu', teks: teksTerisi(data?.pesan) ?? `Isi dokumen melebihi batas LAD, ${BELUM} Isi struktur kelas secara manual.` });
  }
  if (status === 422 && kode === 'AMBANG_TIDAK_TERSEDIA') {
    return buat({
      teks: `${akhiriKalimat(teksTerisi(data?.pesan) ?? 'Batas nilai tidak tersedia di dokumen')} Belum ada yang diterapkan. Lepas centang "Pakai ambang dari dokumen" untuk menerapkan struktur saja.`,
    });
  }
  if (status === 422 && kode === 'PERNYATAAN_WAJIB') return buat({ teks: `Isi belum dinyatakan sudah diperiksa, ${BELUM}` });
  if (status === 422) return buat({ teks: akhiriKalimat(pesanDariRespons(data, 'Isian tidak sah')) });
  if (status === 404 && kode === 'TIDAK_DITEMUKAN') {
    return buat({ jenis: 'muatBawaan', severity: 'warning', teks: `Kelas atau perangkat ajar tidak ditemukan, ${BELUM} ${MUAT}` });
  }
  if (status === 404 && !kode) return buat({ jenis: 'buntu', teks: `Kelas tidak ditemukan, ${BELUM}`, muatKelas: true });
  return buat({ teks: pesanServer(error, 'Permintaan ditolak server'), akses: status === 403 });
}
