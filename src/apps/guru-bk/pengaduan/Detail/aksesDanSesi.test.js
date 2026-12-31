// Tinjauan akses data portal BK (23 Desember 2026): salinan lama di rincian pengaduan (P1-2), kiriman dan penutupan yang
// terikat sesi (P1-3), syarat Catat Hasil (P2-2), sumber di Tambah Jurnal (P2-3), dan kirim ganda (P2-5).
import { afterEach, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { MutationObserver } from '@tanstack/react-query';
import { cariNama, cariSemua, muatModulUji, teksPohon } from '../../../../utils/ujiKomponen.js';
import { GANGGUAN, ID_JURNAL, MURID, TIRUAN_BK, buatLingkungan, galat, jeda } from '../../../../components/jurnal-bk/ujiBk.js';

let m;
before(async () => {
  m = await muatModulUji({
    rincian: 'src/views/apps/guru-bk/pengaduan/PengaduanDetail.jsx',
    tambah: 'src/views/apps/guru-bk/jurnal/JurnalAdd.jsx',
    form: 'src/apps/guru-bk/jurnal/JurnalForm.jsx',
    sesi: 'src/utils/cacheSesi.js',
  }, { tiruan: TIRUAN_BK });
});

const ID_ADUAN = '55555555-5555-4555-8555-555555555555';
const ID_JADWAL = '44444444-4444-4444-8444-444444444444';
const LAPORAN = 'Saya sering diejek teman sekelas di kantin setiap jam istirahat pertama.';
const ADUAN = {
  id: ID_ADUAN, kode_tiket: 'ADU-9', kategori: { kode: 'perundungan', label: 'Perundungan' }, urgensi: { kode: 'normal' },
  status: { kode: 'baru' }, isi: LAPORAN, lokasi: 'LOKASI-RAHASIA', jurnal_ids: [], dibuat_pada: '2026-12-22T01:00:00Z',
  percakapan: [{ id: 1, dari: 'pelapor', isi: 'PESAN-PELAPOR', waktu: '2026-12-22T01:00:00Z' }],
  catatan_internal: [{ id: 1, isi: 'CATATAN-INTERNAL', waktu: '2026-12-22T01:00:00Z', bk: { nama: 'BK' } }],
};
const SESI = {
  id: ID_JADWAL, tanggal: '2026-12-10', jam_mulai: '09:00', jam_selesai: '09:45', topik: 'TOPIK-SESI',
  jenis_layanan: { kode: 'konseling_individu' }, siswa: [MURID], status: { kode: 'terjadwal' }, jurnal_id: null,
};
const PAYLOAD = { judul: 'Tindak lanjut', uraian: 'Murid sudah diajak bicara di ruang BK.', siswa_ids: [MURID.id] };

let env;
beforeEach(() => { env = buatLingkungan(); });
afterEach(() => env.tutup());

const form = (pohon) => cariNama(pohon, 'JurnalForm')?.props;
const peringatan = (pohon) => cariNama(pohon, 'PeringatanSalinan')?.props;
const teksAlert = (pohon) => JSON.stringify(cariSemua(pohon, (e, n) => n === 'Alert').map((e) => e.props.children));
const tombol = (pohon, teks) => cariSemua(pohon, (e, n) => n === 'Button' && e.props.children === teks)[0]?.props;

describe('rincian pengaduan: salinan lama tidak tampil tanpa bukti akses', () => {
  const buka = async () => {
    env.jawab = () => ({ data: ADUAN });
    const layar = env.pasang(m.rincian.default, {}, { params: { id: ID_ADUAN } });
    layar.render();
    await layar.tunggu();
    return layar;
  };
  const isi = (pohon) => ({
    kode: cariNama(pohon, 'LaciPengaduan').props.kode,
    badan: cariSemua(pohon, (e) => e.type === 'div' && typeof e.props.hidden === 'boolean')[0].props.hidden,
    laporan: Boolean(cariNama(pohon, 'IsiPengaduan')),
    percakapan: cariNama(pohon, 'PercakapanPelapor'),
    catatan: cariNama(pohon, 'CatatanInternal'),
  });

  for (const [nama, ganggu] of Object.entries(GANGGUAN)) {
    it(`${nama}: isi, percakapan, dan catatan internal disembunyikan; isian yang diketik tetap terpasang`, async () => {
      const layar = await buka();
      const sebelum = isi(layar.render());
      assert.deepEqual([sebelum.kode, sebelum.badan, sebelum.laporan], ['ADU-9', false, true]);

      ganggu(env);
      await env.qc.refetchQueries({ queryKey: ['bk-pengaduan-detail'] });
      await jeda(60);
      const pohon = layar.render();
      const sesudah = isi(pohon);
      assert.deepEqual([sesudah.kode, sesudah.badan, sesudah.laporan], [undefined, true, false]);
      assert.ok(cariNama(pohon, 'BilahGalatBk'));
      assert.doesNotMatch(teksPohon(pohon), /diejek|LOKASI-RAHASIA|PESAN-PELAPOR|CATATAN-INTERNAL/);
      // Komponen yang memegang draf tidak diganti: kunci dan jenisnya sama.
      assert.deepEqual([sesudah.percakapan.key, sesudah.catatan.key], [sebelum.percakapan.key, sebelum.catatan.key]);
    });
  }

  it('pulih: isinya tampil lagi', async () => {
    const layar = await buka();
    env.jawab = () => { throw galat(500); };
    await env.qc.refetchQueries({ queryKey: ['bk-pengaduan-detail'] });
    await jeda(60);
    env.jawab = () => ({ data: ADUAN });
    await env.qc.refetchQueries({ queryKey: ['bk-pengaduan-detail'] });
    const hasil = isi(await layar.tunggu());
    assert.deepEqual([hasil.kode, hasil.badan, hasil.laporan], ['ADU-9', false, true]);
    assert.equal(hasil.percakapan.props.pengaduan.percakapan.length, 1);
  });

  it('salinan di cache dari tempat lain tidak dipakai saat luring', async () => {
    env.qc.setQueryData(['bk-pengaduan-detail', ID_ADUAN], ADUAN);
    GANGGUAN.luring(env);
    const layar = env.pasang(m.rincian.default, {}, { params: { id: ID_ADUAN } });
    layar.render();
    await jeda(40);
    assert.doesNotMatch(teksPohon(layar.render()), /diejek|CATATAN-INTERNAL/);
  });
});

/** Tambah Jurnal dengan mutasi sungguhan (MutationObserver), supaya pembungkus sesi ikut teruji. */
const bukaTambah = async (search, jawab) => {
  env.jawab = jawab;
  const catatan = { kirim: [], jalan: null, lepas: null };
  globalThis.__klien.post = (url, badan) => {
    catatan.kirim.push(badan);
    return new Promise((r) => { catatan.lepas = () => r({ data: { msg: 'TERSIMPAN' } }); });
  };
  const layar = env.pasang(m.tambah.default, {}, { search });
  globalThis.__uji.useMutation = (opsi) => ({
    isPending: false,
    mutate: (isian) => { catatan.jalan = new MutationObserver(env.qc, opsi).mutate(isian).catch(() => {}); },
  });
  layar.render();
  await layar.tunggu();
  return { layar, catatan };
};
const sumberSehat = (url) => {
  if (url.includes('/jadwal/')) return { data: SESI };
  if (url.includes('/pengaduan/')) return { data: ADUAN };
  return { data: { aktif: true, kelas: [] } };
};
const pindahMundur = () => env.pindah.filter((a) => a[0] === -1).length;

describe('Tambah Jurnal: kiriman terikat sesi', () => {
  const kirim = async () => {
    const hasil = await bukaTambah(`jadwal=${ID_JADWAL}`, sumberSehat);
    form(hasil.layar.render()).onSubmit(PAYLOAD);
    await jeda();
    return hasil;
  };

  it('sesi berganti selagi mengirim: tanpa pesan sukses dan tanpa navigasi', async () => {
    const { layar, catatan } = await kirim();
    m.sesi.naikkanGenerasiSesi();
    catatan.lepas();
    await catatan.jalan;
    await jeda(1300);
    assert.doesNotMatch(teksPohon(layar.render()), /TERSIMPAN/);
    assert.equal(pindahMundur(), 0);
  });

  for (const [nama, aksi, pindah] of [
    ['tetap terbuka: kembali sekali', () => {}, 1],
    ['dibongkar sebelum jeda habis: navigasi dibatalkan', (layar) => layar.bongkar(), 0],
    ['sesi berganti sebelum jeda habis: navigasi dibatalkan', () => m.sesi.naikkanGenerasiSesi(), 0],
  ]) {
    it(`sesudah tersimpan, formulir ${nama}`, async () => {
      const { layar, catatan } = await kirim();
      catatan.lepas();
      await catatan.jalan;
      layar.render();
      aksi(layar);
      await jeda(1300);
      assert.equal(pindahMundur(), pindah);
    });
  }
});

describe('Catat Hasil: syarat dari jawaban terakhir', () => {
  const buka = (jadwal) => bukaTambah(`jadwal=${ID_JADWAL}`, (url) => (url.includes('/jadwal/') ? { data: jadwal() } : sumberSehat(url)));

  it('selesai tanpa catatan (hasilnya pernah dihapus): formulir terbuka dan bisa disimpan', async () => {
    const { layar } = await buka(() => ({ ...SESI, status: { kode: 'selesai' } }));
    assert.equal(form(layar.render()).kunciSimpan, false);
  });

  it('dibuka dari tautan basi yang sudah punya catatan: tanpa formulir, catatannya bisa dibuka', async () => {
    const { layar } = await buka(() => ({ ...SESI, status: { kode: 'selesai' }, jurnal_id: ID_JURNAL }));
    let pohon = layar.render();
    assert.equal(form(pohon), undefined);
    assert.equal(cariNama(pohon, 'CircularProgress'), null);
    assert.match(teksAlert(pohon), /sudah punya catatan/);
    assert.doesNotMatch(teksAlert(pohon), /otomatis ditandai/);
    assert.equal(cariNama(pohon, 'PenangananDetailDialog').props.entri, null);
    tombol(pohon, 'Buka catatan yang ada').onClick();
    pohon = layar.render();
    assert.deepEqual(cariNama(pohon, 'PenangananDetailDialog').props.entri, { id: ID_JURNAL });
  });

  it('sesi batal: tanpa formulir dan tanpa tautan catatan', async () => {
    const { layar } = await buka(() => ({ ...SESI, status: { kode: 'dibatalkan' } }));
    const pohon = layar.render();
    assert.equal(form(pohon), undefined);
    assert.equal(tombol(pohon, 'Buka catatan yang ada'), undefined);
    assert.ok(cariNama(pohon, 'CancelButton'));
  });

  it('tertutup selagi mengetik: draf tetap, simpan ditahan; "Muat ulang" membukanya bila keadaan pulih', async () => {
    let jadwal = SESI;
    const { layar } = await buka(() => jadwal);
    jadwal = { ...SESI, status: { kode: 'selesai' }, jurnal_id: ID_JURNAL };
    await env.qc.refetchQueries({ queryKey: ['bk-jadwal-detail'] });
    let pohon = await layar.tunggu();
    assert.equal(form(pohon).kunciSimpan, true);
    assert.match(teksAlert(pohon), /Teks yang diketik tetap ada/);
    jadwal = { ...SESI, status: { kode: 'selesai' } };
    tombol(pohon, 'Muat ulang').onClick();
    pohon = await layar.tunggu();
    assert.equal(form(pohon).kunciSimpan, false);
  });
});

describe('Tambah Jurnal: sumber yang tidak terbukti tidak ditampilkan', () => {
  for (const [nama, search, akar, sebelum] of [
    ['pengaduan', `pengaduan=${ID_ADUAN}`, 'bk-pengaduan-detail', /ADU-9/],
    ['sesi konseling', `jadwal=${ID_JADWAL}`, 'bk-jadwal-detail', /TOPIK-SESI/],
  ]) {
    it(`${nama}: keterangan dari salinan lama hilang saat pemeriksaan ulang gagal, isian tetap`, async () => {
      const { layar } = await bukaTambah(search, sumberSehat);
      assert.match(teksAlert(layar.render()), sebelum);
      env.jawab = () => { throw galat(500); };
      await env.qc.refetchQueries({ queryKey: [akar] });
      await jeda(60);
      const pohon = layar.render();
      assert.doesNotMatch(teksAlert(pohon), sebelum);
      assert.equal(form(pohon).tahan, true);
    });
  }
});

describe('Tambah Jurnal: tidak mengirim dua kali', () => {
  it('selagi menunggu, kiriman kedua diabaikan, juga yang akan memunculkan peringatan salin', async () => {
    const { layar, catatan } = await bukaTambah(`pengaduan=${ID_ADUAN}`, sumberSehat);
    const { onSubmit } = form(layar.render());
    onSubmit(PAYLOAD);
    await jeda();
    onSubmit(PAYLOAD);
    onSubmit({ ...PAYLOAD, uraian: LAPORAN });
    assert.equal(peringatan(layar.render()), undefined);
    assert.equal(catatan.kirim.length, 1);
  });

  it('"Simpan tetap" ditekan dua kali mengirim sekali', async () => {
    const { layar, catatan } = await bukaTambah(`pengaduan=${ID_ADUAN}`, sumberSehat);
    form(layar.render()).onSubmit({ ...PAYLOAD, uraian: LAPORAN });
    const { onSimpan } = peringatan(layar.render());
    onSimpan();
    onSimpan();
    await jeda();
    assert.equal(catatan.kirim.length, 1);
  });

  it('formulir yang sedang mengirim tidak meneruskan submit (termasuk tombol Enter)', () => {
    const terkirim = [];
    const entri = { ...PAYLOAD, tanggal: '2026-12-10', jam_mulai: '09:00', siswa: [MURID], jenis_layanan: { kode: 'konseling_individu' }, kategori: { kode: 'pribadi' }, status: { kode: 'selesai' } };
    const props = { entri, onSubmit: (p) => terkirim.push(p), onCancel() {} };
    const layar = env.pasang(m.form.default, props);
    const submit = (p) => cariSemua(layar.render(p), (el) => el.props.component === 'form')[0].props.onSubmit({ preventDefault() {} });
    submit({ ...props, isSubmitting: true });
    assert.equal(terkirim.length, 0);
    submit({ ...props, isSubmitting: false });
    assert.equal(terkirim.length, 1);
  });
});
