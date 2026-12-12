// Satu batas generasi untuk SEMUA jalur penghentian sesi, dan efek yang dijaganya (SES-W putaran 2, butir 5 dan 6):
// kunci hasil belum pasti ikut naik, unduhan (ZIP/PNG kartu, ekspor profil BK) tidak dibuka sesudah sesi berakhir, DELETE WhatsApp
// yang lambat tidak memperbarui cache, dan impor soket yang selesai sesudah sesi berakhir tidak menyambung.
import { Buffer } from 'node:buffer';
import { afterEach, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient } from '@tanstack/react-query';
import { cariSemua, muatModulUji, renderDangkal, teksPohon } from './ujiKomponen.js';

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const token = (klaim) => `${b64({ alg: 'none' })}.${b64({ ...klaim, exp: Math.floor(Date.now() / 1000) + 3600 })}.x`;
const jeda = (ms = 10) => new Promise((r) => { setTimeout(r, ms); });
const KEPALA = { kode: 'kepala_sekolah', label: 'Kepala Sekolah', portal: '/dashboard/kepala-sekolah', tahun_ajaran_id: null };
const GURU = { kode: 'guru_mapel', label: 'Guru Mapel', portal: '/dashboard/guru-sekolah', tahun_ajaran_id: null };

let m;
before(async () => {
  m = await muatModulUji({
    cache: 'src/utils/cacheSesi.js',
    kunci: 'src/utils/hasilTidakPasti.js',
    penjaga: 'src/utils/penjagaSesi.js',
    user: 'src/store/apps/user/userSlice.js',
    rtk: '@reduxjs/toolkit',
    qr: 'src/views/apps/admin-sekolah/qr-code/QrCodeGenerateList.jsx',
    ekspor: 'src/components/pemetaan-siswa/profilBkExportApi.js',
    wa: 'src/views/apps/admin-sekolah/whatsApp/WhatsAppList.jsx',
    statusWa: 'src/apps/admin-sekolah/whatsApp/statusWhatsapp.js',
  }, {
    tiruan: {
      '(^|/)axiosInstance(\\.js)?$': 'export default { get: (...a) => globalThis.__http.get(...a), delete: (...a) => globalThis.__http.delete(...a) };',
      '(^|/)unduhBerkas$': 'export const picuUnduhBlob = (...a) => globalThis.__uji.unduhan.push(a); export const ekstrakGalatUnduh = async () => ({ status: 500, kode: null, dibatalkan: false });',
      'utils/socket$': 'export const pakaiSoket = (p) => { globalThis.__soket.dipakai.push(p); return () => { globalThis.__soket.dilepas += 1; }; };',
    },
  });
});

const akun = (userId, sekolah = 10, ekstra = {}) => ({
  name: `Pengguna ${userId}`, role: 'pegawai', userId, accessToken: token({ userId, role: 'pegawai', sekolah_id: sekolah }), daftarPersona: [KEPALA], ...ekstra,
});

describe('satu generasi untuk semua jalur penghentian sesi', () => {
  let store;
  let qc;
  let lepasPembersih;
  let lepasPenjaga;
  let dijeda;
  beforeEach(() => {
    store = m.rtk.configureStore({ reducer: { user: m.user.default } });
    store.dispatch(m.user.setUser(akun(7)));
    qc = new QueryClient();
    lepasPembersih = m.cache.pasangPembersihCacheSesi({ store, queryClient: qc });
    dijeda = 0;
    lepasPenjaga = m.penjaga.pasangPenjagaSesi({
      store, queryClient: qc, saatSesiBerakhir: () => store.dispatch(m.user.clearUser()), muatUlang: () => { dijeda += 1; }, jedaPeriksaMs: 0,
    });
  });
  afterEach(() => { lepasPenjaga(); lepasPembersih(); qc.clear(); });

  const nomorKunci = () => m.kunci.penyimpanKunciHasilTidakPasti.sesi();
  const kunciTerkunci = () => {
    m.kunci.penyimpanKunciHasilTidakPasti.pasang('sasaran-1', { pesan: 'hasil belum pasti', konteks: { nama: 'Murid Rahasia' } });
    return () => m.kunci.penyimpanKunciHasilTidakPasti.ambil('sasaran-1');
  };

  it('nomor sesi penyimpan kunci hasil belum pasti = generasi sesi bersama', () => {
    assert.equal(nomorKunci(), m.cache.ambilGenerasiSesi());
    m.cache.naikkanGenerasiSesi();
    assert.equal(nomorKunci(), m.cache.ambilGenerasiSesi());
  });

  it('keluar paksa (bersihkan langsung) menaikkan kedua nomor dan mengosongkan kunci', () => {
    const ada = kunciTerkunci();
    const awal = m.cache.ambilGenerasiSesi();
    m.kunci.penyimpanKunciHasilTidakPasti.bersihkan();
    assert.equal(m.cache.ambilGenerasiSesi(), awal + 1);
    assert.equal(nomorKunci(), awal + 1);
    assert.equal(ada(), null);
  });

  it('clearUser (logout) dan ganti akun menaikkan keduanya dan mengosongkan kunci', () => {
    const ada = kunciTerkunci();
    const awal = nomorKunci();
    store.dispatch(m.user.setUser(akun(8)));
    assert.equal(nomorKunci(), awal + 1);
    assert.equal(ada(), null);
    kunciTerkunci();
    store.dispatch(m.user.clearUser());
    assert.equal(nomorKunci(), awal + 2);
  });

  it('kedaluwarsa pasif menaikkan keduanya (sebelumnya hanya generasi sesi bersama, lewat clearUser)', () => {
    lepasPenjaga();
    const kedaluwarsa = { ...akun(7), accessToken: `${b64({ alg: 'none' })}.${b64({ userId: 7, exp: Math.floor(Date.now() / 1000) + 3600 })}.x` };
    store.dispatch(m.user.setUser(kedaluwarsa));
    const ada = kunciTerkunci();
    let berakhir = 0;
    lepasPenjaga = m.penjaga.pasangPenjagaSesi({
      store, queryClient: qc, saatSesiBerakhir: () => { berakhir += 1; }, jedaPeriksaMs: 0,
      targetDokumen: { visibilityState: 'visible', addEventListener: (_j, fn) => { globalThis.__tampil = fn; }, removeEventListener: () => {} },
    });
    const awal = nomorKunci();
    const asli = Date.now;
    Date.now = () => asli() + 3 * 3600 * 1000;
    try {
      globalThis.__tampil();
    } finally {
      Date.now = asli;
    }
    assert.equal(berakhir, 1);
    assert.equal(nomorKunci(), awal + 1, 'generasi naik walau saatSesiBerakhir tidak men-clearUser');
    assert.equal(ada(), null);
  });

  it('penghentian karena tab lain menaikkan keduanya', () => {
    lepasPenjaga();
    const ada = kunciTerkunci();
    const awal = nomorKunci();
    const target = { addEventListener: (_j, fn) => { globalThis.__storage = fn; }, removeEventListener: () => {} };
    lepasPenjaga = m.penjaga.pasangPenjagaSesi({
      store, queryClient: qc, saatSesiBerakhir: () => store.dispatch(m.user.clearUser()), muatUlang: () => {}, jedaPeriksaMs: 0,
      targetPenyimpanan: target, bacaPenyimpanan: () => null,
    });
    globalThis.__storage({ key: 'persist:root', newValue: null });
    assert.ok(nomorKunci() > awal);
    assert.equal(ada(), null);
  });

  it('perubahan lingkup (persona atau sekolah) menaikkan generasi; penyegaran token dengan lingkup sama tidak', () => {
    const awal = nomorKunci();
    store.dispatch(m.user.setUser({ ...akun(7), accessToken: token({ userId: 7, role: 'pegawai', sekolah_id: 10, penyegaran: 1 }) }));
    assert.equal(nomorKunci(), awal, 'penyegaran token akun dan sekolah sama: tidak naik');
    store.dispatch(m.user.setDaftarPersona([KEPALA, GURU]));
    assert.equal(nomorKunci(), awal + 1, 'persona berubah');
    store.dispatch(m.user.setDataSekolah({ sekolah_id: 99 }));
    assert.equal(nomorKunci(), awal + 2, 'sekolah berubah (id dari konteks)');
  });

  it('mutasi yang mulai di sekolah lama tidak menulis cache sesudah sekolah akun yang sama berganti', async () => {
    let lepas;
    const tahan = new Promise((r) => { lepas = r; });
    const opsi = m.cache.jagaMutasiSesi({
      mutationFn: () => tahan,
      onSuccess: (h) => qc.setQueryData(['profil', 7], h),
    });
    const { MutationObserver } = await import('@tanstack/react-query');
    const o = new MutationObserver(qc, opsi);
    const selesai = o.mutate({}).catch(() => {});
    await jeda();
    store.dispatch(m.user.setDataSekolah({ sekolah_id: 11 }));
    store.dispatch(m.user.setDataSekolah({ sekolah_id: 12 }));
    lepas({ nama: 'Data Sekolah Lama' });
    await selesai;
    assert.equal(qc.getQueryData(['profil', 7]), undefined);
  });
});

describe('unduhan dan ekspor sesudah sesi berakhir', () => {
  let qc;
  beforeEach(() => {
    qc = new QueryClient();
    globalThis.__uji = {
      queryClient: qc,
      useQuery: ({ queryKey }) => {
        if (queryKey?.[0] === 'kelasOptions') return { data: [{ id: 10, nama_kelas: 'X IPA 1' }], isLoading: false, isError: false };
        if (queryKey?.[0] === 'siswaOptions') return { data: [{ id: 's1', User: { name: 'Budi' }, Kelas: { nama_kelas: 'X IPA 1' }, nis: '1' }], isLoading: false, isError: false };
        return { data: [], isLoading: false, isError: false };
      },
      useMutation: (opsi) => ({ mutate: (v) => opsi?.onSuccess?.({ card_url: 'http://contoh.test/kartu.png' }, v), isPending: false }),
      unduhan: [],
    };
  });
  afterEach(() => qc.clear());

  const tahanGet = () => {
    let selesai;
    globalThis.__http = { get: () => new Promise((r) => { selesai = () => r({ data: new Uint8Array([1, 2, 3]), headers: {} }); }) };
    return () => selesai();
  };
  const tombolZip = (r) => cariSemua(r.render(), (el, n) => n === 'Button' && el.props.variant === 'outlined' && el.props.startIcon)[0];

  it('ZIP kartu kelas: GET selesai sesudah sesi berakhir tidak membuka unduhan dan tidak menampilkan galat', async () => {
    const selesai = tahanGet();
    const r = renderDangkal(m.qr.default, {});
    cariSemua(r.render(), (el) => el.props?.name === 'kelas_id')[0].props.onChange({ target: { name: 'kelas_id', value: 10 } });
    const proses = tombolZip(r).props.onClick();
    m.cache.naikkanGenerasiSesi();
    selesai();
    await proses;
    assert.deepEqual(globalThis.__uji.unduhan, []);
    r.bongkar();
  });

  it('ZIP kartu kelas: kontrol, sesi sama tetap mengunduh', async () => {
    const selesai = tahanGet();
    const r = renderDangkal(m.qr.default, {});
    cariSemua(r.render(), (el) => el.props?.name === 'kelas_id')[0].props.onChange({ target: { name: 'kelas_id', value: 10 } });
    const proses = tombolZip(r).props.onClick();
    selesai();
    await proses;
    assert.equal(globalThis.__uji.unduhan.length, 1);
    r.bongkar();
  });

  it('PNG kartu satuan: GET selesai sesudah sesi berakhir tidak membuka unduhan', async () => {
    const selesai = tahanGet();
    const r = renderDangkal(m.qr.default, {});
    cariSemua(r.render(), (_el, n) => n === 'QrCodeGenerate')[0].props.handlePreview('s1');
    const tombol = cariSemua(r.render(), (el, n) => n === 'Button' && el.props.variant === 'contained')[0];
    const proses = tombol.props.onClick();
    m.cache.naikkanGenerasiSesi();
    selesai();
    await proses;
    assert.deepEqual(globalThis.__uji.unduhan, []);
    // Kontrol: unduhan berikutnya pada sesi baru berjalan.
    const selesai2 = tahanGet();
    const proses2 = cariSemua(r.render(), (el, n) => n === 'Button' && el.props.variant === 'contained')[0].props.onClick();
    selesai2();
    await proses2;
    assert.equal(globalThis.__uji.unduhan.length, 1);
    r.bongkar();
  });

  const pasangDokumen = () => {
    const catat = { klik: 0, buka: 0, objek: 0 };
    globalThis.document = { createElement: () => ({ click: () => { catat.klik += 1; }, remove: () => {} }), body: { appendChild: () => {} } };
    globalThis.window = { open: () => { catat.buka += 1; } };
    globalThis.URL.createObjectURL = () => { catat.objek += 1; return 'blob:uji'; };
    globalThis.URL.revokeObjectURL = () => {};
    return catat;
  };
  const bersihDokumen = () => { delete globalThis.document; delete globalThis.window; };

  it('ekspor profil BK: Blob yang tiba sesudah sesi berakhir tidak diunduh dan tidak membuka tab', async () => {
    const catat = pasangDokumen();
    try {
      let selesai;
      globalThis.__http = { get: () => new Promise((r) => { selesai = () => r({ data: new Uint8Array([1]), headers: { 'content-type': 'application/pdf' } }); }) };
      const proses = m.ekspor.exportProfilBkPdf('s1', { namaSiswa: 'Budi' });
      m.cache.naikkanGenerasiSesi();
      selesai();
      assert.equal(await proses, null);
      assert.deepEqual(catat, { klik: 0, buka: 0, objek: 0 });
      // Pratinjau (inline) sama.
      globalThis.__http = { get: () => new Promise((r) => { selesai = () => r({ data: new Uint8Array([1]), headers: { 'content-type': 'application/pdf' } }); }) };
      const inline = m.ekspor.exportProfilBkPdf('s1', { inline: true });
      m.cache.naikkanGenerasiSesi();
      selesai();
      assert.equal(await inline, null);
      assert.equal(catat.buka, 0);
    } finally {
      bersihDokumen();
    }
  });

  it('ekspor profil BK: kontrol, sesi sama mengunduh; galat dari sesi lama tidak dilempar ke layar sesi baru', async () => {
    const catat = pasangDokumen();
    try {
      globalThis.__http = { get: async () => ({ data: new Uint8Array([1]), headers: { 'content-type': 'application/pdf' } }) };
      assert.match(await m.ekspor.exportProfilBkPdf('s1', { namaSiswa: 'Budi' }), /Profil-BK-Budi/);
      assert.equal(catat.klik, 1);
      let gagal;
      globalThis.__http = { get: () => new Promise((_r, tolak) => { gagal = () => tolak(Object.assign(new Error('x'), { response: { data: { msg: 'Galat akun lama' } } })); }) };
      const proses = m.ekspor.exportProfilBkPdf('s1', {});
      m.cache.naikkanGenerasiSesi();
      gagal();
      assert.equal(await proses, null);
    } finally {
      bersihDokumen();
    }
  });
});

describe('WhatsAppList', () => {
  let qc;
  beforeEach(() => {
    qc = new QueryClient();
    globalThis.__soket = { dipakai: [], dilepas: 0 };
    qc.setQueryData(m.statusWa.QUERY_KEY_WHATSAPP_STATUS, { aktif: true, data: [{ sekolah_id: 1, status: 'connected' }] });
    globalThis.__uji = {
      queryClient: qc,
      useQuery: () => ({ data: { aktif: true, data: [{ sekolah_id: 1, status: 'connected' }] }, isPending: false, fetchStatus: 'idle', isError: false }),
    };
  });
  afterEach(() => qc.clear());

  it('DELETE lama yang selesai sesudah sesi berakhir tidak memperbarui cache status yang sudah diisi ulang dan tidak menampilkan pesan', async () => {
    let selesai;
    globalThis.__http = { delete: () => new Promise((r) => { selesai = () => r({ data: {} }); }), get: async () => ({ data: {} }) };
    const layar = renderDangkal(m.wa.default, {});
    await jeda(15);
    const sesi = cariSemua(layar.render(), (_el, n) => n === 'WhatsAppSession')[0];
    const proses = sesi.props.handleLogout(1);
    // Sesi berakhir, akun lain masuk, dan cache status diisi ulang untuk akun itu (status connected untuk sekolah 1).
    m.cache.naikkanGenerasiSesi();
    qc.setQueryData(m.statusWa.QUERY_KEY_WHATSAPP_STATUS, { aktif: true, data: [{ sekolah_id: 1, status: 'connected' }] });
    selesai();
    await proses;
    assert.equal(qc.getQueryData(m.statusWa.QUERY_KEY_WHATSAPP_STATUS).data[0].status, 'connected');
    assert.doesNotMatch(JSON.stringify(layar.render()), /Berhasil keluar dari sesi WhatsApp/);
    layar.bongkar();
  });

  it('DELETE pada sesi yang sama (kontrol) memperbarui cache dan menampilkan pesan', async () => {
    globalThis.__http = { delete: async () => ({ data: {} }), get: async () => ({ data: {} }) };
    const layar = renderDangkal(m.wa.default, {});
    await jeda(15);
    const sesi = cariSemua(layar.render(), (_el, n) => n === 'WhatsAppSession')[0];
    await sesi.props.handleLogout(1);
    assert.equal(qc.getQueryData(m.statusWa.QUERY_KEY_WHATSAPP_STATUS).data[0].status, 'disconnected');
    assert.match(JSON.stringify(layar.render()), /Berhasil keluar dari sesi WhatsApp/);
    layar.bongkar();
  });

  it('sesi berakhir sebelum impor soket selesai sementara komponen masih terpasang: tidak ada konsumen dan tidak ada sambungan', async () => {
    const layar = renderDangkal(m.wa.default, {});
    // Efek sudah berjalan dan impor dijadwalkan; sesi berakhir SEBELUM callback impor jalan.
    m.cache.naikkanGenerasiSesi();
    await jeda(20);
    assert.equal(globalThis.__soket.dipakai.length, 0, 'pakaiSoket tidak dipanggil');
    layar.bongkar();
    assert.equal(globalThis.__soket.dilepas, 0);
  });

  it('kontrol: sesi tidak berakhir, impor soket memasang konsumen', async () => {
    const layar = renderDangkal(m.wa.default, {});
    await jeda(20);
    assert.equal(globalThis.__soket.dipakai.length, 1);
    layar.bongkar();
    assert.equal(globalThis.__soket.dilepas, 1);
  });
});
