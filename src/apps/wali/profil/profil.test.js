// Profil orang tua: apa yang dikirim saat menyimpan, penyalinan ke anak lain, dan tampilan wali bukan utama.
import { before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal } from '../../../utils/ujiKomponen.js';

let m;
before(async () => {
  globalThis.__uji = {};
  m = await muatModulUji({
    data: 'src/apps/wali/profil/dataProfil.js',
    form: 'src/apps/wali/profil/FormDiri.jsx',
    halaman: 'src/views/apps/wali/ProfilWali.jsx',
  }, {
    tiruan: {
      'wali-mobile/sesiMobile$': "export const useSesiMobile = () => ({ status: 'aktif', userId: 'u1' });",
      'wali-mobile/useMobileWali$': `
        export const useAkunWali = () => globalThis.__uji.akun;
        export const useNamaAnakBeranda = () => globalThis.__uji.anak;
        export const useStatusBeranda = () => ({});
        export const useUbahProfil = () => ({ isPending: false, mutateAsync: async (fd) => {
          await globalThis.__uji.tahan;
          globalThis.__uji.kirim.push({ ke: null, isi: Object.fromEntries(fd) });
          return { msg: 'Tersimpan', data: { siswa_id: 's1' } };
        } });`,
      'wali-mobile/apiMobile$|^\\./apiMobile$': 'export default { put: (...a) => globalThis.__uji.put(...a) }; export const masukMobile = async () => {};',
      'container/PageContainer$': 'export default function PageContainer() { return null; }',
    },
  });
});

const akun = {
  siswa_id: 's1', nama_siswa: 'Rina Lestari', is_wali_utama: true, nama_wali: 'Ratna', email: 'r@contoh.id', hubungan: 'Ibu',
  pekerjaan: 'Pns', nomor_telepon: '081200001234', alamat: 'Jalan Melati', url_profil: null,
};
const daftar = [akun, { ...akun, siswa_id: 's2', nama_siswa: 'Doni Lestari' }];

const satu = (pohon, nama) => cariSemua(pohon, (_, n) => n === nama);
// IsianProfil memakai id yang sama dengan kendalinya; kendali ialah yang menerima onChange.
const denganId = (pohon, id) => cariSemua(pohon, (el) => el.props?.id === id && el.props.onChange)[0];

const buka = (props = {}) => {
  const hasil = [];
  const r = renderDangkal(m.form.default, {
    akun, daftar, salinKe: 'Doni', sapa: 'Ibu', fokus: 'nama_wali', onSelesai: (t) => hasil.push(t), onBatal: () => {}, ...props,
  });
  const isi = (id, value) => denganId(r.render(), id).props.onChange({ target: { value } });
  const simpan = () => r.render().props.onSubmit({ preventDefault() {} });
  return { r, hasil, isi, simpan };
};

describe('dataProfil', () => {
  it('pilihan pekerjaan cocok walau server mengubah huruf besar; nomor lama tidak diperiksa sampai diubah', () => {
    const { opsiPekerjaan, galatIsian, isianAwal } = m.data;
    assert.equal(opsiPekerjaan('Pns'), 'PNS');
    const lama = { ...akun, nomor_telepon: '12' };
    assert.deepEqual(galatIsian(lama, isianAwal(lama)), {});
    assert.ok(galatIsian(akun, { ...isianAwal(akun), nomor_telepon: '12' }).nomor_telepon);
  });

  it('syarat sandi mengikuti aturan server', () => {
    assert.deepEqual(m.data.syaratSandi({ sandiBaru: 'abcd1234', konfirmasi: 'abcd1234' }).map(([, ok]) => ok), [true, true, true]);
    assert.deepEqual(m.data.syaratSandi({ sandiBaru: 'abc', konfirmasi: '' }).map(([, ok]) => ok), [false, false, false]);
  });
});

describe('FormDiri', () => {
  beforeEach(() => Object.assign(globalThis.__uji, {
    kirim: [],
    salinGagal: false,
    tahan: undefined,
    batal: [],
    queryClient: { invalidateQueries: (q) => globalThis.__uji.batal.push(q.queryKey.join('/')) },
    // useMutation tiruan: menjalankan mutationFn lalu onSettled sekali, seperti TanStack.
    useMutation: (opsi) => ({
      isPending: false,
      mutateAsync: async (v) => {
        try { return await opsi.mutationFn(v); } finally { opsi.onSettled?.(); }
      },
    }),
    put: async (url, fd, cfg) => {
      if (globalThis.__uji.salinGagal) throw new Error('gagal');
      globalThis.__uji.kirim.push({ ke: cfg.params.siswa_id, isi: Object.fromEntries(fd) });
      assert.deepEqual(cfg.headers, { 'X-Client-Features': 'wali-pilih-anak-v1' });
      return { data: {} };
    },
  }));

  it('hubungan tidak pernah disalin ke anak lain', async () => {
    const f = buka();
    f.isi('pf-hubungan', 'Paman');
    await f.simpan();
    assert.deepEqual(globalThis.__uji.kirim, [{ ke: null, isi: { hubungan: 'Paman' } }]);
    f.isi('pf-alamat', 'Jalan Kenanga');
    await f.simpan();
    assert.deepEqual(globalThis.__uji.kirim.at(-1), { ke: 's2', isi: { alamat: 'Jalan Kenanga' } });
  });

  it('pekerjaan "Lainnya" wajib ditulis, dan nomor telepon yang terisi tidak boleh dikosongkan', async () => {
    const f = buka();
    f.isi('pf-pekerjaan', '__lain');
    await f.simpan();
    f.isi('pf-pekerjaan', 'Petani');
    f.isi('pf-nomor_telepon', '  ');
    await f.simpan();
    assert.deepEqual(globalThis.__uji.kirim, []);
    assert.deepEqual(f.hasil, []);
  });

  it('isian yang dikosongkan sendiri tidak disalin ke anak lain', async () => {
    const f = buka();
    f.isi('pf-alamat', '');
    f.isi('pf-pekerjaan', 'Petani');
    await f.simpan();
    assert.deepEqual(globalThis.__uji.kirim.at(-1), { ke: 's2', isi: { pekerjaan: 'Petani' } });
  });

  it('kirim ganda terkunci, dan cache akun dibatalkan sekali untuk semua salinan', async () => {
    let lepas;
    globalThis.__uji.tahan = new Promise((r) => { lepas = r; });
    const f = buka({ daftar: [...daftar, { ...akun, siswa_id: 's3', nama_siswa: 'Sari' }] });
    f.isi('pf-alamat', 'Jalan Kenanga');
    const dua = [f.simpan(), f.simpan()];
    lepas();
    await Promise.all(dua);
    assert.deepEqual(globalThis.__uji.kirim.map((k) => k.ke), [null, 's2', 's3']);
    assert.deepEqual(globalThis.__uji.batal, ['wali-mobile/akun']);
  });

  it('tanpa perubahan tidak mengirim apa pun', async () => {
    const f = buka();
    await f.simpan();
    assert.deepEqual(globalThis.__uji.kirim, []);
    assert.deepEqual(f.hasil, ['Tidak ada perubahan.']);
  });

  it('hanya isian berubah yang dikirim; kontak disalin ke anak lain lewat siswa_id, nama tidak', async () => {
    const f = buka();
    f.isi('pf-nama_wali', 'Ratna W');
    f.isi('pf-alamat', 'Jalan Kenanga');
    await f.simpan();
    assert.deepEqual(globalThis.__uji.kirim, [
      { ke: null, isi: { nama_wali: 'Ratna W', alamat: 'Jalan Kenanga' } },
      { ke: 's2', isi: { alamat: 'Jalan Kenanga' } },
    ]);
    assert.deepEqual(f.hasil, ['Tersimpan']);
  });

  it('kotak centang dimatikan atau server tanpa fitur: anak lain tidak ditulis', async () => {
    const f = buka();
    cariSemua(f.r.render(), (el) => el.props?.type === 'checkbox')[0].props.onChange({ target: { checked: false } });
    f.isi('pf-alamat', 'Jalan Kenanga');
    await f.simpan();
    const g = buka({ salinKe: undefined });
    g.isi('pf-alamat', 'Jalan Anggrek');
    await g.simpan();
    assert.deepEqual(globalThis.__uji.kirim.map((k) => k.ke), [null, null]);
  });

  it('penyalinan gagal dikatakan terus terang', async () => {
    globalThis.__uji.salinGagal = true;
    const f = buka();
    f.isi('pf-alamat', 'Jalan Kenanga');
    await f.simpan();
    assert.match(f.hasil[0], /Doni Lestari belum ikut berubah/);
  });
});

describe('foto profil', () => {
  it('"Pakai foto" yang ditekan dua kali hanya mengirim sekali', async () => {
    let lepas;
    Object.assign(globalThis.__uji, {
      kirim: [],
      tahan: new Promise((r) => { lepas = r; }),
      akun: { data: { data: [akun] }, isPending: false, isError: false },
      anak: { data: { data: [], meta: {} } },
    });
    const isi = satu(renderDangkal(m.halaman.default).render(), 'KeadaanPantau')[0].props.children({ data: [akun] });
    const kartu = satu(isi, 'KartuIdentitas')[0];
    const r = renderDangkal(kartu.type, kartu.props);
    cariSemua(r.render(), (el) => el.props?.type === 'file')[0].props.onChange({ target: { files: [new File(['x'], 'foto.png', { type: 'image/png' })] } });
    const pakai = cariSemua(r.render(), (el) => el.props?.children === 'Pakai foto')[0].props.onClick;
    const dua = [pakai(), pakai()];
    lepas();
    await Promise.all(dua);
    assert.equal(globalThis.__uji.kirim.length, 1);
  });
});

describe('halaman Profil', () => {
  const halaman = (data) => {
    globalThis.__uji.akun = { data: { data }, isPending: false, isError: false };
    globalThis.__uji.anak = { data: { data: [], meta: {} } };
    return satu(renderDangkal(m.halaman.default).render(), 'KeadaanPantau')[0].props.children({ data });
  };

  it('wali bukan utama: tidak ada tombol ubah, banner terkunci', () => {
    const pohon = halaman([{ ...akun, is_wali_utama: false }]);
    const kartu = satu(pohon, 'KartuWali').find((k) => k.props.judul === 'Data diri');
    assert.equal(kartu.props.aksi, null);
    assert.equal(satu(pohon, 'Banner')[0].props.utama, false);
  });

  it('wali utama: banner menyebut isian kontak yang kosong', () => {
    const banner = satu(halaman([{ ...akun, pekerjaan: '', alamat: '' }]), 'Banner')[0];
    assert.deepEqual(banner.props.kurang, ['pekerjaan', 'alamat']);
  });
});
