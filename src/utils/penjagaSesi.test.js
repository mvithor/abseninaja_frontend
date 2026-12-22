// Penjaga sesi semua portal (SES-W butir 1): dua tab dengan store Redux, reducer, dan Redux Persist NYATA yang berbagi satu
// penyimpanan tiruan (peristiwa `storage` dikirim ke tab lain seperti peramban). Tiap tab memuat bundel modulnya sendiri,
// jadi generasi sesi dan cache tiap tab terpisah seperti di dua tab sungguhan.
import { Buffer } from 'node:buffer';
import { afterEach, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient } from '@tanstack/react-query';
import { muatModulUji } from './ujiKomponen.js';

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const SEKARANG = () => Math.floor(Date.now() / 1000);
// `exp` bawaan dibekukan saat berkas dimuat: klaim yang sama selalu menghasilkan token yang sama, walau detik berganti.
const EXP_BAWAAN = SEKARANG() + 3600;
const token = (klaim, exp = EXP_BAWAAN) => `${b64({ alg: 'none' })}.${b64({ ...klaim, exp })}.x`;

const KEPALA = { kode: 'kepala_sekolah', label: 'Kepala Sekolah', portal: '/dashboard/kepala-sekolah', tahun_ajaran_id: null };
const GURU = { kode: 'guru_mapel', label: 'Guru Mapel', portal: '/dashboard/guru-sekolah', tahun_ajaran_id: null };

const adminA = (extra = {}) => ({
  name: 'Admin A', role: 'admin sekolah', userId: 1, deviceId: 'perangkat-1',
  accessToken: token({ userId: 1, role: 'admin sekolah', email: 'a@sekolah.test', timezone_sekolah: 'Asia/Makassar', sekolah_id: 10 }),
  sekolahNama: 'Sekolah Sepuluh', ...extra,
});
const adminB = (extra = {}) => ({
  name: 'Admin B', role: 'admin sekolah', userId: 2, deviceId: 'perangkat-2',
  accessToken: token({ userId: 2, role: 'admin sekolah', sekolah_id: 20 }), sekolahNama: 'Sekolah Dua Puluh', ...extra,
});
const kepala = (userId, extra = {}) => ({
  name: `Kepala ${userId}`, role: 'pegawai', userId, deviceId: `perangkat-${userId}`,
  accessToken: token({ userId, role: 'pegawai', sekolah_id: 10 }), daftarPersona: [KEPALA], ...extra,
});

const jeda = (ms = 8) => new Promise((r) => { setTimeout(r, ms); });

const MODUL = {
  penjaga: 'src/utils/penjagaSesi.js',
  cache: 'src/utils/cacheSesi.js',
  user: 'src/store/apps/user/userSlice.js',
  pendaftaran: 'src/store/apps/pendaftaran-sekolah/pendaftaranSekolahSlice.jsx',
  customizer: 'src/store/customizer/CustomizerSlice.js',
  sidebar: 'src/store/apps/sidebar/sidebarSlice.js',
  persistensi: 'src/store/persistensi.js',
  kepemilikan: 'src/utils/kepemilikanSesi.js',
  adaptor: 'src/store/penyimpananBerpemilik.js',
  persist: 'redux-persist',
  rtk: '@reduxjs/toolkit',
  redux: 'redux',
};

let bundelA;
let bundelB;
before(async () => {
  [bundelA, bundelB] = await Promise.all([muatModulUji(MODUL), muatModulUji(MODUL)]);
});

/** Penyimpanan bersama: tulis dari satu tab mengirim peristiwa `storage` ke tab lain, seperti peramban. */
function penyimpananBersama() {
  const isi = new Map();
  const area = { nama: 'localStorage' };
  const tab = new Set();
  const tulisan = [];
  // Kunci yang penulisannya ditolak penyimpanan (kuota penuh, akses ditolak): `setItem` melempar.
  const menolakTulis = new Set();
  const kirim = (dari, key, newValue, oldValue) => tab.forEach((t) => { if (t !== dari) t.terima({ key, newValue, oldValue, storageArea: area }); });
  return {
    isi,
    area,
    tulisan,
    daftar: (t) => tab.add(t),
    lepas: (t) => tab.delete(t),
    baca: (k) => isi.get(k) ?? null,
    /** Penyimpanan sinkron bergaya localStorage tanpa pemilik (untuk migrasi saat boot). */
    sinkronBersama: () => ({ getItem: (k) => isi.get(k) ?? null, setItem: (k, v) => { isi.set(k, v); }, removeItem: (k) => { isi.delete(k); } }),
    menolakTulis,
    tulis(dari, k, v) {
      if (menolakTulis.has(k)) throw Object.assign(new Error('QuotaExceededError'), { name: 'QuotaExceededError' });
      const lama = isi.get(k) ?? null;
      tulisan.push({ tab: dari.nama, kunci: k, nilai: v });
      if (lama === v) return;
      isi.set(k, v);
      kirim(dari, k, v, lama);
    },
    hapus(dari, k) {
      const lama = isi.get(k) ?? null;
      tulisan.push({ tab: dari.nama, kunci: k, nilai: null });
      isi.delete(k);
      if (lama !== null) kirim(dari, k, null, lama);
    },
    bersihSemua(dari) {
      isi.clear();
      tab.forEach((t) => { if (t !== dari) t.terima({ key: null, newValue: null, oldValue: null, storageArea: area }); });
    },
  };
}

function buatTarget() {
  const pendengar = new Map();
  return {
    visibilityState: 'visible',
    addEventListener: (jenis, fn) => { if (!pendengar.has(jenis)) pendengar.set(jenis, new Set()); pendengar.get(jenis).add(fn); },
    removeEventListener: (jenis, fn) => pendengar.get(jenis)?.delete(fn),
    pancarkan(peristiwa, jenis = 'storage') { [...(pendengar.get(jenis) ?? [])].forEach((fn) => fn(peristiwa)); },
    jumlah: (jenis = 'storage') => pendengar.get(jenis)?.size ?? 0,
  };
}

/**
 * Satu tab: store dengan `persistReducer` nyata (konfigurasi aplikasi, penyimpanan = penyimpanan bersama), `persistStore`,
 * pembersih sesi dan penjaga sesi seperti di `index.jsx`.
 */
async function buatTab(nama, m, bersama, {
  pasangPenjaga = true, jedaPeriksaMs = 0, bacaLangsung = true, adaptorPolos = false,
} = {}) {
  const tab = { nama, m, qc: new QueryClient(), target: buatTarget(), dokumen: buatTarget(), muatUlang: 0, berakhir: 0 };
  // Peristiwa storage dapat ditahan (model pengiriman tertunda) lalu dilepas dalam urutan semula.
  let ditahan = false;
  const antrean = [];
  tab.terima = (e) => { if (ditahan) antrean.push(e); else tab.target.pancarkan(e); };
  tab.tahanPeristiwa = () => { ditahan = true; };
  tab.lepasPeristiwa = () => { ditahan = false; while (antrean.length) tab.target.pancarkan(antrean.shift()); };
  // Penyimpanan sinkron tab ini di atas penyimpanan bersama, dibungkus adaptor berpemilik seperti di aplikasi (Store.js).
  const sinkron = {
    getItem: (k) => bersama.baca(k),
    setItem: (k, v) => bersama.tulis(tab, k, v),
    removeItem: (k) => bersama.hapus(tab, k),
  };
  tab.sinkron = sinkron;
  tab.kepemilikan = m.kepemilikan.buatKepemilikanSesi();
  // Kunci sesi: adaptor berpemilik (kontrol negatif: adaptor polos tanpa pemeriksaan). Kunci preferensi: adaptor polos.
  const polos = {
    getItem: async (k) => sinkron.getItem(k), setItem: async (k, v) => sinkron.setItem(k, v), removeItem: async (k) => sinkron.removeItem(k),
  };
  tab.store = m.rtk.configureStore({
    reducer: m.persistensi.buatReducerAkar(
      { user: m.user.default, customizer: m.customizer.default, sidebar: m.sidebar.default, pendaftaran: m.pendaftaran.default },
      {
        penyimpananSesi: adaptorPolos ? polos : m.adaptor.buatPenyimpananBerpemilik(sinkron, tab.kepemilikan),
        penyimpananPreferensi: polos,
        opsiTambahan: { timeout: 0 },
      },
    ),
    middleware: (gdm) => gdm({ serializableCheck: false, immutableCheck: false }),
  });
  m.kepemilikan.hubungkanKeStore(tab.kepemilikan, tab.store);
  tab.persistor = m.persist.persistStore(tab.store);
  await new Promise((resolve) => {
    if (tab.persistor.getState().bootstrapped) resolve();
    else tab.persistor.subscribe(() => { if (tab.persistor.getState().bootstrapped) resolve(); });
  });
  // Tulis awal (keadaan hasil rehidrasi) selesai sebelum skenario berjalan, seperti tab yang sudah lama terbuka.
  await tab.persistor.flush();
  bersama.daftar(tab);
  tab.lepasPembersih = m.cache.pasangPembersihCacheSesi({ store: tab.store, queryClient: tab.qc });
  if (pasangPenjaga) {
    tab.lepasPenjaga = m.penjaga.pasangPenjagaSesi({
      store: tab.store,
      queryClient: tab.qc,
      kepemilikan: tab.kepemilikan,
      targetPenyimpanan: tab.target,
      areaPenyimpanan: bersama.area,
      targetDokumen: tab.dokumen,
      bacaPenyimpanan: bacaLangsung ? () => bersama.baca(m.penjaga.KUNCI_SESI) : undefined,
      muatUlang: () => { tab.muatUlang += 1; },
      saatSesiBerakhir: () => { tab.berakhir += 1; tab.store.dispatch(m.user.clearUser()); },
      jedaPeriksaMs,
    });
  }
  // Peristiwa seperti dari peramban (area localStorage). Peristiwa hanyalah sinyal: isi yang dibaca penjaga adalah isi penyimpanan.
  tab.kirim = (e) => tab.target.pancarkan({ storageArea: bersama.area, ...e });
  tab.masuk = async (akun) => { tab.store.dispatch(m.user.setUser(akun)); await tab.persistor.flush(); await jeda(); };
  tab.keluar = async () => { tab.store.dispatch(m.user.clearUser()); await tab.persistor.purge(); await jeda(); };
  tab.user = () => tab.store.getState().user;
  tab.bongkar = () => { tab.lepasPenjaga?.(); tab.lepasPembersih(); bersama.lepas(tab); tab.qc.clear(); };
  return tab;
}

/**
 * Tab VERSI SEBELUM SES-W: satu persistReducer 'root' tanpa daftar izin (seluruh irisan, termasuk `user` utuh dan `pendaftaran`),
 * tanpa penjaga dan tanpa adaptor berpemilik; keluar = `purge` lalu `localStorage.clear()`. Redux Persist NYATA.
 */
async function buatTabLama(nama, m, bersama) {
  const tab = { nama, m, muatUlang: 0, peristiwa: [] };
  tab.terima = (e) => { tab.peristiwa.push(e); };
  const polos = {
    getItem: async (k) => bersama.baca(k),
    setItem: async (k, v) => { bersama.tulis(tab, k, v); },
    removeItem: async (k) => { bersama.hapus(tab, k); },
  };
  const akar = m.redux.combineReducers({
    user: m.user.default, customizer: m.customizer.default, sidebar: m.sidebar.default, pendaftaran: m.pendaftaran.default,
  });
  tab.store = m.rtk.configureStore({
    reducer: m.persist.persistReducer({ key: 'root', storage: polos, timeout: 0 }, akar),
    middleware: (gdm) => gdm({ serializableCheck: false, immutableCheck: false }),
  });
  tab.persistor = m.persist.persistStore(tab.store);
  await new Promise((resolve) => {
    if (tab.persistor.getState().bootstrapped) resolve();
    else tab.persistor.subscribe(() => { if (tab.persistor.getState().bootstrapped) resolve(); });
  });
  await tab.persistor.flush();
  bersama.daftar(tab);
  tab.masuk = async (akun) => { tab.store.dispatch(m.user.setUser(akun)); await tab.persistor.flush(); await jeda(); };
  tab.keluar = async () => { tab.store.dispatch(m.user.clearUser()); await tab.persistor.purge(); bersama.bersihSemua(tab); await jeda(); };
  tab.ubahTema = async (tema) => { tab.store.dispatch(m.customizer.setTheme(tema)); await tab.persistor.flush(); await jeda(); };
  tab.user = () => tab.store.getState().user;
  tab.bongkar = () => { bersama.lepas(tab); };
  return tab;
}

const sesiTersimpan = (bersama) => bundelA.penjaga.bacaSesiDariPenyimpanan(bersama.baca('persist:root'));

const isiCachePrivat = (qc) => {
  qc.setQueryData(['siswa-paged', 1], { daftar: [{ nama: 'Murid Rahasia' }] });
  qc.setQueryData(['kepala-sekolah', 7, 'perlu-perhatian', 'absen'], { daftar: [{ nama: 'Murid Perhatian' }] });
  qc.setQueryData(['konteks', 1, '/api/v1/konteks'], { persona: [] });
};

let bersama;
let tabs;
const tab = async (...argumen) => { const t = await buatTab(...argumen); tabs.push(t); return t; };
const tabLama = async (...argumen) => { const t = await buatTabLama(...argumen); tabs.push(t); return t; };
beforeEach(() => { bersama = penyimpananBersama(); tabs = []; });
afterEach(() => { tabs.forEach((t) => t.bongkar()); });

describe('admin sekolah di tab A, keluar di tab B', () => {
  it('tab A (bukan kepala sekolah) menghentikan sesinya, mengosongkan cache, dan tidak menulis ke penyimpanan', async () => {
    const a = await tab('A', bundelA, bersama);
    await a.masuk(adminA());
    const b = await tab('B', bundelB, bersama);
    assert.equal(b.user().userId, 1, 'tab B merehidrasi sesi admin dari penyimpanan');
    isiCachePrivat(a.qc);
    const generasi = a.m.cache.ambilGenerasiSesi();
    const sebelumTulis = bersama.tulisan.length;

    await b.keluar();

    assert.equal(a.user().accessToken, null, 'sesi tab A berakhir tanpa menunggu aksi lain');
    assert.equal(a.qc.getQueryCache().getAll().length, 0, 'cache privat tab A kosong');
    assert.equal(a.muatUlang, 1, 'tab A memuat ulang untuk merehidrasi dari penyimpanan');
    assert.ok(a.m.cache.ambilGenerasiSesi() > generasi, 'generasi sesi naik');
    assert.equal(a.persistor.getState().bootstrapped, true);
    assert.equal(bersama.tulisan.slice(sebelumTulis).filter((t) => t.tab === 'A' && t.kunci === 'persist:root').length, 0, 'tab A tidak menulis apa pun ke penyimpanan');
    assert.equal(sesiTersimpan(bersama)?.accessToken ?? null, null, 'penyimpanan tetap kosong seperti yang ditinggalkan tab B');
  });

  it('tab yang penyimpanannya kosong (keluar penuh) lewat storage.clear: sesi tab A berakhir', async () => {
    const a = await tab('A', bundelA, bersama);
    await a.masuk(adminA());
    isiCachePrivat(a.qc);
    bersama.isi.clear();
    a.kirim({ key: null, newValue: null, oldValue: null });
    assert.equal(a.user().accessToken, null);
    assert.equal(a.qc.getQueryCache().getAll().length, 0);
    assert.equal(a.muatUlang, 1);
  });

  it('isi tanpa token (kunci ada tetapi tanpa sesi) dianggap sesi sudah berakhir', async () => {
    for (const nilai of [JSON.stringify({ user: JSON.stringify({ userId: 1 }) }), JSON.stringify({})]) {
      const sendiri = penyimpananBersama();
      const a = await tab('A', bundelA, sendiri);
      await a.masuk(adminA());
      sendiri.isi.set('persist:root', nilai);
      a.target.pancarkan({ key: 'persist:root', newValue: nilai, storageArea: sendiri.area });
      assert.equal(a.user().accessToken, null, nilai);
      assert.equal(a.muatUlang, 1);
    }
  });

  it('isi rusak (bukan JSON) bukan bukti sesi hilang: sesi tab tidak diputus', async () => {
    const a = await tab('A', bundelA, bersama);
    await a.masuk(adminA());
    bersama.isi.set('persist:root', '{bukan json');
    a.kirim({ key: 'persist:root', newValue: '{bukan json' });
    assert.ok(a.user().accessToken);
    assert.equal(a.muatUlang, 0);
  });
});

describe('ganti akun di tab lain', () => {
  it('admin di tab A, tab B masuk sebagai admin lain: tab A berhenti dan sesi tab B tetap utuh di penyimpanan', async () => {
    const a = await tab('A', bundelA, bersama);
    await a.masuk(adminA());
    const b = await tab('B', bundelB, bersama);
    isiCachePrivat(a.qc);
    const akunLain = adminB();

    await b.masuk(akunLain);

    assert.equal(a.user().accessToken, null);
    assert.equal(a.qc.getQueryCache().getAll().length, 0);
    assert.equal(a.muatUlang, 1);
    await a.persistor.flush();
    await jeda();
    assert.equal(sesiTersimpan(bersama).userId, 2, 'penyimpanan tetap milik tab B');
    assert.equal(sesiTersimpan(bersama).accessToken, akunLain.accessToken);
    // Muat ulang tab A: rehidrasi dari penyimpanan memberi sesi tab B.
    const dimuatUlang = await tab('A2', bundelA, bersama);
    assert.equal(dimuatUlang.user().userId, 2);
    assert.equal(dimuatUlang.user().accessToken, akunLain.accessToken);
  });

  it('dua kepala sekolah berbeda: tab A tidak menimpa sesi kepala sekolah B dengan sesi kosong', async () => {
    const a = await tab('A', bundelA, bersama);
    await a.masuk(kepala(7));
    isiCachePrivat(a.qc);
    const b = await tab('B', bundelB, bersama);
    const akunB = kepala(8, { daftarPersona: [KEPALA, GURU] });
    const sebelumTulis = bersama.tulisan.length;

    await b.masuk(akunB);
    await a.persistor.flush();
    await jeda();

    assert.equal(a.user().accessToken, null, 'sesi lama tab A dihentikan');
    assert.equal(a.muatUlang, 1);
    assert.equal(b.user().userId, 8, 'tab B tetap masuk');
    assert.equal(sesiTersimpan(bersama).userId, 8, 'sesi B tidak tertimpa sesi kosong tab A');
    assert.equal(sesiTersimpan(bersama).accessToken, akunB.accessToken);
    assert.deepEqual(bersama.tulisan.slice(sebelumTulis).filter((t) => t.tab === 'A' && t.kunci === 'persist:root'), [], 'tab A tidak menulis apa pun sesudah peristiwa');
    const dimuatUlang = await tab('A2', bundelA, bersama);
    assert.equal(dimuatUlang.user().userId, 8);
  });

  it('akun sekolah lain dengan id akun sama: tab berhenti (identitas memuat id sekolah dari token)', async () => {
    const a = await tab('A', bundelA, bersama);
    await a.masuk(adminA());
    const b = await tab('B', bundelB, bersama);
    const sekolahLain = adminA({ accessToken: token({ userId: 1, role: 'admin sekolah', sekolah_id: 99 }) });
    await b.masuk(sekolahLain);
    assert.equal(a.user().accessToken, null);
    assert.equal(a.muatUlang, 1);
  });

  it('token baru dengan id akun sama: tab A berhenti dan tidak menulis token lamanya kembali', async () => {
    const a = await tab('A', bundelA, bersama);
    await a.masuk(adminA());
    const b = await tab('B', bundelB, bersama);
    isiCachePrivat(a.qc);
    const baru = adminA({ accessToken: token({ userId: 1, role: 'admin sekolah', sekolah_id: 10, versi: 'baru' }) });

    await b.masuk(baru);
    await a.persistor.flush();
    await jeda();

    assert.equal(a.user().accessToken, null, 'token lama tidak dipakai lagi');
    assert.equal(a.qc.getQueryCache().getAll().length, 0);
    assert.equal(a.muatUlang, 1);
    assert.equal(sesiTersimpan(bersama).accessToken, baru.accessToken, 'token baru tidak tertimpa');
  });

  it('tab lain hanya mengubah irisan tampilan (identitas sama): tidak ada tindakan', async () => {
    const a = await tab('A', bundelA, bersama);
    await a.masuk(adminA());
    const b = await tab('B', bundelB, bersama);
    isiCachePrivat(a.qc);
    b.store.dispatch(b.m.customizer.setTheme('GREEN_THEME'));
    await b.persistor.flush();
    await jeda();
    assert.ok(a.user().accessToken);
    assert.equal(a.qc.getQueryCache().getAll().length, 3);
    assert.equal(a.muatUlang, 0);
  });

  it('kunci lain di penyimpanan diabaikan', async () => {
    const a = await tab('A', bundelA, bersama);
    await a.masuk(adminA());
    a.kirim({ key: 'persist:lain', newValue: null });
    a.kirim({ key: 'persist:preferensi', newValue: null });
    a.kirim({ key: 'tema', newValue: 'gelap' });
    assert.ok(a.user().accessToken);
    assert.equal(a.muatUlang, 0);
  });

  it('peristiwa beruntun sesudah sesi dihentikan tidak menjalankan penghentian kedua', async () => {
    const a = await tab('A', bundelA, bersama);
    await a.masuk(adminA());
    bersama.isi.delete('persist:root');
    a.kirim({ key: 'persist:root', newValue: null });
    a.kirim({ key: 'persist:root', newValue: null });
    assert.equal(a.muatUlang, 1);
    assert.equal(a.berakhir, 1);
  });
});

describe('tab tanpa sesi', () => {
  it('tab di halaman login memuat ulang bila tab lain masuk, dan tidak menulis user kosong', async () => {
    const a = await tab('A', bundelA, bersama);
    const b = await tab('B', bundelB, bersama);
    const akun = adminB();
    const generasi = a.m.cache.ambilGenerasiSesi();
    await b.masuk(akun);
    assert.equal(a.muatUlang, 1);
    assert.equal(a.berakhir, 0, 'tab tanpa sesi tidak mengakhiri sesi apa pun');
    assert.equal(a.m.cache.ambilGenerasiSesi(), generasi, 'generasi sesi tidak naik: tidak ada sesi yang dihentikan');
    // Tab A tetap hidup sebentar: perubahan state di sana tidak boleh menimpa sesi tab B.
    a.store.dispatch(a.m.customizer.setTheme('RED_THEME'));
    await a.persistor.flush();
    await jeda();
    assert.equal(sesiTersimpan(bersama).accessToken, akun.accessToken);
  });

  it('keluar di tab lain saat tab ini juga tanpa sesi: tidak ada tindakan', async () => {
    const a = await tab('A', bundelA, bersama);
    a.kirim({ key: 'persist:root', newValue: null });
    assert.equal(a.muatUlang, 0);
  });

  it('tab yang dijeda lalu memulai sesi baru menulis sesi itu secara eksplisit, tanpa dispatch persona atau konteks', async () => {
    const a = await tab('A', bundelA, bersama);
    await a.masuk(adminA());
    bersama.isi.delete('persist:root');
    a.kirim({ key: 'persist:root', newValue: null });
    assert.equal(a.muatUlang, 1);
    // Muat ulang dibatalkan pengguna (mis. dialog beforeunload): tab masuk lagi di tempat. Tidak ada dispatch lain sesudah login.
    a.store.dispatch(a.m.user.setUser(adminB()));
    await a.persistor.flush();
    assert.equal(sesiTersimpan(bersama).userId, 2, 'langsung tertulis lewat flush');
    assert.ok(a.user().accessToken);
    assert.equal(a.muatUlang, 1, 'tidak diminta muat ulang lagi');
  });

  it('tab yang dijeda lalu memulai sesi baru: penulisan tanpa flush terjadi lewat pewaktu persist', async () => {
    const a = await tab('A', bundelA, bersama);
    await a.masuk(adminA());
    bersama.isi.delete('persist:root');
    a.kirim({ key: 'persist:root', newValue: null });
    a.store.dispatch(a.m.user.setUser(adminB()));
    await jeda(40);
    assert.equal(sesiTersimpan(bersama).userId, 2);
  });
});

describe('kedaluwarsa pasif untuk semua portal', () => {
  const kedaluwarsa = (akun) => ({ ...akun, accessToken: token({ userId: akun.userId, role: akun.role, sekolah_id: 10 }, SEKARANG() + 3600) });

  it('admin sekolah (bukan kepala): token lewat exp sesinya berakhir lewat pemeriksa berkala', async () => {
    const a = await tab('A', bundelA, bersama, { jedaPeriksaMs: 10 });
    await a.masuk(adminA());
    isiCachePrivat(a.qc);
    const asli = Date.now;
    Date.now = () => asli() + 3 * 3600 * 1000;
    try {
      await jeda(60);
    } finally {
      Date.now = asli;
    }
    assert.equal(a.user().accessToken, null);
    assert.equal(a.qc.getQueryCache().getAll().length, 0);
    assert.equal(a.berakhir, 1);
  });

  it('guru: kedaluwarsa saat tab kembali aktif (visibilitychange) tanpa menunggu pewaktu', async () => {
    const a = await tab('A', bundelA, bersama);
    await a.masuk({ ...kepala(5, { daftarPersona: [GURU] }) });
    isiCachePrivat(a.qc);
    const asli = Date.now;
    Date.now = () => asli() + 3 * 3600 * 1000;
    try {
      a.dokumen.visibilityState = 'hidden';
      a.dokumen.pancarkan({}, 'visibilitychange');
      assert.ok(a.user().accessToken, 'tab tersembunyi tidak diperiksa');
      a.dokumen.visibilityState = 'visible';
      a.dokumen.pancarkan({}, 'visibilitychange');
    } finally {
      Date.now = asli;
    }
    assert.equal(a.user().accessToken, null);
    assert.equal(a.berakhir, 1);
  });

  it('kedaluwarsa ketika penyimpanan sudah milik sesi lain: tidak menimpa penyimpanan', async () => {
    const a = await tab('A', bundelA, bersama);
    await a.masuk(adminA());
    const b = await tab('B', bundelB, bersama, { pasangPenjaga: false });
    // Tab B menulis sesi lain, tetapi peristiwanya tidak sampai ke tab A (tab tersembunyi).
    const akunB = adminB();
    b.store.dispatch(b.m.user.setUser(akunB));
    bersama.lepas(a);
    await b.persistor.flush();
    bersama.daftar(a);
    const asli = Date.now;
    Date.now = () => asli() + 3 * 3600 * 1000;
    try {
      a.dokumen.pancarkan({}, 'visibilitychange');
    } finally {
      Date.now = asli;
    }
    await a.persistor.flush();
    await jeda();
    assert.equal(a.user().accessToken, null);
    assert.equal(a.muatUlang, 1, 'tab A mengikuti sesi tab B lewat jalur penghentian lokal');
    assert.equal(sesiTersimpan(bersama).accessToken, akunB.accessToken, 'sesi B tetap utuh');
  });

  it('visibilitychange: sesi tersimpan berbeda terdeteksi walau peristiwa storage tidak pernah datang', async () => {
    const a = await tab('A', bundelA, bersama);
    await a.masuk(adminA());
    const b = await tab('B', bundelB, bersama, { pasangPenjaga: false });
    bersama.lepas(a);
    await b.masuk(adminB());
    bersama.daftar(a);
    a.dokumen.pancarkan({}, 'visibilitychange');
    assert.equal(a.user().accessToken, null);
    assert.equal(a.muatUlang, 1);
    assert.equal(sesiTersimpan(bersama).userId, 2);
  });

  it('pembacaan langsung yang mendapati kunci kosong tidak mengakhiri sesi yang belum sempat ditulis', async () => {
    const a = await tab('A', bundelA, bersama);
    a.store.dispatch(a.m.user.setUser(adminA()));
    // Belum ada flush: kunci masih kosong, sesi baru saja dimulai tab ini.
    a.dokumen.pancarkan({}, 'visibilitychange');
    assert.ok(a.user().accessToken);
    assert.equal(a.muatUlang, 0);
  });

  it('pembacaan langsung: kunci dihapus tab lain tanpa peristiwa, setelah masa tenggang, mengakhiri sesi', async () => {
    const a = await tab('A', bundelA, bersama);
    await a.masuk(adminA());
    a.dokumen.pancarkan({}, 'visibilitychange');
    assert.ok(a.user().accessToken, 'terbaca sama: tidak ada tindakan, dan sesi tercatat pernah terbaca');
    bersama.isi.delete('persist:root');
    const asli = Date.now;
    Date.now = () => asli() + 10_000;
    try {
      a.dokumen.pancarkan({}, 'visibilitychange');
    } finally {
      Date.now = asli;
    }
    assert.equal(a.user().accessToken, null);
    assert.equal(a.muatUlang, 1);
  });

  it('tanpa pembaca penyimpanan atau dengan pembaca yang melempar: hanya kedaluwarsa yang diperiksa', async () => {
    const a = await tab('A', bundelA, bersama, { bacaLangsung: false });
    await a.masuk(adminA());
    a.dokumen.pancarkan({}, 'visibilitychange');
    assert.ok(a.user().accessToken);
    const t = a.m.penjaga.pasangPenjagaSesi({
      store: a.store, queryClient: a.qc, targetDokumen: a.dokumen, jedaPeriksaMs: 0,
      bacaPenyimpanan: () => { throw new Error('penyimpanan diblokir'); }, saatSesiBerakhir: () => {}, muatUlang: () => { a.muatUlang += 1; },
    });
    a.dokumen.pancarkan({}, 'visibilitychange');
    assert.ok(a.user().accessToken);
    assert.equal(a.muatUlang, 0);
    t();
  });

  it('pelepas melepas pendengar dan pewaktu', async () => {
    const a = await tab('A', bundelA, bersama);
    assert.equal(a.target.jumlah(), 1);
    assert.equal(a.dokumen.jumlah('visibilitychange'), 1);
    a.lepasPenjaga();
    a.lepasPenjaga = null;
    assert.equal(a.target.jumlah(), 0);
    assert.equal(a.dokumen.jumlah('visibilitychange'), 0);
    // `kedaluwarsa` tidak dipakai langsung; menjaga bentuk fixture tetap terbaca.
    assert.ok(kedaluwarsa(adminA()).accessToken);
  });
});

describe('sekolah dan persona di konteks berubah pada sesi yang sama', () => {
  it('persona bertambah atau dicabut: kueri privat dibuang, konteks direset, sesi tetap', async () => {
    const a = await tab('A', bundelA, bersama);
    await a.masuk(kepala(7, { daftarPersona: [KEPALA, GURU], sekolahNama: 'Sekolah Satu' }));
    isiCachePrivat(a.qc);
    a.store.dispatch(a.m.user.setDaftarPersona([GURU]));
    assert.equal(a.qc.getQueryData(['siswa-paged', 1]), undefined);
    assert.equal(a.qc.getQueryData(['kepala-sekolah', 7, 'perlu-perhatian', 'absen']), undefined);
    // Identitas otorisasi berubah: konteks lama tidak dipakai ulang (dibatalkan dan direset, bukan sekadar ditandai usang).
    assert.equal(a.qc.getQueryData(['konteks', 1, '/api/v1/konteks']), undefined);
    assert.ok(a.user().accessToken, 'sesi tidak berakhir');
    assert.equal(a.muatUlang, 0);
  });

  it('nama sekolah berubah dengan id sekolah dan persona tetap: bukan perubahan lingkup (cache dan generasi utuh, halaman tidak dipasang ulang)', async () => {
    const a = await tab('A', bundelA, bersama);
    await a.masuk(kepala(7, { sekolahNama: 'Sekolah Satu' }));
    assert.equal(a.user().sekolahId, 10, 'id sekolah diketahui dari token');
    isiCachePrivat(a.qc);
    const generasi = a.m.cache.ambilGenerasiSesi();
    a.store.dispatch(a.m.user.setDataSekolah({ sekolahNama: 'Sekolah Satu (Nama Baru)' }));
    assert.deepEqual(a.qc.getQueryData(['siswa-paged', 1]), { daftar: [{ nama: 'Murid Rahasia' }] }, 'cache tidak dibuang');
    assert.equal(a.m.cache.ambilGenerasiSesi(), generasi, 'generasi sama: Outlet tidak dipasang ulang, isian formulir aman');
    assert.equal(a.muatUlang, 0);
  });

  it('nama sekolah berubah sementara id sekolah BELUM diketahui: nama menjadi penanda cadangan, cache dibuang', async () => {
    const a = await tab('A', bundelA, bersama);
    const tanpaKlaim = { name: 'Guru', role: 'pegawai', userId: 5, accessToken: token({ userId: 5, role: 'pegawai' }), daftarPersona: [GURU], sekolahNama: 'Sekolah Satu' };
    await a.masuk(tanpaKlaim);
    assert.equal(a.user().sekolahId, null);
    isiCachePrivat(a.qc);
    const generasi = a.m.cache.ambilGenerasiSesi();
    a.store.dispatch(a.m.user.setDataSekolah({ sekolahNama: 'Sekolah Dua' }));
    assert.equal(a.qc.getQueryData(['siswa-paged', 1]), undefined);
    assert.ok(a.m.cache.ambilGenerasiSesi() > generasi);
  });

  it('id sekolah berubah (nama sama): cache dibuang dan generasi naik', async () => {
    const tanpaKlaim = { name: 'Guru', role: 'pegawai', userId: 5, accessToken: token({ userId: 5, role: 'pegawai' }), daftarPersona: [GURU], sekolahNama: 'Sekolah Satu' };
    const a = await tab('A', bundelA, bersama);
    await a.masuk(tanpaKlaim);
    a.store.dispatch(a.m.user.setDataSekolah({ sekolah_id: 10 }));
    isiCachePrivat(a.qc);
    const generasi = a.m.cache.ambilGenerasiSesi();
    a.store.dispatch(a.m.user.setDataSekolah({ sekolah_id: 20 }));
    assert.equal(a.qc.getQueryData(['siswa-paged', 1]), undefined);
    assert.ok(a.m.cache.ambilGenerasiSesi() > generasi);
  });

  it('isi sama dari penyegaran konteks (rujukan larik baru, nilai sama) dan pengetahuan pertama tidak membuang apa pun', async () => {
    const a = await tab('A', bundelA, bersama);
    await a.masuk(kepala(7, { daftarPersona: undefined, sekolahNama: undefined }));
    isiCachePrivat(a.qc);
    a.store.dispatch(a.m.user.setDaftarPersona([KEPALA]));
    a.store.dispatch(a.m.user.setDataSekolah({ sekolahNama: 'Sekolah Satu' }));
    assert.equal(a.qc.getQueryCache().getAll().length, 3, 'null ke nilai bukan perubahan');
    a.store.dispatch(a.m.user.setDaftarPersona([{ ...KEPALA }]));
    a.store.dispatch(a.m.user.setDataSekolah({ sekolahNama: 'Sekolah Satu' }));
    assert.equal(a.qc.getQueryCache().getAll().length, 3, 'nilai sama bukan perubahan');
  });

  it('token baru pada akun yang sama dengan sekolah lain di klaim: cache privat dibuang tanpa mengakhiri sesi', async () => {
    const a = await tab('A', bundelA, bersama);
    await a.masuk(adminA());
    isiCachePrivat(a.qc);
    a.store.dispatch(a.m.user.setUser(adminA({ accessToken: token({ userId: 1, role: 'admin sekolah', sekolah_id: 77 }) })));
    assert.equal(a.qc.getQueryData(['siswa-paged', 1]), undefined);
    assert.ok(a.user().accessToken);
  });
});

describe('fungsi bantu', () => {
  it('identitasSesi memuat token, akun, dan sekolah; tanpa token null', () => {
    const { penjaga } = bundelA;
    assert.equal(penjaga.identitasSesi({ userId: 1 }), null);
    const dasar = penjaga.identitasSesi(adminA());
    assert.notEqual(dasar, penjaga.identitasSesi(adminA({ userId: 3 })));
    assert.notEqual(dasar, penjaga.identitasSesi(adminA({ accessToken: token({ userId: 1, sekolah_id: 10, lain: 1 }) })));
    assert.notEqual(
      penjaga.identitasSesi({ ...adminA(), accessToken: token({ userId: 1, sekolah_id: 10 }) }),
      penjaga.identitasSesi({ ...adminA(), accessToken: token({ userId: 1, sekolah_id: 11 }) }),
    );
    assert.equal(penjaga.sekolahDariToken(token({ sekolahId: 4 })), 4);
    assert.equal(penjaga.sekolahDariToken('bukan-token'), null);
  });

  it('bacaSesiDariPenyimpanan: bentuk persist nyata dan masukan rusak', () => {
    const { penjaga } = bundelA;
    const akun = adminA();
    const nilai = JSON.stringify({ user: JSON.stringify({ userId: 1, accessToken: akun.accessToken }), _persist: '{}' });
    const baca = penjaga.bacaSesiDariPenyimpanan(nilai);
    assert.equal(baca.userId, 1);
    assert.equal(baca.accessToken, akun.accessToken);
    assert.equal(baca.identitas, penjaga.identitasSesi({ userId: 1, accessToken: akun.accessToken }));
    assert.equal(penjaga.bacaSesiDariPenyimpanan(JSON.stringify({ user: { userId: 1, accessToken: akun.accessToken } })).userId, 1);
    [null, undefined, '', '{', '[]', JSON.stringify({}), JSON.stringify({ user: 'bukan-json' }), JSON.stringify({ user: '5' }),
      JSON.stringify({ user: JSON.stringify({ userId: 1, accessToken: null }) })].forEach((v) => {
      assert.equal(penjaga.bacaSesiDariPenyimpanan(v), null, String(v));
    });
  });

  it('konteksBerubah: id sekolah (keduanya diketahui) atau persona; nama hanya cadangan bila id belum diketahui', () => {
    const { penjaga } = bundelA;
    const tanda = (sekolah, persona, sekolahId = null) => ({ sekolah, persona, sekolahId });
    assert.equal(penjaga.konteksBerubah(tanda(null, null), tanda('A', 'x')), false);
    assert.equal(penjaga.konteksBerubah(tanda('A', 'x'), tanda(null, null)), false);
    assert.equal(penjaga.konteksBerubah(tanda('A', 'x'), tanda('A', 'x')), false);
    assert.equal(penjaga.konteksBerubah(tanda('A', 'x'), tanda('B', 'x')), true, 'id belum diketahui: nama cadangan');
    assert.equal(penjaga.konteksBerubah(tanda('A', 'x'), tanda('A', 'y')), true);
    assert.equal(penjaga.konteksBerubah(tanda('A', 'x', 10), tanda('B', 'x', 10)), false, 'id sama: perubahan nama bukan perubahan lingkup');
    assert.equal(penjaga.konteksBerubah(tanda('A', 'x', 10), tanda('A', 'x', 20)), true, 'id berbeda');
    assert.equal(penjaga.konteksBerubah(tanda('A', 'x', 10), tanda('B', 'x', 20)), true);
    assert.equal(penjaga.konteksBerubah(tanda('A', 'x', null), tanda('B', 'x', 10)), true, 'id baru diketahui, nama berbeda: cadangan');
    assert.equal(penjaga.konteksBerubah(tanda('A', 'x', null), tanda('A', 'x', 10)), false, 'id baru diketahui, nama sama: bukan perubahan');
    assert.deepEqual(penjaga.tandaKonteks({ sekolahNama: 'S', daftarPersona: [GURU, KEPALA] }),
      penjaga.tandaKonteks({ sekolahNama: 'S', daftarPersona: [KEPALA, GURU] }), 'urutan persona tidak berpengaruh');
    assert.equal(penjaga.tandaKonteks({}).persona, null);
  });
});

// ---------------------------------------------------------------------------------------------
// Putaran 2: penulisan terantre dan kepemilikan kunci sesi saat tulis (skenario peninjau)
// ---------------------------------------------------------------------------------------------

describe('penulisan terantre tidak menimpa sesi baru (kepemilikan saat tulis)', () => {
  it('dua tab: A punya penulisan metadata terantre ketika B menyimpan login baru; A tidak menulis ulang akun lama', async () => {
    const a = await tab('A', bundelA, bersama);
    await a.masuk(adminA());
    const b = await tab('B', bundelB, bersama);
    const akunB = adminB();
    // Penulisan A terantre (pewaktu Redux Persist belum jalan) ...
    a.store.dispatch(a.m.user.setDataSekolah({ sekolahNama: 'Metadata Baru' }));
    const sebelumTulis = bersama.tulisan.length;
    // ... lalu B menyimpan login baru pada giliran yang sama; peristiwa sampai ke A secara sinkron.
    b.store.dispatch(b.m.user.setUser(akunB));
    const tulisB = b.persistor.flush();
    assert.equal(a.user().accessToken, null, 'A sudah mengosongkan sesi lokalnya');
    assert.equal(a.muatUlang, 1);
    await tulisB;
    await jeda(40);
    assert.equal(sesiTersimpan(bersama).userId, 2, 'sesi B tetap di penyimpanan');
    assert.equal(sesiTersimpan(bersama).accessToken, akunB.accessToken);
    assert.deepEqual(bersama.tulisan.slice(sebelumTulis).filter((t) => t.tab === 'A' && t.kunci === 'persist:root'), [], 'antrean A dibuang adaptor');
    assert.equal(b.muatUlang, 0, 'B tidak diminta keluar');
    assert.ok(b.user().accessToken);
    const mulaiUlang = await tab('A2', bundelA, bersama);
    assert.equal(mulaiUlang.user().userId, 2);
  });

  it('kontrol negatif: tanpa adaptor berpemilik, penulisan sesi terantre dari tab yang sudah berhenti menimpa akun 2', async () => {
    const a = await tab('A', bundelA, bersama, { adaptorPolos: true });
    await a.masuk(adminA());
    const b = await tab('B', bundelB, bersama, { adaptorPolos: true });
    a.store.dispatch(a.m.user.setDataSekolah({ sekolahNama: 'Metadata Baru' }));
    b.store.dispatch(b.m.user.setUser(adminB()));
    await b.persistor.flush();
    await jeda(40);
    assert.notEqual(sesiTersimpan(bersama)?.userId ?? null, 2, 'tanpa pemeriksaan, tulisan tab lama menimpa sesi B');
  });

  it('tiga tab: A tanpa sesi dengan perubahan tema terantre, B login, A dan C memuat ulang: B tetap masuk', async () => {
    const a = await tab('A', bundelA, bersama);
    const b = await tab('B', bundelB, bersama);
    const c = await tab('C', bundelA, bersama);
    const akunB = adminB();
    // Penulisan kosong terantre di A (perubahan tampilan pada tab tanpa sesi).
    a.store.dispatch(a.m.customizer.setTheme('RED_THEME'));
    b.store.dispatch(b.m.user.setUser(akunB));
    const tulisB = b.persistor.flush();
    await tulisB;
    assert.equal(a.muatUlang, 1);
    assert.equal(c.muatUlang, 1);
    await jeda(40);
    assert.equal(sesiTersimpan(bersama).accessToken, akunB.accessToken, 'penulisan kosong A dibuang');
    assert.equal(b.muatUlang, 0);
    assert.ok(b.user().accessToken, 'B tidak keluar');
    const a2 = await tab('A2', bundelA, bersama);
    const c2 = await tab('C2', bundelA, bersama);
    assert.equal(a2.user().userId, 2);
    assert.equal(c2.user().userId, 2);
    await jeda(60);
    assert.equal(a2.muatUlang + c2.muatUlang + b.muatUlang, 0, 'stabil: tidak ada reload lanjutan');
  });

  it('kontrol: antrean bersih pada semua tab stabil setelah A dan C dibuat ulang dan merehidrasi akun 2', async () => {
    const a = await tab('A', bundelA, bersama);
    const b = await tab('B', bundelB, bersama);
    const c = await tab('C', bundelA, bersama);
    await b.masuk(adminB());
    await jeda(40);
    a.bongkar();
    c.bongkar();
    const a2 = await tab('A2', bundelA, bersama);
    const c2 = await tab('C2', bundelA, bersama);
    await jeda(80);
    assert.equal(sesiTersimpan(bersama).userId, 2);
    assert.equal(b.user().userId, 2);
    assert.equal(a2.user().userId, 2);
    assert.equal(c2.user().userId, 2);
    assert.equal(b.muatUlang + a2.muatUlang + c2.muatUlang, 0);
  });

  it('boot: tulisan awal tab tanpa sesi tidak menimpa sesi yang ditulis tab lain sebelum antreannya jalan', async () => {
    const a = await tab('A', bundelA, bersama);
    const b = await tab('B', bundelB, bersama);
    a.store.dispatch(a.m.sidebar.toggleSidebar());
    await b.masuk(adminB());
    await jeda(40);
    assert.equal(sesiTersimpan(bersama).userId, 2);
  });

  it('logout di tab pemilik menghapus kunci; tab yang sudah digantikan tidak menghapus sesi baru (purge)', async () => {
    const a = await tab('A', bundelA, bersama);
    await a.masuk(adminA());
    await a.keluar();
    assert.equal(sesiTersimpan(bersama)?.accessToken ?? null, null, 'pemilik: kunci dibersihkan');
    // Tab usang: sesi lama di memori, penyimpanan sudah milik sesi lain dan peristiwanya belum sampai.
    const x = await tab('X', bundelA, bersama);
    await x.masuk(adminA());
    const y = await tab('Y', bundelB, bersama, { pasangPenjaga: false });
    bersama.lepas(x);
    await y.masuk(adminB());
    bersama.daftar(x);
    await x.keluar();
    assert.equal(sesiTersimpan(bersama).userId, 2, 'logout tab usang tidak menghapus sesi baru');
  });

  it('bersihkanPenyimpananBilaMilik: tab pemilik membersihkan seluruh penyimpanan, tab usang dan tab terhenti tidak', async () => {
    const a = await tab('A', bundelA, bersama);
    await a.masuk(adminA());
    let bersih = 0;
    const penyimpananUji = { getItem: (k) => bersama.baca(k), clear: () => { bersih += 1; } };
    assert.equal(a.m.kepemilikan.bersihkanPenyimpananBilaMilik(penyimpananUji, a.kepemilikan), true);
    const b = await tab('B', bundelB, bersama, { pasangPenjaga: false });
    bersama.lepas(a);
    await b.masuk(adminB());
    bersama.daftar(a);
    assert.equal(a.m.kepemilikan.bersihkanPenyimpananBilaMilik(penyimpananUji, a.kepemilikan), false, 'tab usang');
    a.kepemilikan.hentikan();
    assert.equal(a.m.kepemilikan.bersihkanPenyimpananBilaMilik(penyimpananUji, a.kepemilikan), false, 'tab terhenti');
    assert.equal(bersih, 1);
  });

  it('login baru di tab A saat B (usang) memegang kunci menimpa dengan sah; tab pemilik lama menerima peristiwa', async () => {
    const a = await tab('A', bundelA, bersama);
    await a.masuk(adminA());
    const b = await tab('B', bundelB, bersama);
    await a.masuk(adminB());
    assert.equal(sesiTersimpan(bersama).userId, 2);
    assert.equal(b.muatUlang, 1);
  });
});

describe('peristiwa storage hanya sinyal', () => {
  it('peristiwa penghapusan yang terlambat dengan isi terkini sama dengan sesi tab: tidak memutus sesi', async () => {
    const a = await tab('A', bundelA, bersama);
    await a.masuk(adminA());
    isiCachePrivat(a.qc);
    a.kirim({ key: 'persist:root', newValue: null, oldValue: bersama.baca('persist:root') });
    assert.ok(a.user().accessToken);
    assert.equal(a.muatUlang, 0);
    assert.equal(a.qc.getQueryCache().getAll().length, 3);
  });

  it('peristiwa key null dari sessionStorage (area lain) tidak memutus sesi', async () => {
    const a = await tab('A', bundelA, bersama);
    await a.masuk(adminA());
    a.target.pancarkan({ key: null, newValue: null, oldValue: null, storageArea: { nama: 'sessionStorage' } });
    assert.ok(a.user().accessToken);
    assert.equal(a.muatUlang, 0);
  });

  it('area lain tidak diperhatikan sama sekali: sessionStorage.clear tidak memicu pembacaan kunci sesi', async () => {
    const a = await tab('A', bundelA, bersama);
    await a.masuk(adminA());
    // Kunci sesi sudah hilang dari localStorage tanpa peristiwa; peristiwa dari sessionStorage tidak boleh menjadi pemicunya.
    bersama.isi.delete('persist:root');
    a.target.pancarkan({ key: null, newValue: null, oldValue: null, storageArea: { nama: 'sessionStorage' } });
    assert.ok(a.user().accessToken);
    assert.equal(a.muatUlang, 0);
    // Peristiwa dari localStorage yang sama memutus sesi.
    a.kirim({ key: null, newValue: null, oldValue: null });
    assert.equal(a.user().accessToken, null);
  });

  it('peristiwa tanpa storageArea juga ditolak bila area penyimpanan ditentukan', async () => {
    const a = await tab('A', bundelA, bersama);
    await a.masuk(adminA());
    a.target.pancarkan({ key: null, newValue: null, oldValue: null });
    assert.ok(a.user().accessToken);
  });

  it('pembaca penyimpanan yang gagal (diblokir) bukan bukti kunci hilang: sesi tidak diputus', async () => {
    const a = await tab('A', bundelA, bersama, { pasangPenjaga: false });
    await a.masuk(adminA());
    const target = buatTarget();
    const lepas = a.m.penjaga.pasangPenjagaSesi({
      store: a.store, queryClient: a.qc, kepemilikan: a.kepemilikan, targetPenyimpanan: target, areaPenyimpanan: bersama.area,
      bacaPenyimpanan: () => { throw new Error('diblokir'); }, saatSesiBerakhir: () => { a.berakhir += 1; }, muatUlang: () => { a.muatUlang += 1; }, jedaPeriksaMs: 0,
    });
    target.pancarkan({ key: 'persist:root', newValue: null, storageArea: bersama.area });
    assert.ok(a.user().accessToken);
    assert.equal(a.muatUlang, 0);
    lepas();
  });

  it('kunci yang benar-benar hilang (dibaca kosong) tetap memutus sesi', async () => {
    const a = await tab('A', bundelA, bersama);
    await a.masuk(adminA());
    bersama.isi.delete('persist:root');
    a.kirim({ key: 'persist:root', newValue: null });
    assert.equal(a.user().accessToken, null);
    assert.equal(a.muatUlang, 1);
  });

  it('peristiwa dengan newValue sesi lain tetapi isi terkini kembali sama dengan sesi tab: diabaikan', async () => {
    const a = await tab('A', bundelA, bersama);
    await a.masuk(adminA());
    a.kirim({ key: 'persist:root', newValue: JSON.stringify({ user: JSON.stringify({ userId: 9, accessToken: adminB().accessToken }) }) });
    assert.ok(a.user().accessToken);
    assert.equal(a.muatUlang, 0);
  });
});

describe('identitas sekolah terpisah dari token', () => {
  const tanpaSekolah = (id) => ({
    name: `Guru ${id}`, role: 'pegawai', userId: id, accessToken: token({ userId: id, role: 'pegawai' }), daftarPersona: [GURU],
  });

  it('sekolah berganti pada token dan akun yang sama (id dari konteks): tab lain berhenti', async () => {
    const a = await tab('A', bundelA, bersama);
    await a.masuk(tanpaSekolah(5));
    a.store.dispatch(a.m.user.setDataSekolah({ sekolah_id: 10 }));
    await a.persistor.flush();
    const b = await tab('B', bundelB, bersama);
    assert.equal(b.user().sekolahId, 10);
    b.store.dispatch(b.m.user.setDataSekolah({ sekolah_id: 20 }));
    await b.persistor.flush();
    await jeda();
    assert.equal(a.user().accessToken, null, 'sekolah beda dengan token dan akun sama = sesi lain');
    assert.equal(a.muatUlang, 1);
  });

  it('sekolah yang belum diketahui di satu sisi (null lalu id) bukan perubahan sesi', async () => {
    const a = await tab('A', bundelA, bersama);
    await a.masuk(tanpaSekolah(5));
    const b = await tab('B', bundelB, bersama);
    b.store.dispatch(b.m.user.setDataSekolah({ sekolah_id: 10 }));
    await b.persistor.flush();
    await jeda();
    assert.ok(a.user().accessToken);
    assert.equal(a.muatUlang, 0);
  });

  it('sekolahCocok: null di salah satu sisi cocok, id berbeda tidak', () => {
    const { penjaga } = bundelA;
    assert.equal(penjaga.sekolahCocok(null, 3), true);
    assert.equal(penjaga.sekolahCocok(3, null), true);
    assert.equal(penjaga.sekolahCocok(3, '3'), true);
    assert.equal(penjaga.sekolahCocok(3, 4), false);
  });
});

// ---------------------------------------------------------------------------------------------
// Putaran 3: sesi dan preferensi di kunci terpisah, pengesahan login lokal, penolakan penulisan
// ---------------------------------------------------------------------------------------------

describe('KRITIS putaran 3: preferensi dari tab lama tidak menghidupkan atau menimpa sesi', () => {
  it('KRITIS 1: A mengantre perubahan tema, B logout (purge dan clear), A flush: sesi tidak hidup kembali, A berhenti saat peristiwa tiba', async () => {
    const a = await tab('A', bundelA, bersama);
    await a.masuk(adminA());
    const b = await tab('B', bundelB, bersama);
    assert.equal(b.user().userId, 1);
    a.tahanPeristiwa();
    a.store.dispatch(a.m.customizer.setTheme('RED_THEME'));
    const sebelumTulis = bersama.tulisan.length;
    await b.keluar();
    bersama.isi.clear();
    await b.persistor.flush();
    assert.equal(sesiTersimpan(bersama), null, 'B sudah keluar: tidak ada sesi');
    await a.persistor.flush();
    await jeda(40);
    assert.equal(sesiTersimpan(bersama), null, 'flush A (perubahan tema) tidak menghidupkan kembali akun 1');
    assert.deepEqual(bersama.tulisan.slice(sebelumTulis).filter((t) => t.tab === 'A' && t.kunci === 'persist:root'), [], 'A tidak menulis kunci sesi');
    a.lepasPeristiwa();
    assert.equal(a.user().accessToken, null, 'peristiwa penghapusan tiba: A tahu sesinya sudah hilang');
    assert.equal(a.muatUlang, 1);
    const baru = await tab('A2', bundelA, bersama);
    assert.equal(baru.user().accessToken, null, 'dokumen baru merehidrasi tanpa sesi');
  });

  it('KRITIS 1 (varian sesi): penulisan SESI terantre dari tab lama juga tidak menghidupkan sesi yang sudah dihapus', async () => {
    const a = await tab('A', bundelA, bersama);
    await a.masuk(adminA());
    const b = await tab('B', bundelB, bersama);
    a.tahanPeristiwa();
    a.store.dispatch(a.m.user.setDataSekolah({ sekolahNama: 'Metadata Terantre' }));
    await b.keluar();
    await b.persistor.flush();
    await a.persistor.flush();
    await jeda(40);
    assert.equal(sesiTersimpan(bersama), null);
  });

  it('KRITIS 2: A (sekolah 10) mengantre tema, B menyimpan sekolah 20 untuk token dan akun yang sama, A flush: sekolah 20 tetap dan B tidak keluar', async () => {
    const tanpaKlaim = { name: 'Guru', role: 'pegawai', userId: 5, accessToken: token({ userId: 5, role: 'pegawai' }), daftarPersona: [GURU] };
    const a = await tab('A', bundelA, bersama);
    await a.masuk(tanpaKlaim);
    a.store.dispatch(a.m.user.setDataSekolah({ sekolah_id: 10 }));
    await a.persistor.flush();
    const b = await tab('B', bundelB, bersama);
    assert.equal(b.user().sekolahId, 10);
    a.tahanPeristiwa();
    a.store.dispatch(a.m.customizer.setTheme('RED_THEME'));
    b.store.dispatch(b.m.user.setDataSekolah({ sekolah_id: 20 }));
    await b.persistor.flush();
    await a.persistor.flush();
    await jeda(40);
    assert.equal(sesiTersimpan(bersama).sekolahId, 20, 'penyimpanan tetap memuat sekolah 20');
    assert.equal(b.muatUlang, 0, 'B tidak diminta keluar');
    assert.ok(b.user().accessToken);
    const dimuat = await tab('C', bundelA, bersama);
    assert.equal(dimuat.user().sekolahId, 20, 'rehidrasi dari penyimpanan memberi sekolah 20');
    a.lepasPeristiwa();
    assert.equal(a.user().accessToken, null, 'A mengikuti perubahan sekolah ketika peristiwa tiba');
  });

  it('KRITIS 2 (varian sesi): snapshot SESI sekolah 10 terantre di A tidak menimpa sekolah 20 milik B', async () => {
    const tanpaKlaim = { name: 'Guru', role: 'pegawai', userId: 5, accessToken: token({ userId: 5, role: 'pegawai' }), daftarPersona: [GURU] };
    const a = await tab('A', bundelA, bersama);
    await a.masuk(tanpaKlaim);
    a.store.dispatch(a.m.user.setDataSekolah({ sekolah_id: 10 }));
    await a.persistor.flush();
    const b = await tab('B', bundelB, bersama);
    a.tahanPeristiwa();
    a.store.dispatch(a.m.user.setDataSekolah({ sekolahNama: 'Metadata 10' }));
    b.store.dispatch(b.m.user.setDataSekolah({ sekolah_id: 20 }));
    await b.persistor.flush();
    await a.persistor.flush();
    await jeda(40);
    assert.equal(sesiTersimpan(bersama).sekolahId, 20);
    assert.equal(b.muatUlang, 0);
  });

  it('preferensi: tab tanpa sesi dan tab lama tetap dapat menulis tema (persist:preferensi), tanpa menyentuh persist:root', async () => {
    const a = await tab('A', bundelA, bersama);
    const b = await tab('B', bundelB, bersama);
    await b.masuk(adminB());
    const sesiRaw = bersama.baca('persist:root');
    a.store.dispatch(a.m.customizer.setTheme('GREEN_THEME'));
    await a.persistor.flush();
    await jeda();
    assert.match(bersama.baca('persist:preferensi'), /GREEN_THEME/);
    assert.equal(bersama.baca('persist:root'), sesiRaw);
  });
});

describe('pengesahan login lokal sebelum commit (SEDANG 1 dan 2)', () => {
  it('peristiwa dari tab lain tiba tepat sebelum persist login: login lokal yang sah tidak dihentikan', async () => {
    const a = await tab('A', bundelA, bersama);
    await a.masuk(adminA());
    const b = await tab('B', bundelB, bersama);
    b.tahanPeristiwa();
    a.store.dispatch(a.m.user.setDataSekolah({ sekolahNama: 'Metadata Baru' }));
    await a.persistor.flush();
    // B memasang akun 2 lewat setUser; commit persist masih terantre ketika peristiwa A dikirim.
    b.store.dispatch(b.m.user.setUser(adminB()));
    b.lepasPeristiwa();
    assert.ok(b.user().accessToken, 'login lokal tidak dikeluarkan');
    assert.equal(b.muatUlang, 0);
    await b.persistor.flush();
    await jeda(30);
    assert.equal(sesiTersimpan(bersama).userId, 2, 'login B tertulis');
    assert.equal(a.user().accessToken, null, 'A mengikuti login B');
    assert.equal(b.muatUlang, 0);
  });

  it('rotasi token akun yang sama di antara notifikasi dan commit tidak menghentikan tab itu', async () => {
    const a = await tab('A', bundelA, bersama);
    await a.masuk(adminA());
    const b = await tab('B', bundelB, bersama);
    b.tahanPeristiwa();
    a.store.dispatch(a.m.user.setDataSekolah({ sekolahNama: 'Metadata' }));
    await a.persistor.flush();
    const baru = adminA({ accessToken: token({ userId: 1, role: 'admin sekolah', sekolah_id: 10, rotasi: 2 }) });
    b.store.dispatch(b.m.user.setUser(baru));
    b.lepasPeristiwa();
    assert.ok(b.user().accessToken);
    assert.equal(b.muatUlang, 0);
    await b.persistor.flush();
    await jeda(30);
    assert.equal(sesiTersimpan(bersama).accessToken, baru.accessToken);
  });

  it('kontrol: tanpa perubahan lokal yang tertunda, isi penyimpanan yang berbeda tetap menghentikan tab', async () => {
    const a = await tab('A', bundelA, bersama);
    await a.masuk(adminA());
    const b = await tab('B', bundelB, bersama);
    await b.masuk(adminB());
    assert.equal(a.user().accessToken, null);
    assert.equal(a.muatUlang, 1);
  });

  it('penulisan ditolak (sesi lain memegang kunci): tab mengikuti penyimpanan tanpa menunggu peristiwa', async () => {
    const a = await tab('A', bundelA, bersama);
    await a.masuk(adminA());
    const b = await tab('B', bundelB, bersama, { pasangPenjaga: false });
    bersama.lepas(a);
    await b.masuk(adminB());
    bersama.daftar(a);
    // Keluar paksa lokal di A (401): penulisan kosongnya dibuang karena kunci milik B; A tidak lagi menunggu apa pun.
    a.store.dispatch(a.m.user.clearUser());
    await a.persistor.flush();
    await jeda(30);
    assert.equal(sesiTersimpan(bersama).userId, 2, 'sesi B utuh');
    assert.equal(a.muatUlang, 1, 'A mengikuti B lewat reload');
  });
});

// ---------------------------------------------------------------------------------------------
// Putaran 4: kredensial baru dibedakan dari metadata; kegagalan tulis bukan konflik pemilik
// ---------------------------------------------------------------------------------------------

describe('KRITIS 2 (putaran 4): metadata atas kredensial lama tidak menulis kembali token yang baru dihapus', () => {
  const varian = [
    ['token tanpa klaim sekolah (id sekolah dari konteks)', { name: 'Guru', role: 'pegawai', userId: 5, accessToken: token({ userId: 5, role: 'pegawai' }), daftarPersona: [GURU] }, 10],
    ['token dengan klaim sekolah 10, konteks menjawab sekolah 20', adminA(), 20],
  ];

  varian.forEach(([nama, akun, sekolahBaru]) => {
    it(`logout di B bersilangan dengan respons konteks sekolah berbeda di A (peristiwa ditahan): nol tulisan token. ${nama}`, async () => {
      const a = await tab('A', bundelA, bersama);
      await a.masuk(akun);
      a.store.dispatch(a.m.user.setDataSekolah({ sekolah_id: akun.userId === 5 ? 10 : 10 }));
      await a.persistor.flush();
      const b = await tab('B', bundelB, bersama);
      assert.equal(b.user().userId, akun.userId);
      a.tahanPeristiwa();
      await b.keluar();
      await b.persistor.flush();
      assert.equal(sesiTersimpan(bersama), null, 'B sudah keluar');
      const sebelum = bersama.tulisan.length;
      // Respons GET /konteks tiba di A (belum menerima peristiwa logout) dengan sekolah yang berbeda.
      a.store.dispatch(a.m.user.setDataSekolah({ sekolah_id: sekolahBaru === 10 ? 20 : sekolahBaru, sekolahNama: 'Sekolah Konteks' }));
      await a.persistor.flush();
      await jeda(40);
      const tulisanA = bersama.tulisan.slice(sebelum).filter((t) => t.tab === 'A' && t.kunci === 'persist:root');
      assert.equal(tulisanA.filter((t) => t.nilai !== null && t.nilai.includes(akun.accessToken)).length, 0, 'nol tulisan token');
      assert.equal(sesiTersimpan(bersama), null, 'penyimpanan tetap tanpa sesi');
      a.lepasPeristiwa();
      assert.equal(a.user().accessToken, null, 'A mengikuti logout B');
      const baru = await tab('A2', bundelA, bersama);
      assert.equal(baru.user().accessToken, null, 'dokumen baru tidak merehidrasi token lama');
    });
  });

  it('B keluar lalu masuk sebagai akun lain; respons konteks sekolah berbeda di A tidak menimpa akun baru dengan kredensial lama', async () => {
    const a = await tab('A', bundelA, bersama);
    await a.masuk(adminA());
    const b = await tab('B', bundelB, bersama);
    a.tahanPeristiwa();
    await b.keluar();
    const lain = adminB();
    await b.masuk(lain);
    assert.equal(sesiTersimpan(bersama).userId, 2);
    a.store.dispatch(a.m.user.setDataSekolah({ sekolah_id: 20, sekolahNama: 'Sekolah Konteks' }));
    await a.persistor.flush();
    await jeda(40);
    assert.equal(sesiTersimpan(bersama).userId, 2, 'akun B tetap');
    assert.equal(sesiTersimpan(bersama).accessToken, lain.accessToken);
    a.lepasPeristiwa();
    assert.equal(a.user().accessToken, null);
    assert.equal(b.muatUlang, 0, 'B tidak dikeluarkan');
  });

  it('kontrol: login BARU (kredensial berbeda) di tab yang mengenal sesi lama tetap boleh mengisi kunci kosong', async () => {
    const a = await tab('A', bundelA, bersama);
    await a.masuk(adminA());
    const b = await tab('B', bundelB, bersama);
    a.tahanPeristiwa();
    await b.keluar();
    await b.persistor.flush();
    assert.equal(sesiTersimpan(bersama), null);
    await a.masuk(adminB());
    assert.equal(sesiTersimpan(bersama).userId, 2, 'login eksplisit akun lain tertulis');
  });

  it('kontrol: rotasi token (penerbitan token baru, akun sama) adalah pengesahan eksplisit dan boleh menulis', async () => {
    const a = await tab('A', bundelA, bersama);
    await a.masuk(adminA());
    const b = await tab('B', bundelB, bersama);
    a.tahanPeristiwa();
    await b.keluar();
    await b.persistor.flush();
    const baru = adminA({ accessToken: token({ userId: 1, role: 'admin sekolah', sekolah_id: 10, rotasi: 2 }) });
    await a.masuk(baru);
    assert.equal(sesiTersimpan(bersama).accessToken, baru.accessToken);
  });
});

describe('SEDANG 1 (putaran 4): kegagalan tulis bukan konflik pemilik', () => {
  it('setItem gagal (kuota) dan tidak ada sesi lain: login tetap di memori, tab tidak dihentikan, tidak ada muat ulang', async () => {
    const a = await tab('A', bundelA, bersama);
    bersama.menolakTulis.add('persist:root');
    await a.masuk(adminA());
    assert.ok(a.user().accessToken, 'sesi tetap di memori');
    assert.equal(sesiTersimpan(bersama), null, 'penyimpanan memang tidak menerima');
    assert.equal(a.muatUlang, 0);
    assert.equal(a.berakhir, 0);
    // Peristiwa, pembacaan saat tab kembali aktif, dan pewaktu: kunci kosong bukan bukti keluar di tab lain.
    a.kirim({ key: 'persist:root', newValue: null });
    a.dokumen.pancarkan({}, 'visibilitychange');
    await jeda(20);
    assert.ok(a.user().accessToken);
    assert.equal(a.muatUlang, 0);
    assert.equal(a.berakhir, 0);
  });

  it('sesudah kegagalan tulis, sesi LAIN yang muncul di penyimpanan (konflik pemilik) tetap menghentikan tab', async () => {
    const a = await tab('A', bundelA, bersama);
    bersama.menolakTulis.add('persist:root');
    await a.masuk(adminA());
    assert.ok(a.user().accessToken);
    bersama.menolakTulis.delete('persist:root');
    const b = await tab('B', bundelB, bersama, { pasangPenjaga: false });
    bersama.lepas(a);
    await b.masuk(adminB());
    bersama.daftar(a);
    a.kirim({ key: 'persist:root', newValue: bersama.baca('persist:root') });
    assert.equal(a.user().accessToken, null, 'A mengikuti sesi B');
    assert.equal(a.muatUlang, 1);
  });

  it('penulisan gagal DAN kunci kini memuat sesi lain: konflik, bukan kegagalan penyimpanan; tab mengikuti penyimpanan', async () => {
    const a = await tab('A', bundelA, bersama);
    const b = await tab('B', bundelB, bersama, { pasangPenjaga: false });
    bersama.lepas(a);
    await b.masuk(adminB());
    bersama.daftar(a);
    // A (tanpa sesi saat B masuk) memulai login lokal sementara penyimpanan menolak penulisan dan kunci sudah milik B.
    bersama.menolakTulis.add('persist:root');
    a.store.dispatch(a.m.user.setUser(adminA()));
    await a.persistor.flush();
    await jeda(30);
    assert.equal(sesiTersimpan(bersama).userId, 2, 'sesi B utuh');
    assert.equal(a.user().accessToken, null, 'A berhenti: itu konflik pemilik');
  });

  it('kontrol negatif: setItem gagal tanpa pembedaan (semua kegagalan dianggap konflik) menghentikan login sah (perilaku putaran 3)', async () => {
    const a = await tab('A', bundelA, bersama);
    a.kepemilikan.catatGagalTulis = () => a.kepemilikan.catatDitolak();
    bersama.menolakTulis.add('persist:root');
    a.store.dispatch(a.m.user.setUser(adminA()));
    await a.persistor.flush();
    await jeda(30);
    assert.equal(a.user().accessToken, null, 'tanpa pembedaan, login sah terhenti');
  });
});

describe('SEDANG 1 (putaran 5): kegagalan tulis dibandingkan dengan pemilik terakhir yang diketahui', () => {
  it('A dan B berbagi sesi tersimpan, A gagal menulis perubahan nama, kuota pulih, B logout: A tetap berhenti (logout sah tidak tertutupi)', async () => {
    const a = await tab('A', bundelA, bersama);
    await a.masuk(adminA());
    const b = await tab('B', bundelB, bersama);
    assert.equal(b.user().userId, 1);
    bersama.menolakTulis.add('persist:root');
    a.store.dispatch(a.m.user.setDataSekolah({ sekolahNama: 'Nama Gagal Tulis' }));
    await a.persistor.flush();
    await jeda(20);
    assert.ok(a.user().accessToken, 'kegagalan tulis saja tidak menghentikan A');
    assert.equal(a.muatUlang, 0);
    bersama.menolakTulis.delete('persist:root');
    await b.keluar();
    assert.equal(sesiTersimpan(bersama), null);
    assert.equal(a.user().accessToken, null, 'logout sah di B menghentikan A');
    assert.equal(a.muatUlang, 1);
  });

  it('rotasi token A gagal ditulis sementara kunci masih berisi token lama miliknya: bukan konflik, tanpa reload ke token lama', async () => {
    const a = await tab('A', bundelA, bersama);
    await a.masuk(adminA());
    const lama = bersama.baca('persist:root');
    bersama.menolakTulis.add('persist:root');
    const rotasi = adminA({ accessToken: token({ userId: 1, role: 'admin sekolah', sekolah_id: 10, rotasi: 2 }) });
    a.store.dispatch(a.m.user.setUser(rotasi));
    await a.persistor.flush();
    await jeda(30);
    assert.equal(bersama.baca('persist:root'), lama, 'penyimpanan tetap berisi token lama');
    assert.equal(a.user().accessToken, rotasi.accessToken, 'sesi hasil rotasi tetap di memori');
    assert.equal(a.muatUlang, 0, 'tidak meminta reload ke token lama');
    a.kirim({ key: 'persist:root', newValue: lama });
    a.dokumen.pancarkan({}, 'visibilitychange');
    await jeda(20);
    assert.equal(a.user().accessToken, rotasi.accessToken);
    assert.equal(a.muatUlang, 0);
    // Kuota pulih: penulisan berikutnya menyimpan token baru.
    bersama.menolakTulis.delete('persist:root');
    a.store.dispatch(a.m.user.setDataSekolah({ sekolahNama: 'Setelah Pulih' }));
    await a.persistor.flush();
    await jeda(20);
    assert.equal(sesiTersimpan(bersama).accessToken, rotasi.accessToken);
  });

  it('rotasi gagal ditulis, lalu B logout (kunci kosong): sesi yang pernah tersimpan hilang, A berhenti', async () => {
    const a = await tab('A', bundelA, bersama);
    await a.masuk(adminA());
    const b = await tab('B', bundelB, bersama);
    bersama.menolakTulis.add('persist:root');
    a.store.dispatch(a.m.user.setUser(adminA({ accessToken: token({ userId: 1, role: 'admin sekolah', sekolah_id: 10, rotasi: 3 }) })));
    await a.persistor.flush();
    await jeda(20);
    bersama.menolakTulis.delete('persist:root');
    await b.keluar();
    assert.equal(a.user().accessToken, null);
  });
});

describe('lintas versi: tab versi lama (satu kunci, user utuh) dan tab versi baru berbagi persist:root', () => {
  it('tab lama login: tab baru merehidrasi hanya user; tema dan pendaftaran lama tidak masuk; tab lama menulis tema: tab baru tidak keluar', async () => {
    const lama = await tabLama('LAMA', bundelA, bersama);
    await lama.masuk(adminA());
    lama.store.dispatch(lama.m.pendaftaran.getPendaftaranSekolah([{ id: 1, nama: 'Pendaftar Rahasia', alamat: 'Jalan Pribadi' }]));
    await lama.ubahTema('GREEN_THEME');
    assert.match(bersama.baca('persist:root'), /Pendaftar Rahasia/, 'kode lama memang menulis pendaftaran di persist:root');
    const baru = await tab('BARU', bundelB, bersama);
    assert.equal(baru.user().userId, 1, 'sesi dari tab lama dipulihkan');
    assert.equal(baru.user().email, 'a@sekolah.test', 'email dibaca ulang dari token');
    assert.deepEqual(baru.store.getState().pendaftaran.pendaftaranSekolah, [], 'pendaftaran dari tab lama tidak dimuat');
    assert.notEqual(baru.store.getState().customizer.activeTheme, 'GREEN_THEME', 'tema dibaca dari persist:preferensi, bukan dari kunci sesi');
    // Tab lama menulis ulang seluruh persist:root (tema berubah, user sama).
    await lama.ubahTema('RED_THEME');
    await jeda(20);
    assert.ok(baru.user().accessToken, 'tab baru tidak dikeluarkan oleh tulisan tema tab lama');
    assert.equal(baru.muatUlang, 0);
    assert.equal(baru.berakhir, 0);
  });

  it('tab baru menulis sesi: tab lama dapat membacanya (kunci, format, dan versi sama) dan sesi pulih utuh', async () => {
    const baru = await tab('BARU', bundelB, bersama);
    await baru.masuk(adminA());
    const akar = JSON.parse(bersama.baca('persist:root'));
    assert.deepEqual(Object.keys(akar).sort(), ['_persist', 'user']);
    assert.equal(JSON.parse(akar._persist).version, -1, 'versi persist sama dengan kode lama');
    const lama = await tabLama('LAMA', bundelA, bersama);
    assert.equal(lama.user().userId, 1);
    assert.equal(lama.user().accessToken, adminA().accessToken);
    assert.equal(lama.user().isLoggedIn, true);
  });

  it('tab lama keluar (purge dan clear): tab baru mengikuti dan berhenti', async () => {
    const lama = await tabLama('LAMA', bundelA, bersama);
    await lama.masuk(adminA());
    const baru = await tab('BARU', bundelB, bersama);
    assert.equal(baru.user().userId, 1);
    await lama.keluar();
    assert.equal(baru.user().accessToken, null);
    assert.equal(baru.muatUlang, 1);
  });

  it('tab lama ganti akun (keluar lalu masuk akun lain): tab baru berhenti dan merehidrasi akun baru', async () => {
    const lama = await tabLama('LAMA', bundelA, bersama);
    await lama.masuk(adminA());
    const baru = await tab('BARU', bundelB, bersama);
    await lama.keluar();
    await lama.masuk(adminB());
    assert.equal(baru.muatUlang >= 1, true);
    const dimuat = await tab('BARU2', bundelB, bersama);
    assert.equal(dimuat.user().userId, 2);
  });

  it('tab baru keluar saat tab lama masih terbuka: tab baru tidak menulis apa pun lagi; tulisan tema tab lama sesudahnya adalah satu-satunya yang dapat menghidupkan sesi', async () => {
    const lama = await tabLama('LAMA', bundelA, bersama);
    await lama.masuk(adminA());
    const baru = await tab('BARU', bundelB, bersama);
    await baru.keluar();
    assert.equal(sesiTersimpan(bersama), null);
    const sebelum = bersama.tulisan.length;
    await baru.persistor.flush();
    await jeda(30);
    assert.equal(bersama.tulisan.slice(sebelum).filter((t) => t.tab === 'BARU' && t.kunci === 'persist:root' && t.nilai !== null).length, 0,
      'tab baru tidak menulis sesi apa pun setelah keluar');
    // Batas yang diketahui: kode lama tanpa penjaga menulis ulang snapshot user-nya saat tema berubah. Tidak dapat dicegah dari sisi tab baru.
    await lama.ubahTema('RED_THEME');
    assert.equal(sesiTersimpan(bersama)?.userId, 1, 'batas yang diketahui: tulisan tab LAMA yang memulihkan sesi');
    assert.equal(bersama.tulisan.slice(sebelum).filter((t) => t.tab === 'BARU' && t.kunci === 'persist:root' && t.nilai !== null && t.nilai.includes(adminA().accessToken)).length, 0,
      'dan itu bukan tulisan tab baru');
  });

  it('flush tema tab BARU yang tertinggal tidak menghidupkan sesi walau tab lama sudah keluar (kunci preferensi terpisah)', async () => {
    const lama = await tabLama('LAMA', bundelA, bersama);
    await lama.masuk(adminA());
    const baru = await tab('BARU', bundelB, bersama);
    baru.tahanPeristiwa();
    baru.store.dispatch(baru.m.customizer.setTheme('RED_THEME'));
    await lama.keluar();
    await baru.persistor.flush();
    await jeda(30);
    assert.equal(sesiTersimpan(bersama), null, 'flush tema tidak menyentuh kunci sesi');
    assert.match(bersama.baca('persist:preferensi'), /RED_THEME/);
  });
});

describe('perubahan lingkup: nama sekolah saja tidak memasang ulang halaman', () => {
  it('generasi sesi tetap pada perubahan sekolahNama dengan id dan persona sama; naik pada perubahan id', async () => {
    const a = await tab('A', bundelA, bersama);
    await a.masuk(kepala(7, { sekolahNama: 'Nama Lama', daftarPersona: [KEPALA] }));
    const g0 = a.m.cache.ambilGenerasiSesi();
    a.store.dispatch(a.m.user.setDataSekolah({ sekolahNama: 'Nama Baru' }));
    a.store.dispatch(a.m.user.setDataSekolah({ sekolahNama: 'Nama Lain Lagi' }));
    assert.equal(a.m.cache.ambilGenerasiSesi(), g0);
    a.store.dispatch(a.m.user.setDataSekolah({ sekolah_id: 99 }));
    assert.equal(a.m.cache.ambilGenerasiSesi(), g0 + 1);
  });
});
