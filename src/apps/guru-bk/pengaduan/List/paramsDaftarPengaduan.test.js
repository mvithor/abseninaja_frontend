// Pilihan "Semua" pada daftar pengaduan Guru BK: server memotong di 50 bila `limit` tidak dikirim dan menolak
// `limit` kosong atau di atas 1000. Uji ini menjaga parameter yang terbentuk dan pemberitahuan pemotongannya.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../../utils/ujiKomponen.js';
import {
  daftarPengaduanTerpotong,
  jumlahPaginasiPengaduan,
  LIMIT_MAKS_PENGADUAN,
  limitDaftarPengaduan,
  paramsDaftarPengaduan,
  pesanDaftarPengaduanTerpotong,
} from './paramsDaftarPengaduan.js';

const dasar = { kelompok: 'aktif', ditugaskan: '', kategori: '', urgensi: '', search: '', page: 0 };
const adaLimitValid = (limit) => Number.isInteger(limit) && limit >= 1 && limit <= 1000;

describe('paramsDaftarPengaduan', () => {
  it('pilihan "Semua" (-1) meminta limit 1000 pada halaman 1, bukan tanpa limit', () => {
    const p = paramsDaftarPengaduan({ ...dasar, rowsPerPage: -1, page: 3 });
    assert.equal(p.limit, 1000);
    assert.equal(p.limit, LIMIT_MAKS_PENGADUAN);
    assert.equal(p.page, 1);
  });

  it('10, 25, dan 50 tetap angka itu dengan halaman page + 1', () => {
    for (const rowsPerPage of [10, 25, 50]) {
      for (const page of [0, 1, 4]) {
        const p = paramsDaftarPengaduan({ ...dasar, rowsPerPage, page });
        assert.equal(p.limit, rowsPerPage);
        assert.equal(p.page, page + 1);
      }
    }
  });

  it('limit tidak pernah string kosong, undefined, atau di luar 1..1000, apa pun masukannya', () => {
    const masukan = [-1, 10, 25, 50, 0, -5, 1001, 5000, NaN, undefined, null, '', '25', 12.7];
    for (const rowsPerPage of masukan) {
      const p = paramsDaftarPengaduan({ ...dasar, rowsPerPage });
      assert.ok(adaLimitValid(p.limit), `rowsPerPage ${String(rowsPerPage)} menghasilkan limit ${String(p.limit)}`);
      assert.notEqual(p.limit, '');
      assert.equal(typeof p.limit, 'number');
    }
    assert.equal(limitDaftarPengaduan(5000), 1000);
    assert.equal(limitDaftarPengaduan(0), 10);
  });

  it('saringan kosong dihilangkan, saringan terisi diteruskan', () => {
    const kosong = paramsDaftarPengaduan({ ...dasar, rowsPerPage: 10 });
    assert.deepEqual(kosong, {
      kelompok: 'aktif', ditugaskan: undefined, kategori: undefined, urgensi: undefined, q: undefined, page: 1, limit: 10,
    });
    const isi = paramsDaftarPengaduan({
      ...dasar, rowsPerPage: -1, ditugaskan: 'saya', kategori: 'pelecehan', urgensi: 'darurat', search: 'TKT',
    });
    assert.equal(isi.ditugaskan, 'saya');
    assert.equal(isi.kategori, 'pelecehan');
    assert.equal(isi.urgensi, 'darurat');
    assert.equal(isi.q, 'TKT');
    assert.ok(Object.values(isi).every((nilai) => nilai !== ''));
  });
});

describe('pemberitahuan daftar terpotong', () => {
  it('muncul hanya pada "Semua" ketika total melebihi baris yang diterima', () => {
    const pesan = pesanDaftarPengaduanTerpotong({ rowsPerPage: -1, total: 1234, diterima: 1000 });
    assert.equal(pesan, 'Menampilkan 1.000 dari 1.234 pengaduan. Persempit dengan saringan di atas.');
    assert.equal(daftarPengaduanTerpotong({ rowsPerPage: -1, total: 1234, diterima: 1000 }), true);
  });

  it('tidak muncul bila total sama dengan atau lebih kecil dari baris diterima', () => {
    for (const [total, diterima] of [[1000, 1000], [37, 37], [0, 0], [10, 12]]) {
      assert.equal(pesanDaftarPengaduanTerpotong({ rowsPerPage: -1, total, diterima }), null);
    }
  });

  it('tidak muncul pada 10/25/50 meski total melebihi baris halaman (itu urusan paginasi)', () => {
    for (const rowsPerPage of [10, 25, 50]) {
      assert.equal(pesanDaftarPengaduanTerpotong({ rowsPerPage, total: 1234, diterima: rowsPerPage }), null);
    }
  });

  it('kalimat tanpa kata "Anda" dan tanpa em dash', () => {
    const pesan = pesanDaftarPengaduanTerpotong({ rowsPerPage: -1, total: 2001, diterima: 1000 });
    assert.doesNotMatch(pesan, /anda/i);
    assert.ok(!pesan.includes('—'));
  });
});

describe('jumlahPaginasiPengaduan', () => {
  it('pada "Semua" dibatasi ke baris diterima supaya halaman berikutnya tidak menuju hasil kosong', () => {
    assert.equal(jumlahPaginasiPengaduan({ rowsPerPage: -1, total: 1234, diterima: 1000 }), 1000);
    assert.equal(jumlahPaginasiPengaduan({ rowsPerPage: -1, total: 37, diterima: 37 }), 37);
  });

  it('pada 10/25/50 memakai total server', () => {
    assert.equal(jumlahPaginasiPengaduan({ rowsPerPage: 25, total: 1234, diterima: 25 }), 1234);
    assert.equal(jumlahPaginasiPengaduan({ rowsPerPage: 10, total: undefined, diterima: 0 }), 0);
  });
});

// Sambungan ke halaman: permintaan yang benar-benar dikirim dan pemberitahuan yang tampil.
describe('PengaduanList', () => {
  let m;
  const uji = globalThis;
  before(async () => {
    m = await muatModulUji({ daftar: 'src/views/apps/guru-bk/pengaduan/PengaduanList.jsx' }, {
      tiruan: {
        '^react-router-dom$': `
          const u = () => globalThis.__uji;
          export const useNavigate = () => () => {};
          export const useLocation = () => ({ pathname: '/dashboard/guru-bk/pengaduan', search: '' });
          export const useSearchParams = () => [new URLSearchParams(u().query || ''), () => {}];`,
        '(^|/)axiosInstance(\\.js)?$': 'export default { get: (...a) => globalThis.__uji.get(...a) };',
        '(^|/)useKonteksBk$': 'export const useKonteksBk = () => ({ data: { is_koordinator: true } });',
        '(^|/)useSchoolTimezone$': "export const useSchoolTimezone = () => 'Asia/Jakarta';",
      },
    });
  });

  const baris = (n) => Array.from({ length: n }, (_, i) => ({ id: `id-${i}` }));

  // Merender halaman dengan jawaban server tiruan; mengembalikan pohon, permintaan terkirim, dan opsi kueri.
  const render = async ({ rowsPerPage, respons, placeholder = false, galat = false }) => {
    const permintaan = [];
    let opsi;
    uji.__uji = {
      query: '',
      get: async (url, { params }) => { permintaan.push({ url, params }); return { data: respons }; },
      useQuery: (o) => {
        opsi = o;
        return {
          data: respons ? { list: respons.data, total: respons.meta.total, ringkasan: null } : undefined,
          isLoading: false, isError: galat, isPlaceholderData: placeholder, error: null,
        };
      },
    };
    const { render: gambar } = renderDangkal(m.daftar.default);
    let pohon = gambar();
    if (rowsPerPage !== undefined) {
      const inbox = cariSemua(pohon, (_e, n) => n === 'PengaduanInbox')[0];
      inbox.props.handleChangeRowsPerPage({ target: { value: String(rowsPerPage) } });
      pohon = gambar();
    }
    await opsi.queryFn();
    return { pohon, permintaan, opsi };
  };

  const peringatan = (pohon) => cariSemua(pohon, (e, n) => n === 'Alert' && e.props.severity === 'warning')
    .map((e) => teksPohon(e));

  it('"Semua" mengirim limit 1000 pada halaman 1 dan tidak pernah limit kosong', async () => {
    const { permintaan } = await render({ rowsPerPage: -1, respons: { data: baris(3), meta: { total: 3 } } });
    assert.equal(permintaan.length, 1);
    assert.equal(permintaan[0].params.limit, 1000);
    assert.equal(permintaan[0].params.page, 1);
    assert.ok(Object.values(permintaan[0].params).every((v) => v !== ''));
  });

  it('pilihan 25 mengirim limit 25 dan halaman 1', async () => {
    const { permintaan } = await render({ rowsPerPage: 25, respons: { data: baris(3), meta: { total: 3 } } });
    assert.equal(permintaan[0].params.limit, 25);
    assert.equal(permintaan[0].params.page, 1);
  });

  it('"Semua" dengan total di atas 1000 menampilkan pemberitahuan dan menahan tombol halaman berikutnya', async () => {
    const { pohon } = await render({ rowsPerPage: -1, respons: { data: baris(1000), meta: { total: 1234 } } });
    assert.ok(peringatan(pohon).includes('Menampilkan 1.000 dari 1.234 pengaduan. Persempit dengan saringan di atas.'));
    const inbox = cariSemua(pohon, (_e, n) => n === 'PengaduanInbox')[0];
    assert.equal(inbox.props.totalCount, 1000);
  });

  it('tanpa pemotongan atau pada data lama (placeholder) pemberitahuan tidak muncul', async () => {
    const lengkap = await render({ rowsPerPage: -1, respons: { data: baris(40), meta: { total: 40 } } });
    assert.equal(peringatan(lengkap.pohon).length, 0);
    const halaman = await render({ respons: { data: baris(10), meta: { total: 40 } } });
    assert.equal(peringatan(halaman.pohon).length, 0);
    const lama = await render({ rowsPerPage: -1, placeholder: true, respons: { data: baris(10), meta: { total: 1234 } } });
    assert.equal(peringatan(lama.pohon).length, 0);
  });
});
