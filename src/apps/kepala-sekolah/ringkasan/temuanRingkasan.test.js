// Temuan tinjauan atas Ringkasan: keterangan beruntun, tautan pegawai, hari libur pegawai, hari tanpa data, grafik
// tanpa angka, rumus CSV, dan batang bernilai nol.
import { readFileSync } from 'node:fs';
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, namaElemen, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';
import { URL_KEPSEK } from '../aturanKepalaSekolah.js';
import { csvRingkasan, pegawaiHariIni, susunBatang, susunKelasAlpa } from './aturanRingkasan.js';

const AKAR = 'src/apps/kepala-sekolah/ringkasan';
let m;
before(async () => {
  m = await muatModulUji({
    perhatian: `${AKAR}/KartuPerhatian.jsx`,
    angka: `${AKAR}/AngkaUtama.jsx`,
    kelas: `${AKAR}/KartuKelas.jsx`,
    tren: `${AKAR}/KartuTren.jsx`,
    grafik: `${AKAR}/GrafikBatang.jsx`,
  });
});

// Menjalankan juga komponen lokal (bukan tiruan MUI atau pustaka), supaya teksnya terbaca.
const bentang = (n) => {
  if (Array.isArray(n)) return n.map(bentang);
  if (!n?.$$typeof) return n;
  if (typeof n.type === 'function' && !globalThis.__ujiKomponen?.has(namaElemen(n)) && !['Kartu', 'Link'].includes(namaElemen(n))) {
    return bentang(renderDangkal(n.type, n.props).render());
  }
  return { ...n, props: Object.fromEntries(Object.entries(n.props).map(([k, v]) => [k, bentang(v)])) };
};
const gambar = (komponen, props) => {
  globalThis.__uji = { navigate: () => {}, state: { user: {} } };
  return bentang(renderDangkal(komponen, props).render());
};
const semua = (pohon, jenis) => cariSemua(pohon, (el) => el.type === jenis);

describe('1. daftar absen beruntun menyebut jumlah hari', () => {
  it('memakai keteranganJumlah dari aturan daftar', () => {
    const murid = { baris: [{ siswaId: 1, nama: 'Bayu', kelas: 'XI RPL 2', keteranganJumlah: '4 hari beruntun' }] };
    const pohon = gambar(m.perhatian.default, { terbuka: true, onBuka: () => {}, murid, jabatan: 'Kepala sekolah' });
    assert.ok(semua(pohon, 'small').some((el) => teksPohon(el) === 'XI RPL 2 · 4 hari beruntun'));
  });
});

describe('6. daftar bernama di Ringkasan', () => {
  it('dibuang begitu tidak diamati (gcTime 0) dan kuncinya berganti saat butirnya ditutup', () => {
    const halaman = readFileSync(new URL('../../../views/dashboard/KepalaSekolah.jsx', import.meta.url), 'utf8');
    assert.match(halaman, /'perlu-perhatian', bukaMurid \? 'ringkasan' : 'ringkasan-tutup'\],[\s\S]{0,220}gcTime: 0,/);
  });
});

describe('2 dan 3. kartu guru dan pegawai', () => {
  it('tautannya ke halaman Kehadiran Pegawai', () => {
    assert.equal(URL_KEPSEK.pegawai, '/dashboard/kepala-sekolah/kehadiran-pegawai');
  });

  it('hari libur: "Hari libur" tanpa angka, juga di CSV', () => {
    const libur = pegawaiHariIni({ total: 78, HADIR: 0, TERLAMBAT: 0, IZIN: 0, SAKIT: 0, BELUM_PRESENSI: 0, LIBUR: 78 });
    assert.deepEqual(libur, { libur: true });
    const csv = csvRingkasan({ sekolah: 'S', tanggal: '2027-01-24', pegawai: libur });
    assert.match(csv, /"Guru dan pegawai","Hari libur"/);
    assert.doesNotMatch(csv, /Guru dan pegawai hadir|Jumlah guru/);
    const pohon = gambar(m.angka.default, { pegawai: { data: libur, galat: '' }, meta: {}, memuat: {} });
    const teks = cariSemua(pohon, (el) => typeof el.type === 'string').map((el) => teksPohon(el));
    assert.ok(teks.includes('Hari libur'));
    assert.ok(!teks.some((t) => /dari .* orang|0%/.test(t)));
  });

  it('sebagian pegawai libur bukan hari libur', () => {
    assert.equal(pegawaiHariIni({ total: 10, HADIR: 6, LIBUR: 2 }).hadir, 6);
  });
});

describe('4. hari masuk tanpa data bukan nol', () => {
  const baris = (alpa) => [{ kunci: 1, kelas: 'X A', alpa, tercatat: alpa === null ? null : 30 }, { kunci: 2, kelas: 'X B', alpa, tercatat: alpa === null ? null : 30 }];
  const tampil = (alpa, ubah = {}) => {
    const pohon = gambar(m.kelas.default, { kelas: susunKelasAlpa(baris(alpa)), libur: false, ...ubah });
    return cariSemua(pohon, (el) => typeof el.type === 'string').map((el) => teksPohon(el)).join(' | ');
  };

  it('tanpa data: keterangan sendiri, tanpa "0 alpa" dan tanpa centang', () => {
    const teks = tampil(null, { tanpaData: true });
    assert.match(teks, /Belum ada data kehadiran hari ini/);
    assert.doesNotMatch(teks, /0 alpa|Tidak ada kelas yang perlu dipantau/);
  });

  it('sebagian tanpa data: tidak mengaku bersih', () => {
    const pohon = gambar(m.kelas.default, { kelas: susunKelasAlpa([{ kunci: 1, kelas: 'X A', alpa: 0, tercatat: 30 }, { kunci: 2, kelas: 'X B', alpa: null, tercatat: null }]), libur: false });
    const teks = cariSemua(pohon, (el) => typeof el.type === 'string').map((el) => teksPohon(el)).join(' | ');
    assert.match(teks, /1 kelas belum punya data/);
    assert.doesNotMatch(teks, /Tidak ada kelas yang perlu dipantau/);
  });

  it('data lengkap tanpa alpa tetap menyatakan tidak ada yang perlu dipantau', () => {
    assert.match(tampil(0), /Tidak ada kelas yang perlu dipantau/);
  });
});

describe('5. rentang tanpa angka tetap menampilkan grafik dan penandanya', () => {
  const titik = (i, libur) => ({ tanggal: `2027-01-${String(10 + i).padStart(2, '0')}`, label: `${10 + i} Jan 2027`, libur, tanpaData: !libur, hadir: null, sakit: null, izin: null, alpa: null, total: null });
  const kartu = (liburSemua) => gambar(m.tren.default, {
    hari: 7, onHari: () => {}, tren: susunBatang({ titik: Array.from({ length: 7 }, (_v, i) => titik(i, liburSemua || i < 3)) }),
  });

  it('semua libur dan campuran: grafik ada, dengan keterangan', () => {
    for (const [liburSemua, pesan] of [[true, /Libur selama 7 hari terakhir/], [false, /Belum ada data kehadiran pada 7 hari terakhir/]]) {
      const pohon = kartu(liburSemua);
      assert.equal(cariSemua(pohon, (el) => String(el.props.className ?? '').startsWith('kx-chw')).length, 1);
      assert.ok(semua(pohon, 'p').some((el) => pesan.test(teksPohon(el))));
    }
  });

  it('libur dan tanpa data dibedakan dengan pola dan bingkai, bukan hanya warna', () => {
    const kotak = semua(kartu(false), 'rect');
    assert.equal(kotak.filter((r) => r.props.fill === 'url(#kp-arsir)').length, 3);
    assert.equal(kotak.filter((r) => r.props.strokeDasharray).length, 4);
  });
});

describe('7. rumus CSV dan batang nol', () => {
  it('sel yang diawali spasi atau baris baru lalu tanda rumus tetap dinetralkan', () => {
    for (const nama of [' =1+1', '\n=1+1', '\r\n@x', '\t+2', '   -3']) {
      const csv = csvRingkasan({ sekolah: nama, tanggal: '2027-01-25' });
      assert.ok(csv.startsWith(`"Sekolah","'${nama}"`), JSON.stringify(nama));
    }
  });

  it('batang bernilai nol tidak melewati sumbu', () => {
    const batang = susunBatang({ titik: [
      { tanggal: '2027-01-19', libur: false, tanpaData: false, hadir: 1, sakit: 0, izin: 0, alpa: 0, total: 1 },
      { tanggal: '2027-01-20', libur: false, tanpaData: false, hadir: 1, sakit: 4, izin: 0, alpa: 0, total: 5 },
    ] }).batang;
    const pohon = gambar(m.grafik.default, { batang });
    const sumbu = Math.max(...semua(pohon, 'line').map((l) => l.props.y1));
    for (const jalur of semua(pohon, 'path')) {
      const tegak = [...jalur.props.d.matchAll(/V([\d.]+)/g)].map((c) => Number(c[1]));
      assert.ok(tegak.every((y) => y <= sumbu + 0.01), jalur.props.d);
    }
  });
});
