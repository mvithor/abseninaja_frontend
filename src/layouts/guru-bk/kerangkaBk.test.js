// Kerangka portal Guru BK: kapan dipakai, halaman mana yang berisi desain baru, menu dan angkanya, pencarian, dan memori
// "murid terakhir dilihat".
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import pilihKerangka from '../full/pilihKerangka.js';
import { pakaiIsiDesainBk, pakaiKerangkaBk } from '../../theme/admin/rute.js';
import { naikkanGenerasiSesi } from '../../utils/cacheSesi.js';
import { BATAS_MURID_TERAKHIR, catatMuridDilihat, lupakanMurid, muridTerakhir } from '../../apps/guru-bk/muridTerakhir.js';
import { opsiHitunganBk, susunHitunganBk } from './hitunganBk.js';
import { opsiSumberBk, susunHasilBk, teksCariKosong } from './pencarianBk.js';

const BK = '/dashboard/guru-bk';
const persona = (...kode) => kode.map((k) => ({ kode: k }));
const akun = (...kode) => ({ role: 'pegawai', daftarPersona: persona(...kode) });

describe('penentuan kerangka BK', () => {
  it('hanya untuk akun berportal Guru BK, di portalnya, termasuk huruf besar', () => {
    for (const jalur of [BK, `${BK}/`, `${BK}/jurnal/tambah`, `${BK}/murid/abc`, '/Dashboard/Guru-BK/Jadwal']) {
      assert.equal(pilihKerangka(jalur, akun('guru_bk')), 'bk', jalur);
      assert.equal(pilihKerangka(jalur, akun('koordinator_bk', 'guru_mapel')), 'bk', jalur);
      assert.equal(pilihKerangka(jalur, akun('guru_mapel')), null, jalur);
    }
    assert.equal(pakaiKerangkaBk(`${BK}-lain`, true), false);
  });

  it('peran lain milik akun yang sama tetap di kerangkanya', () => {
    const user = akun('guru_bk', 'guru_mapel', 'presensi_pegawai');
    assert.equal(pilihKerangka('/dashboard/guru-sekolah', user), 'guru');
    assert.equal(pilihKerangka('/dashboard/presensi-pegawai', user), 'guru');
    assert.equal(pilihKerangka('/dashboard/kepala-sekolah', akun('guru_bk', 'kepala_sekolah')), 'kepsek');
  });

  it('isi berdesain baru hanya halaman yang ada rancangannya', () => {
    for (const jalur of [
      BK, `${BK}/pemetaan-siswa`, `${BK}/perlu-perhatian`, `${BK}/pengaduan`, `${BK}/jadwal`, `${BK}/jurnal`, `${BK}/riwayat-siswa`, `${BK}/riwayat-siswa/abc`,
      `${BK}/tim-bk`, `${BK}/murid/abc`, `${BK}/pengaduan/7`, `${BK}/jurnal/tambah`, `${BK}/jurnal/edit/7`,
    ]) {
      assert.equal(pakaiIsiDesainBk(jalur), true, jalur);
    }
    for (const jalur of [`${BK}/jurnal/edit/7/lain`, `${BK}/pengaduan/7/lain`, `${BK}/murid/abc/lain`, `${BK}/lain`]) {
      assert.equal(pakaiIsiDesainBk(jalur), false, jalur);
    }
  });
});

describe('angka menu BK', () => {
  it('tiga permintaan yang hanya meminta jumlah, mati bila tidak aktif', async () => {
    const panggilan = [];
    const klien = {
      get: async (url, { params }) => {
        panggilan.push([url, params]);
        return { data: { meta: { total: 4, ringkasan: { baru: 2 } } } };
      },
    };
    const opsi = opsiHitunganBk(klien, { aktif: true, hariIni: '2026-12-23' });
    assert.deepEqual(await Promise.all([opsi.pengaduan.queryFn(), opsi.jadwal.queryFn(), opsi.jurnal.queryFn()]), [2, 4, 4]);
    assert.deepEqual(panggilan, [
      ['/api/v1/guru-bk/pengaduan', { kelompok: 'aktif', limit: 1 }],
      ['/api/v1/guru-bk/jadwal', { lingkup: 'saya', tanggal_mulai: '2026-12-23', tanggal_selesai: '2026-12-23', status: 'terjadwal' }],
      ['/api/v1/guru-bk/jurnal', { penulis: 'saya', status: 'tindak_lanjut', limit: 1 }],
    ]);
    const mati = opsiHitunganBk(klien, { aktif: false, hariIni: '2026-12-23' });
    assert.deepEqual(Object.values(mati).map((o) => o.enabled), [false, false, false]);
  });

  it('angka nol atau belum diketahui tidak ditampilkan', () => {
    assert.deepEqual(susunHitunganBk({ pengaduan: 2, jadwal: 0, jurnal: undefined }), { [`${BK}/pengaduan`]: 2 });
  });
});

const menu = [
  { id: 'menu:1', judul: 'Dashboard', keterangan: '', href: BK },
  { id: 'menu:2', judul: 'Jadwal Konseling', keterangan: '', href: `${BK}/jadwal` },
  { id: 'menu:3', judul: 'Jurnal Harian', keterangan: '', href: `${BK}/jurnal` },
  { id: 'menu:4', judul: 'Tim BK', keterangan: '', href: `${BK}/tim-bk` },
];
const murid = { id: 'm1', nama: 'Bunga', kelas: { id: 3, nama: 'X RPL 1' } };
const sumber = (lain) => ({
  aktif: true,
  koordinator: false,
  murid: { data: [murid] },
  kelas: { data: [{ id: 3, nama: 'X RPL 1', jumlah_siswa: 36 }] },
  terakhir: [murid],
  ...lain,
});

describe('pencarian BK', () => {
  it('tanpa kata: pintasan murid terakhir dilihat dan menu, paling banyak tiga', () => {
    const hasil = susunHasilBk({ kata: '', kataTertunda: '', menu, sumber: sumber() });
    assert.deepEqual(hasil.grup.map((g) => [g.label, g.item.length]), [['Murid terakhir dilihat', 1], ['Menu', 3]]);
    assert.equal(hasil.datar[0].href, `${BK}/murid/m1`);
  });

  it('dengan kata: murid, kelas, dan menu; tautan kelas koordinator membawa lingkup semua', () => {
    const cari = (lain) => susunHasilBk({ kata: 'rpl', kataTertunda: 'rpl', menu, sumber: sumber(lain) });
    assert.deepEqual(cari().grup.map((g) => g.label), ['Murid', 'Kelas']);
    assert.equal(cari().datar[1].href, `${BK}/pemetaan-siswa?kelas=3`);
    assert.equal(cari({ koordinator: true }).datar[1].href, `${BK}/pemetaan-siswa?kelas=3&lingkup=semua`);
    assert.equal(cari({ murid: { isError: true } }).grup[0].galat.length, 1);
  });

  it('selama masih mengetik, hasil murid kata sebelumnya tidak ditampilkan', () => {
    const hasil = susunHasilBk({ kata: 'bungaa', kataTertunda: 'bunga', menu, sumber: sumber() });
    assert.equal(hasil.datar.some((i) => i.id === 'murid:m1'), false);
    assert.equal(hasil.memuat, true);
  });

  it('akses tidak aktif: hanya menu, tanpa nama murid', () => {
    for (const kata of ['', 'jad']) {
      const hasil = susunHasilBk({ kata, kataTertunda: kata, menu, sumber: sumber({ aktif: false }) });
      assert.deepEqual(hasil.grup.map((g) => g.kunci), ['menu']);
    }
    assert.equal(teksCariKosong(' zzz '), 'Tidak ada hasil untuk "zzz".');
  });

  it('sumber data: murid dibatasi tiga per kata, kelas sekolah hanya untuk koordinator', async () => {
    const panggilan = [];
    const klien = { get: async (url, opsi) => { panggilan.push([url, opsi?.params]); return { data: { data: [] } }; } };
    const opsi = opsiSumberBk(klien, { kataTertunda: ' Bunga ', aktif: true, koordinator: false });
    assert.equal(opsi.murid.enabled, true);
    assert.equal(opsi.kelas.enabled, false);
    await opsi.murid.queryFn();
    assert.deepEqual(panggilan, [['/api/v1/guru-bk/pemetaan/siswa', { q: 'bunga', page: 1, limit: 3, lingkup: 'semua' }]]);
    assert.equal(opsiSumberBk(klien, { kataTertunda: 'b', aktif: true, koordinator: true }).murid.enabled, false);
    assert.equal(opsiSumberBk(klien, { kataTertunda: 'bunga', aktif: false, koordinator: true }).murid.enabled, false);
  });
});

describe('murid terakhir dilihat', () => {
  it('hanya di memori, terbaru di depan, dibuang saat ditolak dan saat sesi berganti', () => {
    for (let i = 1; i <= BATAS_MURID_TERAKHIR + 1; i += 1) catatMuridDilihat({ id: `m${i}`, nama: `Murid ${i}` });
    catatMuridDilihat({ id: 'm3', nama: 'Murid 3' });
    catatMuridDilihat({ id: 'm9' });
    assert.deepEqual(muridTerakhir().map((m) => m.id), ['m3', 'm4', 'm2']);
    lupakanMurid('m4');
    assert.deepEqual(muridTerakhir().map((m) => m.id), ['m3', 'm2']);
    naikkanGenerasiSesi();
    assert.deepEqual(muridTerakhir(), []);
  });
});
