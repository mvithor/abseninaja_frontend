// Laporan Kalender kepala sekolah dan wali kelas: kolom Hadir pada tabel kelas dan murid memuat hadir tepat waktu, Terlambat terpisah,
// dan jumlah kolom sama dengan Hari wajib. Catatan di bawah tabel menjelaskan rumus persen hadir.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../utils/ujiKomponen.js';

let m;
before(async () => {
  m = await muatModulUji({
    tabel: 'src/apps/kepala-sekolah/laporan/kalender/TabelKalender.jsx',
    rincian: 'src/apps/kepala-sekolah/laporan/kalender/RincianKalender.jsx',
    aturan: 'src/apps/kepala-sekolah/aturanLaporanKalender.js',
    guru: 'src/apps/guru-sekolah/laporan/aturanLaporanGuru.js',
  });
});

/** Sel isi tabel per baris (tanpa judul kolom). */
const barisTabel = (pohon) => cariSemua(cariSemua(pohon, (_el, n) => n === 'tbody')[0], (_el, n) => n === 'tr')
  .map((tr) => cariSemua(tr, (_el, n) => n === 'td' || n === 'th').map(teksPohon));
/** Persen hadir tiap baris: nilai dari server yang diteruskan ke sel persen. */
const persenTabel = (pohon) => cariSemua(pohon, (_el, n) => n === 'SelPersen').map((el) => el.props.persen);
const f = () => {};

const MURID = [
  { siswa_id: 'a', nama: 'Murid A', kelas_id: 1, nama_kelas: 'X RPL 1', hari_wajib: 20, hadir: 20, hadir_tepat_waktu: 17, terlambat: 3, izin: 0, sakit: 0, alpa: 0, lainnya: 0, tanpa_catatan: 0, persen_hadir: 100 },
  { siswa_id: 'b', nama: 'Murid B', kelas_id: 1, nama_kelas: 'X RPL 1', hari_wajib: 20, hadir: 15, hadir_tepat_waktu: 14, terlambat: 1, izin: 2, sakit: 1, alpa: 1, lainnya: 0, tanpa_catatan: 1, persen_hadir: 75 },
];

describe('tabel murid kepala sekolah', () => {
  it('contoh pemilik: Hadir 17 dan Terlambat 3, persen 100 dari server', () => {
    const baris = m.aturan.susunBarisMurid(MURID);
    const pohon = renderDangkal(m.tabel.TabelMurid, { baris }).render();
    assert.deepEqual(barisTabel(pohon)[0].slice(0, 8), ['Murid A', 'X RPL 1', '20', '17', '3', '0', '0', '0']);
    assert.deepEqual(persenTabel(pohon), [100, 75]);
  });

  it('versi lengkap (wali kelas): jumlah semua kolom sama dengan Hari wajib', () => {
    const baris = m.aturan.susunBarisMurid(MURID).map((b, i) => ({ ...b, lainnya: MURID[i].lainnya, tanpaCatatan: MURID[i].tanpa_catatan }));
    barisTabel(renderDangkal(m.tabel.TabelMurid, { baris, lengkap: true }).render()).forEach(([nama, , wajib, ...isi]) => {
      assert.equal(isi.slice(0, 7).reduce((t, x) => t + Number(x), 0), Number(wajib), nama);
    });
  });

  it('server lama tanpa hadir_tepat_waktu menampilkan angka yang sama', () => {
    const lama = MURID.map((b) => ({ ...b, hadir_tepat_waktu: undefined }));
    const [a] = barisTabel(renderDangkal(m.tabel.TabelMurid, { baris: m.aturan.susunBarisMurid(lama) }).render());
    assert.deepEqual(a.slice(3, 5), ['17', '3']);
  });
});

describe('tabel kelas kepala sekolah', () => {
  it('Hadir memuat hadir tepat waktu; Terlambat terpisah', () => {
    const baris = m.aturan.susunBarisKelas([{
      kelas_id: 1, nama_kelas: 'X RPL 1', jumlah_siswa: 2, hari_wajib: 40, hadir: 35, hadir_tepat_waktu: 31, terlambat: 4, izin: 2, sakit: 1, alpa: 1, persen_hadir: 87.5,
    }]);
    const pohon = renderDangkal(m.tabel.TabelKelas, { baris, onLihat: f }).render();
    assert.deepEqual(barisTabel(pohon)[0].slice(0, 8), ['X RPL 1', '2', '40', '31', '4', '2', '1', '1']);
    assert.deepEqual(persenTabel(pohon), [87.5]);
  });
});

describe('catatan di bawah tabel murid', () => {
  it('menjelaskan Hadir tepat waktu dan rumus persen; tidak lagi menyebut hadir termasuk terlambat', () => {
    const sumber = { memuat: false, galat: null, tanpaData: false };
    const luar = renderDangkal(m.rincian.default, {
      tab: 'murid', onTab: f, bulan: [], pekan: [], guru: { baris: [] }, kelas: { baris: [] }, kelasId: null, onKelas: f, onLihatMurid: f,
      murid: { ...sumber, baris: m.aturan.susunBarisMurid(MURID), total: 2, adaLagi: false, memuatLagi: false },
    }).render();
    const panel = cariSemua(luar, (_el, n) => n === 'PanelMurid')[0];
    const catatan = cariSemua(renderDangkal(panel, panel.props).render(), (_el, n) => n === 'Catatan').map(teksPohon).join(' ');
    assert.match(catatan, /Hadir adalah hadir tepat waktu, sedangkan Terlambat dihitung terpisah/);
    assert.match(catatan, /Persen hadir = \(Hadir \+ Terlambat\) dibagi hari wajib/);
    assert.doesNotMatch(catatan, /termasuk terlambat|Anda|—/);
  });
});

const KELAS = {
  kelas_id: 1, nama_kelas: 'X RPL 1', jumlah_siswa: 2, hari_wajib: 40, hadir: 35, hadir_tepat_waktu: 31, terlambat: 4, izin: 2, sakit: 1, alpa: 1, lainnya: 0, tanpa_catatan: 1, persen_hadir: 87.5,
};
const tanpaKunci = (baris) => { const salinan = { ...baris }; delete salinan.hadir_tepat_waktu; return salinan; };
/** Hadir + Terlambat + Izin + Sakit + Alpa + Lainnya + Tanpa catatan; Hari wajib ada di indeks 2 baris kelas maupun murid. */
const jumlah7 = (b) => b.slice(3, 10).reduce((t, x) => t + Number(x), 0);

describe('catatan di bawah tabel kelas (tab bawaan)', () => {
  it('rumus persen hadir terlihat pada tab kelas, dan tidak ada kalimat lama', () => {
    const sumber = { memuat: false, galat: null, tanpaData: false };
    const luar = renderDangkal(m.rincian.default, {
      tab: 'kelas', onTab: f, bulan: [], pekan: [], guru: { baris: [] }, kelasId: null, onKelas: f, onLihatMurid: f,
      kelas: { ...sumber, baris: m.aturan.susunBarisKelas([KELAS]) }, murid: { ...sumber, baris: [], total: 0 },
    }).render();
    const panel = cariSemua(luar, (_el, n) => n === 'PanelKelas')[0];
    const catatan = cariSemua(renderDangkal(panel, panel.props).render(), (_el, n) => n === 'Catatan').map(teksPohon).join(' ');
    assert.match(catatan, /Hadir adalah hadir tepat waktu, sedangkan Terlambat dihitung terpisah/);
    assert.match(catatan, /Persen hadir = \(Hadir \+ Terlambat\) dibagi hari wajib/);
    assert.doesNotMatch(catatan, /termasuk terlambat|Anda|—/);
  });
});

describe('jalur wali kelas (susunBarisKelasWali dan susunBarisMuridWali)', () => {
  const muridWali = (data) => m.guru.susunBarisMuridWali(data);
  const kelasWali = (data) => m.guru.susunBarisKelasWali(data);

  it('murid, dengan dan tanpa hadir_tepat_waktu: Hadir 17, Terlambat 3, 7 kolom sama dengan Hari wajib', () => {
    [MURID, MURID.map(tanpaKunci)].forEach((data) => {
      const pohon = renderDangkal(m.tabel.TabelMurid, { baris: muridWali(data), lengkap: true }).render();
      const baris = barisTabel(pohon);
      assert.deepEqual(baris[0].slice(3, 5), ['17', '3']);
      assert.deepEqual(baris[1].slice(3, 5), ['14', '1']);
      baris.forEach((b) => assert.equal(jumlah7(b), Number(b[2]), b[0]));
      assert.deepEqual(persenTabel(pohon), [100, 75]);
    });
  });

  it('kelas, dengan dan tanpa hadir_tepat_waktu: Hadir 31, Terlambat 4, 7 kolom sama dengan Hari wajib', () => {
    [KELAS, tanpaKunci(KELAS)].forEach((data) => {
      const pohon = renderDangkal(m.tabel.TabelKelas, { baris: kelasWali([data]), onLihat: f, lengkap: true }).render();
      const [k] = barisTabel(pohon);
      assert.deepEqual(k.slice(3, 5), ['31', '4']);
      assert.equal(jumlah7(k), Number(k[2]));
      assert.deepEqual(persenTabel(pohon), [87.5]);
    });
  });
});

describe('batang bertumpuk pada tabel kelas', () => {
  const labelBatang = (data) => {
    const pohon = renderDangkal(m.tabel.TabelKelas, { baris: m.aturan.susunBarisKelas([data]), onLihat: f }).render();
    const bar = cariSemua(pohon, (_el, n) => n === 'SelPersen')[0].props.bar;
    return renderDangkal(bar, bar.props).render().props['aria-label'];
  };

  it('label menyebut Hadir tepat waktu dan Terlambat terpisah, sama untuk server lama', () => {
    assert.equal(labelBatang(KELAS), 'Hadir 31, terlambat 4, izin 2, sakit 1, alpa 1');
    assert.equal(labelBatang(tanpaKunci(KELAS)), 'Hadir 31, terlambat 4, izin 2, sakit 1, alpa 1');
  });
});
