// W2-2 & E2: sesudah tambah wali saat WhatsApp nonaktif, peringatan WhatsApp yang bermakna sama hanya tampil satu kali,
// peringatan lain dari server tetap tampil, dan peringatan tautan menyatakan dapat diterbitkan ulang selama belum aktivasi.
import test, { before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';
import { bacaHasilTambahWali } from '../whatsApp/statusWhatsapp.js';

const RESPONS_WA_NONAKTIF_BACKEND = {
  msg: 'Wali berhasil dibuat dan ditautkan ke 1 anak. Informasi akun tidak dikirim otomatis melalui WhatsApp; mohon sampaikan informasi akun secara manual kepada wali.',
  peringatan: 'Layanan WhatsApp tidak resmi sedang nonaktif. Informasi akun tidak dikirim otomatis dan harus disampaikan admin kepada wali.',
  data: {
    user_id: 21,
    email: 'wali@contoh.test',
    link_aktivasi: 'http://contoh.test/auth/aktivasi/token-uji',
    total_anak: 1,
  },
};

let m;

before(async () => {
  m = await muatModulUji({
    rq: '@tanstack/react-query',
    kunci: 'src/utils/hasilTidakPasti.js',
    form: 'src/apps/admin-sekolah/data-wali-siswa/Add/WaliSiswaForm.jsx',
  }, {
    tiruan: {
      '(^|/)axiosInstance$': 'export default { get: async () => ({ data: { data: [] } }), post: async () => ({ data: {} }) };',
      'useStatusWhatsapp$': 'export default () => ({ fiturAktif: false, fiturNonaktif: true, fiturStatus: "nonaktif" });',
    },
  });
});

beforeEach(() => {
  m.kunci.penyimpanKunciHasilTidakPasti.bersihkan();
  globalThis.__uji = {
    queryClient: new m.rq.QueryClient(),
    useQuery: () => ({ data: [], isError: false }),
    useMutation: () => ({ mutate: () => {}, isPending: false }),
  };
});

test('W2-2 fungsi murni: peringatan WhatsApp yang sudah tercakup di msg tidak diduplikasi, tetapi panel tetap menetap', () => {
  const hasil = bacaHasilTambahWali(RESPONS_WA_NONAKTIF_BACKEND);
  assert.equal(hasil.peringatan, null);
  assert.equal(hasil.perluPanelMenetap, true);
  assert.match(hasil.pesan, /WhatsApp/i);
  assert.equal(hasil.linkAktivasi, 'http://contoh.test/auth/aktivasi/token-uji');

  // Walau tanpa link_aktivasi, panel tetap menetap agar pesan manual sempat dibaca.
  const tanpaLink = bacaHasilTambahWali({
    ...RESPONS_WA_NONAKTIF_BACKEND,
    data: { user_id: 22, email: 'wali2@contoh.test', total_anak: 1 },
  });
  assert.equal(tanpaLink.peringatan, null);
  assert.equal(tanpaLink.perluPanelMenetap, true);
});

test('W2-2 fungsi murni: peringatan lain dari server tidak ditelan', () => {
  const peringatanLain = bacaHasilTambahWali({
    ...RESPONS_WA_NONAKTIF_BACKEND,
    peringatan: 'Nomor telepon wali belum terverifikasi di sistem.',
  });
  assert.equal(peringatanLain.peringatan, 'Nomor telepon wali belum terverifikasi di sistem.');

  const campuran = bacaHasilTambahWali({
    ...RESPONS_WA_NONAKTIF_BACKEND,
    peringatan: 'Layanan WhatsApp tidak resmi sedang nonaktif. Nomor telepon wali perlu diperiksa ulang.',
  });
  assert.equal(campuran.peringatan, 'Layanan WhatsApp tidak resmi sedang nonaktif. Nomor telepon wali perlu diperiksa ulang.');

  const msgSingkat = bacaHasilTambahWali({
    msg: 'Wali berhasil dibuat dan ditautkan ke 1 anak.',
    peringatan: RESPONS_WA_NONAKTIF_BACKEND.peringatan,
    data: RESPONS_WA_NONAKTIF_BACKEND.data,
  });
  assert.equal(msgSingkat.peringatan, RESPONS_WA_NONAKTIF_BACKEND.peringatan);
});

test('W2-2 & E2 komponen WaliSiswaForm: memakai PanelTautanAktivasiWali, satu info WhatsApp, dan peringatan dapat diterbitkan ulang', () => {
  let onSuccessMutasi = null;
  globalThis.__uji.useMutation = (opsi) => {
    onSuccessMutasi = opsi.onSuccess;
    return { mutate: () => {}, isPending: false };
  };

  const r = renderDangkal(m.form.default, { setSuccess: () => {}, setError: () => {} });
  onSuccessMutasi(RESPONS_WA_NONAKTIF_BACKEND, {}, {});

  const panel = cariNama(r.render(), 'PanelTautanAktivasiWali');
  assert.ok(panel, 'WaliSiswaForm harus memakai ulang PanelTautanAktivasiWali');
  const rPanel = renderDangkal(panel.type, panel.props);
  const alerts = cariSemua(rPanel.render(), (_el, n) => n === 'Alert');
  const teksAlerts = alerts.map((a) => ({ severity: a.props.severity, teks: teksPohon(a) }));

  const alertsWhatsapp = teksAlerts.filter((a) => /whatsapp|tidak dikirim otomatis/i.test(a.teks));
  assert.equal(alertsWhatsapp.length, 1);

  const alertTautan = teksAlerts.filter((a) => /rahasia/i.test(a.teks) && /diterbitkan ulang/i.test(a.teks));
  assert.equal(alertTautan.length, 1);
  assert.equal(alertTautan[0].severity, 'warning');
  assert.doesNotMatch(alertTautan[0].teks, /tidak dapat ditampilkan ulang/i);
  assert.doesNotMatch(alertTautan[0].teks, /\banda\b/i);
});
