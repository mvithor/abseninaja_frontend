// Titik sekolah dan jam kerja wajib selagi presensi pegawai menyala (keputusan pemilik 18 Des): server menolak dengan 409
// dan `msg`-nya tampil di tiap layar; teks petunjuk titik mengikuti sakelar. Tidak ada penolakan di klien.
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient } from '@tanstack/react-query';
import { cariNama, muatModulUji, renderDangkal, teksPohon } from '../../utils/ujiKomponen.js';

const galat409 = (kode, msg, lain) => Object.assign(new Error('http'), {
  response: { status: 409, data: { msg, kode, ...lain }, headers: {} },
});
const SEKOLAH = { sekolahNama: 'MTs Contoh', bentukPendidikan: 'MTs' };
const AKTIF = { ...SEKOLAH, fiturAktif: ['presensi_pegawai'] };
const MATI = { ...SEKOLAH, fiturAktif: [] };
const LAMA = /Bila lintang dan bujur dikosongkan, lokasi tidak diperiksa\./;
const WAJIB = /Selagi presensi pegawai aktif, lintang dan bujur wajib diisi\./;
const DATA = { lintang: -6.2, bujur: 106.8, radius_m: 150, jam_kerja: null };

let m;
before(async () => {
  m = await muatModulUji(
    {
      admin: 'src/views/apps/admin-sekolah/presensi-pegawai/PengaturanPresensiPegawai.jsx',
      dialog: 'src/apps/presensi-pegawai/admin/DialogJamKerja.jsx',
      fitur: 'src/views/apps/super-admin/fitur-tambahan-sekolah/FiturTambahanEdit.jsx',
    },
    { tiruan: { '(^|/)axiosInstance(\\.js)?$': 'export default {};' } },
  );
});

const klien = [];
after(() => klien.forEach((qc) => qc.clear()));

/** Render satu komponen; opsi useMutation terakhir disimpan supaya jawaban server dapat ditirukan. */
const pasang = (fungsi, { user = {}, jawabKueri = () => ({ isPending: true, isError: false }), props = {} } = {}) => {
  const qc = new QueryClient();
  klien.push(qc);
  let opsiMutasi;
  globalThis.__uji = {
    queryClient: qc,
    params: { id: '12' },
    state: { user: { userId: 7, ...user } },
    useQuery: (opsi) => ({ refetch: () => {}, isFetching: false, ...jawabKueri(opsi) }),
    useMutation: (opsi) => { opsiMutasi = opsi; return { mutate: () => {}, isPending: false }; },
  };
  let nilai;
  const layar = renderDangkal((p) => { nilai = fungsi(p); return nilai; }, props);
  return {
    pohon: () => { layar.render(); return nilai; },
    /** Menjalankan onMutate lalu onError seperti TanStack saat server menolak. */
    tolak: async (galat, variabel) => {
      const konteks = await opsiMutasi.onMutate?.(variabel);
      opsiMutasi.onError(galat, variabel, konteks);
      opsiMutasi.onSettled?.();
    },
    bongkar: () => layar.bongkar(),
  };
};

const siap = () => ({ isPending: false, isError: false, data: DATA });
const komponenAdmin = (nama, user) => {
  const halaman = pasang(() => m.admin.default(), { user, jawabKueri: siap });
  const elemen = cariNama(halaman.pohon(), nama);
  halaman.bongkar();
  return elemen;
};
const form = (user) => {
  const elemen = komponenAdmin('FormPengaturan', user);
  return pasang((p) => elemen.type(p), { user, props: elemen.props });
};

describe('petunjuk titik sekolah mengikuti sakelar presensi pegawai', () => {
  const teks = (user) => {
    const s = form(user);
    const hasil = teksPohon(s.pohon());
    s.bongkar();
    assert.match(hasil, /di luar area sekolah ditolak/);
    assert.doesNotMatch(hasil, /\bAnda\b|—/);
    return hasil;
  };

  it('mati: lokasi tidak diperiksa bila dikosongkan', () => {
    assert.match(teks(MATI), LAMA);
    assert.doesNotMatch(teks(MATI), WAJIB);
  });

  it('menyala: titik wajib diisi, tanpa janji lokasi tidak diperiksa', () => {
    assert.match(teks(AKTIF), WAJIB);
    assert.doesNotMatch(teks(AKTIF), /lokasi tidak diperiksa/);
  });

  it('sakelar belum diketahui: tidak menyatakan salah satunya', () => {
    for (const user of [{}, { ...SEKOLAH, fiturAktif: [], fiturAktifDiketahui: false }]) {
      const hasil = teks(user);
      assert.doesNotMatch(hasil, /lokasi tidak diperiksa|wajib diisi/);
    }
  });
});

describe('409 syarat presensi menyala: msg server tampil', () => {
  it('simpan pengaturan tanpa titik (TITIK_WAJIB_SAAT_AKTIF)', async () => {
    const msg = 'Titik sekolah wajib diisi selagi presensi pegawai aktif.';
    const s = form(AKTIF);
    s.pohon();
    await s.tolak(galat409('TITIK_WAJIB_SAAT_AKTIF', msg));
    assert.ok(teksPohon(s.pohon()).includes(msg));
    s.bongkar();
  });

  it('hapus jam bawaan (JAM_KERJA_WAJIB_SAAT_AKTIF)', async () => {
    const msg = 'Jam kerja bawaan tidak dapat dihapus selagi presensi pegawai aktif.';
    const elemen = komponenAdmin('DaftarJamKerja', AKTIF);
    const s = pasang((p) => elemen.type(p), { user: AKTIF, props: elemen.props, jawabKueri: () => ({ isPending: false, isError: false, data: [] }) });
    s.pohon();
    await s.tolak(galat409('JAM_KERJA_WAJIB_SAAT_AKTIF', msg), 1);
    assert.ok(teksPohon(s.pohon()).includes(msg));
    s.bongkar();
  });

  it('ubah jam bawaan menjadi periode (JAM_KERJA_WAJIB_SAAT_AKTIF): tampil di dalam dialog', async () => {
    const msg = 'Jam kerja bawaan tidak dapat diubah menjadi periode selagi presensi pegawai aktif.';
    const s = pasang((p) => m.dialog.default(p), {
      user: AKTIF, props: { buka: true, adaBawaan: true, onTutup: () => {}, onBerhasil: () => {} },
    });
    s.pohon();
    await s.tolak(galat409('JAM_KERJA_WAJIB_SAAT_AKTIF', msg));
    assert.ok(teksPohon(s.pohon()).includes(msg));
    s.bongkar();
  });

  it('super admin menyalakan sebelum lengkap (PENGATURAN_PRESENSI_BELUM_LENGKAP): msg tampil, sakelar tetap mati', async () => {
    const msg = 'Titik sekolah dan jam kerja belum lengkap.';
    const fitur = { fitur_key: 'presensi_pegawai', enabled: false, dependencies: [] };
    const s = pasang(() => m.fitur.default(), { jawabKueri: () => ({ isPending: false, isError: false, isLoading: false, data: { data: [fitur] } }) });
    cariNama(s.pohon(), 'FiturSekolahEditForm').props.onToggle('presensi_pegawai', true);
    await s.tolak(galat409('PENGATURAN_PRESENSI_BELUM_LENGKAP', msg, { kurang: ['titik', 'jam_kerja'] }), { fiturKey: 'presensi_pegawai', enabled: true });
    const pohon = s.pohon();
    assert.equal(cariNama(pohon, 'Alerts').props.error, msg);
    const isian = cariNama(pohon, 'FiturSekolahEditForm').props;
    assert.deepEqual([isian.fiturList[0].enabled, isian.togglingKey], [false, null]);
    s.bongkar();
  });
});
