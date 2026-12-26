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
      daftar: `${akar}/DaftarMapel.jsx`,
      rincian: `${akar}/RincianMapel.jsx`,
      cara: `${akar}/DialogCaraMembaca.jsx`,
    },
    {
      tiruan: {
        '(^|/)axiosInstance(\\.js)?$': 'export default { get: (...a) => globalThis.__klien.get(...a) };',
        'hooks/useDebouncedValue\\.js$': 'export default (nilai) => nilai;',
        'konteksToast\\.js$': 'export const KonteksToast = {}; export const useToast = () => () => {};',
      },
    },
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
  const awal = { semesterId: null, saring: '', q: '', status: '', halaman: 0 };

  it('halaman pertama tanpa saringan: hanya ringkasan, page, dan limit, tanpa sekolah_id', async () => {
    const klien = klienJawab(jawaban());
    await m.api.ambilCakupan(klien, awal);
    assert.deepEqual(klien.panggilan, [{ jalur: '/api/v1/waka-kurikulum/cakupan-tp', params: { ringkasan: 1, page: 1, limit: 50 } }]);
  });

  it('saringan dan halaman diteruskan; daftar TP memakai semester yang tampil dengan rinci=1', async () => {
    const klien = klienJawab(jawaban([offering({ pengampu: [pengampu({ tp: [] })] })]));
    await m.api.ambilCakupan(klien, { semesterId: 's-2', saring: 't:2', q: 'mat', status: 'sebagian', halaman: 2 });
    await m.api.ambilCakupan(klien, { ...awal, saring: 'k:31' });
    await m.api.ambilRincian(klien, { semesterId: 's-1', offeringId: 'o-1' });
    assert.deepEqual(klien.panggilan.map((p) => p.params), [
      { semester_id: 's-2', tingkat_id: 2, q: 'mat', status: 'sebagian', ringkasan: 1, page: 3, limit: 50 },
      { kelas_id: 31, ringkasan: 1, page: 1, limit: 50 },
      { semester_id: 's-1', offering_id: 'o-1', rinci: 1 },
    ]);
  });

  it('403 ditandai tanpa akses; 404 lama tanpa kode = layanan belum tersedia; jawaban asing ditolak', async () => {
    const ambil = (hasil) => m.api.ambilCakupan(klienJawab(hasil), awal).then(() => null, (e) => e.info);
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
  it('satu baris per pengampu dalam urutan server', () => {
    const dua = offering({ pengampu: [pengampu(), pengampu({ guru_id: 13, nama: 'Guru Lain' })] });
    assert.deepEqual(m.aturan.barisPengampu([dua]).map((b) => [b.kunci, b.mapel, b.kelas, b.pengampu.nama]), [
      ['o-1.12', 'Matematika', 'VIII A', 'Guru Contoh'], ['o-1.13', 'Matematika', 'VIII A', 'Guru Lain'],
    ]);
  });

  it('persentase tanpa penyebut atau tanpa data = tidak diketahui, bukan 0', () => {
    assert.equal(m.aturan.persen(1, 3), 33);
    assert.equal(m.aturan.persen(0, 4), 0);
    assert.equal(m.aturan.persen(0, 0), null);
    assert.equal(m.aturan.persen(undefined, undefined), null);
    assert.equal(m.aturan.angka(undefined), null);
  });

  it('riwayat TP: satu tanggal atau rentang', () => {
    assert.equal(m.aturan.rentangTp({ pertama: '2026-12-14', terakhir: '2026-12-14' }), '14 Des');
    assert.equal(m.aturan.rentangTp({ pertama: '2026-12-14', terakhir: '2026-12-21' }), '14 Des sampai 21 Des');
  });

  it('TP per bab; saringan belum dan sudah tidak mengubah hitungan bab', () => {
    const tp = [
      { id: 1, bab: 'A', jumlah_pertemuan: 2 }, { id: 2, bab: 'A', jumlah_pertemuan: 0 }, { id: 3, bab: 'B', jumlah_pertemuan: 1 },
    ];
    const ringkas = (saring) => m.aturan.kelompokBab(tp, saring).map((b) => [b.nama, b.ada, b.jumlah, b.tampil.map((t) => t.id)]);
    assert.deepEqual(ringkas('semua'), [['A', 1, 2, [1, 2]], ['B', 1, 1, [3]]]);
    assert.deepEqual(ringkas('belum'), [['A', 1, 2, [2]]]);
    assert.deepEqual(ringkas('sudah'), [['A', 1, 2, [1]], ['B', 1, 1, [3]]]);
  });

  it('teks tampil tanpa "Anda", "siswa", atau em dash', () => {
    const teks = [...m.aturan.CARA_MEMBACA.flat(), ...m.aturan.OPSI_STATUS.map((o) => o[1]), m.aturan.PESAN_LAD_MATI, m.aturan.PESAN_TANPA_SEMESTER];
    teks.forEach((t) => assert.doesNotMatch(t, /\bAnda\b|siswa|—/i));
  });
});

const semua = (pohon, nama) => cariSemua(pohon, (_el, n) => n === nama);
const satu = (pohon, nama) => semua(pohon, nama)[0];
const saringan = (pohon, id) => semua(pohon, 'Saringan').find((el) => el.props.id === id);
const RINGKASAN = {
  tp_tercatat: 2, tp_total: 4, jurnal_tanpa_tp: 1, belum_ada_tp_tercatat: 1, belum_ada_daftar_tp: 0,
};
const baru = (data = [offering()], meta = {}) => jawaban(data, { ringkasan: RINGKASAN, ...meta });

/** Isi halaman dengan `useQuery` tiruan; `jawab` dipilih menurut bagian kunci: semester, tingkat, kelas, daftar. */
function pasang({
  daftar = { data: baru() }, semester = {}, tingkat = {}, kelas = {}, fiturAktif = ['lad'],
} = {}) {
  const opsi = [];
  const navigasi = [];
  globalThis.__uji = {
    state: { user: { userId: 7, sekolahNama: 'SMP Contoh', fiturAktif } },
    navigate: (...a) => navigasi.push(a),
    useQuery: (o) => {
      opsi.push(o);
      const [akar, , jenis, bagian] = o.queryKey;
      if (akar === 'waka-cakupan-tp') return jenis === 'kelas' ? kelas : daftar;
      return (bagian ?? jenis) === 'semester' ? semester : tingkat;
    },
  };
  const r = renderDangkal(m.halaman.IsiCakupanTp, { userId: 7 });
  const terakhir = () => opsi.filter((o) => o.queryKey[2] === 'daftar').at(-1);
  r.render();
  return {
    r, opsi, navigasi, terakhir, pohon: r.render(),
  };
}
const galatKueri = (jenis, lain = {}) => ({
  isError: true, error: Object.assign(new Error('gagal'), { info: { jenis, pesan: 'gagal', ...lain } }), refetch: () => {},
});

describe('halaman Cakupan TP', () => {
  it('saringan diteruskan ke kueri dan mengembalikan halaman ke awal', () => {
    const h = pasang({
      daftar: { data: baru([offering()], { total: 120 }) },
      semester: { data: [{ id: 's-1', label: 'Ganjil', aktif: true }, { id: 's-0', label: 'Genap', aktif: false }] },
      tingkat: { data: [{ id: 2, nama: 'VIII' }] },
      kelas: { data: [{ id: 31, nama_kelas: 'VIII A' }] },
    });
    assert.equal(satu(h.pohon, 'PemilihSemester').props.value, 's-1');
    assert.deepEqual(saringan(h.pohon, 'cp-kelas').props.opsi.map((o) => [o.nilai, o.teks]), [
      ['', 'Semua kelas'], ['t:2', 'Tingkat VIII'], ['k:31', 'VIII A'],
    ]);
    const kunci = () => h.terakhir().queryKey.slice(3);
    const ke = () => satu(h.r.render(), 'DaftarMapel').props.onHalaman(1);
    ke();
    h.r.render();
    assert.deepEqual(kunci(), [null, '', '', '', 1]);
    satu(h.r.render(), 'PemilihSemester').props.onChange('s-0');
    h.r.render();
    assert.deepEqual(kunci(), ['s-0', '', '', '', 0]);
    ke();
    saringan(h.r.render(), 'cp-kelas').props.onPilih('t:2');
    h.r.render();
    assert.deepEqual(kunci(), ['s-0', 't:2', '', '', 0]);
    saringan(h.r.render(), 'cp-status').props.onPilih('sebagian');
    h.r.render();
    assert.deepEqual(kunci(), ['s-0', 't:2', '', 'sebagian', 0]);
    // Mencari dan mengetuk kartu angka mengosongkan saringan kelas.
    satu(h.r.render(), 'KolomCari').props.onUbah(' mat ');
    h.r.render();
    assert.deepEqual(kunci(), ['s-0', '', 'mat', 'sebagian', 0]);
    saringan(h.r.render(), 'cp-kelas').props.onPilih('k:31');
    satu(h.r.render(), 'Ringkasan').props.onSaring('belum_ada_daftar_tp');
    h.r.render();
    assert.deepEqual(kunci(), ['s-0', '', 'mat', 'belum_ada_daftar_tp', 0]);
    satu(h.r.render(), 'Ringkasan').props.onSaring('belum_ada_daftar_tp');
    h.r.render();
    assert.deepEqual(kunci(), ['s-0', '', 'mat', '', 0]);
  });

  it('server lama (tanpa ringkasan): hanya saringan tingkat, angka tidak diketahui', () => {
    const h = pasang({ daftar: { data: jawaban() }, tingkat: { data: [{ id: 2, nama: 'VIII' }] } });
    assert.equal(satu(h.pohon, 'KolomCari'), undefined);
    assert.equal(saringan(h.pohon, 'cp-status'), undefined);
    assert.deepEqual(saringan(h.pohon, 'cp-kelas').props.opsi.map((o) => o.teks), ['Semua tingkat', 'Tingkat VIII']);
    assert.equal(h.opsi.filter((o) => o.queryKey[2] === 'kelas').at(-1).enabled, false);
    const kartu = semua(renderDangkal(m.halaman.Ringkasan, { status: '', onSaring: () => {} }).render(), 'KartuAngka');
    assert.deepEqual(kartu.map((k) => [k.props.angka, k.props.onLihat]), [[null, undefined], [null, undefined], [null, undefined], [null, undefined]]);
  });

  it('jurnal tanpa TP menyebut jumlah pertemuan bila server mengirimnya', () => {
    const ket = (ringkasan) => semua(renderDangkal(m.halaman.Ringkasan, { ringkasan, status: '', onSaring: () => {} }).render(), 'KartuAngka')[1].props.keterangan;
    assert.equal(ket({ ...RINGKASAN, pertemuan_total: 1234 }), 'dari 1.234 pertemuan berjurnal');
    assert.equal(ket({ ...RINGKASAN, pertemuan_total: 0 }), 'dari 0 pertemuan berjurnal');
    assert.equal(ket(RINGKASAN), 'pertemuan berjurnal');
  });

  it('empat kartu dari ringkasan server', () => {
    const kartu = semua(renderDangkal(m.halaman.Ringkasan, { ringkasan: RINGKASAN, status: '', onSaring: () => {} }).render(), 'KartuAngka');
    assert.deepEqual(kartu.map((k) => [k.props.angka, k.props.keterangan]), [
      ['50%', '2 dari 4 TP'], ['1', 'pertemuan berjurnal'], [1, 'mapel per kelas'], [0, 'daftar TP belum disusun'],
    ]);
  });

  it('daftar lama hanya ditahan untuk akun, semester, dan kelas yang sama', () => {
    const { placeholderData } = pasang().terakhir();
    const lama = baru();
    const kunci = (userId, semester, saring) => ({ queryKey: ['waka-cakupan-tp', userId, 'daftar', semester, saring, 'x', '', 1] });
    assert.equal(placeholderData(lama, kunci(7, null, '')), lama);
    assert.equal(placeholderData(lama, kunci(8, null, '')), undefined);
    assert.equal(placeholderData(lama, kunci(7, 's-0', '')), undefined);
    assert.equal(placeholderData(lama, kunci(7, null, 't:2')), undefined);
  });

  it('memuat, galat dengan coba lagi, kosong, tidak cocok, dan tanpa semester', () => {
    assert.ok(satu(pasang({ daftar: {} }).pohon, 'KeadaanMuat'));
    let diulang = 0;
    const gagal = pasang({ daftar: { ...galatKueri('galat_server', { bisaCobaLagi: true }), refetch: () => { diulang += 1; } } });
    satu(gagal.pohon, 'KeadaanGagal').props.onUlang();
    assert.equal(diulang, 1);
    assert.equal(satu(gagal.pohon, 'DaftarMapel'), undefined);
    const kosong = pasang({ daftar: { data: baru([]) } });
    assert.equal(satu(kosong.pohon, 'KeadaanKosong').props.judul, 'Belum ada mapel kelas dengan pengampu');
    saringan(kosong.pohon, 'cp-status').props.onPilih('lengkap');
    assert.equal(satu(kosong.r.render(), 'KeadaanKosong').props.judul, 'Tidak ada yang cocok');
    const tanpa = pasang({ daftar: { data: baru([], { semester: null }) } }).pohon;
    assert.equal(satu(tanpa, 'KeadaanKosong').props.judul, m.aturan.PESAN_TANPA_SEMESTER);
    assert.equal(satu(tanpa, 'Ringkasan'), undefined);
  });

  it('403 mengalihkan ke halaman terlarang', () => {
    const h = pasang({ daftar: galatKueri('akses_ditolak', { tanpaAkses: true }) });
    assert.deepEqual(h.navigasi.at(-1), ['/forbidden', { replace: true }]);
  });

  it('fitur LAD mati dijelaskan; tidak bila fitur menyala atau sudah ada TP', () => {
    const tanpaTp = { data: baru([offering({ pengampu: [pengampu({ jumlah_tp: 0, tercakup: 0, persentase: null })] })]) };
    const ada = (opsi) => teksPohon(pasang(opsi).pohon).includes(m.aturan.PESAN_LAD_MATI);
    assert.equal(ada({ daftar: tanpaTp, fiturAktif: [] }), true);
    assert.equal(ada({ daftar: tanpaTp }), false);
    assert.equal(ada({ fiturAktif: [] }), false);
  });

  it('semester tidak aktif diberi keterangan', () => {
    const lalu = { data: baru([offering()], { semester: { ...SEMESTER, is_aktif: false } }) };
    assert.match(teksPohon(pasang({ daftar: lalu }).pohon), /Bukan semester aktif/);
    assert.doesNotMatch(teksPohon(pasang().pohon), /Bukan semester aktif/);
  });

  it('rincian memakai baris terpilih dan semester yang sedang tampil', () => {
    const dua = offering({ offering_id: 'o-2', mapel: { id: 8, nama: 'IPA' } });
    const h = pasang({ daftar: { data: baru([offering(), dua]) } });
    assert.equal(satu(h.pohon, 'RincianMapel').props.baris.offeringId, 'o-1');
    satu(h.pohon, 'DaftarMapel').props.onPilih('o-2.12');
    let pohon = h.r.render();
    const rinci = satu(pohon, 'RincianMapel');
    assert.equal(rinci.props.semesterId, 's-1');
    assert.equal(rinci.props.baris.offeringId, 'o-2');
    assert.ok(cariSemua(pohon, (el) => el.props.className === 'kt cp-c buka').length);
    rinci.props.onKembali();
    pohon = h.r.render();
    assert.ok(cariSemua(pohon, (el) => el.props.className === 'kt cp-c').length);
  });

  it('akun berganti memasang ulang isi (key akun)', () => {
    globalThis.__uji = { state: { user: { userId: 7 } } };
    assert.equal(satu(renderDangkal(m.halaman.default).render(), 'IsiCakupanTp').key, '7');
  });

  it('jumlah kueri tetap berapa pun jumlah baris', () => {
    const banyak = Array.from({ length: 50 }, (_, i) => offering({ offering_id: `o-${i}` }));
    const h = pasang({ daftar: { data: baru(banyak) } });
    const kunci = new Set(h.opsi.map((o) => JSON.stringify(o.queryKey)));
    assert.equal(kunci.size, 4);
    assert.equal(satu(h.pohon, 'DaftarMapel').props.baris.length, 50);
  });
});

describe('daftar dan rincian', () => {
  it('batang hanya untuk yang punya daftar TP; halaman hanya bila lebih dari satu', () => {
    const baris = m.aturan.barisPengampu([offering(), offering({ offering_id: 'o-2', pengampu: [pengampu({ jumlah_tp: 0 })] })]);
    const pohon = (total) => renderDangkal(m.daftar.default, {
      baris, total, halaman: 0, perHalaman: 50, onPilih: () => {}, onHalaman: () => {},
    }).render();
    assert.equal(semua(pohon(2), 'Batang').length, 1);
    assert.equal(satu(pohon(72), 'KakiHalaman').props.perHalaman, 50);
    assert.equal(satu(pohon(72), 'KakiHalaman').props.total, 72);
    assert.equal(semua(pohon(2), 'h3').length, 1);
  });

  const tp = [{
    id: 40, bab: 'Aljabar', kode: 'TP1', rumusan: 'Rumusan contoh', jumlah_pertemuan: 0, pertama: null, terakhir: null,
  }];
  const rincian = (lain) => {
    const opsi = [];
    const butir = offering({ pengampu: [pengampu({ tp })] });
    globalThis.__klien = klienJawab(jawaban([butir]));
    globalThis.__uji = { useQuery: (o) => { opsi.push(o); return { data: butir }; }, navigate: () => {} };
    const [baris] = m.aturan.barisPengampu([offering({ pengampu: [pengampu(lain)] })]);
    const pohon = renderDangkal(m.rincian.default, {
      baris, userId: 7, semesterId: 's-1', onKembali: () => {},
    }).render();
    return { opsi, pohon };
  };

  it('satu kueri untuk mapel kelas yang dipilih, dengan tiap TP tampil', async () => {
    const { opsi, pohon } = rincian();
    const daftar = satu(pohon, 'DaftarTp');
    assert.equal(daftar.props.tp, tp);
    assert.ok(cariSemua(renderDangkal(m.rincian.DaftarTp, { tp }).render(), (el) => teksPohon(el) === 'Rumusan contoh').length);
    assert.equal(new Set(opsi.map((o) => JSON.stringify(o.queryKey))).size, 1);
    await opsi[0].queryFn({});
    assert.equal(globalThis.__klien.panggilan.length, 1);
  });

  it('tanpa daftar TP: tidak ada permintaan dan bukan 0 persen', () => {
    const { opsi, pohon } = rincian({ jumlah_tp: 0, tercakup: 0, persentase: null });
    assert.equal(opsi[0].enabled, false);
    assert.equal(satu(pohon, 'DaftarTp'), undefined);
    assert.equal(satu(pohon, 'KeadaanKosong').props.judul, 'Belum ada TP');
    assert.doesNotMatch(teksPohon(pohon), /0%/);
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
