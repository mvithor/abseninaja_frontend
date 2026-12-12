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

function pasang(komponen, { props = {}, kueri = { isPending: false, isError: false, data: null }, jawab } = {}) {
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
    state: { user: { userId: 7, accessToken: null } },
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
    const tanpaTombol = ['LIBUR', 'SELESAI', 'IZIN', 'SAKIT'];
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

  it('40 pegawai = satu kueri (tanpa N+1); saringan bekerja di sisi klien tanpa kueri baru', () => {
    const s = pasang(m.kepala.default, { kueri: { isPending: false, isError: false, data: rekap(40) } });
    let pohon = s.pohon();
    assert.equal(cariSemua(pohon, (_, n) => n === 'BarisRekap').length, 40);
    const jumlahKueri = s.kueriDipanggil.length;
    assert.equal(new Set(s.kueriDipanggil.map((o) => JSON.stringify(o.queryKey))).size, 1);
    assert.equal(s.kueriDipanggil[0].queryKey[2], 'rekap');
    cariSemua(pohon, (el) => el.props.id === 'cari-pegawai')[0].props.onChange({ target: { value: 'budi' } });
    pohon = s.pohon();
    assert.equal(cariSemua(pohon, (_, n) => n === 'BarisRekap').length, 20);
    assert.ok(s.kueriDipanggil.slice(jumlahKueri).every((o) => o.queryKey[4] === s.kueriDipanggil[0].queryKey[4]), 'kunci tidak berubah');
    assert.equal(s.permintaan.length, 0);
    assert.match(teksPohon(pohon), /20 dari 40 pegawai ditampilkan\./);
    s.layar.bongkar();
  });

  it('tanggal tidak lengkap tidak memicu kueri baru; tanggal lengkap memuat satu kali', () => {
    const s = pasang(m.kepala.default, { kueri: { isPending: false, isError: false, data: rekap(2) } });
    let pohon = s.pohon();
    const awal = s.kueriDipanggil[0].queryKey[3];
    const pemilih = () => cariSemua(pohon, (el) => el.props.id === 'tanggal-rekap')[0];
    pemilih().props.onChange('');
    pohon = s.pohon();
    assert.equal(s.kueriDipanggil.at(-1).queryKey[3], awal);
    pemilih().props.onChange('2026-12-01');
    pohon = s.pohon();
    assert.equal(s.kueriDipanggil.at(-1).queryKey[3], '2026-12-01');
    s.layar.bongkar();
  });

  it('teks baku pemantauan ada di kepala layar; hari libur tampil sebagai libur', () => {
    const data = rekap(2);
    data.daftar.forEach((b) => { b.status = 'LIBUR'; });
    const s = pasang(m.kepala.default, { kueri: { isPending: false, isError: false, data } });
    const pohon = s.pohon();
    assert.ok(cariNama(pohon, 'CatatanPemantauan'));
    assert.match(teksPohon(pohon), /Tanggal ini hari libur\./);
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
    assert.match(teksPohon(cariSemua(s.pohon(), (el, n) => n === 'Alert')[0]), /Koreksi dicatat dan pegawai diberi tahu\./);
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
