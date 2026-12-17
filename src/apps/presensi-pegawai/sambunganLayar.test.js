// Sambungan layar presensi: komponen dirender dangkal dengan hook tiruan, tetapi QueryClient nyata dan klien HTTP
// tiruan yang mencatat setiap permintaan. Menguji perilaku tombol, penjaga klik ganda, jeda 429, keadaan galat,
// satu panggilan untuk rekap berisi banyak pegawai, dan badan simpan pengaturan.
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient } from '@tanstack/react-query';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../utils/ujiKomponen.js';

let m;
before(async () => {
  m = await muatModulUji(
    {
      hariIni: 'src/views/apps/presensi-pegawai/PresensiHariIni.jsx',
      riwayat: 'src/views/apps/presensi-pegawai/RiwayatPresensi.jsx',
      kepala: 'src/views/apps/kepala-sekolah/kehadiran-pegawai/KehadiranPegawai.jsx',
      admin: 'src/views/apps/admin-sekolah/presensi-pegawai/PengaturanPresensiPegawai.jsx',
      koreksi: 'src/apps/presensi-pegawai/kepala/DialogKoreksi.jsx',
      jam: 'src/apps/presensi-pegawai/admin/DialogJamKerja.jsx',
      riwayatDialog: 'src/apps/presensi-pegawai/kepala/DialogRiwayatPegawai.jsx',
      panel: 'src/apps/presensi-pegawai/PanelKeadaan.jsx',
      cache: 'src/utils/cacheSesi.js',
      daftarRiwayat: 'src/apps/presensi-pegawai/DaftarRiwayat.jsx',
    },
    {
      tiruan: {
        '(^|/)axiosInstance(\\.js)?$': `export default {
          get: (...a) => globalThis.__klien.get(...a), post: (...a) => globalThis.__klien.post(...a),
          put: (...a) => globalThis.__klien.put(...a), delete: (...a) => globalThis.__klien.delete(...a),
        };`,
        'hooks/useSchoolTimezone$': "export const useSchoolTimezone = () => 'Asia/Jakarta';",
        'hooks/useLogout$': 'export default () => () => {};',
      },
    },
  );
});

const klienDibuat = [];
// `window` tiruan: mencatat pendengar beforeunload yang dipasang layar pengaturan.
const pendengarWindow = new Set();
globalThis.window = {
  addEventListener: (jenis, fn) => pendengarWindow.add(`${jenis}`) && pendengarWindow.add(fn),
  removeEventListener: (jenis, fn) => { pendengarWindow.delete(fn); if (![...pendengarWindow].some((x) => typeof x === 'function')) pendengarWindow.delete(jenis); },
};
after(() => { klienDibuat.forEach((qc) => qc.clear()); delete globalThis.window; });

const hariIni = (ekstra = {}) => ({
  tanggal: '2026-12-12', zona: 'Asia/Jakarta', keadaan: 'BISA_MASUK', status: null, jam_masuk: '07:00:00', jam_pulang: '15:00:00',
  masuk_at: null, pulang_at: null, terlambat_menit: null, hasil_lokasi: null, tanda: [], ...ekstra,
});
const galatHttp = (status, data, headers) => Object.assign(new Error('http'), { response: { status, data, headers } });

function pasang(komponen, {
  props = {}, kueri = { isPending: false, isError: false, data: null }, jawab, pengguna = {},
} = {}) {
  const permintaan = [];
  const kueriDipanggil = [];
  const mutasiDibuat = [];
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  klienDibuat.push(qc);
  const buat = (metode) => async (url, ...sisa) => {
    permintaan.push({ metode, url, sisa });
    const nilai = jawab ? jawab(metode, url, ...sisa) : { data: hariIni() };
    if (nilai instanceof Error) throw nilai;
    return { status: 200, data: { data: nilai } };
  };
  globalThis.__klien = { get: buat('get'), post: buat('post'), put: buat('put'), delete: buat('delete') };
  const mutasiKirim = [];
  globalThis.__uji = {
    queryClient: qc,
    state: { user: { userId: 7, accessToken: null, ...pengguna } },
    useQuery: (opsi) => { kueriDipanggil.push(opsi); return { refetch: () => {}, isFetching: false, ...kueri }; },
    useMutation: (opsi) => { mutasiDibuat.push(opsi); return { mutate: (isi) => mutasiKirim.push(isi), isPending: false }; },
  };
  const layar = renderDangkal(komponen, props);
  return { layar, permintaan, kueriDipanggil, mutasiDibuat, mutasiKirim, qc, pohon: () => layar.render() };
}

const tombolUtama = (pohon) => cariSemua(pohon, (el, n) => n === 'Button' && el.props.fullWidth && el.props.size === 'large')[0];
const adalahDisabled = (el) => Boolean(el.props.disabled);
const tunggu = (ms = 5) => new Promise((r) => { setTimeout(r, ms); });

describe('Presensi Hari Ini', () => {
  it('tombol mengikuti keadaan: hanya BISA_MASUK dan SUDAH_MASUK yang punya tombol', () => {
    const tanpaTombol = ['LIBUR', 'IZIN', 'SAKIT'];
    for (const keadaan of tanpaTombol) {
      const s = pasang(m.hariIni.default, { kueri: { isPending: false, isError: false, data: hariIni({ keadaan }) } });
      assert.equal(tombolUtama(s.pohon()), undefined, keadaan);
      s.layar.bongkar();
    }
    const masuk = pasang(m.hariIni.default, { kueri: { isPending: false, isError: false, data: hariIni() } });
    assert.equal(teksPohon(tombolUtama(masuk.pohon())), 'Masuk');
    masuk.layar.bongkar();
    const pulang = pasang(m.hariIni.default, {
      kueri: { isPending: false, isError: false, data: hariIni({ keadaan: 'SUDAH_MASUK', status: 'IZIN', masuk_at: '2026-12-12T00:05:00Z' }) },
    });
    assert.equal(teksPohon(tombolUtama(pulang.pohon())), 'Pulang');
    pulang.layar.bongkar();
  });

  it('Pulang terkunci selama server belum mengizinkan; sesudah pulang tampil "Selesai" yang tidak bisa diklik', () => {
    const sudah = hariIni({
      keadaan: 'SUDAH_MASUK', status: 'TERLAMBAT', masuk_at: '2026-12-12T00:05:00Z', boleh_pulang: false, waktu_server: '2026-12-12T09:00:00+07:00',
    });
    const kunci = pasang(m.hariIni.default, { kueri: { isPending: false, isError: false, data: sudah } });
    const pohon = kunci.pohon();
    assert.equal(teksPohon(tombolUtama(pohon)), 'Pulang');
    assert.equal(adalahDisabled(tombolUtama(pohon)), true);
    assert.match(teksPohon(pohon), /Presensi pulang dibuka pukul 15:00\./);
    assert.equal(cariNama(pohon, 'ChipStatusPresensi').props.status, 'TERLAMBAT');
    kunci.layar.bongkar();
    const selesai = pasang(m.hariIni.default, { kueri: { isPending: false, isError: false, data: hariIni({ keadaan: 'SELESAI', status: 'HADIR' }) } });
    assert.equal(teksPohon(tombolUtama(selesai.pohon())), 'Selesai');
    assert.equal(adalahDisabled(tombolUtama(selesai.pohon())), true);
    selesai.layar.bongkar();
  });

  it('Pulang yang sudah dibuka menyebut jam pulang; server baru tidak dikirimi ulang', async () => {
    const data = hariIni({
      keadaan: 'SUDAH_MASUK', status: 'HADIR', masuk_at: '2026-12-12T00:05:00Z', boleh_pulang: true, waktu_server: '2026-12-12T16:00:00+07:00',
    });
    const s = pasang(m.hariIni.default, {
      kueri: { isPending: false, isError: false, data }, jawab: () => galatHttp(400, { kode: 'MASUKAN_TIDAK_SAH' }),
    });
    assert.match(teksPohon(s.pohon()), /Presensi pulang sudah dibuka sejak pukul 15:00\./);
    await tombolUtama(s.pohon()).props.onClick();
    assert.equal(s.permintaan.filter((p) => p.metode === 'post').length, 1);
    s.layar.bongkar();
  });

  it('penolakan lokasi: msg server diikuti arahan, tanpa mengirim ulang', async () => {
    const s = pasang(m.hariIni.default, {
      kueri: { isPending: false, isError: false, data: hariIni() },
      jawab: () => galatHttp(409, { msg: 'Lokasi wajib disertakan.', kode: 'LOKASI_WAJIB' }),
    });
    await tombolUtama(s.pohon()).props.onClick();
    assert.match(teksPohon(s.pohon()), /Lokasi wajib disertakan\. Lokasi belum terbaca\./);
    assert.equal(s.permintaan.filter((p) => p.metode === 'post').length, 1);
    s.layar.bongkar();
  });

  it('satu panggilan baca dengan kunci memuat pengguna; tanpa polling', () => {
    const s = pasang(m.hariIni.default, { kueri: { isPending: false, isError: false, data: hariIni() } });
    s.pohon();
    assert.ok(s.kueriDipanggil.length >= 1);
    for (const opsi of s.kueriDipanggil) {
      assert.deepEqual(opsi.queryKey, ['presensi-pegawai', 7, 'hari-ini']);
      assert.equal(Object.hasOwn(opsi, 'refetchInterval'), false);
    }
    s.layar.bongkar();
  });

  it('Masuk tanpa geolokasi mengirim badan kosong; klik ganda hanya satu permintaan; hasil dipasang dari jawaban', async () => {
    const s = pasang(m.hariIni.default, {
      kueri: { isPending: false, isError: false, data: hariIni() },
      jawab: () => hariIni({ keadaan: 'SUDAH_MASUK', status: 'HADIR', masuk_at: '2026-12-12T00:05:00Z', hasil_lokasi: 'TIDAK_ADA' }),
    });
    const { onClick } = tombolUtama(s.pohon()).props;
    const a = onClick();
    const b = onClick();
    await Promise.all([a, b]);
    await tunggu();
    const kiriman = s.permintaan.filter((p) => p.metode === 'post');
    assert.equal(kiriman.length, 1, 'kontrol: klik ganda tidak mengirim dua kali');
    assert.equal(kiriman[0].url, '/api/v1/presensi-pegawai/masuk');
    assert.deepEqual(kiriman[0].sisa[0], {});
    assert.equal(s.qc.getQueryData(['presensi-pegawai', 7, 'hari-ini']).keadaan, 'SUDAH_MASUK');
    assert.equal(s.permintaan.filter((p) => p.metode === 'get').length, 0, 'tidak ada panggilan baca tambahan');
    const teks = teksPohon(s.pohon());
    assert.match(teks, /Masuk tercatat pukul 07:05 WIB\./);
    assert.match(teks, /lokasi tidak disertakan/);
    s.layar.bongkar();
  });

  it('klik ulang sesudah selesai dapat mengirim lagi (kontrol positif penjaga)', async () => {
    const s = pasang(m.hariIni.default, { kueri: { isPending: false, isError: false, data: hariIni() } });
    await tombolUtama(s.pohon()).props.onClick();
    await tombolUtama(s.pohon()).props.onClick();
    assert.equal(s.permintaan.filter((p) => p.metode === 'post').length, 2);
    s.layar.bongkar();
  });

  it('429: teks baku, tombol terkunci selama jeda Retry-After, tanpa memuat ulang', async () => {
    const s = pasang(m.hariIni.default, {
      kueri: { isPending: false, isError: false, data: hariIni() },
      jawab: () => galatHttp(429, { msg: 'Terlalu banyak permintaan presensi.', kode: 'BATAS_LAJU_PRESENSI' }, { 'retry-after': '17' }),
    });
    await tombolUtama(s.pohon()).props.onClick();
    const pohon = s.pohon();
    assert.match(teksPohon(pohon), /Terlalu sering, coba lagi sebentar/);
    const tombol = tombolUtama(pohon);
    assert.equal(adalahDisabled(tombol), true);
    assert.equal(tombol.props['aria-disabled'], true);
    assert.match(teksPohon(tombol), /Coba lagi dalam 1[67] detik/);
    // klik saat terkunci tidak mengirim
    await tombol.props.onClick();
    assert.equal(s.permintaan.filter((p) => p.metode === 'post').length, 1);
    s.layar.bongkar();
  });

  it('409 menampilkan msg server dan menandai keadaan hari ini usang untuk diambil ulang', async () => {
    const s = pasang(m.hariIni.default, {
      kueri: { isPending: false, isError: false, data: hariIni() },
      jawab: () => galatHttp(409, { msg: 'Hari ini libur.', kode: 'LIBUR' }),
    });
    s.qc.setQueryData(['presensi-pegawai', 7, 'hari-ini'], hariIni());
    await tombolUtama(s.pohon()).props.onClick();
    assert.match(teksPohon(s.pohon()), /Hari ini libur\./);
    assert.equal(s.qc.getQueryState(['presensi-pegawai', 7, 'hari-ini']).isInvalidated, true);
    s.layar.bongkar();
  });

  it('fitur mati: keadaan baku "Presensi belum diaktifkan di sekolah ini"', () => {
    const galat = Object.assign(new Error('x'), { pesanPengguna: 'Fitur presensi_pegawai tidak aktif untuk sekolah ini.', fiturMati: true });
    const s = pasang(m.hariIni.default, { kueri: { isPending: false, isError: true, error: galat } });
    const panel = cariNama(s.pohon(), 'PanelGalat');
    assert.equal(panel.props.judulFiturMati, 'Presensi belum diaktifkan di sekolah ini');
    assert.equal(panel.props.galat.fiturMati, true);
    s.layar.bongkar();
  });

  it('teks baku pemantauan tampil dan tidak ada kata "Anda"', () => {
    const s = pasang(m.hariIni.default, { kueri: { isPending: false, isError: false, data: hariIni() } });
    const pohon = s.pohon();
    assert.ok(cariNama(pohon, 'CatatanPemantauan'));
    assert.doesNotMatch(teksPohon(pohon), /\banda\b/i);
    s.layar.bongkar();
  });
});

describe('Riwayat pegawai', () => {
  it('satu kunci per bulan dan bulan bawaan menurut zona sekolah', () => {
    const s = pasang(m.riwayat.default, { kueri: { isPending: false, isError: false, data: { zona: 'Asia/Jakarta', daftar: [] } } });
    const pohon = s.pohon();
    const kunci = s.kueriDipanggil.at(-1).queryKey;
    assert.deepEqual(kunci.slice(0, 3), ['presensi-pegawai', 7, 'riwayat']);
    assert.match(kunci[3], /^\d{4}-\d{2}$/);
    cariNama(pohon, 'PemilihBulan').props.onUbah('2026-11');
    s.pohon();
    assert.deepEqual(s.kueriDipanggil.at(-1).queryKey, ['presensi-pegawai', 7, 'riwayat', '2026-11']);
    assert.match(teksPohon(pohon), /Belum ada catatan presensi pada bulan ini\./);
    s.layar.bongkar();
  });
});

describe('Kehadiran Pegawai (kepala sekolah)', () => {
  const rekap = (n) => ({
    tanggal: '2026-12-12', zona: 'Asia/Jakarta', ringkasan: { total: n, HADIR: n },
    daftar: Array.from({ length: n }, (_, i) => ({
      pegawai_id: i + 1, nama: i % 2 ? `Budi ${i}` : `Ayu ${i}`, kategori: i % 2 ? 'Staf' : 'Guru', status: 'HADIR',
    })),
  });

  // Daftar pegawai aktif (sekolah tanpa presensi) selalu dipasang tetapi nonaktif di luar keadaan itu: tidak meminta apa pun.
  const kueriAktif = (s) => s.kueriDipanggil.filter((o) => o.enabled !== false);

  it('40 pegawai = satu kueri (tanpa N+1); saringan bekerja di sisi klien tanpa kueri baru', () => {
    const s = pasang(m.kepala.default, { kueri: { isPending: false, isError: false, data: rekap(40) } });
    let pohon = s.pohon();
    const baris = () => cariNama(pohon, 'TabelPegawai').props.daftar.length;
    assert.equal(baris(), 10);
    cariSemua(pohon, (el) => el.type === 'button' && teksPohon(el) === 'Tampilkan semua 40 pegawai')[0].props.onClick();
    pohon = s.pohon();
    assert.equal(baris(), 40);
    const jumlahKueri = kueriAktif(s).length;
    assert.equal(new Set(kueriAktif(s).map((o) => JSON.stringify(o.queryKey))).size, 1);
    assert.equal(kueriAktif(s)[0].queryKey[2], 'rekap');
    cariSemua(pohon, (el) => el.props.id === 'cari-pegawai')[0].props.onChange({ target: { value: 'budi' } });
    pohon = s.pohon();
    assert.equal(baris(), 20);
    assert.ok(kueriAktif(s).slice(jumlahKueri).every((o) => o.queryKey[3] === kueriAktif(s)[0].queryKey[3]), 'kunci tidak berubah');
    assert.equal(s.permintaan.length, 0);
    assert.match(teksPohon(pohon), /20 dari 40 pegawai/);
    s.layar.bongkar();
  });

  it('tanggal kosong atau sesudah hari ini tidak memicu kueri baru; tanggal lampau memuat satu kali', () => {
    const s = pasang(m.kepala.default, { kueri: { isPending: false, isError: false, data: rekap(2) } });
    let pohon = s.pohon();
    const awal = kueriAktif(s)[0].queryKey[3];
    const pemilih = () => cariNama(pohon, 'NavigasiTanggal').props;
    for (const nilai of ['', '2099-01-01']) {
      pemilih().onUbah(nilai);
      pohon = s.pohon();
      assert.equal(kueriAktif(s).at(-1).queryKey[3], awal);
    }
    pemilih().onUbah('2026-12-01');
    pohon = s.pohon();
    assert.equal(kueriAktif(s).at(-1).queryKey[3], '2026-12-01');
    s.layar.bongkar();
  });

  it('teks baku pemantauan ada di kepala layar; hari libur tampil sebagai libur', () => {
    const data = rekap(2);
    data.daftar.forEach((b) => { b.status = 'LIBUR'; });
    const s = pasang(m.kepala.default, { kueri: { isPending: false, isError: false, data } });
    const pohon = s.pohon();
    assert.ok(cariNama(pohon, 'CatatanPemantauan'));
    assert.equal(cariNama(pohon, 'RingkasanPegawai').props.libur, true);
    s.layar.bongkar();
  });

  it('membuang cache kehadiran saat layar ditinggalkan', () => {
    const s = pasang(m.kepala.default, { kueri: { isPending: false, isError: false, data: rekap(1) } });
    s.qc.setQueryData(['kehadiran-pegawai', 7, 'rekap', '2026-12-12'], rekap(1));
    s.qc.setQueryData(['presensi-pegawai', 7, 'hari-ini'], hariIni());
    s.pohon();
    s.layar.bongkar();
    assert.equal(s.qc.getQueryData(['kehadiran-pegawai', 7, 'rekap', '2026-12-12']), undefined);
    assert.ok(s.qc.getQueryData(['presensi-pegawai', 7, 'hari-ini']), 'data lain tidak ikut dibuang');
  });
});

describe('Dialog koreksi', () => {
  const propsDasar = { buka: true, nama: 'Ayu', pegawaiId: 7, zona: 'Asia/Jakarta', awal: { tanggal: '2026-12-11', masuk: '07:10', pulang: '15:05' }, onTutup: () => {}, onBerhasil: () => {} };

  it('isian sah mengirim badan dengan offset zona; alasan pendek tidak mengirim', () => {
    const s = pasang(m.koreksi.default, { props: propsDasar });
    let pohon = s.pohon();
    const ubahAlasan = (nilai) => cariSemua(pohon, (el) => el.props.id === 'koreksi-alasan')[0].props.onChange({ target: { value: nilai } });
    const simpan = () => cariSemua(pohon, (el, n) => n === 'Button' && el.props.variant === 'contained')[0].props.onClick();
    ubahAlasan('abc'); pohon = s.pohon(); simpan();
    assert.equal(s.mutasiKirim.length, 0);
    ubahAlasan('  Lupa menekan Masuk  '); pohon = s.pohon(); simpan();
    assert.deepEqual(s.mutasiKirim[0], {
      pegawai_id: 7, tanggal: '2026-12-11', masuk_at: '2026-12-11T07:10:00+07:00', pulang_at: '2026-12-11T15:05:00+07:00', alasan: 'Lupa menekan Masuk',
    });
    s.layar.bongkar();
  });

  it('memuat peringatan baku sebelum simpan', () => {
    const s = pasang(m.koreksi.default, { props: propsDasar });
    assert.match(teksPohon(cariSemua(s.pohon(), (el) => el.props?.className === 'kx-nt')[0]), /Koreksi dicatat dan pegawai diberi tahu\./);
    s.layar.bongkar();
  });
});

describe('Pengaturan admin', () => {
  const data = (ekstra = {}) => ({ lintang: -6.2, bujur: 106.8, radius_m: 150, jam_kerja: null, ...ekstra });
  const jamServer = { id: 'j1', jam_masuk: '07:00:00', jam_pulang: '15:00:00', toleransi_menit: 15, hari_kerja: [1, 2, 3, 4, 5], berlaku_mulai: null, berlaku_sampai: null };

  it('perubahan titik saja: badan tanpa jam_kerja dan tanpa toleransi di tingkat teratas', () => {
    const halaman = pasang(m.admin.default, { kueri: { isPending: false, isError: false, data: data() } });
    const form = cariNama(halaman.pohon(), 'FormPengaturan');
    const s = pasang(form.type, { props: form.props });
    let pohon = s.pohon();
    cariSemua(pohon, (el) => el.props.id === 'titik-radius')[0].props.onChange({ target: { value: '200' } });
    pohon = s.pohon();
    pohon.props.onSubmit({ preventDefault: () => {} });
    assert.deepEqual(s.mutasiKirim[0], { lintang: -6.2, bujur: 106.8, radius_m: 200 });
    halaman.layar.bongkar();
    s.layar.bongkar();
  });

  it('titik tidak lengkap atau radius di luar batas tidak mengirim', () => {
    const halaman = pasang(m.admin.default, { kueri: { isPending: false, isError: false, data: data() } });
    const form = cariNama(halaman.pohon(), 'FormPengaturan');
    const s = pasang(form.type, { props: form.props });
    let pohon = s.pohon();
    cariSemua(pohon, (el) => el.props.id === 'titik-bujur')[0].props.onChange({ target: { value: '' } });
    pohon = s.pohon();
    pohon.props.onSubmit({ preventDefault: () => {} });
    assert.equal(s.mutasiKirim.length, 0);
    pohon = s.pohon();
    assert.match(teksPohon(cariSemua(pohon, (el) => el.props.id === 'titik-bujur')[0].props.helperText ?? ''), /wajib/);
    halaman.layar.bongkar();
    s.layar.bongkar();
  });

  it('jam bawaan berubah dikirim di jam_kerja dengan toleransi di dalamnya', () => {
    const halaman = pasang(m.admin.default, { kueri: { isPending: false, isError: false, data: data({ jam_kerja: jamServer }) } });
    const form = cariNama(halaman.pohon(), 'FormPengaturan');
    const s = pasang(form.type, { props: form.props });
    let pohon = s.pohon();
    cariNama(pohon, 'IsianJam').props.onUbah({ toleransi_menit: '10' });
    pohon = s.pohon();
    pohon.props.onSubmit({ preventDefault: () => {} });
    assert.deepEqual(s.mutasiKirim[0], {
      lintang: -6.2, bujur: 106.8, radius_m: 150,
      jam_kerja: { jam_masuk: '07:00', jam_pulang: '15:00', toleransi_menit: 10, hari_kerja: [1, 2, 3, 4, 5] },
    });
    halaman.layar.bongkar();
    s.layar.bongkar();
  });

  it('perubahan belum tersimpan ditandai dan dijaga beforeunload', () => {
    const halaman = pasang(m.admin.default, { kueri: { isPending: false, isError: false, data: data() } });
    const form = cariNama(halaman.pohon(), 'FormPengaturan');
    const s = pasang(form.type, { props: form.props });
    let pohon = s.pohon();
    assert.doesNotMatch(teksPohon(pohon), /belum disimpan/);
    assert.equal(pendengarWindow.has('beforeunload'), false);
    cariSemua(pohon, (el) => el.props.id === 'titik-lintang')[0].props.onChange({ target: { value: '-6.3' } });
    pohon = s.pohon();
    assert.match(teksPohon(pohon), /Ada perubahan yang belum disimpan\./);
    assert.equal(pendengarWindow.has('beforeunload'), true, 'penjaga tutup tab terpasang');
    // kembali ke nilai awal melepas penjaga
    cariSemua(pohon, (el) => el.props.id === 'titik-lintang')[0].props.onChange({ target: { value: '-6.2' } });
    s.pohon();
    assert.equal(pendengarWindow.has('beforeunload'), false);
    halaman.layar.bongkar();
    s.layar.bongkar();
  });

  it('teks keterangan admin tidak melihat kehadiran tampil', () => {
    const halaman = pasang(m.admin.default, { kueri: { isPending: false, isError: false, data: data() } });
    const catatan = cariNama(halaman.pohon(), 'CatatanPemantauan');
    assert.equal(catatan.props.teks, 'Kehadiran pegawai hanya dapat dilihat kepala sekolah');
    halaman.layar.bongkar();
  });
});


// ---------------------------------------------------------------------------------------------
// Perbaikan hasil tinjauan
// ---------------------------------------------------------------------------------------------
const elemenTiruan = () => ({ tagName: 'BUTTON', focus() {}, closest: () => null, isConnected: true });
const tombolDengan = (pohon, teks) => cariSemua(pohon, (el, n) => n === 'Button' && teksPohon(el).includes(teks))[0];

describe('PanelGalat dan Masuk kembali', () => {
  const galatSesi = Object.assign(new Error('x'), { pesanUser: '', pesanPengguna: 'Masuk kembali melalui web untuk menggunakan Presensi Pegawai.', perluMasukUlang: true });

  it('dengan penangan: tombol Masuk kembali memanggilnya', () => {
    let dipanggil = 0;
    const s = pasang(m.panel.PanelGalat, { props: { galat: galatSesi, judulFiturMati: 'x', onMasukUlang: () => { dipanggil += 1; } } });
    const tombol = tombolDengan(cariNama(s.pohon(), 'Alert').props.action, 'Masuk kembali');
    tombol.props.onClick();
    assert.equal(dipanggil, 1);
    s.layar.bongkar();
  });

  it('tanpa penangan: tidak ada tombol aktif yang tidak berbuat apa-apa', () => {
    const s = pasang(m.panel.PanelGalat, { props: { galat: galatSesi, judulFiturMati: 'x' } });
    const aksi = cariNama(s.pohon(), 'Alert').props.action;
    assert.equal(aksi, null);
    s.layar.bongkar();
  });

  it('galat akses biasa (403 tanpa kode) menampilkan msg dan tombol Coba lagi, bukan keadaan fitur mati', () => {
    const galat = Object.assign(new Error('x'), { pesanPengguna: 'Akses ditolak', fiturMati: false });
    let ulang = 0;
    const s = pasang(m.panel.PanelGalat, { props: { galat, judulFiturMati: 'Presensi belum diaktifkan di sekolah ini', onUlang: () => { ulang += 1; } } });
    const pohon = s.pohon();
    assert.doesNotMatch(teksPohon(pohon), /belum diaktifkan/);
    assert.match(teksPohon(pohon), /Akses ditolak/);
    tombolDengan(cariNama(pohon, 'Alert').props.action, 'Coba lagi').props.onClick();
    assert.equal(ulang, 1);
    s.layar.bongkar();
  });
});

describe('DialogRiwayatPegawai', () => {
  const pegawai = { pegawai_id: 7, nama: 'Ayu', kategori: 'Guru' };
  const props = (ekstra = {}) => ({ buka: true, userId: 7, pegawai, zona: 'Asia/Jakarta', onTutup: () => {}, onKoreksi: () => {}, ...ekstra });

  it('meneruskan onMasukUlang ke PanelGalat saat sesi perlu masuk ulang', () => {
    const galat = Object.assign(new Error('x'), { pesanPengguna: 'Masuk kembali melalui web.', perluMasukUlang: true });
    const keluar = () => {};
    const s = pasang(m.riwayatDialog.default, { props: props({ onMasukUlang: keluar }), kueri: { isPending: false, isError: true, error: galat } });
    assert.equal(cariNama(s.pohon(), 'PanelGalat').props.onMasukUlang, keluar);
    s.layar.bongkar();
  });

  it('satu kueri untuk SATU pegawai; Koreksi per baris membawa tanggal dan jam di zona sekolah', () => {
    const data = {
      zona: 'Asia/Jakarta',
      daftar: [{ id: null, tanggal: '2026-12-10', status: 'BELUM_PRESENSI', masuk_at: null, pulang_at: null }, { id: 'u1', tanggal: '2026-12-11', status: 'HADIR', masuk_at: '2026-12-11T00:10:00Z', pulang_at: '2026-12-11T08:00:00Z' }],
    };
    const diminta = [];
    const s = pasang(m.riwayatDialog.default, { props: props({ onKoreksi: (awal, el) => diminta.push([awal, el]) }), kueri: { isPending: false, isError: false, data } });
    const pohon = s.pohon();
    assert.equal(new Set(s.kueriDipanggil.map((o) => JSON.stringify(o.queryKey))).size, 1);
    assert.deepEqual(s.kueriDipanggil[0].queryKey.slice(0, 4), ['kehadiran-pegawai', 7, 'riwayat-pegawai', 7]);
    const el = elemenTiruan();
    cariNama(pohon, 'RincianHarian').props.onKoreksi(data.daftar[1], el);
    assert.deepEqual(diminta[0], [{ tanggal: '2026-12-11', masuk: '07:10', pulang: '15:00' }, el]);
    s.layar.bongkar();
  });

  it('panel samping Sesi; tombol rentang memuat ulang satu kueri; hitungan status dari daftar yang dimuat', () => {
    const data = { zona: 'Asia/Jakarta', daftar: ['HADIR', 'TERLAMBAT', 'IZIN', 'LIBUR'].map((status, i) => ({ id: `u${i}`, tanggal: `2026-12-0${i + 1}`, status, masuk_at: null, pulang_at: null })) };
    const s = pasang(m.riwayatDialog.default, { props: props(), kueri: { isPending: false, isError: false, data } });
    let pohon = s.pohon();
    assert.ok(cariNama(pohon, 'PanelSamping').props.buka);
    const ringkas = cariNama(pohon, 'Ringkas');
    // Tanpa hook, jadi bisa dipanggil langsung.
    assert.match(teksPohon(cariSemua(ringkas.type(ringkas.props), (el) => el.props.className === 'pg-st5')[0]), /2Hadir1Terlambat1Izin0Sakit0Belum/);
    const awal = JSON.stringify(s.kueriDipanggil.at(-1).queryKey);
    cariSemua(pohon, (el) => el.type === 'button' && teksPohon(el) === '60 hari')[0].props.onClick();
    pohon = s.pohon();
    assert.notEqual(JSON.stringify(s.kueriDipanggil.at(-1).queryKey), awal);
    s.layar.bongkar();
  });

  it('rentang lebih dari 93 hari ditolak di klien tanpa kueri baru', () => {
    const s = pasang(m.riwayatDialog.default, { props: props(), kueri: { isPending: false, isError: false, data: { zona: 'Asia/Jakarta', daftar: [] } } });
    let pohon = s.pohon();
    const awal = JSON.stringify(s.kueriDipanggil.at(-1).queryKey);
    cariSemua(pohon, (el) => el.props.id === 'riwayat-dari')[0].props.onChange('2025-01-01');
    pohon = s.pohon();
    tombolDengan(pohon, 'Terapkan').props.onClick();
    pohon = s.pohon();
    assert.match(teksPohon(pohon), /Rentang paling lama 93 hari/);
    assert.equal(JSON.stringify(s.kueriDipanggil.at(-1).queryKey), awal);
    s.layar.bongkar();
  });
});

describe('DaftarRiwayat', () => {
  it('key baris = tanggal, tetap sama saat id berganti dari null ke UUID sesudah koreksi', () => {
    const kunci = (daftar) => {
      const s = pasang(m.daftarRiwayat.default, { props: { daftar, zona: 'Asia/Jakarta' } });
      const hasil = cariSemua(s.pohon(), (el) => el.props.component === 'li').map((el) => el.key);
      s.layar.bongkar();
      return hasil;
    };
    const sebelum = kunci([{ id: null, tanggal: '2026-12-10', status: 'BELUM_PRESENSI' }, { id: 'a', tanggal: '2026-12-11', status: 'HADIR' }]);
    const sesudah = kunci([{ id: 'baru', tanggal: '2026-12-10', status: 'HADIR' }, { id: 'a', tanggal: '2026-12-11', status: 'HADIR' }]);
    assert.deepEqual(sebelum, ['2026-12-10', '2026-12-11']);
    assert.deepEqual(sesudah, sebelum);
  });
});

describe('sebutan jabatan kepala menurut bentuk pendidikan sekolah (SS-W)', () => {
  const TERISI = { isPending: false, isError: false, data: { tanggal: '2026-12-12', zona: 'Asia/Jakarta', ringkasan: { total: 0 }, daftar: [] } };
  const BARIS_KOREKSI = [{ id: 'a', tanggal: '2026-12-11', status: 'HADIR', koreksi: { alasan: 'Lupa presensi' } }];
  const kasus = [['MTs', 'madrasah'], ['MI', 'madrasah'], ['MA', 'madrasah'], ['SMA', 'sekolah'], ['SD', 'sekolah'], [null, 'sekolah'], ['XYZ', 'sekolah']];
  const jabatan = (jenis) => (jenis === 'madrasah' ? 'kepala madrasah' : 'kepala sekolah');

  it('layar Kehadiran Pegawai: deskripsi halaman mengikuti bentuk (kontrol positif: madrasah dan bukan madrasah)', () => {
    kasus.forEach(([bentuk, jenis]) => {
      const s = pasang(m.kepala.default, { kueri: TERISI, pengguna: { bentukPendidikan: bentuk } });
      assert.equal(cariNama(s.pohon(), 'HalamanKepsek').props.keterangan, `Rekap kehadiran pegawai untuk ${jabatan(jenis)}`, String(bentuk));
      s.layar.bongkar();
    });
    const lama = pasang(m.kepala.default, { kueri: TERISI });
    assert.equal(cariNama(lama.pohon(), 'HalamanKepsek').props.keterangan, 'Rekap kehadiran pegawai untuk kepala sekolah', 'sesi lama tanpa bidang');
    lama.layar.bongkar();
  });

  it('layar admin: keterangan "hanya dapat dilihat" menyebut jabatan menurut bentuk', () => {
    kasus.forEach(([bentuk, jenis]) => {
      const s = pasang(m.admin.default, { kueri: TERISI, pengguna: { bentukPendidikan: bentuk } });
      assert.equal(cariNama(s.pohon(), 'CatatanPemantauan').props.teks, `Kehadiran pegawai hanya dapat dilihat ${jabatan(jenis)}`, String(bentuk));
      s.layar.bongkar();
    });
  });

  it('daftar riwayat: penanda koreksi menyebut jabatan; tanpa alasan tetap "Dikoreksi"', () => {
    const teks = (bentuk, tampilkanAlasanKoreksi) => {
      const s = pasang(m.daftarRiwayat.default, {
        props: { daftar: BARIS_KOREKSI, zona: 'Asia/Jakarta', tampilkanAlasanKoreksi }, pengguna: { bentukPendidikan: bentuk },
      });
      const hasil = teksPohon(s.pohon());
      s.layar.bongkar();
      return hasil;
    };
    assert.match(teks('MTs', true), /Dikoreksi oleh kepala madrasah/);
    assert.match(teks('SMK', true), /Dikoreksi oleh kepala sekolah/);
    assert.match(teks(undefined, true), /Dikoreksi oleh kepala sekolah/);
    assert.doesNotMatch(teks('MTs', true), /kepala sekolah/);
    assert.doesNotMatch(teks('MTs', false), /Dikoreksi oleh/);
    assert.match(teks('MTs', false), /Dikoreksi/);
  });
});

describe('FormPengaturan: titik dan jam dinilai terpisah', () => {
  const jamServer = { id: 'j1', jam_masuk: '07:00:00', jam_pulang: '15:00:00', toleransi_menit: 15, hari_kerja: [1, 2, 3, 4, 5], berlaku_mulai: null, berlaku_sampai: null };
  const dataAwal = { lintang: -6.2, bujur: 106.8, radius_m: 150, jam_kerja: jamServer };

  it('titik kotor lalu jam bawaan berubah dari daftar: Simpan tidak menimpa jam dengan nilai lama', () => {
    const halaman = pasang(m.admin.default, { kueri: { isPending: false, isError: false, data: dataAwal } });
    const form = cariNama(halaman.pohon(), 'FormPengaturan');
    const f = pasang(form.type, { props: form.props });
    let pohon = f.pohon();
    cariSemua(pohon, (el) => el.props.id === 'titik-radius')[0].props.onChange({ target: { value: '300' } });
    pohon = f.pohon();
    // jam bawaan diubah lewat daftar di bawah: server kini 08:00 sampai 16:00, toleransi 5
    const jamBaru = { ...jamServer, jam_masuk: '08:00:00', jam_pulang: '16:00:00', toleransi_menit: 5 };
    pohon = f.layar.render({ ...form.props, data: { ...dataAwal, jam_kerja: jamBaru } });
    assert.equal(cariNama(pohon, 'IsianJam').props.isian.jam_masuk, '08:00', 'jam bersih mengikuti server');
    assert.equal(cariSemua(pohon, (el) => el.props.id === 'titik-radius')[0].props.value, '300', 'titik kotor dipertahankan');
    pohon.props.onSubmit({ preventDefault: () => {} });
    assert.deepEqual(f.mutasiKirim[0], { lintang: -6.2, bujur: 106.8, radius_m: 300 }, 'tanpa jam_kerja lama');
    halaman.layar.bongkar();
    f.layar.bongkar();
  });

  it('jam kotor dipertahankan saat titik bersih mengikuti server (sebaliknya)', () => {
    const halaman = pasang(m.admin.default, { kueri: { isPending: false, isError: false, data: dataAwal } });
    const form = cariNama(halaman.pohon(), 'FormPengaturan');
    const f = pasang(form.type, { props: form.props });
    let pohon = f.pohon();
    cariNama(pohon, 'IsianJam').props.onUbah({ toleransi_menit: '9' });
    pohon = f.pohon();
    pohon = f.layar.render({ ...form.props, data: { ...dataAwal, lintang: -7, bujur: 110, radius_m: 200 } });
    assert.equal(cariSemua(pohon, (el) => el.props.id === 'titik-lintang')[0].props.value, '-7', 'titik bersih mengikuti server');
    assert.equal(cariNama(pohon, 'IsianJam').props.isian.toleransi_menit, '9', 'jam kotor dipertahankan');
    halaman.layar.bongkar();
    f.layar.bongkar();
  });

  it('semua bersih: keduanya mengikuti server', () => {
    const halaman = pasang(m.admin.default, { kueri: { isPending: false, isError: false, data: dataAwal } });
    const form = cariNama(halaman.pohon(), 'FormPengaturan');
    const f = pasang(form.type, { props: form.props });
    f.pohon();
    const pohon = f.layar.render({ ...form.props, data: { ...dataAwal, radius_m: 400, jam_kerja: { ...jamServer, toleransi_menit: 3 } } });
    assert.equal(cariSemua(pohon, (el) => el.props.id === 'titik-radius')[0].props.value, '400');
    assert.equal(cariNama(pohon, 'IsianJam').props.isian.toleransi_menit, '3');
    halaman.layar.bongkar();
    f.layar.bongkar();
  });
});

describe('DialogKoreksi: 429 dan 503', () => {
  const propsDasar = { buka: true, nama: 'Ayu', pegawaiId: 7, zona: 'Asia/Jakarta', awal: { tanggal: '2026-12-11', masuk: '07:10', pulang: '' }, onTutup: () => {}, onBerhasil: () => {} };
  const simpan = (pohon) => cariSemua(pohon, (el, n) => n === 'Button' && el.props.variant === 'contained')[0];

  it('429: tombol Simpan koreksi terkunci selama Retry-After dengan hitung mundur, lalu tidak mengirim', () => {
    const s = pasang(m.koreksi.default, { props: propsDasar });
    let pohon = s.pohon();
    cariSemua(pohon, (el) => el.props.id === 'koreksi-alasan')[0].props.onChange({ target: { value: 'Lupa menekan Masuk' } });
    pohon = s.pohon();
    s.mutasiDibuat.at(-1).onError(galatHttp(429, { msg: 'Terlalu banyak permintaan presensi.', kode: 'BATAS_LAJU_PRESENSI' }, { 'retry-after': '17' }));
    pohon = s.pohon();
    assert.match(teksPohon(pohon), /Terlalu sering, coba lagi sebentar/);
    const tombol = simpan(pohon);
    assert.equal(tombol.props.disabled, true);
    assert.equal(tombol.props['aria-disabled'], true);
    assert.match(teksPohon(tombol), /Coba lagi dalam 1[67] detik/);
    tombol.props.onClick();
    assert.equal(s.mutasiKirim.length, 0, 'tidak mengirim selama jeda');
    s.layar.bongkar();
  });

  it('kontrol positif: tanpa 429 tombol aktif dan mengirim', () => {
    const s = pasang(m.koreksi.default, { props: propsDasar });
    let pohon = s.pohon();
    cariSemua(pohon, (el) => el.props.id === 'koreksi-alasan')[0].props.onChange({ target: { value: 'Lupa menekan Masuk' } });
    pohon = s.pohon();
    assert.equal(simpan(pohon).props.disabled, false);
    simpan(pohon).props.onClick();
    assert.equal(s.mutasiKirim.length, 1);
    s.layar.bongkar();
  });

  it('503: pesan layanan tidak tersedia (tidak tertimpa hasil belum pasti) dan data dimuat ulang', () => {
    const s = pasang(m.koreksi.default, { props: propsDasar });
    s.qc.setQueryData(['kehadiran-pegawai', 7, 'rekap', '2026-12-11'], { daftar: [] });
    s.pohon();
    s.mutasiDibuat.at(-1).onError(galatHttp(503, { msg: 'Layanan presensi sementara tidak tersedia.' }));
    const teks = teksPohon(s.pohon());
    assert.match(teks, /Layanan sementara tidak tersedia/);
    assert.doesNotMatch(teks, /mungkin sudah tersimpan/);
    assert.equal(s.qc.getQueryState(['kehadiran-pegawai', 7, 'rekap', '2026-12-11']).isInvalidated, true);
    s.layar.bongkar();
  });

  it('500 tetap menampilkan pesan hasil belum pasti', () => {
    const s = pasang(m.koreksi.default, { props: propsDasar });
    s.pohon();
    s.mutasiDibuat.at(-1).onError(galatHttp(500, { msg: 'Terjadi kesalahan.' }));
    assert.match(teksPohon(s.pohon()), /mungkin sudah tersimpan/);
    s.layar.bongkar();
  });
});

describe('DialogJamKerja', () => {
  const jamBawaan = { id: 'j1', jam_masuk: '07:00:00', jam_pulang: '15:00:00', toleransi_menit: 15, hari_kerja: [1, 2, 3, 4, 5], berlaku_mulai: null, berlaku_sampai: null };
  const dasar = { buka: true, adaBawaan: false, onTutup: () => {}, onBerhasil: () => {} };
  const simpan = (pohon) => cariSemua(pohon, (el, n) => n === 'Button' && el.props.variant === 'contained')[0];

  it('tambah jam bawaan pertama: badan dengan kedua batas null', () => {
    const s = pasang(m.jam.default, { props: dasar });
    simpan(s.pohon()).props.onClick();
    assert.deepEqual(s.mutasiKirim[0], {
      id: undefined,
      badan: { jam_masuk: '07:00', jam_pulang: '15:00', toleransi_menit: 15, hari_kerja: [1, 2, 3, 4, 5], berlaku_mulai: null, berlaku_sampai: null },
    });
    s.layar.bongkar();
  });

  it('sekolah sudah punya jam bawaan: bawaan dinonaktifkan dan periode khusus wajib tanggal berurutan', () => {
    const s = pasang(m.jam.default, { props: { ...dasar, adaBawaan: true } });
    let pohon = s.pohon();
    const bawaan = cariSemua(pohon, (el, n) => n === 'FormControlLabel' && el.props.value === 'BAWAAN')[0];
    assert.equal(bawaan.props.disabled, true);
    // periode tanpa tanggal tidak terkirim
    simpan(pohon).props.onClick();
    assert.equal(s.mutasiKirim.length, 0);
    pohon = s.pohon();
    assert.ok(cariSemua(pohon, (el) => el.props.id === 'jam-berlaku-mulai')[0].props.error);
    // tanggal selesai sebelum mulai
    cariSemua(pohon, (el) => el.props.id === 'jam-berlaku-mulai')[0].props.onChange('2027-03-09');
    cariSemua(s.pohon(), (el) => el.props.id === 'jam-berlaku-sampai')[0].props.onChange('2027-02-08');
    simpan(s.pohon()).props.onClick();
    assert.equal(s.mutasiKirim.length, 0);
    // urut: terkirim
    cariSemua(s.pohon(), (el) => el.props.id === 'jam-berlaku-mulai')[0].props.onChange('2027-02-08');
    cariSemua(s.pohon(), (el) => el.props.id === 'jam-berlaku-sampai')[0].props.onChange('2027-03-09');
    simpan(s.pohon()).props.onClick();
    assert.equal(s.mutasiKirim[0].badan.berlaku_mulai, '2027-02-08');
    assert.equal(s.mutasiKirim[0].badan.berlaku_sampai, '2027-03-09');
    s.layar.bongkar();
  });

  it('409 JAM_BAWAAN_SUDAH_ADA menampilkan msg server di dalam dialog', () => {
    const s = pasang(m.jam.default, { props: dasar });
    s.pohon();
    s.mutasiDibuat.at(-1).onError(galatHttp(409, { msg: 'Sekolah sudah memiliki jam kerja bawaan.', kode: 'JAM_BAWAAN_SUDAH_ADA' }));
    const alert = cariSemua(s.pohon(), (el, n) => n === 'Alert' && el.props.severity === 'error')[0];
    assert.equal(teksPohon(alert), 'Sekolah sudah memiliki jam kerja bawaan.');
    s.layar.bongkar();
  });

  it('503: pesan layanan tidak tersedia dan data pengaturan dimuat ulang', () => {
    const s = pasang(m.jam.default, { props: dasar });
    s.qc.setQueryData(['presensi-pengaturan', 7, 'jam-kerja'], []);
    s.pohon();
    s.mutasiDibuat.at(-1).onError(galatHttp(503, { msg: 'Layanan presensi sementara tidak tersedia.' }));
    const teks = teksPohon(s.pohon());
    assert.match(teks, /Layanan sementara tidak tersedia/);
    assert.doesNotMatch(teks, /mungkin sudah tersimpan/);
    assert.equal(s.qc.getQueryState(['presensi-pengaturan', 7, 'jam-kerja']).isInvalidated, true);
    s.layar.bongkar();
  });

  it('ubah jam bawaan: jenis terkunci, PUT ke jam yang dipilih (id disandikan) dengan batas null', async () => {
    const s = pasang(m.jam.default, { props: { ...dasar, jam: jamBawaan, adaBawaan: true } });
    const pohon = s.pohon();
    const fieldset = cariSemua(pohon, (el) => el.props.component === 'fieldset')[0];
    assert.equal(fieldset.props.disabled, true);
    simpan(pohon).props.onClick();
    assert.equal(s.mutasiKirim[0].id, 'j1');
    await s.mutasiDibuat.at(-1).mutationFn(s.mutasiKirim[0]);
    assert.equal(s.permintaan.at(-1).metode, 'put');
    assert.equal(s.permintaan.at(-1).url, '/api/v1/admin-sekolah/presensi-pegawai/jam-kerja/j1');
    s.layar.bongkar();
  });
});

describe('DaftarJamKerja: hapus', () => {
  const jamBawaan = { id: 'j1', jam_masuk: '07:00:00', jam_pulang: '15:00:00', toleransi_menit: 15, hari_kerja: [1, 2, 3, 4, 5], berlaku_mulai: null, berlaku_sampai: null };
  const periode = { ...jamBawaan, id: 'j2', jam_masuk: '08:00:00', berlaku_mulai: '2027-02-08', berlaku_sampai: '2027-03-09' };
  const siapkan = () => {
    const halaman = pasang(m.admin.default, { kueri: { isPending: false, isError: false, data: { lintang: null, bujur: null, radius_m: 150, jam_kerja: jamBawaan } } });
    const daftar = cariNama(halaman.pohon(), 'DaftarJamKerja');
    const s = pasang(daftar.type, { props: { userId: 7 }, kueri: { isPending: false, isError: false, data: [jamBawaan, periode] } });
    halaman.layar.bongkar();
    return s;
  };
  const tombolHapus = (pohon, label) => cariSemua(pohon, (el, n) => n === 'Button' && el.props['aria-label'] === label)[0];

  it('Hapus membuka DialogKonfirmasi; konfirmasi mengirim DELETE sekali meski diklik dua kali', async () => {
    const s = siapkan();
    let pohon = s.pohon();
    assert.equal(cariNama(pohon, 'DialogKonfirmasi').props.buka, false);
    tombolHapus(pohon, 'Hapus periode khusus').props.onClick({ currentTarget: elemenTiruan() });
    pohon = s.pohon();
    const dialog = cariNama(pohon, 'DialogKonfirmasi');
    assert.equal(dialog.props.buka, true);
    assert.match(dialog.props.isi, /jam bawaan berlaku kembali/);
    dialog.props.onKonfirmasi();
    dialog.props.onKonfirmasi();
    assert.deepEqual(s.mutasiKirim, ['j2']);
    await s.mutasiDibuat.at(-1).mutationFn('j2');
    assert.deepEqual(s.permintaan.at(-1), { metode: 'delete', url: '/api/v1/admin-sekolah/presensi-pegawai/jam-kerja/j2', sisa: [] });
    s.layar.bongkar();
  });

  it('menghapus jam bawaan memakai peringatan sendiri', () => {
    const s = siapkan();
    let pohon = s.pohon();
    tombolHapus(pohon, 'Hapus jam bawaan').props.onClick({ currentTarget: elemenTiruan() });
    pohon = s.pohon();
    assert.match(cariNama(pohon, 'DialogKonfirmasi').props.isi, /Tanpa jam bawaan/);
    s.layar.bongkar();
  });

  it('berhasil: dialog tertutup, pesan tampil, daftar dan pengaturan ditandai usang', () => {
    const s = siapkan();
    s.qc.setQueryData(['presensi-pengaturan', 7, 'jam-kerja'], []);
    s.qc.setQueryData(['presensi-pengaturan', 7, 'pengaturan'], {});
    let pohon = s.pohon();
    tombolHapus(pohon, 'Hapus periode khusus').props.onClick({ currentTarget: elemenTiruan() });
    s.pohon();
    // Konteks dari onMutate (jagaMutasiSesi): jawaban dari sesi yang sama berjalan normal.
    s.mutasiDibuat.at(-1).onSuccess(undefined, undefined, { generasiSesi: m.cache.ambilGenerasiSesi() });
    pohon = s.pohon();
    assert.equal(cariNama(pohon, 'DialogKonfirmasi').props.buka, false);
    assert.match(teksPohon(pohon), /Jam kerja dihapus\./);
    assert.equal(s.qc.getQueryState(['presensi-pengaturan', 7, 'jam-kerja']).isInvalidated, true);
    assert.equal(s.qc.getQueryState(['presensi-pengaturan', 7, 'pengaturan']).isInvalidated, true);
    s.layar.bongkar();
  });

  it('gagal 503: pesan layanan tidak tersedia dan data dimuat ulang; 409 memakai msg server', () => {
    const s = siapkan();
    s.qc.setQueryData(['presensi-pengaturan', 7, 'jam-kerja'], []);
    let pohon = s.pohon();
    tombolHapus(pohon, 'Hapus periode khusus').props.onClick({ currentTarget: elemenTiruan() });
    s.pohon();
    s.mutasiDibuat.at(-1).onError(galatHttp(503, { msg: 'Layanan presensi sementara tidak tersedia.' }), undefined, { generasiSesi: m.cache.ambilGenerasiSesi() });
    pohon = s.pohon();
    assert.match(teksPohon(pohon), /Layanan sementara tidak tersedia/);
    assert.equal(s.qc.getQueryState(['presensi-pengaturan', 7, 'jam-kerja']).isInvalidated, true);
    assert.equal(cariNama(pohon, 'DialogKonfirmasi').props.buka, false);
    s.layar.bongkar();
  });
});

describe('jam buka Masuk di Presensi Hari Ini', () => {
  const TERKUNCI = { boleh_masuk: false, masuk_dibuka_pukul: '06:00', waktu_server: '2026-12-12T05:00:00+07:00' };
  const kueri = (data) => ({ isPending: false, isError: false, data });

  it('boleh_masuk false: tombol nonaktif dan jam buka tampil; tanpa bidang: aktif', () => {
    const s = pasang(m.hariIni.default, { kueri: kueri(hariIni(TERKUNCI)) });
    const pohon = s.pohon();
    assert.equal(adalahDisabled(tombolUtama(pohon)), true);
    assert.match(teksPohon(pohon), /Presensi masuk dibuka pukul 06\.00\./);
    assert.doesNotMatch(teksPohon(pohon), /Tekan Masuk saat tiba/);
    s.layar.bongkar();
    for (const data of [hariIni({ ...TERKUNCI, boleh_masuk: true }), hariIni()]) {
      const t = pasang(m.hariIni.default, { kueri: kueri(data) });
      assert.equal(adalahDisabled(tombolUtama(t.pohon())), false);
      assert.match(teksPohon(t.pohon()), /Tekan Masuk saat tiba di sekolah\./);
      t.layar.bongkar();
    }
  });

  it('409 BELUM_WAKTU_MASUK: pesan server, satu pemuatan ulang, tanpa kirim ulang', async () => {
    const msg = 'Presensi masuk dibuka pukul 06.00.';
    const s = pasang(m.hariIni.default, {
      kueri: kueri(hariIni()),
      jawab: () => galatHttp(409, { msg, kode: 'BELUM_WAKTU_MASUK', rincian: { masuk_dibuka_pukul: '06:00' } }),
    });
    let diambilUlang = 0;
    const asli = s.qc.invalidateQueries.bind(s.qc);
    s.qc.invalidateQueries = (...a) => { diambilUlang += 1; return asli(...a); };
    await tombolUtama(s.pohon()).props.onClick();
    await tunggu();
    assert.match(teksPohon(s.pohon()), /Presensi masuk dibuka pukul 06\.00\./);
    assert.equal(diambilUlang, 1);
    assert.equal(s.permintaan.filter((p) => p.metode === 'post').length, 1);
    s.layar.bongkar();
  });
});
