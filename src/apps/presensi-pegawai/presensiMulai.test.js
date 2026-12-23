// Angka presensi pegawai dihitung mulai presensi pertama sekolah (`meta.presensi_mulai`, backend 38.7): tanpa angka karangan
// dan tanpa "tidak ada data" yang menyesatkan. Server lama (tanpa bidang) dan sakelar mati berperilaku seperti sebelumnya.
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient } from '@tanstack/react-query';
import { denganPresensiMulai, keteranganPresensiMulai } from './presensiMulai.js';
import { ambilRekap, ambilRiwayatPegawai, ambilRiwayatSaya, ambilTerlambat } from './apiPresensiPegawai.js';
import { kalenderPresensi } from '../guru-sekolah/dasbor/presensiDasbor.js';
import { bulanPresensi, tanggalTerpilih } from '../guru-sekolah/presensi/aturanPresensiGuru.js';
import { pegawaiHariIni } from '../kepala-sekolah/ringkasan/aturanRingkasan.js';
import { garisPegawai, persenHadirPegawai } from '../kepala-sekolah/ringkasan/aturanK1.js';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../utils/ujiKomponen.js';

const BELUM_ADA = 'Belum ada presensi pegawai yang tercatat di sekolah ini.';
const MULAI = 'Presensi pegawai baru dicatat mulai 10 Des 2026.';
const KOSONG = {
  total: null, HADIR: null, TERLAMBAT: null, IZIN: null, SAKIT: null, BELUM_PRESENSI: null, LIBUR: null,
};

const klienBadan = (badan) => ({ get: async () => ({ data: badan }) });
const baca = [
  ['rekap', (k) => ambilRekap(k, '2026-12-01'), { daftar: [], ringkasan: KOSONG }],
  ['riwayat sendiri', (k) => ambilRiwayatSaya(k, '2026-12'), { daftar: [] }],
  ['riwayat pegawai', (k) => ambilRiwayatPegawai(k, { pegawaiId: 7, dari: '2026-12-01', sampai: '2026-12-09' }), { daftar: [] }],
  ['terlambat', (k) => ambilTerlambat(k), { dari: '2026-12-01', daftar: [] }],
];

describe('pembaca API meneruskan meta.presensi_mulai', () => {
  for (const [nama, ambil, data] of baca) {
    it(`${nama}: tanggal dan null diteruskan; server lama dan sakelar mati tanpa bidang`, async () => {
      for (const mulai of ['2026-12-10', null]) {
        const hasil = await ambil(klienBadan({ data, meta: { presensi_mulai: mulai } }));
        assert.equal(hasil.presensi_mulai, mulai);
      }
      for (const meta of [undefined, {}, { presensi_aktif: true }, { presensi_aktif: false, presensi_mulai: null }]) {
        const hasil = await ambil(klienBadan({ data, meta }));
        assert.deepEqual(hasil, data);
        assert.ok(!('presensi_mulai' in hasil));
      }
    });
  }

  it('nilai asing diabaikan', () => {
    assert.deepEqual(denganPresensiMulai({ a: 1 }, { presensi_mulai: 'kemarin' }), { a: 1 });
  });
});

describe('kalimat alasan', () => {
  it('sebelum mulai, belum pernah ada, sudah mulai, dan server lama', () => {
    assert.equal(keteranganPresensiMulai('2026-12-10', '2026-12-09'), MULAI);
    assert.equal(keteranganPresensiMulai(null, '2026-12-09'), BELUM_ADA);
    assert.equal(keteranganPresensiMulai('2026-12-10', '2026-12-10'), null);
    assert.equal(keteranganPresensiMulai(undefined, '2026-12-09'), null);
  });
});

const baris = (tanggal, status) => ({ tanggal, status, masuk_at: null, pulang_at: null, terlambat_menit: null });

describe('kalender guru: hari sebelum mulai tidak dihitung Belum presensi', () => {
  const daftar = [baris('2026-12-10', 'HADIR'), baris('2026-12-11', 'BELUM_PRESENSI')];

  for (const [nama, susun] of [['dasbor', kalenderPresensi], ['halaman Presensi', bulanPresensi]]) {
    it(`${nama}: sebagian sebelum mulai`, () => {
      const k = susun('2026-12', daftar, '2026-12-11', 'Asia/Jakarta', '2026-12-10');
      assert.equal(k.keterangan, MULAI);
      assert.equal(k.sel[0].kelas, 'depan');
      assert.equal(k.sel[0].ikon, null);
      assert.match(k.sel[0].label, /presensi belum dicatat/);
      assert.equal(k.ringkas.hadirTotal, 1);
      assert.ok(k.ringkas.belum <= 1);
    });

    it(`${nama}: belum pernah ada presensi: tanpa hari yang dinilai, termasuk hari ini`, () => {
      const k = susun('2026-12', [], '2026-12-11', 'Asia/Jakarta', null);
      assert.equal(k.keterangan, BELUM_ADA);
      assert.equal(k.ringkas.hari, 0);
      assert.equal(k.ringkas.belum, 0);
      assert.ok(k.sel.every((s) => s.kelas === 'depan'));
    });

    it(`${nama}: server lama tanpa keterangan; tanggal tanpa baris tetap tidak dinilai`, () => {
      const k = susun('2026-12', daftar, '2026-12-11', 'Asia/Jakarta');
      assert.equal(k.keterangan, null);
      assert.equal(k.sel[0].kelas, 'depan');
      assert.equal(k.sel[10].kelas, 'belum');
    });
  }

  it('hari sebelum mulai tidak dapat dipilih; baris yang sudah ada tetap dinilai', () => {
    const k = bulanPresensi('2026-12', [], '2026-12-11', 'Asia/Jakarta', null);
    assert.equal(tanggalTerpilih(k.sel, '2026-12-01', '2026-12-11'), null);
    const baru = bulanPresensi('2026-12', [baris('2026-12-11', 'HADIR')], '2026-12-11', 'Asia/Jakarta', null);
    assert.equal(baru.ringkas.hadir, 1);
  });
});

describe('ringkasan dan tren kepala', () => {
  it('kartu pegawai menjelaskan alasan, bukan angka', () => {
    for (const [mulai, teks] of [['2026-12-10', MULAI], [null, BELUM_ADA]]) {
      assert.deepEqual(pegawaiHariIni(KOSONG, { tanggal: '2026-12-09', presensi_mulai: mulai }), { kosong: true, keterangan: teks });
    }
    assert.deepEqual(pegawaiHariIni(KOSONG, { tanggal: '2026-12-09' }), { kosong: true });
    assert.deepEqual(pegawaiHariIni({ total: 2, HADIR: 2 }, { tanggal: '2026-12-10', presensi_mulai: '2026-12-10' }), { hadir: 2, total: 2, persen: 100 });
  });

  it('titik tren tanpa angka tidak digambar sebagai nol', () => {
    const angka = (n) => ({
      wajib: n, hadir: n, terlambat: n === null ? null : 0, izin: n === null ? null : 0, sakit: n === null ? null : 0, belum_tercatat: n === null ? null : 0,
    });
    const titik = (tanggal, n) => ({ tanggal, libur: false, guru: angka(n), staf: angka(n) });
    assert.equal(persenHadirPegawai(titik('2026-12-09', null)), null);
    assert.deepEqual(garisPegawai([titik('2026-12-08', null), titik('2026-12-09', null), titik('2026-12-10', 4)], '2026-12-11', 80).nilai, [100, 80]);
  });
});

let m;
before(async () => {
  m = await muatModulUji(
    {
      kepala: 'src/views/apps/kepala-sekolah/kehadiran-pegawai/KehadiranPegawai.jsx',
      dialog: 'src/apps/presensi-pegawai/kepala/DialogRiwayatPegawai.jsx',
      riwayat: 'src/views/apps/presensi-pegawai/RiwayatPresensi.jsx',
      perhatian: 'src/apps/kepala-sekolah/pegawai/PerluPerhatianPegawai.jsx',
      kartuRiwayat: 'src/apps/guru-sekolah/presensi/KartuRiwayat.jsx',
      kartuDasbor: 'src/apps/guru-sekolah/dasbor/KartuPresensiDasbor.jsx',
    },
    {
      tiruan: {
        '(^|/)axiosInstance(\\.js)?$': 'export default {};',
        'hooks/useSchoolTimezone$': "export const useSchoolTimezone = () => 'Asia/Jakarta';",
        'hooks/useLogout$': 'export default () => () => {};',
      },
    },
  );
});

const klien = [];
after(() => klien.forEach((qc) => qc.clear()));

function pasang(komponen, kueri, props = {}) {
  const qc = new QueryClient();
  klien.push(qc);
  globalThis.__uji = {
    queryClient: qc,
    state: { user: { userId: 7 } },
    useQuery: () => ({
      isPending: false, isError: false, isFetching: false, refetch: () => {}, ...kueri,
    }),
  };
  const layar = renderDangkal(komponen, props);
  return { layar, pohon: () => layar.render() };
}

const galatMati = () => Object.assign(new Error('x'), { pesanPengguna: 'x', status: 403, fiturMati: true });

describe('Kehadiran Pegawai (kepala)', () => {
  const rekap = (ekstra) => ({ tanggal: '2026-01-05', zona: 'Asia/Jakarta', ringkasan: KOSONG, daftar: [], ...ekstra });
  const tampil = (data) => {
    const s = pasang(m.kepala.default, { data });
    cariNama(s.pohon(), 'NavigasiTanggal').props.onUbah('2026-01-05');
    const pohon = s.pohon();
    const teks = teksPohon(pohon);
    s.layar.bongkar();
    return { teks, pohon };
  };

  const kali = (teks, kalimat) => teks.split(kalimat).length - 1;

  it('sebelum mulai dan belum pernah ada: alasannya tampil sekali di ringkasan, tanpa hitungan 0 pegawai', () => {
    for (const [mulai, kalimat] of [['2026-12-10', MULAI], [null, BELUM_ADA]]) {
      const { teks, pohon } = tampil(rekap({ presensi_mulai: mulai }));
      assert.equal(cariNama(pohon, 'RingkasanPegawai').props.keterangan, kalimat);
      assert.equal(kali(teks, kalimat), 0, 'daftar tidak mengulang kalimat ringkasan');
      assert.doesNotMatch(teks, /dari 0 pegawai|Belum ada pegawai aktif/);
    }
    const { teks } = tampil(rekap({ presensi_mulai: '2026-12-10' }));
    assert.ok(teks.includes('Tidak ada catatan presensi untuk tanggal ini.'));
  });

  it('ringkasan berangka: kalimat pindah ke daftar, tetap sekali', () => {
    const { teks, pohon } = tampil(rekap({ presensi_mulai: '2026-12-10', ringkasan: { ...KOSONG, total: 3, HADIR: 2 } }));
    assert.equal(cariNama(pohon, 'RingkasanPegawai').props.keterangan, null);
    assert.equal(kali(teks, MULAI), 1);
  });

  it('server lama dan tanggal yang sudah dihitung: kalimat lama', () => {
    for (const ekstra of [{}, { presensi_mulai: '2026-01-05' }]) {
      const { teks, pohon } = tampil(rekap(ekstra));
      assert.match(teks, /Belum ada pegawai aktif untuk tanggal ini\./);
      assert.match(teks, /0 dari 0 pegawai/);
      assert.equal(cariNama(pohon, 'RingkasanPegawai').props.keterangan, null);
    }
  });

  it('sakelar mati didahulukan: panel galat fitur mati, tanpa kalimat mulai', () => {
    const s = pasang(m.kepala.default, { isError: true, error: galatMati(), data: rekap({ presensi_mulai: null }) });
    const pohon = s.pohon();
    assert.ok(cariNama(pohon, 'PanelGalat'));
    assert.ok(!teksPohon(pohon).includes(BELUM_ADA));
    s.layar.bongkar();
  });
});

describe('riwayat', () => {
  const layarDialog = (data) => {
    const s = pasang(m.dialog.default, { data }, {
      buka: true, userId: 7, pegawai: { pegawai_id: 7, nama: 'Ayu' }, zona: 'Asia/Jakarta', onTutup: () => {}, onKoreksi: () => {},
    });
    const teks = teksPohon(s.pohon());
    s.layar.bongkar();
    return teks;
  };

  it('dialog kepala: kosong menjelaskan alasannya; server lama tidak berubah', () => {
    assert.ok(layarDialog({ daftar: [], presensi_mulai: null }).includes(BELUM_ADA));
    assert.match(layarDialog({ daftar: [], presensi_mulai: '2999-01-01' }), /baru dicatat mulai 1 Jan 2999\./);
    assert.match(layarDialog({ daftar: [] }), /Tidak ada catatan pada rentang ini\./);
  });

  it('dialog kepala: rentang sebagian sebelum mulai memberi keterangan di atas baris', () => {
    assert.match(layarDialog({ daftar: [baris('2999-01-01', 'HADIR')], presensi_mulai: '2999-01-01' }), /baru dicatat mulai 1 Jan 2999\./);
    assert.doesNotMatch(layarDialog({ daftar: [baris('2026-12-01', 'HADIR')] }), /baru dicatat/);
  });

  const layarSendiri = (data, bulan) => {
    const s = pasang(m.riwayat.default, { data });
    cariNama(s.pohon(), 'PemilihBulan').props.onUbah(bulan);
    const pohon = s.pohon();
    s.layar.bongkar();
    return pohon;
  };

  it('riwayat sendiri: kosong menjelaskan alasannya; server lama tidak berubah', () => {
    assert.ok(teksPohon(layarSendiri({ daftar: [], presensi_mulai: null }, '2026-11')).includes(BELUM_ADA));
    assert.ok(teksPohon(layarSendiri({ daftar: [], presensi_mulai: '2026-12-10' }, '2026-11')).includes(MULAI));
    assert.match(teksPohon(layarSendiri({ daftar: [] }, '2026-11')), /Belum ada catatan presensi pada bulan ini\./);
  });

  it('riwayat sendiri: bulan awal memberi keterangan di kepala layar', () => {
    const catatan = (data) => cariSemua(layarSendiri(data, '2026-12'), (el, n) => n === 'CatatanPemantauan' && el.props.teks === MULAI);
    assert.equal(catatan({ daftar: [baris('2026-12-10', 'HADIR')], presensi_mulai: '2026-12-10' }).length, 1);
    assert.equal(catatan({ daftar: [baris('2026-12-10', 'HADIR')] }).length, 0);
  });
});

describe('Perlu perhatian: jendela terlambat sebagian sebelum mulai', () => {
  const tampil = (ekstra) => {
    const s = pasang(m.perhatian.default, { data: { dari: '2026-12-05', hari: 14, daftar: [], ...ekstra } }, {
      userId: 7, daftar: [], tanggal: '2026-12-18', hariIni: '2026-12-18', onBuka: () => {},
    });
    const teks = teksPohon(s.pohon());
    s.layar.bongkar();
    return teks;
  };

  it('memberi keterangan hanya bila jendela mulai lebih awal dari presensi pertama', () => {
    assert.ok(tampil({ presensi_mulai: '2026-12-10' }).includes(MULAI));
    assert.ok(!tampil({ presensi_mulai: '2026-12-01' }).includes('baru dicatat'));
    assert.ok(!tampil({}).includes('baru dicatat'));
  });
});

describe('kartu kalender guru', () => {
  const teksSemua = (el) => teksPohon(el);
  const halaman = (props) => {
    const pohon = m.kartuRiwayat.IsiRiwayat({
      bulan: '2026-12', daftar: [], hariIni: '2026-12-11', zona: 'Asia/Jakarta', onPilih: () => {}, jabatan: 'kepala sekolah', ...props,
    });
    const cacah = cariSemua(pohon, (el) => el.props.className === 'ps-cn')[0];
    return { teks: teksSemua(pohon), cacah: teksPohon(cacah) };
  };
  const dasbor = (data) => {
    const s = pasang(m.kartuDasbor.default, {}, {
      presensi: {
        hariIni: {}, data: { tanggal: '2026-12-11', keadaan: 'BISA_MASUK' }, zona: 'Asia/Jakarta', fase: null, hasil: null, tanpaLokasi: null,
        sisaDetik: 0, terkunci: false, tekan: () => {}, riwayat: { isPending: false, isError: false, data },
      },
      onRiwayat: () => {},
    });
    const kalender = cariNama(s.pohon(), 'Kalender');
    const pohon = kalender.type(kalender.props);
    s.layar.bongkar();
    return { teks: teksSemua(pohon), legenda: teksPohon(cariSemua(pohon, (el) => el.props.className === 'gr-lg2')[0]) };
  };

  it('halaman Presensi: belum pernah ada: cacah "-", tanpa "0 dari 0 hari"', () => {
    const h = halaman({ presensiMulai: null });
    assert.ok(h.teks.includes(BELUM_ADA));
    assert.doesNotMatch(h.teks, /hari sekolah hadir/);
    assert.equal(h.cacah, '-Hadir-Terlambat-Izin-Sakit-Belum presensi');
  });

  it('halaman Presensi: server lama dengan baris tetap berangka', () => {
    const h = halaman({ daftar: [baris('2026-12-10', 'HADIR')] });
    assert.match(h.teks, /hari sekolah hadir/);
    assert.doesNotMatch(h.cacah, /-/);
  });

  it('dasbor: belum pernah ada: cacah "-" dan alasannya; server lama dengan baris tetap berangka', () => {
    const baru = dasbor({ daftar: [], presensi_mulai: null });
    assert.ok(baru.teks.includes(BELUM_ADA));
    assert.doesNotMatch(baru.teks, /hari sekolah hadir/);
    assert.equal(baru.legenda, '-Hadir-Terlambat-Izin-Sakit');
    const lama = dasbor({ daftar: [baris('2026-12-10', 'HADIR')] });
    assert.match(lama.teks, /hari sekolah hadir/);
    assert.equal(lama.legenda, '1Hadir0Terlambat0Izin0Sakit');
  });
});
