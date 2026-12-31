// Aturan komponen bersama guru dan sambungan komponennya. Semua nama karangan.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';
import { statusNilai, tetanggaKotak } from './aturanKotakNilai.js';
import { labelTp, opsiKelas, pilihKelas, saringTp, SELESAI, SEMUA_KELAS, teksKelas } from './aturanPilih.js';

const KELAS = [{ id: 1, teks: 'X A', jumlah: 30 }, { id: 2, teks: 'X B' }, { id: 3, teks: 'X C', jumlah: 0 }, { id: 4, teks: 'X D' }];

describe('status kotak nilai', () => {
  it('kosong sah, di bawah KKTP ditandai, KKTP boleh tidak ada', () => {
    assert.deepEqual(statusNilai('', { kktp: 75 }), { sah: true, angka: null, bawah: false, pesan: '' });
    assert.deepEqual(statusNilai('70', { kktp: '75' }), { sah: true, angka: 70, bawah: true, pesan: 'Di bawah KKTP' });
    assert.equal(statusNilai('75', { kktp: 75 }).bawah, false);
    assert.equal(statusNilai('0', { kktp: null }).bawah, false);
    assert.equal(statusNilai(undefined).sah, true);
  });

  it('di luar 0..maks atau bukan bilangan bulat tidak sah, dengan batas sesuai maks', () => {
    assert.deepEqual(statusNilai('101', { kktp: 75 }), { sah: false, angka: null, bawah: false, pesan: 'Isi 0 sampai 100' });
    assert.equal(statusNilai('7,5').sah, false);
    assert.equal(statusNilai('-1').sah, false);
    assert.equal(statusNilai('150', { maks: 200 }).sah, true);
    assert.equal(statusNilai('21', { maks: 20 }).pesan, 'Isi 0 sampai 20');
  });

  it('pindah kotak melewati yang mati dan berhenti di ujung', () => {
    const [a, b, c] = [{}, { disabled: true }, {}];
    assert.equal(tetanggaKotak([a, b, c], a, 1), c);
    assert.equal(tetanggaKotak([a, b, c], c, -1), a);
    assert.equal(tetanggaKotak([a, b, c], c, 1), null);
    assert.equal(tetanggaKotak([a, b, c], a, -1), null);
  });
});

describe('menu kelas', () => {
  it('teks tombol: nama sampai tiga, lalu jumlah', () => {
    assert.equal(teksKelas(KELAS, []), 'Pilih kelas');
    assert.equal(teksKelas(KELAS, ''), 'Pilih kelas');
    assert.equal(teksKelas(KELAS, 2), 'X B');
    assert.equal(teksKelas(KELAS, [3, 1]), 'X A, X C');
    assert.equal(teksKelas(KELAS, [1, 2, 3, 4]), '4 kelas dipilih');
  });

  it('tunggal tanpa baris aksi; ganda dengan Pilih semua dan Selesai yang tidak disorot lebih dulu', () => {
    assert.deepEqual(opsiKelas(KELAS, 1).map((o) => o.nilai), ['1', '2', '3', '4']);
    const opsi = opsiKelas(KELAS, [1], true);
    assert.equal(opsi[0].teks, 'Pilih semua');
    assert.equal(opsi[1].kecil, '30 murid');
    assert.equal(opsi[2].kecil, undefined);
    assert.equal(opsi[3].kecil, '0 murid');
    assert.deepEqual([opsi.at(-1).nilai, opsi.at(-1).kecil, opsi.at(-1).luas], [SELESAI, '1 dipilih', true]);
    assert.equal(opsiKelas(KELAS, [1, 2, 3, 4], true)[0].teks, 'Hapus semua pilihan');
  });

  it('ketukan: tambah, lepas, semua, dan Selesai tidak mengubah apa pun', () => {
    assert.equal(pilihKelas(KELAS, 1, '3'), 3);
    assert.deepEqual(pilihKelas(KELAS, [3], '1', true), [1, 3]);
    assert.deepEqual(pilihKelas(KELAS, [1, 3], '1', true), [3]);
    assert.deepEqual(pilihKelas(KELAS, [2], SEMUA_KELAS, true), [1, 2, 3, 4]);
    assert.deepEqual(pilihKelas(KELAS, [1, 2, 3, 4], SEMUA_KELAS, true), []);
    assert.equal(pilihKelas(KELAS, [2], SELESAI, true), null);
  });
});

describe('cari tujuan pembelajaran', () => {
  const lm = [
    { id: 1, nama: 'Aljabar', tp: [{ id: 11, kode: '1.1', rumusan: 'Persamaan' }, { id: 12, kode: 'TP 1.2', rumusan: 'Fungsi' }] },
    { id: 2, nama: 'Geometri', tp: [{ id: 21, kode: '2.1', rumusan: 'Sudut' }] },
    { id: 3, nama: 'Kosong', tp: [] },
  ];

  it('menyaring menurut kode, rumusan, atau bab; bab tanpa hasil hilang', () => {
    assert.deepEqual(saringTp(lm, '').map((b) => b.id), [1, 2]);
    assert.deepEqual(saringTp(lm, 'fungsi').flatMap((b) => b.tp.map((t) => t.id)), [12]);
    assert.deepEqual(saringTp(lm, 'geometri').map((b) => b.id), [2]);
    assert.deepEqual(saringTp(lm, 'tp 2.1').flatMap((b) => b.tp.map((t) => t.id)), [21]);
    assert.deepEqual(saringTp(lm, 'tidak ada'), []);
    assert.deepEqual([labelTp('1.1'), labelTp('TP 1.2')], ['TP 1.1', 'TP 1.2']);
  });
});

describe('sambungan komponen', () => {
  let m;
  before(async () => {
    m = await muatModulUji({
      kotak: 'src/apps/guru-sekolah/desain/KotakNilai.jsx',
      bilah: 'src/apps/guru-sekolah/desain/BilahSimpan.jsx',
      kelas: 'src/apps/guru-sekolah/desain/PilihKelas.jsx',
      tp: 'src/apps/guru-sekolah/desain/PilihTp.jsx',
      pakai: 'src/apps/guru-sekolah/penilaian-bersama/PemakaianPenilaian.jsx',
    });
  });
  const gambar = (komponen, props) => renderDangkal(komponen, props).render();

  it('KotakNilai: tanda, label, dan Enter pindah ke kotak berikutnya lalu ke Simpan', () => {
    const el = gambar(m.kotak.default, { value: '60', kktp: 75, onUbah: () => {}, label: 'Nilai Budi', berubah: true });
    assert.match(el.props.className, /kn-bawah.*kn-ubah/);
    assert.equal(el.props['aria-label'], 'Nilai Budi, di bawah KKTP');
    assert.equal(gambar(m.kotak.default, { value: '999', onUbah: () => {}, label: 'x' }).props['aria-invalid'], true);

    const jejak = [];
    const kotak = (nama) => ({ focus: () => jejak.push(nama), select: () => {} });
    const [a, b] = [kotak('a'), kotak('b')];
    const grup = { querySelectorAll: () => [a, b], querySelector: () => ({ focus: () => jejak.push('simpan') }) };
    const tekan = (target, key) => {
      const e = {
        key, currentTarget: Object.assign(target, { closest: () => grup, ownerDocument: {} }), defaultPrevented: false,
        preventDefault() { this.defaultPrevented = true; },
      };
      el.props.onKeyDown(e);
      return e.defaultPrevented;
    };
    assert.equal(tekan(a, 'Enter'), true);
    tekan(b, 'ArrowUp');
    tekan(b, 'Enter');
    assert.equal(tekan(a, 'Tab'), false);
    assert.deepEqual(jejak, ['b', 'a', 'simpan']);
  });

  it('BilahSimpan: mati tanpa perubahan; dengan perubahan menyebut jumlah dan menempel', () => {
    const tombol = (pohon) => cariSemua(pohon, (el, n) => n === 'button');
    const diam = gambar(m.bilah.default, { jumlah: 0, onSimpan: () => {}, onBatal: () => {}, ket: 'Keterangan' });
    assert.equal(diam.props.className, 'bs');
    assert.equal(tombol(diam).length, 1);
    assert.equal(tombol(diam)[0].props.disabled, true);
    const ada = gambar(m.bilah.default, { jumlah: 3, onSimpan: () => {}, onBatal: () => {} });
    assert.equal(ada.props.className, 'bs bs-ada');
    assert.match(teksPohon(ada), /3 murid belum disimpan/);
    assert.deepEqual(tombol(ada).map((t) => t.props.disabled), [false, false]);
    assert.equal(tombol(gambar(m.bilah.default, { jumlah: 3, mati: true, onSimpan: () => {} }))[0].props.disabled, true);
  });

  it('PilihKelas meneruskan pilihan ke Dropdown; Selesai menutup tanpa mengubah', () => {
    const ubah = [];
    const el = gambar(m.kelas.default, { id: 'k', kelas: KELAS, nilai: [1], ganda: true, onUbah: (v) => ubah.push(v) });
    assert.equal(el.props.teks, 'X A');
    el.props.onPilih('2');
    el.props.onPilih(SELESAI);
    assert.deepEqual(ubah, [[1, 2]]);
    assert.equal(el.props.tetapTerbuka('2'), true);
    assert.equal(el.props.tetapTerbuka(SELESAI), false);
  });

  it('PilihTp: diketuk untuk memilih; sisanya mati bila sudah penuh', () => {
    const dipilih = [];
    const lm = [{ id: 1, nama: 'Bab', tp: [{ id: 11, kode: '1.1', rumusan: 'Satu' }, { id: 12, kode: '1.2', rumusan: 'Dua' }] }];
    const el = gambar(m.tp.default, { lm, dipilih: [{ id: 11 }], maks: 1, onPilih: (t) => dipilih.push(t.id) });
    const [satu, dua] = cariSemua(el, (x, n) => n === 'button');
    assert.deepEqual([satu.props['aria-pressed'], satu.props.disabled], [true, false]);
    assert.deepEqual([dua.props['aria-pressed'], dua.props.disabled], [false, true]);
    satu.props.onClick();
    assert.deepEqual(dipilih, [11]);
  });

  it('pemakaian: daftar TP tepat di bawah pilihan TP, dan memilih TP mengubah isian', () => {
    const ubah = [];
    const pilihanTp = { tersedia: true, lm: [{ id: 1, nama: 'Bab', tp: [{ id: 11, kode: '1.1', rumusan: 'Satu' }] }] };
    const el = gambar(m.pakai.default, {
      pilihanTp, nilai: { pilihan: 'TP', tp: [], cara: 'SENDIRI' }, onUbah: (v) => ubah.push(v), sembunyikanJudul: true,
    });
    assert.equal(cariSemua(el, (x, n) => n === 'legend')[0].props.className, 'vh');
    const daftar = cariNama(el, 'PilihTp');
    daftar.props.onPilih(pilihanTp.lm[0].tp[0]);
    assert.deepEqual(ubah[0].tp, [{ id: 11, kode: '1.1', rumusan: 'Satu' }]);
    const urut = cariSemua(el, (x, n) => (n === 'input' && x.props.type === 'radio') || n === 'PilihTp');
    assert.equal(urut.indexOf(daftar), 1);
  });
});
