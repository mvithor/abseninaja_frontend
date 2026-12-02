// Layar "Gunakan perangkat ajar" yang sungguhan dijalankan dengan hook tiruan (`renderDangkal`) dan axios tiruan yang
// jawabannya dikendalikan uji: kapan permintaan terkirim, berapa kali, dan jawaban mana yang dibuang.
import { before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon,
} from '../../../utils/ujiKomponen.js';
import {
  CONTOH_BADAN, CONTOH_BERHASIL, CONTOH_KEADAAN, CONTOH_SIAP,
} from './contohKontrak.js';
import {
  TIRUAN, galat, luaskan, semuaTeks, tombolBernama, tunggu,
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

beforeEach(() => { permintaan = []; globalThis.__permintaan = permintaan; });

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
    assert.match(teks, /Remedial bagian tertentu mulai 41/);
    assert.match(teks, /KKTP mulai 66/);
    assert.match(teks, /Pengayaan mulai 86/);
    assert.match(teks, /Bab 1 : Akhlak Terpuji \(contoh\)/);
    assert.match(teks, /1\.1/);
    assert.match(teks, /Peserta didik mampu menjelaskan contoh akhlak terpuji\./);
    assert.match(teks, /Nama mata pelajaran pada dokumen berbeda dari kelas ini/);
    assert.match(teks, /Menunggu validasi Waka/);
    assert.match(teks, /kktp-akidah-vii\.docx/);
    assert.match(teks, /1 lingkup materi, 1 tujuan pembelajaran/);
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
    assert.match(teks, /41 \/ 66 \/ 86/);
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
