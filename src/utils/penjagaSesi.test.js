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
const token = (klaim, exp = SEKARANG() + 3600) => `${b64({ alg: 'none' })}.${b64({ ...klaim, exp })}.x`;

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
  const tab = new Set();
  const tulisan = [];
  const kirim = (dari, key, newValue, oldValue) => tab.forEach((t) => { if (t !== dari) t.target.pancarkan({ key, newValue, oldValue }); });
  return {
    isi,
    tulisan,
    daftar: (t) => tab.add(t),
    lepas: (t) => tab.delete(t),
    baca: (k) => isi.get(k) ?? null,
    tulis(dari, k, v) {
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
      tab.forEach((t) => { if (t !== dari) t.target.pancarkan({ key: null, newValue: null, oldValue: null }); });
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
async function buatTab(nama, m, bersama, { pasangPenjaga = true, jedaPeriksaMs = 0, bacaLangsung = true } = {}) {
  const tab = { nama, m, qc: new QueryClient(), target: buatTarget(), dokumen: buatTarget(), muatUlang: 0, berakhir: 0 };
  const mesin = {
    getItem: async (k) => bersama.baca(k),
    setItem: async (k, v) => bersama.tulis(tab, k, v),
    removeItem: async (k) => bersama.hapus(tab, k),
  };
  const akar = m.redux.combineReducers({
    user: m.user.default, customizer: m.customizer.default, sidebar: m.sidebar.default, pendaftaran: m.pendaftaran.default,
  });
  tab.store = m.rtk.configureStore({
    reducer: m.persist.persistReducer({ ...m.persistensi.buatKonfigPersist(mesin), timeout: 0 }, akar),
    middleware: (gdm) => gdm({ serializableCheck: false, immutableCheck: false }),
  });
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
      targetPenyimpanan: tab.target,
      targetDokumen: tab.dokumen,
      bacaPenyimpanan: bacaLangsung ? () => bersama.baca(m.penjaga.KUNCI_PERSIST) : undefined,
      hentikanPenyimpanan: () => tab.persistor.pause(),
      lanjutkanPenyimpanan: () => tab.persistor.persist(),
      muatUlang: () => { tab.muatUlang += 1; },
      saatSesiBerakhir: () => { tab.berakhir += 1; tab.store.dispatch(m.user.clearUser()); },
      jedaPeriksaMs,
    });
  }
  tab.masuk = async (akun) => { tab.store.dispatch(m.user.setUser(akun)); await tab.persistor.flush(); await jeda(); };
  tab.keluar = async () => { tab.store.dispatch(m.user.clearUser()); await tab.persistor.purge(); await jeda(); };
  tab.user = () => tab.store.getState().user;
  tab.bongkar = () => { tab.lepasPenjaga?.(); tab.lepasPembersih(); bersama.lepas(tab); tab.qc.clear(); };
  return tab;
}

const sesiTersimpan = (bersama) => {
  const mentah = bersama.baca('persist:root');
  if (!mentah) return null;
  const akar = JSON.parse(mentah);
  return akar.user ? JSON.parse(akar.user) : null;
};

const isiCachePrivat = (qc) => {
  qc.setQueryData(['siswa-paged', 1], { daftar: [{ nama: 'Murid Rahasia' }] });
  qc.setQueryData(['kepala-sekolah', 7, 'perlu-perhatian', 'absen'], { daftar: [{ nama: 'Murid Perhatian' }] });
  qc.setQueryData(['konteks', 1, '/api/v1/konteks'], { persona: [] });
};

let bersama;
let tabs;
const tab = async (...argumen) => { const t = await buatTab(...argumen); tabs.push(t); return t; };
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
    assert.equal(bersama.tulisan.slice(sebelumTulis).filter((t) => t.tab === 'A').length, 0, 'tab A tidak menulis apa pun ke penyimpanan');
    assert.equal(sesiTersimpan(bersama)?.accessToken ?? null, null, 'penyimpanan tetap kosong seperti yang ditinggalkan tab B');
  });

  it('tab yang penyimpanannya kosong (keluar penuh) lewat storage.clear: sesi tab A berakhir', async () => {
    const a = await tab('A', bundelA, bersama);
    await a.masuk(adminA());
    isiCachePrivat(a.qc);
    a.target.pancarkan({ key: null, newValue: null, oldValue: null });
    assert.equal(a.user().accessToken, null);
    assert.equal(a.qc.getQueryCache().getAll().length, 0);
    assert.equal(a.muatUlang, 1);
  });

  it('kunci persist rusak atau tanpa token juga dianggap sesi sudah berakhir', async () => {
    for (const nilai of ['{bukan json', JSON.stringify({ user: JSON.stringify({ userId: 1 }) }), JSON.stringify({})]) {
      const a = await tab('A', bundelA, penyimpananBersama());
      await a.masuk(adminA());
      a.target.pancarkan({ key: 'persist:root', newValue: nilai });
      assert.equal(a.user().accessToken, null, nilai);
      assert.equal(a.muatUlang, 1);
    }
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
    assert.deepEqual(bersama.tulisan.slice(sebelumTulis).filter((t) => t.tab === 'A'), [], 'tab A tidak menulis apa pun sesudah peristiwa');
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
    a.target.pancarkan({ key: 'persist:lain', newValue: null });
    a.target.pancarkan({ key: 'tema', newValue: 'gelap' });
    assert.ok(a.user().accessToken);
    assert.equal(a.muatUlang, 0);
  });

  it('peristiwa beruntun sesudah sesi dihentikan tidak menjalankan penghentian kedua', async () => {
    const a = await tab('A', bundelA, bersama);
    await a.masuk(adminA());
    a.target.pancarkan({ key: 'persist:root', newValue: null });
    a.target.pancarkan({ key: 'persist:root', newValue: null });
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
    a.target.pancarkan({ key: 'persist:root', newValue: null });
    assert.equal(a.muatUlang, 0);
  });

  it('tab yang dijeda lalu memulai sesi baru melanjutkan penyimpanan', async () => {
    const a = await tab('A', bundelA, bersama);
    await a.masuk(adminA());
    a.target.pancarkan({ key: 'persist:root', newValue: null });
    assert.equal(a.muatUlang, 1);
    // Muat ulang dibatalkan pengguna (mis. dialog beforeunload): tab masuk lagi di tempat. Penulisan dilanjutkan, dan
    // perubahan state berikutnya (di aplikasi: penyegaran persona oleh useKonteks) menulis sesi baru.
    a.store.dispatch(a.m.user.setUser(adminB()));
    a.store.dispatch(a.m.user.setDaftarPersona([GURU]));
    await a.persistor.flush();
    await jeda();
    assert.equal(sesiTersimpan(bersama).userId, 2, 'penyimpanan dilanjutkan dan menerima sesi baru');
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
  it('persona bertambah atau dicabut: kueri privat dibuang, konteks bertahan dan ditandai usang, sesi tetap', async () => {
    const a = await tab('A', bundelA, bersama);
    await a.masuk(kepala(7, { daftarPersona: [KEPALA, GURU], sekolahNama: 'Sekolah Satu' }));
    isiCachePrivat(a.qc);
    a.store.dispatch(a.m.user.setDaftarPersona([GURU]));
    assert.equal(a.qc.getQueryData(['siswa-paged', 1]), undefined);
    assert.equal(a.qc.getQueryData(['kepala-sekolah', 7, 'perlu-perhatian', 'absen']), undefined);
    assert.deepEqual(a.qc.getQueryData(['konteks', 1, '/api/v1/konteks']), { persona: [] }, 'kueri netral bertahan');
    assert.equal(a.qc.getQueryState(['konteks', 1, '/api/v1/konteks']).isInvalidated, true);
    assert.ok(a.user().accessToken, 'sesi tidak berakhir');
    assert.equal(a.muatUlang, 0);
  });

  it('nama sekolah berubah (keduanya diketahui): cache privat dibuang', async () => {
    const a = await tab('A', bundelA, bersama);
    await a.masuk(kepala(7, { sekolahNama: 'Sekolah Satu' }));
    isiCachePrivat(a.qc);
    a.store.dispatch(a.m.user.setDataSekolah({ sekolahNama: 'Sekolah Dua' }));
    assert.equal(a.qc.getQueryData(['siswa-paged', 1]), undefined);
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

  it('konteksBerubah: hanya bila kedua sisi diketahui dan berbeda', () => {
    const { penjaga } = bundelA;
    const tanda = (sekolah, persona) => ({ sekolah, persona });
    assert.equal(penjaga.konteksBerubah(tanda(null, null), tanda('A', 'x')), false);
    assert.equal(penjaga.konteksBerubah(tanda('A', 'x'), tanda(null, null)), false);
    assert.equal(penjaga.konteksBerubah(tanda('A', 'x'), tanda('A', 'x')), false);
    assert.equal(penjaga.konteksBerubah(tanda('A', 'x'), tanda('B', 'x')), true);
    assert.equal(penjaga.konteksBerubah(tanda('A', 'x'), tanda('A', 'y')), true);
    assert.deepEqual(penjaga.tandaKonteks({ sekolahNama: 'S', daftarPersona: [GURU, KEPALA] }),
      penjaga.tandaKonteks({ sekolahNama: 'S', daftarPersona: [KEPALA, GURU] }), 'urutan persona tidak berpengaruh');
    assert.equal(penjaga.tandaKonteks({}).persona, null);
  });
});
