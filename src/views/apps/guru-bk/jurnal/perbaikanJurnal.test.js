// Tinjauan keempat portal BK, butir halaman Jurnal: daftar murid berubah di tempat lain saat Ubah, sumber pengaduan per
// pembukaan, penghitung yang gagal, Batal selama pengiriman, dan sesi yang tidak bisa dicatat lagi sesudah 409.
import { afterEach, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, teksPohon } from '../../../../utils/ujiKomponen.js';
import { GANGGUAN, ID_JURNAL, ID_MURID, MURID, TIRUAN_BK, buatLingkungan, catatan, galat, jeda } from '../../../../components/jurnal-bk/ujiBk.js';

let m;
before(async () => {
  m = await muatModulUji({
    ubah: 'src/views/apps/guru-bk/jurnal/JurnalEdit.jsx',
    tambah: 'src/views/apps/guru-bk/jurnal/JurnalAdd.jsx',
    harian: 'src/views/apps/guru-bk/jurnal/JurnalHarianPage.jsx',
    form: 'src/apps/guru-bk/jurnal/JurnalForm.jsx',
    berubah: 'src/apps/guru-bk/jurnal/DaftarMuridBerubah.jsx',
    ringkas: 'src/apps/guru-bk/jurnal/RingkasJurnal.jsx',
    salinan: 'src/apps/guru-bk/jurnal/PeringatanSalinan.jsx',
  }, {
    tiruan: {
      ...TIRUAN_BK,
      '(^|/)axiosInstance(\\.js)?$': 'export default { get: (...a) => globalThis.__klien.get(...a), post: (...a) => globalThis.__klien.post(...a), patch: (...a) => globalThis.__klien.patch(...a) };',
    },
  });
});

let env;
beforeEach(() => { env = buatLingkungan(); env.jawab = sehat; });
afterEach(() => env.tutup());

const LAIN = { id: '99999999-9999-4999-8999-999999999999', nama: 'Murid Tambahan', nis: '9', kelas: { id: 8, nama: 'X-2' } };
const ID_JADWAL = '44444444-4444-4444-8444-444444444444';
const ID_ADUAN = '55555555-5555-4555-8555-555555555555';
const SESI = {
  id: ID_JADWAL, tanggal: '2026-12-10', jam_mulai: '09:00', jam_selesai: '09:45', topik: 'Topik sesi uji',
  jenis_layanan: { kode: 'konseling_individu' }, siswa: [MURID], status: { kode: 'terjadwal' },
};
const ADUAN = { id: ID_ADUAN, kode_tiket: 'PGD-001', kategori: { kode: 'perundungan', label: 'Perundungan' } };
const CATATAN = catatan({ rahasia: false, bisa_ubah: true, tanggal: '2026-12-02', judul: 'Judul uji panjang' });
const sehat = (url) => {
  if (url.endsWith('/konteks')) return { data: { aktif: true, is_koordinator: false, kelas: [] } };
  if (url.includes('/jurnal/')) return { data: CATATAN };
  if (url.includes('/jadwal/')) return { data: SESI };
  if (url.includes('/pengaduan/')) return { data: ADUAN };
  if (url.includes('/pemetaan/siswa/')) return { data: MURID };
  if (url.endsWith('/jurnal')) return { data: [], meta: { total: 0, ringkasan: {} } };
  return { data: null };
};
const teks = (pohon) => JSON.stringify(pohon);
const form = (pohon) => cariNama(pohon, 'JurnalForm')?.props;
const pemilih = (pohon) => cariNama(pohon, 'SiswaBinaanAutocomplete')?.props;
const uraian = (pohon) => cariSemua(pohon, (el) => el.props.id === 'uraian' && el.props.name === 'uraian')[0].props;
const kirimForm = (pohon) => cariSemua(pohon, (el) => el.props.component === 'form')[0].props.onSubmit({ preventDefault() {} });
const muat = async (layar) => { layar.render(); return layar.tunggu(); };

describe('Ubah catatan: daftar murid berubah di tempat lain', () => {
  let patch;
  let mutasi;
  const buka = () => {
    patch = [];
    globalThis.__klien.patch = async (_url, badan) => { patch.push(badan); return { data: {} }; };
    const layar = env.pasang(m.ubah.default, {}, { params: { id: ID_JURNAL } });
    globalThis.__uji.useMutation = (opsi) => { mutasi = opsi; return { mutate() {}, isPending: false }; };
    return layar;
  };
  // Urutan seperti TanStack: konteks dari onMutate (generasi sesi) diteruskan ke onSuccess.
  const kirim = async (payload) => {
    const konteks = await mutasi.onMutate(payload);
    mutasi.onSuccess(await mutasi.mutationFn(payload), payload, konteks);
  };
  const serverBerubah = () => {
    env.jawab = (url) => (url.includes('/jurnal/') ? { data: { ...CATATAN, siswa: [MURID, LAIN] } } : sehat(url));
  };

  it('daftar sama: diambil ulang sekali lalu PATCH dikirim', async () => {
    const layar = buka();
    await muat(layar);
    const sebelum = env.panggilan.length;
    await mutasi.mutationFn({ siswa_ids: [ID_MURID] });
    assert.equal(env.panggilan.length, sebelum + 1);
    assert.deepEqual(patch, [{ siswa_ids: [ID_MURID] }]);
  });

  it('daftar berbeda: tidak dikirim, formulir tetap dengan daftar terbaru untuk diputuskan', async () => {
    const layar = buka();
    await muat(layar);
    serverBerubah();
    await kirim({ siswa_ids: [ID_MURID] });
    const pohon = layar.render();
    assert.deepEqual(patch, []);
    assert.deepEqual(form(pohon).bentrokMurid.map((s) => s.id), [ID_MURID, LAIN.id]);
    assert.equal(form(pohon).entri.id, ID_JURNAL);

    // Sesudah diputuskan, daftar server itu menjadi acuan: kiriman berikutnya lolos selama server tidak berubah lagi.
    form(pohon).onBentrokSelesai(form(pohon).bentrokMurid);
    layar.render();
    await kirim({ siswa_ids: [ID_MURID] });
    assert.equal(patch.length, 1);
  });

  for (const [nama, tombol, harap] of [
    ['muat daftar terbaru', 'onMuat', [ID_MURID, LAIN.id]],
    ['pakai daftar di formulir', 'onPertahankan', [ID_MURID]],
  ]) {
    it(`formulir, ${nama}: teks bertahan, simpan ditahan sampai dipilih`, () => {
      const terkirim = [];
      let selesai = null;
      const props = {
        entri: CATATAN, onSubmit: (p) => terkirim.push(p), onCancel() {},
        onBentrokSelesai: (daftar) => { selesai = daftar; },
      };
      const layar = env.pasang(m.form.default, props);
      uraian(layar.render()).onChange({ target: { name: 'uraian', value: 'TEKS-YANG-DIKETIK' } });
      let pohon = layar.render({ ...props, bentrokMurid: [MURID, LAIN] });
      assert.equal(cariNama(pohon, 'SubmitButton').props.disabled, true);
      kirimForm(pohon);
      assert.deepEqual(terkirim, []);
      cariNama(pohon, 'DaftarMuridBerubah').props[tombol]();
      assert.equal(selesai.length, 2);
      pohon = layar.render(props);
      assert.equal(uraian(pohon).value, 'TEKS-YANG-DIKETIK');
      assert.deepEqual(pemilih(pohon).value.map((s) => s.id), harap);
      kirimForm(pohon);
      assert.deepEqual(terkirim.map((p) => [p.siswa_ids, p.uraian]), [[harap, 'TEKS-YANG-DIKETIK']]);
    });
  }

  it('keterangan menyebut murid yang akan dikeluarkan', () => {
    const pohon = env.pasang(m.berubah.default, { terbaru: [MURID, LAIN], dipilih: [MURID], onMuat() {}, onPertahankan() {} }).render();
    assert.match(teksPohon(pohon), /sudah diubah di tempat lain/);
    assert.match(teksPohon(pohon), /akan mengeluarkan: Murid Tambahan \(X-2\)/);
  });
});

describe('Tambah dari pengaduan: sumber terikat pembukaan', () => {
  const buka = () => env.pasang(m.tambah.default, {}, { search: `pengaduan=${ID_ADUAN}` });

  it('salinan dari halaman pengaduan tidak dipakai saat luring: gagal dengan coba lagi, tanpa formulir', async () => {
    env.qc.setQueryData(['bk-pengaduan-detail', ID_ADUAN], ADUAN);
    GANGGUAN.luring(env);
    const layar = buka();
    layar.render();
    await jeda(60);
    const pohon = layar.render();
    assert.equal(form(pohon), undefined);
    assert.match(teks(pohon), /Data pengaduan gagal dimuat/);
    assert.doesNotMatch(teks(pohon), /PGD-001/);
  });

  for (const status of [500, 403]) {
    it(`pemeriksaan ulang ${status} sesudah terpasang: murid disembunyikan dan simpan ditahan`, async () => {
      const layar = buka();
      assert.equal(form(await muat(layar)).tahan, false);
      env.jawab = () => { throw galat(status); };
      await env.qc.refetchQueries({ queryKey: ['bk-pengaduan-detail'] });
      const pohon = await layar.tunggu();
      assert.equal(form(pohon).tahan, true);
      assert.match(teks(pohon), /Data pengaduan belum dapat diperiksa ulang/);
    });
  }
});

describe('Catat dari pengaduan: peringatan salin kalimat pelapor', () => {
  const LAPORAN = 'Saya sering diejek teman sekelas di kantin setiap jam istirahat pertama.';
  const DENGAN_ISI = { ...ADUAN, isi: LAPORAN, percakapan: [{ id: 1, dari: 'pelapor', isi: 'Kemarin tas saya disembunyikan di belakang lemari kelas.' }] };
  const SALIN = 'Murid bercerita: sering DIEJEK teman sekelas, di kantin setiap jam.';
  let terkirim;
  const buka = async () => {
    env.jawab = (url) => (url.includes('/pengaduan/') ? { data: DENGAN_ISI } : sehat(url));
    terkirim = [];
    const layar = env.pasang(m.tambah.default, {}, { search: `pengaduan=${ID_ADUAN}` });
    globalThis.__uji.useMutation = () => ({ mutate: (p) => terkirim.push(p), isPending: false });
    await muat(layar);
    return layar;
  };
  const peringatan = (pohon) => cariNama(pohon, 'PeringatanSalinan')?.props;

  it('teks pelapor tidak pernah menjadi isian', async () => {
    const layar = await buka();
    const props = form(layar.render());
    assert.doesNotMatch(JSON.stringify([props.nilaiAwal, props.siswaAwal, props.keteranganUraian]), /diejek|disembunyikan di belakang/);
  });

  it('6 kata berurutan yang sama: ditahan dengan peringatan; "Ubah dulu" tidak mengirim, "Simpan tetap" mengirim', async () => {
    const layar = await buka();
    const payload = { judul: 'Tindak lanjut pengaduan', uraian: SALIN };
    form(layar.render()).onSubmit(payload);
    let pohon = layar.render();
    assert.deepEqual(terkirim, []);
    assert.equal(peringatan(pohon).diUraian, true);
    peringatan(pohon).onUbah();
    pohon = layar.render();
    assert.equal(peringatan(pohon), undefined);
    assert.deepEqual(terkirim, []);

    form(pohon).onSubmit(payload);
    peringatan(layar.render()).onSimpan();
    assert.deepEqual(terkirim, [payload]);
    assert.equal(peringatan(layar.render()), undefined);
  });

  it('salinan di isian lain dan dari pesan lanjutan pelapor juga ditahan', async () => {
    const layar = await buka();
    form(layar.render()).onSubmit({ uraian: 'Ringkas.', hasil: 'kemarin tas saya disembunyikan di belakang lemari' });
    assert.equal(peringatan(layar.render()).diUraian, false);
    assert.deepEqual(terkirim, []);
  });

  it('tulisan sendiri atau kurang dari 6 kata sama: langsung dikirim', async () => {
    const layar = await buka();
    const payload = { judul: 'Tindak lanjut', uraian: 'Murid mengeluh sering diejek teman sekelas di lingkungan sekolah.' };
    form(layar.render()).onSubmit(payload);
    assert.deepEqual(terkirim, [payload]);
    assert.equal(peringatan(layar.render()), undefined);
  });

  it('dialog menyebut tiket dan alasan', () => {
    const pohon = env.pasang(m.salinan.default, { kodeTiket: 'PGD-001', diUraian: true, onUbah() {}, onSimpan() {} }).render();
    const dialog = cariNama(pohon, 'DialogBk').props;
    assert.equal(dialog.judul, 'Uraian menyalin teks pengaduan');
    assert.equal(dialog.keterangan, 'Tiket PGD-001');
    assert.match(teksPohon(dialog.children), /identitas pelapor/);
  });
});

describe('Jurnal Harian: hanya penghitung yang gagal', () => {
  it('galat dengan coba lagi, lalu pulih; daftar tetap tampil', async () => {
    env.jawab = (url, params) => {
      if (url.endsWith('/jurnal') && params.limit === 1) throw galat(500);
      return sehat(url);
    };
    const layar = env.pasang(m.harian.default);
    layar.render();
    await jeda(60);
    const ringkas = (pohon) => cariNama(pohon, 'RingkasJurnal').props;
    let pohon = layar.render();
    assert.equal(ringkas(pohon).gagal, true);
    assert.equal(cariNama(pohon, 'LinimasaJurnal').props.isError, false);
    env.jawab = sehat;
    ringkas(pohon).onCobaLagi();
    await jeda(60);
    pohon = layar.render();
    assert.equal(ringkas(pohon).gagal, false);
    assert.equal(ringkas(pohon).isLoading, false);
  });

  it('kartu ringkasan tanpa angka menampilkan galat, bukan rangka', () => {
    const pohon = env.pasang(m.ringkas.default, { metrik: [], isLoading: true, gagal: true, onCobaLagi() {} }).render();
    assert.equal(cariNama(pohon, 'Skeleton'), null);
    assert.equal(cariNama(pohon, 'Alert').props.action.props.children, 'Coba lagi');
  });
});

describe('Batal selama pengiriman', () => {
  it('Batal nonaktif saat mengirim', () => {
    const props = { entri: CATATAN, onSubmit() {}, onCancel() {} };
    const layar = env.pasang(m.form.default, props);
    assert.equal(Boolean(cariNama(layar.render(), 'CancelButton').props.disabled), false);
    assert.equal(cariNama(layar.render({ ...props, isSubmitting: true }), 'CancelButton').props.disabled, true);
  });
});

describe('Catat Hasil sesudah 409', () => {
  let mutasi;
  const buka = async () => {
    const layar = env.pasang(m.tambah.default, {}, { search: `jadwal=${ID_JADWAL}` });
    globalThis.__uji.useMutation = (opsi) => { mutasi = opsi; return { mutate() {}, isPending: false }; };
    await muat(layar);
    return layar;
  };
  const tolak = async (statusBaru, jurnalId = null) => {
    env.jawab = (url) => (url.includes('/jadwal/') ? { data: { ...SESI, status: { kode: statusBaru }, jurnal_id: jurnalId } } : sehat(url));
    globalThis.__klien.post = async () => { throw Object.assign(new Error('x'), { response: { status: 409, data: { msg: 'Sudah dicatat' } } }); };
    // Kiriman terikat sesi: konteksnya dibuat `onMutate`, seperti urutan TanStack.
    const konteks = await mutasi.onMutate({});
    await mutasi.mutationFn({}).catch((err) => mutasi.onError(err, {}, konteks));
    await jeda(40);
  };

  // Selesai baru menutup sesi bila sudah punya catatan (selesai tanpa catatan boleh dicatat, aturan server).
  for (const [status, label, jurnalId] of [['selesai', 'Selesai', ID_JURNAL], ['dibatalkan', 'Dibatalkan'], ['tidak_hadir', 'Tidak Hadir']]) {
    it(`status ${status}: simpan ditahan dan dijelaskan, formulir tetap`, async () => {
      const layar = await buka();
      await tolak(status, jurnalId);
      const pohon = layar.render();
      assert.equal(form(pohon).kunciSimpan, true);
      assert.equal(form(pohon).tahan, false);
      assert.match(teks(pohon), new RegExp(`berstatus ${label}`));
      assert.doesNotMatch(teks(pohon), /otomatis ditandai/);
    });
  }

  it('status masih terjadwal: simpan tidak ditahan', async () => {
    const layar = await buka();
    await tolak('terjadwal');
    assert.equal(form(layar.render()).kunciSimpan, false);
  });

  it('formulir yang dikunci tidak mengirim dan isiannya tetap', () => {
    const terkirim = [];
    const props = { entri: CATATAN, onSubmit: (p) => terkirim.push(p), onCancel() {} };
    const layar = env.pasang(m.form.default, props);
    uraian(layar.render()).onChange({ target: { name: 'uraian', value: 'TEKS-YANG-DIKETIK' } });
    const pohon = layar.render({ ...props, kunciSimpan: true });
    assert.equal(cariNama(pohon, 'SubmitButton').props.disabled, true);
    kirimForm(pohon);
    assert.deepEqual(terkirim, []);
    assert.equal(uraian(pohon).value, 'TEKS-YANG-DIKETIK');
  });
});
