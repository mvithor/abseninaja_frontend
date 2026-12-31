// Murid tujuan formulir (Tambah Jurnal dan jadwal konseling): tidak tampil dan tidak terkirim sebelum server membuktikan
// akses pada pembukaan ini, dibuang bila kemudian ditolak, dan state router hanya membawa id.
import { afterEach, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, teksPohon } from '../../utils/ujiKomponen.js';
import { GANGGUAN, ID_MURID, MURID, TIRUAN_BK, buatLingkungan, galat, jeda } from './ujiBk.js';

let m;
before(async () => {
  m = await muatModulUji({
    tambah: 'src/views/apps/guru-bk/jurnal/JurnalAdd.jsx',
    form: 'src/apps/guru-bk/jurnal/JurnalForm.jsx',
    jadwal: 'src/views/apps/guru-bk/jadwal/JadwalKonselingPage.jsx',
    dialog: 'src/apps/guru-bk/jadwal/JadwalFormDialog.jsx',
  }, { tiruan: TIRUAN_BK });
});

let env;
beforeEach(() => { env = buatLingkungan(); env.jawab = sehat; });
afterEach(() => env.tutup());

const sehat = (url) => (url.includes('/pemetaan/siswa/') ? { data: MURID } : { data: null });
// State yang masih membawa nama dan kelas (entri riwayat lama): keduanya harus diabaikan.
const state = { muridTerpilih: { id: ID_MURID, nama: 'NAMA-DARI-STATE', kelas: 'KELAS-DARI-STATE' } };
const ISIAN = { id: ID_MURID, nama: MURID.nama, nis: MURID.nis, kelas: MURID.kelas };
const LAIN = { id: '99999999-9999-4999-8999-999999999999', nama: 'Pilihan Sendiri' };
const mintaMurid = () => env.panggilan.filter((p) => p.url.includes('/pemetaan/siswa/')).length;
const isiCache = () => env.qc.setQueryData(['bk-pemetaan-siswa-detail', ID_MURID], MURID);
const ulangiMurid = () => env.qc.refetchQueries({ queryKey: ['bk-pemetaan-siswa-detail'] });

describe('Tambah Jurnal', () => {
  const buka = (opsi = { state }) => env.pasang(m.tambah.default, {}, opsi);
  const form = (pohon) => cariNama(pohon, 'JurnalForm')?.props;
  const peringatan = (pohon) => cariNama(pohon, 'PeringatanMurid').props;

  it('nama dan kelas dari server, bukan state; state riwayat peramban dibersihkan', async () => {
    const layar = buka({ state, search: '' });
    layar.render();
    assert.deepEqual(env.pindah, [['/', { replace: true, state: null }]]);
    const pohon = await layar.tunggu();
    assert.deepEqual(form(pohon).siswaAwal, [ISIAN]);
    assert.doesNotMatch(JSON.stringify(pohon), /DARI-STATE/);
  });

  for (const [nama, ganggu] of Object.entries(GANGGUAN)) {
    it(`cache terisi, ${nama}: formulir tanpa murid, dengan peringatan dan coba lagi`, async () => {
      isiCache();
      ganggu(env);
      const layar = buka();
      assert.doesNotMatch(JSON.stringify(layar.render()), /Murid Uji Akses|DARI-STATE/);
      await jeda(60);
      const pohon = layar.render();
      assert.deepEqual(form(pohon).siswaAwal, []);
      assert.equal(peringatan(pohon).gagal, true);
      assert.doesNotMatch(JSON.stringify(pohon), /Murid Uji Akses|DARI-STATE/);
    });
  }

  it('coba lagi: formulir tetap terpasang selama diperiksa, lalu murid masuk', async () => {
    GANGGUAN['galat 500'](env);
    const layar = buka();
    layar.render();
    await jeda(60);
    let lepas;
    const tahan = new Promise((r) => { lepas = r; });
    env.jawab = async (url) => { await tahan; return sehat(url); };
    peringatan(layar.render()).cobaLagi();
    assert.ok(form(layar.render()), 'formulir tidak dibongkar, ketikan tidak hilang');
    lepas();
    assert.deepEqual(form(await layar.tunggu()).siswaAwal, [ISIAN]);
  });

  it('ditolak saat formulir terbuka: murid dibuang tanpa permintaan berulang', async () => {
    const layar = buka();
    layar.render();
    assert.equal(form(await layar.tunggu()).siswaAwal.length, 1);
    env.jawab = () => { throw galat(404); };
    await ulangiMurid();
    const pohon = await layar.tunggu();
    assert.deepEqual(form(pohon).siswaAwal, []);
    assert.equal(peringatan(pohon).ditolak, true);
    const sebelum = mintaMurid();
    await jeda(60);
    layar.render();
    assert.equal(mintaMurid(), sebelum);
  });

  describe('dari pengaduan anonim (?pengaduan=)', () => {
    const ID_ADUAN = '55555555-5555-4555-8555-555555555555';
    const aduan = { id: ID_ADUAN, kode_tiket: 'BK-0007', kategori: { kode: 'perundungan', label: 'Perundungan' }, isi: 'KALIMAT-ASLI-PELAPOR' };

    it('teks pengaduan tidak disalin; kategori, judul berkode tiket, tautan, dan keterangannya tetap', async () => {
      env.jawab = (url) => (url.includes('/pengaduan/') ? { data: aduan } : { data: null });
      const layar = buka({ search: `pengaduan=${ID_ADUAN}` });
      let mutasi;
      globalThis.__uji.useMutation = (opsi) => { mutasi = opsi; return { mutate() {}, isPending: false }; };
      layar.render();
      const isian = form(await layar.tunggu());
      assert.equal(isian.nilaiAwal.uraian, undefined);
      assert.equal(isian.nilaiAwal.judul, 'Tindak lanjut pengaduan BK-0007: Perundungan');
      assert.equal(isian.nilaiAwal.rahasia, true);
      assert.doesNotMatch(JSON.stringify(isian), /KALIMAT-ASLI-PELAPOR/);

      const kirim = [];
      globalThis.__klien.post = async (url, badan) => { kirim.push(badan); return { data: {} }; };
      await mutasi.mutationFn({ judul: 'x' });
      assert.equal(kirim[0].pengaduan_id, ID_ADUAN);

      const terpasang = env.pasang(m.form.default, isian).render();
      assert.equal(cariSemua(terpasang, (el) => el.props.id === 'uraian' && el.props.name === 'uraian')[0].props.value, '');
      assert.match(teksPohon(terpasang), /Jangan menyalin teks pengaduan: kalimat pelapor bisa mengarah ke identitasnya\./);
    });

    it('tanpa ?pengaduan= tidak ada keterangan itu', async () => {
      const layar = buka({});
      layar.render();
      assert.equal(form(await layar.tunggu()).keteranganUraian, undefined);
    });
  });

  describe('sesi konseling (?jadwal=)', () => {
    const ID_JADWAL = '44444444-4444-4444-8444-444444444444';
    const sesi = { id: ID_JADWAL, tanggal: '2026-12-10', jam_mulai: '09:00', jam_selesai: '09:45', topik: 'Topik sesi', siswa: [MURID] };
    const bukaSesi = () => buka({ search: `jadwal=${ID_JADWAL}` });

    it('murid sesi hanya dari jawaban server sejak formulir dibuka, dan dibuang bila ditolak', async () => {
      env.jawab = () => ({ data: sesi });
      const layar = bukaSesi();
      layar.render();
      assert.deepEqual(form(await layar.tunggu()).siswaAwal, [MURID]);
      env.jawab = () => { throw galat(404); };
      await env.qc.refetchQueries({ queryKey: ['bk-jadwal-detail'] });
      const pohon = await layar.tunggu();
      assert.deepEqual(form(pohon).siswaAwal, []);
      assert.doesNotMatch(JSON.stringify(pohon), /Murid Uji Akses|Topik sesi/);
    });

    it('cache sesi terisi lalu server 500: murid dan isian sesi tidak dipakai', async () => {
      env.qc.setQueryData(['bk-jadwal-detail', ID_JADWAL], sesi);
      GANGGUAN['galat 500'](env);
      const layar = bukaSesi();
      layar.render();
      await jeda(60);
      const pohon = layar.render();
      assert.equal(form(pohon), undefined, 'formulir bersumber tidak dibuka tanpa sumbernya');
      assert.doesNotMatch(JSON.stringify(pohon), /Murid Uji Akses|Topik sesi/);
    });
  });
});

describe('JurnalForm: murid tujuan datang dan dicabut selagi terbuka', () => {
  const nilaiAwal = { kategori: 'pribadi', judul: 'Judul uji panjang', jam_mulai: '08:00' };

  it('masuk sesudah terbukti, keluar saat ditolak, pilihan sendiri bertahan dan hanya itu yang terkirim', async () => {
    const terkirim = [];
    const props = { siswaAwal: [], nilaiAwal, onSubmit: (p) => terkirim.push(p), onCancel() {} };
    const layar = env.pasang(m.form.default, props);
    const pilihan = () => cariNama(layar.render(), 'SiswaBinaanAutocomplete').props;
    pilihan().onChange([LAIN]);
    layar.render({ ...props, siswaAwal: [ISIAN] });
    assert.deepEqual(pilihan().value.map((s) => s.id), [LAIN.id, ID_MURID]);
    layar.render({ ...props, siswaAwal: [] });
    assert.deepEqual(pilihan().value.map((s) => s.id), [LAIN.id]);
    cariSemua(layar.render(), (el) => el.props.component === 'form')[0].props.onSubmit({ preventDefault() {} });
    assert.deepEqual(terkirim.map((p) => p.siswa_ids), [[LAIN.id]]);
  });
});

describe('Jadwal Konseling', () => {
  const buka = (opsi = { state }) => env.pasang(m.jadwal.default, {}, opsi);
  const dialog = (pohon) => cariNama(pohon, 'JadwalFormDialog')?.props;

  it('state hanya id: murid menunggu server; state dibersihkan', async () => {
    const layar = buka();
    const awal = layar.render();
    assert.deepEqual(dialog(awal).awal.siswa, []);
    assert.doesNotMatch(JSON.stringify(dialog(awal)), /DARI-STATE/);
    assert.deepEqual(env.pindah, [['/', { replace: true, state: null }]]);
    assert.deepEqual(dialog(await layar.tunggu()).awal.siswa, [ISIAN]);
  });

  for (const [nama, ganggu] of Object.entries(GANGGUAN)) {
    it(`cache terisi, ${nama}: dialog tanpa murid, dengan peringatan`, async () => {
      isiCache();
      ganggu(env);
      const layar = buka();
      layar.render();
      await jeda(60);
      const isi = dialog(layar.render());
      assert.deepEqual(isi.awal.siswa, []);
      assert.equal(isi.peringatan.props.gagal, true);
    });
  }

  it('ditolak saat dialog terbuka: murid dibuang; "Buat Jadwal" sesudahnya tidak membawa murid', async () => {
    const layar = buka();
    layar.render();
    await layar.tunggu();
    env.jawab = (url) => { if (url.includes('/pemetaan/siswa/')) throw galat(403); return { data: null }; };
    await ulangiMurid();
    const pohon = await layar.tunggu();
    assert.deepEqual(dialog(pohon).awal.siswa, []);
    assert.equal(dialog(pohon).peringatan.props.ditolak, true);
    dialog(pohon).onClose();
    const sebelum = mintaMurid();
    cariNama(layar.render(), 'TombolUtama').props.onClick();
    const baru = await layar.tunggu();
    assert.deepEqual(dialog(baru).awal, {});
    assert.equal(dialog(baru).peringatan, null);
    assert.equal(mintaMurid(), sebelum);
  });

  it('jalur lama ?buat=1&siswa= sudah tidak dibaca', async () => {
    const layar = buka({ search: `buat=1&siswa=${ID_MURID}` });
    layar.render();
    const pohon = await layar.tunggu();
    assert.equal(dialog(pohon), undefined);
    assert.equal(mintaMurid(), 0);
  });
});

describe('JadwalFormDialog: murid tujuan datang dan dicabut selagi terbuka', () => {
  it('keluar dari isian saat dicabut; simpan tidak mengirimnya', () => {
    const kirim = [];
    const props = { awal: { siswa: [] }, onClose() {}, onSuccess() {} };
    const layar = env.pasang(m.dialog.default, props);
    globalThis.__uji.useMutation = () => ({ mutate: (p) => kirim.push(p), isPending: false });
    const pilihan = () => cariNama(layar.render(), 'SiswaBinaanAutocomplete').props;
    layar.render({ ...props, awal: { siswa: [ISIAN] } });
    assert.deepEqual(pilihan().value, [ISIAN]);
    layar.render({ ...props, awal: { siswa: [] } });
    assert.deepEqual(pilihan().value, []);
    cariSemua(layar.render(), (el) => el.props.variant === 'contained' && el.props.onClick)[0].props.onClick();
    assert.deepEqual(kirim, []);
    assert.match(teksPohon(layar.render()), /Pilih minimal satu murid/);
  });
});
