// Batas tanggal koreksi (backend 38.7): tidak sebelum presensi pertama sekolah, atau hanya hari ini bila belum pernah ada.
// Sekolah tanpa presensi tetap punya jalan mengoreksi hari ini lewat daftar pegawai aktif dari rute terlambat.
import { afterEach, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { batasKoreksi, pesanBatasKoreksi, tampilkanGalatServerKoreksi } from './presensiMulai.js';
import { hariIniDiZona, validasiKoreksi } from './aturanPresensi.js';
import { opsiRekap, opsiTerlambat } from './kueriPresensi.js';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../utils/ujiKomponen.js';

const ZONA = 'Asia/Jakarta';
const HARI_INI = hariIniDiZona(ZONA);
const BELUM_ADA = 'Belum ada presensi pegawai yang tercatat di sekolah ini.';
const TERSEDIA = 'Koreksi untuk hari ini tetap tersedia.';
const PESAN_TANGGAL = 'Koreksi hanya dapat dibuat mulai 10 Des 2026, tanggal presensi pertama di sekolah ini.';
const PESAN_HARI_INI = 'Belum ada presensi di sekolah ini, jadi koreksi hanya untuk hari ini, 18 Des 2026.';
const MSG_SERVER = 'Koreksi presensi hanya dapat dibuat mulai 18 Desember 2026, tanggal presensi pertama di sekolah ini.';
const SEKARANG = new Date('2026-12-18T10:00:00+07:00');
const KOSONG = {
  total: null, HADIR: null, TERLAMBAT: null, IZIN: null, SAKIT: null, BELUM_PRESENSI: null, LIBUR: null,
};

describe('batas tanggal koreksi', () => {
  it('presensi pertama, hari ini bila belum pernah ada, tanpa batas di server lama', () => {
    assert.equal(batasKoreksi('2026-12-10', '2026-12-18'), '2026-12-10');
    assert.equal(batasKoreksi(null, '2026-12-18'), '2026-12-18');
    assert.equal(batasKoreksi(undefined, '2026-12-18'), undefined);
    assert.equal(pesanBatasKoreksi('2026-12-10', '2026-12-09', '2026-12-18'), PESAN_TANGGAL);
    assert.equal(pesanBatasKoreksi('2026-12-10', '2026-12-10', '2026-12-18'), null);
    assert.equal(pesanBatasKoreksi(null, '2026-12-17', '2026-12-18'), PESAN_HARI_INI);
    assert.equal(pesanBatasKoreksi(null, '2026-12-18', '2026-12-18'), null);
    assert.equal(pesanBatasKoreksi(undefined, '2000-01-01', '2026-12-18'), null);
  });

  const periksa = (tanggal, presensiMulai) => validasiKoreksi({
    pegawaiId: 7, tanggal, masuk: '07:00', pulang: '', alasan: 'Mesin gangguan', presensiMulai,
  }, ZONA, SEKARANG);

  it('isian sebelum batas ditolak dengan tanggal batasnya; tanpa badan kirim', () => {
    for (const [tanggal, mulai, pesan] of [['2026-12-09', '2026-12-10', PESAN_TANGGAL], ['2025-12-18', '2026-12-10', PESAN_TANGGAL], ['2026-12-17', null, PESAN_HARI_INI]]) {
      const hasil = periksa(tanggal, mulai);
      assert.equal(hasil.galat.tanggal, pesan);
      assert.equal(hasil.badan, null);
    }
  });

  it('tanggal batas dan sesudahnya diterima; server lama tanpa batas bawah', () => {
    for (const [tanggal, mulai] of [['2026-12-10', '2026-12-10'], ['2026-12-18', null], ['2025-01-06', undefined]]) {
      const hasil = periksa(tanggal, mulai);
      assert.deepEqual(hasil.galat, {});
      assert.equal(hasil.badan.tanggal, tanggal);
      assert.ok(!('presensiMulai' in hasil.badan));
    }
  });
});

let m;
before(async () => {
  m = await muatModulUji(
    {
      dialog: 'src/apps/presensi-pegawai/kepala/DialogKoreksi.jsx',
      kepala: 'src/views/apps/kepala-sekolah/kehadiran-pegawai/KehadiranPegawai.jsx',
      tabel: 'src/apps/kepala-sekolah/pegawai/TabelPegawai.jsx',
    },
    {
      tiruan: {
        '(^|/)axiosInstance(\\.js)?$': 'export default { get: (...a) => globalThis.__klien.get(...a), post: (...a) => globalThis.__klien.post(...a) };',
        'hooks/useSchoolTimezone$': "export const useSchoolTimezone = () => 'Asia/Jakarta';",
        'hooks/useLogout$': 'export default () => () => {};',
      },
    },
  );
});

const semuaKlien = [];
// Per uji: `after` tingkat akar baru jalan saat event loop kosong, padahal timer gc kueri (5 menit) menahannya.
afterEach(() => semuaKlien.splice(0).forEach((qc) => qc.clear()));
const klienKueri = () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  semuaKlien.push(qc);
  return qc;
};

/** Menunggu muat ulang yang SUDAH dipicu layar selesai, tanpa memicu apa pun sendiri. */
const tenang = async (qc) => {
  for (let i = 0; i < 100 && qc.isFetching() > 0; i += 1) await new Promise((r) => { setTimeout(r, 1); });
};

/** Mutasi tiruan yang menjalankan `mutationFn` dan penangannya sungguhan; `selesai` menunggu kiriman terakhir. */
function mutasiSungguhan() {
  const catatan = { selesai: Promise.resolve(), kiriman: [] };
  catatan.useMutation = (opsi) => ({
    isPending: false,
    mutate: (badan) => {
      catatan.kiriman.push(badan);
      catatan.selesai = opsi.mutationFn(badan).then(opsi.onSuccess, opsi.onError).finally(opsi.onSettled);
    },
  });
  return catatan;
}

function pasangDialog(props, { queryClient = klienKueri(), mutasi = mutasiSungguhan() } = {}) {
  const uji = { queryClient, useMutation: mutasi.useMutation };
  globalThis.__uji = uji;
  const awal = {
    buka: true, nama: 'Ayu', pegawaiId: 7, zona: ZONA, onTutup: () => {}, onBerhasil: () => {}, ...props,
  };
  const layar = renderDangkal(m.dialog.default, awal);
  const pohon = (ubah) => { globalThis.__uji = uji; return layar.render(ubah && { ...awal, ...ubah }); };
  const tanggal = () => cariNama(pohon(), 'IsianTanggalString').props;
  const simpan = () => {
    cariNama(pohon(), 'PemilihJam').props.onChange(new Date(1970, 0, 1, 0, 1));
    cariSemua(pohon(), (el) => el.props.id === 'koreksi-alasan')[0].props.onChange({ target: { value: 'Mesin gangguan' } });
    cariSemua(pohon(), (el, n) => n === 'Button' && el.props.variant === 'contained')[0].props.onClick();
    return mutasi.selesai;
  };
  return { pohon, tanggal, simpan, mutasi };
}

/** Memasang tiruan scrollIntoView pada kotak alert dan blok Tanggal; mencatat opsi tiap gulir. */
const pasangGulir = (d) => {
  const gulir = { alert: [], tanggal: [] };
  cariSemua(d.pohon(), (el) => el.props.role === 'alert')[0].props.ref.current = { scrollIntoView: (o) => gulir.alert.push(o) };
  cariSemua(d.pohon(), (el) => el.props.id === 'blok-koreksi-tanggal')[0].props.ref.current = { scrollIntoView: (o) => gulir.tanggal.push(o) };
  return gulir;
};

/** Rekap yang pada pengambilan pertama membawa batas basi ('2026-01-05') dan sesudahnya batas baru (hari ini); server menolak 409. */
async function sekolahBatasBasi() {
  const qc = klienKueri();
  let ambil = 0;
  globalThis.__klien = {
    get: async () => {
      ambil += 1;
      return { data: { data: { tanggal: HARI_INI, daftar: [], ringkasan: KOSONG }, meta: { presensi_mulai: ambil === 1 ? '2026-01-05' : HARI_INI } } };
    },
    post: async () => {
      throw Object.assign(new Error('409'), { response: { status: 409, data: { msg: MSG_SERVER, kode: 'SEBELUM_PRESENSI_MULAI', presensi_mulai: HARI_INI } } });
    },
  };
  const rekap = new QueryObserver(qc, opsiRekap(globalThis.__klien, 7, HARI_INI));
  const lepas = rekap.subscribe(() => {});
  await qc.refetchQueries();
  return { qc, rekap, lepas, sebelum: rekap.getCurrentResult().data.presensi_mulai };
}

const ymd = (d) => [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');

describe('dialog koreksi', () => {
  it('pemilih memakai batas: presensi pertama, hari ini bila null, tanpa batas di server lama', () => {
    assert.equal(ymd(pasangDialog({ presensiMulai: '2026-01-05' }).tanggal().minDate), '2026-01-05');
    assert.equal(ymd(pasangDialog({ presensiMulai: null }).tanggal().minDate), HARI_INI);
    assert.equal(pasangDialog({}).tanggal().minDate, undefined);
  });

  it('tanggal yang diketik sebelum batas: pesan langsung tampil dan Simpan tidak mengirim', async () => {
    const d = pasangDialog({ presensiMulai: '2026-01-05' });
    assert.equal(d.tanggal().error, false);
    d.tanggal().onChange('2026-01-04');
    const pesan = 'Koreksi hanya dapat dibuat mulai 5 Jan 2026, tanggal presensi pertama di sekolah ini.';
    assert.equal(d.tanggal().helperText, pesan);
    assert.equal(d.tanggal().error, true);
    await d.simpan();
    assert.equal(d.mutasi.kiriman.length, 0);
    assert.equal(d.tanggal().helperText, pesan);
  });

  it('galat tanggal dari Simpan hilang begitu tanggal dibetulkan', async () => {
    const d = pasangDialog({ presensiMulai: '2026-01-05', awal: { tanggal: '2026-01-04' } });
    await d.simpan();
    assert.equal(d.tanggal().error, true);
    d.tanggal().onChange('2026-01-05');
    assert.equal(d.tanggal().helperText, undefined);
    assert.equal(d.tanggal().error, false);
  });

  it('409 SEBELUM_PRESENSI_MULAI: msg server tampil, rekap dimuat ulang, dan batas ikut baru', async () => {
    const qc = klienKueri();
    let ambil = 0;
    globalThis.__klien = {
      get: async () => {
        ambil += 1;
        return { data: { data: { tanggal: HARI_INI, daftar: [], ringkasan: KOSONG }, meta: { presensi_mulai: ambil === 1 ? '2026-01-05' : HARI_INI } } };
      },
      post: async () => {
        throw Object.assign(new Error('409'), { response: { status: 409, data: { msg: MSG_SERVER, kode: 'SEBELUM_PRESENSI_MULAI', presensi_mulai: HARI_INI } } });
      },
    };
    const rekap = new QueryObserver(qc, opsiRekap(globalThis.__klien, 7, HARI_INI));
    const lepas = rekap.subscribe(() => {});
    await qc.refetchQueries();
    const sebelum = rekap.getCurrentResult().data.presensi_mulai;
    assert.equal(sebelum, '2026-01-05');

    const d = pasangDialog({ presensiMulai: sebelum, awal: { tanggal: '2026-01-05' } }, { queryClient: qc });
    const gulir = pasangGulir(d);
    await d.simpan();
    await tenang(qc);
    assert.equal(cariNama(d.pohon(), 'Alert').props.children, MSG_SERVER);
    assert.deepEqual(gulir, { alert: [{ block: 'nearest' }], tanggal: [] });
    const baru = rekap.getCurrentResult().data.presensi_mulai;
    assert.equal(baru, HARI_INI);
    assert.ok(ambil >= 2);

    d.pohon({ presensiMulai: baru });
    // Alert disembunyikan: tidak ada gulir baru ke alert, dan Tanggal (tempat pesan penggantinya) digulirkan ke pandangan.
    assert.deepEqual(gulir, { alert: [{ block: 'nearest' }], tanggal: [{ block: 'nearest' }] });
    assert.equal(ymd(d.tanggal().minDate), HARI_INI);
    assert.equal(d.tanggal().error, true);
    // Batas sudah tampil di bawah Tanggal: alert server yang sama tidak tampil lagi, jadi pesan batas hanya satu.
    assert.equal(cariSemua(d.pohon(), (el, n) => n === 'Alert').length, 0);
    assert.match(d.tanggal().helperText, /^Koreksi hanya dapat dibuat mulai|^Belum ada presensi di sekolah ini/);
    assert.equal(teksPohon(d.pohon()).includes('Desember'), false);
    lepas();
  });

  it('alert 409 batas tanggal disembunyikan hanya bila teks bantu batas sudah tampil', () => {
    assert.equal(tampilkanGalatServerKoreksi('SEBELUM_PRESENSI_MULAI', PESAN_TANGGAL), false);
    assert.equal(tampilkanGalatServerKoreksi('SEBELUM_PRESENSI_MULAI', null), true);
    assert.equal(tampilkanGalatServerKoreksi('WAKTU_KOREKSI_TIDAK_SAH', PESAN_TANGGAL), true);
    assert.equal(tampilkanGalatServerKoreksi(null, null), true);
  });

  it('galat server yang tampil digulirkan ke dalam pandangan (di atas footer lengket); Tanggal tidak ikut digulir', async () => {
    const qc = klienKueri();
    globalThis.__klien = {
      post: async () => { throw Object.assign(new Error('400'), { response: { status: 400, data: { msg: 'Waktu koreksi tidak sah. Baris kedua pesan yang panjang.', kode: 'WAKTU_KOREKSI_TIDAK_SAH' } } }); },
    };
    const d = pasangDialog({}, { queryClient: qc });
    const gulir = pasangGulir(d);
    assert.deepEqual(gulir, { alert: [], tanggal: [] });
    await d.simpan();
    assert.equal(cariNama(d.pohon(), 'Alert').props.children.startsWith('Waktu koreksi tidak sah'), true);
    assert.deepEqual(gulir, { alert: [{ block: 'nearest' }], tanggal: [] });
  });

  it('alert 409 yang disembunyikan karena teks bantu: tidak digulirkan ke alert, melainkan ke Tanggal', async () => {
    const { qc, lepas, sebelum } = await sekolahBatasBasi();
    const d = pasangDialog({ presensiMulai: sebelum, awal: { tanggal: '2026-01-05' } }, { queryClient: qc });
    const gulir = pasangGulir(d);
    await d.simpan();
    await tenang(qc);
    assert.equal(cariSemua(d.pohon(), (el, n) => n === 'Alert').length, 1, 'selama batas belum dimuat ulang, alert yang tampil');
    assert.equal(gulir.tanggal.length, 0);
    d.pohon({ presensiMulai: HARI_INI });
    assert.equal(cariSemua(d.pohon(), (el, n) => n === 'Alert').length, 0);
    assert.equal(gulir.alert.length, 1, 'tidak ada gulir ke alert sesudah disembunyikan');
    assert.deepEqual(gulir.tanggal, [{ block: 'nearest' }]);
    lepas();
  });

  it('alert 409 lama tidak bangkit lagi sesudah tanggal dibetulkan, dan tidak menggulir', async () => {
    const { qc, lepas, sebelum } = await sekolahBatasBasi();
    const d = pasangDialog({ presensiMulai: sebelum, awal: { tanggal: '2026-01-05' } }, { queryClient: qc });
    const gulir = pasangGulir(d);
    await d.simpan();
    await tenang(qc);
    d.pohon({ presensiMulai: HARI_INI });
    assert.equal(d.tanggal().error, true);
    const alert = gulir.alert.length;
    const tanggal = gulir.tanggal.length;
    d.tanggal().onChange(HARI_INI);
    assert.equal(d.tanggal().error, false);
    assert.equal(cariSemua(d.pohon(), (el, n) => n === 'Alert').length, 0);
    assert.deepEqual([gulir.alert.length, gulir.tanggal.length], [alert, tanggal]);
    lepas();
  });

  it('galat server dibuang begitu tanggal diubah, sebelum batas dimuat ulang', async () => {
    const { qc, lepas, sebelum } = await sekolahBatasBasi();
    const d = pasangDialog({ presensiMulai: sebelum, awal: { tanggal: '2026-01-05' } }, { queryClient: qc });
    await d.simpan();
    await tenang(qc);
    assert.equal(cariNama(d.pohon(), 'Alert').props.children, MSG_SERVER);
    d.tanggal().onChange('2026-01-06');
    assert.equal(cariSemua(d.pohon(), (el, n) => n === 'Alert').length, 0);
    lepas();
  });

  it('409 lain tidak memuat ulang data', async () => {
    const qc = klienKueri();
    const dibuang = [];
    qc.invalidateQueries = async (saringan) => { dibuang.push(saringan); };
    globalThis.__klien = {
      post: async () => { throw Object.assign(new Error('409'), { response: { status: 409, data: { msg: 'Bentrok.', kode: 'LAIN' } } }); },
    };
    const d = pasangDialog({}, { queryClient: qc });
    await d.simpan();
    assert.equal(cariNama(d.pohon(), 'Alert').props.children, 'Bentrok.');
    assert.equal(dibuang.length, 0);
  });
});

const rekapData = (ekstra) => ({ tanggal: HARI_INI, zona: ZONA, ringkasan: KOSONG, daftar: [], ...ekstra });
const orang = (pegawaiId, nama, jabatan) => ({
  pegawai_id: pegawaiId, nama, jabatan, peran: 'guru', kali_terlambat: 0, hari_wajib: 0, terlambat_terakhir: null,
});
const PEGAWAI = [orang(3, 'Ayu', 'Guru Mapel'), orang(4, 'Budi', null)];
const jawab = (data, ekstra) => ({
  data, isPending: false, isError: false, isFetching: false, refetch: () => {}, ...ekstra,
});

function pasangHalaman({ rekap, aktif = jawab({ daftar: PEGAWAI }), queryClient = klienKueri(), navigate } = {}) {
  const diminta = [];
  const uji = {
    queryClient,
    navigate,
    state: { user: { userId: 7 } },
    useQuery: (opsi) => {
      if (opsi.queryKey[2] !== 'terlambat') return typeof rekap === 'function' ? rekap() : rekap;
      diminta.push(opsi.enabled);
      return opsi.enabled ? aktif : jawab(undefined, { isPending: true });
    },
  };
  globalThis.__uji = uji;
  const layar = renderDangkal(m.kepala.default, {});
  const pohon = () => { globalThis.__uji = uji; return layar.render(); };
  return { pohon, diminta, bongkar: layar.bongkar };
}

const teksKelas = (pohon, kelas) => teksPohon(cariSemua(pohon, (el) => el.props.className === kelas)[0]);
const unduh = (pohon) => cariSemua(pohon, (el) => el.props.className === 'btn')[0].props;

describe('Kehadiran Pegawai: sekolah belum punya presensi', () => {
  const baru = () => jawab(rekapData({ presensi_mulai: null }));

  it('hari ini: nama pegawai aktif dengan tombol Koreksi saja, tanpa status atau jam karangan', () => {
    const h = pasangHalaman({ rekap: baru() });
    const pohon = h.pohon();
    assert.equal(h.diminta.at(-1), true);
    // Kalimat belum ada presensi tampil sekali, di bawah angka ringkasan; catatan daftar hanya soal koreksi.
    assert.equal(cariNama(pohon, 'RingkasanPegawai').props.keterangan, BELUM_ADA);
    assert.equal(teksKelas(pohon, 'kx-nt'), TERSEDIA);
    assert.ok(!teksPohon(pohon).includes(BELUM_ADA));
    assert.equal(teksKelas(pohon, 'pg-cn'), '2 dari 2 pegawai');
    const tabel = cariNama(pohon, 'TabelPegawai').props;
    assert.deepEqual(tabel.daftar, [{ pegawai_id: 3, nama: 'Ayu', jabatan: 'Guru Mapel' }, { pegawai_id: 4, nama: 'Budi', jabatan: '-' }]);
    assert.equal(tabel.onRiwayat, undefined);
    assert.equal(cariNama(pohon, 'Dropdown'), null);
    assert.equal(unduh(pohon).disabled, true);
    h.bongkar();
  });

  it('baris tanpa rekap: status, jam, terlambat, dan lokasi "-", hanya tombol Koreksi', () => {
    const pohon = m.tabel.Baris({ baris: { pegawai_id: 4, nama: 'Budi', jabatan: '-' }, zona: ZONA, onKoreksi: () => {} });
    const sel = cariSemua(pohon, (el) => el.props.role === 'cell');
    assert.deepEqual(sel.slice(1, 5).map((el) => teksPohon(el)), ['-', '-', '-', '-']);
    assert.equal(teksPohon(sel[5]), '-');
    assert.equal(cariNama(sel[1], 'LencanaPegawai'), null);
    assert.deepEqual(cariSemua(pohon, (el, n) => n === 'button').map((el) => el.props['aria-label']), ['Koreksi Budi']);
  });

  it('Koreksi membuka dialog untuk hari ini dengan batas hari ini', () => {
    const h = pasangHalaman({ rekap: baru() });
    const tabel = cariNama(h.pohon(), 'TabelPegawai').props;
    tabel.onKoreksi(tabel.daftar[0], null);
    const dialog = cariNama(h.pohon(), 'DialogKoreksi').props;
    assert.equal(dialog.pegawaiId, 3);
    assert.equal(dialog.presensiMulai, null);
    assert.deepEqual(dialog.awal, { tanggal: HARI_INI, masuk: '', pulang: '' });
    h.bongkar();
  });

  it('tanggal lain: hanya penjelasan, tanpa permintaan pegawai', () => {
    const h = pasangHalaman({ rekap: baru() });
    cariNama(h.pohon(), 'NavigasiTanggal').props.onUbah('2026-01-05');
    const pohon = h.pohon();
    assert.equal(h.diminta.at(-1), false);
    assert.equal(cariNama(pohon, 'RingkasanPegawai').props.keterangan, BELUM_ADA);
    assert.ok(!teksPohon(pohon).includes(BELUM_ADA));
    assert.ok(!teksPohon(pohon).includes(TERSEDIA));
    assert.equal(cariNama(pohon, 'TabelPegawai'), null);
    h.bongkar();
  });

  it('server lama, sudah ada presensi, dan rekap galat: tidak ada permintaan tambahan', () => {
    for (const rekap of [
      jawab(rekapData({})),
      jawab(rekapData({ presensi_mulai: HARI_INI })),
      jawab(rekapData({ presensi_mulai: null }), { isError: true, error: { pesanPengguna: 'x' } }),
    ]) {
      const h = pasangHalaman({ rekap });
      h.pohon();
      assert.ok(h.diminta.every((e) => e === false));
      h.bongkar();
    }
  });

  it('memuat, 429, dan tanpa pegawai aktif', () => {
    const memuat = pasangHalaman({ rekap: baru(), aktif: jawab(undefined, { isPending: true }) });
    assert.equal(cariNama(memuat.pohon(), 'PanelMemuat').props.teks, 'Memuat daftar pegawai...');
    assert.equal(cariNama(memuat.pohon(), 'RingkasanPegawai').props.keterangan, BELUM_ADA);
    assert.equal(cariSemua(memuat.pohon(), (el) => el.props.className === 'kx-nt').length, 0);
    memuat.bongkar();

    const galat = { pesanPengguna: 'Terlalu sering, coba lagi sebentar', status: 429, cakupanTenggat: 'x' };
    let ulang = 0;
    const gagal = pasangHalaman({ rekap: baru(), aktif: jawab(undefined, { isError: true, error: galat, refetch: () => { ulang += 1; } }) });
    const panel = cariNama(gagal.pohon(), 'PanelGalat').props;
    assert.equal(panel.galat, galat);
    panel.onUlang();
    assert.equal(ulang, 1);
    assert.ok(!teksPohon(gagal.pohon()).includes('Belum ada pegawai aktif'));
    gagal.bongkar();

    const kosong = pasangHalaman({ rekap: baru(), aktif: jawab({ daftar: [] }) });
    const teks = teksPohon(kosong.pohon());
    assert.ok(teks.includes('Belum ada pegawai aktif.'));
    assert.ok(!teks.includes(BELUM_ADA) && !teks.includes(TERSEDIA));
    assert.equal(cariNama(kosong.pohon(), 'RingkasanPegawai').props.keterangan, BELUM_ADA);
    kosong.bongkar();
  });

  it('saringan status dan kategori dari tanggal lain atau dari ubin tidak menyisa di daftar tanpa rekap', () => {
    const h = pasangHalaman({ rekap: baru() });
    cariNama(h.pohon(), 'NavigasiTanggal').props.onUbah('2026-01-05');
    cariNama(h.pohon(), 'RingkasanPegawai').props.onStatus('BELUM_PRESENSI');
    cariSemua(h.pohon(), (el) => el.props.id === 'saring-kategori')[0].props.onPilih('Guru');
    cariNama(h.pohon(), 'NavigasiTanggal').props.onUbah(null);

    const tanpaSaringan = () => {
      const pohon = h.pohon();
      assert.equal(cariNama(pohon, 'RingkasanPegawai').props.status, '');
      assert.equal(cariNama(pohon, 'TabelPegawai').props.daftar.length, 2);
      assert.ok(!teksPohon(pohon).includes('Atur ulang'));
    };
    tanpaSaringan();
    cariNama(h.pohon(), 'RingkasanPegawai').props.onStatus('BELUM_PRESENSI');
    tanpaSaringan();

    // Pencarian tetap berlaku dan memunculkan "Atur ulang".
    cariSemua(h.pohon(), (el) => el.props.id === 'cari-pegawai')[0].props.onChange({ target: { value: 'ayu' } });
    assert.equal(cariNama(h.pohon(), 'TabelPegawai').props.daftar.length, 1);
    assert.ok(teksPohon(h.pohon()).includes('Atur ulang'));
    h.bongkar();
  });

  it('403 pada daftar pegawai aktif mengalihkan ke halaman terlarang', async () => {
    const klien = { get: async () => { throw Object.assign(new Error('403'), { response: { status: 403, data: {} } }); } };
    const galat = await opsiTerlambat(klien, 7).queryFn().then(() => null, (e) => e);
    const tujuan = [];
    const h = pasangHalaman({
      rekap: baru(),
      aktif: jawab(undefined, { isError: true, error: galat }),
      navigate: (...a) => tujuan.push(a),
    });
    h.pohon();
    assert.deepEqual(tujuan, [['/forbidden', { replace: true }]]);
    h.bongkar();
  });

  describe('fokus sesudah koreksi bila baris pemicu lenyap', () => {
    afterEach(() => { delete globalThis.document; });
    const tombol = () => {
      const el = { tagName: 'BUTTON', isConnected: true, fokus: 0, closest: () => null };
      el.focus = () => { el.fokus += 1; };
      return el;
    };
    const tunggu = () => new Promise((r) => { setTimeout(r, 5); });
    const siapkan = () => {
      const body = { tagName: 'BODY' };
      globalThis.document = { body, activeElement: body };
      const keadaan = { rekap: baru() };
      const h = pasangHalaman({ rekap: () => keadaan.rekap });
      const judul = tombol();
      const h2 = cariNama(h.pohon(), 'h2');
      assert.equal(h2.props.tabIndex, -1);
      h2.props.ref.current = judul;
      const asal = tombol();
      const tabel = cariNama(h.pohon(), 'TabelPegawai').props;
      tabel.onKoreksi(tabel.daftar[0], asal);
      return { h, keadaan, judul, asal };
    };

    it('kembali ke tombol baris, lalu ke judul daftar saat rekap baru melepas barisnya', async () => {
      const { h, keadaan, judul, asal } = siapkan();
      cariNama(h.pohon(), 'DialogKoreksi').props.onBerhasil();
      keadaan.rekap = { ...keadaan.rekap, isFetching: true };
      h.pohon();
      await tunggu();
      assert.equal(asal.fokus, 1);
      assert.equal(judul.fokus, 0);

      asal.isConnected = false;
      keadaan.rekap = jawab(rekapData({ presensi_mulai: HARI_INI }));
      h.pohon();
      assert.equal(judul.fokus, 1);
      h.bongkar();
    });

    it('baris yang sudah lenyap saat fokus dipulihkan: judul daftar', async () => {
      const { h, judul, asal } = siapkan();
      cariNama(h.pohon(), 'DialogKoreksi').props.onBerhasil();
      asal.isConnected = false;
      await tunggu();
      assert.equal(asal.fokus, 0);
      assert.equal(judul.fokus, 1);
      h.bongkar();
    });
  });

  it('sesudah koreksi berhasil: rekap dimuat ulang dan layar kembali normal tanpa muat ulang halaman', async () => {
    const qc = klienKueri();
    let tersimpan = false;
    const barisRekap = {
      pegawai_id: 3, nama: 'Ayu', kategori: 'Guru', jabatan: 'Guru Mapel', status: 'HADIR', masuk_at: null, pulang_at: null,
    };
    globalThis.__klien = {
      get: async () => ({
        data: {
          data: { tanggal: HARI_INI, daftar: tersimpan ? [barisRekap] : [], ringkasan: KOSONG },
          meta: { presensi_mulai: tersimpan ? HARI_INI : null },
        },
      }),
      post: async () => { tersimpan = true; return { data: { data: { status: 'HADIR' } } }; },
    };
    const rekap = new QueryObserver(qc, opsiRekap(globalThis.__klien, 7, HARI_INI));
    const lepas = rekap.subscribe(() => {});
    await qc.refetchQueries();

    const h = pasangHalaman({ rekap: () => jawab(rekap.getCurrentResult().data), queryClient: qc });
    assert.equal(cariNama(h.pohon(), 'TabelPegawai').props.onRiwayat, undefined);

    const d = pasangDialog({ presensiMulai: null, pegawaiId: 3 }, { queryClient: qc });
    await d.simpan();
    await tenang(qc);

    const pohon = h.pohon();
    assert.equal(h.diminta.at(-1), false);
    const tabel = cariNama(pohon, 'TabelPegawai').props;
    assert.equal(tabel.daftar[0].status, 'HADIR');
    assert.equal(typeof tabel.onRiwayat, 'function');
    assert.ok(!teksPohon(pohon).includes(BELUM_ADA));
    assert.ok(cariNama(pohon, 'Dropdown'));

    tabel.onRiwayat(tabel.daftar[0], null);
    cariNama(h.pohon(), 'DialogRiwayatPegawai').props.onKoreksi({ tanggal: HARI_INI, masuk: '', pulang: '' }, null);
    assert.equal(cariNama(h.pohon(), 'DialogKoreksi').props.presensiMulai, HARI_INI);
    // Lepas pengamat dulu: `bongkar` membuang kueri, dan pengamat yang dilepas sesudahnya memasang timer gc yatim.
    lepas();
    h.bongkar();
  });
});
