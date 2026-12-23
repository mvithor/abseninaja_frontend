// Cakupan TP Waka: parameter permintaan, klasifikasi jawaban, teks angka, sambungan halaman (kueri, saringan, keadaan),
// dan pendaftaran rute serta menu. Komponen anak tidak dijalankan.
import {
  before, describe, it,
} from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';

let m;
before(async () => {
  const akar = 'src/apps/waka-kurikulum/cakupan-tp';
  m = await muatModulUji(
    {
      api: `${akar}/apiCakupanTp.js`,
      aturan: `${akar}/aturanCakupanTp.js`,
      halaman: `${akar}/HalamanCakupanTp.jsx`,
      kartu: `${akar}/KartuCakupan.jsx`,
      dialog: `${akar}/DialogRincianTp.jsx`,
    },
    { tiruan: { '(^|/)axiosInstance(\\.js)?$': 'export default { get: (...a) => globalThis.__klien.get(...a) };' } },
  );
});

const pengampu = (lain = {}) => ({
  guru_id: 12, nama: 'Guru Contoh', jumlah_tp: 4, tercakup: 2, jurnal_tanpa_tp: 1, pertemuan_total: 6, persentase: 50, ...lain,
});
const offering = (lain = {}) => ({
  offering_id: 'o-1', mapel: { id: 7, nama: 'Matematika' }, kelas: { id: 31, nama: 'VIII A' }, pengampu: [pengampu()], ...lain,
});
const SEMESTER = { id: 's-1', semester: 'ganjil', tahun_ajaran: '2026/2027', is_aktif: true };
const jawaban = (data = [offering()], meta = {}) => ({ meta: { semester: SEMESTER, page: 1, limit: 20, total: data.length, ...meta }, data });

const klienJawab = (hasil) => {
  const panggilan = [];
  return {
    panggilan,
    get: async (jalur, o) => {
      panggilan.push({ jalur, params: o?.params });
      if (hasil instanceof Error) throw hasil;
      return { data: hasil };
    },
  };
};
const galatHttp = (status, data) => Object.assign(new Error('http'), { response: { status, data, headers: {} } });

describe('apiCakupanTp', () => {
  it('halaman pertama tanpa saringan: hanya page dan limit, tanpa sekolah_id', async () => {
    const klien = klienJawab(jawaban());
    await m.api.ambilCakupan(klien, { semesterId: null, tingkatId: null, halaman: 0 });
    assert.deepEqual(klien.panggilan, [{ jalur: '/api/v1/waka-kurikulum/cakupan-tp', params: { page: 1, limit: 20 } }]);
  });

  it('saringan dan halaman diteruskan; daftar TP memakai semester yang tampil dengan rinci=1', async () => {
    const klien = klienJawab(jawaban([offering({ pengampu: [pengampu({ tp: [] })] })]));
    await m.api.ambilCakupan(klien, { semesterId: 's-2', tingkatId: 2, halaman: 2 });
    await m.api.ambilRincian(klien, { semesterId: 's-1', offeringId: 'o-1' });
    assert.deepEqual(klien.panggilan.map((p) => p.params), [
      { semester_id: 's-2', tingkat_id: 2, page: 3, limit: 20 },
      { semester_id: 's-1', offering_id: 'o-1', rinci: 1 },
    ]);
  });

  it('403 ditandai tanpa akses; 404 lama tanpa kode = layanan belum tersedia; jawaban asing ditolak', async () => {
    const ambil = (hasil) => m.api.ambilCakupan(klienJawab(hasil), { halaman: 0 }).then(() => null, (e) => e.info);
    assert.equal((await ambil(galatHttp(403, { msg: 'x' }))).tanpaAkses, true);
    assert.equal((await ambil(galatHttp(404, {}))).jenis, 'belum_tersedia');
    assert.equal((await ambil(galatHttp(404, { msg: 'Data tidak ditemukan', kode: 'TIDAK_DITEMUKAN' }))).jenis, 'tidak_ditemukan');
    assert.equal((await ambil(galatHttp(500, { msg: 'Internal Server Error' }))).bisaCobaLagi, true);
    assert.equal((await ambil({ data: [] })).jenis, 'bentuk_asing');
  });

  it('daftar TP: 404 memakai kalimatnya sendiri; jawaban tanpa tp ditolak', async () => {
    const rinci = (hasil) => m.api.ambilRincian(klienJawab(hasil), { semesterId: 's-1', offeringId: 'o-1' });
    await assert.rejects(rinci(galatHttp(404, { kode: 'TIDAK_DITEMUKAN' })), { message: m.api.PESAN_RINCIAN_TIDAK_ADA });
    await assert.rejects(rinci(jawaban()), (e) => e.info.jenis === 'bentuk_asing');
    await assert.rejects(rinci(jawaban([])), (e) => e.info.jenis === 'bentuk_asing');
  });
});

describe('aturanCakupanTp', () => {
  it('persentase dari server apa adanya; tanpa TP bukan 0%', () => {
    assert.equal(m.aturan.teksTercakup(pengampu({ persentase: 33, tercakup: 1, jumlah_tp: 3 })), '1 dari 3 (33%)');
    assert.equal(m.aturan.teksTercakup(pengampu({ tercakup: 0, persentase: 0 })), '0 dari 4 (0%)');
    assert.equal(m.aturan.teksTercakup(pengampu({ jumlah_tp: 0, tercakup: 0, persentase: null })), 'Belum ada TP');
  });

  it('riwayat TP: belum ada, satu tanggal, atau rentang', () => {
    assert.equal(m.aturan.teksPertemuanTp({ jumlah_pertemuan: 0, pertama: null, terakhir: null }), 'Belum ada di jurnal');
    assert.match(m.aturan.teksPertemuanTp({ jumlah_pertemuan: 1, pertama: '2026-12-14', terakhir: '2026-12-14' }), /^1 pertemuan, 14 \S+ 2026$/);
    assert.match(m.aturan.teksPertemuanTp({ jumlah_pertemuan: 2, pertama: '2026-12-14', terakhir: '2026-12-21' }), /^2 pertemuan, 14 .+ sampai 21 /);
  });

  it('teks tampil tanpa "Anda", "siswa", atau em dash', () => {
    const teks = [...m.aturan.CARA_MEMBACA, m.aturan.PESAN_LAD_MATI, m.aturan.PESAN_KOSONG, m.aturan.PESAN_TANPA_SEMESTER];
    teks.forEach((t) => assert.doesNotMatch(t, /\bAnda\b|siswa|—/i));
  });
});

const semua = (pohon, nama) => cariSemua(pohon, (_el, n) => n === nama);
const denganId = (pohon, id) => cariSemua(pohon, (el) => el.props?.id === id)[0];

/** Isi halaman dengan `useQuery` tiruan; `jawab` dipilih menurut bagian kunci: semester, tingkat, daftar. */
function pasang({
  daftar = { data: jawaban() }, semester = {}, tingkat = {}, fiturAktif = ['lad'],
} = {}) {
  const opsi = [];
  const navigasi = [];
  globalThis.__uji = {
    state: { user: { userId: 7, sekolahNama: 'SMP Contoh', fiturAktif } },
    navigate: (...a) => navigasi.push(a),
    useQuery: (o) => {
      opsi.push(o);
      const [akar, , jenis, bagian] = o.queryKey;
      if (akar === 'waka-cakupan-tp') return daftar;
      return (bagian ?? jenis) === 'semester' ? semester : tingkat;
    },
  };
  const r = renderDangkal(m.halaman.IsiCakupanTp, { userId: 7 });
  const terakhir = () => opsi.filter((o) => o.queryKey[2] === 'daftar').at(-1);
  return {
    r, opsi, navigasi, terakhir, pohon: r.render(),
  };
}
const teksAlert = (pohon) => semua(pohon, 'Alert').map(teksPohon);
const galatKueri = (jenis, lain = {}) => ({
  isError: true, error: Object.assign(new Error('gagal'), { info: { jenis, pesan: 'gagal', ...lain } }), refetch: () => {},
});

describe('halaman Cakupan TP', () => {
  it('saringan diteruskan ke kueri dan mengembalikan halaman ke awal', () => {
    const h = pasang({
      daftar: { data: jawaban([offering()], { total: 41 }) },
      semester: { data: [{ id: 's-1', label: 'Ganjil', aktif: true }, { id: 's-0', label: 'Genap', aktif: false }] },
    });
    assert.equal(denganId(h.pohon, 'semester-cakupan').props.value, 's-1');
    semua(h.pohon, 'TablePagination')[0].props.onPageChange(null, 1);
    let pohon = h.r.render();
    assert.deepEqual(h.terakhir().queryKey, ['waka-cakupan-tp', 7, 'daftar', null, null, 1]);
    denganId(pohon, 'semester-cakupan').props.onChange({ target: { value: 's-0' } });
    pohon = h.r.render();
    assert.deepEqual(h.terakhir().queryKey, ['waka-cakupan-tp', 7, 'daftar', 's-0', null, 0]);
    denganId(pohon, 'tingkat-cakupan').props.onChange({ target: { value: 2 } });
    h.r.render();
    assert.deepEqual(h.terakhir().queryKey, ['waka-cakupan-tp', 7, 'daftar', 's-0', 2, 0]);
  });

  it('daftar lama hanya ditahan untuk akun, semester, dan tingkat yang sama', () => {
    const { placeholderData } = pasang().terakhir();
    const lama = jawaban();
    assert.equal(placeholderData(lama, { queryKey: ['waka-cakupan-tp', 7, 'daftar', null, null, 1] }), lama);
    assert.equal(placeholderData(lama, { queryKey: ['waka-cakupan-tp', 8, 'daftar', null, null, 0] }), undefined);
    assert.equal(placeholderData(lama, { queryKey: ['waka-cakupan-tp', 7, 'daftar', 's-0', null, 0] }), undefined);
    assert.equal(placeholderData(lama, { queryKey: ['waka-cakupan-tp', 7, 'daftar', null, 2, 0] }), undefined);
  });

  it('memuat, galat dengan coba lagi, kosong, dan tanpa semester', () => {
    assert.equal(semua(pasang({ daftar: {} }).pohon, 'Skeleton').length, 1);
    let diulang = 0;
    const gagal = pasang({ daftar: { ...galatKueri('galat_server', { bisaCobaLagi: true }), refetch: () => { diulang += 1; } } });
    semua(gagal.pohon, 'GalatKartu')[0].props.onUlang();
    assert.equal(diulang, 1);
    assert.equal(semua(gagal.pohon, 'KartuCakupan').length, 0);
    assert.ok(teksAlert(pasang({ daftar: { data: jawaban([]) } }).pohon).includes(m.aturan.PESAN_KOSONG));
    const tanpa = teksAlert(pasang({ daftar: { data: jawaban([], { semester: null }) } }).pohon);
    assert.deepEqual(tanpa, [m.aturan.PESAN_TANPA_SEMESTER]);
  });

  it('403 mengalihkan ke halaman terlarang', () => {
    const h = pasang({ daftar: galatKueri('akses_ditolak', { tanpaAkses: true }) });
    assert.deepEqual(h.navigasi.at(-1), ['/forbidden', { replace: true }]);
  });

  it('fitur LAD mati dijelaskan; tidak bila fitur menyala atau sudah ada TP', () => {
    const tanpaTp = { data: jawaban([offering({ pengampu: [pengampu({ jumlah_tp: 0, tercakup: 0, persentase: null })] })]) };
    assert.ok(teksAlert(pasang({ daftar: tanpaTp, fiturAktif: [] }).pohon).includes(m.aturan.PESAN_LAD_MATI));
    assert.ok(!teksAlert(pasang({ daftar: tanpaTp }).pohon).includes(m.aturan.PESAN_LAD_MATI));
    assert.ok(!teksAlert(pasang({ fiturAktif: [] }).pohon).includes(m.aturan.PESAN_LAD_MATI));
  });

  it('daftar TP dipasang hanya sesudah diminta, dengan semester yang sedang tampil', () => {
    const h = pasang();
    assert.equal(semua(h.pohon, 'DialogRincianTp').length, 0);
    semua(h.pohon, 'KartuCakupan')[0].props.onLihatTp(offering());
    const dialog = semua(h.r.render(), 'DialogRincianTp')[0];
    assert.equal(dialog.props.semesterId, 's-1');
    assert.equal(dialog.props.offering.offering_id, 'o-1');
    dialog.props.onTutup();
    assert.equal(semua(h.r.render(), 'DialogRincianTp').length, 0);
  });

  it('akun berganti memasang ulang isi (key akun)', () => {
    globalThis.__uji = { state: { user: { userId: 7 } } };
    assert.equal(semua(renderDangkal(m.halaman.default).render(), 'IsiCakupanTp')[0].key, '7');
  });

  it('jumlah kueri tetap berapa pun jumlah baris', () => {
    const banyak = Array.from({ length: 20 }, (_, i) => offering({ offering_id: `o-${i}` }));
    const h = pasang({ daftar: { data: jawaban(banyak) } });
    const kunci = new Set(h.opsi.map((o) => JSON.stringify(o.queryKey)));
    assert.equal(kunci.size, 3);
    assert.equal(semua(h.pohon, 'KartuCakupan').length, 20);
  });
});

describe('kartu dan daftar TP', () => {
  it('"Lihat TP" hanya bila ada TP; batang persentase tidak ada tanpa TP', () => {
    const tombol = (o) => semua(renderDangkal(m.kartu.default, { offering: o, onLihatTp: () => {} }).render(), 'Button').length;
    assert.equal(tombol(offering()), 1);
    assert.equal(tombol(offering({ pengampu: [pengampu({ jumlah_tp: 0, persentase: null })] })), 0);
  });

  it('satu kueri untuk mapel kelas yang dibuka, dengan tiap TP tampil', async () => {
    const tp = [{
      id: 40, bab: 'Aljabar', kode: 'TP1', rumusan: 'Rumusan contoh', jumlah_pertemuan: 0, pertama: null, terakhir: null,
    }];
    const opsi = [];
    const butir = offering({ pengampu: [pengampu({ tp })] });
    globalThis.__klien = klienJawab(jawaban([butir]));
    globalThis.__uji = { useQuery: (o) => { opsi.push(o); return { data: butir }; }, navigate: () => {} };
    const pohon = renderDangkal(m.dialog.default, {
      userId: 7, semesterId: 's-1', offering: offering(), onTutup: () => {},
    }).render();
    assert.ok(cariSemua(pohon, (el) => teksPohon(el) === 'Rumusan contoh').length);
    assert.equal(new Set(opsi.map((o) => JSON.stringify(o.queryKey))).size, 1);
    await opsi[0].queryFn({});
    assert.equal(globalThis.__klien.panggilan.length, 1);
  });
});

describe('pendaftaran', () => {
  const baca = (jalur) => readFileSync(new URL(jalur, import.meta.url), 'utf8');

  it('rute berada di bawah pagar portal Waka', () => {
    const router = baca('../../../routes/Router.jsx');
    const blok = router.slice(router.indexOf("path: 'dashboard/waka-kurikulum',"), router.indexOf("path: 'dashboard/guru-bk',"));
    assert.match(blok, /requirePortal="waka-kurikulum"/);
    assert.match(blok, /path: 'cakupan-tp', element: <WakaCakupanTp \/>/);
  });

  it('menu Waka memuat Cakupan TP sesudah Perangkat Ajar', () => {
    const menu = baca('../../../layouts/full/vertical/sidebar/MenuItemsWakaKurikulum.jsx');
    assert.ok(menu.indexOf("'Cakupan TP'") > menu.indexOf("'Perangkat Ajar'"));
    assert.ok(menu.indexOf("'Cakupan TP'") < menu.indexOf("'Laporan Kalender'"));
    assert.match(menu, /href: '\/dashboard\/waka-kurikulum\/cakupan-tp'/);
  });
});
