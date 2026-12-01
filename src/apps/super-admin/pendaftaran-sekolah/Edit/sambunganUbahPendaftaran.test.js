// Sambungan layar ubah pendaftaran sekolah: komponen sungguhan dengan hook tiruan, QueryClient dan penyimpan kunci
// sungguhan. Yang dijaga: data milik sekolah pada URL, apa yang terkirim, konfirmasi, galat, dan cache sesudah simpan.
import { before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, muatModulUji, renderDangkal } from '../../../../utils/ujiKomponen.js';

const sekolah = (ubah = {}) => ({
  id: 12, nama: 'MTs Contoh', npsn: '10800012', nama_admin: 'Sari', timezone_sekolah: 'Asia/Jakarta', status_id: 3,
  bentuk_pendidikan_kode: null, BentukPendidikan: null, ...ubah,
});
const gagalHttp = (status, data = {}) => Object.assign(new Error(String(status)), { response: { status, data } });

let m;
let klien;

before(async () => {
  globalThis.window = { location: { pathname: '/dashboard', href: '' } };
  globalThis.document = { getElementById: () => null };
  m = await muatModulUji(
    {
      halaman: 'src/views/apps/super-admin/pendaftaran-sekolah/PendaftaranSekolahEdit.jsx',
    },
    {
      tiruan: {
        '(^|/)axiosInstance(\\.js)?$':
          'export default { get: (...a) => globalThis.__klien.get(...a), put: (...a) => globalThis.__klien.put(...a) };',
      },
    },
  );
});

beforeEach(() => {
  klien = { dipanggil: [] };
  globalThis.__klien = {
    get: async (url) => { klien.dipanggil.push(url); return { data: sekolah() }; },
    put: async () => assert.fail('PUT tak terduga'),
  };
});

/** Halaman untuk satu id pada URL. Hasil kueri detail diatur uji, seperti yang akan dilaporkan TanStack. */
function pasangHalaman(idUrl, { dataCache } = {}) {
  const kueri = { data: dataCache, status: dataCache ? 'success' : 'pending', fetchStatus: 'fetching', error: null };
  const tercatat = { opsi: null };
  let jumlah = dataCache ? 1 : 0;
  globalThis.__uji = {
    params: { id: idUrl },
    queryClient: { getQueryState: () => ({ dataUpdateCount: jumlah }) },
    useQuery: (opsi) => {
      tercatat.opsi = opsi;
      return { ...kueri, dataUpdatedAt: jumlah, refetch: () => {} };
    },
  };
  // Komponen luar hanya memberi `key` per id; isi halaman dijalankan terpisah.
  const luar = renderDangkal(m.halaman.default, {}).render();
  const dalam = renderDangkal(luar.type, luar.props);
  return {
    kunciElemen: luar.key,
    opsi: () => tercatat.opsi,
    pohon: () => dalam.render(),
    form: () => cariNama(dalam.render(), 'PendaftaranEditForm'),
    tunggu: () => cariNama(dalam.render(), 'TungguPotretFormEdit')?.props ?? null,
    datang(data) {
      Object.assign(kueri, { data, status: 'success', fetchStatus: 'idle', error: null });
      jumlah += 1;
      dalam.render();
    },
    gagal(galat) {
      Object.assign(kueri, { status: 'error', fetchStatus: 'idle', error: galat });
      dalam.render();
    },
  };
}

describe('data layar milik sekolah pada URL', () => {
  it('kueri detail beralamat id pada URL dan layar diganti utuh saat id berganti', async () => {
    const h = pasangHalaman('12');
    assert.equal(h.kunciElemen, '12');
    assert.deepEqual(h.opsi().queryKey, ['pendaftaran-sekolah-detail', '12']);
    await h.opsi().queryFn();
    assert.deepEqual(klien.dipanggil, ['/api/v1/super-admin/pendaftaran/12']);
  });

  it('data lama di cache tidak dipakai; formulir baru ada sesudah data segar', () => {
    const h = pasangHalaman('12', { dataCache: sekolah({ nama: 'Nama Basi' }) });
    assert.equal(h.form(), null);
    assert.equal(h.tunggu().status, 'memuat');
    h.datang(sekolah());
    assert.equal(h.form().props.awal.nama, 'MTs Contoh');
    assert.equal(h.form().props.id, '12');
  });

  it('data sekolah lain tidak pernah menjadi isi formulir', async () => {
    const h = pasangHalaman('12');
    globalThis.__klien.get = async () => ({ data: sekolah({ id: 7 }) });
    await assert.rejects(h.opsi().queryFn());
    h.datang(sekolah({ id: 7 }));
    assert.equal(h.form(), null);
  });

  it('404: tanpa formulir, pesan tetap, dan tidak diulang otomatis', async () => {
    const h = pasangHalaman('99');
    globalThis.__klien.get = async () => { throw gagalHttp(404, { msg: 'Sekolah tidak ditemukan' }); };
    const galat = await h.opsi().queryFn().catch((e) => e);
    assert.equal(galat.pesanPengguna, 'Sekolah tidak ditemukan.');
    assert.equal(h.opsi().retry(0, galat), false);
    h.gagal(galat);
    assert.equal(h.form(), null);
    assert.equal(h.tunggu().status, 'galat');
  });
});
