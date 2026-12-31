// Formulir Catat Penanganan di dalam laci pengaduan: sumber segar per pembukaan, tanpa salinan teks pelapor, peringatan
// salin, kirim ganda, galat mempertahankan isian, muat ulang tidak mereset, dan laci tidak bisa ditutup selagi mengirim.
import { afterEach, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { MutationObserver } from '@tanstack/react-query';
import { cariNama, cariSemua, muatModulUji, teksPohon } from '../../../../utils/ujiKomponen.js';
import { GANGGUAN, MURID, TIRUAN_BK, buatLingkungan, galat, jeda } from '../../../../components/jurnal-bk/ujiBk.js';

let m;
before(async () => {
  m = await muatModulUji({
    catat: 'src/apps/guru-bk/pengaduan/Detail/CatatPenanganan.jsx',
    laci: 'src/apps/guru-bk/pengaduan/Detail/LaciPengaduan.jsx',
    rincian: 'src/views/apps/guru-bk/pengaduan/PengaduanDetail.jsx',
    form: 'src/apps/guru-bk/jurnal/JurnalForm.jsx',
    sesi: 'src/utils/cacheSesi.js',
  }, { tiruan: TIRUAN_BK });
});

const ID = '55555555-5555-4555-8555-555555555555';
const LAPORAN = 'Saya sering diejek teman sekelas di kantin setiap jam istirahat pertama.';
const ADUAN = {
  id: ID, kode_tiket: 'ADU-9', kategori: { kode: 'perundungan', label: 'Perundungan (bullying)' }, urgensi: { kode: 'normal' },
  status: { kode: 'baru' }, isi: LAPORAN, percakapan: [], catatan_internal: [], jurnal_ids: [], dibuat_pada: '2026-12-22T01:00:00Z',
};
const SALIN = 'Murid bercerita: sering DIEJEK teman sekelas, di kantin setiap jam.';

let env;
beforeEach(() => { env = buatLingkungan(); env.jawab = () => ({ data: ADUAN }); });
afterEach(() => env.tutup());

const form = (pohon) => cariNama(pohon, 'JurnalForm')?.props;
const peringatan = (pohon) => cariNama(pohon, 'PeringatanSalinan')?.props;

/** Formulir di laci dengan mutasi sungguhan (MutationObserver), supaya pembungkus sesi ikut teruji. */
const bukaCatat = async (tambahan = {}) => {
  const catatan = { sibuk: [], tersimpan: [], ditolak: 0, batal: 0, kirim: [], invalidasi: [], opsi: null, jalan: null };
  const props = {
    pengaduanId: ID, terbaru: ADUAN,
    onSibuk: (v) => catatan.sibuk.push(v),
    onBatal: () => { catatan.batal += 1; },
    onTersimpan: (kode) => catatan.tersimpan.push(kode),
    onDitolak: () => { catatan.ditolak += 1; },
    ...tambahan,
  };
  globalThis.__klien.post = async (url, badan) => { catatan.kirim.push({ url, badan }); return { data: { msg: 'Tersimpan' } }; };
  const layar = env.pasang(m.catat.default, props);
  env.qc.invalidateQueries = async ({ queryKey }) => { catatan.invalidasi.push(queryKey[0]); };
  globalThis.__uji.useMutation = (opsi) => {
    catatan.opsi = opsi;
    return {
      isPending: false,
      mutate: (isi) => { catatan.jalan = new MutationObserver(env.qc, opsi).mutate(isi).catch(() => {}); },
    };
  };
  layar.render();
  await layar.tunggu();
  return { layar, catatan, props };
};

describe('laci: sumber catatan', () => {
  it('salinan rincian di cache tidak dipakai: luring menampilkan galat, tanpa formulir', async () => {
    env.qc.setQueryData(['bk-pengaduan-detail', ID], ADUAN);
    GANGGUAN.luring(env);
    const { layar } = await bukaCatat();
    await jeda(40);
    const pohon = layar.render();
    assert.equal(form(pohon), undefined);
    assert.ok(cariNama(pohon, 'BilahGalatBk'));
  });

  it('isian awal tidak memuat teks pelapor, rahasia menyala, dan larangan menyalin tampil', async () => {
    const { layar } = await bukaCatat();
    const props = form(layar.render());
    assert.equal(props.varian, 'laci');
    assert.deepEqual(props.nilaiAwal, {
      kategori: 'sosial', judul: 'Tindak lanjut pengaduan ADU-9: Perundungan (bullying)', rahasia: true,
    });
    assert.equal(props.siswaAwal, undefined);
    assert.match(props.keteranganUraian, /Jangan menyalin teks pengaduan/);
    assert.doesNotMatch(JSON.stringify([props.nilaiAwal, props.keteranganUraian]), /diejek/);
  });

  it('pengaduan ditolak: rincian laci diminta memuat ulang (keluar lewat jalur laci)', async () => {
    env.jawab = () => { throw galat(404); };
    const { layar, catatan } = await bukaCatat();
    await jeda(40);
    layar.render();
    assert.ok(catatan.ditolak > 0);
    assert.equal(form(layar.render()), undefined);
  });

  it('pemeriksaan ulang laci gagal: simpan ditahan, formulir tidak dibongkar', async () => {
    const { layar, props } = await bukaCatat();
    const pohon = layar.render({ ...props, tahanInduk: true });
    assert.equal(form(pohon).tahan, true);
    assert.match(JSON.stringify(pohon), /belum dapat diperiksa ulang/);
  });
});

describe('laci: kirim', () => {
  const payload = { judul: 'Tindak lanjut', uraian: 'Murid sudah diajak bicara di ruang BK.', siswa_ids: [MURID.id] };

  it('6 kata berurutan sama: ditahan; "Ubah dulu" tidak mengirim, "Simpan tetap" mengirim sekali', async () => {
    const { layar, catatan } = await bukaCatat();
    form(layar.render()).onSubmit({ ...payload, uraian: SALIN });
    let pohon = layar.render();
    assert.equal(peringatan(pohon).diUraian, true);
    peringatan(pohon).onUbah();
    pohon = layar.render();
    assert.equal(peringatan(pohon), undefined);
    assert.deepEqual(catatan.kirim, []);

    form(pohon).onSubmit({ ...payload, uraian: SALIN });
    const { onSimpan } = peringatan(layar.render());
    onSimpan();
    onSimpan();
    await catatan.jalan;
    assert.equal(catatan.kirim.length, 1);
  });

  it('pesan pelapor yang masuk selagi formulir terbuka ikut diperiksa', async () => {
    const { layar, catatan, props } = await bukaCatat();
    const terbaru = { ...ADUAN, percakapan: [{ id: 1, dari: 'pelapor', isi: 'Kemarin tas saya disembunyikan di belakang lemari kelas.' }] };
    form(layar.render({ ...props, terbaru })).onSubmit({ ...payload, hasil: 'kemarin tas saya disembunyikan di belakang lemari' });
    assert.ok(peringatan(layar.render()));
    assert.deepEqual(catatan.kirim, []);
  });

  it('dua kiriman seketika hanya mengirim satu; sukses memberi tahu laci dan memuat ulang daftar', async () => {
    const { layar, catatan } = await bukaCatat();
    const { onSubmit } = form(layar.render());
    onSubmit(payload);
    onSubmit(payload);
    await catatan.jalan;
    onSubmit(payload);
    assert.deepEqual(catatan.kirim, [{ url: '/api/v1/guru-bk/jurnal', badan: { ...payload, jadwal_id: undefined, pengaduan_id: ID } }]);
    assert.deepEqual(catatan.sibuk, [true]);
    assert.deepEqual(catatan.tersimpan, ['ADU-9']);
    for (const kunci of ['bk-jurnal', 'bk-pengaduan', 'bk-pengaduan-detail']) assert.ok(catatan.invalidasi.includes(kunci), kunci);
    assert.equal(catatan.opsi.gcTime, 0);
    assert.equal(catatan.opsi.networkMode, 'always');
  });

  for (const status of [409, 500]) {
    it(`galat ${status}: pesan tampil, formulir tetap terpasang, dan bisa dikirim lagi`, async () => {
      const { layar, catatan } = await bukaCatat();
      let pernah = 0;
      globalThis.__klien.post = async () => {
        pernah += 1;
        throw Object.assign(new Error('x'), { response: { status, data: { msg: 'Belum bisa disimpan' } } });
      };
      form(layar.render()).onSubmit(payload);
      await catatan.jalan;
      const pohon = layar.render();
      assert.equal(form(pohon).galatKirim, 'Belum bisa disimpan');
      assert.deepEqual(catatan.tersimpan, []);
      assert.deepEqual(catatan.sibuk, [true, false]);
      form(pohon).onSubmit(payload);
      await catatan.jalan;
      assert.equal(pernah, 2);
    });
  }

  it('jawaban sesudah sesi berganti tidak memberi tahu apa pun', async () => {
    const { layar, catatan } = await bukaCatat();
    globalThis.__klien.post = async () => { m.sesi.naikkanGenerasiSesi(); return { data: {} }; };
    form(layar.render()).onSubmit(payload);
    await catatan.jalan;
    assert.deepEqual(catatan.tersimpan, []);
    assert.deepEqual(catatan.invalidasi, []);
  });
});

describe('formulir varian laci', () => {
  const pasang = (props = {}) => {
    const terkirim = [];
    const semua = {
      varian: 'laci', onSubmit: (p) => terkirim.push(p), onCancel() {},
      nilaiAwal: { kategori: 'sosial', judul: 'Tindak lanjut pengaduan ADU-9', rahasia: true }, ...props,
    };
    return { layar: env.pasang(m.form.default, semua), terkirim, props: semua };
  };
  const isian = (pohon, id) => cariSemua(pohon, (el) => el.props.id === id && el.props.name === id)[0].props;
  const kirim = (pohon) => cariSemua(pohon, (el) => el.props.component === 'form')[0].props.onSubmit({ preventDefault() {} });
  const galatIsian = (pohon) => cariSemua(pohon, (el, n) => n === 'IsianLaci' && Boolean(el.props.galat)).map((el) => el.props.galat);
  const lengkapi = (layar) => {
    isian(layar.render(), 'jam_mulai').onChange(new Date(2026, 0, 1, 9, 0));
    cariNama(layar.render(), 'SiswaBinaanAutocomplete').props.onChange([MURID]);
  };

  it('uraian wajib dan setiap galat tampil di bawah isiannya', () => {
    const { layar, terkirim } = pasang();
    kirim(layar.render());
    assert.deepEqual(galatIsian(layar.render()), ['Jam mulai wajib diisi.', 'Pilih sedikitnya satu murid.', 'Uraian wajib diisi.']);
    assert.deepEqual(terkirim, []);
  });

  it('jam selesai sebelum jam mulai ditandai di isiannya', () => {
    const { layar, terkirim } = pasang();
    lengkapi(layar);
    isian(layar.render(), 'jam_selesai').onChange(new Date(2026, 0, 1, 8, 0));
    isian(layar.render(), 'uraian').onChange({ target: { name: 'uraian', value: 'Isi' } });
    kirim(layar.render());
    assert.deepEqual(galatIsian(layar.render()), ['Jam selesai harus setelah jam mulai.']);
    assert.deepEqual(terkirim, []);
  });

  it('muat ulang laci tidak mereset isian, dan payload sama bentuknya dengan Tambah Jurnal', () => {
    const { layar, terkirim, props } = pasang();
    lengkapi(layar);
    isian(layar.render(), 'uraian').onChange({ target: { name: 'uraian', value: 'TEKS-YANG-DIKETIK' } });
    // Prop baru dari muat ulang berkala (nilai awal dihitung ulang dari jawaban server).
    const pohon = layar.render({ ...props, nilaiAwal: { kategori: 'pribadi', judul: 'Judul lain', rahasia: true } });
    assert.equal(isian(pohon, 'uraian').value, 'TEKS-YANG-DIKETIK');
    assert.equal(isian(pohon, 'judul').value, 'Tindak lanjut pengaduan ADU-9');
    assert.equal(isian(pohon, 'judul').inputProps.maxLength, 120);
    kirim(pohon);
    assert.equal(terkirim.length, 1);
    assert.deepEqual(
      [terkirim[0].siswa_ids, terkirim[0].uraian, terkirim[0].kategori, terkirim[0].jam_mulai, terkirim[0].rahasia, terkirim[0].status],
      [[MURID.id], 'TEKS-YANG-DIKETIK', 'sosial', '09:00', true, 'selesai'],
    );
  });

  it('kotak centang tersembunyi "Catatan rahasia" berukuran 1px, bukan menutupi isian lain', () => {
    const pohon = env.pasang(m.form.default, { varian: 'laci', onSubmit() {}, onCancel() {} }).render();
    const sakelar = cariNama(pohon, 'RahasiaLaci');
    const isi = env.pasang(sakelar.type, sakelar.props).render();
    const kotak = cariSemua(isi, (el) => el.props.role === 'switch')[0].props.sx;
    assert.deepEqual([kotak.width, kotak.height], ['1px', '1px']);
  });

  it('tombol Simpan dan Batal nonaktif selama mengirim', () => {
    const { layar } = pasang({ isSubmitting: true });
    const pohon = layar.render();
    assert.equal(cariNama(pohon, 'TombolUtama').props.disabled, true);
    assert.equal(cariNama(pohon, 'TombolGaris').props.disabled, true);
  });
});

describe('LaciPengaduan', () => {
  const pasang = (props) => {
    let tutup = 0;
    const pohon = env.pasang(m.laci.default, { judul: 'Catat penanganan', onTutup: () => { tutup += 1; }, ...props }).render();
    const tombol = cariSemua(pohon, (el) => el.props['aria-label'] === 'Tutup laci')[0].props;
    return { drawer: cariNama(pohon, 'Drawer').props, tombol, jumlah: () => tutup };
  };

  it('selagi mengirim: tombol tutup nonaktif, Escape dan latar diabaikan', () => {
    const { drawer, tombol, jumlah } = pasang({ sibuk: true, tahanLatar: true });
    drawer.onClose({}, 'escapeKeyDown');
    drawer.onClose({}, 'backdropClick');
    assert.equal(tombol.disabled, true);
    assert.equal(jumlah(), 0);
  });

  it('saat mengisi: klik latar tidak membuang ketikan, Escape tetap menutup', () => {
    const { drawer, jumlah } = pasang({ tahanLatar: true });
    drawer.onClose({}, 'backdropClick');
    assert.equal(jumlah(), 0);
    drawer.onClose({}, 'escapeKeyDown');
    assert.equal(jumlah(), 1);
  });

  it('tampilan detail: klik latar menutup seperti sebelumnya', () => {
    const { drawer, jumlah } = pasang({});
    drawer.onClose({}, 'backdropClick');
    assert.equal(jumlah(), 1);
  });
});

describe('rincian: tukar tampilan di dalam laci', () => {
  const buka = async () => {
    const toast = [];
    env.jawab = (url) => (url.endsWith('/konteks') ? { data: { aktif: true, is_koordinator: false, id: 'bk-a' } } : { data: ADUAN });
    const layar = env.pasang(m.rincian.default, {}, { params: { id: ID } });
    globalThis.__uji.konteks = (isi) => toast.push(isi);
    layar.render();
    await layar.tunggu();
    const laci = () => cariNama(layar.render(), 'LaciPengaduan').props;
    const formulir = () => cariNama(layar.render(), 'CatatPenanganan')?.props;
    cariNama(layar.render(), 'KelolaPengaduanPanel').props.onCatatJurnal();
    return { layar, laci, formulir, toast };
  };

  it('tombol catat membuka formulir di laci tanpa pindah halaman; rincian tetap terpasang tetapi tersembunyi', async () => {
    const { layar, laci, formulir } = await buka();
    assert.equal(laci().judul, 'Catat penanganan');
    assert.equal(formulir().pengaduanId, ID);
    assert.deepEqual(env.pindah, []);
    const pohon = layar.render();
    assert.equal(cariSemua(pohon, (el) => el.type === 'div' && el.props.hidden === true).length, 1);
    assert.ok(cariNama(pohon, 'PercakapanPelapor'));
    formulir().onBatal();
    assert.equal(formulir(), undefined);
    assert.equal(laci().judul, 'Detail pengaduan');
  });

  it('selagi mengirim, Kembali, Batal, dan Tutup laci tidak memutus apa pun', async () => {
    const { laci, formulir } = await buka();
    const { onSibuk, onBatal } = formulir();
    const { onTutup } = laci();
    onSibuk(true);
    // Penangan lama (belum sempat render ulang) juga harus tertahan.
    onBatal();
    onTutup();
    assert.ok(formulir());
    assert.deepEqual(env.pindah, []);
    assert.equal(laci().sibuk, true);
  });

  it('sesudah tersimpan: kembali ke detail dan pemberitahuan tampil', async () => {
    const { laci, formulir, toast } = await buka();
    formulir().onSibuk(true);
    formulir().onTersimpan('ADU-9');
    assert.equal(formulir(), undefined);
    assert.equal(laci().sibuk, false);
    assert.deepEqual(toast, [{ judul: 'Catatan tersimpan', teks: 'Catatan penanganan ditautkan ke ADU-9.' }]);
  });

  it('muat ulang berkala tidak membongkar formulir', async () => {
    const { layar, formulir } = await buka();
    env.jawab = () => ({ data: { ...ADUAN, status: { kode: 'ditinjau' } } });
    await env.qc.refetchQueries({ queryKey: ['bk-pengaduan-detail'] });
    await layar.tunggu();
    assert.equal(formulir().terbaru.status.kode, 'ditinjau');
    assert.equal(formulir().tahanInduk, false);
  });

  it('pengaduan dialihkan selagi mengisi: keluar ke papan seperti sebelumnya', async () => {
    const { layar, formulir } = await buka();
    env.jawab = () => { throw galat(404); };
    await env.qc.refetchQueries({ queryKey: ['bk-pengaduan-detail'] });
    await layar.tunggu();
    assert.equal(formulir(), undefined);
    assert.equal(env.pindah.at(-1)[0], '/dashboard/guru-bk/pengaduan');
    assert.match(teksPohon(env.pindah.at(-1)[1].state.pesan), /sudah tidak ditugaskan/);
  });
});
