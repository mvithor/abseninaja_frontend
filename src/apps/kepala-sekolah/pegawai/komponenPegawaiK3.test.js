// Komponen Kehadiran Pegawai dan kartu pegawai Ringkasan (K3-D), dirender dangkal dengan QueryClient dan klien HTTP tiruan
// SUNGGUHAN (bukan stub useQuery statis), sehingga 403, galat, 429, dan 503 diuji lewat jalur kueri yang sama dengan layar.
// Data contoh hanya di berkas uji ini.
import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';

let m;
before(async () => {
  m = await muatModulUji(
    {
      perhatian: 'src/apps/kepala-sekolah/pegawai/PerluPerhatianPegawai.jsx',
      tabel: 'src/apps/kepala-sekolah/pegawai/TabelPegawai.jsx',
      angka: 'src/apps/kepala-sekolah/ringkasan/AngkaUtama.jsx',
      tenggat: 'src/apps/presensi-pegawai/tenggatPresensi.js',
    },
    { tiruan: { '(^|/)axiosInstance(\\.js)?$': 'export default { get: (...a) => globalThis.__klien.get(...a) };' } },
  );
});
const bersihTenggat = () => m.tenggat.penyimpanTenggatPresensi.bersihkan();
after(bersihTenggat);
beforeEach(bersihTenggat);

const galatHttp = (status, data, headers) => Object.assign(new Error(`HTTP ${status}`), { response: { status, data, headers } });
const giliran = () => new Promise((r) => { setTimeout(r, 0); });
const tunggu = async (klien) => {
  for (let i = 0; i < 10_000 && klien.isFetching() > 0; i += 1) await giliran();
  for (let i = 0; i < 5; i += 1) await giliran();
};

/** `jawab(jalur)` mengembalikan badan atau melempar galat. Semua permintaan tercatat di `panggilan`. */
function pasang(komponen, props, jawab = () => ({})) {
  const panggilan = [];
  globalThis.__klien = {
    get: async (jalur, opsi) => {
      panggilan.push({ jalur, params: opsi?.params });
      const isi = await jawab(jalur);
      if (isi instanceof Error) throw isi;
      return { data: isi };
    },
  };
  const klien = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
  const pengamat = new Map();
  const opsiAsli = [];
  const navigasi = [];
  globalThis.__uji = {
    queryClient: klien,
    state: { user: { userId: 7 } },
    navigate: (...a) => navigasi.push(a),
    useQuery: (opsi) => {
      opsiAsli.push(opsi);
      const kunci = JSON.stringify(opsi.queryKey);
      const baru = { ...opsi, retry: false };
      if (!pengamat.has(kunci)) { const p = new QueryObserver(klien, baru); p.subscribe(() => {}); pengamat.set(kunci, p); } else pengamat.get(kunci).setOptions(baru);
      return pengamat.get(kunci).getCurrentResult();
    },
  };
  const layar = renderDangkal(komponen, props);
  return {
    klien, panggilan, navigasi, opsiAsli, layar,
    render: (p) => layar.render(p),
    bongkar: () => { layar.bongkar(); pengamat.forEach((p) => p.destroy()); klien.clear(); },
  };
}

const REKAP = [
  { pegawai_id: 1, nama: 'Zaki', status: 'BELUM_PRESENSI' },
  { pegawai_id: 2, nama: 'Mira', status: 'HADIR' },
  { pegawai_id: 3, nama: 'Ahmad', status: 'TERLAMBAT' },
];
const TERLAMBAT = {
  hari: 14,
  daftar: [
    { pegawai_id: 2, nama: 'Mira', jabatan: 'Guru Matematika', kali_terlambat: 6 },
    { pegawai_id: 3, nama: 'Ahmad', kali_terlambat: 3 },
    { pegawai_id: 9, nama: 'Tidak Ada Di Rekap', jabatan: 'Petugas Kantin', kali_terlambat: 4 },
  ],
};
const HARI_INI = '2027-01-25';
const props = (ubah = {}) => ({ userId: 7, daftar: REKAP, tanggal: HARI_INI, hariIni: HARI_INI, onBuka: () => {}, ...ubah });
const namaBaris = (pohon) => cariSemua(pohon, (el) => el.props.className === 'nm').map(teksPohon);
const tombolUlang = (pohon) => cariSemua(pohon, (el) => el.type === 'button' && /^Coba lagi/.test(teksPohon(el)))[0];

describe('PerluPerhatianPegawai', () => {
  it('belum presensi lalu terlambat berulang, tanpa tombol Ingatkan; satu bacaan terlambat 14 hari untuk seluruh daftar', async () => {
    const s = pasang(m.perhatian.default, props(), () => TERLAMBAT);
    await tunggu(s.klien);
    const pohon = s.render();
    assert.equal(s.panggilan.length, 1);
    assert.deepEqual(s.panggilan[0].params, { hari: 14 });
    assert.match(teksPohon(pohon), /Belum presensi hari ini, atau terlambat berulang\./);
    assert.deepEqual(namaBaris(pohon), [
      'ZakiBelum presensi', 'MiraTerlambat 6 kali dalam 14 hari', 'Tidak Ada Di RekapTerlambat 4 kali dalam 14 hari', 'AhmadTerlambat 3 kali dalam 14 hari',
    ]);
    assert.equal(cariSemua(pohon, (el) => el.type === 'button' && /Ingatkan/.test(teksPohon(el))).length, 0);
    s.bongkar();
  });

  it('klik baris membuka riwayat; pegawai terlambat di luar rekap tanggal itu juga bisa dibuka (id, nama, jabatan)', async () => {
    const dibuka = [];
    const s = pasang(m.perhatian.default, props({ onBuka: (b) => dibuka.push(b) }), () => TERLAMBAT);
    await tunggu(s.klien);
    const tombol = cariSemua(s.render(), (el) => el.type === 'button');
    assert.equal(tombol.length, 4);
    tombol.find((t) => /Mira/.test(teksPohon(t))).props.onClick({ currentTarget: null });
    tombol.find((t) => /Tidak Ada Di Rekap/.test(teksPohon(t))).props.onClick({ currentTarget: null });
    assert.equal(dibuka[0].nama, 'Mira');
    assert.deepEqual(dibuka[1], { pegawai_id: 9, nama: 'Tidak Ada Di Rekap', jabatan: 'Petugas Kantin' });
    s.bongkar();
  });

  it('bacaan terlambat GAGAL (500): belum presensi tetap tampil, butir terlambat dinyatakan tidak tersedia dengan Coba lagi', async () => {
    const s = pasang(m.perhatian.default, props(), () => galatHttp(500, {}));
    await tunggu(s.klien);
    const pohon = s.render();
    assert.deepEqual(namaBaris(pohon), ['ZakiBelum presensi']);
    assert.match(teksPohon(pohon), /Terlambat berulang belum dapat dimuat\./);
    assert.ok(tombolUlang(pohon));
    assert.doesNotMatch(teksPohon(pohon), /Tidak ada yang perlu perhatian/);
    s.bongkar();
  });

  it('bacaan terlambat gagal dan tidak ada yang belum presensi: TIDAK ada centang hijau "Tidak ada yang perlu perhatian"', async () => {
    for (const status of [429, 500, 503]) {
      bersihTenggat();
      const s = pasang(m.perhatian.default, props({ daftar: [REKAP[1]] }), () => galatHttp(status, {}));
      await tunggu(s.klien);
      const pohon = s.render();
      assert.doesNotMatch(teksPohon(pohon), /Tidak ada yang perlu perhatian/, String(status));
      assert.match(teksPohon(pohon), /Terlambat berulang belum dapat dimuat\./, String(status));
      s.bongkar();
    }
  });

  it('sukses tanpa satu pun butir: keadaan kosong hijau tetap tampil', async () => {
    const s = pasang(m.perhatian.default, props({ daftar: [REKAP[1]] }), () => ({ hari: 14, daftar: [] }));
    await tunggu(s.klien);
    const pohon = s.render();
    assert.match(teksPohon(pohon), /Tidak ada yang perlu perhatian/);
    assert.equal(tombolUlang(pohon), undefined);
    s.bongkar();
  });

  it('Coba lagi mengirim satu permintaan baru; terkunci selama tenggat Retry-After', async () => {
    let jawaban = galatHttp(500, {});
    const s = pasang(m.perhatian.default, props(), () => jawaban);
    await tunggu(s.klien);
    assert.equal(s.panggilan.length, 1);
    jawaban = TERLAMBAT;
    tombolUlang(s.render()).props.onClick({ stopPropagation: () => {} });
    await tunggu(s.klien);
    assert.equal(s.panggilan.length, 2);
    assert.match(teksPohon(s.render()), /Mira/);
    s.bongkar();

    // 429 dengan Retry-After: tombol mati selama tenggat, tidak ada permintaan ulang otomatis.
    const t = pasang(m.perhatian.default, props(), () => galatHttp(429, { kode: 'BATAS_LAJU_PRESENSI' }, { 'retry-after': '30' }));
    await tunggu(t.klien);
    const pohon = t.render();
    assert.equal(tombolUlang(pohon).props.disabled, true);
    assert.equal(t.panggilan.length, 1);
    t.bongkar();
  });

  it('403 (kepala dicabut): cache privat dibuang dan diarahkan ke halaman terlarang, bukan ditelan', async () => {
    const s = pasang(m.perhatian.default, props(), () => galatHttp(403, { kode: 'AKSES_DITOLAK', msg: 'Akses ditolak' }));
    s.klien.setQueryData(['kepala-sekolah', 7, 'ringkasan'], { data: 'nama-murid' });
    s.klien.setQueryData(['kehadiran-pegawai', 7, 'rekap', HARI_INI], { daftar: ['nama-pegawai'] });
    await tunggu(s.klien);
    s.render();
    assert.deepEqual(s.navigasi.at(-1), ['/forbidden', { replace: true }]);
    assert.equal(s.klien.getQueryData(['kepala-sekolah', 7, 'ringkasan']), undefined);
    assert.equal(s.klien.getQueryData(['kehadiran-pegawai', 7, 'rekap', HARI_INI]), undefined);
    s.bongkar();
  });

  it('403 sakelar fitur presensi mati bukan pencabutan: tidak dialihkan', async () => {
    const s = pasang(m.perhatian.default, props(), () => galatHttp(403, { kode: 'FITUR_TIDAK_AKTIF', fitur: 'presensi_pegawai' }));
    await tunggu(s.klien);
    s.render();
    assert.equal(s.navigasi.length, 0);
    s.bongkar();
  });

  it('cache terlambat tidak dibuang saat komponen dilepas (ganti tanggal tidak mengambil ulang); pembersihan ada di layar', async () => {
    const s = pasang(m.perhatian.default, props(), () => TERLAMBAT);
    await tunggu(s.klien);
    s.render();
    assert.ok(s.opsiAsli.length > 0);
    for (const o of s.opsiAsli) assert.notEqual(o.gcTime, 0);
    assert.equal(s.opsiAsli[0].refetchOnWindowFocus, false);
    s.layar.bongkar();
    assert.ok(s.klien.getQueryData(['kehadiran-pegawai', 7, 'terlambat', 14]));
    // Dipasang lagi (tanggal lain): memakai cache, tidak ada permintaan baru.
    const lagi = s.panggilan.length;
    s.render(props({ tanggal: '2027-01-20' }));
    await tunggu(s.klien);
    assert.equal(s.panggilan.length, lagi);
    s.bongkar();
  });

  it('subjudul jujur: hari ini memakai kalimat rancangan; tanggal lampau menyatakan jendela 14 hari terakhir sampai hari ini', async () => {
    const hariIni = pasang(m.perhatian.default, props(), () => TERLAMBAT);
    await tunggu(hariIni.klien);
    assert.match(teksPohon(hariIni.render()), /Belum presensi hari ini, atau terlambat berulang\./);
    hariIni.bongkar();
    const lampau = pasang(m.perhatian.default, props({ tanggal: '2027-01-20' }), () => TERLAMBAT);
    await tunggu(lampau.klien);
    const teks = teksPohon(lampau.render());
    assert.match(teks, /Belum presensi pada tanggal ini\./);
    assert.match(teks, /Terlambat berulang selalu menghitung 14 hari terakhir sampai hari ini\./);
    assert.doesNotMatch(teks, /Belum presensi hari ini/);
    lampau.bongkar();
  });

  it('tidak ada yang perlu perhatian tidak tampil bila ada butir; lebih dari empat: "Dan n pegawai lain."', async () => {
    const banyak = Array.from({ length: 6 }, (_, i) => ({ pegawai_id: 100 + i, nama: `P${i}`, status: 'BELUM_PRESENSI' }));
    const r = pasang(m.perhatian.default, props({ daftar: banyak }), () => ({ hari: 14, daftar: [] }));
    await tunggu(r.klien);
    assert.equal(namaBaris(r.render()).length, 4);
    assert.match(teksPohon(r.render()), /Dan 2 pegawai lain\./);
    r.bongkar();
  });
});

describe('TabelPegawai: jabatan di bawah nama', () => {
  it('jabatan dari server; tanpa jabatan memakai kategori', () => {
    const kecilDari = (baris) => {
      const s = pasang(m.tabel.Baris, { zona: 'Asia/Jakarta', onRiwayat: () => {}, onKoreksi: () => {}, baris });
      const hasil = cariSemua(s.render(), (el) => el.type === 'small').map(teksPohon)[0];
      s.bongkar();
      return hasil;
    };
    assert.equal(kecilDari({ pegawai_id: 1, nama: 'Mira', jabatan: 'Guru Matematika', kategori: 'Guru', status: 'HADIR' }), 'Guru Matematika');
    assert.equal(kecilDari({ pegawai_id: 2, nama: 'Eko', jabatan: null, kategori: 'Staf', status: 'HADIR' }), 'Staf');
  });
});

describe('kartu Guru dan pegawai pada Ringkasan: garis 7 hari', () => {
  const blok = (w, h, t = 0, b = 0) => ({ wajib: w, hadir: h, terlambat: t, izin: 0, sakit: 0, belum_tercatat: b });
  const TREN = {
    titik: [
      { tanggal: '2027-01-23', libur: false, guru: blok(4, 4), staf: blok(1, 1) },
      { tanggal: '2027-01-24', libur: false, guru: blok(4, 3, 0, 1), staf: blok(1, 1) },
      null,
    ],
  };
  const propsIsi = { userId: 7, tanggal: HARI_INI, data: { hadir: 4, total: 5, persen: 80 } };

  it('AngkaUtama menyerahkan isi kartu pegawai ke IsiPegawai dengan data dan pengguna', () => {
    const s = pasang(m.angka.default, {
      murid: null, tanggal: HARI_INI, meta: {}, memuat: { murid: false, pegawai: false }, izin: null, bk: null,
      pegawai: { data: propsIsi.data, galat: '', onUlang: () => {} }, userId: 7,
    });
    const isi = cariNama(s.render(), 'IsiPegawai');
    assert.deepEqual([isi.props.userId, isi.props.tanggal, isi.props.data.persen], [7, HARI_INI, 80]);
    s.bongkar();
  });

  it('IsiPegawai: angka, selisih, orang, dan garis; titik tren null tidak merusak; satu bacaan tren 7 hari', async () => {
    const s = pasang(m.angka.IsiPegawai, propsIsi, () => TREN);
    await tunggu(s.klien);
    const pohon = s.render();
    assert.equal(s.panggilan.length, 1);
    assert.deepEqual(s.panggilan[0].params, { hari: 7 });
    assert.match(teksPohon(pohon), /80%/);
    assert.match(teksPohon(pohon), /4 dari 5 orang/);
    assert.deepEqual(cariNama(pohon, 'GarisMini').props.nilai, [100, 80, 80]);
    assert.equal(cariNama(pohon, 'Selisih').props.garis.selisih, 0);
    s.bongkar();
  });

  it('IsiPegawai: tren gagal: angka tetap tampil tanpa garis dan tanpa selisih', async () => {
    for (const status of [429, 500, 503]) {
      bersihTenggat();
      const s = pasang(m.angka.IsiPegawai, propsIsi, () => galatHttp(status, {}));
      await tunggu(s.klien);
      const pohon = s.render();
      assert.match(teksPohon(pohon), /80%/);
      assert.equal(cariSemua(pohon, (_el, n) => n === 'GarisMini').length, 0, String(status));
      assert.equal(cariSemua(pohon, (_el, n) => n === 'Selisih').length, 0, String(status));
      s.bongkar();
    }
  });

  it('IsiPegawai: 403 (kepala dicabut) membuang cache privat dan mengarahkan ke halaman terlarang', async () => {
    const s = pasang(m.angka.IsiPegawai, propsIsi, () => galatHttp(403, { kode: 'AKSES_DITOLAK' }));
    s.klien.setQueryData(['kepala-sekolah', 7, 'ringkasan'], { data: 'x' });
    await tunggu(s.klien);
    s.render();
    assert.deepEqual(s.navigasi.at(-1), ['/forbidden', { replace: true }]);
    assert.equal(s.klien.getQueryData(['kepala-sekolah', 7, 'ringkasan']), undefined);
    s.bongkar();
  });

  it('IsiPegawai: cache tren tidak dibuang saat dilepas dan tidak refetch saat fokus kembali', async () => {
    const s = pasang(m.angka.IsiPegawai, propsIsi, () => TREN);
    await tunggu(s.klien);
    s.render();
    for (const o of s.opsiAsli) assert.notEqual(o.gcTime, 0);
    assert.equal(s.opsiAsli[0].refetchOnWindowFocus, false);
    s.bongkar();
  });
});
