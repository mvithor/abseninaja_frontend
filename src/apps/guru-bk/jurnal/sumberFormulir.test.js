// Formulir catatan bersumber (tinjauan ulang BK, 23 Desember 2026): isian bawaan ikut tersembunyi saat akses sumber tidak
// terbukti, tutup tertunda batal bila halaman sudah dilepas, syarat Catat Hasil, penolakan yang menyangkut sumber, sesi pada
// POST, metadata pengaduan saat rincian tertahan, dan pengingat salin pada Ubah catatan dari pengaduan.
import { afterEach, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { MutationObserver } from '@tanstack/react-query';
import { cariNama, cariSemua, muatModulUji, teksPohon } from '../../../utils/ujiKomponen.js';
import { ID_JURNAL, MURID, TIRUAN_BK, buatLingkungan, catatan, galat, jeda } from '../../../components/jurnal-bk/ujiBk.js';
import { buatRequestInterceptor } from '../../../utils/axiosInterceptors.js';

let m;
before(async () => {
  m = await muatModulUji({
    tambah: 'src/views/apps/guru-bk/jurnal/JurnalAdd.jsx',
    ubah: 'src/views/apps/guru-bk/jurnal/JurnalEdit.jsx',
    form: 'src/apps/guru-bk/jurnal/JurnalForm.jsx',
    catat: 'src/apps/guru-bk/pengaduan/Detail/CatatPenanganan.jsx',
    rincian: 'src/views/apps/guru-bk/pengaduan/PengaduanDetail.jsx',
    sesi: 'src/utils/cacheSesi.js',
  }, { tiruan: TIRUAN_BK });
});

const ID_ADUAN = '55555555-5555-4555-8555-555555555555';
const ID_JADWAL = '44444444-4444-4444-8444-444444444444';
const ADUAN = {
  id: ID_ADUAN, kode_tiket: 'ADU-9', kategori: { kode: 'perundungan', label: 'Perundungan' }, urgensi: { kode: 'normal' },
  status: { kode: 'ditutup' }, isi: 'LAPORAN', cuplikan: 'LAPORAN', lokasi: 'LOKASI', alasan_tutup: 'ALASAN-TUTUP',
  jurnal_ids: ['a', 'b'], dibuat_pada: '2026-12-22T01:00:00Z', percakapan: [], catatan_internal: [],
};
const SESI = {
  id: ID_JADWAL, tanggal: '2026-12-10', jam_mulai: '09:17', jam_selesai: '09:45', topik: 'TOPIK-SESI-SENSITIF',
  jenis_layanan: { kode: 'mediasi' }, siswa: [MURID], status: { kode: 'terjadwal' }, jurnal_id: null, bisa_ubah: true,
  bk: { id: 'bk-a', nama: 'Bu Sari' },
};
const PAYLOAD = { judul: 'Tindak lanjut', uraian: 'Murid sudah diajak bicara.', siswa_ids: [MURID.id] };

let env;
beforeEach(() => { env = buatLingkungan(); });
afterEach(() => env.tutup());

const sehat = (url) => {
  if (url.includes('/jadwal/')) return { data: SESI };
  if (url.includes('/pengaduan/')) return { data: ADUAN };
  return { data: { aktif: true, kelas: [] } };
};
const form = (pohon) => cariNama(pohon, 'JurnalForm')?.props;
const teksAlert = (pohon) => JSON.stringify(cariSemua(pohon, (e, n) => n === 'Alert').map((e) => e.props.children));
const isian = (pohon, id) => cariSemua(pohon, (e) => e.props.id === id && e.props.name === id)[0].props;
const pilih = (pohon, name) => cariSemua(pohon, (e) => e.props.name === name && e.props.opsi)[0].props;
const jumlah = (potongan) => env.panggilan.filter((p) => p.url.includes(potongan)).length;

/** Tambah Jurnal dengan mutasi sungguhan (MutationObserver), supaya pembungkus sesi ikut teruji. */
const bukaTambah = async (search, jawab = sehat) => {
  env.jawab = jawab;
  const catatan = { kirim: [], jalan: null, lepas: null, tolak: null };
  globalThis.__klien.post = (url, badan, konfig) => {
    catatan.kirim.push({ url, badan, konfig });
    return new Promise((r, j) => {
      catatan.lepas = () => r({ data: { msg: 'TERSIMPAN' } });
      catatan.tolak = (status, msg) => j(Object.assign(new Error(msg), { response: { status, data: { msg } } }));
    });
  };
  const layar = env.pasang(m.tambah.default, {}, { search });
  globalThis.__uji.useMutation = (opsi) => ({
    isPending: false,
    mutate: (isi) => { catatan.jalan = new MutationObserver(env.qc, opsi).mutate(isi).catch(() => {}); },
  });
  layar.render();
  await layar.tunggu();
  return { layar, catatan };
};

/** Nilai yang benar-benar diterima komponen isian pada render formulir, bukan prop `tahan`. */
const renderForm = (props) => {
  const induk = globalThis.__uji;
  const layar = env.pasang(m.form.default, props);
  // `pasang` mengganti alamat tiruan; halaman induk yang masih dirender harus tetap membaca alamatnya sendiri.
  if (induk) globalThis.__uji = induk;
  return (baru) => layar.render(baru ? { ...props, ...baru } : props);
};
const nilai = (pohon) => ({
  tanggal: isian(pohon, 'tanggal').value,
  jam_mulai: isian(pohon, 'jam_mulai').value,
  jam_selesai: isian(pohon, 'jam_selesai').value,
  judul: isian(pohon, 'judul').value,
});

describe('isian bawaan dari sumber mengikuti akses sumber', () => {
  const GANGGU = [['galat 500', 500], ['ditolak 404', 404]];

  for (const [sebab, status] of GANGGU) {
    it(`sesi konseling, ${sebab}: topik, waktu, dan layanan tidak dirender; pulih kembali`, async () => {
      const { layar } = await bukaTambah(`jadwal=${ID_JADWAL}`);
      const awal = form(layar.render());
      const isi = renderForm(awal);
      assert.equal(nilai(isi()).judul, SESI.topik);
      assert.equal(pilih(isi(), 'jenis_layanan').value, 'mediasi');

      env.jawab = () => { throw galat(status); };
      await env.qc.refetchQueries({ queryKey: ['bk-jadwal-detail'] });
      await jeda(60);
      const tertahan = isi(form(layar.render()));
      assert.deepEqual(nilai(tertahan), { tanggal: null, jam_mulai: null, jam_selesai: null, judul: '' });
      assert.equal(pilih(tertahan, 'jenis_layanan').value, 'konseling_individu');
      assert.equal(isian(tertahan, 'judul').disabled, true);
      assert.doesNotMatch(JSON.stringify(tertahan), /TOPIK-SESI/);

      const pulih = isi({ ...awal, tahan: false });
      assert.equal(nilai(pulih).judul, SESI.topik);
      assert.ok(nilai(pulih).jam_mulai);
      assert.equal(pilih(pulih, 'jenis_layanan').value, 'mediasi');
    });

    it(`pengaduan, ${sebab}: judul berkode tiket dan kategori tidak dirender`, async () => {
      const { layar } = await bukaTambah(`pengaduan=${ID_ADUAN}`);
      const isi = renderForm(form(layar.render()));
      assert.match(nilai(isi()).judul, /ADU-9/);
      env.jawab = () => { throw galat(status); };
      await env.qc.refetchQueries({ queryKey: ['bk-pengaduan-detail'] });
      await jeda(60);
      const tertahan = isi(form(layar.render()));
      assert.equal(nilai(tertahan).judul, '');
      assert.equal(pilih(tertahan, 'kategori').value, '');
      assert.doesNotMatch(JSON.stringify(tertahan), /ADU-9/);
    });
  }

  const bawaan = { judul: 'TOPIK-SESI', jam_mulai: '09:00', kategori: 'sosial' };
  const ketik = (isi, name, value) => isian(isi(), name).onChange({ target: { name, value } });

  it('ketikan guru di luar judul tetap tampil selagi tertahan; judul dari sumber dikosongkan walau diganti penuh', () => {
    const isi = renderForm({ nilaiAwal: bawaan, onSubmit() {}, onCancel() {} });
    ketik(isi, 'judul', 'Judul tulisan guru');
    ketik(isi, 'uraian', 'URAIAN-GURU');
    pilih(isi(), 'kategori').onChange({ target: { name: 'kategori', value: 'pribadi' } });
    const tertahan = isi({ tahan: true });
    assert.equal(isian(tertahan, 'judul').value, '');
    assert.equal(isian(tertahan, 'judul').disabled, true);
    assert.equal(isian(tertahan, 'uraian').value, 'URAIAN-GURU');
    assert.equal(pilih(tertahan, 'kategori').value, 'pribadi');
    assert.equal(pilih(tertahan, 'kategori').nonaktif, false);
    assert.equal(isian(isi({ tahan: false }), 'judul').value, 'Judul tulisan guru');
  });

  it('judul bawaan yang disunting sebagian atau dihapus tetap dikosongkan dan nonaktif, lalu kembali utuh', () => {
    const isi = renderForm({ nilaiAwal: { judul: 'Tindak lanjut pengaduan ADU-9: Perundungan' }, onSubmit() {}, onCancel() {} });
    for (const suntingan of ['Tindak lanjut ADU-9 di kantin', '']) {
      ketik(isi, 'judul', suntingan);
      const tertahan = isi({ tahan: true });
      assert.deepEqual([isian(tertahan, 'judul').value, isian(tertahan, 'judul').disabled], ['', true]);
      assert.doesNotMatch(JSON.stringify(tertahan), /ADU-9/);
      const pulih = isi({ tahan: false });
      assert.deepEqual([isian(pulih, 'judul').value, isian(pulih, 'judul').disabled], [suntingan, false]);
    }
  });

  it('sumber tanpa judul: ketikan guru tetap tampil dan bisa diubah', () => {
    const isi = renderForm({ nilaiAwal: { judul: '', jam_mulai: '09:00' }, onSubmit() {}, onCancel() {} });
    ketik(isi, 'judul', 'Judul tulisan guru');
    const tertahan = isi({ tahan: true });
    assert.deepEqual([isian(tertahan, 'judul').value, isian(tertahan, 'judul').disabled], ['Judul tulisan guru', false]);
  });

  it('isian bawaan yang disembunyikan nonaktif selagi tertahan, termasuk yang sama dengan nilai netral', () => {
    const nilaiAwal = {
      tanggal: new Date(2026, 11, 10), jam_mulai: '09:00', jam_selesai: '09:45', jenis_layanan: 'konseling_individu', kategori: 'sosial',
    };
    const isi = renderForm({ nilaiAwal, onSubmit() {}, onCancel() {} });
    const nonaktif = (pohon) => [
      isian(pohon, 'tanggal').disabled, isian(pohon, 'jam_mulai').disabled, isian(pohon, 'jam_selesai').disabled,
      pilih(pohon, 'jenis_layanan').nonaktif, pilih(pohon, 'kategori').nonaktif,
    ];
    assert.deepEqual(nonaktif(isi()), [false, false, false, false, false]);
    assert.deepEqual(nonaktif(isi({ tahan: true })), [true, true, true, true, true]);
    assert.deepEqual(nonaktif(isi({ tahan: false })), [false, false, false, false, false]);
    // Sampai ke tombol dropdown yang dirender.
    const elemen = cariSemua(isi({ tahan: true }), (e) => e.props.name === 'jenis_layanan' && e.props.opsi)[0];
    const tombol = env.pasang(elemen.type, elemen.props).render();
    assert.equal(cariNama(tombol, 'Dropdown').props.nonaktif, true);
  });

  it('judul bawaan yang hanya ditambahi guru ikut disembunyikan dan tidak hilang', () => {
    const isi = renderForm({ nilaiAwal: bawaan, onSubmit() {}, onCancel() {} });
    ketik(isi, 'judul', 'TOPIK-SESI pertemuan kedua');
    assert.equal(isian(isi({ tahan: true }), 'judul').value, '');
    assert.equal(isian(isi(), 'judul').value, 'TOPIK-SESI pertemuan kedua');
  });

  it('nilai bawaan tetap dikenali sesudah induk tidak lagi memberikannya', () => {
    const isi = renderForm({ nilaiAwal: bawaan, onSubmit() {}, onCancel() {} });
    assert.equal(isian(isi({ tahan: true, nilaiAwal: {} }), 'judul').value, '');
  });
});

describe('Tambah Jurnal: halaman dilepas sebelum server menjawab', () => {
  it('sukses yang terlambat tidak menjadwalkan tutup', async () => {
    const { layar, catatan } = await bukaTambah(`jadwal=${ID_JADWAL}`);
    form(layar.render()).onSubmit(PAYLOAD);
    await jeda();
    layar.bongkar();
    catatan.lepas();
    await catatan.jalan;
    await jeda(1300);
    assert.deepEqual(env.pindah.filter((a) => a[0] === -1), []);
  });
});

describe('Catat Hasil: syarat ditegakkan di formulir', () => {
  const buka = (ubah) => bukaTambah(`jadwal=${ID_JADWAL}`, (url) => (url.includes('/jadwal/') ? { data: { ...SESI, ...ubah } } : sehat(url)));
  for (const [nama, ubah, pesan] of [
    ['sesi milik Guru BK lain', { bisa_ubah: false }, /Bu Sari/],
    ['hari sesi belum tiba', { tanggal: '2099-01-05' }, /mulai hari pelaksanaan/],
  ]) {
    it(`${nama}: tanpa formulir, dengan pesan`, async () => {
      const { layar } = await buka(ubah);
      const pohon = layar.render();
      assert.equal(form(pohon), undefined);
      assert.match(teksAlert(pohon), pesan);
      assert.ok(cariNama(pohon, 'CancelButton'));
    });
  }

  it('berubah selagi mengetik: draf tetap, simpan ditahan', async () => {
    const { layar } = await buka({});
    env.jawab = () => ({ data: { ...SESI, tanggal: '2099-01-05' } });
    await env.qc.refetchQueries({ queryKey: ['bk-jadwal-detail'] });
    const pohon = await layar.tunggu();
    assert.equal(form(pohon).kunciSimpan, true);
    assert.match(teksAlert(pohon), /Teks yang diketik tetap ada/);
  });
});

describe('penolakan yang menyangkut sumber memeriksa sumber lagi', () => {
  const KASUS = [[403, 'Ada murid di luar kelas binaan'], [404, 'Tidak ditemukan'], [422, 'Pengaduan tidak ditemukan']];
  const tolakTambah = async (search, status, msg, sesudah) => {
    const hasil = await bukaTambah(search);
    form(hasil.layar.render()).onSubmit(PAYLOAD);
    await jeda();
    env.jawab = sesudah;
    hasil.catatan.tolak(status, msg);
    await hasil.catatan.jalan;
    await jeda(60);
    return hasil;
  };

  for (const [status, msg] of KASUS) {
    it(`Tambah dari pengaduan, ${status}: diperiksa ulang dan simpan ditahan bila sumbernya ditolak`, async () => {
      const { layar } = await tolakTambah(`pengaduan=${ID_ADUAN}`, status, msg, () => { throw galat(404); });
      const pohon = layar.render();
      assert.equal(jumlah('/pengaduan/'), 2);
      assert.equal(form(pohon).tahan, true);
      assert.equal(form(pohon).galatKirim.startsWith(msg), true);
    });
  }

  it('Tambah dari sesi, 422 "Jadwal tidak ditemukan": sesi diperiksa ulang', async () => {
    await tolakTambah(`jadwal=${ID_JADWAL}`, 422, 'Jadwal tidak ditemukan', sehat);
    assert.equal(jumlah('/jadwal/'), 2);
  });

  it('Tambah dari profil, 403: murid tujuan diperiksa ulang', async () => {
    env.jawab = () => ({ data: MURID });
    const layar = env.pasang(m.tambah.default, {}, { state: { muridTerpilih: { id: MURID.id } } });
    let jalan;
    globalThis.__klien.post = async () => { throw Object.assign(new Error('x'), { response: { status: 403, data: { msg: 'Ada murid di luar kelas binaan' } } }); };
    globalThis.__uji.useMutation = (opsi) => ({
      isPending: false,
      mutate: (isi) => { jalan = new MutationObserver(env.qc, opsi).mutate(isi).catch(() => {}); },
    });
    layar.render();
    await layar.tunggu();
    env.jawab = () => { throw galat(404); };
    form(layar.render()).onSubmit(PAYLOAD);
    await jalan;
    await jeda(60);
    assert.equal(jumlah('/pemetaan/siswa/'), 2);
    assert.deepEqual(form(layar.render()).siswaAwal, []);
  });

  it('422 isian biasa: tidak ada pemeriksaan ulang', async () => {
    const { layar } = await tolakTambah(`pengaduan=${ID_ADUAN}`, 422, 'Ringkasan masalah minimal 5 karakter', sehat);
    assert.equal(jumlah('/pengaduan/'), 1);
    assert.equal(form(layar.render()).tahan, false);
  });

  for (const [status, msg, kali] of [[422, 'Pengaduan tidak ditemukan', 1], [422, 'Jam mulai tidak valid', 0]]) {
    it(`laci, ${status} "${msg}": rincian induk diperiksa ulang ${kali} kali`, async () => {
      env.jawab = sehat;
      let ditolak = 0;
      let jalan;
      const layar = env.pasang(m.catat.default, {
        pengaduanId: ID_ADUAN, terbaru: ADUAN, onSibuk() {}, onBatal() {}, onTersimpan() {}, onDitolak: () => { ditolak += 1; },
      });
      globalThis.__klien.post = async () => { throw Object.assign(new Error(msg), { response: { status, data: { msg } } }); };
      globalThis.__uji.useMutation = (opsi) => ({
        isPending: false,
        mutate: (isi) => { jalan = new MutationObserver(env.qc, opsi).mutate(isi).catch(() => {}); },
      });
      layar.render();
      await layar.tunggu();
      form(layar.render()).onSubmit(PAYLOAD);
      await jalan;
      assert.equal(ditolak, kali);
    });
  }
});

describe('POST jurnal terikat sesi sampai interceptor', () => {
  it('sesi berganti sebelum token ditempel: permintaan dibatalkan tanpa token', async () => {
    const { layar, catatan } = await bukaTambah(`jadwal=${ID_JADWAL}`);
    form(layar.render()).onSubmit(PAYLOAD);
    await jeda();
    const pasangToken = buatRequestInterceptor({
      getAccessToken: () => 'TOKEN-AKUN-LAIN', isTokenExpired: () => false, forceLogout() {},
    });
    const konfig = { url: catatan.kirim[0].url, headers: {}, ...catatan.kirim[0].konfig };
    assert.equal(typeof konfig.sesiMasihSama, 'function');
    assert.equal(konfig.sesiMasihSama(), true);
    m.sesi.naikkanGenerasiSesi();
    await assert.rejects(async () => pasangToken(konfig), (e) => e.tanpaKirim === true);
    assert.equal(konfig.headers.Authorization, undefined);
  });
});

describe('rincian tertahan: metadata pengaduan tidak tertinggal', () => {
  it('alasan tutup, jumlah jurnal, cuplikan, kode tiket, dan kabar dikosongkan', async () => {
    env.jawab = sehat;
    const layar = env.pasang(m.rincian.default, {}, { params: { id: ID_ADUAN } });
    globalThis.__uji.konteks = () => {};
    layar.render();
    await layar.tunggu();
    cariNama(layar.render(), 'KelolaPengaduanPanel').props.onCatatJurnal();
    cariNama(layar.render(), 'CatatPenanganan').props.onTersimpan('ADU-9');
    assert.match(cariNama(layar.render(), 'LaciPengaduan').props.kabar, /ADU-9/);

    env.jawab = () => { throw galat(500); };
    await env.qc.refetchQueries({ queryKey: ['bk-pengaduan-detail'] });
    await jeda(60);
    const pohon = layar.render();
    assert.equal(cariNama(pohon, 'LaciPengaduan').props.kabar, '');
    for (const nama of ['KelolaPengaduanPanel', 'PercakapanPelapor', 'CatatanInternal']) {
      const p = cariNama(pohon, nama).props.pengaduan;
      assert.deepEqual([p.kode_tiket, p.alasan_tutup, p.jurnal_ids, p.cuplikan], ['', null, [], ''], nama);
    }
    assert.doesNotMatch(teksPohon(pohon), /ADU-9|ALASAN-TUTUP/);
  });
});

describe('Ubah catatan dari pengaduan: pengingat larangan menyalin', () => {
  const buka = async (judul) => {
    env.jawab = () => ({ data: catatan({ judul, rahasia: false, bisa_ubah: true }) });
    const layar = env.pasang(m.ubah.default, {}, { params: { id: ID_JURNAL } });
    layar.render();
    await layar.tunggu();
    return layar;
  };

  for (const kode of ['ADU-9', 'K7QM-2XPA-9RTD-4HNB']) {
    it(`judul tersimpan berkode ${kode}: pengingat tampil di bawah Uraian tanpa permintaan tambahan`, async () => {
      const layar = await buka(`Tindak lanjut pengaduan ${kode}: Perundungan`);
      const isi = renderForm(form(layar.render()));
      assert.match(teksPohon(isi()), /Jangan menyalin teks pengaduan/);
      // Judul diganti dalam sesi ini: pengingat mengikuti judul yang dimuat, bukan ketikan.
      isian(isi(), 'judul').onChange({ target: { name: 'judul', value: 'Judul baru dari guru' } });
      assert.match(teksPohon(isi(form(layar.render()))), /Jangan menyalin teks pengaduan/);
      assert.equal(env.panggilan.length, 1);
    });
  }

  for (const judul of ['Alpa tiga kali dalam dua pekan', 'Tindak lanjut pengaduan orang tua', 'Catatan: Tindak lanjut pengaduan ADU-9']) {
    it(`judul "${judul}": tanpa pengingat`, async () => {
      const layar = await buka(judul);
      assert.equal(form(layar.render()).keteranganUraian, undefined);
    });
  }
});
