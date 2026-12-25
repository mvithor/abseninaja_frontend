// Sambungan layar dashboard kepala sekolah: panggilan data, kunci kueri, keadaan layar, dialog tindak lanjut, dan tidak ada
// panggilan per baris. Memakai QueryClient dan QueryObserver NYATA (bukan tiruan useQuery) dengan klien HTTP tiruan; komponen
// anak tidak dijalankan, prop yang diterimanya dibaca dan dipanggil.
import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import {
  cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon,
} from '../../../utils/ujiKomponen.js';
import { hariIniDiZona } from '../../../apps/agenda-akademik/aturanAgenda.js';
import {
  JALUR, kunciKepsek, kunciPerhatian, kunciPmb, kunciRingkasan, kunciRiwayat, kunciTren,
} from '../../../apps/kepala-sekolah/apiKepalaSekolah.js';
import { PESAN_BLOK_GALAT, PESAN_SEMESTER_BELUM_DIATUR } from '../../../apps/kepala-sekolah/aturanKepalaSekolah.js';

let m;
before(async () => {
  m = await muatModulUji(
    {
      ringkasan: 'src/views/dashboard/KepalaSekolah.jsx',
      kehadiran: 'src/views/apps/kepala-sekolah/KehadiranMuridPage.jsx',
      perhatian: 'src/views/apps/kepala-sekolah/MuridPerluPerhatianPage.jsx',
      rincian: 'src/apps/kepala-sekolah/perhatian/RincianMurid.jsx',
      pmb: 'src/views/apps/kepala-sekolah/PmbPage.jsx',
      kartuKp: 'src/apps/kepala-sekolah/desain/Kartu.jsx',
      bantuan: 'src/views/apps/kepala-sekolah/BantuanPage.jsx',
      dialog: 'src/apps/kepala-sekolah/DialogTindakLanjut.jsx',
      kunci: 'src/utils/hasilTidakPasti.js',
      tenggat: 'src/apps/kepala-sekolah/tenggat.js',
      kartu: 'src/apps/kepala-sekolah/komponen/KartuDashboard.jsx',
      muatUlang: 'src/components/berkas/muatUlangDaftar.js',
    },
    {
      tiruan: {
        '(^|/)axiosInstance(\\.js)?$': `export default {
          get: (...a) => globalThis.__klien.get(...a),
          post: (...a) => globalThis.__klien.post(...a),
        };`,
      },
    },
  );
});
after(() => { m.kunci.penyimpanKunciHasilTidakPasti.bersihkan(); m.tenggat.penyimpanTenggat.bersihkan(); });
beforeEach(() => { m.kunci.penyimpanKunciHasilTidakPasti.bersihkan(); m.tenggat.penyimpanTenggat.bersihkan(); });

// Panggilan ringkasan murid hanya untuk "N dari M murid"; hitungan jalur daftar dipisah supaya "satu panggilan" tetap berarti satu.
const tanpaRingkasan = (klien) => klien.panggilan.filter((p) => p.jalur !== JALUR.ringkasan);
const USER = 7;
const ZONA = 'Asia/Jakarta';
const HARI_INI = hariIniDiZona(ZONA);

// ---------------------------------------------------------------------------------------------
// Alat uji
// ---------------------------------------------------------------------------------------------

/** Klien HTTP tiruan: mencatat tiap panggilan; `peta` per jalur berisi jawaban, galat, atau fungsi (params) => jawaban. */
function buatKlien(peta = {}) {
  const panggilan = [];
  // Hitungan perlu perhatian (tanpa nama) dicatat terpisah, supaya "satu panggilan daftar" tetap berarti satu.
  const hitungan = [];
  const klien = {
    panggilan,
    hitungan,
    get: async (jalur, opsi) => {
      (jalur === JALUR.perhatianRingkasan ? hitungan : panggilan).push({ metode: 'get', jalur, params: opsi?.params, signal: opsi?.signal });
      const jawab = peta[jalur];
      const isi = await (typeof jawab === 'function' ? jawab(opsi?.params, opsi) : jawab);
      if (isi instanceof Error) throw isi;
      return isi ?? { data: { data: [], meta: {} } };
    },
    post: async (jalur, badan) => {
      panggilan.push({ metode: 'post', jalur, badan });
      const jawab = peta[`POST ${jalur}`];
      if (jawab instanceof Error) throw jawab;
      return jawab ?? { data: { data: { id: 1 }, meta: { kode_catatan: [] } } };
    },
    reset: () => { panggilan.length = 0; hitungan.length = 0; },
  };
  globalThis.__klien = klien;
  return klien;
}

const tunggu = async (klien) => {
  for (let i = 0; i < 400 && klien.isFetching() > 0; i += 1) await new Promise((r) => { setTimeout(r, 5); });
  await new Promise((r) => { setTimeout(r, 10); });
};

/** Render dangkal dengan QueryClient dan QueryObserver nyata. `jumlahKueri` = banyak useQuery per render. */
function pasang(komponen, props, {
  jumlahKueri = 1, search = '', userId = USER, bawaanKlien = {}, pengguna = {},
} = {}) {
  const klien = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity, ...bawaanKlien } } });
  const pengamat = [];
  const opsiMutasi = [];
  const kiriman = [];
  const navigasi = [];
  let urut = 0;
  let mengirim = false;
  globalThis.__uji = {
    queryClient: klien,
    state: { user: { userId, timezone_sekolah: ZONA, ...pengguna } },
    navigate: (...argumen) => navigasi.push(argumen),
    location: { pathname: '/', search },
    useQuery: (opsiAsli) => {
      // gcTime tak terbatas hanya di uji: pencatat gc 60 detik milik layar menahan proses uji sesudah selesai.
      // retry dimatikan di uji: jeda ulang (mis. Retry-After 90 detik) memakai pencatat waktu yang tidak ikut dibatalkan klien.
      // Kebijakan ulang (`ulangiMuat`, `jedaUlang`) diuji langsung di apiKepalaSekolah.test.js.
      const opsi = { ...opsiAsli, gcTime: Infinity, retry: false };
      const n = urut % jumlahKueri;
      urut += 1;
      if (!pengamat[n]) {
        pengamat[n] = new QueryObserver(klien, opsi);
        pengamat[n].subscribe(() => {});
      } else {
        pengamat[n].setOptions(opsi);
      }
      return pengamat[n].getCurrentResult();
    },
    useMutation: (opsi) => {
      opsiMutasi.push(opsi);
      return { mutate: (isi) => kiriman.push(isi), isPending: mengirim };
    },
  };
  const r = renderDangkal(komponen, props);
  return {
    klien,
    render: (propsBaru) => r.render(propsBaru),
    opsiMutasi,
    kiriman,
    navigasi,
    setMengirim: (nilai) => { mengirim = nilai; },
    bongkar: () => { r.bongkar(); pengamat.forEach((p) => p.destroy()); klien.clear(); },
  };
}

const jawab = (data, meta = {}) => ({
  data: {
    data, meta: { sumber: 'S', diperbarui_pada: '2026-12-17T01:05:00.000Z', zona: ZONA, cara_hitung: 'C', ...meta },
  },
});
const blok = (isi = {}) => ({
  sumber: 'Sumber blok', diperbarui_pada: '2026-12-17T01:05:00.000Z', cara_hitung: 'Cara blok', zona: ZONA, ...isi,
});
const ringkasanPenuh = (ubah = {}) => jawab({
  hari: blok({
    tanggal: HARI_INI, sifat: 'MASUK_KBM', label: 'Hari masuk', sumber: 'POLA_MINGGUAN',
  }),
  semester: blok({ semester: 'ganjil', tahun_ajaran: '2026/2027' }),
  pekan_efektif: blok({ nilai: 22 }),
  murid: blok({
    hadir: 2, hadir_termasuk_terlambat: 3, terlambat: 1, izin: 1, sakit: 1, alpa: 2, belum_absen: 1, murid_wajib: 8, belum_tercatat: 0,
  }),
  izin_menunggu: blok({ murid: 2, pegawai: 1 }),
  bk: blok({ terbuka: 1 }),
  pmb: blok({ status: 'tidak_aktif' }),
  ...ubah,
});
const kelasBanyak = (n) => Array.from({ length: n }, (_v, i) => ({
  kelas_id: i + 1, kelas: `K-${i + 1}`, tingkat_id: 1, tingkat: 'X', murid_wajib: 100, hadir: 100 - (n - i), sakit: 0, izin: 0,
  tanpa_keterangan: n - i, belum_tercatat: 0, murid_berjalan: 30,
}));
const murid = (i, ubah = {}) => ({
  siswa_id: 1000 + i,
  nama: `Murid ${i}`,
  kelas_id: 1,
  kelas: 'X-A',
  jumlah: 3,
  hari_sekolah: null,
  bulan: null,
  persen_alpa: null,
  status_tindak_lanjut: 'BELUM',
  tindak_lanjut_pada: null,
  ...ubah,
});
const galat = (status, data, headers) => Object.assign(new Error(`HTTP ${status}`), { response: { status, data, headers } });

const semuaKartu = (pohon) => cariSemua(pohon, (_el, n) => n === 'KartuDashboard');
const teksSemua = (pohon, nama = 'Typography') => cariSemua(pohon, (_el, n) => n === nama).map((el) => teksPohon(el));
const tombol = (pohon, teks) => cariSemua(pohon, (_el, n) => n === 'Button').find((el) => teksPohon(el) === teks);

// ---------------------------------------------------------------------------------------------
// Kontrol positif alat uji
// ---------------------------------------------------------------------------------------------

describe('kontrol positif alat uji', () => {
  it('pencatat panggilan menghitung panggilan per baris bila ada (halaman N+1 buatan terdeteksi)', async () => {
    const klien = buatKlien();
    const baris = Array.from({ length: 25 }, (_v, i) => i);
    // Halaman buruk buatan: satu panggilan per baris.
    await Promise.all(baris.map((i) => klien.get(JALUR.tindakLanjut(1000 + i))));
    assert.equal(klien.panggilan.length, 25);
  });

  it('invalidasi seluruh kunci pengguna menandai ringkasan usang (pemeriksaan "tidak ikut disegarkan" bermakna)', () => {
    const klien = new QueryClient();
    klien.setQueryData(kunciRingkasan(USER), { data: {} });
    klien.setQueryData(kunciPerhatian(USER, { jenis: 'beruntun' }), { data: [] });
    klien.invalidateQueries({ queryKey: kunciKepsek(USER), refetchType: 'none' });
    assert.equal(klien.getQueryState(kunciRingkasan(USER)).isInvalidated, true);
    klien.clear();
  });
});

// ---------------------------------------------------------------------------------------------
// Ringkasan
// ---------------------------------------------------------------------------------------------

describe('Ringkasan', () => {
  // Urutan useQuery halaman: ringkasan, tren, per kelas, tren 30 hari, hitungan, daftar nama, rekap pegawai, sesi.
  const KUERI = 8;
  const sesiContoh = {
    data: {
      data: [{ sesi_id: 's1', jam_mulai: '07:00', jam_selesai: '08:30', kelas: { id: 1, nama: 'K-1' }, mapel: { id: 1, nama: 'Matematika' }, status: 'belum_diisi' }],
      meta: { tanggal: HARI_INI, hari_ini: HARI_INI, zona: ZONA, jam_server: '11:30', keadaan: 'ada', jeda: [] },
    },
  };
  const siapkan = (peta = {}, opsi = {}) => {
    const klien = buatKlien({
      [JALUR.ringkasan]: ringkasanPenuh(),
      [JALUR.tren]: jawab([]),
      [JALUR.perKelas]: jawab(kelasBanyak(60), { sifat_hari: 'MASUK_KBM' }),
      [JALUR.perhatianRingkasan]: jawab({ total_murid: 4, per_jenis: { beruntun: 3, tinggi: 2, terlambat: 1 } }),
      '/api/v1/kepala-sekolah/sesi': sesiContoh,
      ...peta,
    });
    // Kueri sesi hanya jalan untuk akun pegawai bertoken.
    const token = `x.${btoa(JSON.stringify({ exp: 4_000_000_000 })).replace(/=+$/, '')}.y`;
    const layar = pasang(m.ringkasan.RingkasanKepalaSekolah, {}, {
      jumlahKueri: KUERI, ...opsi, pengguna: { role: 'pegawai', accessToken: token, ...opsi.pengguna },
    });
    return { klien, layar };
  };
  const prop = (layar, nama) => cariNama(layar.render(), nama).props;

  it('saat dibuka: ringkasan, tren 7 dan 30 hari, per kelas, hitungan, sesi; tanpa daftar nama dan tanpa panggilan per baris', async () => {
    const { klien, layar } = siapkan();
    await tunggu(layar.klien);
    layar.render();
    // Penanda hari berjalan datang dari meta ringkasan: tidak ada bacaan /bantuan di Ringkasan.
    assert.deepEqual(klien.panggilan.map((p) => p.jalur).sort(), ['/api/v1/kepala-sekolah/sesi', JALUR.perKelas, JALUR.ringkasan, JALUR.tren, JALUR.tren].sort());
    assert.equal(klien.hitungan.length, 1);
    assert.deepEqual(klien.panggilan.filter((p) => p.jalur === JALUR.tren).map((p) => p.params.hari).sort((a, b) => a - b), [7, 30]);
    assert.equal(prop(layar, 'KartuPerhatian').murid.jumlah, 3);
    assert.equal(prop(layar, 'KartuPerhatian').kelas.persen, 40);
    assert.equal(prop(layar, 'AngkaUtama').murid.persen, 37.5);
    for (const k of layar.klien.getQueryCache().getAll()) assert.equal(k.queryKey[1], USER, JSON.stringify(k.queryKey));
    assert.equal(prop(layar, 'KartuSesi').ringkas.total, 1);
    assert.equal(prop(layar, 'KartuKelas').kelas.pantau[0].alpa, 60);
    assert.equal(prop(layar, 'KartuKelas').kelas.donat.rendah, 45);
    assert.equal(prop(layar, 'AngkaUtama').pegawai, null);
    layar.bongkar();
  });

  it('kartu pegawai hilang, bukan galat, bila rekap ditolak 403 fitur presensi mati di tengah sesi', async () => {
    const mati = galat(403, { msg: 'Fitur Presensi Pegawai belum diaktifkan untuk sekolah ini.', kode: 'FITUR_TIDAK_AKTIF', fitur: 'presensi_pegawai' });
    const { klien, layar } = siapkan({ '/api/v1/kepala-sekolah/kehadiran-pegawai': mati }, { pengguna: { fiturAktif: ['presensi_pegawai'] } });
    try {
      await tunggu(layar.klien);
      assert.equal(klien.panggilan.filter((p) => p.jalur === '/api/v1/kepala-sekolah/kehadiran-pegawai').length, 1);
      assert.equal(prop(layar, 'AngkaUtama').pegawai, null);
    } finally {
      layar.bongkar();
    }
  });

  it('selisih "dari kemarin": hanya status sementara dan tidak diketahui yang menyembunyikan, tanpa /bantuan', async () => {
    const hasil = {};
    const hb = (status) => ({ tanggal: HARI_INI, status, jam_pulang: '15:00', zona: 'Asia/Jakarta' });
    for (const [nama, hariBerjalan] of [
      ['sementara', hb('sementara')], ['final', hb('final')], ['libur', hb('libur')], ['belum_diatur', hb('belum_diatur')],
      ['null', null], ['tidak ada', undefined],
    ]) {
      const ringkasan = ringkasanPenuh();
      ringkasan.data.meta = { ...ringkasan.data.meta };
      if (hariBerjalan === undefined) delete ringkasan.data.meta.hari_berjalan; else ringkasan.data.meta.hari_berjalan = hariBerjalan;
      const { klien, layar } = siapkan({ [JALUR.ringkasan]: ringkasan });
      await tunggu(layar.klien);
      layar.render();
      hasil[nama] = prop(layar, 'AngkaUtama').final;
      assert.equal(klien.panggilan.filter((p) => p.jalur === JALUR.bantuan).length, 0, nama);
      layar.bongkar();
    }
    assert.deepEqual(hasil, { sementara: false, final: true, libur: true, belum_diatur: true, null: false, 'tidak ada': false });
  });

  it('bantuan gagal tidak mempengaruhi selisih kartu murid (Ringkasan tidak bergantung pada /bantuan)', async () => {
    const ringkasan = ringkasanPenuh();
    ringkasan.data.meta = { ...ringkasan.data.meta, hari_berjalan: { tanggal: HARI_INI, status: 'final', jam_pulang: '15:00', zona: 'Asia/Jakarta' } };
    const { layar } = siapkan({ [JALUR.ringkasan]: ringkasan, [JALUR.bantuan]: galat(500, { msg: 'Gangguan.' }) });
    await tunggu(layar.klien);
    layar.render();
    assert.equal(prop(layar, 'AngkaUtama').final, true);
    layar.bongkar();
  });

  it('jendela hari dibaca dari meta.rentang.beruntun hitungan, lalu meta, bawaan 5', async () => {
    for (const [meta, harapan] of [[{ rentang: { beruntun: { jendela_hari_sekolah: 7 } } }, 7], [{ jendela_hari_sekolah: 6 }, 6], [{}, 5]]) {
      const { layar } = siapkan({ [JALUR.perhatianRingkasan]: jawab({ per_jenis: { beruntun: 1 } }, meta) });
      await tunggu(layar.klien);
      assert.equal(prop(layar, 'KartuPerhatian').jendela, harapan);
      layar.bongkar();
    }
  });

  it('Muat ulang: penanda "hari ini menunggu" tidak tertinggal; daftar nama hanya diminta lagi bila butirnya terbuka', async () => {
    for (const terbuka of [true, false]) {
      let menunggu = true;
      const tanda = () => ({ jenis: 'beruntun', ...(menunggu ? { hari_ini_menunggu: true } : {}) });
      const { klien, layar } = siapkan({
        [JALUR.perhatianRingkasan]: () => jawab({ per_jenis: { beruntun: 1 } }, tanda()),
        [JALUR.perhatian]: () => jawab([murid(1)], tanda()),
      });
      try {
        await tunggu(layar.klien);
        if (terbuka) {
          prop(layar, 'KartuPerhatian').onBuka();
          layar.render();
          await tunggu(layar.klien);
        }
        assert.equal(prop(layar, 'KartuPerhatian').menunggu, true);
        // Jam pulang lewat, lalu Muat ulang.
        menunggu = false;
        klien.reset();
        cariSemua(layar.render(), (el) => el.props?.['aria-label'] === 'Muat ulang')[0].props.onClick();
        await tunggu(layar.klien);
        assert.equal(prop(layar, 'KartuPerhatian').menunggu, false, `butir ${terbuka ? 'terbuka' : 'tertutup'}`);
        assert.equal(klien.panggilan.filter((p) => p.jalur === JALUR.perhatian).length, terbuka ? 1 : 0);
      } finally {
        layar.bongkar();
      }
    }
  });

  it('daftar absen beruntun baru diminta saat butirnya dibuka', async () => {
    const { klien, layar } = siapkan();
    await tunggu(layar.klien);
    klien.reset();
    prop(layar, 'KartuPerhatian').onBuka();
    layar.render();
    await tunggu(layar.klien);
    assert.deepEqual(klien.panggilan.map((p) => [p.jalur, p.params.jenis]), [[JALUR.perhatian, 'beruntun']]);
    // Butir ditutup lagi: tidak ada lagi yang memegang daftar bernama, jadi gcTime 0 membuangnya (alat uji ini memaksa
    // gcTime tak hingga, sehingga yang diperiksa pengamatnya).
    const bernama = () => layar.klien.getQueryCache().getAll().filter((q) => q.queryKey[2] === 'perlu-perhatian' && q.state.data);
    assert.deepEqual(bernama().map((q) => q.getObserversCount()), [1]);
    prop(layar, 'KartuPerhatian').onBuka();
    layar.render();
    await tunggu(layar.klien);
    assert.deepEqual(bernama().map((q) => q.getObserversCount()), [0]);
    layar.bongkar();
  });

  it('sesi: penyegaran gagal terlihat; 403 dan 404 membuang rincian dan menutup panel', async () => {
    let status = null;
    const { layar } = siapkan({ '/api/v1/kepala-sekolah/sesi': () => (status ? galat(status, { msg: 'x' }) : sesiContoh) });
    await tunggu(layar.klien);
    prop(layar, 'KartuSesi').onBuka('s1');
    assert.equal(prop(layar, 'PanelRincian').sesiId, 's1');
    const rincian = ['kepala-sekolah', USER, 'sesi', undefined, 'rincian', HARI_INI, 's1'];
    status = 500;
    await layar.klien.refetchQueries({ queryKey: ['kepala-sekolah', USER, 'sesi'] });
    await tunggu(layar.klien);
    const gagal = prop(layar, 'KartuSesi');
    assert.ok(gagal.galat);
    assert.equal(gagal.ringkas.total, 1);
    assert.equal(prop(layar, 'PanelRincian').sesiId, 's1');
    status = 403;
    layar.klien.setQueryData(rincian, { rincian: {} });
    await layar.klien.refetchQueries({ queryKey: ['kepala-sekolah', USER, 'sesi', undefined, 'daftar'] });
    await tunggu(layar.klien);
    layar.render();
    assert.equal(cariNama(layar.render(), 'PanelRincian'), null);
    assert.equal(layar.klien.getQueryData(rincian), undefined);
    layar.bongkar();
  });

  it('blok galat: hanya angka itu; ringkasan gagal: pesan server dan sisanya tetap terisi', async () => {
    const a = siapkan({ [JALUR.ringkasan]: ringkasanPenuh({ bk: blok({ status: 'galat' }) }) });
    await tunggu(a.layar.klien);
    assert.ok(prop(a.layar, 'KartuBk').galat);
    assert.equal(prop(a.layar, 'KartuPmb').galat, '');
    assert.equal(prop(a.layar, 'AngkaUtama').izin.galat, '');
    a.layar.bongkar();
    const b = siapkan({ [JALUR.ringkasan]: galat(400, { msg: 'Masukan tidak sah.', kode: 'MASUKAN_TIDAK_SAH' }) });
    await tunggu(b.layar.klien);
    assert.equal(prop(b.layar, 'GalatKp').pesan, 'Masukan tidak sah.');
    assert.equal(prop(b.layar, 'KartuSesi').ringkas.total, 1);
    b.layar.bongkar();
  });

  it('penyegaran gagal: hasil lama tetap tampil dan dinyatakan sebagai hasil tersimpan', async () => {
    let gagal = false;
    const titik = [{ tanggal: HARI_INI, sifat_hari: 'MASUK_KBM', hadir: 10, sakit: 0, izin: 0, alpa: 1, total: 11 }];
    const { layar } = siapkan({ [JALUR.tren]: () => (gagal ? galat(500, { msg: 'Gangguan.' }) : jawab(titik)) });
    await tunggu(layar.klien);
    gagal = true;
    await layar.klien.refetchQueries({ queryKey: kunciTren(USER, 7) });
    await tunggu(layar.klien);
    const tren = prop(layar, 'KartuTren');
    assert.equal(tren.galat, 'Gangguan.');
    assert.equal(tren.tren.batang.length, 1);
    layar.bongkar();
  });

  it('hari libur: tanpa bilangan murid dan tanpa butir kelas', async () => {
    const libur = ringkasanPenuh({ hari: blok({ tanggal: HARI_INI, sifat: 'LIBUR', label: 'Libur nasional' }) });
    const { layar } = siapkan({ [JALUR.ringkasan]: libur, [JALUR.perKelas]: jawab(kelasBanyak(3), { sifat_hari: 'LIBUR' }) });
    await tunggu(layar.klien);
    assert.deepEqual(prop(layar, 'AngkaUtama').murid, { keadaan: 'libur' });
    assert.equal(prop(layar, 'KartuPerhatian').kelas, null);
    assert.equal(prop(layar, 'KartuKelas').libur, true);
    layar.bongkar();
  });

  it('403 menuju halaman terlarang; tidak ada panggilan sebelum id pengguna diketahui', async () => {
    const { layar } = siapkan({ [JALUR.ringkasan]: galat(403, { kode: 'AKSES_DITOLAK' }) });
    await tunggu(layar.klien);
    layar.render();
    assert.deepEqual(layar.navigasi.at(-1), ['/forbidden', { replace: true }]);
    layar.bongkar();
  });

  it('judul dan deskripsi mengikuti bentuk pendidikan', async () => {
    const { layar } = siapkan({}, { pengguna: { bentukPendidikan: 'MA' } });
    await tunggu(layar.klien);
    const halaman = prop(layar, 'HalamanKepsek');
    assert.deepEqual([halaman.judul, halaman.keterangan], ['Ringkasan Kepala Madrasah', 'Ringkasan sekolah untuk kepala madrasah']);
    assert.equal(prop(layar, 'KartuPerhatian').jabatan, 'Kepala madrasah');
    layar.bongkar();
  });
});

// ---------------------------------------------------------------------------------------------
// Kehadiran Murid
// ---------------------------------------------------------------------------------------------

describe('Kehadiran Murid', () => {
  const titik = [{ tanggal: HARI_INI, sifat_hari: 'MASUK_KBM', hadir: 10, sakit: 0, izin: 0, alpa: 1, total: 11 }];
  const siapkan = (peta = {}) => {
    const klien = buatKlien({
      [JALUR.tren]: jawab(titik),
      [JALUR.perKelas]: jawab(kelasBanyak(40), { sifat_hari: 'MASUK_KBM', tanggal: HARI_INI }),
      [JALUR.ringkasan]: ringkasanPenuh(),
      ...peta,
    });
    const layar = pasang(m.kehadiran.KehadiranMuridPage, {}, { jumlahKueri: 3 });
    return { klien, layar };
  };
  const prop = (layar, nama) => cariNama(layar.render(), nama).props;
  const sel = (layar) => cariSemua(layar.render(), (el) => el.type === 'td').map((el) => teksPohon(el));
  const teks = (layar) => cariSemua(layar.render(), (el) => ['p', 'span', 'b'].includes(el.type)).map((el) => teksPohon(el)).join(' | ');

  it('awal: tren 7 hari dan per kelas hari ini, dua panggilan walau 40 kelas; 10 kelas terendah dulu', async () => {
    const { klien, layar } = siapkan();
    await tunggu(layar.klien);
    assert.equal(sel(layar).length, 70);
    assert.deepEqual(sel(layar).filter((_v, i) => i % 7 === 0).slice(0, 3), ['K-1', 'K-2', 'K-3']);
    assert.match(teks(layar), /Menampilkan 10 dari 40 kelas\. Hadir sudah termasuk terlambat\./);
    assert.equal(prop(layar, 'RingkasanMurid').jumlah.wajib, 4000);
    assert.equal(klien.panggilan.length, 3, 'tren, per kelas, dan ringkasan (semester dan pekan untuk subjudul)');
    assert.deepEqual(klien.panggilan.find((p) => p.jalur === JALUR.tren).params, { hari: 7 });
    assert.deepEqual(klien.panggilan.find((p) => p.jalur === JALUR.perKelas).params, { tanggal: HARI_INI });
    layar.bongkar();
  });

  it('rancangan: subjudul semester dan pekan, kendali tanggal satu kotak, urut tanpa keterangan terbanyak', async () => {
    const { layar } = siapkan();
    await tunggu(layar.klien);
    assert.match(teks(layar), /Semester Ganjil 2026\/2027/);
    assert.match(teks(layar), /Pekan efektif ke-22/);
    assert.equal(prop(layar, 'NavigasiTanggal').satuKotak, true);
    assert.equal(prop(layar, 'RingkasanMurid').urut, 'alpa');
    assert.match(prop(layar, 'Kartu').sub, /Diurutkan dari tanpa keterangan terbanyak\./);
    layar.bongkar();
  });

  it('urutan baris menurut tanpa keterangan terbanyak, bukan persen terendah; sama banyak: persen terendah dulu', async () => {
    const kelas = (id, nama, hadir, sakit, tanpa) => ({
      kelas_id: id, kelas: nama, tingkat_id: 1, tingkat: 'X', murid_wajib: 100, hadir, sakit, izin: 0, tanpa_keterangan: tanpa, belum_tercatat: 0,
    });
    // K-B persen paling rendah (80) tetapi tanpa keterangannya paling sedikit; K-A dan K-C sama-sama 5 tanpa keterangan.
    const { layar } = siapkan({
      [JALUR.perKelas]: jawab([kelas(1, 'K-A', 95, 0, 5), kelas(2, 'K-B', 80, 18, 2), kelas(3, 'K-C', 90, 5, 5)], { sifat_hari: 'MASUK_KBM', tanggal: HARI_INI }),
    });
    await tunggu(layar.klien);
    assert.deepEqual(sel(layar).filter((_v, i) => i % 7 === 0), ['K-C', 'K-A', 'K-B']);
    layar.bongkar();
  });

  it('30 hari memanggil tren sekali; tanggal sah (kalender atau batang) memanggil per kelas saja', async () => {
    const { klien, layar } = siapkan();
    await tunggu(layar.klien);
    klien.reset();
    prop(layar, 'KartuTren').onHari(30);
    layar.render();
    await tunggu(layar.klien);
    assert.deepEqual(klien.panggilan.map((p) => [p.jalur, p.params]), [[JALUR.tren, { hari: 30 }]]);
    klien.reset();
    prop(layar, 'NavigasiTanggal').onUbah('2026-11-20');
    layar.render();
    await tunggu(layar.klien);
    assert.deepEqual(klien.panggilan.map((p) => [p.jalur, p.params]), [[JALUR.perKelas, { tanggal: '2026-11-20' }]]);
    assert.equal(prop(layar, 'KartuTren').dipilih, '2026-11-20');
    layar.bongkar();
  });

  it('tanggal sesudah hari ini atau di luar rentang tidak pernah dikirim', async () => {
    const { klien, layar } = siapkan();
    await tunggu(layar.klien);
    klien.reset();
    for (const tanggal of ['2101-01-01', '1999-12-31', '2099-01-01']) {
      prop(layar, 'NavigasiTanggal').onUbah(tanggal);
      layar.render();
    }
    await tunggu(layar.klien);
    assert.equal(klien.panggilan.length, 0);
    assert.equal(prop(layar, 'NavigasiTanggal').tanggal, HARI_INI);
    layar.bongkar();
  });

  it('libur: "Hari libur", bukan tabel nol; tanpa angka: roster dan catatan baku', async () => {
    const a = siapkan({ [JALUR.perKelas]: jawab(kelasBanyak(3), { sifat_hari: 'LIBUR' }) });
    await tunggu(a.layar.klien);
    assert.equal(sel(a.layar).length, 0);
    assert.match(teks(a.layar), /Hari libur/);
    a.layar.bongkar();
    const b = siapkan({ [JALUR.perKelas]: jawab(kelasBanyak(3).map((k) => ({ kelas_id: k.kelas_id, kelas: k.kelas, alpa: null, tercatat: null })), { sifat_hari: 'MASUK_NON_KBM' }) });
    await tunggu(b.layar.klien);
    assert.equal(sel(b.layar).length, 21);
    assert.doesNotMatch(teks(b.layar), /Hari libur/);
    assert.match(teks(b.layar), /Belum ada data kehadiran untuk tanggal ini\./);
    b.layar.bongkar();
  });

  it('galat server tampil dengan msg-nya; "Coba lagi" memuat ulang hanya per kelas; 403 ke halaman terlarang', async () => {
    const { klien, layar } = siapkan({ [JALUR.perKelas]: galat(400, { msg: 'Tanggal tidak boleh sesudah hari ini.', kode: 'MASUKAN_TIDAK_SAH' }) });
    await tunggu(layar.klien);
    const kartu = prop(layar, 'Kartu');
    assert.equal(kartu.galat, 'Tanggal tidak boleh sesudah hari ini.');
    assert.equal(kartu.adaData, false);
    klien.reset();
    kartu.onUlang();
    await tunggu(layar.klien);
    assert.deepEqual(klien.panggilan.map((p) => p.jalur), [JALUR.perKelas]);
    layar.bongkar();
    const b = siapkan({ [JALUR.tren]: galat(403, { kode: 'AKSES_DITOLAK' }) });
    await tunggu(b.layar.klien);
    b.layar.render();
    assert.deepEqual(b.layar.navigasi.at(-1), ['/forbidden', { replace: true }]);
    b.layar.bongkar();
  });

  it('penyegaran gagal: tabel lama tetap tampil sebagai hasil tersimpan', async () => {
    let gagal = false;
    const { layar } = siapkan({ [JALUR.perKelas]: () => (gagal ? galat(500, { msg: 'Gangguan.' }) : jawab(kelasBanyak(2), { sifat_hari: 'MASUK_KBM' })) });
    await tunggu(layar.klien);
    gagal = true;
    await layar.klien.refetchQueries({ queryKey: ['kepala-sekolah', USER, 'per-kelas'] });
    await tunggu(layar.klien);
    const kartu = prop(layar, 'Kartu');
    assert.deepEqual([kartu.galat, kartu.adaData], ['Gangguan.', true]);
    assert.equal(sel(layar).length, 14);
    layar.bongkar();
  });
});

// ---------------------------------------------------------------------------------------------
// Murid Perlu Perhatian
// ---------------------------------------------------------------------------------------------

describe('Murid Perlu Perhatian', () => {
  const duaPuluhLima = () => jawab(Array.from({ length: 25 }, (_v, i) => murid(i)), {
    jenis: 'beruntun', halaman: 1, limit: 25, ada_halaman_berikutnya: true,
  });
  const siapkan = (peta = {}, opsi = {}) => {
    const klien = buatKlien({ [JALUR.perhatian]: duaPuluhLima, ...peta });
    const layar = pasang(m.perhatian.MuridPerluPerhatianPage, {}, { jumlahKueri: 3, ...opsi });
    return { klien, layar };
  };

  it('satu panggilan: jenis beruntun, limit 25, halaman 1, walau 25 baris; tidak ada panggilan per murid', async () => {
    const { klien, layar } = siapkan();
    await tunggu(layar.klien);
    layar.render();
    assert.equal(tanpaRingkasan(klien).length, 1);
    assert.deepEqual(tanpaRingkasan(klien)[0].params, { jenis: 'beruntun', limit: 25, halaman: 1 });
    assert.ok(tanpaRingkasan(klien).every((p) => !p.jalur.includes('tindak-lanjut')));
    layar.bongkar();
  });

  it('"N dari M murid" tidak tampil bila M kurang dari N atau blok murid galat (jangan "9 dari 8")', async () => {
    for (const murid of [blok({ murid_wajib: 8 }), blok({ status: 'galat', murid_terdaftar: 50 }), blok({ murid_terdaftar: 0 })]) {
      const { layar } = siapkan({
        [JALUR.perhatianRingkasan]: jawab({ total_murid: 9, per_jenis: { beruntun: 25 } }),
        [JALUR.ringkasan]: ringkasanPenuh({ murid }),
      });
      await tunggu(layar.klien);
      assert.equal(cariNama(layar.render(), 'RingkasanHitungan').props.totalMurid, null);
      layar.bongkar();
    }
  });

  it('rancangan: kartu besar "N dari M murid", kartu hasil tanpa judul sendiri, "Cara menghitung", kaki 10 dari N murid', async () => {
    const { layar } = siapkan({
      [JALUR.perhatianRingkasan]: jawab({ total_murid: 9, per_jenis: { beruntun: 25 } }),
      [JALUR.ringkasan]: ringkasanPenuh({ murid: blok({ murid_terdaftar: 20, murid_wajib: 18 }) }),
    });
    await tunggu(layar.klien);
    const pohon = layar.render();
    assert.equal(cariNama(pohon, 'RingkasanHitungan').props.totalMurid, 20);
    assert.equal(cariNama(pohon, 'KartuDashboard').props.tanpaKepala, true);
    assert.ok(cariNama(pohon, 'CaraMenghitung'));
    const kaki = cariNama(pohon, 'KakiDaftar').props;
    assert.deepEqual([kaki.tampil.length, kaki.jumlah, kaki.satuan], [10, 25, 'murid']);
    assert.equal(cariSemua(pohon, (e) => e.props?.className === 'ph-r').length, 10);
    layar.bongkar();
  });

  it('hitungan dimuat satu kali tanpa rentang, mengisi ringkasan, sisi, dan angka tab; gagal dinyatakan', async () => {
    const { klien, layar } = siapkan({ [JALUR.perhatianRingkasan]: jawab({ total_murid: 9, per_jenis: { beruntun: 3 }, tindak_lanjut: { BELUM: 5 } }) });
    await tunggu(layar.klien);
    assert.deepEqual(klien.hitungan.map((p) => p.params), [undefined]);
    assert.equal(cariNama(layar.render(), 'RingkasanHitungan').props.hitungan.total, 9);
    assert.ok(cariNama(layar.render(), 'SisiPerhatian'));
    assert.match(teksPohon(cariSemua(layar.render(), (el) => el.props?.value === 'beruntun' && el.props?.label)[0].props.label), /3$/);
    layar.bongkar();
    const b = siapkan({ [JALUR.perhatianRingkasan]: galat(500, { msg: 'Gangguan.' }) });
    await tunggu(b.layar.klien);
    assert.equal(cariNama(b.layar.render(), 'RingkasanHitungan'), null);
    assert.ok(cariSemua(b.layar.render(), (el) => el.props?.severity === 'warning').length > 0);
    b.layar.bongkar();
  });

  it('parameter halaman tanpa nama: ?jenis= memilih tab awal; nilai asing menjadi beruntun', async () => {
    const { klien, layar } = siapkan({}, { search: '?jenis=tinggi' });
    await tunggu(layar.klien);
    assert.equal(tanpaRingkasan(klien)[0].params.jenis, 'tinggi');
    layar.bongkar();
    const { klien: k2, layar: l2 } = siapkan({}, { search: '?jenis=peringkat' });
    await tunggu(l2.klien);
    assert.equal(tanpaRingkasan(k2)[0].params.jenis, 'beruntun');
    l2.bongkar();
  });

  it('pindah tab: tepat satu panggilan baru dengan jenis itu dan halaman 1', async () => {
    const { klien, layar } = siapkan();
    await tunggu(layar.klien);
    klien.reset();
    cariNama(layar.render(), 'Tabs').props.onChange({}, 'terlambat');
    layar.render();
    await tunggu(layar.klien);
    assert.deepEqual(tanpaRingkasan(klien).map((p) => p.params), [{ jenis: 'terlambat', limit: 25, halaman: 1 }]);
    layar.bongkar();
  });

  it('K7: lima tab berurutan dengan angka dari per_jenis; tab tugas dan nilai memuat daftarnya lazy, satu panggilan', async () => {
    const { klien, layar } = siapkan({
      [JALUR.perhatianRingkasan]: jawab({ total_murid: 9, per_jenis: {
        beruntun: 3, tinggi: 2, terlambat: 0, tugas: 7, nilai: 4,
      } }),
    });
    await tunggu(layar.klien);
    const tab = cariSemua(layar.render(), (el) => el.props?.value && el.props?.label && el.props?.id?.startsWith('tab-perhatian-'));
    assert.deepEqual(tab.map((t) => t.props.value), ['beruntun', 'tinggi', 'terlambat', 'tugas', 'nilai']);
    assert.deepEqual(tab.map((t) => teksPohon(t.props.label)), [
      'Sering tanpa keterangan 3', 'Absen tinggi 2', 'Terlambat berulang 0', 'Tugas tidak dikumpulkan 7', 'Nilai di bawah KKTP 4',
    ]);
    assert.equal(tanpaRingkasan(klien).length, 1);
    for (const jenis of ['tugas', 'nilai']) {
      klien.reset();
      cariNama(layar.render(), 'Tabs').props.onChange({}, jenis);
      layar.render();
      await tunggu(layar.klien);
      assert.deepEqual(tanpaRingkasan(klien).map((p) => p.params), [{ jenis, limit: 25, halaman: 1 }]);
    }
    layar.bongkar();
  });

  it('K7: baris daftar tugas menampilkan data nyata; chip "Memenuhi batas" mengikuti memenuhi_batas; tanpa permintaan tambahan per baris', async () => {
    const dengan = murid(1, {
      jumlah: 3,
      tugas: { jatuh_tempo: 3, tidak_dikumpulkan: 2, persen: 66.66666666666667, per_mapel: [] },
      nilai: { jumlah_mapel_dinilai: 2, di_bawah_kktp: 0, mapel: [] },
      memenuhi_batas: { tanpa_keterangan: false, tugas: true, nilai: false },
    });
    const tanpa = murid(2, { jumlah: 3, tugas: null, nilai: null, memenuhi_batas: { tanpa_keterangan: false, tugas: false, nilai: false } });
    const { klien, layar } = siapkan({ [JALUR.perhatian]: jawab([dengan, tanpa], { jenis: 'tugas', halaman: 1, ada_halaman_berikutnya: false }) }, { search: '?jenis=tugas' });
    await tunggu(layar.klien);
    const baris = cariSemua(layar.render(), (el) => el.props?.className === 'ph-r');
    assert.equal(baris.length, 2);
    const teks = baris.map((b) => teksPohon(cariSemua(b, (el) => el.props?.className === 'ph-ev')[0]));
    assert.match(teks[0], /Tugas tidak dikumpulkan2 dari 3 tugas67% dari tugas jatuh tempoMemenuhi batas/);
    assert.match(teks[0], /Nilai di bawah KKTP0 dari 2 mapelSemua mapel mencapai KKTP/);
    assert.equal((teks[0].match(/Memenuhi batas/g) ?? []).length, 1);
    assert.match(teks[1], /Tugas tidak dikumpulkan-Belum ada tugas/);
    assert.match(teks[1], /Nilai di bawah KKTP-Belum ada penilaian/);
    assert.equal((teks[1].match(/Memenuhi batas/g) ?? []).length, 0);
    assert.equal(tanpaRingkasan(klien).length, 1);
    layar.bongkar();
  });

  it('K7: deskripsi tab memakai meta.ambang dari server', async () => {
    const { layar } = siapkan({
      [JALUR.perhatian]: jawab([murid(1)], {
        jenis: 'tugas', halaman: 1, ada_halaman_berikutnya: false, ambang: { tugas_tidak_dikumpulkan_min: 4 },
      }),
    }, { search: '?jenis=tugas' });
    await tunggu(layar.klien);
    const uraian = cariSemua(layar.render(), (el) => el.props?.className === 'kx-sb ph-def').map((el) => teksPohon(el));
    assert.deepEqual(uraian, ['4 tugas atau lebih tidak dikumpulkan dari tugas yang jatuh tempo dalam periode.']);
    layar.bongkar();
  });

  it('paginasi: Berikutnya hanya bila server memberi ada_halaman_berikutnya, satu halaman per panggilan', async () => {
    const { klien, layar } = siapkan();
    await tunggu(layar.klien);
    const berikutnya = tombol(layar.render(), 'Berikutnya');
    assert.equal(berikutnya.props.disabled, false);
    assert.equal(tombol(layar.render(), 'Sebelumnya').props.disabled, true);
    klien.reset();
    berikutnya.props.onClick();
    layar.render();
    await tunggu(layar.klien);
    assert.deepEqual(tanpaRingkasan(klien).map((p) => p.params.halaman), [2]);
    layar.bongkar();
  });

  it('halaman tunggal tanpa halaman berikutnya: tidak ada tombol paginasi', async () => {
    const { layar } = siapkan({ [JALUR.perhatian]: jawab([murid(1)], { jenis: 'beruntun', halaman: 1, ada_halaman_berikutnya: false }) });
    await tunggu(layar.klien);
    assert.equal(tombol(layar.render(), 'Berikutnya'), undefined);
    layar.bongkar();
  });

  it('rentang: separuh tidak dikirim; keduanya sah dikirim berpasangan; lebih dari 400 hari ditolak', async () => {
    const { klien, layar } = siapkan();
    await tunggu(layar.klien);
    klien.reset();
    const isi = (nama, ymd) => {
      const [t, b, h] = ymd.split('-').map(Number);
      cariSemua(layar.render(), (el, n) => n === 'PemilihTanggal' && el.props.name === nama)[0].props.onChange(new Date(t, b - 1, h));
    };
    isi('dari', '2026-12-01');
    assert.equal(tombol(layar.render(), 'Terapkan').props.disabled, true);
    assert.equal(tanpaRingkasan(klien).length, 0);
    isi('sampai', '2026-12-10');
    const terapkan = tombol(layar.render(), 'Terapkan');
    assert.equal(terapkan.props.disabled, false);
    terapkan.props.onClick();
    layar.render();
    await tunggu(layar.klien);
    assert.deepEqual(tanpaRingkasan(klien).map((p) => p.params), [{
      jenis: 'beruntun', limit: 25, halaman: 1, dari: '2026-12-01', sampai: '2026-12-10',
    }]);
    // Rentang terlalu panjang.
    isi('dari', '2025-01-01');
    assert.equal(tombol(layar.render(), 'Terapkan').props.disabled, true);
    layar.bongkar();
  });

  it('daftar kosong menampilkan teks baku', async () => {
    const { layar } = siapkan({ [JALUR.perhatian]: jawab([], { jenis: 'beruntun', halaman: 1, ada_halaman_berikutnya: false }) });
    await tunggu(layar.klien);
    assert.ok(cariSemua(layar.render(), (el) => el.type === 'b').some((el) => /Tidak ada murid pada daftar ini/.test(teksPohon(el))));
    layar.bongkar();
  });

  it('503 audit: msg server dan "Coba lagi nanti.", tidak diulang otomatis; "Coba lagi" memuat ulang hanya daftar', async () => {
    const { klien, layar } = siapkan({
      [JALUR.perhatian]: galat(503, { msg: 'Audit akses sementara tidak tersedia.', kode: 'AUDIT_DASHBOARD_TIDAK_TERSEDIA' }),
    });
    await tunggu(layar.klien);
    const kartu = semuaKartu(layar.render())[0];
    assert.equal(kartu.props.galat, 'Audit akses sementara tidak tersedia. Coba lagi nanti.');
    assert.equal(tanpaRingkasan(klien).length, 1);
    klien.reset();
    kartu.props.onUlang();
    await tunggu(layar.klien);
    assert.equal(tanpaRingkasan(klien).length, 1);
    layar.bongkar();
  });

  it('catatan privasi tampil dan tidak ada tombol ekspor atau peringkat', async () => {
    const { layar } = siapkan();
    await tunggu(layar.klien);
    const pohon = layar.render();
    const teksElemen = cariSemua(pohon, (el) => typeof el.type === 'string').map((el) => teksPohon(el));
    assert.ok(teksElemen.includes('Isi kasus BK tidak ditampilkan di sini. Hanya hitungan.'));
    const semua = [...teksSemua(pohon, 'Button'), ...teksElemen].join(' ');
    assert.doesNotMatch(semua, /ekspor|unduh|download|peringkat/i);
    layar.bongkar();
  });

  const pemicuPalsu = () => ({
    isConnected: true, tagName: 'BUTTON', fokus: 0, focus() { this.fokus += 1; }, closest: () => null,
  });

  it('membuka murid mengisi dialog; fokus kembali ke pemicu sesudah dialog ditutup tanpa simpan (jalur gagal)', async () => {
    const { layar } = siapkan();
    await tunggu(layar.klien);
    let pohon = layar.render();
    const buka = cariSemua(pohon, (_el, n) => n === 'TombolBuka')[0];
    const pemicu = pemicuPalsu();
    buka.props.onBuka(buka.props.baris, pemicu);
    pohon = layar.render();
    const dialog = cariNama(pohon, 'DialogTindakLanjut').props;
    assert.equal(dialog.buka, true);
    assert.equal(dialog.murid.siswaId, 1000);
    assert.equal(dialog.userId, USER);
    dialog.onTutup();
    pohon = layar.render();
    assert.equal(cariNama(pohon, 'DialogTindakLanjut').props.buka, false);
    cariNama(pohon, 'DialogTindakLanjut').props.onSelesaiTutup();
    assert.equal(pemicu.fokus, 1);
    layar.bongkar();
  });

  it('simpan berhasil menutup dialog, menampilkan konfirmasi, lalu fokus kembali ke pemicu', async () => {
    const { layar } = siapkan();
    await tunggu(layar.klien);
    let pohon = layar.render();
    const buka = cariSemua(pohon, (_el, n) => n === 'TombolBuka')[0];
    const pemicu = pemicuPalsu();
    buka.props.onBuka(buka.props.baris, pemicu);
    pohon = layar.render();
    cariNama(pohon, 'DialogTindakLanjut').props.onBerhasil('Tindak lanjut disimpan.');
    pohon = layar.render();
    assert.equal(cariNama(pohon, 'DialogTindakLanjut').props.buka, false);
    assert.equal(teksPohon(cariNama(pohon, 'Alert')), 'Tindak lanjut disimpan.');
    cariNama(pohon, 'DialogTindakLanjut').props.onSelesaiTutup();
    assert.equal(pemicu.fokus, 1);
    layar.bongkar();
  });
});

// ---------------------------------------------------------------------------------------------
// Dialog Tindak Lanjut
// ---------------------------------------------------------------------------------------------

describe('Dialog Tindak Lanjut', () => {
  const muridDialog = { siswaId: 4021, nama: 'Murid Uji', kelas: 'X-A' };
  const riwayatServer = (ubah = {}) => jawab(
    [{
      id: 2, status: 'DITERUSKAN_BK', catatan: 'HUBUNGI_WALI', created_at: '2026-12-16T05:00:00.000Z',
    }],
    {
      halaman: 1,
      limit: 10,
      ada_halaman_berikutnya: false,
      kode_catatan: ['HUBUNGI_WALI', 'KUNJUNGAN_RUMAH', 'PANTAU_LANJUT', 'SELESAI_TANPA_TINDAKAN'],
      ...ubah,
    },
  );
  const siapkan = (props = {}, peta = {}) => {
    const klien = buatKlien({ [JALUR.tindakLanjut(4021)]: riwayatServer(), ...peta });
    const callback = { tutup: 0, berhasil: [], selesai: 0 };
    const layar = pasang(m.dialog.default, {
      userId: USER,
      buka: true,
      murid: muridDialog,
      onTutup: () => { callback.tutup += 1; },
      onBerhasil: (pesan) => callback.berhasil.push(pesan),
      onSelesaiTutup: () => { callback.selesai += 1; },
      ...props,
    });
    return { klien, layar, callback };
  };
  const isiField = (layar, label) => cariSemua(layar.render(), (_el, n) => n === 'TextField').find((el) => el.props.label === label);
  const pilih = (layar, label, nilai) => { isiField(layar, label).props.onChange({ target: { value: nilai } }); };
  const formulir = (layar) => cariSemua(layar.render(), (el) => typeof el.props.onSubmit === 'function')[0];
  const kirimForm = (layar) => formulir(layar).props.onSubmit({ preventDefault() {} });
  const tombolSimpan = (layar) => cariSemua(layar.render(), (el, n) => n === 'Button' && el.props.type === 'submit')[0];
  const lingkunganSesi = () => ({ sesiKunci: m.kunci.penyimpanKunciHasilTidakPasti.sesi() });
  const opsiOption = (field) => cariSemua(field.props.children, (_el, n) => n === 'MenuItem');

  it('riwayat murid itu dimuat SATU kali (halaman 1) selagi dialog dibuka; tanpa murid tidak ada panggilan', async () => {
    const { klien, layar } = siapkan();
    await tunggu(layar.klien);
    layar.render();
    assert.equal(klien.panggilan.length, 1);
    assert.equal(klien.panggilan[0].jalur, JALUR.tindakLanjut(4021));
    assert.deepEqual(klien.panggilan[0].params, { limit: 10, halaman: 1 });
    layar.bongkar();

    const tutup = siapkan({ buka: false, murid: null });
    await tunggu(tutup.layar.klien);
    assert.equal(tutup.klien.panggilan.length, 0);
    tutup.layar.bongkar();
  });

  it('catatan hanya pilihan baku dari meta.kode_catatan; tidak ada isian teks bebas', async () => {
    const { layar } = siapkan();
    await tunggu(layar.klien);
    const pohon = layar.render();
    const catatan = isiField(layar, 'Catatan');
    assert.deepEqual(opsiOption(catatan).map((el) => el.props.value), ['', 'HUBUNGI_WALI', 'KUNJUNGAN_RUMAH', 'PANTAU_LANJUT', 'SELESAI_TANPA_TINDAKAN']);
    assert.deepEqual(opsiOption(catatan).map((el) => teksPohon(el)), ['Tanpa catatan', 'Hubungi wali', 'Kunjungan rumah', 'Pantau lanjut', 'Selesai tanpa tindakan']);
    assert.equal(cariSemua(pohon, (el) => el.props.multiline === true).length, 0);
    // Semua isian adalah pilihan (select), bukan teks.
    cariSemua(pohon, (_el, n) => n === 'TextField').forEach((el) => assert.equal(el.props.select, true));
    layar.bongkar();
  });

  it('kode catatan tak dikenal dari server tampil sebagai kodenya', async () => {
    const { layar } = siapkan({}, { [JALUR.tindakLanjut(4021)]: riwayatServer({ kode_catatan: ['KODE_BARU'] }) });
    await tunggu(layar.klien);
    layar.render();
    assert.deepEqual(opsiOption(isiField(layar, 'Catatan')).map((el) => teksPohon(el)), ['Tanpa catatan', 'KODE_BARU']);
    layar.bongkar();
  });

  it('tanpa daftar kode dari server, tidak ada pilihan catatan', async () => {
    const { layar } = siapkan({}, { [JALUR.tindakLanjut(4021)]: riwayatServer({ kode_catatan: undefined }) });
    await tunggu(layar.klien);
    layar.render();
    assert.equal(isiField(layar, 'Catatan').props.disabled, true);
    layar.bongkar();
  });

  it('status dengan empat label baku', async () => {
    const { layar } = siapkan();
    await tunggu(layar.klien);
    layar.render();
    assert.deepEqual(
      opsiOption(isiField(layar, 'Status tindak lanjut')).map((el) => teksPohon(el)),
      ['Pilih status', 'Belum ditindaklanjuti', 'Diteruskan ke wali kelas', 'Diteruskan ke BK', 'Selesai'],
    );
    layar.bongkar();
  });

  it('tombol simpan nonaktif sampai status dipilih; catatan kosong tidak dikirim', async () => {
    const { klien, layar } = siapkan();
    await tunggu(layar.klien);
    layar.render();
    assert.equal(tombolSimpan(layar).props.disabled, true);
    kirimForm(layar);
    assert.equal(layar.kiriman.length, 0);
    pilih(layar, 'Status tindak lanjut', 'DITERUSKAN_WALI_KELAS');
    assert.equal(tombolSimpan(layar).props.disabled, false);
    kirimForm(layar);
    assert.equal(layar.kiriman.length, 1);
    assert.deepEqual(layar.kiriman[0], { badan: { status: 'DITERUSKAN_WALI_KELAS' } });
    klien.reset();
    const hasil = await layar.opsiMutasi.at(-1).mutationFn(layar.kiriman[0]);
    assert.equal(hasil.data.id, 1);
    assert.deepEqual(
      klien.panggilan.map((p) => [p.metode, p.jalur, p.badan]),
      [['post', JALUR.tindakLanjut(4021), { status: 'DITERUSKAN_WALI_KELAS' }]],
    );
    layar.bongkar();
  });

  it('dengan catatan baku: badan memuat status dan kode catatan', async () => {
    const { layar } = siapkan();
    await tunggu(layar.klien);
    layar.render();
    pilih(layar, 'Status tindak lanjut', 'DITERUSKAN_BK');
    pilih(layar, 'Catatan', 'KUNJUNGAN_RUMAH');
    kirimForm(layar);
    assert.deepEqual(layar.kiriman[0], { badan: { status: 'DITERUSKAN_BK', catatan: 'KUNJUNGAN_RUMAH' } });
    layar.bongkar();
  });

  it('tidak terkirim dua kali: kirim kedua sebelum jawaban diabaikan dan tombol terkunci saat mengirim', async () => {
    const { layar } = siapkan();
    await tunggu(layar.klien);
    layar.render();
    pilih(layar, 'Status tindak lanjut', 'SELESAI');
    kirimForm(layar);
    kirimForm(layar);
    assert.equal(layar.kiriman.length, 1);
    layar.setMengirim(true);
    assert.equal(tombolSimpan(layar).props.disabled, true);
    layar.bongkar();
  });

  it('berhasil: hanya riwayat murid itu dan daftar perlu perhatian disegarkan, bukan seluruh dashboard', async () => {
    const { layar, callback } = siapkan();
    await tunggu(layar.klien);
    const { klien } = layar;
    klien.setQueryData(kunciRingkasan(USER), { data: {} });
    klien.setQueryData(kunciTren(USER, 7), { data: [] });
    klien.setQueryData(kunciPerhatian(USER, { jenis: 'beruntun' }), { data: [] });
    klien.setQueryData(kunciPerhatian(USER, { jenis: 'tinggi', halaman: 2 }), { data: [] });
    klien.setQueryData(kunciRiwayat(USER, 9999, 1), { data: [] });
    layar.render();
    pilih(layar, 'Status tindak lanjut', 'SELESAI');
    kirimForm(layar);
    await layar.opsiMutasi.at(-1).onSuccess({ data: { id: 5 }, meta: {} }, layar.kiriman[0], lingkunganSesi());
    const usang = (kunci) => klien.getQueryState(kunci).isInvalidated;
    assert.equal(usang(kunciRiwayat(USER, 4021, 1)), true);
    assert.equal(usang(kunciPerhatian(USER, { jenis: 'beruntun' })), true);
    assert.equal(usang(kunciPerhatian(USER, { jenis: 'tinggi', halaman: 2 })), true);
    assert.equal(usang(kunciRingkasan(USER)), false);
    assert.equal(usang(kunciTren(USER, 7)), false);
    assert.equal(usang(kunciRiwayat(USER, 9999, 1)), false);
    assert.deepEqual(callback.berhasil, ['Tindak lanjut disimpan.']);
    layar.bongkar();
  });

  it('503 DASHBOARD_SIBUK: msg server tampil, tombol terkunci sesuai Retry-After, bukan hasil belum pasti', async () => {
    const { klien, layar } = siapkan({}, { 'POST /api/v1/kepala-sekolah/murid/4021/tindak-lanjut': galat(503, { msg: 'Sistem sedang sibuk, coba lagi sebentar.', kode: 'DASHBOARD_SIBUK' }, { 'retry-after': '3' }) });
    await tunggu(layar.klien);
    layar.render();
    pilih(layar, 'Status tindak lanjut', 'SELESAI');
    kirimForm(layar);
    const opsi = layar.opsiMutasi.at(-1);
    await opsi.mutationFn(layar.kiriman[0]).catch((err) => opsi.onError(err, layar.kiriman[0], lingkunganSesi()));
    const pohon = layar.render();
    assert.equal(klien.panggilan.filter((p) => p.metode === 'post').length, 1);
    assert.ok(teksSemua(pohon, 'Alert').includes('Sistem sedang sibuk, coba lagi sebentar.'));
    assert.ok(teksSemua(pohon).some((t) => /^Coba lagi dalam [23] detik\.$/.test(t)));
    assert.equal(tombolSimpan(layar).props.disabled, true);
    assert.equal(m.kunci.penyimpanKunciHasilTidakPasti.ambil('kepala-sekolah-tindak-lanjut:7:4021'), null);
    layar.bongkar();
  });

  it('503 audit, 422 catatan tidak baku, dan 409 murid tidak aktif: pesan server tampil', async () => {
    const kasus = [
      [galat(503, { msg: 'Audit akses sementara tidak tersedia.', kode: 'AUDIT_DASHBOARD_TIDAK_TERSEDIA' }), 'Audit akses sementara tidak tersedia. Coba lagi nanti.'],
      [galat(422, { msg: 'Catatan harus salah satu kode baku.', kode: 'CATATAN_TIDAK_BAKU' }), 'Catatan harus salah satu kode baku.'],
      [galat(409, { msg: 'Murid sudah tidak aktif.', kode: 'SISWA_TIDAK_AKTIF' }), 'Murid sudah tidak aktif.'],
    ];
    for (const [err, pesan] of kasus) {
      const { layar } = siapkan();
      await tunggu(layar.klien);
      layar.render();
      pilih(layar, 'Status tindak lanjut', 'SELESAI');
      kirimForm(layar);
      layar.opsiMutasi.at(-1).onError(err, layar.kiriman[0], lingkunganSesi());
      assert.ok(teksSemua(layar.render(), 'Alert').includes(pesan), pesan);
      layar.bongkar();
    }
  });

  it('putus jaringan: hasil belum pasti, kirim ulang dikunci sampai riwayat dimuat ulang', async () => {
    const { layar } = siapkan();
    await tunggu(layar.klien);
    layar.render();
    pilih(layar, 'Status tindak lanjut', 'SELESAI');
    kirimForm(layar);
    layar.opsiMutasi.at(-1).onError(new Error('Network Error'), layar.kiriman[0], lingkunganSesi());
    const panel = cariNama(layar.render(), 'PanelHasilTidakPasti');
    assert.ok(panel.props.entri);
    assert.match(panel.props.entri.pesan, /mungkin sudah tersimpan/);
    const sebelum = layar.kiriman.length;
    layar.opsiMutasi.at(-1).onSettled();
    kirimForm(layar);
    assert.equal(layar.kiriman.length, sebelum);
    // `Select` MUI tidak ikut nonaktif oleh fieldset: dikunci sendiri, dan tidak dapat dibuka.
    for (const label of ['Status tindak lanjut', 'Catatan']) {
      assert.equal(isiField(layar, label).props.disabled, true, label);
      isiField(layar, label).props.slotProps.select.onOpen();
      assert.equal(isiField(layar, label).props.slotProps.select.open, false, label);
    }
    layar.bongkar();
  });

  it('daftar yang sedang terbuka tertutup saat formulir terkunci', async () => {
    const { layar } = siapkan();
    await tunggu(layar.klien);
    layar.render();
    pilih(layar, 'Status tindak lanjut', 'SELESAI');
    kirimForm(layar);
    isiField(layar, 'Status tindak lanjut').props.slotProps.select.onOpen();
    assert.equal(isiField(layar, 'Status tindak lanjut').props.slotProps.select.open, true);
    layar.opsiMutasi.at(-1).onError(new Error('Network Error'), layar.kiriman[0], lingkunganSesi());
    assert.equal(isiField(layar, 'Status tindak lanjut').props.slotProps.select.open, false);
    layar.bongkar();
  });

  it('jawaban yang tiba sesudah pergantian akun diabaikan', async () => {
    const { layar, callback } = siapkan();
    await tunggu(layar.klien);
    layar.render();
    pilih(layar, 'Status tindak lanjut', 'SELESAI');
    kirimForm(layar);
    const sesiLama = lingkunganSesi();
    m.kunci.penyimpanKunciHasilTidakPasti.bersihkan();
    await layar.opsiMutasi.at(-1).onSuccess({ data: { id: 1 }, meta: {} }, layar.kiriman[0], sesiLama);
    assert.deepEqual(callback.berhasil, []);
    layar.bongkar();
  });

  it('riwayat memakai paginasi dengan ada_halaman_berikutnya dan tidak memuat semua halaman', async () => {
    const { klien, layar } = siapkan({}, { [JALUR.tindakLanjut(4021)]: riwayatServer({ ada_halaman_berikutnya: true }) });
    await tunggu(layar.klien);
    const berikutnya = tombol(layar.render(), 'Berikutnya');
    assert.equal(berikutnya.props.disabled, false);
    klien.reset();
    berikutnya.props.onClick();
    layar.render();
    await tunggu(layar.klien);
    assert.deepEqual(klien.panggilan.map((p) => p.params), [{ limit: 10, halaman: 2 }]);
    layar.bongkar();
  });
});

// ---------------------------------------------------------------------------------------------
// PMB dan Bantuan
// ---------------------------------------------------------------------------------------------

describe('PMB', () => {
  it('satu panggilan; tanpa periode aktif menampilkan keadaan kosong baku', async () => {
    const klien = buatKlien({ [JALUR.pmb]: jawab(null, { status: 'tidak_aktif' }) });
    const layar = pasang(m.pmb.PmbPage, {}, { jumlahKueri: 1 });
    await tunggu(layar.klien);
    const pohon = layar.render();
    assert.equal(klien.panggilan.length, 1);
    assert.ok(teksSemua(pohon).includes('Tidak ada periode PMB yang sedang berlaku'));
    layar.bongkar();
  });

  it('periode aktif: kartu gelombang, dokumen, perlu perhatian, dan pendaftar per hari dari satu panggilan', async () => {
    const klien = buatKlien({
      [JALUR.pmb]: jawab({
        periode: { id: 'p', nama: 'PMB 2027' },
        total_pendaftar: 12,
        gelombang: [
          { id: 'g1', nama: 'Gelombang 1', total_pendaftar: 8, tanggal_mulai: '2027-01-04', tanggal_selesai: '2027-02-28', status: 'berjalan', kuota: 10, kuota_sumber: 'gelombang' },
          { id: 'g2', nama: 'Gelombang 2', total_pendaftar: 0, tanggal_mulai: null, tanggal_selesai: null, status: 'akan_datang', kuota: null, kuota_sumber: null },
        ],
        dokumen: [{ jenis: 'PAS_FOTO', label: 'Pas foto', wajib_untuk: 'semua', menunggu: 1, disetujui: 3, perlu_perbaikan: 0, belum_diunggah: 0 }],
        perlu_perhatian: { berkas_menunggu_lama: 1, perlu_perbaikan_belum_diunggah_ulang: 0, tertua_menunggu_pada: null, ambang_hari: 3 },
        pendaftar_per_hari: [{ tanggal: '2027-01-24', jumlah: 1 }, { tanggal: '2027-01-25', jumlah: 2 }],
        baru_hari_ini: 2,
      }),
    });
    const layar = pasang(m.pmb.PmbPage, {}, { jumlahKueri: 1 });
    await tunggu(layar.klien);
    const pohon = layar.render();
    assert.equal(klien.panggilan.length, 1);
    assert.deepEqual(cariSemua(pohon, (_el, n) => n === 'KartuGelombang').map((el) => el.props.g.nama), ['Gelombang 1', 'Gelombang 2']);
    assert.equal(cariSemua(pohon, (_el, n) => n === 'KelengkapanDokumen')[0].props.dokumen[0].label, 'Pas foto');
    assert.equal(cariSemua(pohon, (_el, n) => n === 'PerluPerhatianPmb')[0].props.butir.length, 2);
    assert.equal(cariSemua(pohon, (_el, n) => n === 'PendaftarPerHari')[0].props.harian.titik.length, 2);
    assert.doesNotMatch(teksPohon(pohon), /Ingatkan/);
    layar.bongkar();
  });

  it('503 DASHBOARD_SIBUK: Coba lagi terkunci selama Retry-After, tidak mengirim permintaan lagi, dan tidak mengunci penulisan', async () => {
    const klien = buatKlien({ [JALUR.pmb]: galat(503, { kode: 'DASHBOARD_SIBUK', msg: 'Sistem sedang sibuk.' }, { 'retry-after': '30' }) });
    const layar = pasang(m.pmb.PmbPage, {}, { jumlahKueri: 1 });
    await tunggu(layar.klien);
    const kartu = cariSemua(layar.render(), (_el, n) => n === 'Kartu')[0];
    assert.ok(kartu.props.ulangDikunci > 0 && kartu.props.ulangDikunci <= 30, `sisa ${kartu.props.ulangDikunci}`);
    assert.equal(klien.panggilan.length, 1);
    // Klik manual (refetch) selama tenggat tidak sampai ke server.
    await layar.klien.refetchQueries({ queryKey: kunciPmb(USER) });
    await tunggu(layar.klien);
    assert.equal(klien.panggilan.length, 1);
    assert.equal(m.tenggat.penyimpanTenggat.sisaDetik(m.tenggat.CAKUPAN.tulis), 0);
    layar.bongkar();
  });

  it('tombol Coba lagi pada kartu galat: mati selama tenggat dan memberi hitung mundur; hidup tanpa tenggat', () => {
    const buat = (ulangDikunci) => {
      const l = renderDangkal(m.kartuKp.GalatKp, { judul: 'PMB belum bisa dimuat', pesan: 'Sibuk.', onUlang: () => {}, ulangDikunci });
      const tombolUlang = cariSemua(l.render(), (el) => el.type === 'button')[0];
      l.bongkar();
      return tombolUlang;
    };
    const mati = buat(12);
    assert.equal(mati.props.disabled, true);
    assert.match(teksPohon(mati), /Coba lagi dalam 12 detik/);
    const hidup = buat(0);
    assert.equal(Boolean(hidup.props.disabled), false);
    assert.equal(teksPohon(hidup), 'Coba lagi');
  });

  it('server tanpa kunci baru: hanya kartu gelombang, tanpa kartu dokumen dan pendaftar per hari', async () => {
    buatKlien({ [JALUR.pmb]: jawab({ periode: { id: 'p', nama: 'PMB 2027' }, gelombang: [{ id: 'g1', nama: 'Gelombang 1', total_pendaftar: 8 }] }) });
    const layar = pasang(m.pmb.PmbPage, {}, { jumlahKueri: 1 });
    await tunggu(layar.klien);
    const pohon = layar.render();
    assert.equal(cariSemua(pohon, (_el, n) => n === 'KartuGelombang').length, 1);
    assert.equal(cariSemua(pohon, (_el, n) => n === 'KelengkapanDokumen').length, 0);
    assert.equal(cariSemua(pohon, (_el, n) => n === 'PendaftarPerHari').length, 0);
    layar.bongkar();
  });
});

const TEKS_BANTUAN = {
  versi: 'v1',
  kelompok: [
    {
      kunci: 'angka', judul: 'Arti setiap angka', deskripsi: 'Apa arti tiap angka.',
      butir: [
        { kunci: 'status-hari', judul: 'Status hari', arti: 'Hari masuk atau libur.', rumus: 'Kalender sekolah', sumber: 'Kalender', catatan: null },
        { kunci: 'murid-hadir', judul: 'Murid hadir', arti: 'Murid yang hadir hari ini.', rumus: null, sumber: null, catatan: null },
      ],
    },
    { kunci: 'definisi', judul: 'Definisi singkat', deskripsi: 'Istilah.', butir: [{ kunci: 'hari-sekolah', judul: 'Hari sekolah', arti: 'Hari menurut kalender.' }] },
  ],
  angka: { ambang_terlambat_hari: 3 },
};

describe('Bantuan', () => {
  it('satu GET /bantuan; teks dari server tanpa teks bawaan web dan tanpa panggilan ke ringkasan', async () => {
    const klien = buatKlien({ [JALUR.bantuan]: jawab(TEKS_BANTUAN) });
    const layar = pasang(m.bantuan.BantuanPage, {}, { jumlahKueri: 1 });
    await tunggu(layar.klien);
    const pohon = layar.render();
    assert.deepEqual(klien.panggilan.map((p) => p.jalur), [JALUR.bantuan]);
    assert.deepEqual(cariSemua(pohon, (_el, n) => n === 'KelompokBantuan')[0].props.kelompok.map((k) => k.kunci), ['angka', 'definisi']);
    assert.deepEqual(cariSemua(pohon, (_el, n) => n === 'DaftarIsiBantuan')[0].props.kelompok.map((k) => k.kunci), ['angka', 'definisi']);
    assert.doesNotMatch(teksPohon(pohon), /Lorem|Belum dimuat|Peringkat kinerja administrasi guru/);
    layar.bongkar();
  });

  it('kotak cari menyaring judul dan arti di klien tanpa permintaan baru', async () => {
    const klien = buatKlien({ [JALUR.bantuan]: jawab(TEKS_BANTUAN) });
    const layar = pasang(m.bantuan.BantuanPage, {}, { jumlahKueri: 1 });
    await tunggu(layar.klien);
    const kotak = cariSemua(layar.render(), (el) => el.type === 'input')[0];
    kotak.props.onChange({ target: { value: 'libur' } });
    const pohon = layar.render();
    const kelompok = cariSemua(pohon, (_el, n) => n === 'KelompokBantuan')[0].props;
    assert.deepEqual(kelompok.kelompok.map((k) => [k.kunci, k.butir.map((b) => b.kunci)]), [['angka', ['status-hari']]]);
    assert.equal(kelompok.kata, 'libur');
    assert.equal(klien.panggilan.length, 1);
    layar.bongkar();
  });

  it('tanpa kecocokan: keadaan kosong dengan kata yang dicari dan tombol hapus pencarian', async () => {
    buatKlien({ [JALUR.bantuan]: jawab(TEKS_BANTUAN) });
    const layar = pasang(m.bantuan.BantuanPage, {}, { jumlahKueri: 1 });
    await tunggu(layar.klien);
    cariSemua(layar.render(), (el) => el.type === 'input')[0].props.onChange({ target: { value: 'zzz' } });
    const pohon = layar.render();
    assert.match(teksPohon(pohon), /Tidak ada yang cocok dengan "zzz"/);
    const hapus = cariSemua(pohon, (el) => el.type === 'button').find((b) => teksPohon(b) === 'Hapus pencarian');
    hapus.props.onClick();
    assert.equal(cariSemua(layar.render(), (_el, n) => n === 'KelompokBantuan')[0].props.kelompok.length, 2);
    layar.bongkar();
  });

  it('keterangan pembaruan dari meta server', async () => {
    buatKlien({ [JALUR.bantuan]: jawab(TEKS_BANTUAN, { diperbarui_pada: '2027-01-25T04:30:00.000Z' }) });
    const layar = pasang(m.bantuan.BantuanPage, {}, { jumlahKueri: 1 });
    await tunggu(layar.klien);
    assert.match(teksPohon(layar.render()), /Diperbarui 25 Januari 2027, 11\.30 WIB/);
    layar.bongkar();
  });

  it('gagal memuat: galat dengan Coba lagi, bukan teks contoh', async () => {
    buatKlien({ [JALUR.bantuan]: galat(500, { msg: 'Gangguan.' }) });
    const layar = pasang(m.bantuan.BantuanPage, {}, { jumlahKueri: 1 });
    await tunggu(layar.klien);
    const pohon = layar.render();
    assert.equal(cariSemua(pohon, (_el, n) => n === 'GalatKp').length, 1);
    assert.equal(cariSemua(pohon, (_el, n) => n === 'KelompokBantuan').length, 0);
    layar.bongkar();
  });

  it('cache pengguna lain tidak terbaca', async () => {
    buatKlien({ [JALUR.bantuan]: jawab(TEKS_BANTUAN) });
    const layar = pasang(m.bantuan.BantuanPage, {}, { jumlahKueri: 1 });
    layar.klien.setQueryData(['kepala-sekolah', 99, 'bantuan'], { data: { kelompok: [{ kunci: 'angka', judul: 'Rahasia akun lain', butir: [{ kunci: 'a', judul: 'A', arti: 'x' }] }] }, meta: {} });
    await tunggu(layar.klien);
    assert.doesNotMatch(JSON.stringify(cariSemua(layar.render(), (_el, n) => n === 'KelompokBantuan')[0].props.kelompok), /Rahasia akun lain/);
    layar.bongkar();
  });
});

// ---------------------------------------------------------------------------------------------
// Perbaikan hasil tinjauan Codex
// ---------------------------------------------------------------------------------------------

const lingkunganSesi = () => ({ sesiKunci: m.kunci.penyimpanKunciHasilTidakPasti.sesi() });
const ENDPOINT_RIWAYAT = JALUR.tindakLanjut(4021);
const ENDPOINT_POST = `POST ${ENDPOINT_RIWAYAT}`;
const muridUji = { siswaId: 4021, nama: 'Murid Uji', kelas: 'X-A' };
const riwayatHalaman = (halaman, ubah = {}) => jawab(
  [{ id: 100 - halaman, status: 'SELESAI', catatan: null, created_at: '2026-12-16T05:00:00.000Z' }],
  {
    halaman, limit: 10, ada_halaman_berikutnya: true, kode_catatan: ['HUBUNGI_WALI'], ...ubah,
  },
);
const dialogProps = (callback = {}, ubah = {}) => ({
  userId: USER, buka: true, murid: muridUji, onTutup: () => {}, onBerhasil: (p) => callback.berhasil?.push(p), onSelesaiTutup: () => {}, ...ubah,
});
const medan = (layar, label) => cariSemua(layar.render(), (_el, n) => n === 'TextField').find((el) => el.props.label === label);
const pilihMedan = (layar, label, nilai) => medan(layar, label).props.onChange({ target: { value: nilai } });
const kirimFormulir = (layar) => cariSemua(layar.render(), (el) => typeof el.props.onSubmit === 'function')[0].props.onSubmit({ preventDefault() {} });
const simpanTombol = (layar) => cariSemua(layar.render(), (el, n) => n === 'Button' && el.props.type === 'submit')[0];
const paramGet = (klien) => klien.panggilan.filter((p) => p.metode === 'get').map((p) => p.params.halaman);

describe('pemulihan sesudah hasil simpan belum pasti (temuan 2)', () => {
  /** Riwayat sedang di halaman 2, lalu POST putus jaringan. */
  async function skenario(peta = {}) {
    let putaran = 0;
    const klien = buatKlien({
      [ENDPOINT_RIWAYAT]: (params) => riwayatHalaman(params.halaman, { ada_halaman_berikutnya: params.halaman < 3 }),
      [ENDPOINT_POST]: new Error('Network Error'),
      ...peta,
    });
    const layar = pasang(m.dialog.default, dialogProps());
    await tunggu(layar.klien);
    tombol(layar.render(), 'Berikutnya').props.onClick();
    layar.render();
    await tunggu(layar.klien);
    putaran += 1;
    pilihMedan(layar, 'Status tindak lanjut', 'SELESAI');
    kirimFormulir(layar);
    const opsi = layar.opsiMutasi.at(-1);
    await opsi.mutationFn(layar.kiriman[0]).catch((err) => opsi.onError(err, layar.kiriman[0], lingkunganSesi()));
    layar.render();
    return { klien, layar, putaran };
  }

  it('kontrol positif: pemuat ulang kueri aktif yang lama HANYA membaca halaman 2 (alasan temuan ini)', async () => {
    const { klien, layar } = await skenario();
    klien.reset();
    await m.muatUlang.muatUlangKueriAktif(layar.klien, [['kepala-sekolah', USER, 'riwayat', 4021]]).catch(() => {});
    assert.deepEqual(paramGet(klien), [2]);
    layar.bongkar();
  });

  it('pemulihan memuat halaman 1 murid yang sama dengan limit yang sama, lalu layar berpindah ke halaman 1', async () => {
    const { klien, layar } = await skenario();
    const panel = cariNama(layar.render(), 'PanelHasilTidakPasti');
    assert.ok(panel.props.entri, 'kunci terpasang');
    klien.reset();
    await panel.props.onMuatUlang();
    const get = klien.panggilan.filter((p) => p.metode === 'get');
    assert.ok(get.some((p) => p.jalur === ENDPOINT_RIWAYAT && p.params.halaman === 1 && p.params.limit === 10));
    assert.ok(get.every((p) => p.jalur === ENDPOINT_RIWAYAT));
    // Kunci terbuka dan halaman 1 yang tampil.
    const pohon = layar.render();
    assert.equal(cariNama(pohon, 'PanelHasilTidakPasti').props.entri, null);
    await tunggu(layar.klien);
    layar.render();
    assert.ok(layar.klien.getQueryData(kunciRiwayat(USER, 4021, 1)));
    assert.equal(tombol(layar.render(), 'Sebelumnya').props.disabled, true);
    assert.equal(simpanTombol(layar).props.disabled, false);
    layar.bongkar();
  });

  it('bila halaman 1 gagal dimuat, kunci tetap terpasang dan Simpan tetap tertutup', async () => {
    let gagal = false;
    const { klien, layar } = await skenario({
      [ENDPOINT_RIWAYAT]: (params) => {
        if (params.halaman === 1 && gagal) return galat(500, { msg: 'Internal Server Error' });
        return riwayatHalaman(params.halaman, { ada_halaman_berikutnya: true });
      },
    });
    const panel = cariNama(layar.render(), 'PanelHasilTidakPasti');
    gagal = true;
    await panel.props.onMuatUlang();
    let pohon = layar.render();
    const entri = cariNama(pohon, 'PanelHasilTidakPasti').props.entri;
    assert.ok(entri, 'kunci tidak boleh terbuka');
    assert.ok(entri.galatMuatUlang);
    assert.equal(simpanTombol(layar).props.disabled, true);
    // Percobaan ulang yang berhasil membuka kunci.
    gagal = false;
    layar.klien.clear();
    klien.reset();
    await cariNama(pohon, 'PanelHasilTidakPasti').props.onMuatUlang();
    pohon = layar.render();
    assert.equal(cariNama(pohon, 'PanelHasilTidakPasti').props.entri, null);
    layar.bongkar();
  });

  it('Simpan tidak bisa dipakai selama kunci terpasang walau halaman sudah berpindah', async () => {
    const { layar } = await skenario();
    const sebelum = layar.kiriman.length;
    layar.opsiMutasi.at(-1).onSettled();
    kirimFormulir(layar);
    assert.equal(layar.kiriman.length, sebelum);
    layar.bongkar();
  });
});

describe('Retry-After bertahan lintas murid dan layar (temuan 3)', () => {
  it('DASHBOARD_SIBUK pada satu murid menahan murid lain dan dialog baru, dan tidak hilang saat pindah murid', async () => {
    const klien = buatKlien({
      [ENDPOINT_RIWAYAT]: riwayatHalaman(1),
      [ENDPOINT_POST]: galat(503, { msg: 'Sibuk.', kode: 'DASHBOARD_SIBUK' }, { 'retry-after': '90' }),
      [JALUR.tindakLanjut(5000)]: riwayatHalaman(1),
    });
    const layar = pasang(m.dialog.default, dialogProps());
    await tunggu(layar.klien);
    pilihMedan(layar, 'Status tindak lanjut', 'SELESAI');
    kirimFormulir(layar);
    const opsi = layar.opsiMutasi.at(-1);
    await opsi.mutationFn(layar.kiriman[0]).catch((err) => opsi.onError(err, layar.kiriman[0], lingkunganSesi()));
    let pohon = layar.render();
    assert.ok(teksSemua(pohon).some((t) => /^Coba lagi dalam (89|90) detik\.$/.test(t)), 'hitung mundur 90 detik, tidak dipotong 60');
    assert.equal(simpanTombol(layar).props.disabled, true);
    // Pindah ke murid lain pada instans dialog yang sama: tenggat tidak hilang.
    layar.render(dialogProps({}, { murid: { siswaId: 5000, nama: 'Murid Lain', kelas: 'X-B' } }));
    pilihMedan(layar, 'Status tindak lanjut', 'SELESAI');
    assert.equal(simpanTombol(layar).props.disabled, true);
    assert.ok(teksSemua(layar.render(), 'Typography').some((t) => /Coba lagi dalam/.test(t)));
    layar.bongkar();
    // Dialog baru sesudah layar berganti (instans baru) juga tertahan.
    const baru = pasang(m.dialog.default, dialogProps({}, { murid: { siswaId: 5000, nama: 'Murid Lain', kelas: 'X-B' } }));
    await tunggu(baru.klien);
    baru.render();
    pilihMedan(baru, 'Status tindak lanjut', 'SELESAI');
    assert.equal(simpanTombol(baru).props.disabled, true);
    assert.equal(baru.kiriman.length, 0);
    baru.bongkar();
    assert.equal(klien.panggilan.filter((p) => p.metode === 'post').length, 1);
  });

  it('429 pada POST menahan POST berikutnya dan pembacaan, dengan tenggat yang sama', async () => {
    const klien = buatKlien({
      [ENDPOINT_RIWAYAT]: riwayatHalaman(1),
      [ENDPOINT_POST]: galat(429, {}, { 'retry-after': 'Thu, 17 Dec 2099 01:00:00 GMT' }),
    });
    const layar = pasang(m.dialog.default, dialogProps());
    await tunggu(layar.klien);
    pilihMedan(layar, 'Status tindak lanjut', 'SELESAI');
    kirimFormulir(layar);
    const opsi = layar.opsiMutasi.at(-1);
    await opsi.mutationFn(layar.kiriman[0]).catch((err) => opsi.onError(err, layar.kiriman[0], lingkunganSesi()));
    layar.render();
    // Tanggal HTTP jauh di depan dibatasi satu jam, bukan jatuh ke bawaan 2 detik.
    assert.ok(m.tenggat.penyimpanTenggat.sisaDetik('semua') > 3000);
    assert.equal(simpanTombol(layar).props.disabled, true);
    // Pembacaan lain (riwayat halaman 2) ditolak tanpa menyentuh server.
    klien.reset();
    const berikutnya = tombol(layar.render(), 'Berikutnya');
    berikutnya.props.onClick();
    layar.render();
    await tunggu(layar.klien);
    assert.equal(klien.panggilan.length, 0);
    layar.bongkar();
  });

  it('sesudah keluar atau ganti akun, tenggat lama tidak berlaku', async () => {
    buatKlien({ [ENDPOINT_RIWAYAT]: riwayatHalaman(1) });
    m.tenggat.penyimpanTenggat.catat('tulis', 600);
    const layar = pasang(m.dialog.default, dialogProps());
    await tunggu(layar.klien);
    layar.render();
    pilihMedan(layar, 'Status tindak lanjut', 'SELESAI');
    assert.equal(simpanTombol(layar).props.disabled, true);
    m.kunci.penyimpanKunciHasilTidakPasti.bersihkan();
    assert.equal(simpanTombol(layar).props.disabled, false);
    layar.bongkar();
  });
});

describe('penolakan akses dan riwayat pada dialog (temuan 4)', () => {
  it('403 pada GET riwayat mengarah ke halaman terlarang', async () => {
    buatKlien({ [ENDPOINT_RIWAYAT]: galat(403, { kode: 'AKSES_DITOLAK' }) });
    const layar = pasang(m.dialog.default, dialogProps());
    await tunggu(layar.klien);
    layar.render();
    assert.deepEqual(layar.navigasi.at(-1), ['/forbidden', { replace: true }]);
    layar.bongkar();
  });

  it('403 pada POST mengarah ke halaman terlarang', async () => {
    buatKlien({ [ENDPOINT_RIWAYAT]: riwayatHalaman(1), [ENDPOINT_POST]: galat(403, { kode: 'AKSES_DITOLAK' }) });
    const layar = pasang(m.dialog.default, dialogProps());
    await tunggu(layar.klien);
    layar.render();
    pilihMedan(layar, 'Status tindak lanjut', 'SELESAI');
    kirimFormulir(layar);
    assert.equal(layar.navigasi.length, 0);
    const opsi = layar.opsiMutasi.at(-1);
    await opsi.mutationFn(layar.kiriman[0]).catch((err) => opsi.onError(err, layar.kiriman[0], lingkunganSesi()));
    layar.render();
    assert.deepEqual(layar.navigasi.at(-1), ['/forbidden', { replace: true }]);
    layar.bongkar();
  });

  it('riwayat lama dikosongkan saat penyegaran gagal karena audit atau akses ditolak', async () => {
    let putaran = 0;
    buatKlien({
      [ENDPOINT_RIWAYAT]: () => {
        putaran += 1;
        return putaran === 1 ? riwayatHalaman(1) : galat(503, { msg: 'Audit akses sementara tidak tersedia.', kode: 'AUDIT_DASHBOARD_TIDAK_TERSEDIA' });
      },
    });
    const layar = pasang(m.dialog.default, dialogProps());
    await tunggu(layar.klien);
    let pohon = layar.render();
    assert.equal(cariSemua(pohon, (_el, n) => n === 'ChipTema').length, 1);
    await layar.klien.refetchQueries({ queryKey: kunciRiwayat(USER, 4021, 1) });
    await tunggu(layar.klien);
    pohon = layar.render();
    // Data lama masih ada di cache TanStack, tetapi tidak dirender bersama pesan galat.
    assert.ok(layar.klien.getQueryData(kunciRiwayat(USER, 4021, 1)));
    assert.equal(cariSemua(pohon, (_el, n) => n === 'ChipTema').length, 0);
    assert.equal(cariNama(pohon, 'GalatKartu').props.pesan, 'Audit akses sementara tidak tersedia. Coba lagi nanti.');
    assert.equal(cariNama(pohon, 'KeteranganMeta'), null);
    layar.bongkar();
  });

  it('murid terpilih dibersihkan sesudah transisi tutup selesai, bukan saat tombol ditekan', async () => {
    buatKlien({ [JALUR.perhatian]: jawab([murid(1)], { jenis: 'beruntun', halaman: 1, ada_halaman_berikutnya: false }) });
    const layar = pasang(m.perhatian.MuridPerluPerhatianPage, {}, { jumlahKueri: 3 });
    await tunggu(layar.klien);
    let pohon = layar.render();
    const buka = cariSemua(pohon, (_el, n) => n === 'TombolBuka')[0];
    buka.props.onBuka(buka.props.baris, { isConnected: true, tagName: 'BUTTON', focus() {}, closest: () => null });
    pohon = layar.render();
    cariNama(pohon, 'DialogTindakLanjut').props.onTutup();
    pohon = layar.render();
    assert.equal(cariNama(pohon, 'DialogTindakLanjut').props.buka, false);
    assert.equal(cariNama(pohon, 'DialogTindakLanjut').props.murid.siswaId, 1001);
    cariNama(pohon, 'DialogTindakLanjut').props.onSelesaiTutup();
    pohon = layar.render();
    assert.equal(cariNama(pohon, 'DialogTindakLanjut').props.murid, null);
    layar.bongkar();
  });
});

describe('metadata dan galat parsial (temuan 6)', () => {
  it('riwayat di dialog membawa sumber, waktu, dan cara hitung', async () => {
    buatKlien({ [ENDPOINT_RIWAYAT]: riwayatHalaman(1) });
    const layar = pasang(m.dialog.default, dialogProps());
    await tunggu(layar.klien);
    const meta = cariNama(layar.render(), 'KeteranganMeta').props.meta;
    assert.equal(meta.sumber, 'S');
    assert.equal(meta.cara_hitung, 'C');
    layar.bongkar();
  });
});

describe('msg server dipertahankan dan isi tidak hilang saat galat (temuan 7)', () => {

  it('KartuDashboard: galat menyembunyikan hasil kecuali ada hasil tersimpan, yang dinyatakan sebagai hasil lama', () => {
    globalThis.__uji = {};
    const anak = () => createElement('span', { id: 'anak' }, 'isi');
    const tampil = (props) => renderDangkal(m.kartu.default, { judul: 'K', ...props, children: anak() }).render();
    const ada = (props) => cariSemua(tampil(props), (el) => el.props.id === 'anak').length;
    assert.equal(ada({ galat: '' }), 1);
    assert.equal(ada({ galat: 'Galat server.' }), 0);
    assert.equal(ada({ galat: '', memuat: true }), 0);
    // Hasil tersimpan: tetap tampil, disertai pernyataan, galat, dan Coba lagi.
    const dengan = tampil({ galat: 'Galat server.', hasilTersimpan: true, onUlang: () => {} });
    assert.equal(cariSemua(dengan, (el) => el.props.id === 'anak').length, 1);
    assert.equal(cariNama(dengan, 'GalatKartu').props.pesan, 'Galat server.');
    assert.equal(teksPohon(cariNama(dengan, 'Alert')), 'Pembaruan terakhir gagal, angka di bawah hasil tersimpan sebelumnya.');
    // Tanpa galat, pernyataan tidak tampil.
    assert.equal(cariNama(tampil({ galat: '', hasilTersimpan: true }), 'Alert'), null);
  });

  it('POST 500 dengan msg: msg server dan panduan pemulihan tampil bersama pada panel', async () => {
    buatKlien({
      [ENDPOINT_RIWAYAT]: riwayatHalaman(1),
      [ENDPOINT_POST]: galat(500, { msg: 'Terjadi gangguan sementara.', kode: 'DASHBOARD_GAGAL' }),
    });
    const layar = pasang(m.dialog.default, dialogProps());
    await tunggu(layar.klien);
    layar.render();
    pilihMedan(layar, 'Status tindak lanjut', 'SELESAI');
    kirimFormulir(layar);
    const opsi = layar.opsiMutasi.at(-1);
    await opsi.mutationFn(layar.kiriman[0]).catch((err) => opsi.onError(err, layar.kiriman[0], lingkunganSesi()));
    const pesan = cariNama(layar.render(), 'PanelHasilTidakPasti').props.entri.pesan;
    assert.match(pesan, /^Terjadi gangguan sementara\. /);
    assert.match(pesan, /mungkin sudah tersimpan/);
    layar.bongkar();
  });
});

describe('batas halaman 1000 (temuan 8)', () => {
  it('daftar: Berikutnya aktif di halaman 999 dan nonaktif di 1000 walau server memberi tanda', async () => {
    buatKlien({ [JALUR.perhatian]: (params) => jawab([murid(1)], { jenis: 'beruntun', halaman: params.halaman, ada_halaman_berikutnya: true }) });
    const layar = pasang(m.perhatian.MuridPerluPerhatianPage, {}, { jumlahKueri: 3 });
    await tunggu(layar.klien);
    const berikutnya = tombol(layar.render(), 'Berikutnya');
    for (let i = 0; i < 998; i += 1) berikutnya.props.onClick();
    layar.render();
    await tunggu(layar.klien);
    assert.equal(tombol(layar.render(), 'Berikutnya').props.disabled, false, 'halaman 999');
    tombol(layar.render(), 'Berikutnya').props.onClick();
    layar.render();
    await tunggu(layar.klien);
    const pohon = layar.render();
    assert.ok(cariSemua(pohon, (el) => el.type === 'p').some((el) => teksPohon(el) === 'Halaman 1000'));
    assert.equal(tombol(pohon, 'Berikutnya').props.disabled, true);
    layar.bongkar();
  });

  it('riwayat: Berikutnya nonaktif di halaman 1000', async () => {
    const klien = buatKlien({ [ENDPOINT_RIWAYAT]: (params) => riwayatHalaman(params.halaman, { ada_halaman_berikutnya: true }) });
    const layar = pasang(m.dialog.default, dialogProps());
    await tunggu(layar.klien);
    const berikutnya = tombol(layar.render(), 'Berikutnya');
    for (let i = 0; i < 999; i += 1) berikutnya.props.onClick();
    layar.render();
    await tunggu(layar.klien);
    assert.equal(tombol(layar.render(), 'Berikutnya').props.disabled, true);
    assert.ok(klien.panggilan.every((p) => p.params.halaman <= 1000));
    layar.bongkar();
  });
});

describe('aksesibilitas tab dan grafik (temuan 9)', () => {
  it('tab terhubung ke panel: id, aria-controls, role tabpanel, aria-labelledby', async () => {
    buatKlien({ [JALUR.perhatian]: jawab([murid(1)], { jenis: 'beruntun', halaman: 1, ada_halaman_berikutnya: false }) });
    const layar = pasang(m.perhatian.MuridPerluPerhatianPage, {}, { jumlahKueri: 3 });
    await tunggu(layar.klien);
    const pohon = layar.render();
    const tab = cariSemua(pohon, (_el, n) => n === 'Tab');
    assert.equal(tab.length, 5);
    tab.forEach((t) => {
      assert.equal(t.props.id, `tab-perhatian-${t.props.value}`);
      assert.equal(t.props['aria-controls'], `panel-perhatian-${t.props.value}`);
    });
    const panel = cariSemua(pohon, (el) => el.props.role === 'tabpanel')[0];
    assert.equal(panel.props.id, 'panel-perhatian-beruntun');
    assert.equal(panel.props['aria-labelledby'], 'tab-perhatian-beruntun');
    layar.bongkar();
  });



});


// ---------------------------------------------------------------------------------------------
// Perbaikan hasil tinjauan ulang Codex
// ---------------------------------------------------------------------------------------------

const tick = (ms = 15) => new Promise((r) => { setTimeout(r, ms); });
const chipRiwayat = (layar) => cariSemua(layar.render(), (_el, n) => n === 'ChipTema').length;
const barisRiwayat = (id) => ({ id, status: 'SELESAI', catatan: null, created_at: '2026-12-16T05:00:00.000Z' });

describe('pemulihan memakai GET baru, bukan promise yang sedang berjalan (temuan 12)', () => {
  /** Refetch halaman 1 sedang jalan, pengguna di halaman 2, POST kehilangan jawaban. */
  async function siapkan({ bawaanKlien } = {}) {
    const keadaan = { fase: 'awal', lama: [], baru: [] };
    const klien = buatKlien({
      [ENDPOINT_RIWAYAT]: (params, opsi) => {
        if (params.halaman === 1 && keadaan.fase === 'refetch') {
          return new Promise((res, rej) => {
            keadaan.lama.push({ res, signal: opsi.signal });
            opsi.signal?.addEventListener('abort', () => rej(new Error('dibatalkan')));
          });
        }
        if (params.halaman === 1 && keadaan.fase === 'pemulihan') {
          return new Promise((res, rej) => keadaan.baru.push({ res, rej, signal: opsi.signal }));
        }
        return riwayatHalaman(params.halaman, { ada_halaman_berikutnya: params.halaman < 3 });
      },
      [ENDPOINT_POST]: new Error('Network Error'),
    });
    const layar = pasang(m.dialog.default, dialogProps(), { bawaanKlien });
    await tunggu(layar.klien);
    tombol(layar.render(), 'Berikutnya').props.onClick();
    layar.render();
    await tunggu(layar.klien);
    keadaan.fase = 'refetch';
    layar.klien.refetchQueries({ queryKey: kunciRiwayat(USER, 4021, 1) });
    await tick();
    pilihMedan(layar, 'Status tindak lanjut', 'SELESAI');
    kirimFormulir(layar);
    const opsi = layar.opsiMutasi.at(-1);
    await opsi.mutationFn(layar.kiriman[0]).catch((err) => opsi.onError(err, layar.kiriman[0], lingkunganSesi()));
    layar.render();
    return { klien, layar, keadaan };
  }

  it('membatalkan GET halaman 1 yang berjalan (AbortSignal sampai ke HTTP), memicu GET BARU, dan Simpan terkunci sampai selesai', async () => {
    const { klien, layar, keadaan } = await siapkan();
    assert.equal(keadaan.lama.length, 1, 'refetch lama sedang berjalan');
    assert.equal(cariNama(layar.render(), 'PanelHasilTidakPasti').props.entri !== null, true);
    keadaan.fase = 'pemulihan';
    klien.reset();
    const selesai = cariNama(layar.render(), 'PanelHasilTidakPasti').props.onMuatUlang();
    await tick(30);
    // Yang lama dibatalkan, dan satu GET baru (bukan promise lama) halaman 1 dengan limit yang sama.
    assert.equal(keadaan.lama[0].signal.aborted, true);
    assert.equal(keadaan.baru.length, 1);
    assert.deepEqual(klien.panggilan.filter((p) => p.params.halaman === 1).map((p) => p.params), [{ limit: 10, halaman: 1 }]);
    // Selama GET baru belum selesai: kunci tetap, Simpan tertutup, panel pemulihan tampil.
    let pohon = layar.render();
    assert.ok(cariNama(pohon, 'PanelHasilTidakPasti').props.entri);
    assert.equal(simpanTombol(layar).props.disabled, true);
    kirimFormulir(layar);
    assert.equal(layar.kiriman.length, 1, 'tidak ada pengiriman kedua');
    // Jawaban basi dari GET lama yang terlambat tidak mengubah apa pun.
    keadaan.lama[0].res(riwayatHalaman(1));
    await tick();
    assert.ok(cariNama(layar.render(), 'PanelHasilTidakPasti').props.entri);
    // GET baru selesai dengan catatan yang baru tersimpan di server.
    keadaan.baru[0].res(jawab([barisRiwayat(999), barisRiwayat(98)], {
      halaman: 1, limit: 10, ada_halaman_berikutnya: true, kode_catatan: ['HUBUNGI_WALI'],
    }));
    await selesai;
    await tunggu(layar.klien);
    pohon = layar.render();
    assert.equal(cariNama(pohon, 'PanelHasilTidakPasti').props.entri, null);
    assert.equal(layar.klien.getQueryData(kunciRiwayat(USER, 4021, 1)).data[0].id, 999);
    // Yang tampil ialah halaman 1 dengan catatan terbaru (dua baris), dan Simpan terbuka kembali.
    assert.equal(chipRiwayat(layar), 2);
    assert.equal(tombol(layar.render(), 'Sebelumnya').props.disabled, true);
    assert.equal(simpanTombol(layar).props.disabled, false);
    // Sesudah pemulihan kedua pilihan terbuka kembali, tanpa daftar yang membuka sendiri.
    const pilihanBaku = cariSemua(layar.render(), (_el, n) => n === 'TextField');
    assert.equal(pilihanBaku.length, 2);
    for (const el of pilihanBaku) {
      assert.equal(el.props.disabled, false, el.props.label);
      assert.equal(el.props.slotProps.select.open, false, el.props.label);
    }
    layar.bongkar();
  });

  it('kontrol positif: tanpa pembatalan, fetchQuery memakai ulang promise yang berjalan dan tidak membuat GET baru', async () => {
    const { klien, layar, keadaan } = await siapkan();
    klien.reset();
    const janji = layar.klien.fetchQuery({
      queryKey: kunciRiwayat(USER, 4021, 1),
      queryFn: ({ signal }) => klien.get(ENDPOINT_RIWAYAT, { params: { limit: 10, halaman: 1 }, signal }),
      staleTime: 0,
    });
    await tick();
    assert.equal(klien.panggilan.length, 0, 'promise lama dipakai ulang');
    keadaan.lama[0].res(riwayatHalaman(1));
    await janji;
    layar.bongkar();
  });

  it('jawaban pemulihan yang bukan milik sesi dan murid yang sama, atau yang tidak menjadi data panel, tidak membuka kunci', async () => {
    const kasus = [
      ['sesi berganti', async (layar) => { m.kunci.penyimpanKunciHasilTidakPasti.bersihkan(); return layar; }],
      ['murid berganti', async (layar) => { layar.render(dialogProps({}, { murid: { siswaId: 5000, nama: 'Lain', kelas: 'X-B' } })); }],
      ['cache dihapus sebelum jawaban menjadi data panel', async (layar) => {
        layar.klien.getQueryCache().remove(layar.klien.getQueryCache().find({ queryKey: kunciRiwayat(USER, 4021, 1) }));
      }],
    ];
    for (const [nama, ubah] of kasus) {
      m.kunci.penyimpanKunciHasilTidakPasti.bersihkan();
      const { layar, keadaan } = await siapkan();
      keadaan.fase = 'pemulihan';
      const kunciPanel = 'kepala-sekolah-tindak-lanjut:7:4021';
      assert.ok(m.kunci.penyimpanKunciHasilTidakPasti.ambil(kunciPanel), `${nama}: kunci terpasang`);
      const selesai = cariNama(layar.render(), 'PanelHasilTidakPasti').props.onMuatUlang();
      await tick(30);
      await ubah(layar);
      keadaan.baru[0].res(riwayatHalaman(1));
      const hasil = await selesai;
      if (nama === 'sesi berganti') {
        // Sesi berganti: seluruh kunci milik sesi lama sudah dibersihkan, jadi tidak ada yang bisa dibuka.
        assert.equal(m.kunci.penyimpanKunciHasilTidakPasti.ambil(kunciPanel), null, nama);
      } else {
        assert.equal(hasil.berhasil, false, nama);
        assert.ok(m.kunci.penyimpanKunciHasilTidakPasti.ambil(kunciPanel), `${nama}: kunci tetap`);
      }
      layar.bongkar();
    }
  });

  it('GET pemulihan memakai retensi riwayat (60 detik) walau klien aplikasi memberi lima menit', async () => {
    const { layar, keadaan } = await siapkan({ bawaanKlien: { gcTime: 300_000 } });
    const kunciHalaman1 = kunciRiwayat(USER, 4021, 1);
    const kueri = layar.klien.getQueryCache().find({ queryKey: kunciHalaman1 });
    layar.klien.getQueryCache().remove(kueri);
    keadaan.fase = 'pemulihan';
    const selesai = cariNama(layar.render(), 'PanelHasilTidakPasti').props.onMuatUlang();
    await tick(30);
    assert.equal(layar.klien.getQueryCache().find({ queryKey: kunciHalaman1 }).gcTime, 60_000);
    keadaan.baru[0].res(riwayatHalaman(1));
    await selesai;
    layar.bongkar();
  });
});

describe('akses ditolak dan audit gagal disatukan: GET aktif, GET pemulihan, dan POST (temuan 14)', () => {
  it('403 pada GET pemulihan: riwayat disembunyikan, navigasi ke halaman terlarang, tanpa retry, kunci tetap', async () => {
    const keadaan = { pemulihan: false };
    const klien = buatKlien({
      [ENDPOINT_RIWAYAT]: (params) => {
        if (params.halaman === 1 && keadaan.pemulihan) return galat(403, { kode: 'AKSES_DITOLAK' });
        return riwayatHalaman(params.halaman, { ada_halaman_berikutnya: true });
      },
      [ENDPOINT_POST]: new Error('Network Error'),
    });
    // Klien aplikasi mengulang kueri 3 kali; pemulihan wajib menetapkan retry sendiri.
    const layar = pasang(m.dialog.default, dialogProps(), { bawaanKlien: { retry: 3, retryDelay: 1 } });
    await tunggu(layar.klien);
    tombol(layar.render(), 'Berikutnya').props.onClick();
    layar.render();
    await tunggu(layar.klien);
    assert.equal(chipRiwayat(layar), 1, 'riwayat halaman 2 tampil sebelum pemulihan');
    pilihMedan(layar, 'Status tindak lanjut', 'SELESAI');
    kirimFormulir(layar);
    const opsi = layar.opsiMutasi.at(-1);
    await opsi.mutationFn(layar.kiriman[0]).catch((err) => opsi.onError(err, layar.kiriman[0], lingkunganSesi()));
    keadaan.pemulihan = true;
    klien.reset();
    await cariNama(layar.render(), 'PanelHasilTidakPasti').props.onMuatUlang();
    await tick(40);
    const pohon = layar.render();
    assert.equal(klien.panggilan.filter((p) => p.params.halaman === 1).length, 1, 'tidak ada retry pada 403');
    assert.deepEqual(layar.navigasi.at(-1), ['/forbidden', { replace: true }]);
    assert.equal(chipRiwayat(layar), 0, 'riwayat lama tidak dirender');
    assert.ok(cariNama(pohon, 'GalatKartu'));
    assert.ok(cariNama(pohon, 'PanelHasilTidakPasti').props.entri, 'kunci tetap');
    assert.equal(simpanTombol(layar).props.disabled, true);
    layar.bongkar();
  });

  it('pemulihan yang kemudian berhasil menampilkan riwayat lagi dan membuka kunci', async () => {
    const keadaan = { pemulihan: 'galat' };
    buatKlien({
      [ENDPOINT_RIWAYAT]: (params) => {
        if (params.halaman === 1 && keadaan.pemulihan === 'galat') return galat(403, { kode: 'AKSES_DITOLAK' });
        return riwayatHalaman(params.halaman, { ada_halaman_berikutnya: true });
      },
      [ENDPOINT_POST]: new Error('Network Error'),
    });
    keadaan.pemulihan = 'normal';
    const layar = pasang(m.dialog.default, dialogProps());
    await tunggu(layar.klien);
    pilihMedan(layar, 'Status tindak lanjut', 'SELESAI');
    kirimFormulir(layar);
    const opsi = layar.opsiMutasi.at(-1);
    await opsi.mutationFn(layar.kiriman[0]).catch((err) => opsi.onError(err, layar.kiriman[0], lingkunganSesi()));
    keadaan.pemulihan = 'galat';
    await cariNama(layar.render(), 'PanelHasilTidakPasti').props.onMuatUlang();
    assert.equal(chipRiwayat(layar), 0);
    keadaan.pemulihan = 'normal';
    await cariNama(layar.render(), 'PanelHasilTidakPasti').props.onMuatUlang();
    await tunggu(layar.klien);
    assert.equal(cariNama(layar.render(), 'PanelHasilTidakPasti').props.entri, null);
    assert.equal(chipRiwayat(layar), 1);
    layar.bongkar();
  });

  it('POST 403 dan POST 503 audit menyembunyikan riwayat yang sudah tampil', async () => {
    const kasus = [
      [galat(403, { kode: 'AKSES_DITOLAK' }), null],
      [galat(503, { msg: 'Audit akses sementara tidak tersedia.', kode: 'AUDIT_DASHBOARD_TIDAK_TERSEDIA' }), 'Audit akses sementara tidak tersedia. Coba lagi nanti.'],
    ];
    for (const [err, pesan] of kasus) {
      buatKlien({ [ENDPOINT_RIWAYAT]: riwayatHalaman(1), [ENDPOINT_POST]: err });
      const layar = pasang(m.dialog.default, dialogProps());
      await tunggu(layar.klien);
      assert.equal(chipRiwayat(layar), 1);
      pilihMedan(layar, 'Status tindak lanjut', 'SELESAI');
      kirimFormulir(layar);
      const opsi = layar.opsiMutasi.at(-1);
      await opsi.mutationFn(layar.kiriman[0]).catch((e) => opsi.onError(e, layar.kiriman[0], lingkunganSesi()));
      const pohon = layar.render();
      assert.equal(chipRiwayat(layar), 0, `riwayat disembunyikan (${pesan ?? '403'})`);
      assert.ok(cariNama(pohon, 'GalatKartu'));
      if (pesan) assert.equal(cariNama(pohon, 'GalatKartu').props.pesan, pesan);
      else assert.deepEqual(layar.navigasi.at(-1), ['/forbidden', { replace: true }]);
      layar.bongkar();
    }
  });

  it('"Coba lagi" pada riwayat tersembunyi memuat ulang dan menampilkannya kembali', async () => {
    buatKlien({
      [ENDPOINT_RIWAYAT]: riwayatHalaman(1),
      [ENDPOINT_POST]: galat(503, { msg: 'Audit akses sementara tidak tersedia.', kode: 'AUDIT_DASHBOARD_TIDAK_TERSEDIA' }),
    });
    const layar = pasang(m.dialog.default, dialogProps());
    await tunggu(layar.klien);
    pilihMedan(layar, 'Status tindak lanjut', 'SELESAI');
    kirimFormulir(layar);
    const opsi = layar.opsiMutasi.at(-1);
    await opsi.mutationFn(layar.kiriman[0]).catch((e) => opsi.onError(e, layar.kiriman[0], lingkunganSesi()));
    assert.equal(chipRiwayat(layar), 0);
    cariNama(layar.render(), 'GalatKartu').props.onUlang();
    await tunggu(layar.klien);
    assert.equal(chipRiwayat(layar), 1);
    layar.bongkar();
  });
});

describe('hasil tersimpan sebelumnya dinyatakan saat penyegaran gagal (temuan 20)', () => {


  it('PMB: hasil lama dinyatakan sebagai hasil tersimpan saat penyegaran gagal', async () => {
    let gagal = false;
    buatKlien({
      [JALUR.pmb]: () => (gagal ? galat(500, { msg: 'Gangguan.' }) : jawab({
        periode: { id: 'p', nama: 'PMB 2027' }, gelombang: [{ id: 'g1', nama: 'Gelombang 1', total_pendaftar: 3 }],
      })),
    });
    const layar = pasang(m.pmb.PmbPage, {}, { jumlahKueri: 1 });
    await tunggu(layar.klien);
    gagal = true;
    await layar.klien.refetchQueries({ queryKey: ['kepala-sekolah', USER, 'pmb'] });
    await tunggu(layar.klien);
    const pohon = layar.render();
    assert.equal(cariSemua(pohon, (_el, n) => n === 'GalatKp')[0].props.pesan, 'Gangguan.');
    assert.match(teksPohon(pohon), /hasil tersimpan sebelumnya/);
    assert.equal(cariSemua(pohon, (_el, n) => n === 'KartuGelombang').length, 1);
    layar.bongkar();
  });
});

describe('tab Murid Perlu Perhatian: lima panel dengan id tetap (temuan 18)', () => {
  it('setiap aria-controls punya target; hanya panel aktif berisi dan tidak hidden; jumlah GET tetap satu', async () => {
    const klien = buatKlien({ [JALUR.perhatian]: jawab([murid(1)], { jenis: 'beruntun', halaman: 1, ada_halaman_berikutnya: false }) });
    const layar = pasang(m.perhatian.MuridPerluPerhatianPage, {}, { jumlahKueri: 3 });
    await tunggu(layar.klien);
    const tampil = () => {
      const pohon = layar.render();
      const panel = cariSemua(pohon, (el) => el.props.role === 'tabpanel');
      const tab = cariSemua(pohon, (_el, n) => n === 'Tab');
      return { pohon, panel, tab };
    };
    let { panel, tab } = tampil();
    assert.equal(panel.length, 5);
    assert.deepEqual(new Set(panel.map((p) => p.props.id)), new Set(tab.map((t) => t.props['aria-controls'])));
    assert.deepEqual(panel.map((p) => Boolean(p.props.hidden)), [false, true, true, true, true]);
    assert.deepEqual(panel.map((p) => semuaKartu(p.props.children).length), [1, 0, 0, 0, 0]);
    panel.forEach((p) => assert.equal(p.props['aria-labelledby'], tab.find((t) => t.props['aria-controls'] === p.props.id).props.id));
    assert.equal(tanpaRingkasan(klien).length, 1);
    // Tab lain aktif: panel dan targetnya tetap ada, isi berpindah, hanya satu GET tambahan.
    klien.reset();
    cariNama(layar.render(), 'Tabs').props.onChange({}, 'terlambat');
    ({ panel, tab } = tampil());
    await tunggu(layar.klien);
    ({ panel, tab } = tampil());
    assert.deepEqual(panel.map((p) => Boolean(p.props.hidden)), [true, true, false, true, true]);
    assert.deepEqual(panel.map((p) => semuaKartu(p.props.children).length), [0, 0, 1, 0, 0]);
    assert.deepEqual(new Set(panel.map((p) => p.props.id)), new Set(tab.map((t) => t.props['aria-controls'])));
    assert.equal(tanpaRingkasan(klien).length, 1);
    layar.bongkar();
  });

  it('kolom Jumlah Absen Tinggi menampilkan bulan sebagai nama bulan dan tahun', async () => {
    buatKlien({ [JALUR.perhatian]: jawab([murid(1, { jumlah: 4, hari_sekolah: 20, bulan: '2026-12-01', persen_alpa: 20 })], { jenis: 'tinggi', halaman: 1, ada_halaman_berikutnya: false }) });
    const layar = pasang(m.perhatian.MuridPerluPerhatianPage, {}, { jumlahKueri: 3, search: '?jenis=tinggi' });
    await tunggu(layar.klien);
    const sel = cariSemua(layar.render(), (el) => el.props.className === 'ph-ev').map((el) => teksPohon(el));
    assert.ok(sel.some((t) => t.includes('4 hari') && t.includes('dari 20 hari sekolah') && t.includes('Des 2026')), sel.join(' | '));
    assert.ok(!sel.some((t) => t.includes('2026-12-01')));
    layar.bongkar();
  });
});

describe('label jabatan dan nama sekolah (SS-W)', () => {
  const KASUS = [
    ['MI', 'Kepala Madrasah', 'kepala madrasah'], ['MTs', 'Kepala Madrasah', 'kepala madrasah'], ['MA', 'Kepala Madrasah', 'kepala madrasah'],
    ['SD', 'Kepala Sekolah', 'kepala sekolah'], ['SMP', 'Kepala Sekolah', 'kepala sekolah'], ['SMA', 'Kepala Sekolah', 'kepala sekolah'],
    ['SMK', 'Kepala Sekolah', 'kepala sekolah'], ['MAK', 'Kepala Sekolah', 'kepala sekolah'],
    [null, 'Kepala Sekolah', 'kepala sekolah'], [undefined, 'Kepala Sekolah', 'kepala sekolah'], ['mts', 'Kepala Sekolah', 'kepala sekolah'],
  ];
  it('Murid Perlu Perhatian dan Bantuan: deskripsi halaman mengikuti bentuk', async () => {
    for (const [bentuk, , kecil] of KASUS) {
      buatKlien({ [JALUR.perhatian]: jawab([], { jenis: 'beruntun', halaman: 1, ada_halaman_berikutnya: false }) });
      const a = pasang(m.perhatian.MuridPerluPerhatianPage, {}, { jumlahKueri: 3, pengguna: { bentukPendidikan: bentuk } });
      assert.equal(cariNama(a.render(), 'HalamanKepsek').props.keterangan, `Daftar murid yang perlu perhatian ${kecil}`, String(bentuk));
      a.bongkar();
      const b = pasang(m.bantuan.BantuanPage, {}, { jumlahKueri: 1, pengguna: { bentukPendidikan: bentuk } });
      assert.equal(cariNama(b.render(), 'HalamanKepsek').props.keterangan, `Arti angka dan asal data dashboard ${kecil}`);
      b.bongkar();
    }
  });
});


// ---------------------------------------------------------------------------------------------
// K7 butir C: panel rincian murid ("Lihat"). Nama murid di sini rekaan.
// ---------------------------------------------------------------------------------------------

describe('K7: panel rincian murid', () => {
  const RINCIAN = {
    murid: { siswa_id: 30, nama: 'Murid Rekaan', kelas_id: 5, kelas: 'X-A' },
    kehadiran: {
      dari: '2026-11-17',
      sampai: '2026-12-16',
      hari: [
        { tanggal: '2026-12-10', status: 'hadir' }, { tanggal: '2026-12-11', status: 'terlambat' }, { tanggal: '2026-12-12', status: 'sakit' },
        { tanggal: '2026-12-13', status: 'izin' }, { tanggal: '2026-12-14', status: 'tanpa_keterangan' }, { tanggal: '2026-12-15', status: 'belum_ada_catatan' },
      ],
      ringkasan: { hari_sekolah: 6, hadir: 1, terlambat: 1, sakit: 1, izin: 1, tanpa_keterangan: 1, belum_ada_catatan: 1 },
    },
    tugas: { jatuh_tempo: 3, tidak_dikumpulkan: 2, persen: 66.66666666666667, per_mapel: [{ mapel: 'Matematika', jatuh_tempo: 2, tidak_dikumpulkan: 2 }, { mapel: 'Biologi', jatuh_tempo: 1, tidak_dikumpulkan: 0 }] },
    nilai: { jumlah_mapel_dinilai: 2, di_bawah_kktp: 1, mapel: [{ mapel: 'Biologi', nilai: 50, kktp: 70, di_bawah: true }, { mapel: 'Kimia', nilai: 80, kktp: null, di_bawah: false }] },
    memenuhi_batas: { tanpa_keterangan: true, tugas: false, nilai: true },
    tindak_lanjut: {
      status: 'DITERUSKAN_WALI_KELAS',
      pada: '2026-12-10T05:00:00.000Z',
      riwayat: [{ id: 1, status: 'DITERUSKAN_WALI_KELAS', catatan: null, created_at: '2026-12-10T05:00:00.000Z' }],
      ada_lebih: false,
    },
  };
  const META = { zona: ZONA, cara_hitung: 'Cara', sumber: 'Sumber', ambang: {} };
  const rincian = (ubah = {}) => ({ data: { data: { ...RINCIAN, ...ubah }, meta: META } });
  const MURID = { siswaId: 30, nama: 'Murid Rekaan', kelas: 'X-A' };
  const JALUR_30 = JALUR.rincianMurid(30);
  const panggilanRincian = (klien) => klien.panggilan.filter((p) => p.jalur.endsWith('/rincian'));
  const pasangPanel = (peta, props = {}) => {
    const klien = buatKlien({ [JALUR_30]: rincian(), ...peta });
    const layar = pasang(m.rincian.default, {
      buka: true, userId: USER, murid: MURID, rentang: null, onTutup: () => {}, ...props,
    }, { jumlahKueri: 1 });
    return { klien, layar };
  };
  const judulBagian = (pohon) => cariSemua(pohon, (el) => el.props?.className === 'ph-h3').map((el) => teksPohon(el));

  it('tertutup: tidak ada permintaan; terbuka: tepat satu GET ke rute murid itu', async () => {
    const tutup = pasangPanel({}, { buka: false });
    await tunggu(tutup.layar.klien);
    assert.equal(panggilanRincian(tutup.klien).length, 0);
    tutup.layar.bongkar();
    const { klien, layar } = pasangPanel();
    await tunggu(layar.klien);
    layar.render();
    assert.deepEqual(panggilanRincian(klien).map((p) => [p.jalur, p.params]), [[JALUR_30, undefined]]);
    layar.bongkar();
  });

  it('rentang halaman diteruskan sebagai dari dan sampai', async () => {
    const { klien, layar } = pasangPanel({}, { rentang: { dari: '2026-11-01', sampai: '2026-11-30' } });
    await tunggu(layar.klien);
    assert.deepEqual(panggilanRincian(klien)[0].params, { dari: '2026-11-01', sampai: '2026-11-30' });
    layar.bongkar();
  });

  it('empat bagian rancangan berurutan; chip "Memenuhi batas" hanya pada bagian yang memenuhi', async () => {
    const { layar } = pasangPanel();
    await tunggu(layar.klien);
    const pohon = layar.render();
    assert.deepEqual(judulBagian(pohon).map((t) => t.replace(/Memenuhi batas$/, '|Memenuhi batas').split('|')[0].slice(0, 12)), ['Kehadiran6 h', 'Tugas tidak ', 'Nilai di baw', 'Catatan tind']);
    const dgChip = judulBagian(pohon).map((t) => t.endsWith('Memenuhi batas'));
    assert.deepEqual(dgChip, [true, false, true, false]);
    layar.bongkar();
  });

  it('empat kartu ringkasan hari dan grid hari terlama ke terbaru dengan keadaan netral "belum ada catatan"', async () => {
    const { layar } = pasangPanel();
    await tunggu(layar.klien);
    const pohon = layar.render();
    const kartu = cariSemua(pohon, (el) => el.props?.className === 'ph-st4')[0];
    assert.match(teksPohon(kartu), /Tanpa keterangan1 hari.*Terlambat1 hari.*Sakit1 hari.*Izin1 hari/);
    const sel = cariSemua(pohon, (el) => typeof el.props?.className === 'string' && /^ph-dc/.test(el.props.className) && el.props.title);
    assert.equal(sel.length, 6);
    assert.deepEqual(sel.map((x) => x.props.className.includes('kg-off')), [false, false, false, false, false, true]);
    assert.match(sel[4].props.title, /Tanpa keterangan/);
    assert.match(sel[5].props.title, /Belum ada catatan/);
    const legenda = teksPohon(cariSemua(pohon, (el) => el.props?.className === 'ph-lg')[0]);
    assert.match(legenda, /Hadir.*Terlambat.*Sakit.*Izin.*Tanpa keterangan.*Belum ada catatan/);
    layar.bongkar();
  });

  it('tugas per mapel dan nilai per mapel dengan tanda di bawah KKTP; KKTP null tampil "-"', async () => {
    const { layar } = pasangPanel();
    await tunggu(layar.klien);
    const pohon = layar.render();
    const daftar = cariSemua(pohon, (el) => el.props?.className === 'ph-li').map((el) => teksPohon(el));
    assert.equal(daftar.length, 2);
    assert.match(daftar[0], /Matematika2 dari 2 tugas/);
    assert.match(daftar[1], /Biologi.*Di bawah KKTP.*50 dari KKTP 70/);
    assert.match(daftar[1], /Kimia80 dari KKTP -/);
    layar.bongkar();
  });

  it('tugas null dan nilai null: keadaan kosong rancangan, bukan angka karangan', async () => {
    const { layar } = pasangPanel({ [JALUR_30]: rincian({ tugas: null, nilai: null, memenuhi_batas: { tanpa_keterangan: false, tugas: false, nilai: false } }) });
    await tunggu(layar.klien);
    const teks = teksPohon(layar.render());
    assert.match(teks, /Belum ada tugas pada periode ini/);
    assert.match(teks, /Belum ada penilaian pada periode ini/);
    assert.equal(cariSemua(layar.render(), (el) => el.props?.className === 'ph-li').length, 0);
    layar.bongkar();
  });

  it('semua tugas terkumpul dan semua mapel mencapai KKTP: kalimat rancangan, tanpa daftar', async () => {
    const { layar } = pasangPanel({
      [JALUR_30]: rincian({
        tugas: { jatuh_tempo: 2, tidak_dikumpulkan: 0, persen: 0, per_mapel: [{ mapel: 'Matematika', jatuh_tempo: 2, tidak_dikumpulkan: 0 }] },
        nilai: { jumlah_mapel_dinilai: 1, di_bawah_kktp: 0, mapel: [{ mapel: 'Biologi', nilai: 90, kktp: 70, di_bawah: false }] },
      }),
    });
    await tunggu(layar.klien);
    const teks = teksPohon(layar.render());
    assert.match(teks, /Semua tugas yang jatuh tempo sudah dikumpulkan\./);
    assert.match(teks, /Semua mata pelajaran mencapai KKTP\./);
    layar.bongkar();
  });

  it('tindak lanjut: status, riwayat, dan kalimat bila ada lebih dari yang ditampilkan; tanpa nama penulis', async () => {
    const riwayat = Array.from({ length: 10 }, (_v, i) => ({ id: i + 1, status: 'SELESAI', catatan: null, created_at: '2026-12-10T05:00:00.000Z' }));
    const { layar } = pasangPanel({ [JALUR_30]: rincian({ tindak_lanjut: { status: 'SELESAI', pada: '2026-12-10T05:00:00.000Z', riwayat, ada_lebih: true } }) });
    await tunggu(layar.klien);
    const pohon = layar.render();
    assert.equal(cariSemua(pohon, (el) => el.props?.className === 'ph-rw').length, 10);
    assert.match(teksPohon(pohon), /Menampilkan 10 riwayat terbaru\./);
    layar.bongkar();
    const b = pasangPanel();
    await tunggu(b.layar.klien);
    assert.doesNotMatch(teksPohon(b.layar.render()), /Menampilkan 10 riwayat terbaru/);
    b.layar.bongkar();
  });

  it('belum ada tindak lanjut: kalimat rancangan', async () => {
    const { layar } = pasangPanel({ [JALUR_30]: rincian({ tindak_lanjut: { status: 'BELUM', pada: null, riwayat: [], ada_lebih: false } }) });
    await tunggu(layar.klien);
    assert.match(teksPohon(layar.render()), /Belum ada catatan tindak lanjut untuk murid ini\./);
    layar.bongkar();
  });

  it('tanpa peringkat: tidak ada kata peringkat, urutan, atau skor di panel', async () => {
    const { layar } = pasangPanel();
    await tunggu(layar.klien);
    assert.doesNotMatch(teksPohon(layar.render()), /peringkat|skor|ranking/i);
    layar.bongkar();
  });

  it('404: satu pesan ramah seragam, tanpa "Coba lagi", tanpa diulang', async () => {
    const { klien, layar } = pasangPanel({ [JALUR_30]: galat(404, { msg: 'Not found' }) });
    await tunggu(layar.klien);
    const pohon = layar.render();
    assert.match(teksPohon(pohon), /Rincian murid ini tidak tersedia/);
    assert.equal(tombol(pohon, 'Coba lagi'), undefined);
    assert.equal(panggilanRincian(klien).length, 1);
    layar.bongkar();
  });

  it('500: pesan dan "Coba lagi" memuat ulang hanya rincian ini (satu GET)', async () => {
    const { klien, layar } = pasangPanel({ [JALUR_30]: galat(500, { msg: 'Gangguan.' }) });
    await tunggu(layar.klien);
    const ulang = tombol(layar.render(), 'Coba lagi');
    assert.ok(ulang);
    klien.reset();
    ulang.props.onClick();
    await tunggu(layar.klien);
    assert.equal(panggilanRincian(klien).length, 1);
    layar.bongkar();
  });

  it('503 DASHBOARD_SIBUK: "Coba lagi" terkunci selama tenggat dan tidak mengunci penulisan tindak lanjut', async () => {
    const { layar } = pasangPanel({ [JALUR_30]: galat(503, { kode: 'DASHBOARD_SIBUK' }, { 'retry-after': '30' }) });
    await tunggu(layar.klien);
    assert.equal(tombol(layar.render(), 'Coba lagi').props.disabled, true);
    assert.equal(m.tenggat.penyimpanTenggat.sisaDetik('tulis'), 0);
    layar.bongkar();
  });

  it('403 mengalihkan lewat penjaga yang ada (kepala dicabut), bukan ditelan', async () => {
    const { layar } = pasangPanel({ [JALUR_30]: galat(403, { msg: 'Dilarang' }) });
    await tunggu(layar.klien);
    layar.render();
    assert.ok(layar.navigasi.length >= 1);
    layar.bongkar();
  });

  it('murid lain: tepat satu GET baru; murid yang sama dibuka lagi dalam waktu segar: tanpa GET baru', async () => {
    const { klien, layar } = pasangPanel({ [JALUR.rincianMurid(31)]: rincian({ murid: { ...RINCIAN.murid, siswa_id: 31 } }) });
    await tunggu(layar.klien);
    klien.reset();
    layar.render({ buka: true, userId: USER, murid: { siswaId: 31, nama: 'Murid Lain', kelas: 'X-B' }, rentang: null, onTutup: () => {} });
    await tunggu(layar.klien);
    assert.deepEqual(panggilanRincian(klien).map((p) => p.jalur), [JALUR.rincianMurid(31)]);
    klien.reset();
    layar.render({ buka: true, userId: USER, murid: MURID, rentang: null, onTutup: () => {} });
    await tunggu(layar.klien);
    assert.equal(panggilanRincian(klien).length, 0);
    layar.bongkar();
  });

  it('halaman: 25 baris tidak memuat rincian satu pun; "Lihat" dan nama hanya membuka panel untuk murid itu (kueri milik panel)', async () => {
    const klien = buatKlien({
      [JALUR.perhatian]: jawab(Array.from({ length: 25 }, (_v, i) => murid(i)), { jenis: 'beruntun', halaman: 1, limit: 25, ada_halaman_berikutnya: false }),
    });
    const layar = pasang(m.perhatian.MuridPerluPerhatianPage, {}, { jumlahKueri: 3 });
    await tunggu(layar.klien);
    assert.equal(panggilanRincian(klien).length, 0);
    const panel = () => cariNama(layar.render(), 'RincianMurid').props;
    assert.deepEqual([panel().buka, panel().murid], [false, null]);
    assert.equal(panggilanRincian(klien).length, 0);
    const lihat = cariSemua(layar.render(), (el) => el.props?.className === 'bt ph-bt ph-gh' && /^Lihat rincian/.test(el.props['aria-label'] ?? '')).find((el) => /Murid 3$/.test(el.props['aria-label']));
    assert.ok(lihat);
    lihat.props.onClick();
    assert.deepEqual([panel().buka, panel().murid.siswaId, panel().rentang], [true, 1003, null]);
    panel().onTutup();
    assert.equal(panel().buka, false);
    const nama = cariSemua(layar.render(), (el) => el.props?.className === 'ph-nb').find((el) => el.props.title === 'Murid 4');
    nama.props.onClick();
    assert.deepEqual([panel().buka, panel().murid.siswaId], [true, 1004]);
    // Tombol Tindak lanjut tetap membuka dialog penulisan, bukan panel.
    assert.equal(cariSemua(layar.render(), (_el, n) => n === 'TombolBuka').length, 10);
    layar.bongkar();
  });
});
