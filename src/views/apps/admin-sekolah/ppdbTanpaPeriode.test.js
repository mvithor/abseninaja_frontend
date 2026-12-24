// PPDB pada sekolah tanpa periode: Ringkasan dan Penempatan peserta menampilkan keadaan kosong, bukan galat
// merah atau "Memuat sesi..." selama permintaan diulang. Galat lain tetap tampil sebagai galat.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';

let m;
before(async () => {
  m = await muatModulUji(
    {
      ringkasan: 'src/views/apps/admin-sekolah/ppdb/ppdb-overview/PpdbOverviewDashboard.jsx',
      peserta: 'src/views/apps/admin-sekolah/ppdb/ppdb-peserta-tes/PpdbPesertaTesList.jsx',
      tabel: 'src/apps/admin-sekolah/ppdb/ppdb-peserta-tes/PpdbPesertaTesTable.jsx',
    },
    { tiruan: { 'utils/axiosInstance$': 'export default { get: (...a) => globalThis.__uji.get(...a), put() {}, post() {}, delete() {} };' } },
  );
});

const galat = (status, msg) => Object.assign(new Error(msg), { response: { status, data: { msg } } });
const TANPA_PERIODE = () => galat(404, 'PPDB Period tidak ditemukan');
const TANPA_PERIODE_BUKA = () => galat(409, 'Tidak ada PPDB Period aktif (status OPEN) untuk sekolah ini');

// Merender halaman, menjalankan tiap queryFn satu kali (tanpa pengulangan), lalu merender ulang dengan hasilnya.
const pasang = async (Halaman, jawab, { params = '' } = {}) => {
  const hasil = new Map();
  const opsi = new Map();
  globalThis.__uji = {
    queryClient: { invalidateQueries: async () => {} },
    searchParams: [new URLSearchParams(params), () => {}],
    get: async (url) => {
      const j = jawab(url);
      if (j instanceof Error) throw j;
      return { data: j };
    },
    useQuery: (o) => {
      const k = JSON.stringify(o.queryKey);
      opsi.set(k, o);
      return hasil.get(k) ?? { data: undefined, isLoading: o.enabled !== false, isError: false, error: null };
    },
    useMutation: () => ({ mutate: () => {}, isPending: false, error: null }),
  };
  const r = renderDangkal(Halaman);
  for (const [k, o] of opsi) {
    if (o.enabled === false) continue;
    try {
      hasil.set(k, { data: await o.queryFn(), isLoading: false, isError: false, error: null });
    } catch (e) {
      hasil.set(k, { data: undefined, isLoading: false, isError: true, error: e });
    }
  }
  return { pohon: r.render(), opsi: [...opsi.values()] };
};

const galatTampil = (pohon) => cariSemua(pohon, (el, n) => n === 'Alerts' && el.props.error).map((el) => el.props.error);

describe('Ringkasan PPDB tanpa periode', () => {
  it('menampilkan keadaan kosong dengan tautan ke Periode, tanpa galat dan tanpa angka nol', async () => {
    const { pohon } = await pasang(m.ringkasan.default, TANPA_PERIODE);
    assert.deepEqual(galatTampil(pohon), []);
    const kosong = cariNama(pohon, 'KeadaanKosong');
    assert.equal(kosong?.props.title, 'Belum ada periode PPDB yang berjalan');
    assert.equal(cariNama(kosong.props.children, 'Link')?.props.to, '/dashboard/admin-sekolah/ppdb-period');
    assert.equal(cariNama(pohon, 'PpdbOverviewKpiCards'), null);
    assert.equal(cariNama(pohon, 'PpdbOverviewQueueTable'), null);
  });

  it('galat server tetap tampil sebagai galat', async () => {
    const { pohon } = await pasang(m.ringkasan.default, () => galat(500, 'Internal Server Error'));
    assert.deepEqual(galatTampil(pohon), ['Internal Server Error']);
    assert.equal(cariNama(pohon, 'KeadaanKosong'), null);
  });

  it('satu permintaan gagal lain di samping tanpa periode tetap tampil sebagai galat', async () => {
    const { pohon } = await pasang(m.ringkasan.default,
      (url) => (url.includes('/queue') ? galat(500, 'Internal Server Error') : TANPA_PERIODE()));
    assert.deepEqual(galatTampil(pohon), ['Internal Server Error']);
    assert.equal(cariNama(pohon, 'KeadaanKosong'), null);
  });

  it('periode pada alamat yang tidak ada tetap galat', async () => {
    const { pohon } = await pasang(m.ringkasan.default,
      () => galat(404, 'PPDB Period tidak ditemukan untuk sekolah ini'), { params: 'ppdb_period_id=lain' });
    assert.deepEqual(galatTampil(pohon), ['PPDB Period tidak ditemukan untuk sekolah ini']);
    assert.equal(cariNama(pohon, 'KeadaanKosong'), null);
  });

  it('404 tanpa pesan itu (misalnya rute tidak ada) tetap galat', async () => {
    const { pohon } = await pasang(m.ringkasan.default, () => galat(404, 'Not Found'));
    assert.deepEqual(galatTampil(pohon), ['Not Found']);
  });
});

const jawabPeserta = (dropdown) => (url) => (url.includes('/dropdown/ppdb-test-session-participants')
  ? dropdown()
  : { data: [], meta: { total: 0 } });

const pilihanKosong = (pohon) => {
  const isian = cariSemua(pohon, (el) => el.props.id === 'ppdb_test_session_id' && el.props.onChange)[0];
  const butir = cariSemua(isian.props.children, (el) => el.props.value === '')[0];
  return { isian, teks: teksPohon(butir) };
};

describe('Penempatan peserta tes tanpa periode yang dibuka', () => {
  it('isian menyebut keadaannya, tanpa galat, dan tidak menunggu pengulangan', async () => {
    const { pohon, opsi } = await pasang(m.peserta.default, jawabPeserta(TANPA_PERIODE_BUKA));
    assert.deepEqual(galatTampil(pohon), []);
    const { isian, teks } = pilihanKosong(pohon);
    assert.equal(teks, 'Belum ada periode PPDB yang dibuka');
    assert.equal(isian.props.disabled, true);
    assert.equal(cariSemua(pohon, (el, n) => n === 'Link' && el.props.to === '/dashboard/admin-sekolah/ppdb-period').length, 1);
    assert.equal(cariNama(pohon, 'PpdbPesertaTesTable').props.tanpaPeriodeBuka, true);
    assert.equal(cariSemua(pohon, (el) => el.type === 'b' && el.props.children === 'Tambah Peserta').length, 0);

    // Keadaan kosong tidak ditahan selama waktu segar: periode yang baru dibuka terbaca saat halaman dibuka lagi.
    const dropdown = opsi.find((o) => o.queryKey[0] === 'ppdb-test-sessions-dropdown');
    const data = await dropdown.queryFn();
    assert.equal(dropdown.staleTime({ state: { data } }), 0);
    assert.equal(dropdown.staleTime({ state: { data: { data: [] } } }), 60 * 1000);
  });

  it('galat lain (409 berbeda atau 500) tetap tampil sebagai galat', async () => {
    for (const g of [galat(409, 'Status PPDB Period tidak dikenali'), galat(500, 'Internal Server Error')]) {
      const { pohon } = await pasang(m.peserta.default, jawabPeserta(() => g));
      assert.deepEqual(galatTampil(pohon), [g.message]);
      assert.equal(pilihanKosong(pohon).teks, 'Semua Sesi Tes');
    }
  });

  it('periode terbuka: isian seperti semula', async () => {
    const { pohon } = await pasang(m.peserta.default,
      jawabPeserta(() => ({ resolved_period: { id: 'p', nama: 'PPDB 2027', status: 'OPEN' }, data: [] })));
    const { isian, teks } = pilihanKosong(pohon);
    assert.equal(teks, 'Semua Sesi Tes');
    assert.equal(isian.props.disabled, false);
    assert.equal(cariNama(pohon, 'PpdbPesertaTesTable').props.tanpaPeriodeBuka, false);
  });

  it('tabel kosong tidak menyuruh memilih sesi yang belum bisa dipilih', () => {
    globalThis.__uji = {};
    const isiKosong = (props) => {
      const pohon = renderDangkal(m.tabel.default, {
        participantList: [], page: 0, rowsPerPage: 10, totalCount: 0, handleChangePage() {}, handleChangeRowsPerPage() {},
        handleView() {}, onAction() {}, ...props,
      }).render();
      const kosong = cariNama(pohon, 'EmptyState');
      return teksPohon(renderDangkal(kosong.type, kosong.props).render());
    };
    assert.match(isiKosong({ tanpaPeriodeBuka: true }), /Belum ada peserta tes.*setelah periode PPDB dibuka/);
    assert.match(isiKosong({ tanpaPeriodeBuka: false }), /Pilih sesi tes dulu/);
  });
});
