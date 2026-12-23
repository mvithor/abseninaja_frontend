// Profil orang tua: apa yang dikirim saat menyimpan, penyalinan ke anak lain, dan tampilan wali bukan utama.
import { before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, pilihButirDropdown, renderDangkal } from '../../../utils/ujiKomponen.js';

let m;
before(async () => {
  globalThis.__uji = {};
  m = await muatModulUji({
    data: 'src/apps/wali/profil/dataProfil.js',
    form: 'src/apps/wali/profil/FormDiri.jsx',
    halaman: 'src/views/apps/wali/ProfilWali.jsx',
    sesi: 'src/utils/cacheSesi.js',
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
          if (globalThis.__uji.galatUbah) throw new Error('gagal');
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
    galatUbah: false,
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

  it('memilih lagi pekerjaan "Lainnya" yang terpasang tidak menghapus teks bebas dari server', async () => {
    const f = buka({ akun: { ...akun, pekerjaan: 'Pengrajin alat musik' } });
    const bebas = () => cariSemua(f.r.render(), (el) => el.props?.['aria-label'] === 'Pekerjaan lainnya')[0];
    const pilihan = (id) => {
      const el = cariSemua(f.r.render(), (_el, n) => n === 'Pilihan').find((e) => e.props.id === id);
      return cariSemua(renderDangkal(el.type, el.props).render(), (_e, n) => n === 'Dropdown')[0];
    };
    pilihButirDropdown(pilihan('pf-pekerjaan'));
    assert.equal(bebas().props.value, 'Pengrajin alat musik');
    pilihButirDropdown(pilihan('pf-hubungan'));
    await f.simpan();
    assert.deepEqual(globalThis.__uji.kirim, []);
    pilihButirDropdown(pilihan('pf-pekerjaan'), 'Petani');
    await f.simpan();
    assert.deepEqual(globalThis.__uji.kirim.at(-1), { ke: 's2', isi: { pekerjaan: 'Petani' } });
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

  // Menyimpan sementara sesi berganti di tengah permintaan pertama.
  const simpanLaluGantiSesi = async (f) => {
    let lepas;
    globalThis.__uji.tahan = new Promise((r) => { lepas = r; });
    const janji = f.simpan();
    m.sesi.naikkanGenerasiSesi();
    lepas();
    await janji;
  };

  it('akun berganti selagi menyimpan: tidak ada salinan, pembatalan cache, atau pesan untuk sesi baru', async () => {
    const f = buka();
    f.isi('pf-alamat', 'Jalan Kenanga');
    await simpanLaluGantiSesi(f);
    assert.deepEqual(globalThis.__uji.kirim.map((k) => k.ke), [null]);
    assert.deepEqual(globalThis.__uji.batal, []);
    assert.deepEqual(f.hasil, []);
  });

  it('akun berganti sebelum galat simpan datang: galatnya tidak ditampilkan', async () => {
    globalThis.__uji.galatUbah = true;
    const f = buka();
    f.isi('pf-alamat', 'Jalan Kenanga');
    await simpanLaluGantiSesi(f);
    assert.equal(satu(f.r.render(), 'Alert').length, 0);
  });

  it('akun berganti selagi menyalin: tidak ada pesan selesai', async () => {
    const f = buka();
    globalThis.__uji.put = async () => { m.sesi.naikkanGenerasiSesi(); return { data: {} }; };
    f.isi('pf-alamat', 'Jalan Kenanga');
    await f.simpan();
    assert.deepEqual(f.hasil, []);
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
  // Kartu identitas dengan foto terpilih; unggahan ditahan sampai `lepas` dipanggil.
  const pilihFoto = (onSelesai) => {
    let lepas;
    Object.assign(globalThis.__uji, {
      kirim: [],
      galatUbah: false,
      tahan: new Promise((r) => { lepas = r; }),
      akun: { data: { data: [akun] }, isPending: false, isError: false },
      anak: { data: { data: [], meta: {} } },
    });
    const isi = satu(renderDangkal(m.halaman.default).render(), 'KeadaanPantau')[0].props.children({ data: [akun] });
    const kartu = satu(isi, 'KartuIdentitas')[0];
    const r = renderDangkal(kartu.type, onSelesai ? { ...kartu.props, onSelesai } : kartu.props);
    cariSemua(r.render(), (el) => el.props?.type === 'file')[0].props.onChange({ target: { files: [new File(['x'], 'foto.png', { type: 'image/png' })] } });
    const pakai = cariSemua(r.render(), (el) => el.props?.children === 'Pakai foto')[0].props.onClick;
    return { r, pakai, lepas };
  };

  it('"Pakai foto" yang ditekan dua kali hanya mengirim sekali', async () => {
    const { pakai, lepas } = pilihFoto();
    const dua = [pakai(), pakai()];
    lepas();
    await Promise.all(dua);
    assert.equal(globalThis.__uji.kirim.length, 1);
  });

  it('akun berganti selagi mengunggah: tidak ada pesan selesai atau galat untuk sesi baru', async () => {
    for (const galatUbah of [false, true]) {
      const pesan = [];
      const { r, pakai, lepas } = pilihFoto((t) => pesan.push(t));
      globalThis.__uji.galatUbah = galatUbah;
      const janji = pakai();
      m.sesi.naikkanGenerasiSesi();
      lepas();
      await janji;
      assert.deepEqual(pesan, []);
      assert.equal(cariSemua(r.render(), (el) => el.props?.role === 'alert').length, 0);
    }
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

describe('kartu Anak lintas sekolah', () => {
  const namaAnak = [
    { siswa_id: 's1', nama_siswa: 'Rani Putri', nama_sekolah: 'SMP Satu' },
    { siswa_id: 'x9', nama_siswa: 'Nayla Safitri', nama_sekolah: 'SMP Jauh' },
  ];
  const tautan = { ...akun, siswa_id: 's1', nama_siswa: 'Rani Putri' };

  it('digabung per anak: anak sekolah lain ikut tanpa data akun, yang punya data akun tidak dobel', () => {
    const daftarAnak = m.data.gabungAnak(namaAnak, [tautan]);
    assert.deepEqual(daftarAnak.map((a) => [a.siswa_id, Boolean(a.tautan)]), [['s1', true], ['x9', false]]);
    assert.deepEqual(m.data.gabungAnak(undefined, [tautan]).map((a) => a.siswa_id), ['s1']);
  });

  it('jumlah dan label: tanpa hubungan atau status wali untuk anak tanpa data akun', () => {
    globalThis.__uji.akun = { data: { data: [tautan] }, isPending: false, isError: false };
    globalThis.__uji.anak = { data: { data: namaAnak, meta: { fitur: ['wali-pilih-anak-v1'] } } };
    const isi = satu(renderDangkal(m.halaman.default).render(), 'KeadaanPantau')[0].props.children({ data: [tautan] });
    const kartu = satu(isi, 'DaftarAnak')[0];
    const pohon = renderDangkal(kartu.type, kartu.props).render();
    assert.match(pohon.props.subjudul, /^2 anak terhubung/);
    const ket = cariSemua(pohon, (el) => el.props?.component === 'small').map((el) => el.props.children);
    assert.match(ket[0], /Wali utama/);
    assert.equal(ket[1], 'SMP Jauh');
  });
});
