// Simpan dan hapus BK terikat pada sesi asal (interceptor permintaan NYATA dan MutationObserver NYATA), kiriman kedua
// ditahan selama menunggu, dan salinan lama (catatan yang diubah, permintaan izin baca) tidak tertinggal saat
// pemeriksaan aksesnya gagal.
import { afterEach, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { MutationObserver } from '@tanstack/react-query';
import { cariNama, cariSemua, muatModulUji, renderDangkal } from '../../utils/ujiKomponen.js';
import { GANGGUAN, ID_JURNAL, MURID, TIRUAN_BK, buatLingkungan, catatan, galat, jeda } from './ujiBk.js';

let m;
before(async () => {
  m = await muatModulUji({
    ubah: 'src/views/apps/guru-bk/jurnal/JurnalEdit.jsx',
    akses: 'src/components/jurnal-bk/useAksesRahasia.js',
    banner: 'src/components/jurnal-bk/PermintaanAksesBanner.jsx',
    hapus: 'src/components/jurnal-bk/HapusPenangananDialog.jsx',
    tim: 'src/views/apps/guru-bk/tim-bk/TimBkList.jsx',
    formTim: 'src/apps/guru-bk/tim-bk/TimBkFormDialog.jsx',
    cache: 'src/utils/cacheSesi.js',
    interceptor: 'src/utils/axiosInterceptors.js',
  }, {
    tiruan: {
      ...TIRUAN_BK,
      '(^|/)axiosInstance(\\.js)?$': `export default {
        get: (...a) => globalThis.__klien.get(...a), post: (...a) => globalThis.__klien.post(...a),
        patch: (...a) => globalThis.__klien.patch(...a), delete: (...a) => globalThis.__klien.delete(...a),
      };`,
    },
  });
});

let env;
let permintaan; // selain GET
let ambil; // GET
let jalan;
let sebelumKirim;
let dibuang;

beforeEach(() => {
  env = buatLingkungan();
  env.jawab = sehat;
  permintaan = [];
  ambil = [];
  jalan = [];
  dibuang = [];
  sebelumKirim = () => {};
  const interceptor = m.interceptor.buatRequestInterceptor({ getAccessToken: () => null, isTokenExpired: () => false, forceLogout() {} });
  const lewat = (metode) => async (url, a, b) => {
    const [badan, konfig] = metode === 'get' || metode === 'delete' ? [undefined, a] : [a, b];
    sebelumKirim(metode);
    await interceptor({ ...konfig, url });
    (metode === 'get' ? ambil : permintaan).push({ metode, url, badan });
    return { data: await env.jawab(url, konfig?.params, metode) };
  };
  globalThis.__klien = { get: lewat('get'), post: lewat('post'), patch: lewat('patch'), delete: lewat('delete') };
});
afterEach(() => env.tutup());

const CATATAN = catatan({ rahasia: false, bisa_ubah: true });
const IZIN = {
  ...catatan({ uraian: null, tindakan: null, hasil: null }),
  akses_koordinator: { status: 'diminta', alasan: 'ALASAN-UJI', diminta_pada: '2026-12-01T01:00:00Z' },
};
const sehat = (url) => {
  if (url.endsWith('/konteks')) return { data: { aktif: true, is_koordinator: false, kelas: [] } };
  if (url.endsWith('/akses-rahasia')) return { data: { masuk: [IZIN], keluar: [] } };
  if (url.includes('/jurnal/')) return { data: CATATAN, msg: 'Tersimpan' };
  return { data: null, msg: 'Berhasil' };
};
const gantiSesi = () => m.cache.naikkanGenerasiSesi();

/** `useMutation` yang menjalankan opsi lewat TanStack sungguhan; dipasang sesudah `env.pasang`. */
const mutasiNyata = () => {
  globalThis.__uji.useMutation = (opsi) => ({
    mutate: (isi) => { jalan.push(new MutationObserver(env.qc, opsi).mutate(isi).catch(() => {})); },
    isPending: false,
  });
  globalThis.__uji.queryClient = env.qc;
};
const selesai = () => Promise.all(jalan);
const tandaiDaftar = () => env.qc.setQueryData(['bk-jurnal', {}], []);
const daftarDibuang = () => env.qc.getQueryState(['bk-jurnal', {}]).isInvalidated;

describe('Ubah catatan: simpan terikat pada sesi asal', () => {
  const bingkai = (pohon) => cariNama(pohon, 'BingkaiFormulir').props;
  const form = (pohon) => cariNama(pohon, 'JurnalForm')?.props;
  const sukses = (pohon) => cariNama(pohon, 'Alerts').props.success;
  const buka = async () => {
    const layar = env.pasang(m.ubah.default, {}, { params: { id: ID_JURNAL } });
    mutasiNyata();
    layar.render();
    await layar.tunggu();
    tandaiDaftar();
    return layar;
  };
  const simpan = async (layar, payload = { siswa_ids: [MURID.id] }) => {
    form(layar.render()).onSubmit(payload);
    await selesai();
  };

  it('normal: GET lalu PATCH, pesan berhasil, lalu kembali sesudah jeda', async () => {
    const layar = await buka();
    await simpan(layar);
    assert.equal(permintaan.length, 1);
    assert.equal(sukses(layar.render()), 'Tersimpan');
    assert.equal(daftarDibuang(), true);
    await jeda(1300);
    assert.deepEqual(env.pindah, [[-1]]);
  });

  it('sesi berganti selama GET pemeriksaan: PATCH tidak dikirim, tanpa efek', async () => {
    const layar = await buka();
    env.jawab = (url, p, metode) => { if (metode === 'get') gantiSesi(); return sehat(url); };
    await simpan(layar);
    assert.deepEqual(permintaan, []);
    assert.equal(daftarDibuang(), false);
  });

  it('sesi berganti sebelum GET dikirim: tidak ada permintaan sama sekali', async () => {
    const layar = await buka();
    const sebelum = ambil.length;
    sebelumKirim = gantiSesi;
    await simpan(layar);
    assert.equal(ambil.length, sebelum);
    assert.deepEqual(permintaan, []);
  });

  it('jawaban PATCH tiba sesudah sesi berganti: tanpa invalidasi, pesan, atau kembali', async () => {
    const layar = await buka();
    env.jawab = (url, p, metode) => { if (metode === 'patch') gantiSesi(); return sehat(url); };
    await simpan(layar);
    assert.equal(daftarDibuang(), false);
    assert.equal(sukses(layar.render()), '');
    await jeda(1300);
    assert.deepEqual(env.pindah, []);
  });

  it('sesi berganti selama jeda sesudah berhasil: tidak kembali', async () => {
    const layar = await buka();
    await simpan(layar);
    gantiSesi();
    await jeda(1300);
    assert.deepEqual(env.pindah, []);
  });

  it('dibongkar selama jeda: waktu kembali dibatalkan', async () => {
    const layar = await buka();
    await simpan(layar);
    layar.bongkar();
    await jeda(1300);
    assert.deepEqual(env.pindah, []);
  });

  it('dibongkar sebelum jawaban tiba: daftar tetap dimuat ulang, tanpa kembali', async () => {
    const layar = await buka();
    env.jawab = (url, p, metode) => { if (metode === 'patch') layar.bongkar(); return sehat(url); };
    await simpan(layar);
    assert.equal(daftarDibuang(), true);
    await jeda(1300);
    assert.deepEqual(env.pindah, []);
  });

  it('dikirim dua kali selama menunggu: satu GET dan satu PATCH; sesudah gagal boleh mencoba lagi', async () => {
    const layar = await buka();
    let gagal = true;
    env.jawab = (url, p, metode) => {
      if (metode === 'patch' && gagal) throw galat(500);
      return sehat(url);
    };
    const sebelum = ambil.length;
    const { onSubmit } = form(layar.render());
    onSubmit({});
    onSubmit({});
    await selesai();
    assert.equal(ambil.length - sebelum, 1);
    assert.equal(permintaan.length, 1);
    gagal = false;
    await simpan(layar);
    assert.equal(permintaan.length, 2);
    assert.equal(sukses(layar.render()), 'Tersimpan');
    // Sesudah berhasil, formulir yang menunggu ditutup tidak mengirim lagi.
    await simpan(layar);
    assert.equal(permintaan.length, 2);
  });

  it('PATCH 404: rincian diperiksa ulang dan isi catatan tidak tertinggal', async () => {
    const layar = await buka();
    let terhapus = false;
    env.jawab = (url, p, metode) => {
      if (metode === 'patch') terhapus = true;
      if (terhapus && url.includes('/jurnal/')) throw galat(404);
      return sehat(url);
    };
    await simpan(layar);
    await jeda(60);
    const pohon = layar.render();
    assert.equal(form(pohon), undefined);
    assert.match(JSON.stringify(pohon), /tidak lagi dapat dibuka/);
  });

  // Pembungkus formulir yang disembunyikan: ketikan bertahan karena formulirnya tidak dilepas.
  const tersembunyi = (pohon) => cariSemua(pohon, (el) => el.props.hidden === true && cariNama(el.props.children, 'JurnalForm')).length > 0;
  const gangguan = {
    'galat 500': () => { env.jawab = () => { throw galat(500); }; },
    'galat jaringan': () => { env.jawab = () => { throw galat(); }; },
  };
  for (const [nama, ganggu] of Object.entries(gangguan)) {
    it(`pemeriksaan ulang ${nama}: isi catatan tidak tampil, formulir tetap terpasang, lalu pulih`, async () => {
      const layar = await buka();
      let pohon = layar.render();
      assert.equal(tersembunyi(pohon), false);
      assert.match(bingkai(pohon).keterangan, /2026/);
      const kunci = cariNama(pohon, 'JurnalForm').key;
      ganggu();
      await env.qc.refetchQueries({ queryKey: ['bk-jurnal-detail'] });
      pohon = await layar.tunggu();
      assert.equal(tersembunyi(pohon), true);
      assert.equal(cariNama(pohon, 'JurnalForm').key, kunci);
      assert.equal(form(pohon).tahan, true);
      assert.equal(bingkai(pohon).keterangan, undefined);
      env.jawab = sehat;
      cariSemua(pohon, (el, n) => n === 'Alert' && el.props.severity === 'error')[0].props.action.props.onClick();
      await jeda();
      pohon = layar.render();
      assert.equal(tersembunyi(pohon), false);
      assert.equal(cariNama(pohon, 'JurnalForm').key, kunci);
    });
  }

  it('catatan milik guru lain: nama penulis tidak tertinggal saat pemeriksaan ulang gagal', async () => {
    env.jawab = (url) => (url.includes('/jurnal/') ? { data: { ...CATATAN, bisa_ubah: false } } : sehat(url));
    const layar = await buka();
    assert.match(JSON.stringify(layar.render()), /Guru Penulis/);
    env.jawab = () => { throw galat(500); };
    await env.qc.refetchQueries({ queryKey: ['bk-jurnal-detail'] });
    assert.doesNotMatch(JSON.stringify(await layar.tunggu()), /Guru Penulis/);
  });
});

describe('Izin baca: keputusan terikat pada sesi asal', () => {
  const pasang = () => {
    const efek = [];
    let hasil;
    const layar = env.pasang(() => {
      hasil = m.akses.useAksesRahasiaMutations({ onSuccess: (p) => efek.push(p), onError: (p) => efek.push(p) });
      return null;
    });
    mutasiNyata();
    layar.render();
    tandaiDaftar();
    return { efek, hasil: () => hasil };
  };
  const aksi = { minta: { id: ID_JURNAL, alasan: 'supervisi' }, putuskan: { id: ID_JURNAL, keputusan: 'disetujui' }, cabut: { id: ID_JURNAL } };

  for (const [nama, isi] of Object.entries(aksi)) {
    it(`${nama}: dua panggilan dalam satu putaran hanya satu permintaan; sesudah selesai atau gagal boleh lagi`, async () => {
      const { hasil } = pasang();
      let gagal = true;
      env.jawab = (url) => { if (gagal) throw galat(500); return sehat(url); };
      const sekaliGus = async () => {
        const { mutate } = hasil()[nama];
        mutate(isi);
        mutate(isi);
        await selesai();
      };
      await sekaliGus();
      assert.equal(permintaan.length, 1);
      gagal = false;
      await sekaliGus();
      assert.equal(permintaan.length, 2);
      await sekaliGus();
      assert.equal(permintaan.length, 3);
    });

    it(`${nama}: jawaban sesudah sesi berganti tidak menulis apa pun`, async () => {
      const { efek, hasil } = pasang();
      env.jawab = (url) => { gantiSesi(); return sehat(url); };
      hasil()[nama].mutate(isi);
      await selesai();
      assert.equal(permintaan.length, 1);
      assert.deepEqual(efek, []);
      assert.equal(daftarDibuang(), false);
    });

    it(`${nama}: sesi berganti sebelum dikirim, tanpa permintaan`, async () => {
      const { efek, hasil } = pasang();
      sebelumKirim = gantiSesi;
      hasil()[nama].mutate(isi);
      await selesai();
      assert.deepEqual(permintaan, []);
      assert.deepEqual(efek, []);
    });
  }
});

describe('Hapus catatan terikat pada sesi asal', () => {
  const buka = () => {
    const efek = [];
    const props = { sebaris: true, entri: { id: ID_JURNAL }, onClose() {}, onSuccess: (p) => efek.push(p), onError: (p) => efek.push(p) };
    const layar = env.pasang(m.hapus.default, props);
    mutasiNyata();
    tandaiDaftar();
    const hapus = () => cariSemua(layar.render(), (el) => el.props.variant === 'contained')[0].props.onClick();
    return { efek, hapus };
  };

  it('jawaban sesudah sesi berganti tidak menulis apa pun', async () => {
    const { efek, hapus } = buka();
    env.jawab = (url) => { gantiSesi(); return sehat(url); };
    hapus();
    await selesai();
    assert.equal(permintaan.length, 1);
    assert.deepEqual(efek, []);
    assert.equal(daftarDibuang(), false);
  });

  it('selagi menghapus, dialog tidak bisa ditutup (Esc dan klik di luar)', () => {
    let ditutup = 0;
    const props = { entri: { id: ID_JURNAL }, onClose: () => { ditutup += 1; }, onSuccess() {}, onError() {} };
    const layar = env.pasang(m.hapus.default, props);
    const tutupDialog = (sedang) => {
      globalThis.__uji.useMutation = () => ({ mutate() {}, isPending: sedang });
      cariNama(layar.render(), 'Dialog').props.onClose?.({}, 'escapeKeyDown');
    };
    tutupDialog(true);
    assert.equal(ditutup, 0);
    tutupDialog(false);
    assert.equal(ditutup, 1);
  });

  it('dua klik dalam satu putaran hanya satu DELETE; dialog yang tetap terpasang bisa menghapus catatan berikutnya', async () => {
    const { efek } = buka();
    let gagal = true;
    env.jawab = (url) => { if (gagal) throw galat(500); return sehat(url); };
    const dua = async () => {
      const layar = env.pasang(m.hapus.default, { sebaris: true, entri: { id: ID_JURNAL }, onClose() {}, onSuccess: (p) => efek.push(p), onError: (p) => efek.push(p) });
      mutasiNyata();
      const { onClick } = cariSemua(layar.render(), (el) => el.props.variant === 'contained')[0].props;
      onClick();
      onClick();
      await selesai();
      return onClick;
    };
    const onClick = await dua();
    assert.equal(permintaan.length, 1);
    gagal = false;
    onClick();
    await selesai();
    assert.equal(permintaan.length, 2);
    onClick();
    await selesai();
    assert.equal(permintaan.length, 3);
  });

  it('sesi berganti sebelum dikirim: tanpa permintaan', async () => {
    const { efek, hapus } = buka();
    sebelumKirim = gantiSesi;
    hapus();
    await selesai();
    assert.deepEqual(permintaan, []);
    assert.deepEqual(efek, []);
  });
});

describe('Tim BK: mutasi terikat pada sesi asal', () => {
  const nonaktif = { id: 'bk-b', aktif: false, pegawai: { nama: 'Guru Dua' }, kelas: [] };
  const bukaDaftar = () => {
    const toast = [];
    globalThis.__uji = {
      konteks: (t) => toast.push(t),
      queryClient: { invalidateQueries: ({ queryKey }) => dibuang.push(queryKey[0]) },
      useQuery: ({ queryKey }) => {
        if (queryKey[0] === 'konteks' || queryKey[0] === 'bk-konteks') return { data: { id: 'bk-a', is_koordinator: true, aktif: true } };
        return { data: queryKey[0] === 'bk-tim' ? { list: [nonaktif], kelasTanpaBk: [] } : [], isLoading: false, isError: false };
      },
      useMutation: (opsi) => ({
        mutate: (isi) => { jalan.push(new MutationObserver(env.qc, opsi).mutate(isi).catch(() => {})); },
        isPending: false,
      }),
    };
    const layar = renderDangkal(m.tim.IsiTimBk);
    const aktifkan = () => cariNama(layar.render(), 'PetaKelas').props.onToggleAktif(nonaktif);
    return { toast, aktifkan };
  };

  it('ubah status: jawaban sesudah sesi berganti tidak menampilkan apa pun', async () => {
    const { toast, aktifkan } = bukaDaftar();
    env.jawab = (url) => { gantiSesi(); return sehat(url); };
    aktifkan();
    await selesai();
    assert.equal(permintaan.length, 1);
    assert.deepEqual(toast, []);
    assert.deepEqual(dibuang, []);
  });

  it('ubah status: sesi berganti sebelum dikirim, tanpa permintaan', async () => {
    const { toast, aktifkan } = bukaDaftar();
    sebelumKirim = gantiSesi;
    aktifkan();
    await selesai();
    assert.deepEqual(permintaan, []);
    assert.deepEqual(toast, []);
  });

  it('ubah status: dua panggilan dalam satu putaran hanya satu permintaan; sesudah selesai boleh lagi', async () => {
    const { aktifkan } = bukaDaftar();
    aktifkan();
    aktifkan();
    await selesai();
    assert.equal(permintaan.length, 1);
    aktifkan();
    await selesai();
    assert.equal(permintaan.length, 2);
  });

  const ANGGOTA = { id: 'bk-a', pegawai: { nama: 'Guru Satu' }, kelas: [{ id: 1, nama: 'K1' }] };
  for (const [mode, anggota] of [['tambah anggota', null], ['atur kelas', ANGGOTA]]) {
    const bukaForm = () => {
      const berhasil = [];
      const layar = env.pasang(m.formTim.default, { anggota, onClose() {}, onSuccess: (p) => berhasil.push(p) });
      mutasiNyata();
      // Mode tambah: pegawai dipilih dulu.
      if (!anggota) cariNama(layar.render(), 'Dropdown').props.onPilih('5');
      const kirim = () => cariNama(layar.render(), 'DialogTim').props.onUtama;
      return { berhasil, kirim };
    };

    it(`${mode}: jawaban sesudah sesi berganti tidak menutup atau memberi pesan`, async () => {
      const { berhasil, kirim } = bukaForm();
      env.jawab = (url, p, metode) => { if (metode !== 'get') gantiSesi(); return sehat(url); };
      kirim()();
      await selesai();
      assert.equal(permintaan.length, 1);
      assert.deepEqual(berhasil, []);
    });

    it(`${mode}: sesi berganti sebelum dikirim, tanpa permintaan`, async () => {
      const { berhasil, kirim } = bukaForm();
      sebelumKirim = (metode) => { if (metode !== 'get') gantiSesi(); };
      kirim()();
      await selesai();
      assert.deepEqual(permintaan, []);
      assert.deepEqual(berhasil, []);
    });

    it(`${mode}: dikirim dua kali selama menunggu hanya satu permintaan; sesudah gagal boleh lagi`, async () => {
      const { berhasil, kirim } = bukaForm();
      let gagal = true;
      env.jawab = (url, p, metode) => { if (metode !== 'get' && gagal) throw galat(500); return sehat(url); };
      const simpan = kirim();
      simpan();
      simpan();
      await selesai();
      assert.equal(permintaan.length, 1);
      gagal = false;
      kirim()();
      await selesai();
      assert.equal(permintaan.length, 2);
      assert.equal(berhasil.length, 1);
    });
  }
});

describe('Permintaan izin baca: tidak ada salinan lama saat pemeriksaan gagal', () => {
  const PRIVAT = /Murid Uji Akses|Judul catatan uji|ALASAN-UJI/;
  const buka = () => env.pasang(m.banner.default, { timezone: 'Asia/Jakarta' });
  const teks = (pohon) => JSON.stringify(pohon);
  const tinjau = (pohon) => cariSemua(pohon, (el) => el.props.variant === 'outlined' && el.props.onClick && el.props.children === 'Tinjau')[0];
  const dialogTerbuka = async () => {
    const layar = buka();
    layar.render();
    await layar.tunggu();
    tinjau(layar.render()).props.onClick();
    assert.match(teks(layar.render()), PRIVAT);
    return layar;
  };

  for (const [nama, ganggu] of Object.entries(GANGGUAN)) {
    it(`dibuka lagi saat ${nama}: banner tidak memakai daftar pembukaan sebelumnya`, async () => {
      const lama = buka();
      lama.render();
      assert.ok(tinjau(await lama.tunggu()));
      lama.bongkar();
      ganggu(env);
      const layar = buka();
      const awal = layar.render();
      assert.equal(awal, null);
      await jeda(60);
      assert.equal(layar.render(), null);
    });
  }

  it('pemeriksaan ulang gagal dengan dialog terbuka: nama, judul, alasan hilang; ada coba lagi, lalu pulih', async () => {
    const layar = await dialogTerbuka();
    env.jawab = () => { throw galat(500); };
    await env.qc.refetchQueries({ queryKey: ['bk-akses-rahasia'] });
    let pohon = await layar.tunggu();
    assert.doesNotMatch(teks(pohon), PRIVAT);
    assert.doesNotMatch(teks(pohon), /Semua permintaan sudah diputuskan/);
    assert.equal(tinjau(pohon), undefined);
    env.jawab = sehat;
    cariSemua(pohon, (el, n) => n === 'Alert' && el.props.severity === 'error')[0].props.action.props.onClick();
    await jeda();
    pohon = layar.render();
    assert.match(teks(pohon), PRIVAT);
    assert.ok(tinjau(pohon));
  });

  it('satu permintaan daftar per pembukaan, berapa pun barisnya', async () => {
    env.jawab = () => ({ data: { masuk: [IZIN, { ...IZIN, id: 'x2' }, { ...IZIN, id: 'x3' }], keluar: [] } });
    const layar = await dialogTerbuka();
    layar.render();
    assert.equal(ambil.length, 1);
  });
});
