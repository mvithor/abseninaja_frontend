// Sambungan kalender Bulan Libur Nasional (super admin): panggilan data, dialog, alasan tanggal lampau atau dekat,
// penguncian, dan keadaan layar. Komponen anak tidak dijalankan; prop yang diterimanya dibaca dan dipanggil.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import {
  cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon,
} from '../../../utils/ujiKomponen.js';
import { geserHari, hariIniDiZona } from '../../agenda-akademik/aturanAgenda.js';
import { ZONA_LIBUR, batasTahun } from '../../agenda-akademik/aturanLiburNasional.js';
import { kunciLiburNasional } from '../../agenda-akademik/apiAgendaAkademik.js';
import { KUNCI_TAMPILAN_LIBUR } from './Kalender/susunLibur.js';

const VIEW = 'src/views/apps/super-admin/libur-nasional';
let m;
before(async () => {
  m = await muatModulUji(
    {
      daftar: `${VIEW}/LiburNasionalList.jsx`,
      dialog: 'src/apps/super-admin/libur-nasional/Kalender/DialogLibur.jsx',
      isian: 'src/apps/super-admin/libur-nasional/IsianLibur.jsx',
      kunci: 'src/utils/hasilTidakPasti.js',
      tabel: 'src/apps/super-admin/libur-nasional/LiburTable.jsx',
      hook: 'src/apps/super-admin/libur-nasional/useSimpanLibur.js',
    },
    {
      tiruan: {
        // Klien tiruan: mencatat setiap panggilan agar jumlah dan jalurnya dapat diperiksa.
        '(^|/)axiosInstance(\\.js)?$': `export default {
          get: async (jalur, opsi) => { (globalThis.__panggilan ||= []).push({ jalur, ...opsi.params }); return { data: { data: [] } }; },
        };`,
      },
    },
  );
});

const hariIni = hariIniDiZona(ZONA_LIBUR);
const batas = batasTahun(hariIni);
const TAHUN = Number(hariIni.slice(0, 4));
const libur = (tanggal, ubah = {}) => ({
  id: `l-${tanggal}`, tanggal, jenis: 'LIBUR_NASIONAL', nama: `Libur ${tanggal}`, berlaku_naungan: null, sumber: 'SKB', ...ubah,
});
const jauh = geserHari(hariIni, 30);
const lampau = geserHari(hariIni, -30);
const dekat = geserHari(hariIni, 3);

/** Render dengan mutasi dan kueri tiruan. `kueri` boleh fungsi per opsi kueri. */
function pasang(komponen, props, kueri = { data: [] }, lingkungan = {}) {
  const kiriman = [];
  const opsiKueri = [];
  const muatUlang = [];
  const opsiMutasi = [];
  const navigasi = [];
  let sedangKirim = false;
  globalThis.__uji = {
    queryClient: new QueryClient(),
    state: { user: { userId: 7 } },
    navigate: (tujuan) => navigasi.push(tujuan),
    useQuery: (opsi) => {
      opsiKueri.push(opsi);
      const isi = typeof kueri === 'function' ? kueri(opsi) : kueri;
      return { isError: false, refetch: () => { muatUlang.push(opsi.queryKey[2]); }, ...isi };
    },
    useMutation: (opsi) => {
      opsiMutasi.push(opsi);
      return { mutate: (isi) => kiriman.push(isi), isPending: sedangKirim };
    },
    // Terakhir: lingkungan uji boleh mengganti useQuery (mis. dengan observer nyata).
    ...lingkungan,
  };
  const r = renderDangkal(komponen, props);
  return {
    kiriman, opsiKueri, muatUlang, opsiMutasi, navigasi, render: () => r.render(), setKirim: (nilai) => { sedangKirim = nilai; },
  };
}

const halaman = (kueri, lingkungan) => pasang(m.daftar.DaftarLibur, { userId: 7 }, kueri, lingkungan);
const kalenderProps = (layar) => cariNama(layar.render(), 'KalenderLibur').props;
const toolbarProps = (layar) => cariNama(layar.render(), 'ToolbarKalender').props;
const dialogProps = (layar) => cariNama(layar.render(), 'DialogLibur')?.props;
const dialogAlasan = (layar) => cariNama(layar.render(), 'DialogAlasanLampau');
const galatHalaman = (layar) => cariNama(layar.render(), 'Alerts').props.error;
const tombol = (layar, teks) => cariSemua(layar.render(), (el, n) => n === 'AddButton' && teksPohon(el) === teks)[0];
const keTabel = (layar) => toolbarProps(layar).onTampilan('tabel');
const teksAlert = (layar) => cariSemua(layar.render(), (_el, n) => n === 'Alert').map((el) => teksPohon(el));
const teksKeterangan = (layar) => cariSemua(layar.render(), (_el, n) => n === 'Typography').map((el) => teksPohon(el));

/** Berpindah bulan lewat panah toolbar, seperti pengguna. */
function keBulan(layar, target) {
  for (let i = 0; i < 80; i += 1) {
    const sekarang = kalenderProps(layar).bulan;
    if (sekarang === target) return;
    const t = toolbarProps(layar);
    (sekarang < target ? t.onBerikutnya : t.onSebelumnya)();
  }
  throw new Error(`tidak sampai ke ${target}`);
}

const bulan = (n) => `${TAHUN}-${String(n).padStart(2, '0')}`;
const tulis = (aksi, tanggal, ubah = {}) => ({
  aksi,
  ...(aksi === 'ubah' ? { id: `l-${tanggal}` } : {}),
  badan: { tanggal, jenis: 'LIBUR_NASIONAL', nama: 'Libur baru', berlaku_naungan: null, ...ubah },
});

const denganPenyimpan = (penyimpan, jalankan) => {
  const asli = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { value: penyimpan, configurable: true, writable: true });
  try {
    return jalankan();
  } finally {
    if (asli) Object.defineProperty(globalThis, 'localStorage', asli);
    else delete globalThis.localStorage;
  }
};
const penyimpanTiruan = (isi = {}) => ({
  isi,
  getItem: (k) => (k in isi ? isi[k] : null),
  setItem: (k, v) => { isi[k] = v; },
});

describe('susunan halaman', () => {
  it('terbuka di tampilan Bulan dengan kalender dan legenda, bukan tabel', () => {
    const layar = halaman();
    assert.ok(cariNama(layar.render(), 'KalenderLibur'));
    assert.equal(cariNama(layar.render(), 'LiburTable'), null);
    assert.equal(toolbarProps(layar).tampilan, 'bulan');
    assert.deepEqual(cariNama(layar.render(), 'LegendaKalender').props.butir.map((b) => b.teks), ['Libur nasional dan cuti bersama']);
  });

  it('banner info memakai teks baku', () => {
    const info = cariSemua(halaman().render(), (el, n) => n === 'Alert' && el.props.severity === 'info');
    assert.equal(info.length, 1);
    assert.equal(
      teksPohon(info[0]),
      'Perubahan libur nasional langsung berlaku di semua sekolah yang tercakup, termasuk scan gerbang. '
      + 'Sekolah yang tetap masuk mengisinya di Agenda Akademik.',
    );
  });

  it('kontrol segmen menerima Tahun dan Tabel, dan menolak nilai asing', () => {
    const layar = halaman();
    toolbarProps(layar).onTampilan('minggu');
    assert.equal(toolbarProps(layar).tampilan, 'bulan');
    toolbarProps(layar).onTampilan('tahun');
    assert.equal(toolbarProps(layar).tampilan, 'tahun');
    assert.ok(cariNama(layar.render(), 'KisiTahun'));
    assert.equal(cariNama(layar.render(), 'KalenderLibur'), null);
    keTabel(layar);
    assert.equal(toolbarProps(layar).tampilan, 'tabel');
    assert.ok(cariNama(layar.render(), 'LiburTable'));
    assert.equal(cariNama(layar.render(), 'KalenderLibur'), null);
  });

  it('pilihan tampilan diingat dengan kunci libur nasional, bukan milik admin sekolah', () => {
    const isi = {};
    denganPenyimpan(penyimpanTiruan(isi), () => {
      keTabel(halaman());
      assert.deepEqual(isi, { [KUNCI_TAMPILAN_LIBUR]: 'tabel' });
      // Halaman baru membuka Tabel dari simpanan, tanpa menyentuh pilihan admin sekolah.
      const baru = halaman();
      assert.ok(cariNama(baru.render(), 'LiburTable'));
      assert.equal(toolbarProps(baru).tampilan, 'tabel');
    });
  });

  it('penyimpanan yang melempar galat tidak menjatuhkan halaman: Bulan dipakai', () => {
    const rusak = { getItem() { throw new Error('x'); }, setItem() { throw new Error('y'); } };
    denganPenyimpan(rusak, () => {
      const layar = halaman();
      assert.equal(toolbarProps(layar).tampilan, 'bulan');
      assert.doesNotThrow(() => keTabel(layar));
      assert.equal(toolbarProps(layar).tampilan, 'tabel');
    });
  });

  it('Tempel Massal selalu ke halaman tempel; Tambah Libur membuka dialog di Bulan dan di Tabel (tanpa pindah halaman)', () => {
    const layar = halaman();
    tombol(layar, 'Tempel Massal').props.onClick();
    assert.deepEqual(layar.navigasi, ['/dashboard/super-admin/libur-nasional/tempel']);
    tombol(layar, 'Tambah Libur').props.onClick();
    assert.equal(dialogProps(layar).libur, null);
    assert.match(dialogProps(layar).awal.tanggal, /^\d{4}-\d{2}-\d{2}$/);
    assert.equal(layar.navigasi.length, 1);

    const tabel = halaman();
    keTabel(tabel);
    tombol(tabel, 'Tambah Libur').props.onClick();
    assert.equal(dialogProps(tabel).libur, null);
    assert.match(dialogProps(tabel).awal.tanggal, /^\d{4}-\d{2}-\d{2}$/);
    assert.deepEqual(tabel.navigasi, []);
  });
});

describe('data: satu panggilan per tahun, tanpa N+1', () => {
  const panggil = async (layar, daftarOpsi) => {
    globalThis.__panggilan = [];
    for (const opsi of daftarOpsi) if (opsi.enabled !== false) await opsi.queryFn();
    return globalThis.__panggilan;
  };
  const terbaru = (layar) => layar.opsiKueri.slice(-2);

  it('kisi dalam satu tahun: satu panggilan ke daftar libur tahun itu, berkunci sama dengan layar tabel', async () => {
    const layar = halaman();
    keBulan(layar, bulan(6));
    layar.render();
    const [a, b] = terbaru(layar);
    assert.deepEqual(a.queryKey, kunciLiburNasional(7, TAHUN));
    assert.deepEqual(a.queryKey, ['libur-nasional', 7, TAHUN]);
    assert.equal(a.enabled, true);
    assert.equal(b.enabled, false);
    assert.deepEqual(await panggil(layar, [a, b]), [{ jalur: '/api/v1/super-admin/libur-nasional', tahun: TAHUN }]);
  });

  it('kisi melewati batas tahun: dua panggilan, satu per tahun, tanpa kalender-akademik', async () => {
    const layar = halaman();
    keBulan(layar, bulan(12));
    layar.render();
    const [a, b] = terbaru(layar);
    assert.deepEqual([a.queryKey, b.queryKey], [kunciLiburNasional(7, TAHUN), kunciLiburNasional(7, TAHUN + 1)]);
    assert.equal(a.enabled, true);
    assert.equal(b.enabled, true);
    const hasil = await panggil(layar, [a, b]);
    assert.deepEqual(hasil, [
      { jalur: '/api/v1/super-admin/libur-nasional', tahun: TAHUN },
      { jalur: '/api/v1/super-admin/libur-nasional', tahun: TAHUN + 1 },
    ]);
    assert.ok(hasil.every((p) => !p.jalur.includes('kalender-akademik')));
  });

  it('pindah bulan dalam tahun yang sama memakai kunci yang sama (cache, tanpa panggilan ulang)', () => {
    const layar = halaman();
    keBulan(layar, bulan(5));
    layar.render();
    const kunciMei = terbaru(layar).map((o) => o.queryKey);
    keBulan(layar, bulan(8));
    layar.render();
    assert.deepEqual(terbaru(layar).map((o) => o.queryKey), kunciMei);
  });

  it('jumlah kueri tetap dua per render, berapa pun libur yang dimuat (bukan per sel, baris, atau libur)', () => {
    const banyak = Array.from({ length: 80 }, (_, i) => libur(geserHari(`${TAHUN}-01-01`, i * 4), { id: `x${i}` }));
    const layar = halaman({ data: banyak });
    layar.render();
    const sebelum = layar.opsiKueri.length;
    layar.render();
    assert.equal(layar.opsiKueri.length - sebelum, 2);
    assert.equal(kalenderProps(layar).batang.length, 80);
  });

  it('di batas bawah dan atas tidak meminta tahun di luar batasTahun() dan panah dinonaktifkan', () => {
    const bawah = halaman();
    keBulan(bawah, `${batas.min}-01`);
    bawah.render();
    assert.equal(toolbarProps(bawah).sebelumnyaNonaktif, true);
    assert.equal(toolbarProps(bawah).berikutnyaNonaktif, false);
    const [kueriA, kueriB] = terbaru(bawah);
    assert.deepEqual([kueriA.queryKey[2], kueriA.enabled, kueriB.enabled], [batas.min, true, false]);
    // Kueri kedua yang nonaktif tidak boleh berkunci sama dengan kueri pertama (lihat uji regresi TanStack Query nyata).
    assert.notDeepEqual(kueriB.queryKey, kueriA.queryKey);

    const atas = halaman();
    keBulan(atas, `${batas.maks}-12`);
    atas.render();
    assert.equal(toolbarProps(atas).berikutnyaNonaktif, true);
    assert.equal(toolbarProps(atas).sebelumnyaNonaktif, false);
    assert.ok(atas.opsiKueri.filter((o) => o.enabled).every((o) => o.queryKey[2] <= batas.maks));
  });

  it('Tabel: satu tahun, panah tahun, dan baris tahun lain dari cache tidak ikut', () => {
    const layar = halaman((opsi) => ({ data: [libur(`${opsi.queryKey[2]}-12-31`)] }));
    keBulan(layar, bulan(12));
    assert.equal(kalenderProps(layar).batang.length, 2);
    keTabel(layar);
    layar.render();
    assert.deepEqual(cariNama(layar.render(), 'LiburTable').props.libur.map((l) => l.tanggal), [`${TAHUN}-12-31`]);
    assert.equal(terbaru(layar)[1].enabled, false);
    assert.equal(toolbarProps(layar).namaRentang, 'Tahun');
    assert.equal(toolbarProps(layar).label, String(TAHUN));
    toolbarProps(layar).onBerikutnya();
    assert.equal(toolbarProps(layar).label, String(TAHUN + 1));
    assert.deepEqual(cariNama(layar.render(), 'LiburTable').props.libur.map((l) => l.tanggal), [`${TAHUN + 1}-12-31`]);
  });

  it('judul kosong dari server memakai nama cadangan di chip', () => {
    const layar = halaman({ data: [libur(jauh, { nama: '   ' })] });
    assert.ok(kalenderProps(layar).batang.every((b) => b.title === 'Libur nasional'));
  });

  it('cari menyaring chip menurut nama', () => {
    const layar = halaman({ data: [libur(jauh, { nama: 'Hari Raya' }), libur(lampau, { nama: 'Cuti Bersama' })] });
    // Semua libur yang dimuat dikirim ke kalender; yang di luar kisi tidak digambar oleh react-big-calendar.
    assert.equal(kalenderProps(layar).batang.length, 2);
    cariNama(layar.render(), 'SearchButton').props.onChange({ target: { value: 'tidak ada' } });
    assert.equal(kalenderProps(layar).batang.length, 0);
    assert.ok(teksKeterangan(layar).includes('Tidak ada libur yang cocok'));
    cariNama(layar.render(), 'SearchButton').props.onChange({ target: { value: 'hari raya' } });
    assert.deepEqual(kalenderProps(layar).batang.map((b) => b.title), ['Hari Raya']);
  });
});

describe('tambah dari kalender', () => {
  it('klik tanggal kosong membuka Tambah dengan tanggal terisi; simpan tanggal jauh langsung terkirim', () => {
    const layar = halaman();
    kalenderProps(layar).onTambah({ tanggal: jauh });
    assert.equal(dialogProps(layar).libur, null);
    assert.deepEqual(dialogProps(layar).awal, { tanggal: jauh });
    const permintaan = tulis('tambah', jauh);
    dialogProps(layar).onSimpan(permintaan);
    assert.deepEqual(layar.kiriman, [permintaan]);
    assert.equal(dialogAlasan(layar), null);
  });

  it('tanggal lampau atau dekat ditahan sampai alasan dikonfirmasi (K4b), lalu terkirim dengan alasan', () => {
    for (const tanggal of [lampau, dekat]) {
      const layar = halaman();
      kalenderProps(layar).onTambah({ tanggal });
      const permintaan = tulis('tambah', tanggal);
      dialogProps(layar).onSimpan(permintaan);
      assert.equal(layar.kiriman.length, 0);
      const alasan = dialogAlasan(layar);
      assert.equal(alasan.props.judul, 'Simpan perubahan libur nasional pada tanggal ini?');
      assert.match(alasan.props.isi, /langsung berlaku di semua sekolah yang tercakup, termasuk scan gerbang\.$/);
      // Dialog libur tetap terbuka di belakang dialog alasan.
      assert.ok(dialogProps(layar));
      alasan.props.onKonfirmasi('koreksi SKB');
      assert.deepEqual(layar.kiriman, [{ ...permintaan, alasan: 'koreksi SKB' }]);
    }
  });

  it('batal di dialog alasan menjaga dialog libur terbuka dan tidak mengirim apa pun', () => {
    const layar = halaman();
    kalenderProps(layar).onTambah({ tanggal: dekat });
    dialogProps(layar).onSimpan(tulis('tambah', dekat));
    dialogAlasan(layar).props.onTutup();
    assert.equal(dialogAlasan(layar), null);
    assert.ok(dialogProps(layar));
    assert.equal(layar.kiriman.length, 0);
  });

  it('server meminta konfirmasi yang tidak diperkirakan layar: dialog alasan muncul, dialog libur tetap', () => {
    const layar = halaman();
    kalenderProps(layar).onTambah({ tanggal: jauh });
    const permintaan = tulis('tambah', jauh);
    dialogProps(layar).onSimpan(permintaan);
    layar.opsiMutasi.at(-1).onError(
      { response: { status: 409, data: { kode: 'KONFIRMASI_LAMPAU_DIPERLUKAN', msg: 'Perlu alasan.' } } },
      permintaan,
      { sesiKunci: m.kunci.penyimpanKunciHasilTidakPasti.sesi() },
    );
    assert.ok(dialogAlasan(layar));
    assert.match(dialogAlasan(layar).props.isi, /^Server meminta konfirmasi untuk tanggal ini\./);
    assert.ok(dialogProps(layar));
  });
});

describe('ubah dan hapus dari kalender', () => {
  it('klik chip membuka Ubah dengan libur utuh; simpan mengirim aksi ubah dengan id', () => {
    const butir = libur(jauh, { sumber: 'SKB 3 Menteri' });
    const layar = halaman({ data: [butir] });
    kalenderProps(layar).onPilihBatang({ libur: butir });
    assert.equal(dialogProps(layar).libur, butir);
    const permintaan = tulis('ubah', jauh, { sumber: 'SKB revisi' });
    dialogProps(layar).onSimpan(permintaan);
    assert.deepEqual(layar.kiriman, [permintaan]);
    assert.equal(layar.kiriman[0].id, butir.id);
  });

  it('memindahkan libur dari tanggal lampau memeriksa tanggal lama juga', () => {
    const butir = libur(lampau);
    const layar = halaman({ data: [butir] });
    kalenderProps(layar).onPilihBatang({ libur: butir });
    dialogProps(layar).onSimpan({ aksi: 'ubah', id: butir.id, badan: { ...tulis('ubah', jauh).badan } });
    assert.equal(layar.kiriman.length, 0);
    assert.match(dialogAlasan(layar).props.isi, /Tanggal yang sudah lewat:/);
  });

  it('Hapus dari dialog menutup dialog; tanggal jauh memakai konfirmasi biasa', () => {
    const butir = libur(jauh);
    const layar = halaman({ data: [butir] });
    kalenderProps(layar).onPilihBatang({ libur: butir });
    dialogProps(layar).onHapus(butir);
    assert.equal(dialogProps(layar), undefined);
    assert.equal(dialogAlasan(layar), null);
    cariNama(layar.render(), 'DialogKonfirmasi').props.onKonfirmasi();
    assert.deepEqual(layar.kiriman, [{ aksi: 'hapus', id: butir.id }]);
  });

  it('Hapus untuk tanggal lampau atau dekat meminta alasan dengan teks hapus', () => {
    for (const tanggal of [lampau, dekat]) {
      const butir = libur(tanggal);
      const layar = halaman({ data: [butir] });
      kalenderProps(layar).onPilihBatang({ libur: butir });
      dialogProps(layar).onHapus(butir);
      assert.equal(cariNama(layar.render(), 'DialogKonfirmasi'), null);
      assert.equal(dialogAlasan(layar).props.hapus, true);
      dialogAlasan(layar).props.onKonfirmasi('salah isi');
      assert.deepEqual(layar.kiriman, [{ aksi: 'hapus', id: butir.id, alasan: 'salah isi' }]);
    }
  });
});

describe('hasil, galat, dan penguncian', () => {
  const sesi = () => ({ sesiKunci: m.kunci.penyimpanKunciHasilTidakPasti.sesi() });

  it('galat simpan tampil di dialog, bukan di halaman, dan hilang saat dialog ditutup (Batal atau Escape)', () => {
    const layar = halaman();
    kalenderProps(layar).onTambah({ tanggal: jauh });
    layar.opsiMutasi.at(-1).onError({ response: { status: 400, data: { msg: 'Nama bentrok' } } }, tulis('tambah', jauh), sesi());
    assert.equal(dialogProps(layar).galat, 'Nama bentrok');
    assert.equal(galatHalaman(layar), '');
    dialogProps(layar).onTutup();
    assert.equal(dialogProps(layar), undefined);
    assert.equal(galatHalaman(layar), '');
    // Kontrol positif: tanpa dialog, galat yang sama memang tampil di halaman (hapus dari tabel).
    layar.opsiMutasi.at(-1).onError({ response: { status: 400, data: { msg: 'Nama bentrok' } } }, { aksi: 'hapus', id: 'x' }, sesi());
    assert.equal(galatHalaman(layar), 'Nama bentrok');
  });

  it('berhasil: dialog tertutup, ringkasan dampak tampil, dan bulan pindah bila tanggal di luar kisi', () => {
    const layar = halaman();
    keBulan(layar, bulan(6));
    kalenderProps(layar).onTambah({ tanggal: `${TAHUN}-06-10` });
    const permintaan = tulis('tambah', `${TAHUN}-09-17`);
    layar.opsiMutasi.at(-1).onSuccess(
      { pesan: 'Libur ditambahkan.', data: {}, dampak: { alpa_otomatis_sudah_ada: 2, tk_pegawai_otomatis_sudah_ada: 1 } },
      permintaan,
      sesi(),
    );
    assert.equal(dialogProps(layar), undefined);
    assert.equal(kalenderProps(layar).bulan, bulan(9));
    const alert = cariSemua(layar.render(), (el, n) => n === 'Alert' && el.props.severity === 'warning')[0];
    assert.match(teksPohon(alert), /^Libur ditambahkan\. Pada tanggal ini sudah tercatat 2 alpa otomatis murid dan 1 Tanpa Keterangan/);
  });

  it('berhasil tanpa dampak memakai pesan bawaan per aksi', () => {
    const layar = halaman();
    layar.opsiMutasi.at(-1).onSuccess({ pesan: undefined, data: {}, dampak: null }, { aksi: 'hapus', id: 'x' }, sesi());
    assert.ok(teksAlert(layar).includes('Libur nasional dihapus.'));
  });

  it('hasil belum pasti mengunci kalender: klik tanggal dan chip tidak membuka dialog; tombol nonaktif', () => {
    const penyimpan = m.kunci.penyimpanKunciHasilTidakPasti;
    penyimpan.pasang('libur-nasional:7', { pesan: 'Koneksi terputus.' });
    try {
      const butir = libur(jauh);
      const layar = halaman({ data: [butir] });
      assert.equal(kalenderProps(layar).terkunci, true);
      kalenderProps(layar).onTambah({ tanggal: jauh });
      kalenderProps(layar).onPilihBatang({ libur: butir });
      assert.equal(dialogProps(layar), undefined);
      assert.equal(tombol(layar, 'Tambah Libur').props.disabled, true);
      assert.equal(tombol(layar, 'Tempel Massal').props.disabled, true);
      assert.ok(cariNama(layar.render(), 'PanelHasilTidakPasti'));
    } finally {
      penyimpan.bersihkan();
    }
  });

  it('saat sedang menyimpan: kedua tombol nonaktif dan klik tanggal atau chip tidak membuka dialog', () => {
    const butir = libur(jauh);
    const layar = halaman({ data: [butir] });
    assert.equal(tombol(layar, 'Tambah Libur').props.disabled, false);
    layar.setKirim(true);
    assert.equal(tombol(layar, 'Tambah Libur').props.disabled, true);
    assert.equal(tombol(layar, 'Tempel Massal').props.disabled, true);
    kalenderProps(layar).onTambah({ tanggal: jauh });
    kalenderProps(layar).onPilihBatang({ libur: butir });
    assert.equal(dialogProps(layar), undefined);
  });

  it('memuat: kerangka sampai semua tahun yang dibutuhkan tiba; galat dan kosong dilaporkan', () => {
    const memuat = halaman({ data: undefined });
    assert.equal(kalenderProps(memuat).memuat, true);

    // Desember: dua tahun; tahun kedua belum tiba berarti masih memuat.
    const sebagian = halaman((opsi) => (opsi.queryKey[2] === TAHUN ? { data: [] } : { data: undefined }));
    keBulan(sebagian, bulan(12));
    assert.equal(kalenderProps(sebagian).memuat, true);

    const galat = halaman({ data: undefined, isError: true, error: new Error('Data belum dapat dimuat.') });
    assert.equal(kalenderProps(galat).galat, 'Data belum dapat dimuat.');
    assert.equal(kalenderProps(galat).memuat, false);

    const kosong = halaman({ data: [] });
    assert.ok(teksKeterangan(kosong).includes(`Belum ada libur nasional untuk ${TAHUN}`));
    assert.ok(cariNama(kosong.render(), 'KalenderLibur'));
    const berisi = halaman({ data: [libur(`${TAHUN}-03-01`)] });
    assert.ok(!teksKeterangan(berisi).some((t) => t.startsWith('Belum ada libur nasional')));
  });

  it('Coba lagi memuat ulang semua kueri yang gagal, dan hanya yang gagal', () => {
    const gagal = { data: undefined, isError: true, error: new Error('x') };
    const keduanya = halaman(gagal);
    keBulan(keduanya, bulan(12));
    kalenderProps(keduanya).onCobaLagi();
    assert.deepEqual(keduanya.muatUlang.sort(), [TAHUN, TAHUN + 1]);

    const satu = halaman((opsi) => (opsi.queryKey[2] === TAHUN + 1 ? gagal : { data: [] }));
    keBulan(satu, bulan(12));
    kalenderProps(satu).onCobaLagi();
    assert.deepEqual(satu.muatUlang, [TAHUN + 1]);

    const tabel = halaman(gagal);
    keTabel(tabel);
    cariNama(tabel.render(), 'LiburTable').props.onCobaLagi();
    assert.deepEqual(tabel.muatUlang, [TAHUN]);
  });
});

describe('dialog Tambah dan Ubah', () => {
  const buka = (butir = null, awal = null, tambahan = {}) => {
    const kirim = [];
    const layar = renderDangkal(m.dialog.default, {
      libur: butir, awal, onSimpan: (p) => kirim.push(p), onHapus: () => {}, onTutup: () => {}, ...tambahan,
    });
    const ajukan = () => cariNama(layar.render(), 'Dialog').props.slotProps.paper.onSubmit({ preventDefault: () => {} });
    const isian = () => cariNama(layar.render(), 'IsianLibur').props;
    return { kirim, ajukan, isian, layar };
  };

  it('Tambah dari sel: tanggal terisi, tata dialog; nama kosong ditolak tanpa mengirim', () => {
    const d = buka(null, { tanggal: '2026-12-24' });
    assert.equal(d.isian().isian.tanggal, '2026-12-24');
    assert.equal(d.isian().tata, 'dialog');
    d.ajukan();
    assert.equal(d.kirim.length, 0);
    assert.ok(d.isian().galatBidang.nama);
  });

  it('Tambah yang sah mengirim aksi tambah dengan cakupan null dan tanpa sumber bila kosong', () => {
    const d = buka(null, { tanggal: '2026-12-24' });
    d.isian().onUbahBidang('nama')('Malam Natal');
    d.isian().onUbahBidang('jenis')('CUTI_BERSAMA');
    d.ajukan();
    assert.deepEqual(d.kirim, [{
      aksi: 'tambah',
      badan: { tanggal: '2026-12-24', jenis: 'CUTI_BERSAMA', nama: 'Malam Natal', berlaku_naungan: null },
    }]);
  });

  it('Sumber yang diisi ikut terkirim, cakupan Kemenag terkirim sebagai kode', () => {
    const d = buka(null, { tanggal: '2026-12-24' });
    d.isian().onUbahBidang('nama')('Malam Natal');
    d.isian().onUbahBidang('sumber')('SKB 3 Menteri 2026');
    d.isian().onUbahBidang('berlaku_naungan')('KEMENAG');
    d.ajukan();
    assert.equal(d.kirim[0].badan.sumber, 'SKB 3 Menteri 2026');
    assert.equal(d.kirim[0].badan.berlaku_naungan, 'KEMENAG');
  });

  it('Ubah: isian dari libur, aksi ubah dengan id, tombol Hapus ada; Tambah tidak punya Hapus', () => {
    const butir = libur('2026-12-25', { nama: 'Hari Raya Natal' });
    const d = buka(butir);
    assert.equal(d.isian().isian.nama, 'Hari Raya Natal');
    d.ajukan();
    assert.equal(d.kirim[0].aksi, 'ubah');
    assert.equal(d.kirim[0].id, butir.id);
    const adaHapus = (layar) => cariSemua(layar.render(), (el, n) => n === 'Button' && teksPohon(el) === 'Hapus').length;
    assert.equal(adaHapus(d.layar), 1);
    assert.equal(adaHapus(buka(null, { tanggal: '2026-12-24' }).layar), 0);
  });

  it('tidak mengirim saat sedang menyimpan atau terkunci; galat server tampil di dalam dialog', () => {
    const sibuk = buka(libur('2026-12-25'), null, { mengirim: true });
    sibuk.ajukan();
    assert.equal(sibuk.kirim.length, 0);
    const terkunci = buka(libur('2026-12-25'), null, { terkunci: true });
    terkunci.ajukan();
    assert.equal(terkunci.kirim.length, 0);
    const bergalat = buka(null, { tanggal: '2026-12-24' }, { galat: 'Nama bentrok' });
    const alert = cariSemua(bergalat.layar.render(), (el, n) => n === 'Alert' && el.props.severity === 'error')[0];
    assert.equal(teksPohon(alert), 'Nama bentrok');
  });
});

describe('isian bersama: susunan halaman (lama) dan dialog', () => {
  const isian = { tanggal: '2026-12-24', jenis: 'LIBUR_NASIONAL', nama: '', berlaku_naungan: '', sumber: '' };
  const render = (tata) => renderDangkal(m.isian.default, { isian, onUbahBidang: () => () => {}, ...(tata ? { tata } : {}) }).render();
  // Kolom bertanda `key` (Grid dari subjalur MUI tidak bernama pada tiruan uji).
  const BIDANG = ['tanggal', 'nama', 'jenis', 'naungan', 'sumber'];
  const urutan = (pohon) => cariSemua(pohon, (el) => BIDANG.includes(el.key)).map((el) => el.key);
  const keterangan = (pohon) => cariSemua(pohon, (_el, n) => n === 'FormHelperText').map((el) => teksPohon(el));

  it('halaman memakai susunan lama tanpa keterangan sumber; dialog memakai susunan K4a dengan keterangan', () => {
    assert.deepEqual(urutan(render()), ['tanggal', 'nama', 'jenis', 'naungan', 'sumber']);
    assert.deepEqual(urutan(render('dialog')), ['tanggal', 'jenis', 'naungan', 'nama', 'sumber']);
    assert.ok(!keterangan(render()).includes('Opsional. Bila kosong, memakai bawaan server.'));
    assert.ok(keterangan(render('dialog')).includes('Opsional. Bila kosong, memakai bawaan server.'));
  });
});

describe('kueri nyata: invalidasi dan muat ulang selalu membawa tahun yang benar', () => {
  // Memakai QueryClient dan QueryObserver NYATA (bukan tiruan useQuery): dua observer berkunci sama berbagi satu Query
  // dan queryFn yang terakhir dipasang menang, jadi kesalahan kunci hanya tampak di sini.
  const tunggu = async (klien) => {
    for (let i = 0; i < 200 && klien.isFetching() > 0; i += 1) await new Promise((r) => { setTimeout(r, 5); });
  };

  function pasangNyata() {
    const klien = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
    const pengamat = [];
    let urut = 0;
    const layar = pasang(m.daftar.DaftarLibur, { userId: 7 }, { data: [] }, {
      queryClient: klien,
      // Halaman memanggil tepat dua useQuery per render (satu per tahun yang mungkin); urutannya menentukan pengamat,
      // seperti slot hook di React.
      useQuery: (opsi) => {
        const n = urut % 2;
        urut += 1;
        if (!pengamat[n]) {
          pengamat[n] = new QueryObserver(klien, opsi);
          pengamat[n].subscribe(() => {});
        } else {
          pengamat[n].setOptions(opsi);
        }
        return pengamat[n].getCurrentResult();
      },
    });
    return { klien, layar, bongkar: () => pengamat.forEach((p) => p.destroy()) };
  }
  const tahunPanggilan = () => globalThis.__panggilan.map((p) => p.tahun);
  const mulaiCatat = async (klien) => { await tunggu(klien); globalThis.__panggilan = []; };

  /**
   * `aktif`: tahun yang sedang dibuka layar. Invalidasi dan muat ulang kueri aktif hanya menyentuh tahun itu;
   * `refetchQueries` tanpa tipe juga menyegarkan tahun yang tinggal di cache (perilaku TanStack, bukan panggilan
   * baru dari layar), dan keduanya wajib membawa tahun sebenarnya, tidak pernah undefined.
   */
  async function periksa(klien, ket, aktif) {
    for (const [nama, aksi, harapan] of [
      ['invalidateQueries', () => klien.invalidateQueries({ queryKey: kunciLiburNasional(7) }), aktif],
      ['refetchQueries aktif', () => klien.refetchQueries({ queryKey: kunciLiburNasional(7), type: 'active' }), aktif],
      ['refetchQueries semua', () => klien.refetchQueries({ queryKey: kunciLiburNasional(7) }), null],
    ]) {
      await mulaiCatat(klien);
      await aksi();
      await tunggu(klien);
      const hasil = tahunPanggilan().sort();
      assert.ok(hasil.length > 0 && hasil.every((t) => Number.isInteger(t)), `${ket}, ${nama}: tahun tidak boleh undefined (${hasil})`);
      if (harapan) assert.deepEqual(hasil, harapan, `${ket}, ${nama}`);
      else assert.deepEqual([...new Set(hasil)], hasil, `${ket}, ${nama}: satu panggilan per tahun`);
    }
  }

  it('satu tahun: invalidasi dan muat ulang memanggil server dengan tahun itu, tidak pernah tanpa tahun', async () => {
    const { klien, layar, bongkar } = pasangNyata();
    try {
      keBulan(layar, bulan(6));
      layar.render();
      await tunggu(klien);
      await periksa(klien, 'satu tahun', [TAHUN]);
    } finally {
      bongkar();
    }
  });

  it('dua tahun (kisi melewati batas tahun): satu panggilan per tahun, masing-masing dengan tahunnya', async () => {
    const { klien, layar, bongkar } = pasangNyata();
    try {
      keBulan(layar, bulan(12));
      layar.render();
      await tunggu(klien);
      await periksa(klien, 'dua tahun', [TAHUN, TAHUN + 1]);
    } finally {
      bongkar();
    }
  });

  it('pindah dari kisi dua tahun ke bulan satu tahun lalu invalidasi: hanya tahun aktif, tanpa tahun kosong', async () => {
    const { klien, layar, bongkar } = pasangNyata();
    try {
      keBulan(layar, bulan(12));
      layar.render();
      await tunggu(klien);
      keBulan(layar, bulan(6));
      layar.render();
      await periksa(klien, 'kembali ke satu tahun', [TAHUN]);
    } finally {
      bongkar();
    }
  });

  it('Tabel (selalu satu tahun) memuat ulang dengan tahunnya', async () => {
    const { klien, layar, bongkar } = pasangNyata();
    try {
      keTabel(layar);
      layar.render();
      await tunggu(klien);
      await periksa(klien, 'tabel', [TAHUN]);
    } finally {
      bongkar();
    }
  });
});

describe('perbaikan hasil tinjauan', () => {
  const sesi = () => ({ sesiKunci: m.kunci.penyimpanKunciHasilTidakPasti.sesi() });
  const denganDokumen = (jalankan) => {
    const fokus = [];
    const pemicu = {
      tagName: 'BUTTON', isConnected: true, closest: () => null, focus: () => fokus.push('pemicu'),
    };
    const asli = Object.getOwnPropertyDescriptor(globalThis, 'document');
    Object.defineProperty(globalThis, 'document', { value: { activeElement: pemicu }, configurable: true, writable: true });
    const selesai = () => {
      if (asli) Object.defineProperty(globalThis, 'document', asli);
      else delete globalThis.document;
    };
    return Promise.resolve(jalankan(fokus)).finally(selesai);
  };
  const tunggu = () => new Promise((r) => { setTimeout(r, 15); });

  it('Hapus dari dialog yang gagal biasa memulihkan fokus ke pemicu; simpan yang gagal biasa tidak (dialog tetap terbuka)', async () => {
    await denganDokumen(async (fokus) => {
      const butir = libur(jauh);
      const layar = halaman({ data: [butir] });
      kalenderProps(layar).onPilihBatang({ libur: butir });
      dialogProps(layar).onHapus(butir);
      cariNama(layar.render(), 'DialogKonfirmasi').props.onKonfirmasi();
      layar.opsiMutasi.at(-1).onError({ response: { status: 400, data: { msg: 'Ditolak' } } }, layar.kiriman[0], sesi());
      await tunggu();
      assert.deepEqual(fokus, ['pemicu']);
      assert.equal(galatHalaman(layar), 'Ditolak');
      assert.equal(cariNama(layar.render(), 'DialogKonfirmasi'), null);
    });

    // Kontrol positif: simpan gagal biasa membiarkan dialog terbuka dan fokus tidak dipindahkan.
    await denganDokumen(async (fokus) => {
      const layar = halaman();
      kalenderProps(layar).onTambah({ tanggal: jauh });
      layar.opsiMutasi.at(-1).onError({ response: { status: 400, data: { msg: 'Ditolak' } } }, tulis('tambah', jauh), sesi());
      await tunggu();
      assert.deepEqual(fokus, []);
      assert.ok(dialogProps(layar));
    });
  });

  it('kalender terkunci juga saat sedang menyimpan', () => {
    const layar = halaman();
    assert.equal(kalenderProps(layar).terkunci, false);
    layar.setKirim(true);
    assert.equal(kalenderProps(layar).terkunci, true);
  });

  it('ikon Tambah di baris alat dekoratif (aria-hidden)', () => {
    const layar = halaman();
    for (const teks of ['Tempel Massal', 'Tambah Libur']) {
      assert.equal(tombol(layar, teks).props.icon.props['aria-hidden'], 'true');
    }
  });

  it('konfirmasi hapus memakai nama cadangan bila nama kosong; nama berisi tetap dipakai (kontrol positif)', () => {
    const sebut = (nama, tanggal) => {
      const butir = libur(tanggal, { nama });
      const layar = halaman({ data: [butir] });
      keTabel(layar);
      cariNama(layar.render(), 'LiburTable').props.handleDelete(butir);
      const dialog = cariNama(layar.render(), 'DialogKonfirmasi') ?? dialogAlasan(layar);
      return dialog.props.isi;
    };
    for (const kosong of ['', '   ', null, undefined]) {
      assert.match(sebut(kosong, jauh), /^Libur nasional, /);
      assert.match(sebut(kosong, lampau), /^Libur nasional, /);
    }
    assert.match(sebut('  Hari Raya ', jauh), /^Hari Raya, /);
  });

  it('cari yang menyembunyikan chip tidak membuat tanggalnya dianggap kosong', () => {
    const butir = libur(jauh, { nama: 'Hari Raya' });
    const layar = halaman({ data: [butir] });
    keBulan(layar, jauh.slice(0, 7));
    // Kontrol positif: tanpa kata cari, chip tampil dan tanggalnya terisi.
    assert.equal(kalenderProps(layar).batang.length, 1);
    assert.ok(kalenderProps(layar).terisi[jauh]);
    cariNama(layar.render(), 'SearchButton').props.onChange({ target: { value: 'tidak cocok' } });
    assert.equal(kalenderProps(layar).batang.length, 0);
    assert.ok(kalenderProps(layar).terisi[jauh], 'sel tetap terisi walau chip tersaring');
    assert.equal(kalenderProps(layar).terisi[jauh].length, 1);
    // Tanggal yang memang kosong tetap kosong.
    assert.equal(kalenderProps(layar).terisi[geserHari(jauh, 1)], undefined);
  });
});

describe('tampilan Tahun', () => {
  const tgl = (b, h) => `${TAHUN}-${String(b).padStart(2, '0')}-${String(h).padStart(2, '0')}`;
  const keTahun = (layar) => { toolbarProps(layar).onTampilan('tahun'); layar.render(); return layar; };
  const halamanTahun = (kueri, lingkungan) => keTahun(halaman(kueri, lingkungan));
  const kisi = (layar) => cariNama(layar.render(), 'KisiTahun').props;
  const dialogHari = (layar) => cariNama(layar.render(), 'DialogHariTahun')?.props;
  const terbaru = (layar) => layar.opsiKueri.slice(-2);

  it('Tahun menggantikan kalender Bulan dan tabel: kisi 12 kartu, legenda, label tahun, panah "Tahun"', () => {
    const layar = halamanTahun();
    assert.equal(toolbarProps(layar).tampilan, 'tahun');
    assert.equal(cariNama(layar.render(), 'KalenderLibur'), null);
    assert.equal(cariNama(layar.render(), 'LiburTable'), null);
    assert.deepEqual(cariNama(layar.render(), 'LegendaKalender').props.butir.map((b) => b.teks), ['Libur nasional dan cuti bersama']);
    assert.equal(toolbarProps(layar).label, String(TAHUN));
    assert.equal(toolbarProps(layar).namaRentang, 'Tahun');
    assert.equal(kisi(layar).tahun, TAHUN);
    assert.equal(kisi(layar).satuan, 'libur');
    assert.equal(kisi(layar).labelMemuat, 'Memuat libur nasional');
  });

  it('pilihan Tahun diingat dengan kunci libur nasional, dan nilai asing tersimpan diabaikan', () => {
    const isi = {};
    denganPenyimpan(penyimpanTiruan(isi), () => {
      halamanTahun();
      assert.deepEqual(isi, { [KUNCI_TAMPILAN_LIBUR]: 'tahun' });
      assert.equal(toolbarProps(halaman()).tampilan, 'tahun');
    });
    denganPenyimpan(penyimpanTiruan({ [KUNCI_TAMPILAN_LIBUR]: 'minggu' }), () => {
      assert.equal(toolbarProps(halaman()).tampilan, 'bulan');
    });
  });

  it('hanya ambilLiburNasional untuk satu tahun: satu panggilan, tanpa kalender-akademik, kunci sama dengan layar tabel', async () => {
    const layar = halamanTahun();
    const [a, b] = terbaru(layar);
    assert.deepEqual(a.queryKey, ['libur-nasional', 7, TAHUN]);
    assert.equal(a.enabled, true);
    assert.equal(b.enabled, false);
    // Observer cadangan tidak pernah berkunci sama dengan yang aktif (dua observer berkunci sama berbagi satu Query).
    assert.notDeepEqual(b.queryKey, a.queryKey);
    globalThis.__panggilan = [];
    for (const opsi of [a, b]) if (opsi.enabled !== false) await opsi.queryFn();
    assert.deepEqual(globalThis.__panggilan, [{ jalur: '/api/v1/super-admin/libur-nasional', tahun: TAHUN }]);
    assert.ok(layar.opsiKueri.every((o) => o.queryKey[0] === 'libur-nasional'));
  });

  it('Desember dan Januari memuat satu tahun saja di Tahun, walau Bulan memuat dua', () => {
    const layar = halaman();
    keBulan(layar, bulan(12));
    layar.render();
    assert.equal(terbaru(layar)[1].enabled, true);
    toolbarProps(layar).onTampilan('tahun');
    layar.render();
    assert.equal(terbaru(layar)[0].queryKey[2], TAHUN);
    assert.equal(terbaru(layar)[1].enabled, false);
  });

  it('panah pindah satu tahun dalam batasTahun(); nonaktif di batas; Hari ini kembali ke tahun berjalan', () => {
    const layar = halamanTahun();
    toolbarProps(layar).onBerikutnya();
    assert.equal(toolbarProps(layar).label, String(TAHUN + 1));
    assert.equal(terbaru(layar)[0].queryKey[2], TAHUN + 1);
    for (let i = 0; i < 10; i += 1) if (!toolbarProps(layar).berikutnyaNonaktif) toolbarProps(layar).onBerikutnya();
    assert.equal(toolbarProps(layar).label, String(batas.maks));
    assert.equal(toolbarProps(layar).berikutnyaNonaktif, true);
    assert.equal(toolbarProps(layar).sebelumnyaNonaktif, false);
    assert.ok(layar.opsiKueri.filter((o) => o.enabled).every((o) => o.queryKey[2] <= batas.maks));
    for (let i = 0; i < 10; i += 1) if (!toolbarProps(layar).sebelumnyaNonaktif) toolbarProps(layar).onSebelumnya();
    assert.equal(toolbarProps(layar).label, String(batas.min));
    assert.equal(toolbarProps(layar).sebelumnyaNonaktif, true);
    assert.ok(layar.opsiKueri.filter((o) => o.enabled).every((o) => o.queryKey[2] >= batas.min));
    toolbarProps(layar).onHariIni();
    assert.equal(toolbarProps(layar).label, String(TAHUN));
    assert.equal(toolbarProps(layar).sebelumnyaNonaktif, false);
  });

  it('penanda satu gaya libur; nama aksesibel memakai jenis; jumlah per bulan menghitung libur', () => {
    const layar = halamanTahun({
      data: [
        libur(tgl(12, 25), { id: 'a', nama: 'Hari Raya Natal' }),
        libur(tgl(12, 26), { id: 'b', nama: 'Cuti Bersama Natal', jenis: 'CUTI_BERSAMA' }),
        libur(tgl(1, 1), { id: 'c', nama: 'Tahun Baru' }),
      ],
    });
    const p = kisi(layar);
    assert.deepEqual(Object.keys(p.hari).sort(), [tgl(1, 1), tgl(12, 25), tgl(12, 26)]);
    assert.ok(Object.values(p.hari).every((h) => h.sifat === 'LIBUR'));
    assert.deepEqual(p.jumlahBulan, { [`${TAHUN}-01`]: 1, [`${TAHUN}-12`]: 2 });
    assert.match(p.namaHari(tgl(12, 25)), /, Libur nasional: Hari Raya Natal$/);
    assert.match(p.namaHari(tgl(12, 26)), /, Cuti bersama: Cuti Bersama Natal$/);
    assert.match(p.namaHari(tgl(6, 9)), /, tidak ada libur$/);
  });

  it('data tahun lain dari cache tidak ikut digambar; judul kosong dari server memakai nama cadangan', () => {
    const layar = halamanTahun((opsi) => ({
      data: [libur(`${opsi.queryKey[2]}-03-03`, { nama: '   ' }), libur(`${TAHUN + 1}-05-05`, { id: 'lain' })],
    }));
    const p = kisi(layar);
    assert.deepEqual(Object.keys(p.hari).sort(), [`${TAHUN}-03-03`, `${TAHUN + 1}-05-05`].filter((t) => t.startsWith(`${TAHUN}-`)));
    assert.match(p.namaHari(`${TAHUN}-03-03`), /Libur nasional: Libur nasional$/);
  });

  it('cari menyaring penanda menurut nama dan hitungan', () => {
    const layar = halamanTahun({ data: [libur(tgl(8, 17), { nama: 'Hari Kemerdekaan' }), libur(tgl(12, 25), { nama: 'Hari Raya Natal' })] });
    assert.equal(Object.keys(kisi(layar).hari).length, 2);
    cariNama(layar.render(), 'SearchButton').props.onChange({ target: { value: 'natal' } });
    assert.deepEqual(Object.keys(kisi(layar).hari), [tgl(12, 25)]);
    assert.deepEqual(kisi(layar).jumlahBulan, { [`${TAHUN}-12`]: 1 });
    cariNama(layar.render(), 'SearchButton').props.onChange({ target: { value: 'tidak cocok' } });
    assert.deepEqual(kisi(layar).hari, {});
    assert.ok(teksKeterangan(layar).includes('Tidak ada libur yang cocok'));
  });

  it('klik judul kartu bulan membuka tampilan Bulan pada bulan itu dan menyimpannya', () => {
    const isi = {};
    denganPenyimpan(penyimpanTiruan(isi), () => {
      const layar = halamanTahun();
      kisi(layar).onBukaBulan(bulan(9));
      assert.equal(toolbarProps(layar).tampilan, 'bulan');
      assert.equal(kalenderProps(layar).bulan, bulan(9));
      assert.equal(cariNama(layar.render(), 'KisiTahun'), null);
      assert.equal(isi[KUNCI_TAMPILAN_LIBUR], 'bulan');
    });
  });

  it('klik hari kosong membuka Tambah dengan tanggal itu; hari berisi satu libur membuka Ubah libur itu', () => {
    const satu = libur(tgl(8, 17), { id: 'k', nama: 'Hari Kemerdekaan' });
    const layar = halamanTahun({ data: [satu] });
    kisi(layar).onPilihHari(tgl(6, 9));
    assert.equal(dialogProps(layar).libur, null);
    assert.deepEqual(dialogProps(layar).awal, { tanggal: tgl(6, 9) });
    dialogProps(layar).onTutup();
    assert.equal(dialogProps(layar), undefined);
    kisi(layar).onPilihHari(tgl(8, 17));
    assert.equal(dialogHari(layar), undefined);
    assert.equal(dialogProps(layar).libur, satu);
    assert.equal(dialogProps(layar).awal, null);
  });

  it('hari berisi beberapa libur membuka daftar tanpa Tambah; memilih satu membuka Ubah libur itu', () => {
    const nasional = libur(tgl(12, 25), { id: 'a', nama: 'Hari Raya Natal' });
    const cuti = libur(tgl(12, 25), { id: 'b', nama: 'Cuti Bersama Natal', jenis: 'CUTI_BERSAMA', berlaku_naungan: 'SMK' });
    const layar = halamanTahun({ data: [nasional, cuti] });
    kisi(layar).onPilihHari(tgl(12, 25));
    assert.equal(dialogProps(layar), undefined);
    const hari = dialogHari(layar);
    assert.equal(hari.ymd, tgl(12, 25));
    assert.equal(hari.labelTambah, undefined);
    assert.deepEqual(hari.butir.map((b) => [b.judul, b.keterangan]), [['Hari Raya Natal', 'Libur nasional'], ['Cuti Bersama Natal', 'Cuti bersama']]);
    hari.onPilih(hari.butir[1]);
    assert.equal(dialogHari(layar), undefined);
    assert.equal(dialogProps(layar).libur, cuti);
  });

  it('cari yang menyembunyikan libur tidak membuat harinya dianggap kosong: klik tetap membuka Ubah, bukan Tambah ganda', () => {
    const satu = libur(tgl(8, 17), { nama: 'Hari Kemerdekaan' });
    const layar = halamanTahun({ data: [satu] });
    cariNama(layar.render(), 'SearchButton').props.onChange({ target: { value: 'tidak cocok' } });
    assert.deepEqual(kisi(layar).hari, {});
    kisi(layar).onPilihHari(tgl(8, 17));
    assert.equal(dialogProps(layar).libur, satu);
  });

  it('tombol Tambah Libur memakai dialog di Tahun (hari ini bila di tahun tampil, selain itu 1 Januari)', () => {
    const layar = halamanTahun();
    tombol(layar, 'Tambah Libur').props.onClick();
    assert.deepEqual(dialogProps(layar).awal, { tanggal: hariIni });
    dialogProps(layar).onTutup();
    toolbarProps(layar).onBerikutnya();
    tombol(layar, 'Tambah Libur').props.onClick();
    assert.deepEqual(dialogProps(layar).awal, { tanggal: `${TAHUN + 1}-01-01` });
  });

  it('hasil belum pasti dan sedang mengirim mengunci kisi: klik hari tidak membuka apa pun', () => {
    const satu = libur(tgl(8, 17), { nama: 'Hari Kemerdekaan' });
    const penyimpan = m.kunci.penyimpanKunciHasilTidakPasti;
    penyimpan.pasang('libur-nasional:7', { pesan: 'Koneksi terputus.' });
    try {
      const terkunci = halamanTahun({ data: [satu] });
      assert.equal(kisi(terkunci).terkunci, true);
      kisi(terkunci).onPilihHari(tgl(8, 17));
      kisi(terkunci).onPilihHari(tgl(6, 9));
      assert.equal(dialogProps(terkunci), undefined);
      assert.ok(cariNama(terkunci.render(), 'PanelHasilTidakPasti'));
    } finally {
      penyimpan.bersihkan();
    }
    const kirim = halamanTahun({ data: [satu] });
    kirim.setKirim(true);
    kirim.render();
    assert.equal(kisi(kirim).terkunci, true);
    kisi(kirim).onPilihHari(tgl(6, 9));
    assert.equal(dialogProps(kirim), undefined);
  });

  it('keadaan: memuat, kosong (kisi tetap tampil), galat dengan Coba lagi per tahun yang gagal', () => {
    const memuat = halamanTahun({ data: undefined });
    assert.equal(kisi(memuat).memuat, true);
    assert.equal(kisi(memuat).galat, '');

    const kosong = halamanTahun({ data: [] });
    assert.equal(kisi(kosong).memuat, false);
    assert.deepEqual(kisi(kosong).hari, {});
    assert.ok(teksKeterangan(kosong).includes(`Belum ada libur nasional untuk ${TAHUN}`));

    const galat = halamanTahun({ data: undefined, isError: true, error: new Error('Data belum dapat dimuat.') });
    assert.equal(kisi(galat).galat, 'Data belum dapat dimuat.');
    kisi(galat).onCobaLagi();
    assert.deepEqual(galat.muatUlang, [TAHUN]);
  });

  it('simpan libur: tahun yang sama tetap; tahun lain dalam batas memindahkan kisi; tampilan Tahun tetap', () => {
    const simpan = (layar, tanggal) => layar.opsiMutasi.at(-1).onSuccess(
      { pesan: 'Libur nasional ditambahkan.', data: null, dampak: null },
      { aksi: 'tambah', badan: { tanggal } },
      { sesiKunci: m.kunci.penyimpanKunciHasilTidakPasti.sesi() },
    );
    const layar = halamanTahun();
    kisi(layar).onPilihHari(tgl(6, 9));
    simpan(layar, tgl(6, 9));
    assert.equal(dialogProps(layar), undefined);
    assert.equal(toolbarProps(layar).label, String(TAHUN));
    simpan(layar, `${TAHUN + 1}-02-03`);
    assert.equal(toolbarProps(layar).label, String(TAHUN + 1));
    assert.equal(toolbarProps(layar).tampilan, 'tahun');
    simpan(layar, `${batas.maks + 5}-02-03`);
    assert.equal(toolbarProps(layar).label, String(TAHUN + 1));
  });
});

describe('tampilan Tahun: fokus kembali ke pemicu', () => {
  const tgl = (b, h) => `${TAHUN}-${String(b).padStart(2, '0')}-${String(h).padStart(2, '0')}`;
  const nasional = libur(tgl(12, 25), { id: 'a', nama: 'Hari Raya Natal' });
  const cuti = libur(tgl(12, 25), { id: 'b', nama: 'Cuti Bersama Natal', jenis: 'CUTI_BERSAMA' });
  const tombolHari = () => ({
    tagName: 'BUTTON', isConnected: true, fokus: 0, closest: () => null, focus() { this.fokus += 1; },
  });
  const tunggu = () => new Promise((r) => { setTimeout(r, 10); });
  const kisi = (layar) => cariNama(layar.render(), 'KisiTahun').props;
  const dialogHari = (layar) => cariNama(layar.render(), 'DialogHariTahun')?.props;
  const gagal = (layar, galat, isi) => layar.opsiMutasi.at(-1).onError(
    galat, isi, { sesiKunci: m.kunci.penyimpanKunciHasilTidakPasti.sesi() },
  );

  async function denganTombol(jalankan) {
    const tombolDom = tombolHari();
    globalThis.document = { activeElement: tombolDom };
    try {
      const layar = halaman({ data: [nasional, cuti] });
      toolbarProps(layar).onTampilan('tahun');
      layar.render();
      await jalankan(layar, tombolDom);
    } finally {
      delete globalThis.document;
      m.kunci.penyimpanKunciHasilTidakPasti.bersihkan();
    }
  }

  it('tutup daftar hari mengembalikan fokus ke tombol hari', async () => {
    await denganTombol(async (layar, tombolDom) => {
      kisi(layar).onPilihHari(tgl(12, 25));
      dialogHari(layar).onTutup();
      await tunggu();
      assert.equal(tombolDom.fokus, 1);
    });
  });

  it('daftar hari lalu dialog Ubah lalu Batal: fokus kembali ke tombol hari semula', async () => {
    await denganTombol(async (layar, tombolDom) => {
      kisi(layar).onPilihHari(tgl(12, 25));
      dialogHari(layar).onPilih(dialogHari(layar).butir[0]);
      assert.ok(dialogProps(layar));
      dialogProps(layar).onTutup();
      await tunggu();
      assert.equal(tombolDom.fokus, 1);
    });
  });

  it('tutup dialog Tambah dari hari kosong mengembalikan fokus ke tombol hari', async () => {
    await denganTombol(async (layar, tombolDom) => {
      kisi(layar).onPilihHari(tgl(6, 9));
      dialogProps(layar).onTutup();
      await tunggu();
      assert.equal(tombolDom.fokus, 1);
    });
  });

  it('jalur gagal: hasil belum pasti dan hapus yang ditolak menutup dialog dan fokus kembali', async () => {
    await denganTombol(async (layar, tombolDom) => {
      kisi(layar).onPilihHari(tgl(6, 9));
      gagal(layar, new Error('Network Error'), { aksi: 'tambah', badan: {} });
      assert.equal(dialogProps(layar), undefined);
      await tunggu();
      assert.equal(tombolDom.fokus, 1);
    });
    await denganTombol(async (layar, tombolDom) => {
      kisi(layar).onPilihHari(tgl(12, 25));
      dialogHari(layar).onPilih(dialogHari(layar).butir[0]);
      gagal(layar, { response: { status: 400, data: { msg: 'Judul bentrok' } } }, { aksi: 'ubah', id: 'a', badan: {} });
      assert.ok(dialogProps(layar));
      await tunggu();
      assert.equal(tombolDom.fokus, 0);
    });
    // Hapus yang ditolak (bukan hanya ubah): konfirmasi hapus tertutup dan fokus kembali ke tombol hari.
    await denganTombol(async (layar, tombolDom) => {
      kisi(layar).onPilihHari(tgl(12, 25));
      dialogHari(layar).onPilih(dialogHari(layar).butir[0]);
      dialogProps(layar).onHapus(nasional);
      assert.ok(cariNama(layar.render(), 'DialogKonfirmasi') || dialogAlasan(layar), 'konfirmasi hapus terbuka');
      gagal(layar, { response: { status: 400, data: { msg: 'Tidak dapat dihapus' } } }, { aksi: 'hapus', id: 'a' });
      assert.equal(dialogProps(layar), undefined);
      assert.equal(cariNama(layar.render(), 'DialogKonfirmasi'), null);
      assert.equal(dialogAlasan(layar), null);
      assert.equal(galatHalaman(layar), 'Tidak dapat dihapus');
      await tunggu();
      assert.equal(tombolDom.fokus, 1);
    });
  });

  it('daftar hari lalu dialog Ubah lalu Batal dengan fokus sudah di dalam dialog: tetap ke tombol hari, bukan tombol dalam dialog', async () => {
    await denganTombol(async (layar, tombolDom) => {
      const dalamDialog = { ...tombolHari(), closest: () => ({}) };
      kisi(layar).onPilihHari(tgl(12, 25));
      // Fokus pindah ke dalam dialog daftar hari sebelum dialog Ubah dibuka.
      globalThis.document.activeElement = dalamDialog;
      dialogHari(layar).onPilih(dialogHari(layar).butir[0]);
      assert.ok(dialogProps(layar));
      dialogProps(layar).onTutup();
      await tunggu();
      assert.equal(tombolDom.fokus, 1);
      assert.equal(dalamDialog.fokus, 0);
    });
  });
});

describe('tampilan Tahun: kueri nyata (QueryClient dan QueryObserver, bukan tiruan)', () => {
  const tunggu = async (klien) => {
    for (let i = 0; i < 200 && klien.isFetching() > 0; i += 1) await new Promise((r) => { setTimeout(r, 5); });
  };
  function pasangNyata() {
    const klien = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
    const pengamat = [];
    let urut = 0;
    const layar = pasang(m.daftar.DaftarLibur, { userId: 7 }, { data: [] }, {
      queryClient: klien,
      useQuery: (opsi) => {
        const n = urut % 2;
        urut += 1;
        if (!pengamat[n]) {
          pengamat[n] = new QueryObserver(klien, opsi);
          pengamat[n].subscribe(() => {});
        } else {
          pengamat[n].setOptions(opsi);
        }
        return pengamat[n].getCurrentResult();
      },
    });
    return { klien, layar, bongkar: () => pengamat.forEach((p) => p.destroy()) };
  }
  const tahunPanggilan = () => globalThis.__panggilan.map((p) => p.tahun).sort();
  const jalurPanggilan = () => [...new Set(globalThis.__panggilan.map((p) => p.jalur))];

  it('Tahun: invalidasi, muat ulang, dan simpan berhasil memanggil server dengan tahun tampil, tidak pernah tanpa tahun', async () => {
    const { klien, layar, bongkar } = pasangNyata();
    try {
      toolbarProps(layar).onTampilan('tahun');
      layar.render();
      await tunggu(klien);
      for (const [nama, aksi] of [
        ['invalidateQueries', () => klien.invalidateQueries({ queryKey: kunciLiburNasional(7) })],
        ['refetchQueries aktif', () => klien.refetchQueries({ queryKey: kunciLiburNasional(7), type: 'active' })],
        ['simpan berhasil', () => layar.opsiMutasi.at(-1).onSuccess(
          { pesan: 'Libur nasional ditambahkan.', data: null, dampak: null },
          { aksi: 'tambah', badan: { tanggal: `${TAHUN}-06-09` } },
          { sesiKunci: m.kunci.penyimpanKunciHasilTidakPasti.sesi() },
        )],
      ]) {
        await tunggu(klien);
        globalThis.__panggilan = [];
        await aksi();
        await tunggu(klien);
        assert.deepEqual(tahunPanggilan(), [TAHUN], nama);
        assert.deepEqual(jalurPanggilan(), ['/api/v1/super-admin/libur-nasional'], nama);
      }
    } finally {
      bongkar();
    }
  });

  it('pindah Tahun lalu panah tahun: kueri aktif membawa tahun barunya; kueri kedua tidak pernah memanggil tanpa tahun', async () => {
    const { klien, layar, bongkar } = pasangNyata();
    try {
      keBulan(layar, bulan(12));
      layar.render();
      await tunggu(klien);
      toolbarProps(layar).onTampilan('tahun');
      layar.render();
      await tunggu(klien);
      toolbarProps(layar).onBerikutnya();
      layar.render();
      await tunggu(klien);
      globalThis.__panggilan = [];
      await klien.invalidateQueries({ queryKey: kunciLiburNasional(7) });
      await klien.refetchQueries({ queryKey: kunciLiburNasional(7), type: 'active' });
      await tunggu(klien);
      assert.deepEqual([...new Set(tahunPanggilan())], [TAHUN + 1]);
      globalThis.__panggilan = [];
      await klien.refetchQueries({ queryKey: kunciLiburNasional(7) });
      await tunggu(klien);
      const semua = tahunPanggilan();
      assert.ok(semua.length > 0 && semua.every((t) => Number.isInteger(t)), `tidak boleh undefined: ${semua}`);
      assert.deepEqual([...new Set(semua)], semua, 'satu panggilan per tahun');
    } finally {
      bongkar();
    }
  });
});

describe('perbaikan hasil tinjauan K-C', () => {
  const tgl = (b, h) => `${TAHUN}-${String(b).padStart(2, '0')}-${String(h).padStart(2, '0')}`;
  const kisi = (layar) => cariNama(layar.render(), 'KisiTahun').props;
  const keTahun = (layar) => { toolbarProps(layar).onTampilan('tahun'); layar.render(); return layar; };

  it('klik judul kartu bulan memindahkan fokus ke judul tampilan Bulan, sekali saja; segmen tidak memindahkan fokus', () => {
    const layar = keTahun(halaman());
    const judul = { fokus: 0, focus() { this.fokus += 1; } };
    toolbarProps(layar).refJudul.current = judul;
    toolbarProps(layar).onTampilan('bulan');
    layar.render();
    assert.equal(judul.fokus, 0);
    toolbarProps(layar).onTampilan('tahun');
    layar.render();
    kisi(layar).onBukaBulan(bulan(5));
    layar.render();
    assert.equal(toolbarProps(layar).tampilan, 'bulan');
    assert.equal(judul.fokus, 1);
    layar.render();
    toolbarProps(layar).onBerikutnya();
    layar.render();
    toolbarProps(layar).onTampilan('tahun');
    layar.render();
    toolbarProps(layar).onTampilan('bulan');
    layar.render();
    keTabel(layar);
    layar.render();
    assert.equal(judul.fokus, 1);
  });

  it('penangan dan nama hari KisiTahun stabil antar render; berganti hanya saat data berganti', () => {
    let data = [];
    const layar = keTahun(halaman(() => ({ data })));
    const a = kisi(layar);
    const b = kisi(layar);
    assert.equal(b.onPilihHari, a.onPilihHari);
    assert.equal(b.onBukaBulan, a.onBukaBulan);
    assert.equal(b.namaHari, a.namaHari);
    assert.equal(b.hari, a.hari);
    b.onPilihHari(tgl(6, 9));
    assert.equal(kisi(layar).onPilihHari, a.onPilihHari);
    assert.equal(kisi(layar).namaHari, a.namaHari);
    data = [libur(tgl(8, 17), { nama: 'Hari Kemerdekaan' })];
    assert.notEqual(kisi(layar).namaHari, a.namaHari);
    assert.match(kisi(layar).namaHari(tgl(8, 17)), /Libur nasional: Hari Kemerdekaan$/);
  });

  it('penangan stabil memakai keadaan terbaru: menolak klik hari saat mengirim', () => {
    const layar = keTahun(halaman());
    const pilih = kisi(layar).onPilihHari;
    layar.setKirim(true);
    layar.render();
    pilih(tgl(6, 9));
    assert.equal(dialogProps(layar), undefined);
    layar.setKirim(false);
    layar.render();
    pilih(tgl(6, 9));
    assert.ok(dialogProps(layar));
  });

  it('tampilan Tabel tetap mengurutkan dan menyaring libur menurut nama', () => {
    const layar = halaman({ data: [libur(tgl(8, 17), { id: 'b', nama: 'Hari Kemerdekaan' }), libur(tgl(1, 1), { id: 'a', nama: 'Tahun Baru' })] });
    keTabel(layar);
    assert.deepEqual(cariNama(layar.render(), 'LiburTable').props.libur.map((l) => l.id), ['a', 'b']);
    cariNama(layar.render(), 'SearchButton').props.onChange({ target: { value: 'kemerdekaan' } });
    assert.deepEqual(cariNama(layar.render(), 'LiburTable').props.libur.map((l) => l.id), ['b']);
  });
});

describe('perbaikan hasil tinjauan fondasi (PF-A): libur nasional', () => {
  const sesi = () => m.kunci.penyimpanKunciHasilTidakPasti.sesi();
  const bersihkan = () => m.kunci.penyimpanKunciHasilTidakPasti.bersihkan();
  const tunggu = () => new Promise((r) => { setTimeout(r, 10); });
  const panel = (layar) => cariNama(layar.render(), 'PanelHasilTidakPasti').props;
  const tabelProps = (layar) => cariNama(layar.render(), 'LiburTable').props;
  const respons = (status, data) => ({ response: { status, data } });
  const gagal = (layar, galat, isi) => layar.opsiMutasi.at(-1).onError(galat, isi, { sesiKunci: sesi() });
  const tombolFokus = () => ({
    tagName: 'BUTTON', isConnected: true, fokus: 0, closest: () => null, focus() { this.fokus += 1; },
  });

  describe('temuan 1: 503 KALENDER_SIBUK', () => {
    const sibuk = respons(503, { message: 'x', msg: 'Kalender sedang sibuk. Coba lagi sebentar lagi.', kode: 'KALENDER_SIBUK' });

    it('dialog tetap terbuka dengan pesan server, layar tidak terkunci, dan simpan dapat dicoba lagi', () => {
      try {
        const layar = halaman();
        kalenderProps(layar).onTambah({ tanggal: jauh });
        const permintaan = tulis('tambah', jauh);
        dialogProps(layar).onSimpan(permintaan);
        assert.equal(layar.kiriman.length, 1);
        gagal(layar, sibuk, permintaan);
        assert.ok(dialogProps(layar), 'dialog tidak ditutup');
        assert.equal(dialogProps(layar).galat, 'Kalender sedang sibuk. Coba lagi sebentar lagi.');
        assert.equal(dialogProps(layar).terkunci, false);
        assert.equal(panel(layar).entri ?? null, null, 'tidak ada PanelHasilTidakPasti');
        assert.equal(kalenderProps(layar).terkunci, false);
        assert.equal(tombol(layar, 'Tambah Libur').props.disabled, false);
        layar.opsiMutasi.at(-1).onSettled();
        dialogProps(layar).onSimpan(permintaan);
        assert.equal(layar.kiriman.length, 2);
      } finally {
        bersihkan();
      }
    });

    it('kontrol positif: 503 tanpa kode pasti tetap hasil belum pasti (dialog tertutup, layar terkunci)', () => {
      try {
        const layar = halaman();
        kalenderProps(layar).onTambah({ tanggal: jauh });
        const permintaan = tulis('tambah', jauh);
        dialogProps(layar).onSimpan(permintaan);
        gagal(layar, respons(503, { msg: 'Layanan tidak tersedia' }), permintaan);
        assert.equal(dialogProps(layar), undefined);
        assert.ok(panel(layar).entri);
        assert.equal(kalenderProps(layar).terkunci, true);
        assert.equal(tombol(layar, 'Tambah Libur').props.disabled, true);
      } finally {
        bersihkan();
      }
    });
  });

  describe('temuan 2: tambah dan ubah dari Tabel lewat dialog', () => {
    const butir = libur(jauh);

    it('aksi Edit baris membuka dialog dengan objek baris, tanpa kueri tambahan atau pindah halaman', () => {
      const layar = halaman({ data: [butir] });
      keTabel(layar);
      layar.render();
      const kunciKueri = () => [...new Set(layar.opsiKueri.map((o) => JSON.stringify(o.queryKey)))].sort();
      const sebelum = kunciKueri();
      tabelProps(layar).handleEdit(butir);
      assert.equal(dialogProps(layar).libur, butir);
      assert.deepEqual(layar.navigasi, []);
      assert.deepEqual(kunciKueri(), sebelum);
    });

    it('Simpan dari dialog Ubah di Tabel mengirim aksi ubah dengan id', () => {
      const layar = halaman({ data: [butir] });
      keTabel(layar);
      tabelProps(layar).handleEdit(butir);
      dialogProps(layar).onSimpan(tulis('ubah', jauh));
      assert.equal(layar.kiriman.length, 1);
      assert.equal(layar.kiriman[0].aksi, 'ubah');
      assert.equal(layar.kiriman[0].id, `l-${jauh}`);
    });

    it('terkunci atau sedang mengirim: Edit dari Tabel tidak membuka dialog', () => {
      const layar = halaman({ data: [butir] });
      keTabel(layar);
      layar.setKirim(true);
      tabelProps(layar).handleEdit(butir);
      assert.equal(dialogProps(layar), undefined);
    });
  });

  describe('temuan 3: fokus saat 409 hapus dari Tabel', () => {
    const butir = libur(jauh);
    const konflik = respons(409, { kode: 'KONFIRMASI_LAMPAU_DIPERLUKAN', msg: 'Tanggal ini perlu alasan.' });
    async function denganTombol(jalankan, tombolDom = tombolFokus()) {
      globalThis.document = { activeElement: tombolDom };
      try {
        await jalankan(tombolDom);
      } finally {
        delete globalThis.document;
        bersihkan();
      }
    }

    it('409 sesudah konfirmasi hapus lalu dialog alasan ditutup: fokus kembali ke tombol Hapus di Tabel', async () => {
      await denganTombol(async (tombolDom) => {
        const layar = halaman({ data: [butir] });
        keTabel(layar);
        tabelProps(layar).handleDelete(butir);
        assert.ok(cariNama(layar.render(), 'DialogKonfirmasi'));
        gagal(layar, konflik, { aksi: 'hapus', id: butir.id });
        assert.equal(cariNama(layar.render(), 'DialogKonfirmasi'), null);
        assert.ok(dialogAlasan(layar));
        dialogAlasan(layar).props.onTutup();
        await tunggu();
        assert.equal(tombolDom.fokus, 1);
      });
    });

    it('alasan dikirim tetapi hapus ditolak: fokus kembali ke tombol Hapus di Tabel', async () => {
      await denganTombol(async (tombolDom) => {
        const layar = halaman({ data: [butir] });
        keTabel(layar);
        tabelProps(layar).handleDelete(butir);
        gagal(layar, konflik, { aksi: 'hapus', id: butir.id });
        gagal(layar, respons(400, { msg: 'Alasan tidak valid' }), { aksi: 'hapus', id: butir.id, alasan: 'salah' });
        assert.equal(dialogAlasan(layar), null);
        await tunggu();
        assert.equal(tombolDom.fokus, 1);
      });
    });

    it('hapus dari dalam dialog libur mempertahankan pemicu asli (elemen di dalam dialog tidak menimpa)', async () => {
      const chip = tombolFokus();
      const dalamDialog = { ...tombolFokus(), closest: () => ({}) };
      await denganTombol(async () => {
        const layar = halaman({ data: [butir] });
        kalenderProps(layar).onPilihBatang({ libur: butir });
        globalThis.document.activeElement = dalamDialog;
        dialogProps(layar).onHapus(butir);
        cariNama(layar.render(), 'DialogKonfirmasi').props.onTutup();
        await tunggu();
        assert.equal(chip.fokus, 1);
        assert.equal(dalamDialog.fokus, 0);
      }, chip);
    });
  });

  describe('temuan 6, 7, dan 9: nama kosong, ikon dekoratif, teks dialog hari', () => {
    const kosong = { ...libur(jauh), nama: null };
    const propsTabel = (daftar) => ({
      libur: daftar, page: 0, rowsPerPage: 10, handleChangePage: () => {}, handleChangeRowsPerPage: () => {},
      handleEdit: () => {}, handleDelete: () => {}, isLoading: false, onCobaLagi: () => {}, pesanKosong: 'kosong',
    });
    const render = (daftar) => renderDangkal(m.tabel.default, propsTabel(daftar)).render();

    it('tabel: nama null, spasi, atau kosong tampil sebagai nama cadangan, bukan "null", termasuk nama tombol aksi', () => {
      for (const nama of [null, '   ', '']) {
        const pohon = render([{ ...kosong, nama }]);
        const aksi = cariSemua(pohon, (_el, n) => n === 'IconButton').map((el) => el.props['aria-label']);
        assert.deepEqual(aksi, ['Edit Libur nasional', 'Hapus Libur nasional']);
        const sel = cariSemua(pohon, (_el, n) => n === 'Typography').map(teksPohon);
        assert.ok(sel.includes('Libur nasional'), 'sel nama memakai cadangan');
        assert.ok(!sel.some((t) => /null/i.test(t)), 'tidak ada teks "null" di tabel');
      }
      const biasa = cariSemua(render([{ ...kosong, nama: 'Idul Adha' }]), (_el, n) => n === 'IconButton').map((el) => el.props['aria-label']);
      assert.deepEqual(biasa, ['Edit Idul Adha', 'Hapus Idul Adha']);
    });

    it('tabel: ikon Edit dan Hapus dekoratif (aria-hidden)', () => {
      const pohon = render([kosong]);
      for (const nama of ['IconEdit', 'IconTrash']) {
        const ikon = cariNama(pohon, nama);
        assert.ok(ikon, nama);
        assert.equal(ikon.props['aria-hidden'], 'true', nama);
      }
    });

    it('pencarian tabel: kata "null" tidak mencocokkan nama null; nama berisi tetap tercari (kontrol positif)', () => {
      const berisi = { ...libur(jauh), id: 'l2', nama: 'Hari Raya Nyepi' };
      const layar = halaman({ data: [kosong, berisi] });
      keTabel(layar);
      assert.equal(tabelProps(layar).libur.length, 2);
      cariNama(layar.render(), 'SearchButton').props.onChange({ target: { value: 'null' } });
      assert.equal(tabelProps(layar).libur.length, 0);
      cariNama(layar.render(), 'SearchButton').props.onChange({ target: { value: 'nyepi' } });
      assert.deepEqual(tabelProps(layar).libur.map((x) => x.id), ['l2']);
    });

    it('petunjuk daftar hari: boleh menambah jenis atau cakupan lain, bukan larangan libur ganda', () => {
      const tanggal = `${TAHUN}-12-25`;
      const layar = halaman({ data: [libur(tanggal, { id: 'a' }), libur(tanggal, { id: 'b', jenis: 'CUTI_BERSAMA' })] });
      toolbarProps(layar).onTampilan('tahun');
      cariNama(layar.render(), 'KisiTahun').props.onPilihHari(tanggal);
      const { petunjuk } = cariNama(layar.render(), 'DialogHariTahun').props;
      assert.equal(
        petunjuk,
        'Pilih libur untuk dilihat atau diubah. Untuk menambah jenis atau cakupan lain pada tanggal ini, gunakan tombol Tambah Libur.',
      );
      assert.doesNotMatch(petunjuk, /ganda/);
      assert.doesNotMatch(petunjuk, /\bAnda\b/);
    });
  });

  describe('temuan 12.1 dan 12.2: titipan dari halaman tempel massal', () => {
    const lokasi = (state) => ({ pathname: '/dashboard/super-admin/libur-nasional', search: '', state });
    const titipanAgustus = { tahun: TAHUN + 1, bulan: `${TAHUN + 1}-08`, hasil: { pesan: 'Libur nasional disimpan.', dampak: null } };

    it('kalender Bulan membuka bulan tanggal yang disimpan, bukan Januari tahun itu', () => {
      const layar = halaman({ data: [] }, { location: lokasi(titipanAgustus) });
      assert.equal(kalenderProps(layar).bulan, `${TAHUN + 1}-08`);
      // Kontrol positif: titipan lama hanya dengan tahun tetap membuka Januari.
      const lama = halaman({ data: [] }, { location: lokasi({ tahun: TAHUN + 1 }) });
      assert.equal(kalenderProps(lama).bulan, `${TAHUN + 1}-01`);
    });

    it('titipan dibaca lalu diganti state null lewat navigate replace; banner hasil tetap tampil, F5 tidak mengulang', () => {
      const dipanggil = [];
      const layar = halaman({ data: [] }, { location: lokasi(titipanAgustus), navigate: (...a) => dipanggil.push(a) });
      assert.deepEqual(dipanggil, [['/dashboard/super-admin/libur-nasional', { replace: true, state: null }]]);
      assert.ok(teksAlert(layar).some((t) => /Libur nasional disimpan\./.test(t)));
      const tanpa = [];
      halaman({ data: [] }, { location: lokasi(null), navigate: (...a) => tanpa.push(a) });
      assert.deepEqual(tanpa, []);
    });

    describe('useSimpanLibur', () => {
      const pasangHook = () => {
        const opsiMutasi = [];
        const navigasi = [];
        globalThis.__uji = {
          queryClient: new QueryClient(),
          state: { user: { userId: 7 } },
          navigate: (...a) => navigasi.push(a),
          useMutation: (opsi) => { opsiMutasi.push(opsi); return { mutate: () => {}, isPending: false }; },
        };
        renderDangkal(() => m.hook.default({ userId: 7, onGalat: () => {}, onMintaAlasan: () => {} }));
        return { opsiMutasi, navigasi };
      };
      const URL = '/dashboard/super-admin/libur-nasional';

      it('berhasil menitipkan tahun dan bulan tanggal yang disimpan (Agustus 2027 membuka 2027-08)', () => {
        const { opsiMutasi, navigasi } = pasangHook();
        opsiMutasi.at(-1).onSuccess(
          { pesan: 'Disimpan.', dampak: null },
          { aksi: 'tambah', badan: { tanggal: '2027-08-17', nama: 'x' } },
          { sesiKunci: sesi() },
        );
        assert.equal(navigasi.length, 1);
        assert.equal(navigasi[0][0], URL);
        assert.equal(navigasi[0][1].state.tahun, 2027);
        assert.equal(navigasi[0][1].state.bulan, '2027-08');
        assert.equal(navigasi[0][1].state.hasil.pesan, 'Disimpan.');
      });

      it('tempel massal memakai tanggal butir pertama; hasil belum pasti dan data usang juga menitipkan bulan', () => {
        const { opsiMutasi, navigasi } = pasangHook();
        const massal = { aksi: 'massal', badan: [{ tanggal: '2027-03-01', nama: 'a' }, { tanggal: '2027-09-01', nama: 'b' }] };
        opsiMutasi.at(-1).onSuccess({ pesan: null, dampak: null }, massal, { sesiKunci: sesi() });
        assert.deepEqual([navigasi[0][1].state.tahun, navigasi[0][1].state.bulan], [2027, '2027-03']);
        opsiMutasi.at(-1).onError(new Error('Network Error'), massal, { sesiKunci: sesi() });
        assert.deepEqual([navigasi[1][1].state.tahun, navigasi[1][1].state.bulan], [2027, '2027-03']);
        opsiMutasi.at(-1).onError(respons(409, { kode: 'LIBUR_NASIONAL_TIDAK_DITEMUKAN', msg: 'x' }), { aksi: 'ubah', id: '1', badan: { tanggal: '2028-02-29' } }, { sesiKunci: sesi() });
        assert.deepEqual([navigasi[2][1].state.tahun, navigasi[2][1].state.bulan], [2028, '2028-02']);
        bersihkan();
      });
    });
  });
});
