// Rincian tindak lanjut di dasbor: "Tandai selesai" mengganti seluruh catatan, jadi hanya dikirim dari rincian terbaru
// yang boleh diubah dari akun ini, pada sesi yang memulainya (interceptor permintaan dan MutationObserver NYATA).
import { afterEach, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { MutationObserver, onlineManager } from '@tanstack/react-query';
import { cariNama, cariSemua, muatModulUji, teksPohon } from '../../../utils/ujiKomponen.js';
import { ID_JURNAL, TIRUAN_BK, buatLingkungan, catatan, galat, jeda } from '../../../components/jurnal-bk/ujiBk.js';

let m;
before(async () => {
  m = await muatModulUji({
    dialog: 'src/apps/guru-bk/dasbor/DialogTindakLanjut.jsx',
    cache: 'src/utils/cacheSesi.js',
    interceptor: 'src/utils/axiosInterceptors.js',
  }, {
    tiruan: {
      ...TIRUAN_BK,
      '(^|/)axiosInstance(\\.js)?$': 'export default { get: (...a) => globalThis.__klien.get(...a), patch: (...a) => globalThis.__klien.patch(...a) };',
    },
  });
});

let env;
let rincian;
let patch;
let jalan;
let toast;
let tutup;
let profil;

beforeEach(() => {
  env = buatLingkungan();
  rincian = catatan({ rahasia: false, bisa_ubah: true, tindak_lanjut: { rencana: 'RENCANA-UJI', tanggal: '2026-12-02' } });
  env.jawab = () => ({ data: rincian });
  patch = [];
  jalan = [];
  toast = [];
  tutup = 0;
  profil = [];
  const interceptor = m.interceptor.buatRequestInterceptor({ getAccessToken: () => null, isTokenExpired: () => false, forceLogout() {} });
  const lewat = (metode) => async (url, a, b) => {
    const [badan, konfig] = metode === 'get' ? [undefined, a] : [a, b];
    await interceptor({ ...konfig, url });
    if (metode === 'get') env.panggilan.push({ url });
    else patch.push({ url, badan });
    return { data: await env.jawab(url, undefined, metode) };
  };
  globalThis.__klien = { get: lewat('get'), patch: lewat('patch') };
  // Terpasang seperti di aplikasi: kueri yang terjeda dilanjutkan saat daring lagi.
  env.qc.mount();
});
// Instans onlineManager milik bundel uji dan milik Node diubah bersama, seperti satu peramban.
const daring = (nilai) => {
  onlineManager.setOnline(nilai);
  (globalThis.__onlineManagerUji || []).forEach((o) => o.setOnline(nilai));
};
afterEach(() => { daring(true); env.qc.unmount(); env.tutup(); });

const buka = async () => {
  const layar = env.pasang(m.dialog.default, {
    pembuka: { id: ID_JURNAL }, timezone: 'Asia/Jakarta', hariIni: '2026-12-23',
    onClose: () => { tutup += 1; }, onProfil: (s) => profil.push(s.id),
  });
  globalThis.__uji.konteks = (t) => toast.push(t);
  globalThis.__uji.useMutation = (opsi) => {
    const ref = globalThis.__ujiKait.useRef(null);
    ref.current ??= new MutationObserver(env.qc, opsi);
    ref.current.setOptions(opsi);
    const hasil = ref.current.getCurrentResult();
    return { ...hasil, mutate: () => { jalan.push(ref.current.mutate().catch(() => {})); } };
  };
  layar.render();
  await layar.tunggu();
  env.qc.setQueryData(['bk-jurnal', {}], []);
  return layar;
};
const dialog = (pohon) => cariNama(pohon, 'DialogBk').props;
const tombolSelesai = (layar) => dialog(layar.render()).utama;
const tombolProfil = (pohon) => cariSemua(pohon, (el) => el.props['aria-label']?.startsWith('Buka profil'))[0];
const tandai = async (layar) => {
  tombolSelesai(layar).props.onClick();
  await Promise.all(jalan);
};
const pesanGalatDialog = (layar) => dialog(layar.render()).galat?.props.children;
const daftarDibuang = () => env.qc.getQueryState(['bk-jurnal', {}]).isInvalidated;
const isi = (layar) => teksPohon(dialog(layar.render()).children);

describe('Rincian tindak lanjut: muat', () => {
  it('rincian tampil dari jawaban server dengan Tandai selesai', async () => {
    const layar = await buka();
    assert.equal(dialog(layar.render()).judul, 'Judul catatan uji');
    assert.ok(tombolSelesai(layar));
    assert.equal(env.panggilan.length, 1);
  });

  for (const status of [403, 404]) {
    it(`${status}: isi tidak tampil dan tidak ada Tandai selesai`, async () => {
      env.jawab = () => { throw galat(status); };
      const layar = await buka();
      assert.match(isi(layar), /tidak lagi dapat dibuka/);
      assert.equal(tombolSelesai(layar), undefined);
    });
  }

  it('500: pesan gagal dengan Coba lagi, lalu pulih', async () => {
    env.jawab = () => { throw galat(500); };
    const layar = await buka();
    await jeda(60);
    let pohon = layar.render();
    assert.equal(tombolSelesai(layar), undefined);
    env.jawab = () => ({ data: rincian });
    cariSemua(pohon, (el, n) => n === 'Alert' && el.props.severity === 'error')[0].props.action.props.onClick();
    await jeda();
    pohon = layar.render();
    assert.equal(dialog(pohon).judul, 'Judul catatan uji');
    assert.ok(tombolSelesai(layar));
  });
});

describe('Tandai selesai', () => {
  it('sukses: rincian terbaru dikirim lengkap, daftar dimuat ulang, toast, dialog ditutup', async () => {
    const layar = await buka();
    rincian = { ...rincian, judul: 'Judul terbaru' };
    await tandai(layar);
    assert.equal(patch.length, 1);
    assert.deepEqual(
      [patch[0].badan.judul, patch[0].badan.status, patch[0].badan.tindak_lanjut, patch[0].badan.siswa_ids.length],
      ['Judul terbaru', 'selesai', null, 1],
    );
    assert.equal(daftarDibuang(), true);
    assert.deepEqual(toast, [{ judul: 'Tindak lanjut selesai', teks: '"Judul terbaru" ditandai selesai.' }]);
    assert.equal(tutup, 1);
  });

  it('sudah selesai di server: tanpa PATCH, daftar dimuat ulang, dialog ditutup dengan kabar', async () => {
    const layar = await buka();
    rincian = { ...rincian, status: { kode: 'selesai' } };
    await tandai(layar);
    assert.deepEqual(patch, []);
    assert.equal(daftarDibuang(), true);
    assert.deepEqual(toast.map((t) => t.judul), ['Tindak lanjut sudah selesai']);
    assert.equal(tutup, 1);
  });

  const TIDAK_BOLEH = {
    'tidak bisa diubah': { bisa_ubah: false },
    terbatas: { terbatas: true, uraian: null, tindakan: null, hasil: null },
  };
  for (const [nama, ubah] of Object.entries(TIDAK_BOLEH)) {
    it(`rincian terbaru ${nama}: tanpa PATCH, dijelaskan, dan tampilan diperbarui`, async () => {
      const layar = await buka();
      rincian = { ...rincian, ...ubah };
      await tandai(layar);
      await jeda(40);
      assert.deepEqual(patch, []);
      assert.match(pesanGalatDialog(layar), /tidak lagi dapat diubah/);
      assert.equal(tombolSelesai(layar), undefined);
      assert.equal(tutup, 0);
      assert.deepEqual(toast, []);
    });
  }

  it('rincian terbaru tanpa murid: tanpa PATCH, dengan sebab yang jelas', async () => {
    const layar = await buka();
    rincian = { ...rincian, siswa: [] };
    await tandai(layar);
    await jeda(40);
    assert.deepEqual(patch, []);
    assert.match(pesanGalatDialog(layar), /belum memuat murid, jadi belum ditandai selesai/);
    assert.equal(tutup, 0);
    assert.deepEqual(toast, []);
  });

  for (const [nama, data] of [['kosong', null], ['tanpa daftar murid', { id: ID_JURNAL, bisa_ubah: true }]]) {
    it(`rincian terbaru ${nama}: tanpa PATCH`, async () => {
      const layar = await buka();
      env.jawab = () => ({ data });
      await tandai(layar);
      assert.deepEqual(patch, []);
      assert.match(pesanGalatDialog(layar), /belum ditandai selesai/);
      assert.equal(tutup, 0);
    });
  }

  for (const [nama, status] of [['403', 403], ['404', 404]]) {
    it(`pemeriksaan sebelum kirim ${nama}: tanpa PATCH, isi dibuang dari dialog`, async () => {
      const layar = await buka();
      env.jawab = () => { throw galat(status); };
      await tandai(layar);
      await jeda(60);
      assert.deepEqual(patch, []);
      assert.match(isi(layar), /tidak lagi dapat dibuka/);
      assert.equal(tutup, 0);
    });
  }

  for (const [nama, status] of [['galat 500', 500], ['galat jaringan', undefined]]) {
    it(`pemeriksaan sebelum kirim ${nama}: tanpa PATCH, isi tidak tertinggal, boleh dicoba lagi`, async () => {
      const layar = await buka();
      env.jawab = () => { throw galat(status); };
      await tandai(layar);
      await jeda(60);
      assert.deepEqual(patch, []);
      assert.equal(pesanGalatDialog(layar), 'Catatan gagal ditandai selesai.');
      assert.doesNotMatch(JSON.stringify(layar.render()), /ISI-URAIAN|Judul catatan uji/);
      env.jawab = () => ({ data: rincian });
      cariSemua(layar.render(), (el) => el.props.children === 'Coba lagi')[0].props.onClick();
      await jeda(40);
      await tandai(layar);
      assert.equal(patch.length, 1);
    });
  }

  it('luring: tanpa PATCH, juga sesudah daring lagi', async () => {
    const layar = await buka();
    const tombol = tombolSelesai(layar);
    daring(false);
    tombol.props.onClick();
    await jeda(40);
    daring(true);
    await Promise.all(jalan);
    assert.deepEqual(patch, []);
    assert.match(pesanGalatDialog(layar), /luring/);
    assert.equal(tutup, 0);
  });

  it('sesi berganti selama pemeriksaan: tanpa PATCH dan tanpa efek', async () => {
    const layar = await buka();
    env.jawab = () => { m.cache.naikkanGenerasiSesi(); return { data: rincian }; };
    await tandai(layar);
    assert.deepEqual(patch, []);
    assert.deepEqual(toast, []);
    assert.equal(tutup, 0);
    assert.equal(daftarDibuang(), false);
  });

  it('jawaban PATCH tiba sesudah sesi berganti: tanpa efek selesai; dialog ditutup oleh pergantian sesi', async () => {
    const layar = await buka();
    env.jawab = (url, p, metode) => { if (metode === 'patch') m.cache.naikkanGenerasiSesi(); return { data: rincian }; };
    await tandai(layar);
    assert.deepEqual(toast, []);
    assert.equal(daftarDibuang(), false);
    assert.equal(tutup, 0);
    assert.equal(dialog(layar.render()).open, false);
    assert.equal(tutup, 1);
  });

  it('Buka profil nonaktif selama menyimpan', async () => {
    const layar = await buka();
    let lepas;
    env.jawab = (url, p, metode) => (metode === 'patch' ? new Promise((r) => { lepas = r; }) : { data: rincian });
    assert.ok(!tombolProfil(layar.render()).props.disabled);
    tombolSelesai(layar).props.onClick();
    await jeda(40);
    assert.equal(tombolProfil(layar.render()).props.disabled, true);
    lepas({ data: {} });
    await Promise.all(jalan);
  });
});
