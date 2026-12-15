// Komponen Kehadiran Pegawai dan kartu pegawai Ringkasan (K3-D), dirender dangkal. Data contoh hanya di berkas uji ini.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';

let m;
before(async () => {
  m = await muatModulUji(
    {
      perhatian: 'src/apps/kepala-sekolah/pegawai/PerluPerhatianPegawai.jsx',
      tabel: 'src/apps/kepala-sekolah/pegawai/TabelPegawai.jsx',
      angka: 'src/apps/kepala-sekolah/ringkasan/AngkaUtama.jsx',
    },
    { tiruan: { '(^|/)axiosInstance(\\.js)?$': 'export default {};' } },
  );
});

const pasang = (komponen, props, jawabKueri) => {
  const dipanggil = [];
  globalThis.__uji = {
    state: { user: { userId: 7 } },
    navigate: () => {},
    useQuery: (opsi) => { dipanggil.push(opsi); return { isError: false, isPending: false, ...jawabKueri }; },
  };
  const layar = renderDangkal(komponen, props);
  return { layar, dipanggil };
};

const REKAP = [
  { pegawai_id: 1, nama: 'Zaki', status: 'BELUM_PRESENSI' },
  { pegawai_id: 2, nama: 'Mira', status: 'HADIR' },
  { pegawai_id: 3, nama: 'Ahmad', status: 'TERLAMBAT' },
];
const TERLAMBAT = {
  hari: 14,
  daftar: [
    { pegawai_id: 2, nama: 'Mira', kali_terlambat: 6 },
    { pegawai_id: 3, nama: 'Ahmad', kali_terlambat: 3 },
    { pegawai_id: 9, nama: 'Tidak Ada Di Rekap', kali_terlambat: 4 },
  ],
};

describe('PerluPerhatianPegawai', () => {
  it('belum presensi lalu terlambat berulang, tanpa tombol Ingatkan; satu bacaan terlambat 14 hari untuk seluruh daftar', () => {
    const dibuka = [];
    const { layar, dipanggil } = pasang(m.perhatian.default, { userId: 7, daftar: REKAP, onBuka: (b) => dibuka.push(b.nama) }, { data: TERLAMBAT });
    const pohon = layar.render();
    assert.equal(new Set(dipanggil.map((o) => JSON.stringify(o.queryKey))).size, 1);
    assert.deepEqual(dipanggil[0].queryKey, ['kehadiran-pegawai', 7, 'terlambat', 14]);
    assert.match(teksPohon(pohon), /Belum presensi hari ini, atau terlambat berulang\./);
    const baris = cariSemua(pohon, (el) => el.props.className === 'nm').map(teksPohon);
    assert.deepEqual(baris, [
      'ZakiBelum presensi', 'MiraTerlambat 6 kali dalam 14 hari', 'Tidak Ada Di RekapTerlambat 4 kali dalam 14 hari', 'AhmadTerlambat 3 kali dalam 14 hari',
    ]);
    assert.equal(cariSemua(pohon, (el) => el.type === 'button' && /Ingatkan/.test(teksPohon(el))).length, 0);
    layar.bongkar();
  });

  it('klik baris membuka riwayat pegawai itu; pegawai di luar rekap tidak punya tombol', () => {
    const dibuka = [];
    const { layar } = pasang(m.perhatian.default, { userId: 7, daftar: REKAP, onBuka: (b) => dibuka.push(b.nama) }, { data: TERLAMBAT });
    const tombol = cariSemua(layar.render(), (el) => el.type === 'button');
    assert.equal(tombol.length, 3);
    tombol.find((t) => /Mira/.test(teksPohon(t))).props.onClick({ currentTarget: null });
    assert.deepEqual(dibuka, ['Mira']);
    layar.bongkar();
  });

  it('bacaan terlambat gagal atau belum ada: tetap tampil belum presensi tanpa galat', () => {
    const { layar } = pasang(m.perhatian.default, { userId: 7, daftar: REKAP, onBuka: () => {} }, { isError: true, data: undefined });
    const baris = cariSemua(layar.render(), (el) => el.props.className === 'nm').map(teksPohon);
    assert.deepEqual(baris, ['ZakiBelum presensi']);
    layar.bongkar();
  });

  it('tidak ada yang perlu perhatian: keadaan kosong; lebih dari empat: "Dan n pegawai lain."', () => {
    const kosong = pasang(m.perhatian.default, { userId: 7, daftar: [REKAP[1]], onBuka: () => {} }, { data: { hari: 14, daftar: [] } });
    assert.match(teksPohon(kosong.layar.render()), /Tidak ada yang perlu perhatian/);
    kosong.layar.bongkar();
    const banyak = Array.from({ length: 6 }, (_, i) => ({ pegawai_id: 100 + i, nama: `P${i}`, status: 'BELUM_PRESENSI' }));
    const r = pasang(m.perhatian.default, { userId: 7, daftar: banyak, onBuka: () => {} }, { data: { hari: 14, daftar: [] } });
    assert.equal(cariSemua(r.layar.render(), (el) => el.type === 'li').length, 4);
    assert.match(teksPohon(r.layar.render()), /Dan 2 pegawai lain\./);
    r.layar.bongkar();
  });
});

describe('TabelPegawai: jabatan di bawah nama', () => {
  it('jabatan dari server; tanpa jabatan memakai kategori', () => {
    const kecilDari = (baris) => {
      const { layar } = pasang(m.tabel.Baris, { zona: 'Asia/Jakarta', onRiwayat: () => {}, onKoreksi: () => {}, baris }, {});
      const hasil = cariSemua(layar.render(), (el) => el.type === 'small').map(teksPohon)[0];
      layar.bongkar();
      return hasil;
    };
    assert.equal(kecilDari({ pegawai_id: 1, nama: 'Mira', jabatan: 'Guru Matematika', kategori: 'Guru', status: 'HADIR' }), 'Guru Matematika');
    assert.equal(kecilDari({ pegawai_id: 2, nama: 'Eko', jabatan: null, kategori: 'Staf', status: 'HADIR' }), 'Staf');
  });
});

describe('kartu Guru dan pegawai pada Ringkasan: garis 7 hari', () => {
  const TREN = {
    titik: [
      { tanggal: '2027-01-23', libur: false, guru: { wajib: 4, hadir: 4, terlambat: 0, belum_tercatat: 0 }, staf: { wajib: 1, hadir: 1, terlambat: 0, belum_tercatat: 0 } },
      { tanggal: '2027-01-24', libur: false, guru: { wajib: 4, hadir: 3, terlambat: 0, belum_tercatat: 1 }, staf: { wajib: 1, hadir: 1, terlambat: 0, belum_tercatat: 0 } },
    ],
  };

  it('AngkaUtama menyerahkan isi kartu pegawai ke IsiPegawai dengan data dan pengguna', () => {
    const { layar } = pasang(m.angka.default, {
      murid: null, tanggal: '2027-01-25', meta: {}, memuat: { murid: false, pegawai: false }, izin: null, bk: null,
      pegawai: { data: { hadir: 4, total: 5, persen: 80 }, galat: '', onUlang: () => {} }, userId: 7,
    }, {});
    const isi = cariNama(layar.render(), 'IsiPegawai');
    assert.deepEqual([isi.props.userId, isi.props.tanggal, isi.props.data.persen], [7, '2027-01-25', 80]);
    layar.bongkar();
  });

  it('IsiPegawai: angka, selisih dari hari tercatat sebelumnya, keterangan orang, dan garis; satu bacaan tren 7 hari', () => {
    const { layar, dipanggil } = pasang(m.angka.IsiPegawai, { userId: 7, tanggal: '2027-01-25', data: { hadir: 4, total: 5, persen: 80 } }, { data: TREN });
    const pohon = layar.render();
    assert.equal(new Set(dipanggil.map((o) => JSON.stringify(o.queryKey))).size, 1);
    assert.deepEqual(dipanggil[0].queryKey, ['kehadiran-pegawai', 7, 'tren', 7]);
    assert.match(teksPohon(pohon), /80%/);
    assert.match(teksPohon(pohon), /4 dari 5 orang/);
    const garis = cariNama(pohon, 'GarisMini');
    assert.deepEqual(garis.props.nilai, [100, 80, 80]);
    assert.equal(cariNama(pohon, 'Selisih').props.garis.selisih, 0);
    layar.bongkar();
  });

  it('IsiPegawai: tren gagal atau belum ada: angka tetap tampil tanpa garis dan tanpa selisih', () => {
    const { layar } = pasang(m.angka.IsiPegawai, { userId: 7, tanggal: '2027-01-25', data: { hadir: 4, total: 5, persen: 80 } }, { isError: true, data: undefined });
    const pohon = layar.render();
    assert.match(teksPohon(pohon), /80%/);
    assert.equal(cariSemua(pohon, (_el, n) => n === 'GarisMini').length, 0);
    assert.equal(cariSemua(pohon, (_el, n) => n === 'Selisih').length, 0);
    layar.bongkar();
  });
});
