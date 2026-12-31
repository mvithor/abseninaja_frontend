// Sambungan useIsianMatriks: kiriman per kolom dengan `sebelumnya`, 409 NILAI_BERBEDA, murid terlewat, nilai pertama.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { muatModulUji, renderDangkal } from '../../../utils/ujiKomponen.js';

let m;
before(async () => {
  globalThis.window = Object.assign(new EventTarget(), {
    location: { href: 'http://web.tiruan/x', origin: 'http://web.tiruan', pathname: '/x' },
    history: { length: 3, state: null, pushState: () => {}, back: () => {}, go: () => {} },
  });
  globalThis.document = new EventTarget();
  m = await muatModulUji({ isian: 'src/apps/guru-sekolah/nilai/useIsianMatriks.js' });
});

const KOLOM = [{ id: 'k1', nama: 'Tugas 1', maks: 100 }, { id: 'k2', nama: 'Tugas 2', maks: 20 }];
const BARIS = [
  { siswa_id: 'a', nama: 'Murid A', nilai_per_sesi: { k1: 70, k2: null }, bisa_diisi: { k1: true, k2: true } },
  { siswa_id: 'b', nama: 'Murid B', nilai_per_sesi: { k1: null, k2: null }, bisa_diisi: { k1: true, k2: false } },
];
const tunggu = () => new Promise((r) => setTimeout(r, 0));

const pasang = ({ jawab = async () => ({ message: 'ok' }), ...lain } = {}) => {
  globalThis.__uji = { navigate: () => {} };
  const kirim = [];
  const muat = [];
  let nilai;
  const opsi = {
    kolom: KOLOM, baris: BARIS, versi: 1, muatUlang: () => muat.push(1),
    kirim: (kolomId, badan) => { kirim.push({ kolomId, ...badan }); return jawab(badan, kirim.length); }, ...lain,
  };
  const layar = renderDangkal(() => { nilai = m.isian.default(opsi); return null; });
  const lakukan = async (fn) => { const hasil = fn(nilai); await hasil; await tunggu(); layar.render(); };
  return { nilai: () => nilai, kirim, muat, lakukan, bongkar: () => layar.bongkar() };
};

describe('useIsianMatriks', () => {
  it('menyimpan satu kolom saja; kolom lain tetap tertunda', async () => {
    const r = pasang();
    await r.lakukan((n) => n.ubah('k1', 'b', '80'));
    await r.lakukan((n) => n.ubah('k2', 'a', '18'));
    assert.deepEqual(r.nilai().tertunda.map((t) => [t.id, t.jumlah]), [['k1', 1], ['k2', 1]]);
    await r.lakukan((n) => n.simpan('k1'));
    assert.deepEqual(r.kirim, [{ kolomId: 'k1', entries: [{ siswa_id: 'b', nilai: 80 }], sebelumnya: [{ siswa_id: 'b', nilai: null }] }]);
    assert.deepEqual(r.nilai().tertunda.map((t) => t.id), ['k2']);
    assert.equal(r.nilai().sel('k1', 'b').teks, '80');
    assert.equal(r.nilai().hasil.jenis, 'berhasil');
    assert.equal(r.muat.length, 1);
    r.bongkar();
  });

  it('sel di luar sasaran tidak bisa diubah; angka di atas maks kolom ditahan', async () => {
    const r = pasang();
    await r.lakukan((n) => n.ubah('k2', 'b', '10'));
    assert.equal(r.nilai().kotor, false);
    await r.lakukan((n) => n.ubah('k2', 'a', '21'));
    assert.equal(r.nilai().sel('k2', 'a').salah, true);
    await r.lakukan((n) => n.simpan('k2'));
    assert.equal(r.kirim.length, 0);
    assert.equal(r.nilai().hasil.jenis, 'galat');
    r.bongkar();
  });

  it('409: isian tetap, "Pakai isian saya" mengirim ulang dengan sebelumnya yang tersimpan', async () => {
    const r = pasang({
      jawab: async (_badan, ke) => {
        if (ke === 1) throw Object.assign(new Error('x'), { response: { status: 409, data: { kode: 'NILAI_BERBEDA', konflik: [{ siswa_id: 'a', nilai: 85 }] }, headers: {} } });
        return { message: 'ok' };
      },
    });
    await r.lakukan((n) => n.ubah('k1', 'a', '75'));
    await r.lakukan((n) => n.simpan('k1'));
    assert.equal(r.nilai().konflik.daftar[0].tersimpan, 85);
    assert.equal(r.nilai().konflik.daftar[0].isian, '75');
    assert.equal(r.nilai().kotor, true);
    await r.lakukan((n) => n.pakaiIsianSaya());
    assert.deepEqual(r.kirim[1].sebelumnya, [{ siswa_id: 'a', nilai: 85 }]);
    assert.equal(r.nilai().kotor, false);
    r.bongkar();
  });

  it('409 dengan angka yang sama: "Pakai isian saya" tidak mengirim, angka server tetap tampil dan jadi dasar berikutnya', async () => {
    const r = pasang({
      jawab: async (_badan, ke) => {
        if (ke === 1) throw Object.assign(new Error('x'), { response: { status: 409, data: { kode: 'NILAI_BERBEDA', konflik: [{ siswa_id: 'b', nilai: 80 }] }, headers: {} } });
        return { message: 'ok' };
      },
    });
    await r.lakukan((n) => n.ubah('k1', 'b', '80'));
    await r.lakukan((n) => n.simpan('k1'));
    await r.lakukan((n) => n.pakaiIsianSaya());
    assert.equal(r.kirim.length, 1);
    assert.equal(r.nilai().sel('k1', 'b').teks, '80');
    assert.equal(r.nilai().kotor, false);
    assert.equal(r.nilai().konflik, null);
    assert.equal(r.nilai().hasil.pesan, 'Nilai itu sudah tersimpan.');
    assert.equal(r.muat.length, 1);
    await r.lakukan((n) => n.ubah('k1', 'b', '85'));
    await r.lakukan((n) => n.simpan('k1'));
    assert.deepEqual(r.kirim[1].sebelumnya, [{ siswa_id: 'b', nilai: 80 }]);
    r.bongkar();
  });

  it('angka tidak sah menyebut murid yang salah', async () => {
    const r = pasang();
    await r.lakukan((n) => n.ubah('k1', 'b', '880'));
    await r.lakukan((n) => n.ubah('k2', 'a', '18'));
    await r.lakukan((n) => n.simpan());
    assert.equal(r.kirim.length, 0);
    assert.equal(r.nilai().hasil.pesan, 'Tugas 1: ada angka yang belum sah pada Murid B. Perbaiki lalu simpan lagi.');
    r.bongkar();
  });

  it('murid yang dilewati server tetap tertunda dan disebut namanya', async () => {
    const r = pasang({ jawab: async () => ({ kode: 'SEBAGIAN_NILAI_DILEWATI', dilewati: ['b'] }) });
    await r.lakukan((n) => n.ubah('k1', 'a', '90'));
    await r.lakukan((n) => n.ubah('k1', 'b', '50'));
    await r.lakukan((n) => n.simpan('k1'));
    assert.deepEqual(r.nilai().tertunda.map((t) => t.jumlah), [1]);
    assert.match(r.nilai().hasil.pesan, /1 murid tidak tersimpan: Murid B/);
    r.bongkar();
  });

  it('nilai pertama sebuah tugas: tidak ada kiriman sebelum disetujui', async () => {
    const r = pasang({ ingatTugas: true });
    await r.lakukan((n) => n.ubah('k2', 'a', '12'));
    await r.lakukan((n) => n.simpan('k2'));
    assert.equal(r.nilai().tanya, 'k2');
    assert.equal(r.kirim.length, 0);
    await r.lakukan((n) => n.lanjutSimpan());
    assert.equal(r.kirim.length, 1);
    r.bongkar();
  });

  it('jaringan putus: isian dipertahankan', async () => {
    const r = pasang({ jawab: async () => { throw new Error('putus'); } });
    await r.lakukan((n) => n.ubah('k1', 'a', '71'));
    await r.lakukan((n) => n.simpan('k1'));
    assert.equal(r.nilai().kotor, true);
    assert.equal(r.nilai().sel('k1', 'a').teks, '71');
    assert.equal(r.nilai().hasil.jenis, 'galat');
    r.bongkar();
  });

  it('jumlah dilewati tanpa daftar id: isian dipertahankan dan tidak dinyatakan tersimpan', async () => {
    const r = pasang({ jawab: async () => ({ summary: { invalid: 2 } }) });
    await r.lakukan((n) => n.ubah('k1', 'a', '90'));
    await r.lakukan((n) => n.simpan('k1'));
    assert.equal(r.nilai().kotor, true);
    assert.equal(r.nilai().hasil.jenis, 'galat');
    assert.match(r.nilai().hasil.pesan, /2 murid tidak tersimpan/);
    r.bongkar();
  });

  it('murid dilewati yang lalu terkunci tidak menahan kolom dan tidak ikut terkirim lagi', async () => {
    const baris = structuredClone(BARIS);
    const r = pasang({ baris, jawab: async () => ({ dilewati: ['b'] }) });
    await r.lakukan((n) => n.ubah('k1', 'b', '50'));
    await r.lakukan((n) => n.simpan('k1'));
    baris[1].bisa_diisi.k1 = false;
    await r.lakukan(() => {});
    assert.equal(r.nilai().kotor, false);
    assert.deepEqual(r.nilai().tertunda, []);
    assert.equal(r.nilai().sel('k1', 'b').teks, '');
    await r.lakukan((n) => n.ubah('k1', 'a', '71'));
    await r.lakukan((n) => n.simpan('k1'));
    assert.deepEqual(r.kirim[1].entries, [{ siswa_id: 'a', nilai: 71 }]);
    r.bongkar();
  });

  it('isian yang dikembalikan ke nilai awal tidak menutupi nilai baru dari server', async () => {
    const baris = structuredClone(BARIS);
    const r = pasang({ baris });
    await r.lakukan((n) => n.ubah('k1', 'a', '700'));
    await r.lakukan((n) => n.ubah('k1', 'a', '70'));
    baris[0].nilai_per_sesi.k1 = 95;
    await r.lakukan(() => {});
    assert.equal(r.nilai().sel('k1', 'a').teks, '95');
    r.bongkar();
  });
});

describe('useIsianMatriks: tidak ada entri yang sah', () => {
  it('400 TANPA_ENTRI_SAH: daftar murid dimuat ulang dan pesan server tampil', async () => {
    const PESAN = 'Tidak ada entri valid untuk disimpan';
    const r = pasang({
      jawab: async () => { throw Object.assign(new Error('x'), { response: { status: 400, data: { kode: 'TANPA_ENTRI_SAH', msg: PESAN }, headers: {} } }); },
    });
    await r.lakukan((n) => n.ubah('k1', 'b', '80'));
    await r.lakukan((n) => n.simpan('k1'));
    assert.equal(r.muat.length, 1);
    assert.equal(r.nilai().hasil.pesan, `Tugas 1: ${PESAN}`);
    r.bongkar();
  });
});

describe('useIsianMatriks: satu tombol simpan', () => {
  const galat = (status, data) => Object.assign(new Error('x'), { response: { status, data, headers: {} } });

  it('satu permintaan per kolom berurutan; kolom gagal disebut dan drafnya tetap', async () => {
    const r = pasang({ jawab: async (_b, ke) => { if (ke === 1) throw galat(400, { kode: 'X', msg: 'Ditolak' }); return { message: 'ok' }; } });
    await r.lakukan((n) => n.ubah('k1', 'a', '90'));
    await r.lakukan((n) => n.ubah('k2', 'a', '18'));
    assert.equal(r.nilai().jumlah, 2);
    await r.lakukan((n) => n.simpan());
    assert.deepEqual(r.kirim.map((k) => k.kolomId), ['k1', 'k2']);
    assert.deepEqual(r.nilai().tertunda.map((t) => t.id), ['k1']);
    assert.equal(r.nilai().sel('k1', 'a').teks, '90');
    assert.equal(r.nilai().hasil.jenis, 'galat');
    assert.equal(r.nilai().hasil.pesan, 'Tersimpan: Tugas 2. Belum tersimpan: Tugas 1: Ditolak');
    r.bongkar();
  });

  it('jaringan putus menghentikan pengiriman; sisanya disebut belum dikirim', async () => {
    const r = pasang({ jawab: async () => { throw new Error('putus'); } });
    await r.lakukan((n) => n.ubah('k1', 'a', '90'));
    await r.lakukan((n) => n.ubah('k2', 'a', '18'));
    await r.lakukan((n) => n.simpan());
    assert.equal(r.kirim.length, 1);
    assert.match(r.nilai().hasil.pesan, /Belum dikirim: Tugas 2\./);
    assert.equal(r.nilai().jumlah, 2);
    r.bongkar();
  });

  it('satu angka tidak sah menahan seluruh kiriman', async () => {
    const r = pasang();
    await r.lakukan((n) => n.ubah('k1', 'a', '90'));
    await r.lakukan((n) => n.ubah('k2', 'a', '99'));
    assert.equal(r.nilai().adaSalah, true);
    await r.lakukan((n) => n.simpan());
    assert.equal(r.kirim.length, 0);
    assert.match(r.nilai().hasil.pesan, /^Tugas 2: ada angka/);
    r.bongkar();
  });

  it('409 pada dua kolom ditanyakan satu per satu', async () => {
    const r = pasang({
      jawab: async (badan, ke) => {
        if (ke <= 2) throw galat(409, { kode: 'NILAI_BERBEDA', konflik: [{ siswa_id: 'a', nilai: 5 }] });
        return { message: 'ok' };
      },
    });
    await r.lakukan((n) => n.ubah('k1', 'a', '90'));
    await r.lakukan((n) => n.ubah('k2', 'a', '18'));
    await r.lakukan((n) => n.simpan());
    assert.equal(r.nilai().konflik.nama, 'Tugas 1');
    await r.lakukan((n) => n.pakaiIsianSaya());
    assert.equal(r.nilai().konflik.nama, 'Tugas 2');
    await r.lakukan((n) => n.pakaiTersimpan());
    assert.equal(r.nilai().konflik, null);
    assert.equal(r.nilai().kotor, false);
    r.bongkar();
  });

  it('nilai pertama dua kolom tugas: satu persetujuan untuk semuanya', async () => {
    const baris = BARIS.map((m) => ({ ...m, nilai_per_sesi: {} }));
    const r = pasang({ baris, kolom: KOLOM.map((k) => ({ ...k, tugas: true })) });
    await r.lakukan((n) => n.ubah('k1', 'a', '90'));
    await r.lakukan((n) => n.ubah('k2', 'a', '18'));
    await r.lakukan((n) => n.simpan());
    assert.equal(r.kirim.length, 0);
    await r.lakukan((n) => n.lanjutSimpan());
    assert.equal(r.kirim.length, 2);
    assert.equal(r.nilai().kotor, false);
    r.bongkar();
  });

  it('batalkan semua membuang seluruh isian', async () => {
    const r = pasang();
    await r.lakukan((n) => n.ubah('k1', 'a', '90'));
    await r.lakukan((n) => n.ubah('k2', 'a', '18'));
    await r.lakukan((n) => n.batalkan());
    assert.equal(r.nilai().kotor, false);
    r.bongkar();
  });

  it('nilai terkirim dilapis per kolom: muat ulang kolom lain tidak mengembalikan angka lama', async () => {
    const kolom = KOLOM.map((k) => ({ ...k, versi: 1 }));
    const r = pasang({ kolom });
    await r.lakukan((n) => n.ubah('k1', 'b', '80'));
    await r.lakukan((n) => n.simpan());
    kolom[1].versi = 2;
    await r.lakukan(() => {});
    assert.equal(r.nilai().sel('k1', 'b').teks, '80');
    kolom[0].versi = 2;
    await r.lakukan(() => {});
    assert.equal(r.nilai().sel('k1', 'b').teks, '');
    r.bongkar();
  });
});
