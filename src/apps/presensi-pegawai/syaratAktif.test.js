// Titik sekolah dan jam kerja wajib untuk presensi masuk (keputusan pemilik 18 Des). Super admin boleh menyalakan lebih dulu
// (200 dengan `kurang`); yang sudah terisi tidak dapat dihilangkan selagi menyala (409, `msg` tampil). Teks petunjuk titik dan
// dialog hapus jam menyebut akibatnya; pesan super admin yang berisi `kurang` tidak hilang sendiri. Tidak ada penolakan di klien.
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient } from '@tanstack/react-query';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../utils/ujiKomponen.js';

const galat409 = (kode, msg, lain) => Object.assign(new Error('http'), {
  response: { status: 409, data: { msg, kode, ...lain }, headers: {} },
});
const SEKOLAH = { sekolahNama: 'MTs Contoh', bentukPendidikan: 'MTs' };
const AKTIF = { ...SEKOLAH, fiturAktif: ['presensi_pegawai'] };
const MATI = { ...SEKOLAH, fiturAktif: [] };
const KOSONG = /Selama lintang dan bujur kosong atau belum ada jam kerja yang berlaku \(jam bawaan atau periode khusus\), pegawai belum dapat melakukan presensi masuk\./;
const TERSIMPAN = /Selagi presensi pegawai aktif, titik yang sudah tersimpan tidak dapat dikosongkan\./;
const KELIRU = /lokasi tidak diperiksa|wajib diisi|diterima sebagai hadir/;
const DATA = { lintang: -6.2, bujur: 106.8, radius_m: 150, jam_kerja: null };

let m;
before(async () => {
  m = await muatModulUji(
    {
      admin: 'src/views/apps/admin-sekolah/presensi-pegawai/PengaturanPresensiPegawai.jsx',
      dialog: 'src/apps/presensi-pegawai/admin/DialogJamKerja.jsx',
      fitur: 'src/views/apps/super-admin/fitur-tambahan-sekolah/FiturTambahanEdit.jsx',
      alerts: 'src/components/alerts/Alerts.jsx',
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
    /** Menjalankan onSuccess seperti TanStack saat server menjawab 2xx. */
    jawab: (badan, variabel) => { opsiMutasi.onSuccess(badan, variabel); },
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

  it('mati: titik kosong berarti belum dapat presensi masuk', () => {
    const hasil = teks(MATI);
    assert.match(hasil, KOSONG);
    assert.doesNotMatch(hasil, TERSIMPAN);
    assert.doesNotMatch(hasil, KELIRU);
  });

  it('menyala: juga menyebut titik tersimpan tidak dapat dikosongkan', () => {
    const hasil = teks(AKTIF);
    assert.match(hasil, KOSONG);
    assert.match(hasil, TERSIMPAN);
    assert.doesNotMatch(hasil, KELIRU);
  });

  it('sakelar belum diketahui: tanpa larangan mengosongkan', () => {
    for (const user of [{}, { ...SEKOLAH, fiturAktif: [], fiturAktifDiketahui: false }]) {
      const hasil = teks(user);
      assert.match(hasil, KOSONG);
      assert.doesNotMatch(hasil, TERSIMPAN);
      assert.doesNotMatch(hasil, KELIRU);
    }
  });
});

describe('jam bawaan kosong menyebut akibatnya', () => {
  it('form pengaturan: tanggal periode khusus tidak ikut disebut tertahan', () => {
    const s = form(AKTIF);
    const teks = teksPohon(s.pohon());
    s.bongkar();
    assert.ok(teks.includes('Jam kerja bawaan belum diatur. Tanpa jam bawaan, pegawai tidak dapat melakukan presensi masuk pada tanggal di luar periode khusus.'), teks);
  });

  it('daftar jam kerja kosong', () => {
    const elemen = komponenAdmin('DaftarJamKerja', AKTIF);
    const s = pasang((p) => elemen.type(p), { user: AKTIF, props: elemen.props, jawabKueri: () => ({ isPending: false, isError: false, data: [] }) });
    const teks = teksPohon(s.pohon());
    s.bongkar();
    assert.ok(teks.includes('Belum ada jam kerja, sehingga pegawai belum dapat melakukan presensi masuk. Tambahkan jam bawaan terlebih dulu.'), teks);
  });
});

describe('dialog hapus jam kerja menyebut akibatnya', () => {
  const BAWAAN = { id: 1, berlaku_mulai: null, berlaku_sampai: null, jam_masuk: '07:00:00', jam_pulang: '15:00:00', toleransi_menit: 5, hari_kerja: [1] };
  const PERIODE = { ...BAWAAN, id: 2, berlaku_mulai: '2026-12-21', berlaku_sampai: '2026-12-24' };
  const propDialog = (daftar, urutan, user = AKTIF) => {
    const elemen = komponenAdmin('DaftarJamKerja', user);
    const s = pasang((p) => elemen.type(p), { user, props: elemen.props, jawabKueri: () => ({ isPending: false, isError: false, data: daftar }) });
    cariSemua(s.pohon(), (el, n) => n === 'Button' && /^Hapus /.test(el.props['aria-label'] ?? ''))[urutan]
      .props.onClick({ currentTarget: null });
    const { props } = cariNama(s.pohon(), 'DialogKonfirmasi');
    s.bongkar();
    return props;
  };
  const isiDialog = (...argumen) => propDialog(...argumen).isi;

  const AKIBAT = 'Tanpa jam bawaan, pegawai tidak dapat melakukan presensi masuk pada hari di luar periode khusus.';

  it('jam bawaan saat menyala: juga menyebut tidak dapat dihapus', () => {
    assert.equal(isiDialog([BAWAAN, PERIODE], 0), `${AKIBAT} Selagi presensi pegawai aktif, jam bawaan tidak dapat dihapus.`);
  });

  it('jam bawaan saat mati atau sakelar belum diketahui: tanpa larangan', () => {
    for (const user of [MATI, {}]) assert.equal(isiDialog([BAWAAN, PERIODE], 0, user), AKIBAT);
  });

  it('tombol Hapus dinonaktifkan hanya untuk jam bawaan saat menyala (server pasti menolak)', () => {
    assert.equal(propDialog([BAWAAN, PERIODE], 0).bisaKonfirmasi, false);
    assert.equal(propDialog([BAWAAN, PERIODE], 1).bisaKonfirmasi, true);
    for (const user of [MATI, {}]) assert.equal(propDialog([BAWAAN, PERIODE], 0, user).bisaKonfirmasi, true);
  });

  it('periode, dengan dan tanpa jam bawaan', () => {
    assert.equal(isiDialog([BAWAAN, PERIODE], 1), 'Periode khusus ini dihapus dan jam bawaan berlaku kembali pada tanggalnya.');
    assert.equal(isiDialog([PERIODE], 0),
      'Periode khusus ini dihapus. Tanpa jam bawaan, pegawai tidak dapat melakukan presensi masuk pada tanggal di luar periode khusus lain.');
  });
});

describe('409 syarat presensi menyala: msg server tampil', () => {
  it('mengosongkan titik yang sudah terisi (TITIK_WAJIB_SAAT_AKTIF)', async () => {
    const msg = 'Titik lokasi sekolah tidak dapat dikosongkan selama Presensi Pegawai menyala.';
    const s = form(AKTIF);
    s.pohon();
    await s.tolak(galat409('TITIK_WAJIB_SAAT_AKTIF', msg));
    assert.ok(teksPohon(s.pohon()).includes(msg));
    s.bongkar();
  });

  it('hapus jam bawaan (JAM_KERJA_WAJIB_SAAT_AKTIF)', async () => {
    const msg = 'Jam kerja bawaan tidak dapat dihapus atau dijadikan periode selama Presensi Pegawai menyala.';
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
});

describe('super admin menyalakan presensi pegawai sebelum lengkap (200 dengan kurang)', () => {
  const MSG = 'Fitur presensi_pegawai berhasil diaktifkan untuk MTs Contoh. Presensi baru dapat dipakai sesudah admin sekolah mengisi '
    + 'titik lokasi sekolah dan jam kerja di Pengaturan > Jam dan kehadiran > Presensi pegawai.';
  // Layar menampilkan nama fitur, bukan kunci internalnya.
  const MSG_TAMPIL = MSG.replace('presensi_pegawai', 'Presensi Pegawai');
  const BIASA = 'Fitur kantin berhasil diaktifkan untuk MTs Contoh.';
  const pasangFitur = () => {
    const fitur = { fitur_key: 'presensi_pegawai', enabled: false, dependencies: [] };
    const s = pasang(() => m.fitur.default(), { jawabKueri: () => ({ isPending: false, isError: false, isLoading: false, data: { data: [fitur] } }) });
    const alerts = () => cariNama(s.pohon(), 'Alerts').props;
    const sakelar = (key = 'presensi_pegawai') => cariNama(s.pohon(), 'FiturSekolahEditForm').props.onToggle(key, true);
    return { ...s, alerts, sakelar };
  };

  it('msg dengan kurang menetap; hilang lewat tombol tutup', (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const s = pasangFitur();
    s.sakelar();
    s.jawab({ msg: MSG, data: {}, kurang: ['titik', 'jam_kerja'] }, { fiturKey: 'presensi_pegawai', enabled: true });
    t.mock.timers.tick(60000);
    assert.equal(s.alerts().success, MSG_TAMPIL);
    assert.equal(s.alerts().durasiSukses, 0);
    s.alerts().onTutupSukses();
    assert.equal(s.alerts().success, '');
    s.bongkar();
  });

  it('msg dengan kurang dibuang oleh sakelar berikutnya', () => {
    const s = pasangFitur();
    s.jawab({ msg: MSG, kurang: ['titik'] }, { fiturKey: 'presensi_pegawai', enabled: true });
    assert.equal(s.alerts().success, MSG_TAMPIL);
    s.sakelar('kantin');
    assert.equal(s.alerts().success, '');
    s.bongkar();
  });

  it('jawaban sakelar lain yang tiba belakangan tidak menimpa pesan menetap; aksi baru tetap membersihkannya', (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const s = pasangFitur();
    s.sakelar();
    s.sakelar('kantin');
    s.jawab({ msg: MSG, kurang: ['titik'] }, { fiturKey: 'presensi_pegawai', enabled: true });
    s.jawab({ msg: BIASA }, { fiturKey: 'kantin', enabled: true });
    t.mock.timers.tick(10000);
    assert.equal(s.alerts().success, MSG_TAMPIL);
    assert.equal(s.alerts().durasiSukses, 0);
    s.sakelar('kantin');
    assert.equal(s.alerts().success, '');
    s.jawab({ msg: BIASA }, { fiturKey: 'kantin', enabled: true });
    assert.equal(s.alerts().success, BIASA);
    s.bongkar();
  });

  it('sesudah pesan menetap ditutup, jawaban berikutnya tampil', () => {
    const s = pasangFitur();
    s.jawab({ msg: MSG, kurang: ['titik'] }, { fiturKey: 'presensi_pegawai', enabled: true });
    s.alerts().onTutupSukses();
    s.jawab({ msg: BIASA }, { fiturKey: 'kantin', enabled: true });
    assert.equal(s.alerts().success, BIASA);
    s.bongkar();
  });

  it('konfirmasi nonaktif adalah aksi baru: pesan menetap dan galat lama dibuang', async () => {
    const s = pasangFitur();
    // Presensi dinyalakan lalu sakelar lain dimatikan sebelum jawaban pertama tiba: pesan menetap ada saat dialog terbuka.
    s.jawab({ msg: MSG, kurang: ['titik'] }, { fiturKey: 'presensi_pegawai', enabled: true });
    s.jawab({ peringatan: true, pesan: 'Pratinjau.' }, { fiturKey: 'kantin', enabled: false });
    await s.tolak(galat409('X', 'Galat lama.'), { fiturKey: 'lain', enabled: true });
    assert.deepEqual([s.alerts().success, s.alerts().error], [MSG_TAMPIL, 'Galat lama.']);
    cariSemua(s.pohon(), (el, n) => n === 'Button' && el.props.color === 'error')[0].props.onClick();
    assert.deepEqual([s.alerts().success, s.alerts().error || ''], ['', '']);
    s.jawab({ msg: BIASA }, { fiturKey: 'kantin', enabled: false });
    assert.equal(s.alerts().success, BIASA);
    s.bongkar();
  });

  it('tanpa kurang (termasuk larik kosong) tetap hilang sendiri sesudah 3 detik', (t) => {
    for (const kurang of [undefined, []]) {
      t.mock.timers.enable({ apis: ['setTimeout'] });
      const s = pasangFitur();
      s.jawab({ msg: BIASA, kurang }, { fiturKey: 'kantin', enabled: true });
      assert.equal(s.alerts().durasiSukses, undefined);
      assert.equal(s.alerts().onTutupSukses, undefined);
      t.mock.timers.tick(2999);
      assert.equal(s.alerts().success, BIASA);
      t.mock.timers.tick(1);
      assert.equal(s.alerts().success, '');
      s.bongkar();
      t.mock.timers.reset();
    }
  });

  it('pewaktu pesan lama tidak menghapus pesan baru yang menetap', (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const s = pasangFitur();
    s.jawab({ msg: BIASA }, { fiturKey: 'kantin', enabled: true });
    t.mock.timers.tick(1000);
    s.jawab({ msg: MSG, kurang: ['jam_kerja'] }, { fiturKey: 'presensi_pegawai', enabled: true });
    t.mock.timers.tick(10000);
    assert.equal(s.alerts().success, MSG_TAMPIL);
    s.bongkar();
  });

  it('pewaktu galat lama tidak memotong galat baru', async (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const s = pasangFitur();
    await s.tolak(galat409('X', 'Galat pertama.'), { fiturKey: 'kantin', enabled: true });
    t.mock.timers.tick(3000);
    await s.tolak(galat409('X', 'Galat kedua.'), { fiturKey: 'kantin', enabled: true });
    t.mock.timers.tick(3000);
    assert.equal(s.alerts().error, 'Galat kedua.');
    t.mock.timers.tick(1000);
    assert.ok(!s.alerts().error);
    s.bongkar();
  });

  it('Alerts: durasiSukses 0 tidak menghilang dan bertombol tutup; bawaan tetap hilang sendiri tanpa tombol', (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const tutup = () => {};
    const tetap = pasang(() => m.alerts.default({ success: MSG, durasiSukses: 0, onTutupSukses: tutup }));
    const bawaan = pasang(() => m.alerts.default({ success: BIASA }));
    assert.equal(cariNama(bawaan.pohon(), 'Alert').props.onClose, undefined);
    t.mock.timers.tick(60000);
    assert.equal(cariNama(tetap.pohon(), 'Alert').props.onClose, tutup);
    assert.equal(cariNama(bawaan.pohon(), 'Alert'), null);
    tetap.bongkar();
    bawaan.bongkar();
  });
});
