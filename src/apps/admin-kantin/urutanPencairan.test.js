// Urutan beberapa pencairan manual terhadap buku simulasi: satu nomor bukti tidak boleh tercatat dua kali tanpa pilihan sadar.
import test, { before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../utils/ujiKomponen.js';
import { TIRUAN_KANTIN, ketik, mutasiTiruan, satu, tunggu } from './ujiKantin.js';

let m;
let buku;
let terkirim;
let sebelumTercatat;
let sesudahTercatat;
let saldoAwal;
const mengendap = (unit) => [...buku.values()].filter((p) => p.unit === unit).reduce((sisa, p) => sisa - p.nominal, saldoAwal);
const PUTUS = () => { throw { response: { status: 504 } }; };

before(async () => {
  m = await muatModulUji({
    hasil: 'src/utils/hasilTidakPasti.js',
    keuangan: 'src/views/apps/admin-sekolah/kantin/KeuanganSekolahPage.jsx',
    cair: 'src/apps/admin-sekolah/kantin/keuangan/PencairanDialogs.jsx',
    rq: '@tanstack/react-query',
    sudah: 'src/apps/admin-kantin/DialogSudahBerhasil.jsx',
    dialog: 'src/apps/admin-kantin/DialogPilihanUang.jsx',
  }, { tiruan: { ...TIRUAN_KANTIN, '(^|/)Alerts$': 'export default function Alerts() { return null; }' } });
});

const mulai = () => {
  m.hasil.penyimpanKunciHasilTidakPasti.bersihkan();
  buku = new Map();
  terkirim = [];
  sebelumTercatat = null;
  sesudahTercatat = null;
  saldoAwal = 9000000;
  globalThis.__uji = {
    state: { user: { userId: 1 } },
    queryClient: new m.rq.QueryClient(),
    useMutation: mutasiTiruan,
    useQuery: ({ queryKey }) => (queryKey[0] === 'admin-sekolah-kantin-unit'
      ? { data: { items: [1, 2].map((id) => ({ id, nama_kantin: `Unit ${id}`, saldo_mengendap: mengendap(id) })) } }
      : {}),
    // Mengikuti `cekReplayPencairan`: kunci yang dikenal dijawab baris lama, apa pun nomor bukti yang dikirim.
    http: async ({ url, data }) => {
      terkirim.push(data);
      sebelumTercatat?.();
      const lama = buku.get(data.idempotency_key);
      const baris = lama ?? { ...data, unit: Number(url.split('/').at(-2)), kode_pencairan: `PCR-${buku.size + 1}` };
      if (!lama) buku.set(data.idempotency_key, baris);
      await sesudahTercatat?.();
      return { data: { data: { pencairan: { ...baris }, idempotent_replay: Boolean(lama) } } };
    },
  };
};
beforeEach(mulai);

const buka = () => {
  const r = renderDangkal(m.keuangan.default, {});
  satu(r, 'TombolTambah').props.onClick();
  const dialog = renderDangkal(m.cair.BuatPencairanDialog, satu(r, 'BuatPencairanDialog').props);
  return {
    mutasi: () => satu(r, 'DialogSudahBerhasil').props.mutasi,
    form: () => satu(r, 'BuatPencairanDialog').props,
    tercatat: () => satu(r, 'PeringatanTercatat').props.pesan,
    sukses: () => satu(r, 'Alerts').props.success,
    tinggalkan: () => { dialog.bongkar(); r.bongkar(); },
    kirim: async (referensi, { catatan = '', unit = 1 } = {}) => {
      dialog.render(satu(r, 'BuatPencairanDialog').props);
      ketik(dialog, 'kantin_pencairan', String(unit));
      ketik(dialog, 'nominal_pencairan', '50000');
      ketik(dialog, 'referensi_eksternal', referensi);
      ketik(dialog, 'catatan_pencairan', catatan);
      cariSemua(dialog.render(), (el) => el.props.component === 'form')[0].props.onSubmit({ preventDefault() {} });
      await tunggu();
    },
  };
};

const JAWABAN = ['terlihat', 'tak terlihat', '504 sampai', '504 tidak sampai'];
/** Menjalankan `aksi` dengan satu jenis jawaban server; `tak terlihat` meninggalkan halaman sebelum jawabannya tiba. */
const denganJawaban = async (jawaban, halaman, aksi) => {
  let lepas;
  sebelumTercatat = jawaban === '504 tidak sampai' ? PUTUS : null;
  sesudahTercatat = jawaban === '504 sampai' ? PUTUS : null;
  if (jawaban === 'tak terlihat') sesudahTercatat = () => new Promise((ok) => { lepas = ok; });
  await aksi();
  if (jawaban === 'tak terlihat') {
    halaman.tinggalkan();
    lepas?.();
    await tunggu();
  }
  sebelumTercatat = null;
  sesudahTercatat = null;
};
const pilih = async (halaman, cara) => {
  const { pilihan, kirimBaru, tutupPilihan } = halaman.mutasi();
  if (cara === 'baru') kirimBaru();
  else if (cara === 'ulang') pilihan.kirimUlang[0].onPilih();
  else tutupPilihan();
  await tunggu();
};
const isiBuku = () => [...buku.values()].map((p) => p.referensi_eksternal);
const catatLaluPindah = async (referensi) => {
  const halaman = buka();
  await denganJawaban('tak terlihat', halaman, () => halaman.kirim(referensi));
};

/**
 * Satu urutan `[bukti, jawaban, cara]`. Mengembalikan nomor langkah yang `cara`-nya tidak terpakai (tidak ditanya, atau pilihan
 * itu tidak tersedia): urutan itu kembar dengan `tutup`, jadi tidak diteruskan. `null` bila seluruhnya dijalankan.
 */
const jalankan = async (urutan) => {
  mulai();
  const izin = { 'BUKTI-1': 1, 'BUKTI-2': 1 };
  const terbaca = new Set();
  const isianKunci = new Map();
  const nama = JSON.stringify(urutan);
  for (const [i, [bukti, jawaban, cara]] of urutan.entries()) {
    let kembar = false;
    const halaman = buka();
    const sebelum = terkirim.length;
    await denganJawaban(jawaban, halaman, async () => {
      await halaman.kirim(bukti);
      const { pilihan } = halaman.mutasi();
      kembar = cara !== 'tutup' && (!pilihan || (cara === 'ulang' && pilihan.kirimUlang.length === 0));
      if (kembar) return;
      if (!pilihan) {
        // Pengguna sudah membaca keberhasilan bukti ini lalu mengirimnya lagi: itu pun tindakan sadar.
        if (terbaca.delete(bukti)) izin[bukti] += 1;
        return;
      }
      assert.equal(terkirim.length, sebelum, `${nama}: terkirim sebelum dipilih`);
      assert.match(pilihan.labelBaru, /kunci baru/);
      assert.equal(pilihan.rincian[0].bukti, bukti, nama);
      assert.equal(pilihan.rincian.length, pilihan.kirimUlang.length + 1, nama);
      if (cara === 'baru') izin[bukti] += 1;
      const target = cara === 'ulang' && pilihan.rincian[1].bukti;
      await pilih(halaman, cara);
      if (target) assert.equal(terkirim.at(-1).referensi_eksternal, target, `${nama}: isian lain yang dikirim ulang`);
      if (cara === 'baru') assert.equal(terkirim.at(-1).referensi_eksternal, bukti, nama);
      if (cara === 'tutup') assert.equal(terkirim.length, sebelum, nama);
    });
    if (kembar) return i;
    if (jawaban !== 'tak terlihat') {
      if (halaman.sukses() || halaman.tercatat()) {
        assert.ok(isiBuku().includes(bukti), `${nama}: ${bukti} disebut tercatat padahal tidak ada di buku`);
        terbaca.add(bukti);
      }
      halaman.tinggalkan();
    }
    for (const { idempotency_key: kunci, referensi_eksternal: isian } of terkirim) {
      assert.equal(isianKunci.get(kunci) ?? isian, isian, `${nama}: satu kunci membawa dua isian`);
      isianKunci.set(kunci, isian);
    }
    for (const [kode, batas] of Object.entries(izin)) {
      const jumlah = isiBuku().filter((b) => b === kode).length;
      assert.ok(jumlah <= batas, `${nama}: ${kode} tercatat ${jumlah} kali dengan ${batas} persetujuan`);
    }
  }
  return null;
};

const LANGKAH = ['BUKTI-1', 'BUKTI-2'].flatMap((bukti) => JAWABAN.flatMap((jawaban) => (
  ['tutup', 'baru', 'ulang'].map((cara) => [bukti, jawaban, cara]))));

// Kiriman pertama selalu BUKTI-1 dan tidak pernah ditanya; urutan dua kiriman adalah awalan dari urutan tiga kiriman.
for (const jawaban of JAWABAN) {
  test(`semua urutan sampai tiga kiriman, pertama ${jawaban}: tidak ada bukti tercatat dua kali tanpa pilihan sadar`, async (t) => {
    let dijalankan = 0;
    for (const kedua of LANGKAH) {
      for (const ketiga of LANGKAH) {
        const kembar = await jalankan([['BUKTI-1', jawaban, 'tutup'], kedua, ketiga]);
        if (kembar === 1) break;
        if (kembar === null) dijalankan += 1;
      }
    }
    assert.ok(dijalankan >= 64, `hanya ${dijalankan} urutan`);
    t.diagnostic(`${dijalankan} urutan berbeda`);
  });
}

test('keberhasilan BUKTI-2 yang terbaca tidak menghapus catatan BUKTI-1', async () => {
  await catatLaluPindah('BUKTI-1');
  const kedua = buka();
  await kedua.kirim('BUKTI-2');
  await pilih(kedua, 'baru');
  assert.equal(kedua.form().buka, false);
  kedua.tinggalkan();

  const kembali = buka();
  await kembali.kirim('BUKTI-1');
  assert.deepEqual(isiBuku(), ['BUKTI-1', 'BUKTI-2']);
  assert.match(kembali.mutasi().pilihan.pesan, /PCR-1, .*BUKTI-1\./);
  assert.doesNotMatch(kembali.mutasi().pilihan.pesan, /PCR-2/);
});

test('kunci yang disetujui untuk BUKTI-2 tidak pernah membawa BUKTI-1, dan tetap dipakai untuk BUKTI-2', async () => {
  await catatLaluPindah('BUKTI-1');
  const kedua = buka();
  await kedua.kirim('BUKTI-2');
  await denganJawaban('504 tidak sampai', kedua, () => pilih(kedua, 'baru'));
  assert.equal(kedua.form().buka, true);
  kedua.tinggalkan();

  const kembali = buka();
  await kembali.kirim('BUKTI-1');
  assert.equal(terkirim.length, 2);
  assert.match(kembali.mutasi().pilihan.pesan, /PCR-1.*BUKTI-1.*hasilnya belum pasti/);
  assert.equal(kembali.mutasi().pilihan.rincian[1].bukti, 'BUKTI-2');
  await pilih(kembali, 'tutup');
  await kembali.kirim('BUKTI-2');
  assert.equal(terkirim[2].idempotency_key, terkirim[1].idempotency_key);
  assert.deepEqual(isiBuku(), ['BUKTI-1', 'BUKTI-2']);
});

test('kirim ulang percobaan lama memakai isian dan kuncinya sendiri; isian di layar bertahan dan ditanyakan lagi', async () => {
  for (const jawaban of ['504 sampai', '504 tidak sampai']) {
    mulai();
    const halaman = buka();
    await denganJawaban(jawaban, halaman, () => halaman.kirim('BUKTI-1', { catatan: 'Pekan 1' }));
    await halaman.kirim('BUKTI-2');
    assert.deepEqual(
      halaman.mutasi().pilihan.kirimUlang.map(({ label }) => label),
      ['Kirim ulang percobaan 1 (kunci lama)'],
    );
    assert.deepEqual(
      halaman.mutasi().pilihan.rincian[1],
      { judul: 'Percobaan 1 (hasil belum pasti)', bukti: 'BUKTI-1', catatan: 'Pekan 1' },
    );
    await pilih(halaman, 'ulang');
    assert.deepEqual(terkirim[1], terkirim[0]);
    assert.deepEqual(isiBuku(), ['BUKTI-1']);
    assert.equal(halaman.form().buka, true);
    assert.equal(halaman.tercatat() || halaman.sukses(), '', 'isian di layar tidak disebut tercatat');
    assert.match(halaman.mutasi().pilihan.pesan, /PCR-1, .*BUKTI-1\./);
    assert.deepEqual(halaman.mutasi().pilihan.kirimUlang, []);
    await pilih(halaman, 'baru');
    assert.deepEqual(isiBuku(), ['BUKTI-1', 'BUKTI-2']);
  }
});

test('isian yang hanya berbeda catatan atau kapitalisasi bukti bukan percobaan yang sama', async () => {
  for (const [bukti, catatan] of [['RefaB12', ''], ['RefAb12', 'Pekan 2']]) {
    mulai();
    const halaman = buka();
    await denganJawaban('504 sampai', halaman, () => halaman.kirim('RefAb12'));
    await halaman.kirim(bukti, { catatan });
    assert.equal(terkirim.length, 1);
    assert.equal(halaman.mutasi().pilihan.rincian[1].bukti, 'RefAb12');
    await pilih(halaman, 'tutup');
    await halaman.kirim('RefAb12');
    assert.equal(terkirim[1].idempotency_key, terkirim[0].idempotency_key);
  }
});

test('klik ganda pada pilihan lalu pindah halaman mempertahankan kunci pencairan yang masih berjalan', async () => {
  await catatLaluPindah('BUKTI-1');
  let selesai;
  sesudahTercatat = () => new Promise((ok) => { selesai = ok; });
  const kedua = buka();
  await kedua.kirim('BUKTI-2');
  const { kirimBaru } = kedua.mutasi();
  kirimBaru();
  kirimBaru();
  await tunggu();
  assert.equal(terkirim.length, 2);
  kedua.tinggalkan();
  const kembali = buka();
  await kembali.kirim('BUKTI-2');
  assert.equal(terkirim.length, 2);
  assert.equal(kembali.mutasi().pilihan, null, 'kiriman yang masih berjalan tidak ditawarkan sebagai pencairan baru');
  selesai();
  await tunggu();
});

test('saldo yang sudah turun oleh percobaan belum pasti tidak menghalangi pertanyaan untuk isian lain', async () => {
  saldoAwal = 50000;
  const halaman = buka();
  await denganJawaban('504 sampai', halaman, () => halaman.kirim('BUKTI-1'));
  assert.equal(mengendap(1), 0);
  await halaman.kirim('BUKTI-2');
  assert.equal(terkirim.length, 1);
  assert.match(halaman.mutasi().pilihan?.pesan ?? '', /hasilnya belum pasti/);
  assert.equal(halaman.mutasi().pilihan.rincian[1].bukti, 'BUKTI-1');
});

test('dua percobaan yang hanya berbeda di ujung catatan panjang tetap dapat dibedakan pada pilihannya', async () => {
  const panjang = 'Setoran pekan pertama bulan Desember untuk unit kantin utama';
  const halaman = buka();
  await denganJawaban('504 sampai', halaman, () => halaman.kirim('BUKTI-1', { catatan: `${panjang} A` }));
  await halaman.kirim('BUKTI-1', { catatan: `${panjang} B` });
  await denganJawaban('504 sampai', halaman, () => pilih(halaman, 'baru'));
  await halaman.kirim('BUKTI-2');
  const { kirimUlang, rincian } = halaman.mutasi().pilihan;
  assert.equal(kirimUlang.length, 2);
  assert.notEqual(kirimUlang[0].label, kirimUlang[1].label);
  assert.deepEqual(rincian.slice(1).map((p) => p.catatan), [`${panjang} A`, `${panjang} B`]);
});

test('catatan 500 karakter ditulis utuh di badan dialog, tidak di label tombol', async () => {
  const catatan = (huruf) => `${'x'.repeat(499)}${huruf}`;
  const halaman = buka();
  await denganJawaban('504 sampai', halaman, () => halaman.kirim('BUKTI-1', { catatan: catatan('A') }));
  await halaman.kirim('BUKTI-1', { catatan: catatan('B') });
  const { props } = satu(renderDangkal(m.sudah.default, { mutasi: halaman.mutasi() }), 'DialogPilihanUang');
  const pohon = renderDangkal(m.dialog.default, props).render();

  const badan = teksPohon(cariSemua(pohon, (_el, n) => n === 'DialogContent')[0]);
  for (const isi of [catatan('A'), catatan('B'), 'Percobaan 1', 'Isian di layar']) assert.ok(badan.includes(isi), isi.slice(-20));
  assert.ok(!props.pesan.includes('xxxx'), 'peringatan di atas tetap ringkas');

  const label = cariSemua(pohon, (_el, n) => n === 'Button').map((el) => teksPohon(el));
  assert.equal(label.length, 3);
  for (const teks of label) assert.ok(teks.length <= 40 && !teks.includes('xxxx'), teks);
});

test('catatan dan percobaan unit lain atau sesi sebelumnya tidak dipakai', async () => {
  await catatLaluPindah('BUKTI-1');
  const unitLain = buka();
  await denganJawaban('504 sampai', unitLain, () => unitLain.kirim('BUKTI-1', { unit: 2 }));
  assert.equal(unitLain.mutasi().pilihan, null);
  assert.notEqual(terkirim[1].idempotency_key, terkirim[0].idempotency_key);
  unitLain.tinggalkan();
  const sesiLama = buka();
  await sesiLama.kirim('BUKTI-2');
  assert.deepEqual(sesiLama.mutasi().pilihan.kirimUlang, [], 'percobaan unit 2 tidak ditawarkan di unit 1');
  m.hasil.penyimpanKunciHasilTidakPasti.bersihkan();
  await pilih(sesiLama, 'baru');
  assert.equal(terkirim.length, 2);
  const sesiBaru = buka();
  await sesiBaru.kirim('BUKTI-2');
  assert.equal(sesiBaru.mutasi().pilihan, null);
  assert.equal(terkirim.length, 3);
});
