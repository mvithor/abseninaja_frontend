// Sambungan useIsianNilai: kiriman dengan `sebelumnya`, 409 NILAI_BERBEDA, murid yang dilewati, peringatan nilai pertama.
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
  m = await muatModulUji({ isian: 'src/apps/guru-sekolah/penilaian-bersama/useIsianNilai.js' });
});

const MURID = [{ id: 'a', nama: 'Murid A', angka: 70, catatan: null }, { id: 'b', nama: 'Murid B', angka: null, catatan: null }];
const BIDANG = { angka: 'nilai', catatan: 'catatan' };
const tunggu = () => new Promise((r) => setTimeout(r, 0));

const pasang = ({ jawab = async () => ({ summary: { updated: 1, invalid: 0 } }), ...lain } = {}) => {
  globalThis.__uji = { navigate: () => {} };
  const kirim = [];
  const muat = [];
  let nilai;
  const opsi = {
    murid: MURID, versi: 1, maks: 100, bidang: BIDANG, muatUlang: () => muat.push(1),
    kirim: (badan) => { kirim.push(badan); return jawab(badan, kirim.length); }, ...lain,
  };
  const layar = renderDangkal(() => { nilai = m.isian.default(opsi); return null; });
  const lakukan = async (fn) => { const hasil = fn(nilai); await hasil; await tunggu(); layar.render(); };
  return { nilai: () => nilai, kirim, muat, lakukan, bongkar: () => layar.bongkar() };
};

describe('useIsianNilai', () => {
  it('mengirim hanya yang berubah, lalu menampilkan yang terkirim dan memuat ulang', async () => {
    const r = pasang();
    assert.equal(r.nilai().kotor, false);
    await r.lakukan((n) => n.ubahAngka('b', '80'));
    assert.equal(r.nilai().kotor, true);
    await r.lakukan((n) => n.simpan());
    assert.deepEqual(r.kirim, [{ entries: [{ siswa_id: 'b', nilai: 80 }], sebelumnya: [{ siswa_id: 'b', nilai: null }] }]);
    assert.equal(r.nilai().kotor, false);
    assert.equal(r.nilai().murid[1].isiAngka, '80');
    assert.equal(r.nilai().hasil.jenis, 'berhasil');
    assert.equal(r.muat.length, 1);
    r.bongkar();
  });

  it('409 NILAI_BERBEDA: isian tetap, lalu "Pakai isian saya" mengirim ulang dengan sebelumnya yang baru', async () => {
    const r = pasang({
      jawab: async (_badan, ke) => {
        if (ke === 1) throw Object.assign(new Error('x'), { response: { status: 409, data: { kode: 'NILAI_BERBEDA', konflik: [{ siswa_id: 'a', nilai: 85, catatan: null }] }, headers: {} } });
        return { summary: { updated: 1, invalid: 0 } };
      },
    });
    await r.lakukan((n) => n.ubahAngka('a', '75'));
    await r.lakukan((n) => n.simpan());
    assert.equal(r.nilai().konflik.length, 1);
    assert.equal(r.nilai().konflik[0].tersimpan.angka, 85);
    assert.equal(r.nilai().kotor, true);
    await r.lakukan((n) => n.pakaiIsianSaya());
    assert.deepEqual(r.kirim[1], { entries: [{ siswa_id: 'a', nilai: 75 }], sebelumnya: [{ siswa_id: 'a', nilai: 85 }] });
    assert.equal(r.nilai().kotor, false);
    r.bongkar();
  });

  it('murid yang dilewati server tetap tampil sebagai belum tersimpan', async () => {
    const r = pasang({ jawab: async () => ({ summary: { updated: 1, invalid: 1 }, results: [{ siswa_id: 'b', status: 'invalid' }] }) });
    await r.lakukan((n) => n.ubahAngka('a', '90'));
    await r.lakukan((n) => n.ubahAngka('b', '50'));
    await r.lakukan((n) => n.simpan());
    assert.equal(r.nilai().kotor, true);
    assert.equal(r.nilai().jumlahBerubah, 1);
    assert.match(r.nilai().hasil.pesan, /1 murid tidak tersimpan: Murid B/);
    r.bongkar();
  });

  it('larik dilewati dari POST nilai/submit: yang dilewati tidak dianggap tersimpan', async () => {
    const r = pasang({ jawab: async () => ({ message: 'Sebagian', kode: 'SEBAGIAN_NILAI_DILEWATI', dilewati: ['b'] }) });
    await r.lakukan((n) => n.ubahAngka('a', '90'));
    await r.lakukan((n) => n.ubahAngka('b', '50'));
    await r.lakukan((n) => n.simpan());
    assert.equal(r.nilai().jumlahBerubah, 1);
    assert.equal(r.nilai().hasil.jenis, 'galat');
    r.bongkar();
  });

  it('simpan catatan sesudah angka, sebelum muatan baru tiba: angka yang tersimpan tidak mundur', async () => {
    const r = pasang({ muatUlang: () => {} });
    await r.lakukan((n) => n.ubahAngka('a', '80'));
    await r.lakukan((n) => n.simpan());
    await r.lakukan((n) => n.ubahCatatan('a', 'baik'));
    await r.lakukan((n) => n.simpan());
    assert.equal(r.nilai().murid[0].isiAngka, '80');
    await r.lakukan((n) => n.ubahAngka('a', '85'));
    await r.lakukan((n) => n.simpan());
    assert.deepEqual(r.kirim[2].sebelumnya, [{ siswa_id: 'a', nilai: 80 }]);
    r.bongkar();
  });

  it('muat ulang yang gagal tidak menimpa "Nilai tersimpan."', async () => {
    const r = pasang({ muatUlang: async () => { throw new Error('putus'); } });
    await r.lakukan((n) => n.ubahAngka('a', '80'));
    await r.lakukan((n) => n.simpan());
    assert.equal(r.nilai().hasil.jenis, 'berhasil');
    r.bongkar();
  });

  it('peringatan sebelum nilai pertama: tidak ada kiriman sebelum disetujui', async () => {
    const r = pasang({ ingatPertama: 'Sesudah ini tenggat tidak bisa diubah.' });
    await r.lakukan((n) => n.ubahAngka('b', '60'));
    await r.lakukan((n) => n.simpan());
    assert.equal(r.nilai().tanya, true);
    assert.equal(r.kirim.length, 0);
    await r.lakukan((n) => n.lanjutSimpan());
    assert.equal(r.kirim.length, 1);
    r.bongkar();
  });

  it('jaringan putus: isian dipertahankan untuk dikirim ulang', async () => {
    const r = pasang({ jawab: async () => { throw new Error('putus'); } });
    await r.lakukan((n) => n.ubahAngka('a', '71'));
    await r.lakukan((n) => n.simpan());
    assert.equal(r.nilai().kotor, true);
    assert.equal(r.nilai().hasil.jenis, 'galat');
    assert.equal(r.nilai().murid[0].isiAngka, '71');
    r.bongkar();
  });
});

describe('useIsianNilai: tidak ada entri yang sah', () => {
  it('400 TANPA_ENTRI_SAH: daftar murid dimuat ulang dan pesan server tampil', async () => {
    const PESAN = 'Tidak ada entri valid untuk disimpan';
    const r = pasang({
      jawab: async () => { throw Object.assign(new Error('x'), { response: { status: 400, data: { kode: 'TANPA_ENTRI_SAH', msg: PESAN }, headers: {} } }); },
    });
    await r.lakukan((n) => n.ubahAngka('a', '90'));
    await r.lakukan((n) => n.simpan());
    assert.equal(r.muat.length, 1);
    assert.equal(r.nilai().hasil.pesan, PESAN);
    r.bongkar();
  });
});
