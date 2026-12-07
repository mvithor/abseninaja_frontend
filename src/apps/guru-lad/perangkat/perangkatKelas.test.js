// Layar "Gunakan perangkat ajar" yang sungguhan dijalankan dengan hook tiruan (`renderDangkal`) dan axios tiruan yang
// jawabannya dikendalikan uji: kapan permintaan terkirim, berapa kali, dan jawaban mana yang dibuang.
import { before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon,
} from '../../../utils/ujiKomponen.js';
import {
  CONTOH_BADAN, CONTOH_BANYAK_SASARAN, CONTOH_BERHASIL, CONTOH_KEADAAN, CONTOH_PERINGATAN, CONTOH_SIAP, CONTOH_STRUKTUR_BERUBAH,
} from './contohKontrak.js';
import {
  TIRUAN, galat, luaskan, putus, semuaTeks, tombolBernama, tunggu,
} from './ujiPerangkat.js';

let m;
let permintaan;

before(async () => {
  m = await muatModulUji(
    {
      layar: 'src/apps/guru-lad/perangkat/PerangkatAjarKelas.jsx',
      dialog: 'src/apps/guru-lad/perangkat/DialogPerangkat.jsx',
      ganti: 'src/apps/guru-lad/perangkat/KonfirmasiGanti.jsx',
      penyimpan: 'src/utils/hasilTidakPasti.js',
    },
    { tiruan: TIRUAN },
  );
});

let unduhan;
beforeEach(() => {
  permintaan = [];
  unduhan = [];
  globalThis.__permintaan = permintaan;
  globalThis.__unduhan = unduhan;
});

const KELAS = {
  id: 31, nama_kelas: 'VII A', mapel: 'Akidah', jenis: 'NYATA', sumber: 'ABSENIN',
  sambungan: { disinkron_pada: '2027-01-04T07:15:00+07:00', lepas_pada: null },
};
const MAMPU = ['sinkron', 'kehadiran', 'perangkat_ajar'];

/** Pasang layar; `catat` menghitung panggilan balik ke halaman kelas. */
function pasang(ubah = {}) {
  const catat = { berubah: 0, akses: 0, manual: 0 };
  const props = {
    kelasId: '31',
    kelas: KELAS,
    kemampuan: MAMPU,
    tampil: true,
    onBerubah: () => { catat.berubah += 1; },
    onAksesBerubah: () => { catat.akses += 1; },
    onIsiManual: () => { catat.manual += 1; },
    ...ubah,
  };
  const r = renderDangkal(m.layar.default, props);
  const pohon = () => r.render();
  const tombol = (nama) => cariSemua(pohon(), (el, n) => n === 'Button' && teksPohon(el) === nama)[0]?.props;
  return {
    r, props, catat, pohon, tombol,
    teks: () => teksPohon(pohon()),
    dialog: () => cariNama(pohon(), 'DialogPerangkat')?.props,
    keadaan: () => cariNama(pohon(), 'DialogPerangkat').props.keadaan,
    // Layar dialog seperti yang dilihat guru, dengan komponen lokalnya diperluas.
    layar: () => luaskan(renderDangkal(m.dialog.default, cariNama(pohon(), 'DialogPerangkat').props).render()),
    centang: (label) => cariSemua(luaskan(renderDangkal(m.dialog.default, cariNama(pohon(), 'DialogPerangkat').props).render()), (el, n) => n === 'FormControlLabel' && semuaTeks(el).includes(label))[0]?.props.control.props,
    konfirmasi: () => luaskan(renderDangkal(m.ganti.default, cariNama(renderDangkal(m.dialog.default, cariNama(pohon(), 'DialogPerangkat').props).render(), 'KonfirmasiGanti').props).render()),
    periksa: () => { cariNama(pohon(), 'DialogPerangkat').props.onDiperiksa(true); },
    kiriman: () => permintaan.filter((x) => x.cara === 'post'),
    /** Pesan hasil di luar dialog (menetap sampai ditutup guru). */
    pesanLuar: () => cariSemua(pohon(), (_e, n) => n === 'AlertOtomatis'),
    buka: () => tombol('Gunakan perangkat ajar').onClick(),
    ubahProps: (baru) => r.render({ ...props, ...baru }),
  };
}

describe('Butir 1: tombol hanya bila server mampu dan kelasnya dari Abseninaja', () => {
  for (const [nama, ubah] of [
    ['tanpa kemampuan (backend lama)', { kemampuan: undefined }],
    ['kemampuan tanpa perangkat_ajar', { kemampuan: ['sinkron', 'kehadiran'] }],
    ['kelas manual', { kelas: { ...KELAS, sumber: 'LAD', sambungan: null } }],
    ['kelas contoh', { kelas: { ...KELAS, jenis: 'KASUS' } }],
  ]) {
    it(`${nama}: tidak ada apa pun dan tidak ada permintaan`, () => {
      const p = pasang(ubah);
      assert.equal(p.pohon(), null);
      assert.equal(permintaan.length, 0);
    });
  }

  it('kelas dari Abseninaja: tombol tampil, dan tanpa ditekan tidak ada permintaan walau dirender berkali-kali', () => {
    const p = pasang();
    p.pohon();
    p.pohon();
    assert.ok(p.tombol('Gunakan perangkat ajar'));
    assert.equal(permintaan.length, 0);
  });

  it('bukan tab Struktur dan kelas sudah berisi: tombol tidak tampil', () => {
    const p = pasang({ tampil: false });
    assert.equal(p.pohon(), null);
  });

  it('tekan tombol: satu GET pratinjau kelas ini tanpa versi_id; render ulang dan tekan lagi tidak menambah', () => {
    const p = pasang();
    const { onClick } = p.tombol('Gunakan perangkat ajar');
    onClick();
    onClick();
    p.pohon();
    p.pohon();
    assert.equal(permintaan.length, 1);
    assert.equal(permintaan[0].cara, 'get');
    assert.equal(permintaan[0].url, '/api/v1/lad/kelas/31/perangkat-ajar');
    assert.equal(permintaan[0].params, undefined);
    assert.equal(p.dialog().buka, true);
    assert.equal(p.dialog().keadaan.memuat, true);
  });
});

/** Layar yang sudah menerima jawaban pratinjau `data`. */
async function terbuka(data = CONTOH_SIAP, ubah = {}) {
  const p = pasang(ubah);
  p.buka();
  permintaan.at(-1).ok(data);
  await tunggu();
  return p;
}

describe('Butir 2: pratinjau', () => {
  it('jawaban GET tampil; render ulang tidak membaca lagi', async () => {
    const p = await terbuka();
    p.pohon();
    p.pohon();
    assert.equal(p.keadaan().data, CONTOH_SIAP);
    assert.equal(p.keadaan().memuat, false);
    assert.equal(permintaan.length, 1);
    assert.equal(p.catat.berubah, 0);
  });

  it('perlu_memilih: daftar pilihan; memilih memanggil GET sekali dengan versi_id itu', async () => {
    const p = await terbuka(CONTOH_KEADAAN.perlu_memilih);
    const layar = p.layar();
    const teks = semuaTeks(layar);
    assert.match(teks, /VII B/);
    assert.match(teks, /kktp-b\.docx/);
    assert.match(teks, /Disetujui Waka/);
    assert.match(teks, /VII C/);
    assert.match(teks, /Belum ada Word/);
    assert.match(teks, /Menunggu validasi Waka/);
    const pilih = cariSemua(layar, (el, n) => n === 'Button' && teksPohon(el) === 'Pakai berkas ini');
    assert.equal(pilih.length, 2);
    pilih[1].props.onClick();
    pilih[1].props.onClick();
    assert.equal(permintaan.length, 2);
    assert.deepEqual(permintaan[1].params, { versi_id: 'c8e4d3b2-4444-4a77-8b88-000000000004' });
  });

  it('belum_ada_kktp: tautan ke Perangkat Ajar Saya dan tombol isi manual yang menutup dialog', async () => {
    const p = await terbuka(CONTOH_KEADAAN.belum_ada_kktp);
    const layar = p.layar();
    const tautan = cariSemua(layar, (el) => el.props?.to === '/dashboard/guru-sekolah/perangkat-ajar');
    assert.equal(teksPohon(tautan[0]), 'Buka Perangkat Ajar Saya');
    tombolBernama(layar, 'Isi struktur manual').onClick();
    assert.equal(p.catat.manual, 1);
    assert.equal(p.dialog().buka, false);
  });

  it('tidak_berlaku: sesudah dialog ditutup tombolnya hilang', async () => {
    const p = await terbuka(CONTOH_KEADAAN.tidak_berlaku);
    p.dialog().onTutup();
    assert.equal(p.tombol('Gunakan perangkat ajar'), undefined);
    assert.equal(permintaan.length, 1);
  });

  it('GET 429: tidak diulang sendiri; tombol coba lagi aktif sesudah Retry-After dan mengirim permintaan yang sama', async (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const p = pasang();
    p.buka();
    permintaan[0].gagal(galat(429, 'TERLALU_BANYAK_PERMINTAAN', { headers: { 'retry-after': '30' } }));
    await tunggu();
    const coba = () => tombolBernama(p.layar(), 'Coba lagi');
    assert.equal(coba().disabled, true);
    t.mock.timers.tick(29_999);
    assert.equal(coba().disabled, true);
    t.mock.timers.tick(1);
    assert.equal(coba().disabled, false);
    assert.equal(permintaan.length, 1, 'tidak diulang otomatis');
    coba().onClick();
    coba?.();
    assert.equal(permintaan.length, 2);
    assert.equal(permintaan[1].params, undefined);
  });

  it('GET 503 tanpa Retry-After: jeda 5 detik, lalu 15 detik', async (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const p = pasang();
    p.buka();
    for (const [i, detik] of [[0, 5], [1, 15]]) {
      permintaan[i].gagal(galat(503, 'PENGURAIAN_SIBUK'));
      await tunggu();
      p.pohon();
      t.mock.timers.tick(detik * 1000 - 1);
      assert.equal(tombolBernama(p.layar(), 'Coba lagi').disabled, true, `${detik} detik belum lewat`);
      t.mock.timers.tick(1);
      tombolBernama(p.layar(), 'Coba lagi').onClick();
    }
    assert.equal(permintaan.length, 3);
  });

  it('ditutup selama jeda lalu dibuka lagi: tidak ada permintaan sebelum jedanya lewat', async (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const p = pasang();
    p.buka();
    permintaan[0].gagal(galat(429, 'TERLALU_BANYAK_PERMINTAAN', { headers: { 'retry-after': '5' } }));
    await tunggu();
    p.dialog().onTutup();
    p.buka();
    assert.equal(permintaan.length, 1);
    assert.equal(p.dialog().buka, true);
    assert.equal(tombolBernama(p.layar(), 'Coba lagi').disabled, true);
  });

  it('GET 404 tanpa kode: data kelas dimuat ulang sekali, tanpa tombol coba lagi', async () => {
    const p = pasang();
    p.buka();
    permintaan[0].gagal(galat(404));
    await tunggu();
    assert.equal(p.catat.berubah, 1);
    assert.equal(tombolBernama(p.layar(), 'Coba lagi'), undefined);
  });

  it('GET 404 berkode pada pilihan: muat ulang tanpa versi_id', async () => {
    const p = await terbuka(CONTOH_KEADAAN.perlu_memilih);
    p.dialog().onPilihBerkas('v-hilang');
    permintaan[1].gagal(galat(404, 'TIDAK_DITEMUKAN'));
    await tunggu();
    tombolBernama(p.layar(), 'Muat ulang pratinjau').onClick();
    assert.equal(permintaan.length, 3);
    assert.equal(permintaan[2].params, undefined);
  });

  it('GET 403: akses dibaca ulang; jawaban 200 yang bukan pratinjau menjadi galat yang dapat dicoba lagi', async () => {
    const p = pasang();
    p.buka();
    permintaan[0].gagal(galat(403));
    await tunggu();
    assert.equal(p.catat.akses, 1);
    const q = pasang();
    q.buka();
    permintaan[1].ok('<html>gerbang</html>');
    await tunggu();
    assert.ok(tombolBernama(q.layar(), 'Coba lagi'));
    assert.equal(q.keadaan().data, null);
  });
});

describe('Butir 3: tidak_dikenali di layar', () => {
  it('pesan server tampil utuh sebagai teks, jalan manual tersedia, pilihan tetap dapat dipilih, tanpa Terapkan', async () => {
    const data = { ...CONTOH_KEADAAN.tidak_dikenali, pilihan: CONTOH_KEADAAN.perlu_memilih.pilihan };
    const p = await terbuka(data);
    const layar = p.layar();
    assert.ok(cariSemua(layar, (el) => el.props?.children === data.pesan).length === 1, 'pesan utuh dalam satu simpul teks');
    assert.equal(cariSemua(layar, (el) => el.props?.dangerouslySetInnerHTML !== undefined).length, 0);
    assert.ok(tombolBernama(layar, 'Isi struktur manual'));
    // Calon yang sedang dinilai ditandai; yang lain tetap dapat dipilih.
    assert.match(semuaTeks(layar), /Sedang dilihat/);
    cariSemua(layar, (el, n) => n === 'Button' && teksPohon(el) === 'Pakai berkas ini')[0].props.onClick();
    assert.deepEqual(permintaan[1].params, { versi_id: 'c8e4d3b2-4444-4a77-8b88-000000000004' });
    assert.equal(tombolBernama(layar, 'Terapkan'), undefined);
  });
});

describe('Butir 4: isi pratinjau', () => {
  it('ambang, lingkup materi, TP lengkap, peringatan, validasi, dan sumber tampil', async () => {
    const p = await terbuka();
    const teks = semuaTeks(p.layar());
    assert.match(teks, /Remedial bagian tertentu mulai 56/);
    assert.match(teks, /KKTP mulai 71/);
    assert.match(teks, /Pengayaan mulai 86/);
    assert.match(teks, /Bab 1 : Akhlak Terpuji \(contoh\)/);
    assert.match(teks, /1\.1/);
    assert.match(teks, /Peserta didik mampu menjelaskan contoh akhlak terpuji\./);
    assert.match(teks, /Menunggu validasi Waka/);
    assert.match(teks, /kktp-akidah-vii\.docx/);
    assert.match(teks, /1 lingkup materi, 2 tujuan pembelajaran/);
  });

  it('usang perlu_revisi: spanduk, catatan Waka, ambang tidak diubah', async () => {
    const p = await terbuka(CONTOH_KEADAAN.usang);
    const teks = semuaTeks(p.layar());
    assert.match(teks, /Ada KKTP versi baru/);
    assert.match(teks, /Catatan Waka: Perbaiki ambang/);
    assert.match(teks, /Dokumen tidak memuat ambang yang terbaca; ambang kelas tidak diubah/);
  });

  it('draf (terkirim false) ditandai belum dikirim', async () => {
    const p = await terbuka({ ...CONTOH_SIAP, sumber: { ...CONTOH_SIAP.sumber, terkirim: false }, validasi: { status: 'belum_dikirim', catatan: null } });
    assert.match(semuaTeks(p.layar()), /Belum dikirim ke Waka/);
  });

  it('isi pada batas atas (30 lingkup materi x 30 TP) tampil lengkap dalam kotak bergulir', async () => {
    const lm = Array.from({ length: 30 }, (_x, i) => ({ nama: `Bab ${i + 1}`, tp: Array.from({ length: 30 }, (_y, j) => ({ kode: `${i + 1}.${j + 1}`, rumusan: `Rumusan ${i + 1}.${j + 1} selesai` })) }));
    const p = await terbuka({ ...CONTOH_SIAP, isi: { ...CONTOH_SIAP.isi, lingkup_materi: lm } });
    const layar = p.layar();
    assert.match(semuaTeks(layar), /30 lingkup materi, 900 tujuan pembelajaran/);
    assert.match(semuaTeks(layar), /Rumusan 30\.30 selesai/);
    assert.equal(cariSemua(layar, (el) => el.props?.component === 'details').length, 30);
    assert.ok(cariSemua(layar, (el) => el.props?.['aria-label'] === 'Lingkup materi dan tujuan pembelajaran' && el.props.tabIndex === 0).length === 1);
  });
});

const PERIKSA = 'sudah diperiksa';
const sasaran = (id, ubah = {}) => ({
  kelas_mapel_id: id, nama_kelas: `K${id}`, penanda_struktur: `s1:${id.toString(16)}`, ambang_sekarang: { ambang_bagian: 41, kktp: 66, ambang_pengayaan: 86 },
  punya_struktur: false, punya_nilai: false, sudah_sama: false, perlu_ganti: false, boleh: true, alasan: null, ...ubah,
});
const BANYAK = { ...CONTOH_SIAP, sasaran: Array.from({ length: 30 }, (_x, i) => sasaran(31 + i)) };
const PERLU_GANTI = { ...CONTOH_SIAP, sasaran: [sasaran(31), sasaran(32, { perlu_ganti: true, punya_struktur: true, ambang_sekarang: { ambang_bagian: 41, kktp: 70, ambang_pengayaan: 90 } })] };
const terapkan = (p) => tombolBernama(p.layar(), 'Terapkan');

describe('Butir 5: sasaran, persetujuan, dan konfirmasi di layar', () => {
  it('tanpa centang bawaan; Terapkan mati dan tidak mengirim apa pun sebelum isi dinyatakan diperiksa', async () => {
    const p = await terbuka();
    assert.equal(p.centang(PERIKSA).checked, false);
    assert.equal(terapkan(p).disabled, true);
    p.dialog().onTerapkan();
    p.dialog().onSetujuGanti();
    assert.equal(p.kiriman().length, 0);
    p.centang(PERIKSA).onChange({ target: { checked: true } });
    assert.equal(terapkan(p).disabled, false);
  });

  it('kelas jalur wajib ikut; yang tidak boleh tidak dapat dicentang dan alasannya tampil', async () => {
    const p = await terbuka();
    assert.deepEqual([p.centang('VII A').checked, p.centang('VII A').disabled], [true, true]);
    assert.deepEqual([p.centang('VII B').checked, p.centang('VII B').disabled], [false, true]);
    assert.match(semuaTeks(p.layar()), /Sudah berisi nilai/);
  });

  it('perlu_revisi: butuh centang revisi tersendiri yang tidak pernah bawaan', async () => {
    const p = await terbuka(CONTOH_KEADAAN.usang);
    p.periksa();
    assert.equal(p.centang('revisi Waka').checked, false);
    assert.equal(terapkan(p).disabled, true);
    p.centang('revisi Waka').onChange({ target: { checked: true } });
    assert.equal(terapkan(p).disabled, false);
  });

  it('peringatan menghalangi mematikan Terapkan', async () => {
    const p = await terbuka({ ...CONTOH_SIAP, peringatan: [{ kode: 'TEKS_TERLALU_PANJANG', tingkat: 'menghalangi', pesan: 'Teks terlalu panjang' }] });
    p.periksa();
    p.dialog().onTerapkan();
    assert.equal(terapkan(p).disabled, true);
    assert.equal(p.kiriman().length, 0);
  });

  it('perlu_ganti: Terapkan membuka konfirmasi berisi ambang lama dan baru; batal berarti tidak ada permintaan', async () => {
    const p = await terbuka(PERLU_GANTI);
    p.dialog().onCentangSasaran(32, true);
    p.periksa();
    terapkan(p).onClick();
    assert.equal(p.kiriman().length, 0);
    assert.equal(p.keadaan().konfirmasi, true);
    const teks = semuaTeks(p.konfirmasi());
    assert.match(teks, /K32/);
    assert.match(teks, /41 \/ 70 \/ 90/);
    assert.match(teks, /Batas nilai tetap/);
    assert.match(teks, /Lingkup materi dan TP lama diganti/);
    tombolBernama(p.konfirmasi(), 'Batal').onClick();
    assert.equal(p.keadaan().konfirmasi, false);
    assert.equal(p.kiriman().length, 0);
    assert.equal(permintaan.length, 1);
    assert.equal(p.keadaan().diperiksa, true, 'pilihan tidak berubah');
  });

  it('perlu_ganti disetujui: satu POST dengan ganti true', async () => {
    const p = await terbuka(PERLU_GANTI);
    p.dialog().onCentangSasaran(32, true);
    p.periksa();
    terapkan(p).onClick();
    const setuju = tombolBernama(p.konfirmasi(), 'Ganti dan terapkan');
    setuju.onClick();
    setuju.onClick();
    assert.equal(p.kiriman().length, 1);
    assert.equal(p.kiriman()[0].badan.ganti, true);
    assert.deepEqual(p.kiriman()[0].badan.sasaran.map((x) => x.kelas_mapel_id), [31, 32]);
  });

  it('kelas perlu_ganti yang tidak dipilih tidak memunculkan konfirmasi', async () => {
    const p = await terbuka(PERLU_GANTI);
    p.periksa();
    terapkan(p).onClick();
    assert.equal(p.kiriman().length, 1);
    assert.equal(p.kiriman()[0].badan.ganti, false);
  });

  it('memilih berkas lain mengosongkan semua centang', async () => {
    const p = await terbuka({ ...PERLU_GANTI, pilihan: CONTOH_KEADAAN.perlu_memilih.pilihan });
    p.dialog().onCentangSasaran(32, true);
    p.periksa();
    p.dialog().onPilihBerkas('c8e4d3b2-4444-4a77-8b88-000000000004');
    permintaan[1].ok(PERLU_GANTI);
    await tunggu();
    assert.deepEqual([p.keadaan().pilih, p.keadaan().diperiksa, p.keadaan().revisi], [[], false, false]);
  });
});

describe('Butir 6: satu POST untuk semua sasaran', () => {
  it('badan sama persis dengan contoh kontrak', async () => {
    const p = await terbuka();
    p.periksa();
    terapkan(p).onClick();
    assert.equal(p.kiriman()[0].url, '/api/v1/lad/kelas/31/perangkat-ajar/terapkan');
    assert.deepEqual(p.kiriman()[0].badan, CONTOH_BADAN);
  });

  it('30 sasaran: 1 GET, 1 POST, 1 muat ulang; klik ganda tidak menambah', async () => {
    const p = await terbuka(BANYAK);
    for (const x of BANYAK.sasaran) p.dialog().onCentangSasaran(x.kelas_mapel_id, true);
    p.periksa();
    const { onClick } = terapkan(p);
    onClick();
    onClick();
    p.dialog().onTerapkan();
    assert.equal(permintaan.length, 2);
    assert.equal(p.kiriman()[0].badan.sasaran.length, 30);
    p.kiriman()[0].ok({ msg: 'Struktur diterapkan', hasil: BANYAK.sasaran.map((x) => ({ kelas_mapel_id: x.kelas_mapel_id, hasil: 'diterapkan', lingkup_materi: 1, tp: 1, pertemuan_ditautkan: 0, pertemuan_dilepas: 0 })) });
    await tunggu();
    p.pohon();
    assert.equal(permintaan.length, 2, 'tanpa permintaan per kelas');
    assert.equal(p.catat.berubah, 1);
  });

  it('selagi mengirim: dialog tidak dapat ditutup dan pilihan tidak dapat diubah', async () => {
    const p = await terbuka(BANYAK);
    p.periksa();
    terapkan(p).onClick();
    p.dialog().onTutup();
    assert.equal(p.dialog().buka, true);
    p.dialog().onCentangSasaran(32, true);
    assert.deepEqual(p.keadaan().pilih, []);
    assert.equal(p.centang('K32').disabled, true);
    assert.equal(tombolBernama(p.layar(), 'Menerapkan').disabled, true);
    assert.equal(tombolBernama(p.layar(), 'Tutup').disabled, true);
  });
});

/** Nyatakan diperiksa, tekan Terapkan, kembalikan permintaan POST-nya. */
async function dikirim(data = CONTOH_SIAP) {
  const p = await terbuka(data);
  p.periksa();
  terapkan(p).onClick();
  return { p, post: p.kiriman().at(-1) };
}
const balas = async (post, error) => { post.gagal(error); await tunggu(); };
const getKe = () => permintaan.filter((x) => x.cara === 'get');

describe('Butir 7 dan 8: sesudah jawaban terapkan', () => {
  it('200: dialog tertutup, pesan menetap menyebut tiap kelas, satu muat ulang, tanpa membaca pratinjau lagi', async () => {
    const { p, post } = await dikirim();
    post.ok(CONTOH_BERHASIL);
    await tunggu();
    assert.equal(p.dialog().buka, false);
    const [pesan] = p.pesanLuar();
    assert.equal(pesan.props.severity, 'success');
    assert.equal(pesan.props.durasi, 0);
    assert.match(semuaTeks(pesan), /Struktur diterapkan pada 1 kelas/);
    assert.match(semuaTeks(pesan), /VII A: diterapkan, 4 lingkup materi dan 16 TP; pertemuan ditautkan 0, dilepas 0/);
    assert.equal(p.catat.berubah, 1);
    assert.equal(getKe().length, 1);
  });

  it('pesan berhasil bertahan sesudah data kelas dimuat ulang, juga di tab lain', async () => {
    const { p, post } = await dikirim();
    post.ok(CONTOH_BERHASIL);
    await tunggu();
    p.ubahProps({ kelas: { ...KELAS, struktur: { asal: 'perangkat_ajar', diubah_manual: false } }, tampil: false });
    p.pohon();
    assert.match(semuaTeks(p.pesanLuar()[0]), /Struktur diterapkan/);
    assert.equal(permintaan.length, 2);
    p.pesanLuar()[0].props.onTutup();
    assert.equal(p.pesanLuar().length, 0);
  });

  it('membuka lagi sesudah berhasil: pesan lama dibersihkan dan pratinjau dibaca sekali', async () => {
    const { p, post } = await dikirim();
    post.ok(CONTOH_BERHASIL);
    await tunggu();
    p.buka();
    assert.equal(p.pesanLuar().length, 0);
    assert.equal(getKe().length, 2);
    assert.equal(p.keadaan().diperiksa, false);
  });

  for (const [kode, versi] of [['STRUKTUR_BERUBAH', undefined], ['VERSI_BERUBAH', undefined], ['STRUKTUR_SUDAH_DINILAI', undefined], ['STRUKTUR_SUDAH_ADA', undefined], ['PERLU_KONFIRMASI_REVISI', undefined], ['MAPEL_TINGKAT_BEDA', undefined]]) {
    it(`${kode}: pratinjau dimuat ulang sekali, centang dikosongkan, pesan tetap tampil sesudah pratinjau baru tiba`, async () => {
      const { p, post } = await dikirim();
      await balas(post, galat(409, kode, { sasaran: [{ kelas_mapel_id: 32, kode }] }));
      assert.equal(getKe().length, 2);
      assert.equal(getKe()[1].params, versi);
      getKe()[1].ok(CONTOH_SIAP);
      await tunggu();
      assert.equal(p.keadaan().diperiksa, false);
      assert.deepEqual(p.keadaan().pilih, []);
      assert.match(semuaTeks(p.layar()), /VII B/);
      assert.equal(p.keadaan().catatan.severity, 'warning');
      assert.equal(p.catat.berubah, 0);
      assert.equal(p.kiriman().length, 1, 'tidak dikirim ulang sendiri');
    });
  }

  it('sesudah memilih berkas: STRUKTUR_BERUBAH membaca ulang berkas yang sama, VERSI_BERUBAH tanpa versi_id', async () => {
    for (const [kode, params] of [['STRUKTUR_BERUBAH', { versi_id: 'v-pilih' }], ['VERSI_BERUBAH', undefined]]) {
      const p = await terbuka(CONTOH_KEADAAN.perlu_memilih);
      p.dialog().onPilihBerkas('v-pilih');
      getKe().at(-1).ok(CONTOH_SIAP);
      await tunggu();
      p.periksa();
      terapkan(p).onClick();
      await balas(p.kiriman().at(-1), galat(409, kode));
      assert.deepEqual(getKe().at(-1).params, params, kode);
    }
  });

  it('KELAS_LEPAS: pratinjau dan data kelas dimuat ulang masing-masing sekali', async () => {
    const { p, post } = await dikirim();
    await balas(post, galat(409, 'KELAS_LEPAS'));
    assert.equal(getKe().length, 2);
    assert.equal(p.catat.berubah, 1);
  });

  it('TIDAK_DIKENALI: pesan apa adanya, Terapkan mati, tidak ada permintaan lagi', async () => {
    const pesan = CONTOH_KEADAAN.tidak_dikenali.pesan;
    const { p, post } = await dikirim();
    await balas(post, galat(422, 'TIDAK_DIKENALI', { sebab: 'KEPALA_BEDA', pesan }));
    assert.equal(p.keadaan().catatan.teks, pesan);
    assert.equal(terapkan(p).disabled, true);
    p.dialog().onTerapkan();
    assert.equal(permintaan.length, 2);
    assert.ok(tombolBernama(p.layar(), 'Isi struktur manual'));
  });

  it('429: jeda Retry-After, tidak dikirim sendiri, lalu Coba lagi mengirim badan yang sama sekali', async (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const { p, post } = await dikirim();
    await balas(post, galat(429, 'TERLALU_BANYAK_PERMINTAAN', { headers: { 'retry-after': '30' } }));
    const coba = () => tombolBernama(p.layar(), 'Coba lagi');
    assert.equal(coba().disabled, true);
    assert.equal(terapkan(p), undefined, 'hanya badan yang sama yang ditawarkan');
    p.dialog().onUlangKirim();
    p.dialog().onTerapkan();
    t.mock.timers.tick(29_999);
    assert.equal(coba().disabled, true);
    t.mock.timers.tick(1);
    assert.equal(p.kiriman().length, 1);
    p.dialog().onCentangSasaran(32, true);
    p.dialog().onDiperiksa(false);
    assert.equal(p.keadaan().diperiksa, true, 'pilihan terkunci selama menunggu kirim ulang');
    const { onClick } = coba();
    onClick();
    onClick();
    assert.equal(p.kiriman().length, 2);
    assert.deepEqual(p.kiriman()[1].badan, p.kiriman()[0].badan);
    assert.equal(p.catat.berubah, 0);
  });

  it('PENGURAIAN_SIBUK tanpa Retry-After: 5 lalu 15 detik', async (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const { p, post } = await dikirim();
    await balas(post, galat(503, 'PENGURAIAN_SIBUK'));
    p.pohon();
    t.mock.timers.tick(5000);
    tombolBernama(p.layar(), 'Coba lagi').onClick();
    await balas(p.kiriman()[1], galat(503, 'PENGURAIAN_SIBUK'));
    p.pohon();
    t.mock.timers.tick(14_999);
    assert.equal(tombolBernama(p.layar(), 'Coba lagi').disabled, true);
    t.mock.timers.tick(1);
    assert.equal(tombolBernama(p.layar(), 'Coba lagi').disabled, false);
  });

  for (const [nama, buat] of [['jaringan putus', () => putus()], ['502 gerbang', () => galat(502)], ['200 bukan JSON', null]]) {
    it(`${nama}: belum pasti, satu muat ulang per kiriman, Kirim ulang dengan badan sama, tanpa menyatakan gagal atau berhasil`, async () => {
      const { p, post } = await dikirim();
      if (buat) post.gagal(buat()); else post.ok('<html>gerbang</html>');
      await tunggu();
      assert.equal(p.catat.berubah, 1);
      assert.match(p.keadaan().catatan.teks, /Belum pasti/);
      assert.equal(p.dialog().buka, true);
      assert.equal(p.pesanLuar().length, 0);
      assert.equal(getKe().length, 1, 'pratinjau tidak dibaca ulang');
      tombolBernama(p.layar(), 'Kirim ulang').onClick();
      assert.deepEqual(p.kiriman()[1].badan, p.kiriman()[0].badan);
      p.kiriman()[1].ok({ msg: 'Struktur diterapkan', hasil: [{ kelas_mapel_id: 31, hasil: 'tidak_berubah' }] });
      await tunggu();
      assert.match(semuaTeks(p.pesanLuar()[0]), /Tidak ada yang berubah/);
      assert.equal(p.catat.berubah, 2);
    });
  }

  it('belum pasti lalu dialog ditutup: peringatan tetap tampil di halaman, menetap', async () => {
    const { p, post } = await dikirim();
    await balas(post, putus());
    p.dialog().onTutup();
    const [pesan] = p.pesanLuar();
    assert.equal(pesan.props.severity, 'warning');
    assert.equal(pesan.props.durasi, 0);
    assert.match(semuaTeks(pesan), /Belum pasti/);
  });

  it('404 tanpa kode: data kelas dimuat ulang sekali; 403: akses dibaca ulang', async () => {
    const a = await dikirim();
    await balas(a.post, galat(404));
    assert.equal(a.p.catat.berubah, 1);
    assert.equal(terapkan(a.p).disabled, true);
    const b = await dikirim();
    await balas(b.post, galat(403));
    assert.equal(b.p.catat.akses, 1);
    assert.equal(b.p.catat.berubah, 0);
  });

  it('404 berkode: pratinjau dimuat ulang tanpa versi_id', async () => {
    const { post } = await dikirim();
    await balas(post, galat(404, 'TIDAK_DITEMUKAN'));
    assert.equal(getKe().length, 2);
    assert.equal(getKe()[1].params, undefined);
  });

  it('galat banyak sasaran tampil per kelas', async () => {
    const { p, post } = await dikirim();
    await balas(post, Object.assign(galat(409), { response: { status: 409, headers: {}, data: CONTOH_BANYAK_SASARAN } }));
    getKe()[1].ok(CONTOH_SIAP);
    await tunggu();
    assert.match(semuaTeks(p.layar()), /VII B: sudah berisi nilai/);
    assert.match(semuaTeks(p.layar()), /VII C: sudah berisi bab atau ambang khusus/);
    assert.ok(CONTOH_STRUKTUR_BERUBAH);
  });
});

describe('Butir 7: kiriman ulang sesudah hasil belum pasti tidak mengklaim belum ada yang diterapkan', () => {
  const belumPasti = async () => {
    const x = await dikirim();
    await balas(x.post, putus());
    tombolBernama(x.p.layar(), 'Kirim ulang').onClick();
    return x.p;
  };

  it('429 atas kiriman ulang (kiriman pertama mungkin masih diproses): tetap belum pasti, juga sesudah dialog ditutup', async (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const p = await belumPasti();
    await balas(p.kiriman()[1], galat(429, 'TERLALU_BANYAK_PERMINTAAN', { headers: { 'retry-after': '5' } }));
    assert.match(p.keadaan().catatan.teks, /Belum pasti/);
    assert.doesNotMatch(p.keadaan().catatan.teks, /belum ada yang diterapkan/);
    assert.equal(tombolBernama(p.layar(), 'Kirim ulang').disabled, true);
    t.mock.timers.tick(5000);
    assert.equal(tombolBernama(p.layar(), 'Kirim ulang').disabled, false);
    assert.equal(p.catat.berubah, 1, 'jawaban sibuk tidak memuat ulang lagi');
    p.dialog().onTutup();
    assert.match(semuaTeks(p.pesanLuar()[0]), /Belum pasti/);
  });

  it('KELAS_LEPAS atau 404 atas kiriman ulang diperiksa lebih dulu daripada "sudah diterapkan": tanpa klaim', async () => {
    for (const error of [galat(409, 'KELAS_LEPAS'), galat(404, 'TIDAK_DITEMUKAN')]) {
      const p = await belumPasti();
      await balas(p.kiriman().at(-1), error);
      assert.match(p.keadaan().catatan.teks, /Belum pasti/);
      assert.doesNotMatch(p.keadaan().catatan.teks, /belum ada yang diterapkan/);
    }
  });

  it('STRUKTUR_BERUBAH atas kiriman ulang diperiksa sesudahnya: memang belum diterapkan', async () => {
    const p = await belumPasti();
    await balas(p.kiriman()[1], galat(409, 'STRUKTUR_BERUBAH'));
    assert.match(p.keadaan().catatan.teks, /belum ada yang diterapkan/);
    assert.equal(getKe().length, 2);
  });
});

describe('Selagi kiriman menunggu dikirim ulang, berkas lain tidak dapat dipakai', () => {
  const BERPILIHAN = { ...CONTOH_SIAP, pilihan: CONTOH_KEADAAN.perlu_memilih.pilihan };
  const berkas = (p) => cariSemua(p.layar(), (el, n) => n === 'Button' && teksPohon(el) === 'Pakai berkas ini')[0].props;

  for (const [nama, error] of [['hasil belum pasti', () => putus()], ['jeda 429', () => galat(429, 'TERLALU_BANYAK_PERMINTAAN', { headers: { 'retry-after': '30' } })], ['jeda 503', () => galat(503, 'PENGURAIAN_SIBUK')], ['penyimpanan gagal', () => galat(502, 'PENYIMPANAN_GAGAL')]]) {
    it(`${nama}: "Pakai berkas ini" mati dan tidak membaca; "Isi struktur manual" tetap bisa`, async (t) => {
      t.mock.timers.enable({ apis: ['setTimeout'] });
      const p = await terbuka({ ...BERPILIHAN, keadaan: 'usang' });
      p.periksa();
      assert.equal(berkas(p).disabled, false);
      terapkan(p).onClick();
      p.kiriman()[0].gagal(error());
      await tunggu();
      const { catatan } = p.keadaan();
      assert.equal(berkas(p).disabled, true);
      berkas(p).onClick();
      assert.equal(getKe().length, 1, 'tidak membaca berkas lain');
      assert.equal(p.keadaan().catatan, catatan, 'keterangan kiriman tetap ada');
      const manual = tombolBernama(p.layar(), 'Isi struktur manual');
      assert.equal(Boolean(manual.disabled), false);
      manual.onClick();
      assert.equal(p.catat.manual, 1);
      assert.equal(p.dialog().buka, false);
    });
  }
});

describe('Jeda dari terapkan bertahan sesudah dialog ditutup dan dibuka lagi', () => {
  const sibuk = () => galat(429, 'TERLALU_BANYAK_PERMINTAAN', { headers: { 'retry-after': '30' } });
  const coba = (p) => tombolBernama(p.layar(), 'Coba lagi');

  for (const [nama, error] of [['429', sibuk], ['503 PENGURAIAN_SIBUK', () => galat(503, 'PENGURAIAN_SIBUK', { headers: { 'retry-after': '30' } })]]) {
    it(`POST ${nama}: dibuka lagi sebelum jeda habis tidak membaca; sesudahnya Coba lagi membaca sekali`, async (t) => {
      t.mock.timers.enable({ apis: ['setTimeout'] });
      const { p, post } = await dikirim();
      await balas(post, error());
      p.pohon();
      p.dialog().onTutup();
      p.buka();
      assert.equal(p.dialog().buka, true);
      assert.equal(getKe().length, 1, 'tanpa GET selama jeda');
      assert.match(semuaTeks(p.layar()), /Server sedang sibuk\. Coba lagi dapat dipilih dalam 30 detik\./);
      assert.doesNotMatch(semuaTeks(p.layar()), /Belum pasti/);
      assert.equal(coba(p).disabled, true);
      p.dialog().onCobaLagi();
      t.mock.timers.tick(29_999);
      assert.equal(coba(p).disabled, true);
      assert.equal(getKe().length, 1);
      t.mock.timers.tick(1);
      assert.equal(getKe().length, 1, 'tidak membaca sendiri');
      coba(p).onClick();
      assert.equal(getKe().length, 2);
      assert.equal(getKe()[1].params, undefined);
    });
  }

  it('jeda habis selagi dialog tertutup: dibuka lagi langsung membaca', async (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const { p, post } = await dikirim();
    await balas(post, sibuk());
    p.pohon();
    p.dialog().onTutup();
    p.pohon();
    t.mock.timers.tick(30_000);
    p.pohon();
    p.buka();
    assert.equal(getKe().length, 2);
  });

  it('kiriman ulang belum pasti lalu 429: kabarnya tetap di dialog dan di halaman, juga sesudah ditutup dua kali', async (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const { p, post } = await dikirim();
    await balas(post, putus());
    tombolBernama(p.layar(), 'Kirim ulang').onClick();
    await balas(p.kiriman()[1], sibuk());
    p.pohon();
    for (let i = 0; i < 2; i += 1) {
      p.dialog().onTutup();
      assert.match(semuaTeks(p.pesanLuar()[0]), /Belum pasti/, `ditutup ke-${i + 1}`);
      p.buka();
      assert.match(semuaTeks(p.layar()), /Belum pasti apakah struktur sudah diterapkan\. Server sedang sibuk\./);
      assert.match(semuaTeks(p.pesanLuar()[0]), /Belum pasti/, `dibuka ke-${i + 1}`);
      assert.equal(p.pesanLuar()[0].props.durasi, 0);
    }
    assert.equal(getKe().length, 1);
    t.mock.timers.tick(30_000);
    coba(p).onClick();
    getKe()[1].ok(CONTOH_SIAP);
    await tunggu();
    assert.match(semuaTeks(p.pesanLuar()[0]), /Belum pasti/, 'tetap sampai ditutup guru atau dibuka lagi');
  });
});

const KELAS_LAIN = { ...KELAS, id: 32, nama_kelas: 'VII B' };
const gantiSesi = () => m.penyimpan.penyimpanKunciHasilTidakPasti.bersihkan();

describe('Butir 9: jawaban terlambat dibuang', () => {
  const PENYELA = {
    'sesi berganti': () => gantiSesi(),
    'komponen terbongkar': (p) => p.r.bongkar(),
    'kelas berganti': (p) => p.ubahProps({ kelasId: '32', kelas: KELAS_LAIN }),
  };

  for (const [nama, sela] of Object.entries(PENYELA)) {
    it(`${nama} selagi GET berjalan: jawaban dan galatnya tidak menyentuh apa pun`, async () => {
      for (const jawab of [(x) => x.ok(CONTOH_SIAP), (x) => x.gagal(galat(404)), (x) => x.gagal(galat(403))]) {
        permintaan.length = 0;
        const p = pasang();
        p.buka();
        sela(p);
        jawab(permintaan[0]);
        await tunggu();
        assert.equal(p.catat.berubah + p.catat.akses, 0);
        if (nama !== 'komponen terbongkar') assert.equal(p.dialog()?.keadaan.data ?? null, null);
      }
    });

    it(`${nama} selagi POST berjalan: tanpa pesan, tanpa muat ulang, tanpa baca pratinjau`, async () => {
      for (const jawab of [(x) => x.ok(CONTOH_BERHASIL), (x) => x.gagal(putus()), (x) => x.gagal(galat(409, 'STRUKTUR_BERUBAH'))]) {
        permintaan.length = 0;
        const { p, post } = await dikirim();
        sela(p);
        jawab(post);
        await tunggu();
        assert.equal(p.catat.berubah, 0);
        assert.equal(permintaan.length, 2);
        if (nama !== 'komponen terbongkar') assert.equal(p.pesanLuar().length, 0);
      }
    });
  }

  it('kelas berganti: kelas baru mulai bersih dan tidak ikut terkunci oleh POST kelas lama', async () => {
    const { p } = await dikirim();
    p.ubahProps({ kelasId: '32', kelas: KELAS_LAIN });
    assert.equal(p.dialog().buka, false);
    p.buka();
    assert.equal(permintaan.at(-1).url, '/api/v1/lad/kelas/32/perangkat-ajar');
    permintaan.at(-1).ok({ ...CONTOH_SIAP, sasaran: [sasaran(32)] });
    await tunggu();
    assert.equal(p.keadaan().diperiksa, false);
    p.periksa();
    terapkan(p).onClick();
    assert.equal(p.kiriman().length, 2);
    assert.equal(p.kiriman()[1].url, '/api/v1/lad/kelas/32/perangkat-ajar/terapkan');
  });

  it('pilihan berkas: jawaban pilihan lama yang tiba belakangan tidak menimpa yang baru', async () => {
    const p = await terbuka(CONTOH_KEADAAN.perlu_memilih);
    p.dialog().onPilihBerkas('v-a');
    p.dialog().onPilihBerkas('v-b');
    permintaan[2].ok(CONTOH_SIAP);
    await tunggu();
    permintaan[1].ok(CONTOH_KEADAAN.manual);
    await tunggu();
    assert.equal(p.keadaan().data, CONTOH_SIAP);
  });

  it('ditutup lalu dibuka lagi selagi GET berjalan: tidak ada GET kedua, jawabannya dipakai sekali', async () => {
    const p = pasang();
    p.buka();
    p.dialog().onTutup();
    p.buka();
    assert.equal(permintaan.length, 1);
    permintaan[0].ok(CONTOH_SIAP);
    await tunggu();
    assert.equal(p.keadaan().data, CONTOH_SIAP);
  });

  it('ditutup selagi GET berjalan: jawabannya dibuang, pembukaan berikutnya membaca lagi', async () => {
    const p = pasang();
    p.buka();
    p.dialog().onTutup();
    permintaan[0].gagal(galat(404));
    await tunggu();
    assert.equal(p.catat.berubah, 0);
    p.buka();
    assert.equal(permintaan.length, 2);
  });

  it('akun berganti sesudah pratinjau tiba: Terapkan tidak mengirim pilihan akun sebelumnya', async () => {
    const p = await terbuka();
    p.periksa();
    gantiSesi();
    p.dialog().onTerapkan();
    assert.equal(p.kiriman().length, 0);
  });

  it('akun berganti sesudah hasil belum pasti: badan akun sebelumnya tidak dikirim ulang', async () => {
    const { p, post } = await dikirim();
    await balas(post, putus());
    gantiSesi();
    p.dialog().onUlangKirim();
    assert.equal(p.kiriman().length, 1);
  });
});

const AMBANG = 'Pakai ambang dari dokumen';
const KHUSUS = {
  ...CONTOH_SIAP,
  sasaran: [
    sasaran(31, { ambang_akan_berubah: true }),
    sasaran(32, { ambang_akan_berubah: true, ganti_wajib_bila_pakai_ambang: true, ambang_sekarang: { ambang_bagian: 45, kktp: 70, ambang_pengayaan: 90 } }),
  ],
};

describe('Kontrak final butir 6: kotak ambang di layar', () => {
  it('tidak tercentang bawaan, menampilkan ambang baru dan lama, kirim pakai_ambang false tanpa konfirmasi', async () => {
    const p = await terbuka(KHUSUS);
    assert.equal(p.centang(AMBANG).checked, false);
    const teks = semuaTeks(p.layar());
    assert.match(teks, /Batas nilai dalam dokumen: 56 \/ 71 \/ 86/);
    assert.match(teks, /K32: sekarang 45 \/ 70 \/ 90, berbeda dari dokumen\./);
    p.centang(AMBANG).onChange({ target: { checked: true } });
    assert.doesNotMatch(semuaTeks(p.layar()), /bila dicentang/);
    p.centang(AMBANG).onChange({ target: { checked: false } });
    p.dialog().onCentangSasaran(32, true);
    p.periksa();
    terapkan(p).onClick();
    assert.equal(p.keadaan().konfirmasi, false);
    assert.equal(p.kiriman()[0].badan.pakai_ambang, false);
    assert.equal(p.kiriman()[0].badan.ganti, false);
  });

  it('dicentang: konfirmasi untuk ambang khusus, lalu pakai_ambang dan ganti true', async () => {
    const p = await terbuka(KHUSUS);
    p.centang(AMBANG).onChange({ target: { checked: true } });
    p.dialog().onCentangSasaran(32, true);
    p.periksa();
    terapkan(p).onClick();
    assert.equal(p.kiriman().length, 0);
    const teks = semuaTeks(p.konfirmasi());
    assert.match(teks, /K32/);
    assert.match(teks, /Batas nilai sekarang: 45 \/ 70 \/ 90/);
    assert.match(teks, /Batas nilai baru: 56 \/ 71 \/ 86/);
    tombolBernama(p.konfirmasi(), 'Ganti dan terapkan').onClick();
    assert.equal(p.kiriman().length, 1);
    assert.deepEqual([p.kiriman()[0].badan.pakai_ambang, p.kiriman()[0].badan.ganti], [true, true]);
  });

  it('isi.ambang null: tanpa kotak, dengan keterangan ambang kelas tetap', async () => {
    const p = await terbuka({ ...KHUSUS, isi: { ...KHUSUS.isi, ambang: null } });
    assert.equal(p.centang(AMBANG), undefined);
    assert.match(semuaTeks(p.layar()), /ambang kelas tidak diubah/);
  });

  it('memuat ulang pratinjau melepas centang; selagi mengirim centang tidak dapat diubah', async () => {
    const p = await terbuka(KHUSUS);
    p.centang(AMBANG).onChange({ target: { checked: true } });
    p.periksa();
    terapkan(p).onClick();
    assert.equal(p.centang(AMBANG).disabled, true);
    p.dialog().onPakaiAmbang(false);
    assert.equal(p.keadaan().pakaiAmbang, true);
    p.kiriman()[0].gagal(galat(409, 'STRUKTUR_BERUBAH'));
    await tunggu();
    permintaan.at(-1).ok(KHUSUS);
    await tunggu();
    assert.equal(p.centang(AMBANG).checked, false);
  });
});

describe('Kontrak final butir 7: hasil dan kelas paralel di layar', () => {
  const paralel = { ...CONTOH_KEADAAN.sudah_diterapkan, isi: CONTOH_SIAP.isi, sasaran: [...CONTOH_KEADAAN.sudah_diterapkan.sasaran, sasaran(32)] };

  it('sudah_diterapkan berisi: pilih kelas paralel, satu POST berisi kelas jalur dan kelas itu', async () => {
    const p = await terbuka(paralel);
    p.periksa();
    assert.equal(terapkan(p).disabled, true);
    p.dialog().onCentangSasaran(32, true);
    terapkan(p).onClick();
    assert.equal(p.kiriman().length, 1);
    assert.deepEqual(p.kiriman()[0].badan.sasaran.map((x) => x.kelas_mapel_id), [31, 32]);
    assert.equal(p.kiriman()[0].badan.ganti, false);
  });

  it('sudah_diterapkan dengan isi null: tanpa tombol Terapkan', async () => {
    const p = await terbuka(CONTOH_KEADAAN.sudah_diterapkan);
    assert.equal(terapkan(p), undefined);
  });
});

const barisTp = (pohon, kode) => cariSemua(pohon, (el) => el.props?.['data-tp'] === kode)[0];

describe('Kontrak final butir 3: teks_sumber berdampingan', () => {
  it('beda dari rumusan: keduanya tampil dengan baris dipertahankan; sama persis: sekali saja; tanpa HTML mentah', async () => {
    const p = await terbuka();
    const layar = p.layar();
    const sama = semuaTeks(barisTp(layar, '1.1'));
    assert.equal(sama.split('menjelaskan contoh akhlak terpuji').length - 1, 1);
    assert.doesNotMatch(sama, /Teks asli di Word/);
    const beda = barisTp(layar, '1.2');
    assert.match(semuaTeks(beda), /Hasil bacaan.*memberi contoh sikap santun.*Teks asli di Word/s);
    const asli = cariSemua(beda, (el) => el.props?.children === 'Peserta didik mampu memberi contoh\nsikap santun.');
    assert.equal(asli.length, 1);
    assert.equal(asli[0].props.sx.whiteSpace, 'pre-wrap');
    assert.equal(cariSemua(layar, (el) => el.props?.dangerouslySetInnerHTML !== undefined).length, 0);
    assert.doesNotMatch(semuaTeks(layar), /sebagian teks sumber dipotong/i);
  });

  it('bukti.terpotong true: keterangan sebagian teks sumber dipotong', async () => {
    const p = await terbuka({ ...CONTOH_SIAP, bukti: { ...CONTOH_SIAP.bukti, terpotong: true } });
    assert.match(semuaTeks(p.layar()), /sebagian teks sumber dipotong/i);
  });
});

describe('Kontrak final butir 4: label skala', () => {
  it('label_skala tampil di samping ambang bila tidak kosong', async () => {
    const p = await terbuka();
    const teks = semuaTeks(p.layar());
    assert.match(teks, /0 - 55%: \(label templat kolom 1\)/);
    assert.match(teks, /86 - 100%: \(label templat kolom 4\)/);
  });

  it('label_skala kosong: label tidak ditampilkan, ambang tetap dari isi.ambang; kop dan tulisan bebas tidak pernah tampil', async () => {
    const p = await terbuka({ ...CONTOH_SIAP, bukti: { ...CONTOH_SIAP.bukti, label_skala: [], kop: ['RAHASIA-KOP'], sebelum_tabel: ['RAHASIA-SEBELUM'], sesudah_tabel: ['RAHASIA-SESUDAH'] } });
    const teks = semuaTeks(p.layar());
    assert.doesNotMatch(teks, /Label skala/);
    assert.match(teks, /KKTP mulai 71/);
    assert.doesNotMatch(teks, /RAHASIA/);
  });
});

describe('Kontrak final butir 5: peringatan', () => {
  const TP_BANYAK = Array.from({ length: 45 }, (_x, i) => ({ kode: `2.${i + 1}`, rumusan: `Rumusan ${i}`, teks_sumber: `Rumusan ${i}` }));
  const data = {
    ...CONTOH_SIAP,
    isi: { ...CONTOH_SIAP.isi, lingkup_materi: [...CONTOH_SIAP.isi.lingkup_materi, { nama: 'Bab 2', tp: TP_BANYAK }, { nama: 'Bab 3', tp: [{ kode: '3.1', rumusan: 'r', teks_sumber: 'r' }] }] },
    peringatan: [
      ...CONTOH_PERINGATAN,
      { kode: 'KODE_BELUM_ADA', tingkat: 'perlu_dicek', pesan: 'Pesan kode baru' },
      { kode: 'NOMOR_TERCETAK_BEDA', tingkat: 'perlu_dicek', pesan: 'Nomor tercetak berbeda', tp: ['9.9'] },
    ],
  };
  const TEKS_LAIN = CONTOH_PERINGATAN[1].pesan;
  const alertAtas = (layar) => cariSemua(layar, (el, n) => n === 'Alert').map((a) => semuaTeks(a));

  it('tanpa tp di atas daftar, TEKS_LAIN_DI_DOKUMEN menonjol dan tidak di dalam lipatan', async () => {
    const p = await terbuka(data);
    const layar = p.layar();
    const atas = alertAtas(layar);
    assert.ok(atas.some((t) => t.includes(TEKS_LAIN)));
    assert.ok(atas.some((t) => t.includes('Pesan kode baru')));
    assert.ok(atas.some((t) => t.includes('Nama mata pelajaran pada dokumen berbeda')));
    assert.ok(atas.some((t) => t.includes('Nomor tercetak berbeda')), 'tp yang tidak ada barisnya tetap tampil di atas');
    for (const lipatan of cariSemua(layar, (el) => el.props?.component === 'details')) {
      assert.ok(!semuaTeks(lipatan).includes(TEKS_LAIN));
    }
    const menonjol = cariSemua(layar, (el) => el.props?.['data-peringatan'] === 'TEKS_LAIN_DI_DOKUMEN');
    assert.ok(menonjol.length >= 1);
    const semua = semuaTeks(layar);
    assert.ok(semua.indexOf(TEKS_LAIN) < semua.indexOf('Rumusan 0'), 'di atas daftar');
  });

  it('ber-tp: baris TP yang ditunjuk ditandai dengan pesannya, babnya terbuka, tidak diulang di atas', async () => {
    const p = await terbuka(data);
    const layar = p.layar();
    const pesan = CONTOH_PERINGATAN[2].pesan;
    assert.match(semuaTeks(barisTp(layar, '1.2')), /Perlu dicek/);
    assert.ok(semuaTeks(barisTp(layar, '1.2')).includes(pesan));
    assert.ok(!semuaTeks(barisTp(layar, '1.1')).includes(pesan));
    assert.ok(!alertAtas(layar).some((t) => t.includes(pesan)));
    const bab = cariSemua(layar, (el) => el.props?.component === 'details');
    assert.deepEqual(bab.map((b) => b.props.open), [true, false, false], 'lebih dari 40 TP: hanya bab bertanda yang terbuka');
  });

  it('menghalangi ber-tp mematikan Terapkan; perlu_dicek dan info tidak', async () => {
    const p = await terbuka(data);
    p.periksa();
    assert.equal(terapkan(p).disabled, false);
    const q = await terbuka({ ...data, peringatan: [{ kode: 'TEKS_TERLALU_PANJANG', tingkat: 'menghalangi', pesan: 'Terlalu panjang', tp: ['1.2'] }] });
    q.periksa();
    assert.equal(terapkan(q).disabled, true);
    assert.match(semuaTeks(barisTp(q.layar(), '1.2')), /Menghalangi.*Terlalu panjang/s);
  });
});

const KALIMAT = 'Periksa dokumen Word aslinya sebelum menerapkan. Pratinjau ini hanya menampilkan isi tabel KKTP; kop, catatan, dan tulisan lain di dokumen tidak ditampilkan.';
const kali = (teks, bagian) => teks.split(bagian).length - 1;
const PERNYATAAN = 'Isi di atas sudah diperiksa';
const REVISI = 'Catatan revisi Waka sudah dibaca';

describe('Kontrak final butir 1: kalimat tetap pada setiap dokumen yang dipratinjau', () => {
  const BERISI = {
    'siap tanpa peringatan': CONTOH_SIAP,
    'siap berperingatan': { ...CONTOH_SIAP, peringatan: CONTOH_PERINGATAN },
    usang: CONTOH_KEADAAN.usang,
    'usang perlu_revisi berperingatan': { ...CONTOH_KEADAAN.usang, peringatan: CONTOH_PERINGATAN },
    'sudah_diterapkan berisi': { ...CONTOH_KEADAAN.sudah_diterapkan, isi: CONTOH_SIAP.isi, sasaran: [...CONTOH_KEADAAN.sudah_diterapkan.sasaran, sasaran(32)] },
  };
  for (const [nama, data] of Object.entries(BERISI)) {
    it(`${nama}: teks persis, sekali, sesudah daftar kelas dan sebelum setiap centang pernyataan`, async () => {
      const teks = semuaTeks((await terbuka(data)).layar());
      assert.equal(kali(teks, KALIMAT), 1);
      assert.ok(teks.indexOf(KALIMAT) > teks.indexOf('Kelas yang diterapkan'));
      // Terapkan selalu terlihat di kaki dialog: yang wajib dilewati guru ada di atas centang yang membukanya.
      const centang = [PERNYATAAN, ...(data.validasi?.status === 'perlu_revisi' ? [REVISI] : [])];
      const wajib = [KALIMAT, 'Buka dokumen Word asli', ...(data.peringatan ?? []).filter((x) => x.kode === 'TEKS_LAIN_DI_DOKUMEN').map((x) => x.pesan)];
      for (const c of centang) {
        assert.ok(teks.includes(c), `centang "${c}" ada`);
        for (const w of wajib) assert.ok(teks.lastIndexOf(w) > -1 && teks.lastIndexOf(w) < teks.indexOf(c), `"${w.slice(0, 30)}" sebelum "${c.slice(0, 30)}"`);
      }
    });
  }

  it('TEKS_LAIN_DI_DOKUMEN diulang di dekat Terapkan, di samping kalimat tetap', async () => {
    const layar = (await terbuka(BERISI['siap berperingatan'])).layar();
    const pesan = CONTOH_PERINGATAN[1].pesan;
    const teks = semuaTeks(layar);
    assert.equal(kali(teks, pesan), 2);
    assert.ok(teks.lastIndexOf(pesan) > teks.indexOf('Kelas yang diterapkan'));
  });

  it('berisi tetapi tanpa Terapkan: kalimat dan tombol buka dokumen tetap ada, sekali', async () => {
    const p = await terbuka({ ...CONTOH_KEADAAN.sudah_diterapkan, isi: CONTOH_SIAP.isi });
    assert.equal(terapkan(p), undefined);
    assert.equal(kali(semuaTeks(p.layar()), KALIMAT), 1);
    assert.ok(tombolBernama(p.layar(), 'Buka dokumen Word asli'));
  });

  it('tanpa isi (belum ada pratinjau tabel): kalimat dan tombol buka dokumen tidak ada', async () => {
    const layar = (await terbuka(CONTOH_KEADAAN.sudah_diterapkan)).layar();
    assert.equal(kali(semuaTeks(layar), KALIMAT), 0);
    assert.equal(tombolBernama(layar, 'Buka dokumen Word asli'), undefined);
  });
});

describe('Kontrak final butir 2: membuka dokumen Word asli', () => {
  const GAGAL = 'Dokumen Word asli belum dapat dibuka dari sini. Periksa berkas Word di menu Perangkat Ajar.';
  const buka = (p) => tombolBernama(p.layar(), 'Buka dokumen Word asli') ?? tombolBernama(p.layar(), 'Mengunduh dokumen');

  it('satu unduhan per klik lewat rute arsip dengan dokumen dan versi sumber; klik ganda tidak menambah', async () => {
    const p = await terbuka();
    assert.equal(unduhan.length, 0, 'tidak diunduh otomatis');
    const { onClick } = buka(p);
    onClick();
    onClick();
    assert.equal(unduhan.length, 1);
    assert.equal(unduhan[0].url, '/api/v1/guru/perangkat-ajar/arsip/6f0c0e0a-1111-4a22-9c33-000000000001/word?versi=1');
    assert.equal(unduhan[0].nama, 'kktp-akidah-vii.docx');
    assert.equal(buka(p)['aria-disabled'], true);
    unduhan[0].ok();
    await tunggu();
    assert.equal(buka(p)['aria-disabled'], false);
    buka(p).onClick();
    assert.equal(unduhan.length, 2);
    assert.equal(permintaan.length, 1, 'tanpa permintaan lain');
  });

  for (const [nama, error] of [['404', galat(404, 'TIDAK_DITEMUKAN')], ['403', galat(403)], ['502', galat(502, 'PENYIMPANAN_GAGAL')], ['jaringan putus', putus()]]) {
    it(`galat ${nama}: pesan pada tombol itu saja; Terapkan tidak terkunci dan kalimat tetap tampil`, async () => {
      const p = await terbuka();
      p.periksa();
      buka(p).onClick();
      unduhan[0].gagal(error);
      await tunggu();
      const teks = semuaTeks(p.layar());
      assert.equal(kali(teks, GAGAL), 1);
      assert.equal(kali(teks, KALIMAT), 1);
      assert.equal(terapkan(p).disabled, false);
      assert.equal(p.catat.akses + p.catat.berubah, 0);
      buka(p).onClick();
      assert.equal(kali(semuaTeks(p.layar()), GAGAL), 0, 'pesan lama hilang saat dicoba lagi');
      assert.equal(unduhan.length, 2);
    });
  }

  it('ditutup selagi mengunduh: tetap satu unduhan sekaligus, dan galat lamanya tidak menempel pada pratinjau baru', async () => {
    const p = await terbuka();
    buka(p).onClick();
    p.dialog().onTutup();
    p.buka();
    permintaan[1].ok(CONTOH_KEADAAN.usang);
    await tunggu();
    buka(p).onClick();
    assert.equal(unduhan.length, 1);
    unduhan[0].gagal(putus());
    await tunggu();
    assert.equal(kali(semuaTeks(p.layar()), GAGAL), 0);
    buka(p).onClick();
    assert.equal(unduhan[1].url, '/api/v1/guru/perangkat-ajar/arsip/6f0c0e0a-1111-4a22-9c33-000000000001/word?versi=2');
  });

  it('sumber tanpa dokumen_id atau versi: tanpa tombol, kalimat tetap tampil', async () => {
    for (const ubah of [{ dokumen_id: null }, { versi: null }]) {
      const layar = (await terbuka({ ...CONTOH_SIAP, sumber: { ...CONTOH_SIAP.sumber, ...ubah } })).layar();
      assert.equal(tombolBernama(layar, 'Buka dokumen Word asli'), undefined);
      assert.equal(kali(semuaTeks(layar), KALIMAT), 1);
    }
  });

  it('akun berganti sesudah pratinjau tiba: dokumen akun sebelumnya tidak diminta', async () => {
    const p = await terbuka();
    const { onClick } = buka(p);
    m.penyimpan.penyimpanKunciHasilTidakPasti.bersihkan();
    onClick();
    assert.equal(unduhan.length, 0);
  });
});

describe('Butir 10: layar sempit dan papan ketik', () => {
  it('dialog selebar layar di xs; kotak bergulir dapat difokus; teks panjang boleh dipatah', async () => {
    const p = await terbuka({ ...CONTOH_SIAP, peringatan: CONTOH_PERINGATAN });
    const dialog = renderDangkal(m.dialog.default, p.dialog()).render();
    assert.equal(dialog.props.PaperProps.sx.width.xs, 'calc(100% - 24px)');
    const layar = p.layar();
    const bergulir = cariSemua(layar, (el) => ['Lingkup materi dan tujuan pembelajaran', 'Batas nilai sekarang tiap kelas'].includes(el.props?.['aria-label']));
    assert.deepEqual(bergulir.map((el) => el.props.tabIndex), [0, 0]);
    const asli = cariSemua(barisTp(layar, '1.2'), (el) => el.props?.sx?.whiteSpace === 'pre-wrap')[0];
    assert.equal(asli.props.sx.overflowWrap, 'anywhere');
    assert.equal(asli.props.sx.minWidth, 0);
  });

  it('tombol pemicu tetap terpasang sesudah berhasil, juga bila tab tidak lagi memintanya (tujuan fokus kembali)', async () => {
    const p = await terbuka();
    p.periksa();
    terapkan(p).onClick();
    p.kiriman()[0].ok(CONTOH_BERHASIL);
    await tunggu();
    p.ubahProps({ tampil: false });
    assert.ok(p.tombol('Gunakan perangkat ajar'));
  });
});

describe('Kontrak final butir 6: AMBANG_TIDAK_TERSEDIA atas kiriman ulang', () => {
  it('diperiksa sesudah "sudah diterapkan": kiriman sebelumnya memang tidak tersimpan', async () => {
    const p = await terbuka();
    p.centang(AMBANG).onChange({ target: { checked: true } });
    p.periksa();
    terapkan(p).onClick();
    p.kiriman()[0].gagal(putus());
    await tunggu();
    tombolBernama(p.layar(), 'Kirim ulang').onClick();
    p.kiriman()[1].gagal(galat(422, 'AMBANG_TIDAK_TERSEDIA'));
    await tunggu();
    const teks = semuaTeks(p.layar());
    assert.doesNotMatch(teks, /Belum pasti/);
    assert.match(teks, /Batas nilai tidak tersedia di dokumen\. Belum ada yang diterapkan/);
  });
});
