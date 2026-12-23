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
      'wali-mobile/apiMobile$': 'export default {}; export const masukMobile = async () => {};',
      'wali-mobile/sesiMobile$': "export const useSesiMobile = () => ({ status: 'aktif', userId: 'u1' });",
      'wali-mobile/useMobileWali$': `
        export const useAkunWali = () => globalThis.__uji.akun;
        export const useNamaAnakBeranda = () => globalThis.__uji.anak;
        export const useStatusBeranda = () => ({});
        export const useUbahProfil = () => ({ isPending: false, mutateAsync: async (fd) => {
          globalThis.__uji.kirim.push({ ke: null, isi: Object.fromEntries(fd) });
          return { msg: 'Tersimpan', data: { siswa_id: 's1' } };
        } });`,
      '\\./useSalinKontak$': `
        export default () => ({ isPending: false, mutateAsync: async ({ siswaId, kiriman }) => {
          if (globalThis.__uji.salinGagal) throw new Error('gagal');
          globalThis.__uji.kirim.push({ ke: siswaId, isi: Object.fromEntries(kiriman) });
        } });`,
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
  beforeEach(() => Object.assign(globalThis.__uji, { kirim: [], salinGagal: false }));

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
