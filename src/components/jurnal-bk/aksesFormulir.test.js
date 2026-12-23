// Formulir BK: pilihan murid terikat pembukaan dan penolakan, ketikan bertahan saat akses diperiksa ulang, Catat Hasil
// (luring, 403, 409), sisa alamat lama, dan label libur.
import { afterEach, before, beforeEach, describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, teksPohon } from '../../utils/ujiKomponen.js';
import { GANGGUAN, ID_JURNAL, ID_MURID, MURID, TIRUAN_BK, buatLingkungan, catatan, galat, jeda } from './ujiBk.js';

let m;
before(async () => {
  m = await muatModulUji({
    pilih: 'src/components/jurnal-bk/SiswaBinaanAutocomplete.jsx',
    tujuan: 'src/components/jurnal-bk/useMuridTujuan.js',
    tambah: 'src/views/apps/guru-bk/jurnal/JurnalAdd.jsx',
    ubah: 'src/views/apps/guru-bk/jurnal/JurnalEdit.jsx',
    form: 'src/apps/guru-bk/jurnal/JurnalForm.jsx',
    dialog: 'src/apps/guru-bk/jadwal/JadwalFormDialog.jsx',
    jadwal: 'src/views/apps/guru-bk/jadwal/JadwalKonselingPage.jsx',
    dasbor: 'src/views/dashboard/GuruBk.jsx',
  }, { tiruan: TIRUAN_BK });
});

let env;
beforeEach(() => { env = buatLingkungan(); env.jawab = sehat; });
afterEach(() => { mock.timers.reset(); env.tutup(); });

const ID_JADWAL = '44444444-4444-4444-8444-444444444444';
const ID_ADUAN = '55555555-5555-4555-8555-555555555555';
const LAIN = { id: '99999999-9999-4999-8999-999999999999', nama: 'Murid Lain', nis: '9', kelas: { id: 8, nama: 'X-2' } };
const OPSI = { id: ID_MURID, nama: MURID.nama, nis: MURID.nis, kelas: MURID.kelas };
const SESI = {
  id: ID_JADWAL, tanggal: '2026-12-10', jam_mulai: '09:00', jam_selesai: '09:45', topik: 'Topik sesi uji',
  jenis_layanan: { kode: 'konseling_individu' }, siswa: [OPSI, LAIN],
};
const sehat = (url) => {
  if (url.endsWith('/pemetaan/siswa')) return { data: [MURID, LAIN] };
  if (url.includes('/pemetaan/siswa/')) return { data: MURID };
  if (url.includes('/jadwal/')) return { data: SESI };
  if (url.includes('/jurnal/')) return { data: catatan({ rahasia: false, bisa_ubah: true }) };
  return { data: null };
};
const teks = (pohon) => JSON.stringify(pohon);
const jumlah = (potongan) => env.panggilan.filter((p) => p.url.includes(potongan)).length;
const form = (pohon) => cariNama(pohon, 'JurnalForm')?.props;
const pemilih = (pohon) => cariNama(pohon, 'SiswaBinaanAutocomplete')?.props;
const isian = (pohon, id) => cariSemua(pohon, (el) => el.props.id === id && el.props.name === id)[0].props;
const kirimForm = (pohon) => cariSemua(pohon, (el) => el.props.component === 'form')[0].props.onSubmit({ preventDefault() {} });
const muat = async (layar) => { layar.render(); return layar.tunggu(); };
/** Komponen yang menjalankan `useMuridTujuan` sungguhan, untuk memicu penolakan atau bukti akses dari server. */
const periksaMurid = async () => {
  const layar = env.pasang(() => { m.tujuan.useMuridTujuan(ID_MURID); return null; });
  await muat(layar);
  return layar;
};

describe('pilihan murid: opsi nyata', () => {
  const buka = (props = {}) => env.pasang(m.pilih.default, { value: [], onChange() {}, ...props });
  const opsi = (pohon) => cariNama(pohon, 'Autocomplete').props.options;
  const ids = (pohon) => opsi(pohon).map((s) => s.id);

  for (const [nama, ganggu] of Object.entries(GANGGUAN)) {
    it(`hasil pembukaan sebelumnya tidak ditawarkan saat ${nama}`, async () => {
      const pertama = buka();
      assert.deepEqual(ids(await muat(pertama)), [ID_MURID, LAIN.id]);
      pertama.bongkar();
      ganggu(env);
      const layar = buka();
      assert.deepEqual(opsi(layar.render()), []);
      await jeda(60);
      assert.deepEqual(opsi(layar.render()), []);
    });
  }

  it('pencarian yang diperiksa ulang lalu gagal mengosongkan opsi', async () => {
    const layar = buka();
    assert.equal(opsi(await muat(layar)).length, 2);
    env.jawab = () => { throw galat(500); };
    await env.qc.refetchQueries({ type: 'active' });
    const pohon = await layar.tunggu();
    assert.deepEqual(opsi(pohon), []);
    assert.match(cariNama(pohon, 'Autocomplete').props.noOptionsText, /gagal/);
  });

  for (const status of [403, 404]) {
    it(`penolakan ${status}: opsi lama dibuang, id ditolak tidak dapat dipilih`, async () => {
      const dipilih = [];
      const layar = buka({ onChange: (v) => dipilih.push(v.map((s) => s.id)) });
      const lama = opsi(await muat(layar));

      let lepas;
      const tahan = new Promise((r) => { lepas = r; });
      env.jawab = async (url) => {
        if (url.includes('/pemetaan/siswa/')) throw galat(status);
        await tahan;
        return { data: [LAIN] }; // server sudah tidak memuat murid yang ditolak
      };
      await periksaMurid();
      let pohon = layar.render();
      assert.deepEqual(opsi(pohon), [], 'sebelum pencarian baru dijawab');
      // Opsi lama yang masih dipegang peramban tidak lolos.
      cariNama(pohon, 'Autocomplete').props.onChange({}, lama);
      assert.deepEqual(dipilih.at(-1), [LAIN.id]);
      lepas();
      pohon = await layar.tunggu();
      assert.deepEqual(ids(pohon), [LAIN.id]);
    });
  }

  it('jawaban yang diminta sebelum penolakan tidak membuka blokir', async () => {
    let lepas;
    const tahan = new Promise((r) => { lepas = r; });
    env.jawab = async (url) => {
      if (url.includes('/pemetaan/siswa/')) throw galat(404);
      await tahan;
      return { data: [MURID] };
    };
    const dipilih = [];
    const layar = buka({ onChange: (v) => dipilih.push(v.length) });
    layar.render();
    await periksaMurid();
    env.jawab = () => new Promise(() => {});
    lepas();
    await jeda(30);
    const pohon = layar.render();
    cariNama(pohon, 'Autocomplete').props.onChange({}, [OPSI]);
    assert.deepEqual(dipilih, [0]);
  });

  it('dipilih dari opsi lalu ditolak: keluar dari isian dan payload jurnal, dengan keterangan', async () => {
    const terkirim = [];
    let dipilih;
    const cari = buka({ onChange: (v) => { dipilih = v; } });
    cariNama(await muat(cari), 'Autocomplete').props.onChange({}, opsi(cari.render()));
    const nilaiAwal = { kategori: 'pribadi', judul: 'Judul uji panjang', jam_mulai: '08:00' };
    const layar = env.pasang(m.form.default, { nilaiAwal, onSubmit: (p) => terkirim.push(p), onCancel() {} });
    pemilih(layar.render()).onChange(dipilih);
    assert.equal(pemilih(layar.render()).value.length, 2);

    env.jawab = () => { throw galat(404); };
    await periksaMurid();
    const pohon = layar.render();
    assert.deepEqual(pemilih(pohon).value.map((s) => s.id), [LAIN.id]);
    assert.match(teksPohon(cariSemua(pohon, (e, n) => n === 'Alert' && e.props.severity === 'warning')[0]), /1 murid dikeluarkan/);
    kirimForm(pohon);
    assert.deepEqual(terkirim.map((p) => p.siswa_ids), [[LAIN.id]]);
  });

  it('jadwal: murid yang ditolak tidak ikut terkirim', async () => {
    const kirim = [];
    const layar = env.pasang(m.dialog.default, { awal: {}, onClose() {}, onSuccess() {} });
    globalThis.__uji.useMutation = () => ({ mutate: (p) => kirim.push(p), isPending: false });
    pemilih(layar.render()).onChange([OPSI]);
    env.jawab = () => { throw galat(403); };
    const periksa = env.pasang(() => { m.tujuan.useMuridTujuan(ID_MURID); return null; });
    await muat(periksa);
    globalThis.__uji.useMutation = () => ({ mutate: (p) => kirim.push(p), isPending: false });
    const pohon = layar.render();
    assert.deepEqual(pemilih(pohon).value, []);
    cariSemua(pohon, (el) => el.props.variant === 'contained' && el.props.onClick)[0].props.onClick();
    assert.deepEqual(kirim, []);
  });

  it('bukti akses baru dari profil membuka blokir lagi', async () => {
    env.jawab = () => { throw galat(404); };
    const pertama = await periksaMurid();
    pertama.bongkar();
    env.jawab = sehat;
    await periksaMurid();
    const dipilih = [];
    const layar = buka({ onChange: (v) => dipilih.push(v.length) });
    cariNama(await muat(layar), 'Autocomplete').props.onChange({}, [OPSI]);
    assert.deepEqual(dipilih, [1]);
  });
});

describe('pemeriksaan ulang pada formulir: ketikan bertahan', () => {
  const periksaTertahan = (props) => {
    const terkirim = [];
    const layar = env.pasang(m.form.default, { ...props, tahan: false, onSubmit: (p) => terkirim.push(p) });
    isian(layar.render(), 'uraian').onChange({ target: { name: 'uraian', value: 'TEKS-YANG-DIKETIK' } });
    const pohon = layar.render({ ...props, tahan: true, onSubmit: (p) => terkirim.push(p) });
    assert.equal(pemilih(pohon), undefined, 'identitas murid disembunyikan');
    assert.doesNotMatch(teks(pohon), /Murid Uji Akses/);
    assert.equal(isian(pohon, 'uraian').value, 'TEKS-YANG-DIKETIK');
    assert.equal(cariNama(pohon, 'SubmitButton').props.disabled, true);
    kirimForm(pohon);
    assert.deepEqual(terkirim, []);
    const pulih = layar.render({ ...props, tahan: false, onSubmit: (p) => terkirim.push(p) });
    assert.equal(isian(pulih, 'uraian').value, 'TEKS-YANG-DIKETIK');
    assert.ok(pemilih(pulih));
  };

  for (const status of [500, undefined]) {
    it(`Tambah dari profil (galat ${status || 'jaringan'}): murid disembunyikan, simpan ditahan, lalu pulih`, async () => {
      const layar = env.pasang(m.tambah.default, {}, { state: { muridTerpilih: { id: ID_MURID } } });
      await muat(layar);
      env.jawab = () => { throw galat(status); };
      await env.qc.refetchQueries({ type: 'active' });
      let pohon = await layar.tunggu();
      assert.equal(form(pohon).tahan, true);
      assert.equal(cariNama(pohon, 'PeringatanMurid').props.tertahan, true);
      periksaTertahan(form(pohon));

      env.jawab = sehat;
      globalThis.__uji.useMutation = () => ({ mutate() {}, isPending: false });
      cariNama(layar.render(), 'PeringatanMurid').props.cobaLagi();
      await jeda();
      assert.equal(form(layar.render()).tahan, false);
    });
  }

  it('Ubah: formulir tetap terpasang dengan murid tersembunyi', async () => {
    const layar = env.pasang(m.ubah.default, {}, { params: { id: ID_JURNAL } });
    const awal = form(await muat(layar));
    assert.equal(awal.tahan, false);
    env.jawab = () => { throw galat(500); };
    await env.qc.refetchQueries({ type: 'active' });
    const pohon = await layar.tunggu();
    assert.ok(form(pohon), 'formulir tidak dibongkar');
    assert.equal(form(pohon).tahan, true);
    assert.match(teks(pohon), /Coba lagi/);
    periksaTertahan(form(pohon));
  });

  it('dialog jadwal: murid tujuan tertahan disembunyikan dan simpan ditahan', async () => {
    const layar = env.pasang(m.jadwal.default, {}, { state: { muridTerpilih: { id: ID_MURID } } });
    await muat(layar);
    env.jawab = () => { throw galat(500); };
    await env.qc.refetchQueries({ queryKey: ['bk-pemetaan-siswa-detail'] });
    const props = cariNama(await layar.tunggu(), 'JadwalFormDialog').props;
    assert.equal(props.tahanMurid, true);

    const kirim = [];
    const dialog = env.pasang(m.dialog.default, props);
    globalThis.__uji.useMutation = () => ({ mutate: (p) => kirim.push(p), isPending: false });
    const pohon = dialog.render();
    assert.equal(pemilih(pohon), undefined);
    const simpan = cariSemua(pohon, (el) => el.props.variant === 'contained' && el.props.onClick)[0].props;
    assert.equal(simpan.disabled, true);
    simpan.onClick();
    assert.deepEqual(kirim, []);
  });
});

describe('Catat Hasil', () => {
  let mutasi;
  const buka = (search = `jadwal=${ID_JADWAL}`) => {
    const layar = env.pasang(m.tambah.default, {}, { search });
    globalThis.__uji.useMutation = (opsi) => { mutasi = opsi; return { mutate() {}, isPending: false }; };
    return layar;
  };
  const tolakKiriman = async (status, msg) => {
    globalThis.__klien.post = async () => { throw Object.assign(new Error(msg), { response: { status, data: { msg } } }); };
    // Kiriman terikat sesi: konteksnya dibuat `onMutate`, seperti urutan TanStack.
    const konteks = await mutasi.onMutate({});
    await mutasi.mutationFn({}).catch((err) => mutasi.onError(err, {}, konteks));
  };

  for (const search of [`jadwal=${ID_JADWAL}`, `pengaduan=${ID_ADUAN}`]) {
    it(`luring sebelum sumber terbaca (${search.split('=')[0]}): pesan gagal, coba lagi, dan batal; bukan rangka tanpa akhir`, async () => {
      GANGGUAN.luring(env);
      const layar = buka(search);
      layar.render();
      await jeda(60);
      const pohon = layar.render();
      assert.equal(cariNama(pohon, 'CircularProgress'), null);
      assert.equal(form(pohon), undefined);
      assert.match(teks(pohon), /gagal dimuat/);
      assert.equal(cariSemua(pohon, (e, n) => n === 'Alert' && e.props.severity === 'error')[0].props.action.props.children, 'Coba lagi');
      cariNama(pohon, 'CancelButton').props.onClick();
      assert.deepEqual(env.pindah.at(-1), [-1]);
    });
  }

  it('sumber gagal lalu pulih: isian awal dan tautan jadwal masuk bersamaan', async () => {
    env.jawab = () => { throw galat(500); };
    const layar = buka();
    layar.render();
    await jeda(60);
    let pohon = layar.render();
    assert.equal(form(pohon), undefined);
    env.jawab = sehat;
    cariSemua(pohon, (e, n) => n === 'Alert' && e.props.severity === 'error')[0].props.action.props.onClick();
    await jeda();
    pohon = layar.render();
    assert.equal(form(pohon).nilaiAwal.judul, SESI.topik);
    const kirim = [];
    globalThis.__klien.post = async (_url, badan) => { kirim.push(badan); return { data: {} }; };
    await mutasi.mutationFn({});
    assert.equal(kirim[0].jadwal_id, ID_JADWAL);
  });

  it('403 dari server: tampil di formulir, murid bisa dikeluarkan tanpa kehilangan isian, tanpa GET per peserta', async () => {
    const layar = buka();
    await muat(layar);
    await tolakKiriman(403, 'Ada murid di luar lingkup');
    const pohon = layar.render();
    const props = form(pohon);
    assert.match(props.galatKirim, /^Ada murid di luar lingkup\. Keluarkan murid/);
    assert.equal(jumlah('/pemetaan/siswa'), 0);

    const terkirim = [];
    const isi = env.pasang(m.form.default, { ...props, onSubmit: (p) => terkirim.push(p) });
    assert.match(teks(isi.render()), /Ada murid di luar lingkup/);
    isian(isi.render(), 'uraian').onChange({ target: { name: 'uraian', value: 'TEKS-YANG-DIKETIK' } });
    isian(isi.render(), 'uraian'); // isian lain tetap
    cariSemua(isi.render(), (el) => el.props.name === 'kategori')[0].props.onChange({ target: { name: 'kategori', value: 'pribadi' } });
    pemilih(isi.render()).onChange([LAIN]);
    kirimForm(isi.render());
    assert.deepEqual([terkirim[0].siswa_ids, terkirim[0].uraian, terkirim[0].judul], [[LAIN.id], 'TEKS-YANG-DIKETIK', SESI.topik]);
  });

  it('409: pesan server tampil, sumber jadwal diambil ulang, formulir dan ketikan tidak dibongkar', async () => {
    const layar = buka();
    await muat(layar);
    env.qc.setQueryData(['bk-jadwal', {}], []);
    const sebelum = jumlah('/jadwal/');
    env.jawab = () => ({ data: { ...SESI, status: { kode: 'selesai' } } });
    await tolakKiriman(409, 'Sesi ini sudah punya catatan');
    await jeda();
    const pohon = layar.render();
    assert.equal(form(pohon).galatKirim, 'Sesi ini sudah punya catatan');
    assert.equal(cariNama(pohon, 'Alerts').props.error, 'Sesi ini sudah punya catatan');
    assert.equal(jumlah('/jadwal/'), sebelum + 1);
    assert.equal(env.qc.getQueryState(['bk-jadwal', {}]).isInvalidated, true);
    assert.equal(cariNama(pohon, 'JurnalForm').key, `${ID_JADWAL}|null`);
  });

  it('pemeriksaan ulang sesi gagal sesudah terpasang: murid disembunyikan dan simpan ditahan, ada coba lagi', async () => {
    const layar = buka();
    await muat(layar);
    env.jawab = () => { throw galat(500); };
    await env.qc.refetchQueries({ queryKey: ['bk-jadwal-detail'] });
    const pohon = await layar.tunggu();
    assert.equal(form(pohon).tahan, true);
    assert.match(teks(pohon), /belum dapat diperiksa ulang/);
  });
});

describe('sisa alamat lama', () => {
  const lama = `buat=1&siswa=${ID_MURID}`;

  it('jadwal dan tambah jurnal membuang buat dan siswa dari alamat, parameter lain bertahan', () => {
    env.pasang(m.jadwal.default, {}, { search: lama }).render();
    assert.deepEqual(env.pindah, [['/', { replace: true, state: null }]]);
    env.pindah.length = 0;
    const layar = env.pasang(m.tambah.default, {}, { search: `jadwal=${ID_JADWAL}&siswa=${ID_MURID}` });
    globalThis.__uji.useMutation = () => ({ mutate() {}, isPending: false });
    layar.render();
    assert.deepEqual(env.pindah, [[`/?jadwal=${ID_JADWAL}`, { replace: true, state: null }]]);
  });
});

describe('label hari libur', () => {
  const HARI_INI = '2026-12-23';
  const konteks = (hariIni) => (url) => (url.endsWith('/konteks')
    ? { data: { aktif: true, kelas: [], ...(hariIni === undefined ? {} : { hari_ini: hariIni }) } }
    : { data: null });
  const kasus = [
    ['libur hari ini', { tanggal: HARI_INI, libur: true, keterangan: 'Cuti bersama' }, /Hari libur: Cuti bersama/],
    ['libur tanpa keterangan', { tanggal: HARI_INI, libur: true, keterangan: null }, /Hari libur/],
    ['bukan libur', { tanggal: HARI_INI, libur: false, keterangan: 'Cuti bersama' }, null],
    ['tanggal basi', { tanggal: '2026-12-22', libur: true, keterangan: 'Cuti bersama' }, null],
    ['null', null, null],
    ['server lama', undefined, null],
  ];

  for (const [nama, hariIni, harap] of kasus) {
    it(`dasbor dan kepala Jadwal, ${nama}`, async () => {
      mock.timers.enable({ apis: ['Date'], now: Date.UTC(2026, 11, 23, 3) });
      env.jawab = konteks(hariIni);
      for (const komponen of [m.dasbor.default, m.jadwal.default]) {
        const layar = env.pasang(komponen);
        layar.render();
        await jeda(30);
        const isi = cariSemua(layar.render(), (el) => el.props.component !== 'h1').map(teksPohon).join(' ');
        if (harap) assert.match(isi, harap);
        else assert.doesNotMatch(isi, /libur/i);
      }
    });
  }
});
