// Sesudah dialog bentrok ditutup: fokus kembali ke kotak nilai, angka tersimpan langsung tampil, dan pesan "tersimpan"
// milik murid sebelumnya tidak tertinggal. Semua nama karangan.
import { before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';

let m;
let pendengar;
before(async () => {
  globalThis.window = Object.assign(new EventTarget(), {
    location: { href: 'http://web.tiruan/x', origin: 'http://web.tiruan', pathname: '/x' },
    history: { length: 3, state: null, pushState: () => {}, back: () => {}, go: () => {} },
    scrollTo: () => {},
  });
  globalThis.document = {
    addEventListener: (nama, f) => { if (nama === 'focusin') pendengar.add(f); },
    removeEventListener: (nama, f) => { pendengar.delete(f); },
  };
  m = await muatModulUji({
    fokus: 'src/apps/guru-sekolah/penilaian-bersama/useFokusSesudahBentrok.js',
    isian: 'src/apps/guru-sekolah/penilaian-bersama/useIsianNilai.js',
    matriks: 'src/apps/guru-sekolah/nilai/useIsianMatriks.js',
    dialog: 'src/apps/guru-sekolah/tugas/DialogNilai.jsx',
    lembarSesi: 'src/apps/guru-sekolah/penilaian-bersama/DaftarNilaiMurid.jsx',
    simpanNilai: 'src/apps/guru-sekolah/nilai/SimpanNilai.jsx',
    lembar: 'src/apps/guru-sekolah/tugas/LembarNilai.jsx',
  }, { tiruan: { '(^|/)axiosInstance(\\.js)?$': 'export default {};' } });
});
beforeEach(() => {
  pendengar = new Set();
  globalThis.__uji = { navigate: () => {} };
});

/** Kotak nilai tiruan yang mencatat fokus dan seleksinya. */
const kotakTiruan = (lain = {}) => {
  const jejak = [];
  return {
    jejak, isConnected: true, disabled: false, matches: (s) => s === 'input[data-kn]', focus: () => jejak.push('fokus'), select: () => jejak.push('pilih'), ...lain,
  };
};
const fokuskan = (target) => pendengar.forEach((f) => f({ target }));

describe('useFokusSesudahBentrok', () => {
  const pasang = () => {
    let keadaan = [false, false];
    const layar = renderDangkal(() => { m.fokus.default(...keadaan); return null; });
    return { layar, ubah: (bentrok, mengirim = false) => { keadaan = [bentrok, mengirim]; layar.render(); } };
  };

  it('dialog ditutup: kotak yang terakhir dipakai difokus dan isinya terpilih', () => {
    const r = pasang();
    const kotak = kotakTiruan();
    fokuskan(kotak);
    fokuskan({ matches: () => false }); // tombol "Simpan nilai" tidak menggantikan kotaknya
    r.ubah(true);
    assert.deepEqual(kotak.jejak, []);
    r.ubah(false);
    assert.deepEqual(kotak.jejak, ['fokus', 'pilih']);
    r.layar.bongkar();
    assert.equal(pendengar.size, 0);
  });

  it('"Pakai isian saya": menunggu pengiriman selesai, saat kotaknya aktif lagi', () => {
    const r = pasang();
    const kotak = kotakTiruan();
    fokuskan(kotak);
    r.ubah(true);
    r.ubah(false, true);
    assert.deepEqual(kotak.jejak, []);
    r.ubah(false, false);
    assert.deepEqual(kotak.jejak, ['fokus', 'pilih']);
    r.layar.bongkar();
  });

  it('simpan biasa tanpa bentrok tidak memindahkan fokus; kotak yang hilang atau mati dilewati', () => {
    const r = pasang();
    const kotak = kotakTiruan();
    fokuskan(kotak);
    r.ubah(false, true);
    r.ubah(false, false);
    assert.deepEqual(kotak.jejak, []);
    for (const lain of [{ isConnected: false }, { disabled: true }]) {
      const mati = kotakTiruan(lain);
      fokuskan(mati);
      r.ubah(true);
      r.ubah(false);
      assert.deepEqual(mati.jejak, []);
    }
    r.layar.bongkar();
  });
});

describe('setiap dialog bentrok mengembalikan fokus', () => {
  const isian = (konflik) => ({
    konflik, mengirim: false, murid: [], maks: 100, bidang: { angka: 'score', catatan: 'feedback' }, tahan: {}, jumlahBerubah: 0, jumlah: 0,
  });
  const kasus = [
    ['rincian tugas dan menilai satu murid', 'dialog', []],
    ['lembar penilaian', 'lembarSesi', []],
    ['menu Nilai', 'simpanNilai', { nama: 'PH 1', daftar: [] }],
  ];
  for (const [teks, nama, konflik] of kasus) {
    it(teks, () => {
      const layar = renderDangkal(m[nama].default, { isian: isian(konflik) });
      const kotak = kotakTiruan();
      fokuskan(kotak);
      layar.render({ isian: isian(null) });
      assert.deepEqual(kotak.jejak, ['fokus', 'pilih']);
      layar.bongkar();
    });
  }
});

const bentrok409 = (konflik) => Object.assign(new Error('x'), { response: { status: 409, data: { kode: 'NILAI_BERBEDA', konflik }, headers: {} } });

describe('"Pakai nilai tersimpan": angkanya tampil tanpa menunggu muat ulang', () => {
  it('satu daftar (Tugas dan Penilaian)', async () => {
    let nilai;
    const opsi = {
      murid: [{ id: 'a', nama: 'Murid A', angka: 70, catatan: null }], versi: 1, maks: 100, bidang: { angka: 'score', catatan: 'feedback' },
      muatUlang: () => new Promise(() => {}), kirim: async () => { throw bentrok409([{ siswa_id: 'a', score: 90, feedback: null }]); },
    };
    const layar = renderDangkal(() => { nilai = m.isian.default(opsi); return null; });
    nilai.ubahAngka('a', '80');
    layar.render();
    await nilai.simpan();
    layar.render();
    nilai.pakaiTersimpan();
    layar.render();
    assert.equal(nilai.murid[0].isiAngka, '90');
    assert.equal(nilai.kotor, false);
    layar.bongkar();
  });

  it('menu Nilai', async () => {
    let nilai;
    const opsi = {
      kolom: [{ id: 'k', nama: 'PH 1', maks: 100 }], baris: [{ siswa_id: 'a', nama: 'Murid A', nilai_per_sesi: { k: 70 }, bisa_diisi: { k: true } }],
      kirim: async () => { throw bentrok409([{ siswa_id: 'a', nilai: 90 }]); }, muatUlang: () => new Promise(() => {}),
    };
    const layar = renderDangkal(() => { nilai = m.matriks.default(opsi); return null; });
    nilai.ubah('k', 'a', '80');
    layar.render();
    await nilai.simpan();
    layar.render();
    nilai.pakaiTersimpan();
    layar.render();
    assert.equal(nilai.sel('k', 'a').teks, '90');
    assert.equal(nilai.kotor, false);
    layar.bongkar();
  });
});

describe('menilai satu murid: pesan murid sebelumnya tidak tertinggal', () => {
  const murid = (id, nama) => ({ siswa_id: id, nama, score: null, feedback: null, submitted_at: '2026-12-20T01:00:00.000Z', lampiran: [] });
  const ROSTER = {
    data: { tugas: { id: 't-1', status: 'PUBLISHED', submission_mode: 'FILE', maks: 100, kkm: 75, judul: 'Latihan' }, roster: [{ ...murid('a', 'Murid A'), score: 90 }, murid('b', 'Murid B')] },
    meta: {},
  };
  const INFO = 'Nilai Murid A tersimpan: 90.';

  it('hilang sesudah bentrok, dan pesan murid berikutnya tampil lagi', async () => {
    const roster = { data: ROSTER, dataUpdatedAt: 1, isError: false, isLoading: false, refetch: async () => {} };
    globalThis.__uji = { navigate: () => {}, queryClient: { invalidateQueries: () => {} }, useQuery: () => roster };
    let dipakai = false;
    const api = { simpanNilaiTugas: async () => { if (!dipakai) throw bentrok409([{ siswa_id: 'b', score: 70, feedback: null }]); return { summary: { updated: 1, invalid: 0 } }; } };
    const props = {
      api, userId: 7, tugasId: 't-1', siswaId: 'b', nomor: 2, jumlah: 2, info: INFO, kembali: { ke: '/x', teks: 'Daftar tugas' },
      onAntre: () => {}, onMaju: () => {}, onMundur: () => {}, onKertas: () => {},
    };
    const layar = renderDangkal(m.lembar.default, props);
    const pesan = () => cariSemua(layar.render(), (e) => e.type === 'p' && e.props.className === 'tg-info').map(teksPohon).join('');
    const isian = () => cariNama(layar.render(), 'DialogNilai').props.isian;
    assert.equal(pesan(), INFO);

    cariNama(layar.render(), 'KotakNilai').props.onUbah('80');
    cariSemua(layar.render(), (e) => e.type === 'button' && teksPohon(e) === 'Simpan dan lanjut')[0].props.onClick();
    await new Promise((r) => { setTimeout(r, 0); });
    layar.render();
    assert.equal(isian().konflik.length, 1);
    dipakai = true;
    await isian().pakaiTersimpan();
    assert.equal(pesan(), '');

    layar.render({ ...props, siswaId: 'a', nomor: 1, info: 'Nilai Murid B tersimpan: 70.' });
    assert.equal(pesan(), 'Nilai Murid B tersimpan: 70.');
    layar.bongkar();
  });
});
