// KKTP per tujuan pembelajaran (KKTP-TP). Server mengirim `kktp` pada TP yang punya KKTP sendiri dan memakainya untuk
// menentukan tuntas; tanpa bidang itu berlaku KKTP kelas. Contoh di semua layar: kelas 75, TP 70, nilai 72.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  cariSemua, muatModulUji, namaElemen, renderDangkal,
} from '../../utils/ujiKomponen.js';
import { RENTANG, adaKktpTp, ambangTp, batasTuntas, rentangNilai } from './rentang.js';
import { capaianPerLm } from './profil/profil.js';
import { ringkasKolomTp, siapkanKonteks, susunBaris, susunKolom } from './evaluasi/matriks.js';
import { barisTpP1, catatanTersembunyiP1, definisiPola, kalimatBatasSistem } from './evaluasi/penjelasan.js';
import { barisRemedial, tpUntukRemedial } from './remedial/remedial.js';
import { alasanSingkat, siswaPadaRentang } from './ringkasan/ringkasan.js';

const KELAS = {
  id: 1, ambang_bagian: 41, kktp: 75, ambang_pengayaan: 90,
};
const SISWA = [{ id: 1, urutan: 1, nama: 'Ani', nis: '1' }];
const lm = (kktp) => [{
  id: 5, urutan: 1, nama: 'Bilangan', tp: [{ id: 50, urutan: 1, kode: '1.1', ...(kktp === undefined ? {} : { kktp }) }],
}];
const LM_TP = lm(70);
const LM_KELAS = lm();
const NILAI = [{ siswa_id: 1, tp_id: 50, nilai: 72 }];
const konteks = (tambahan = {}) => siapkanKonteks({ nilaiTp: NILAI, siswa: SISWA, ...tambahan });
const HASIL = {
  siswa_id: 1, urutan: 1, nama: 'Ani', penanda: [], pola: {},
};

describe('batas tuntas satu TP', () => {
  it('KKTP TP bila ada, selain itu KKTP kelas', () => {
    assert.equal(batasTuntas({ kktp: 70 }, 75), 70);
    assert.equal(batasTuntas({}, 75), 75);
    assert.equal(batasTuntas(null, '75.00'), '75.00');
    assert.equal(batasTuntas(undefined, 75), 75);
  });

  it('ambang rentang hanya diganti bila TP punya KKTP sendiri', () => {
    assert.equal(ambangTp(KELAS, {}), KELAS);
    assert.deepEqual(ambangTp(KELAS, { kktp: 70 }), { ...KELAS, kktp: 70 });
    assert.equal(rentangNilai(72, ambangTp(KELAS, { kktp: 70 })), RENTANG.MENCAPAI);
    assert.equal(rentangNilai(72, ambangTp(KELAS, {})), RENTANG.SEBAGIAN);
  });

  it('KKTP TP diperiksa lebih dulu daripada batas lain, seperti server', () => {
    assert.equal(rentangNilai(35, ambangTp(KELAS, { kktp: 30 })), RENTANG.MENCAPAI, 'di bawah batas bagian tetapi mencapai KKTP TP');
    assert.equal(rentangNilai(92, ambangTp(KELAS, { kktp: 95 })), RENTANG.SEBAGIAN, 'di atas batas pengayaan tetapi belum KKTP TP');
    assert.equal(rentangNilai(96, ambangTp(KELAS, { kktp: 95 })), RENTANG.PENGAYAAN);
    assert.equal(rentangNilai(40, ambangTp(KELAS, { kktp: 95 })), RENTANG.SELURUH);
  });

  it('adaKktpTp', () => {
    assert.equal(adaKktpTp(LM_TP), true);
    assert.equal(adaKktpTp(LM_KELAS), false);
    assert.equal(adaKktpTp(undefined), false);
    assert.equal(adaKktpTp(0), false);
  });
});

describe('fungsi murni: 75/70/72', () => {
  it('profil: TP tuntas menurut KKTP TP', () => {
    const [{ tp: [t] }] = capaianPerLm(1, LM_TP, konteks(), KELAS);
    assert.equal(t.tuntas, true);
    assert.equal(t.rentang, RENTANG.MENCAPAI);
    assert.equal(t.kktp, 70);
    const [{ tp: [lama] }] = capaianPerLm(1, LM_KELAS, konteks(), KELAS);
    assert.equal(lama.tuntas, false);
    assert.equal('kktp' in lama, false);
  });

  it('profil: remedial 72 menuntaskan TP ber-KKTP 70', () => {
    const ctx = siapkanKonteks({
      nilaiTp: [{ siswa_id: 1, tp_id: 50, nilai: 60 }], siswa: SISWA, remedial: [{ id: 1, siswa_id: 1, tp_id: 50, urutan: 1, nilai_remedial: 72 }],
    });
    assert.equal(capaianPerLm(1, LM_TP, ctx, KELAS)[0].tp[0].tuntasLewatRemedial, true);
    assert.equal(capaianPerLm(1, LM_KELAS, ctx, KELAS)[0].tp[0].tuntasLewatRemedial, false);
  });

  it('matriks: warna sel dan jumlah di bawah KKTP memakai KKTP TP', () => {
    const kolom = susunKolom(LM_TP, []);
    assert.equal(susunBaris(HASIL, kolom, konteks(), KELAS).sel[0].rentang, RENTANG.MENCAPAI);
    assert.equal(ringkasKolomTp(kolom.kolomTp, [1], konteks(), 75).get(50).bawah, 0);
    const lama = susunKolom(LM_KELAS, []);
    assert.equal('kktp' in lama.kolomTp[0], false);
    assert.equal(susunBaris(HASIL, lama, konteks(), KELAS).sel[0].rentang, RENTANG.SEBAGIAN);
    assert.equal(ringkasKolomTp(lama.kolomTp, [1], konteks(), 75).get(50).bawah, 1);
  });

  it('remedial: pilihan TP dan baris tabel membawa KKTP TP', () => {
    const nilai = new Map([['1:50', 72]]);
    assert.equal(tpUntukRemedial(1, LM_TP, nilai, 75)[0].bawahKktp, false);
    assert.equal(tpUntukRemedial(1, LM_KELAS, nilai, 75)[0].bawahKktp, true);
    const remedial = [{ id: 1, siswa_id: 1, tp_id: 50, urutan: 1, nilai_remedial: 72 }];
    assert.equal(barisRemedial({ remedial, siswa: SISWA, lm: LM_TP })[0].kktp, 70);
    assert.equal('kktp' in barisRemedial({ remedial, siswa: SISWA, lm: LM_KELAS })[0], false);
  });

  it('ringkasan: daftar nama pada segmen dan kalimat alasan memakai KKTP TP', () => {
    const daftar = siswaPadaRentang({
      siswa: SISWA, nilaiTp: NILAI, tpId: 50, rentang: RENTANG.MENCAPAI, ambang: ambangTp(KELAS, { kktp: 70 }),
    });
    assert.deepEqual(daftar.map((s) => s.id), [1]);
    const item = { pola_utama: 'P1', pola: { P1: { bukti: { tp: [{ lm: 1, tp: 1, nilai: 65, kktp: 70 }] } } } };
    const ctx = { lm: LM_TP, parameter: { kktp: 75 } };
    assert.match(alasanSingkat(item, ctx), /bernilai 65, di bawah KKTP 70\./);
    delete item.pola.P1.bukti.tp[0].kktp;
    assert.match(alasanSingkat(item, ctx), /di bawah KKTP 75\./);
  });

  it('penjelasan: kalimat bukti menyebut KKTP TP; tanpa KKTP TP sama seperti sebelumnya', () => {
    const tp = {
      lm: 1, tp: 1, nilai: 65, remedial_terbaru: 68, tersembunyi: true, nr_lm: 80,
    };
    assert.deepEqual(barisTpP1({ tp: [tp] }, { lm: LM_KELAS }), ['TP 1.1 (LM 1): nilai 65; remedial terbaru 68 masih di bawah KKTP.']);
    assert.deepEqual(
      barisTpP1({ tp: [{ ...tp, kktp: 70 }] }, { lm: LM_TP }),
      ['TP 1.1 (LM 1): nilai 65 (KKTP 70); remedial terbaru 68 masih di bawah KKTP 70.'],
    );
    assert.match(catatanTersembunyiP1({ tersembunyi: true, tp: [tp] }, { lm: LM_KELAS })[0], /sudah mencapai KKTP\.$/);
    assert.match(catatanTersembunyiP1({ tersembunyi: true, tp: [{ ...tp, kktp: 70 }] }, { lm: LM_TP })[0], /sudah mencapai KKTP kelas\.$/);
  });

  it('penjelasan: aturan P1 dan batas sistem tidak lagi hanya menyebut KKTP kelas', () => {
    const lama = 'Ditandai bila ada TP yang nilainya di bawah KKTP (75) dan belum dituntaskan lewat remedial.';
    assert.equal(definisiPola('P1', { kktp: 75 }), lama);
    assert.equal(definisiPola('P1', { kktp: 75 }, LM_KELAS), lama);
    assert.equal(
      definisiPola('P1', { kktp: 75 }, LM_TP),
      'Ditandai bila ada TP yang nilainya di bawah KKTP TP itu (KKTP kelas 75 bila TP tidak punya KKTP sendiri) dan belum dituntaskan lewat remedial.',
    );
    assert.match(kalimatBatasSistem('P1'), /membaca nilai TP, hasil remedial, dan KKTP kelas\./);
    assert.match(kalimatBatasSistem('P1', LM_KELAS), /membaca nilai TP, hasil remedial, dan KKTP kelas\./);
    assert.match(kalimatBatasSistem('P1', LM_TP), /membaca nilai TP, hasil remedial, dan KKTP TP itu \(KKTP kelas bila TP tidak punya KKTP sendiri\)\./);
  });
});

// ------------------------------------------------------------------ layar

let m;
before(async () => {
  globalThis.window = { addEventListener: () => {}, removeEventListener: () => {} };
  m = await muatModulUji(
    {
      nilai: 'src/apps/guru-lad/nilai/NilaiTpGrid.jsx',
      profil: 'src/apps/guru-lad/profil/ProfilSiswa.jsx',
      matriks: 'src/apps/guru-lad/evaluasi/MatriksPerhatian.jsx',
      dialogRemedial: 'src/apps/guru-lad/remedial/RemedialDialog.jsx',
      remedial: 'src/apps/guru-lad/remedial/RemedialPanel.jsx',
      sebaran: 'src/apps/guru-lad/ringkasan/SebaranTp.jsx',
      pengaturan: 'src/apps/guru-lad/rdm/PengaturanRdm.jsx',
    },
    {
      tiruan: {
        '(^|/)axiosInstance(\\.js)?$': `const kirim = (u, b) => globalThis.__server(u, b);
          export default { get: kirim, post: kirim, put: kirim, delete: kirim };`,
        '(^|/)utils/unggah(\\.js)?$': 'export const kirimUnggah = () => {};',
        useSchoolTimezone: 'export const useSchoolTimezone = () => "Asia/Jakarta";',
        '^@mui/material/styles$': `const warna = { main: '#000', light: '#111', dark: '#222', contrastText: '#fff' };
          export const useTheme = () => ({ palette: { mode: 'light', text: { primary: '#000', secondary: '#444' },
            background: { paper: '#fff', default: '#fff' }, primary: warna, secondary: warna, error: warna, warning: warna,
            info: warna, success: warna, grey: {}, divider: '#ccc', action: {} } }); export const alpha = (w) => w;
          export const styled = () => () => () => null; export const ThemeProvider = () => null; export const createTheme = (t) => t;`,
      },
    },
  );
});

const LOKAL = new Set([
  'KartuTp', 'KolomLm', 'StatistikLm', 'Bagian', 'BarisSiswaMatriks', 'SelTp', 'LencanaStatus', 'BarisTp', 'DialogSiswa',
]);
const pasang = (komponen, props) => {
  globalThis.__uji = { state: { user: {} }, queryClient: globalThis.__klien };
  return renderDangkal(komponen.default ?? komponen, props);
};
/** Komponen lokal di dalam layar ikut dijalankan supaya teksnya terbaca. */
const luaskan = (pohon) => {
  if (Array.isArray(pohon)) return pohon.map(luaskan);
  if (!pohon || typeof pohon !== 'object' || !pohon.$$typeof) return pohon;
  if (LOKAL.has(namaElemen(pohon))) {
    let tipe = pohon.type;
    while (typeof tipe === 'object') tipe = tipe.type;
    return luaskan(renderDangkal(tipe, pohon.props).render());
  }
  const props = Object.fromEntries(Object.entries(pohon.props ?? {}).map(([k, v]) => [k, luaskan(v)]));
  return { ...pohon, props };
};
/** Semua teks layar: anak, ditambah label, judul, dan keterangan yang dikirim lewat prop. */
const teks = (pohon) => {
  if (Array.isArray(pohon)) return pohon.map(teks).join('');
  if (typeof pohon === 'string' || typeof pohon === 'number') return String(pohon);
  if (!pohon || typeof pohon !== 'object' || !pohon.$$typeof) return '';
  const lain = ['label', 'title', 'bantuan', 'butir'].map((k) => teks(pohon.props?.[k])).filter(Boolean);
  return [teks(pohon.props?.children), ...lain].join(lain.length ? ' ' : '');
};

describe('layar: kelas 75, TP 70, nilai 72', () => {
  const tabel = (lmKelas) => luaskan(pasang(m.nilai, {
    kelasId: '1', kelas: KELAS, siswa: SISWA, lm: lmKelas, nilaiTp: NILAI, onTersimpan: () => {},
  }).render());
  const ikon = (pohon) => cariSemua(pohon, (e, n) => n === 'IkonRentang' && e.props.teksBaca !== false).map((e) => e.props.rentang);

  it('tabel Nilai TP: ikon sel dan keterangan', () => {
    const baru = tabel(LM_TP);
    assert.deepEqual(ikon(baru), [RENTANG.MENCAPAI]);
    assert.match(teks(baru), /1\.1KKTP 70/);
    assert.match(teks(baru), /TP yang mencantumkan KKTP di judul kolomnya memakai angka itu/);
    const lama = tabel(LM_KELAS);
    assert.deepEqual(ikon(lama), [RENTANG.SEBAGIAN]);
    assert.doesNotMatch(teks(lama), /KKTP 70|judul kolomnya/);
    assert.match(teks(lama), /menurut batas kelas ini\./);
  });

  const profil = (lmKelas) => luaskan(pasang(m.profil, {
    kelas: KELAS, siswa: SISWA[0], lm: lmKelas, proyek: [], ctx: konteks(), ambang: KELAS, semuaSiswaId: [1],
  }).render());

  it('profil murid: status TP, batas yang tampil, dan catatan kaki', () => {
    const baru = teks(profil(LM_TP));
    assert.match(baru, /Tuntas \(KKTP 70\)/);
    assert.doesNotMatch(baru, /Belum tuntas/);
    assert.match(baru, /mencapai KKTP TP itu; TP tanpa KKTP sendiri memakai KKTP kelas 75\./);
    assert.match(baru, /Di bawah KKTP/, 'rata-rata LM adalah nilai gabungan: tetap dibandingkan dengan KKTP kelas');
    assert.match(baru, /KKTP 75/);
    const lama = teks(profil(LM_KELAS));
    assert.match(lama, /Belum tuntas/);
    assert.match(lama, /Tuntas berarti nilai mencapai KKTP 75 atau remedial terbaru mencapai KKTP\. /);
    assert.doesNotMatch(lama, /KKTP 70|KKTP TP itu/);
  });

  const matriks = (lmKelas) => luaskan(pasang(m.matriks, {
    bagi: { perhatian: [], pengayaan: [], tanpa: [HASIL] }, kolom: susunKolom(lmKelas, []), konteks: konteks(), ambang: KELAS, kktp: 75,
    semuaSiswaId: [1], urut: 'prioritas', onUrut: () => {}, onBuka: () => {}, tampilTanpa: true,
  }).render());
  const bawah = (pohon) => cariSemua(pohon, (e) => e.type === 'td' && e.props['data-bawah'] !== undefined)[0];

  it('matriks Perlu Perhatian: sel, ringkasan, dan batas per kolom', () => {
    const baru = matriks(LM_TP);
    assert.equal(cariSemua(baru, (e) => e.type === 'td' && e.props['data-nilai'] === 72)[0].props.className.includes('r-sebagian'), false);
    assert.equal(bawah(baru).props['data-bawah'], 0);
    assert.match(teks(bawah(baru)), /KKTP 70/);
    assert.match(teks(baru), /Murid yang belum mencapai KKTPdari murid yang sudah dinilai; KKTP kelas 75, kecuali kolom yang menulis KKTP sendiri/);
    const lama = matriks(LM_KELAS);
    assert.equal(cariSemua(lama, (e) => e.type === 'td' && e.props['data-nilai'] === 72)[0].props.className.includes('r-sebagian'), true);
    assert.equal(bawah(lama).props['data-bawah'], 1);
    assert.match(teks(lama), /Murid yang belum mencapai KKTP 75dari murid yang sudah dinilai/);
    assert.doesNotMatch(teks(lama), /KKTP 70|KKTP sendiri/);
  });

  const panel = (lmKelas, skor = 72) => luaskan(pasang(m.remedial, {
    kelas: KELAS, siswa: SISWA, lm: lmKelas, onBuka: () => {},
    remedial: [{ id: 1, siswa_id: 1, tp_id: 50, urutan: 1, nilai_awal: 60, nilai_remedial: skor, tanggal: '2027-01-05', catatan: null }],
  }).render());

  it('tab Remedial: lencana status per TP dan petunjuk', () => {
    const baru = teks(panel(LM_TP));
    assert.match(baru, /Mencapai KKTP 70/);
    assert.doesNotMatch(baru, /Belum mencapai KKTP|KKTP \(75\)/);
    assert.match(baru, /mencapai KKTP TP itu \(KKTP kelas 75 bila TP tidak punya KKTP sendiri\)\./);
    const lama = teks(panel(LM_KELAS));
    assert.match(lama, /Belum mencapai KKTP 75/);
    assert.match(lama, /remedial terbarunya mencapai KKTP \(75\)\./);
  });

  const dialog = (lmKelas, tambahan = {}) => pasang(m.dialogRemedial, {
    buka: true, awal: { siswaId: 1, tpId: 50 }, kelasId: '1', kelas: KELAS, siswa: SISWA, lm: lmKelas, nilaiTp: NILAI,
    remedial: [], onBerubah: () => {}, onTutup: () => {}, ...tambahan,
  });
  const kolom = (r, id) => cariSemua(r.render(), (e) => e.props.id === id)[0].props;
  const tunggu = () => new Promise((selesai) => { setTimeout(selesai, 0); });

  it('dialog remedial: batas TP terpilih, pilihan TP, riwayat, dan pesan sesudah simpan', async () => {
    const r = dialog(LM_TP, { remedial: [{ id: 1, siswa_id: 1, tp_id: 50, urutan: 1, nilai_remedial: 72, tanggal: '2027-01-05' }] });
    const awal = teks(r.render());
    assert.match(awal, /mencapai KKTP \(70\), TP itu dianggap tuntas/);
    assert.match(awal, /Nilai asli 72 \(KKTP 70\)/);
    assert.match(awal, /Terbaru, mencapai KKTP/);
    assert.doesNotMatch(awal, /di bawah KKTP|75/);

    kolom(r, 'remedial-skor').onChange({ target: { value: '73' } });
    assert.match(kolom(r, 'remedial-skor').bantuan, /paling tinggi sebesar KKTP \(70\)/);
    globalThis.__server = async () => ({ data: {} });
    cariSemua(r.render(), (e, n) => n === 'Button' && teks(e) === 'Simpan remedial')[0].props.onClick();
    await tunggu();
    assert.match(teks(r.render()), /Skor 73 mencapai KKTP \(70\), jadi TP ini dianggap tuntas/);
  });

  it('dialog remedial: sebelum TP dipilih tidak menyebut KKTP kelas sebagai satu-satunya batas', () => {
    const tanpaPilihan = teks(dialog(LM_TP, { awal: undefined }).render());
    assert.match(tanpaPilihan, /mencapai KKTP TP itu \(KKTP kelas 75 bila TP tidak punya KKTP sendiri\)/);
    assert.match(teks(dialog(LM_KELAS, { awal: undefined }).render()), /mencapai KKTP \(75\), TP itu dianggap tuntas/);
  });

  it('dialog remedial tanpa KKTP TP sama seperti sebelumnya', () => {
    const lama = teks(dialog(LM_KELAS).render());
    assert.match(lama, /nilai 72, di bawah KKTP(?! \d)/);
    assert.match(lama, /Nilai asli 72 \(KKTP 75\)/);
  });

  const sebaran = (kktp) => pasang(m.sebaran, {
    data: {
      kelas: KELAS, kartu: { jumlah_siswa: 1 },
      sebaran_tp: [{
        lm: 1, lm_nama: 'Bilangan', nr_kelas: 72,
        tp: [{
          tp: 1, kode: '1.1', jumlah: { [RENTANG.MENCAPAI]: 1 }, dinilai: 1, di_bawah_kktp: 0, persen_di_bawah_kktp: 0,
          ...(kktp === undefined ? {} : { kktp }),
        }],
      }],
    },
    siswa: SISWA, lm: LM_TP, nilaiTp: NILAI, onBukaNilai: () => {},
  });

  it('Ringkasan: baris TP menampilkan KKTP TP dan daftar nama mengikutinya', () => {
    const r = sebaran(70);
    assert.match(teks(luaskan(r.render())), /KKTP 70: 0 dari 1 \(0%\)/);
    assert.match(teks(luaskan(r.render())), /Pada TP yang menulis KKTP sendiri, rentang memakai angka itu\./);
    cariSemua(r.render(), (_e, n) => n === 'BarisTp')[0].props.onPilih({
      lmNo: 1, tp: 1, label: '1.1', rentang: RENTANG.MENCAPAI, n: 1, kktp: 70,
    });
    const terbuka = teks(luaskan(r.render()));
    assert.match(terbuka, /1\. Ani/);
    assert.doesNotMatch(terbuka, /Tidak ada murid pada rentang ini/);
    const lama = teks(luaskan(sebaran().render()));
    assert.doesNotMatch(lama, /KKTP 70|KKTP sendiri/);
  });

  it('pengaturan rapor: teks analisis dan data kelas dimuat ulang sesudah KKTP TP disimpan', async () => {
    const dimuatUlang = [];
    globalThis.__klien = {
      cancelQueries: async () => {}, setQueryData: () => {}, invalidateQueries: (o) => dimuatUlang.push(o.queryKey.join('/')),
    };
    globalThis.__server = async () => ({ data: {} });
    const r = pasang(m.pengaturan, {
      kelasId: '1', petaMurid: new Map(), onKotor: () => {},
      rdm: {
        kelas: { kktp: 75 }, pengaturan: { bobot: null, remedial: 'KKTP', susunan: 'TP' },
        lembar: [{ ke: 1, jenis: 'TP', id: 50, kode: '1.1', ringkasan: null, kktp: null, terisi: 1 }],
      },
    });
    const layar = teks(r.render());
    assert.match(layar, /Analisis memakai KKTP TP bila diisi, selain itu KKTP kelas\./);
    const kartu = () => cariSemua(r.render(), (_e, n) => n === 'KartuLembar')[0].props;
    const simpan = async () => {
      cariSemua(r.render(), (_e, n) => n === 'BilahSimpan')[0].props.onSimpan();
      await tunggu();
      await tunggu();
    };
    kartu().onUbah('tp:50:ringkasan', 'membaca');
    await simpan();
    assert.deepEqual(dimuatUlang, [], 'kalimat rapor tidak mengubah analisis');
    kartu().onUbah('tp:50:kktp', '70');
    await simpan();
    assert.deepEqual(dimuatUlang, ['lad/kelas']);
  });
});
