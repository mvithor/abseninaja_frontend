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
      tambah: 'src/apps/admin-sekolah/ppdb/ppdb-peserta-tes/PpdbPesertaTesForm.jsx',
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
  return { pohon: r.render(), opsi: [...opsi.values()], render: r.render };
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

  it('sesi dari alamat tidak dikunci: isian tetap bisa diganti', async () => {
    const { pohon } = await pasang(m.peserta.default, jawabPeserta(TANPA_PERIODE_BUKA),
      { params: 'ppdb_test_session_id=s-1' });
    const { isian, teks } = pilihanKosong(pohon);
    assert.equal(isian.props.disabled, false);
    assert.equal(teks, 'Semua Sesi Tes');
    assert.equal(cariSemua(isian.props.children, (el) => el.props.value === 's-1').length, 1);
    assert.equal(tautanPeriode(pohon).length, 0);
    assert.deepEqual(galatTampil(pohon), []);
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

  // Di layar sempit tabel digeser mendatar; pesannya harus tetap selebar bagian yang tampak.
  it('pesan tabel selebar wadah yang tampak, bukan selebar tabel', () => {
    globalThis.__uji = {};
    for (const keadaan of [{}, { isError: true }, { isLoading: true }]) {
      const pohon = renderDangkal(m.tabel.default, {
        participantList: [], page: 0, rowsPerPage: 10, totalCount: 0, handleChangePage() {}, handleChangeRowsPerPage() {},
        handleView() {}, onAction() {}, ...keadaan,
      }).render();
      assert.equal(cariSemua(pohon, (_e, n) => n === 'TableContainer')[0].props.sx?.containerType, 'inline-size');
      const sel = cariSemua(pohon, (el, n) => n === 'TableCell' && el.props.colSpan === 10)[0];
      const anak = sel.props.children;
      const isi = anak.type.name === 'EmptyState' ? renderDangkal(anak.type, anak.props).render() : anak;
      assert.equal(isi.props.sx?.position, 'sticky');
      assert.equal(isi.props.sx.width, 'calc(100cqw - 32px)');
      assert.equal(sel.props.sx.px, 2);
      assert.equal(isi.props.sx.left, 16);
    }
  });

  it('penanda filter tidak menampilkan ID mentah untuk sesi atau ruang di luar daftar', async () => {
    const { pohon } = await pasang(m.peserta.default, jawabPeserta(TANPA_PERIODE_BUKA),
      { params: 'ppdb_test_session_id=0000-s&ppdb_test_session_room_id=0000-r' });
    const label = cariSemua(pohon, (el, n) => n === 'Chip' && el.props.onDelete).map((el) => el.props.label);
    assert.deepEqual(label, ['Session: Sesi dari tautan', 'Room: Ruang dari tautan']);
  });

  it('sesi dari alamat tidak disebut "Sesi dari tautan" selagi daftar sesi masih dimuat', () => {
    globalThis.__uji = {
      queryClient: { invalidateQueries: async () => {} },
      searchParams: [new URLSearchParams('ppdb_test_session_id=s-1'), () => {}],
      useQuery: (o) => ({ data: undefined, isLoading: o.enabled !== false, isError: false, error: null }),
      useMutation: () => ({ mutate: () => {}, isPending: false, error: null }),
    };
    const pohon = renderDangkal(m.peserta.default).render();
    const { isian } = pilihanKosong(pohon);
    // Nilai terpilih tetap punya butir, sehingga isian tidak kosong selagi menunggu.
    assert.deepEqual(cariSemua(isian.props.children, (el) => el.props.value === 's-1').map(teksPohon), ['Memuat sesi...']);
    const label = cariSemua(pohon, (el, n) => n === 'Chip' && el.props.onDelete).map((el) => el.props.label);
    assert.deepEqual(label, ['Session: Memuat sesi...']);
  });

  it('sesudah daftar dimuat, sesi dari alamat tampil dengan judulnya atau sebagai sesi dari tautan', async () => {
    for (const [data, butir, penanda] of [
      [[{ id: 's-1', title: 'Tes Akademik' }], /^Tes Akademik/, 'Session: Tes Akademik'],
      [[], /^Sesi dari tautan$/, 'Session: Sesi dari tautan'],
    ]) {
      const { pohon } = await pasang(m.peserta.default, jawabPeserta(() => ({ data })),
        { params: 'ppdb_test_session_id=s-1' });
      const pilihan = cariSemua(pilihanKosong(pohon).isian.props.children, (el) => el.props.value === 's-1');
      assert.equal(pilihan.length, 1);
      assert.match(teksPohon(pilihan[0]), butir);
      assert.deepEqual(cariSemua(pohon, (el, n) => n === 'Chip' && el.props.onDelete).map((el) => el.props.label), [penanda]);
    }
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
    assert.match(isiKosong({ tanpaPeriodeBuka: true }), /Belum ada peserta tes.*Daftar sesi tes baru bisa dipilih setelah periode PPDB dibuka/);
    assert.match(isiKosong({ tanpaPeriodeBuka: false }), /Pilih sesi tes dulu/);
  });
});

const isianTambah = (pohon) => {
  const isian = (nama) => cariSemua(pohon, (el) => el.props.name === nama && el.props.onChange)[0];
  const sesi = isian('ppdb_test_session_id');
  return {
    sesi,
    ruang: isian('ppdb_test_session_room_id'),
    teks: teksPohon(cariSemua(sesi.props.children, (el) => el.props.value === '')[0]),
  };
};
const tautanPeriode = (pohon) => cariSemua(pohon, (el, n) => n === 'Link' && el.props.to === '/dashboard/admin-sekolah/ppdb-period');
const kueriSesi = (opsi) => opsi.find((o) => o.queryKey[0] === 'ppdbTestSessionOptions');

describe('Tambah peserta tes tanpa periode yang dibuka', () => {
  it('isian menyebut keadaannya, bertautan ke Periode, dan permintaannya tidak diulang', async () => {
    const { pohon, opsi } = await pasang(m.tambah.default, jawabPeserta(TANPA_PERIODE_BUKA));
    const { sesi, teks } = isianTambah(pohon);
    assert.equal(teks, 'Belum ada periode PPDB yang dibuka');
    assert.equal(sesi.props.disabled, true);
    assert.equal(tautanPeriode(pohon).length, 1);
    // Terjawab sebagai data (bukan ditolak), jadi tidak ada pengulangan.
    await assert.doesNotReject(kueriSesi(opsi).queryFn());
  });

  // Periode pendaftaran boleh sudah ditutup: sesi DRAFT/PUBLISHED di dalamnya masih menerima peserta.
  it('sesi dan ruang dari alamat tetap bisa dipakai menyimpan', async () => {
    const jawab = (url) => {
      if (url.includes('/dropdown/ppdb-test-session-participants')) return TANPA_PERIODE_BUKA();
      if (url.includes('/assign-context')) {
        return { data: { can_assign: true, session: { id: 's-1', title: 'Tes Akademik', status: 'PUBLISHED' } } };
      }
      if (url.includes('/ppdb-test-session-rooms')) return { data: [{ id: 'r-1', label: 'Ruang 1' }] };
      return { data: [{ id: 'e-1', Application: {} }] };
    };
    const { pohon, render } = await pasang(m.tambah.default, jawab,
      { params: 'ppdb_test_session_id=s-1&ppdb_test_session_room_id=r-1' });
    const { sesi, ruang, teks } = isianTambah(pohon);
    assert.equal(sesi.props.value, 's-1');
    assert.ok(!sesi.props.disabled);
    assert.ok(!ruang.props.disabled);
    assert.equal(teks, 'Pilih Session');
    assert.equal(tautanPeriode(pohon).length, 0);
    // Sesi dari tautan tidak ada di daftar, tetapi tetap tampil dengan namanya.
    const butir = cariSemua(sesi.props.children, (el) => el.props.value === 's-1');
    assert.deepEqual(butir.map(teksPohon), ['Tes Akademik']);

    cariSemua(pohon, (el) => el.props.name === 'ppdb_test_enrollment_ids')[0].props
      .onChange({ target: { name: 'ppdb_test_enrollment_ids', value: ['e-1'] } });
    assert.equal(cariNama(render(), 'SubmitButton').props.disabled, false);
  });

  it('galat lain tidak disamarkan sebagai tanpa periode', async () => {
    for (const g of [galat(409, 'Status PPDB Period tidak dikenali'), galat(500, 'Internal Server Error')]) {
      const { pohon, opsi } = await pasang(m.tambah.default, jawabPeserta(() => g));
      assert.equal(isianTambah(pohon).teks, 'Pilih Session');
      assert.equal(tautanPeriode(pohon).length, 0);
      await assert.rejects(kueriSesi(opsi).queryFn(), (e) => e === g);
    }
  });

  it('kapasitas dan status assign baru tampil sesudah konteksnya ada', async () => {
    const chip = (pohon) => cariSemua(pohon, (_e, n) => n === 'Chip').map((el) => el.props.label);
    const awal = await pasang(m.tambah.default, jawabPeserta(() => ({ data: [] })));
    assert.deepEqual(chip(awal.pohon), []);
    assert.match(teksPohon(awal.pohon), /Pilih sesi dan ruang untuk melihat kapasitas\./);

    const params = 'ppdb_test_session_id=s-1&ppdb_test_session_room_id=r-1';
    const jawab = (konteks) => (url) => (url.includes('/assign-context') ? konteks() : { data: [] });
    const isi = await pasang(m.tambah.default, jawab(() => ({ data: { can_assign: true, capacity: 30, assigned_count: 2 } })), { params });
    assert.deepEqual(chip(isi.pohon), ['Kapasitas: 30', 'Terisi: 2', 'Sisa: 28', 'Bisa assign']);

    const gagal = await pasang(m.tambah.default, jawab(() => galat(500, 'x')), { params });
    assert.deepEqual(chip(gagal.pohon), []);
    assert.match(teksPohon(gagal.pohon), /Kapasitas belum bisa dimuat\. Tekan Refresh\./);
  });

  it('tombol Refresh tidak menyusut di layar sempit; barisnya boleh turun', async () => {
    const { pohon } = await pasang(m.tambah.default, jawabPeserta(() => ({ data: [] })));
    const tombol = cariSemua(pohon, (el, n) => n === 'Button' && el.props.children === 'Refresh')[0];
    assert.equal(tombol.props.sx?.flexShrink, 0);
    const baris = cariSemua(pohon, (el) => [el.props.children].flat().includes(tombol))[0];
    assert.equal(baris.props.sx.flexWrap, 'wrap');
  });

  it('periode terbuka: pilihan sesi tampil seperti semula', async () => {
    const { pohon } = await pasang(m.tambah.default,
      jawabPeserta(() => ({ data: [{ id: 's-1', title: 'Tes Akademik' }] })));
    const { sesi, teks } = isianTambah(pohon);
    assert.equal(teks, 'Pilih Session');
    assert.ok(!sesi.props.disabled);
    assert.match(teksPohon(sesi.props.children), /Tes Akademik/);
  });
});
