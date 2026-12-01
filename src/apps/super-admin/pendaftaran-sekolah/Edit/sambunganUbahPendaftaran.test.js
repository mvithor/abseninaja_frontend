// Sambungan layar ubah pendaftaran sekolah: komponen sungguhan dengan hook tiruan, QueryClient dan penyimpan kunci
// sungguhan. Yang dijaga: data milik sekolah pada URL, apa yang terkirim, konfirmasi, galat, dan cache sesudah simpan.
import { before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient } from '@tanstack/react-query';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../../utils/ujiKomponen.js';

const sekolah = (ubah = {}) => ({
  id: 12, nama: 'MTs Contoh', npsn: '10800012', nama_admin: 'Sari', timezone_sekolah: 'Asia/Jakarta', status_id: 3,
  bentuk_pendidikan_kode: null, BentukPendidikan: null, ...ubah,
});
const gagalHttp = (status, data = {}) => Object.assign(new Error(String(status)), { response: { status, data } });

let m;
let klien;
let qc;

before(async () => {
  globalThis.window = { location: { pathname: '/dashboard', href: '' } };
  globalThis.document = { getElementById: () => null };
  m = await muatModulUji(
    {
      halaman: 'src/views/apps/super-admin/pendaftaran-sekolah/PendaftaranSekolahEdit.jsx',
      form: 'src/apps/super-admin/pendaftaran-sekolah/Edit/PendaftaranEditForm.jsx',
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
  qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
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

const STATUS = [{ id: 1, status_pendaftaran: 'Submitted' }, { id: 3, status_pendaftaran: 'Approved' }];
const BENTUK = [
  { kode: 'MTs', nama: 'Madrasah Tsanawiyah', jenjang: 'SMP', naungan: 'Kementerian Agama' },
  { kode: 'SMK', nama: 'Sekolah Menengah Kejuruan', jenjang: 'SMA', naungan: 'Kementerian Pendidikan' },
];
const peristiwa = { preventDefault: () => {} };

/** Formulir ubah dengan mutasi tiruan yang mencatat kiriman. `server` meniru isi cache detail sesudah muat ulang. */
function pasangForm(awal = sekolah()) {
  const keadaan = { opsi: null, kiriman: [], server: awal };
  globalThis.__uji = {
    queryClient: qc,
    useQuery: (opsi) => {
      if (opsi.queryKey[0] === 'statusPendaftaran') return { data: STATUS };
      if (opsi.queryKey[0] === 'bentukPendidikanDropdown') return { data: BENTUK };
      return { data: keadaan.server };
    },
    useMutation: (opsi) => {
      keadaan.opsi = opsi;
      return { mutate: (isi) => keadaan.kiriman.push(isi), isPending: false };
    },
    state: { user: { userId: 1 } },
  };
  const r = renderDangkal(m.form.default, { id: String(awal.id), awal });
  const pohon = () => r.render();
  const isian = (nama) => cariSemua(pohon(), (el, n) => n === 'Select' && el.props.name === nama)[0].props;
  const form = {
    keadaan,
    pohon,
    isian,
    teks: () => teksPohon(pohon()),
    pilih: (nama, value) => { isian(nama).onChange({ target: { name: nama, value } }); },
    // `Button` langsung: `SubmitButton` bersama tidak meneruskan `disabled`.
    simpanMati: () => cariSemua(pohon(), (el, n) => n === 'Button' && el.props.type === 'submit')[0].props.disabled,
    simpan: () => cariSemua(pohon(), (el) => el.props.component === 'form')[0].props.onSubmit(peristiwa),
    dialog: () => cariNama(pohon(), 'DialogUbahBentuk')?.props ?? null,
    /** Menjalankan mutationFn atas kiriman terakhir dan mengembalikan badan PUT. */
    async badan() {
      const dikirim = [];
      globalThis.__klien.put = async (url, isi) => { dikirim.push([url, isi]); return { data: { msg: 'ok' } }; };
      await keadaan.opsi.mutationFn(keadaan.kiriman.at(-1));
      return dikirim[0];
    },
  };
  return form;
}

describe('isian dan kiriman', () => {
  it('nama dan NPSN sekolah tampil, bentuk kosong dinyatakan jelas, Simpan mati', () => {
    const f = pasangForm();
    assert.match(f.teks(), /MTs Contoh/);
    assert.match(f.teks(), /10800012/);
    assert.match(f.teks(), /Belum diisi; fitur tambahan tidak dapat dinyalakan/);
    assert.equal(f.isian('bentuk_pendidikan_kode').value, '');
    assert.equal(f.simpanMati(), true);
    f.simpan();
    assert.equal(f.keadaan.kiriman.length, 0);
  });

  it('bentuk tersimpan menjadi isi awal', () => {
    const f = pasangForm(sekolah({ bentuk_pendidikan_kode: 'MTs' }));
    assert.equal(f.isian('bentuk_pendidikan_kode').value, 'MTs');
    assert.equal(f.isian('status_id').value, 3);
    assert.doesNotMatch(f.teks(), /Belum diisi/);
  });

  it('hanya status yang berubah: hanya status_id terkirim, tanpa konfirmasi', async () => {
    const f = pasangForm(sekolah({ bentuk_pendidikan_kode: 'MTs' }));
    f.pilih('status_id', 1);
    f.simpan();
    assert.equal(f.dialog(), null);
    assert.deepEqual(await f.badan(), ['/api/v1/super-admin/pendaftaran/12', { status_id: 1 }]);
  });

  it('hanya bentuk yang berubah: konfirmasi menyebut sekolah, bentuk lama dan baru, lalu hanya bentuk terkirim', async () => {
    const f = pasangForm(sekolah({ bentuk_pendidikan_kode: 'SMK' }));
    f.pilih('bentuk_pendidikan_kode', 'MTs');
    f.simpan();
    assert.equal(f.keadaan.kiriman.length, 0);
    const { namaSekolah, bentukLama, bentukBaru, onKonfirmasi } = f.dialog();
    assert.deepEqual([namaSekolah, bentukLama, bentukBaru], [
      'MTs Contoh', 'Sekolah Menengah Kejuruan (SMK)', 'Madrasah Tsanawiyah (MTs)',
    ]);
    onKonfirmasi();
    assert.equal(f.dialog(), null);
    assert.deepEqual((await f.badan())[1], { bentuk_pendidikan_kode: 'MTs' });
  });

  it('bentuk pertama kali: bentuk lama disebut belum diisi; batal tidak mengirim', () => {
    const f = pasangForm();
    f.pilih('bentuk_pendidikan_kode', 'MTs');
    f.simpan();
    assert.equal(f.dialog().bentukLama, 'Belum diisi');
    f.dialog().onBatal();
    assert.equal(f.dialog(), null);
    assert.equal(f.keadaan.kiriman.length, 0);
  });

  it('status dan bentuk berubah: keduanya terkirim', async () => {
    const f = pasangForm();
    f.pilih('status_id', 1);
    f.pilih('bentuk_pendidikan_kode', 'MTs');
    f.simpan();
    f.dialog().onKonfirmasi();
    assert.deepEqual((await f.badan())[1], { status_id: 1, bentuk_pendidikan_kode: 'MTs' });
  });

  it('kembali ke nilai tersimpan mematikan Simpan', () => {
    const f = pasangForm(sekolah({ bentuk_pendidikan_kode: 'MTs' }));
    f.pilih('bentuk_pendidikan_kode', 'SMK');
    assert.equal(f.simpanMati(), false);
    f.pilih('bentuk_pendidikan_kode', 'MTs');
    assert.equal(f.simpanMati(), true);
  });

  it('bidang yang tidak disentuh mengikuti nilai server terbaru dan tidak ikut terkirim', async () => {
    const f = pasangForm();
    f.pilih('status_id', 1);
    f.keadaan.server = sekolah({ bentuk_pendidikan_kode: 'MTs' });
    assert.equal(f.isian('bentuk_pendidikan_kode').value, 'MTs');
    f.simpan();
    assert.deepEqual((await f.badan())[1], { status_id: 1 });
  });
});
