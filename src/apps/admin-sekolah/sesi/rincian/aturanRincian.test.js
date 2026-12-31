// Aturan isi panel rincian: kotak keterangan, kehadiran, jurnal, riwayat pengingat, petunjuk kaki, dan galat.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  dataGagal, galatRincian, isiJurnal, keteranganStatus, petunjukKaki, ringkasKehadiran,
  riwayatPengingat, tanpaDataPribadi,
} from './aturanRincian.js';

const ZONA = 'Asia/Jakarta';
const meta = (ubah = {}) => ({ tanggal: '2027-01-25', hariIni: '2027-01-25', zona: ZONA, jamServer: '11:30', ...ubah });
const sesi = (ubah = {}) => ({
  sesiId: 's1', jamMulai: '07:00', jamSelesai: '08:30', status: 'belum_diisi',
  guru: { nama: 'Sri Wahyuni, S.Pd.', alasan: null }, kelas: { nama: 'X RPL 1' }, mapel: { nama: 'Matematika' },
  bisaDiingatkan: true, diingatkanPada: null, bolehLagiPada: null, tidakHadir: [], pengingat: [], jurnal: null,
  diisiPada: null, diisiOleh: null, hadir: null, total: null, ...ubah,
});
/** Teks kotak keterangan; bagian tebal diapit bintang. */
const teks = (k) => k.bagian.map((b) => (typeof b === 'string' ? b : `*${b.tebal}*`)).join('');

describe('keteranganStatus', () => {
  it('belum diisi: jam berakhir, dan lamanya hanya untuk hari ini', () => {
    const k = keteranganStatus(sesi(), meta(), ZONA);
    assert.deepEqual([k.rupa, k.ikon], ['penanda', 'awas']);
    assert.equal(teks(k), 'Guru belum mengisi absensi. Sesi berakhir pukul *08.30*, sudah 3 jam lalu.');
    assert.equal(
      teks(keteranganStatus(sesi(), meta({ tanggal: '2027-01-22' }), ZONA)),
      'Guru belum mengisi absensi. Sesi berakhir pukul *08.30*.',
    );
    assert.equal(teks(keteranganStatus(sesi(), null, ZONA)), 'Guru belum mengisi absensi. Sesi berakhir pukul *08.30*.');
  });

  it('berlangsung dan belum mulai', () => {
    assert.equal(
      teks(keteranganStatus(sesi({ status: 'berlangsung' }), meta(), ZONA)),
      'Sesi berlangsung sejak *07.00* dan berakhir pukul *08.30*. Absensi belum diisi.',
    );
    assert.equal(
      teks(keteranganStatus(sesi({ status: 'belum_mulai' }), meta(), ZONA)),
      'Sesi mulai pukul *07.00*. Belum ada yang perlu diisi.',
    );
  });

  it('guru nonaktif dan guru berhalangan: teks rancangan, apa pun alasannya', () => {
    assert.equal(
      teks(keteranganStatus(sesi({ status: 'guru_nonaktif' }), meta(), ZONA)),
      'Guru ini nonaktif, jadi sesi menunggu pengganti. Ini bukan kelalaian guru. Pengingat tidak dikirim.',
    );
    for (const alasan of ['izin', 'sakit', null]) {
      const k = keteranganStatus(sesi({ status: 'guru_berhalangan', guru: { nama: 'Sri', alasan } }), meta(), ZONA);
      assert.deepEqual([k.rupa, k.ikon], ['penanda', 'berhalangan']);
      assert.equal(teks(k), 'Guru sedang izin atau sakit, jadi sesi menunggu pengganti. Ini bukan kelalaian guru. Pengingat tidak dikirim.');
    }
  });

  const terisi = (diisiPada, ubah = {}) => sesi({ status: 'sudah_diisi', diisiPada, diisiOleh: 'Sri Wahyuni, S.Pd.', ...ubah });
  const pada = (diisiPada, { ubah, ubahMeta, zona = ZONA } = {}) => teks(keteranganStatus(terisi(diisiPada, ubah), meta(ubahMeta), zona));

  it('diisi pada tanggal sesi: jam zona sekolah, nama tanpa gelar, dan selisih dari jam mulai', () => {
    assert.equal(pada('2027-01-25T00:21:00.000Z'), 'Diisi pukul *07.21* oleh Sri Wahyuni, 21 menit sesudah jam mulai.');
    assert.equal(pada('2027-01-25T01:05:00.000Z'), 'Diisi pukul *08.05* oleh Sri Wahyuni, 1 jam 5 menit sesudah jam mulai.');
    assert.equal(pada('2027-01-25T01:00:00.000Z'), 'Diisi pukul *08.00* oleh Sri Wahyuni, 1 jam sesudah jam mulai.');
    assert.equal(
      pada('2027-01-24T23:21:00.000Z', { zona: 'Asia/Makassar' }),
      'Diisi pukul *07.21* oleh Sri Wahyuni, 21 menit sesudah jam mulai.',
      'tanggal dan selisih menurut zona sekolah, bukan UTC',
    );
  });

  it('pas atau sebelum jam mulai: tanpa selisih; diisiOleh null: tanpa nama', () => {
    assert.equal(pada('2027-01-25T00:00:40.000Z'), 'Diisi pukul *07.00* oleh Sri Wahyuni.');
    assert.equal(pada('2027-01-24T23:50:00.000Z'), 'Diisi pukul *06.50* oleh Sri Wahyuni.');
    assert.equal(pada('2027-01-25T00:21:00.000Z', { ubah: { diisiOleh: null } }), 'Diisi pukul *07.21*, 21 menit sesudah jam mulai.');
  });

  it('jam mulai kosong atau tidak sah: tanpa selisih, bukan dihitung dari tengah malam', () => {
    for (const jamMulai of ['', undefined, 'x']) {
      assert.equal(pada('2027-01-25T00:21:00.000Z', { ubah: { jamMulai } }), 'Diisi pukul *07.21* oleh Sri Wahyuni.', String(jamMulai));
    }
  });

  it('diisi di hari lain: tanggal dan pukul, tanpa selisih', () => {
    assert.equal(pada('2027-01-26T00:21:00.000Z'), 'Diisi pada 26 Jan 2027 pukul *07.21* oleh Sri Wahyuni.');
    assert.equal(pada('2027-01-25T00:21:00.000Z', { ubahMeta: { tanggal: '2027-01-22' } }), 'Diisi pada 25 Jan 2027 pukul *07.21* oleh Sri Wahyuni.');
  });

  it('tanpa meta, tanggal sesinya tidak diketahui: tanpa tanggal dan tanpa selisih', () => {
    assert.equal(teks(keteranganStatus(terisi('2027-01-25T00:21:00.000Z'), null, ZONA)), 'Diisi pukul *07.21* oleh Sri Wahyuni.');
  });

  it('sudah diisi tanpa waktu yang sah, dan status tak dikenal', () => {
    assert.equal(teks(keteranganStatus(sesi({ status: 'sudah_diisi' }), meta(), ZONA)), 'Absensi sudah diisi.');
    assert.equal(
      teks(keteranganStatus(sesi({ status: 'sudah_diisi', diisiPada: 'x', diisiOleh: 'Maya' }), meta(), ZONA)),
      'Absensi sudah diisi oleh Maya.',
    );
    assert.equal(keteranganStatus(sesi({ status: 'aneh' }), meta(), ZONA), null);
  });
});

describe('ringkasKehadiran', () => {
  it('angka dari server dan daftar tidak hadir dengan label, lainnya memakai keterangan', () => {
    const k = ringkasKehadiran(sesi({
      hadir: 29, total: 33,
      tidakHadir: [
        { nama: 'A', status: 'izin' }, { nama: 'B', status: 'tanpa_keterangan' }, { nama: 'C', status: 'sakit' },
        { nama: 'D', status: 'lainnya', keterangan: 'Dispensasi' },
      ],
    }));
    assert.deepEqual([k.hadir, k.total], [29, 33]);
    assert.deepEqual(k.murid.map((m) => [m.nama, m.jenis, m.label]), [
      ['A', 'izin', 'Izin'], ['B', 'alpa', 'Tanpa keterangan'], ['C', 'sakit', 'Sakit'], ['D', 'lain', 'Dispensasi'],
    ]);
    assert.equal(k.semuaHadir, false);
  });

  it('"Semua murid hadir" hanya bila angkanya tidak membantah', () => {
    assert.equal(ringkasKehadiran(sesi({ hadir: 30, total: 30 })).semuaHadir, true);
    assert.equal(ringkasKehadiran(sesi({ hadir: 29, total: 30 })).semuaHadir, false);
    assert.equal(ringkasKehadiran(sesi()).semuaHadir, false);
  });

  it('angka besar berformat Indonesia', () => {
    assert.deepEqual(
      [ringkasKehadiran(sesi({ hadir: 1200, total: 1201 })).teksHadir, ringkasKehadiran(sesi({ hadir: 1200, total: 1201 })).teksTotal],
      ['1.200', '1.201'],
    );
  });
});

describe('isiJurnal', () => {
  it('null bila belum ditulis atau kedua isiannya kosong', () => {
    assert.equal(isiJurnal(sesi()), null);
    assert.equal(isiJurnal(sesi({ jurnal: { materi: '  ', catatan: '' } })), null);
    assert.deepEqual(isiJurnal(sesi({ jurnal: { materi: 'Aljabar', catatan: '' } })), { materi: 'Aljabar', catatan: '-' });
  });
});

describe('riwayatPengingat', () => {
  it('jam bertitik dan nama pengirim bila ada', () => {
    const r = riwayatPengingat(sesi({
      pengingat: [{ pada: '2027-01-25T02:12:00.000Z', oleh: 'Ratna' }, { pada: '2027-01-25T03:00:00.000Z', oleh: null }],
    }), meta(), ZONA);
    assert.deepEqual(r.butir, [{ jam: '09.12', teks: 'diingatkan oleh Ratna' }, { jam: '10.00', teks: 'diingatkan' }]);
  });

  it('bagian tanpa isi hanya tampil untuk sesi yang perlu pengingat atau tidak bisa diingatkan', () => {
    const kosong = (status, tanggal) => riwayatPengingat(sesi({ status }), meta(tanggal ? { tanggal } : {}), ZONA)?.kosong ?? null;
    assert.equal(kosong('belum_diisi'), 'Belum pernah diingatkan hari ini.');
    assert.equal(kosong('berlangsung'), 'Belum pernah diingatkan hari ini.');
    assert.equal(kosong('belum_diisi', '2027-01-22'), 'Belum pernah diingatkan.');
    assert.equal(kosong('guru_nonaktif'), 'Tidak ada pengingat untuk guru nonaktif.');
    assert.equal(kosong('guru_berhalangan'), 'Tidak ada pengingat untuk guru izin atau sakit.');
    assert.equal(riwayatPengingat(sesi({ status: 'sudah_diisi' }), meta(), ZONA), null);
    assert.equal(riwayatPengingat(sesi({ status: 'belum_mulai' }), meta(), ZONA), null);
  });

  describe('pengingat yang baru diantrekan dan belum dicatat server', () => {
    const antre = (pada = '2027-01-25T04:30:00.000Z', ubah = {}) => sesi({ pengingatAntre: { pada }, ...ubah });
    const riwayat = (s, ubahMeta) => riwayatPengingat(s, meta(ubahMeta), ZONA);

    it('tampil sebagai "diantrekan" tanpa nama, bukan "Belum pernah diingatkan"', () => {
      assert.deepEqual(riwayat(antre()).butir, [{ jam: '11.30', teks: 'pengingat diantrekan' }]);
    });

    it('menyusul riwayat lama; hilang sendiri setelah server mencatatnya', () => {
      const lama = { pada: '2027-01-25T02:12:00.000Z', oleh: 'Ratna' };
      assert.deepEqual(riwayat(antre(undefined, { pengingat: [lama] })).butir, [
        { jam: '09.12', teks: 'diingatkan oleh Ratna' }, { jam: '11.30', teks: 'pengingat diantrekan' },
      ]);
      // Jam catatan server boleh sedikit sebelum atau sesudah jam kirim.
      for (const pada of ['2027-01-25T04:29:30.000Z', '2027-01-25T04:30:07.000Z']) {
        assert.equal(riwayat(antre(undefined, { pengingat: [lama, { pada, oleh: 'Ratna' }] })).butir.length, 2, pada);
      }
    });

    it('tidak ditempelkan ke sesi yang sama pada tanggal lain (id jadwal berulang tiap minggu)', () => {
      const r = riwayat(antre(), { tanggal: '2027-01-18' });
      assert.deepEqual(r.butir, []);
      assert.equal(r.kosong, 'Belum pernah diingatkan.');
    });

    it('server tidak menyebut jam kirim: tanpa jam, hanya bila riwayatnya masih kosong', () => {
      assert.deepEqual(riwayat(antre(null)).butir, [{ jam: '', teks: 'Pengingat diantrekan.' }]);
      assert.equal(riwayat(antre(null, { pengingat: [{ pada: '2027-01-25T02:12:00.000Z', oleh: 'Ratna' }] })).butir.length, 1);
      assert.deepEqual(riwayat(antre(null), { tanggal: '2027-01-18' }).butir, []);
    });
  });

  it('sudah diisi tetap menampilkan pengingat yang pernah dikirim', () => {
    const r = riwayatPengingat(sesi({ status: 'sudah_diisi', pengingat: [{ pada: '2027-01-25T02:12:00.000Z', oleh: 'Ratna' }] }), meta(), ZONA);
    assert.equal(r.butir.length, 1);
  });
});

describe('petunjukKaki', () => {
  const KINI = Date.parse('2027-01-25T04:30:00.000Z');
  const hint = (ubah) => petunjukKaki(sesi(ubah), ZONA, KINI);

  it('menunggu jeda, pernah diingatkan, dan status tanpa pengingat', () => {
    assert.equal(
      hint({ bisaDiingatkan: false, bolehLagiPada: '2027-01-25T04:42:00.000Z' }),
      'Bisa diingatkan lagi pukul 11:42. Batas: sekali tiap 30 menit.',
    );
    assert.equal(hint({ diingatkanPada: '2027-01-25T02:12:00.000Z' }), 'Terakhir diingatkan pukul 09:12.');
    assert.equal(hint({ status: 'guru_nonaktif' }), 'Pengingat tidak tersedia untuk guru nonaktif.');
    assert.equal(
      hint({ status: 'guru_berhalangan', guru: { nama: 'Sri', alasan: 'sakit' } }),
      'Pengingat tidak tersedia untuk guru izin atau sakit.',
    );
  });

  it('kosong bila tidak ada yang perlu dikatakan', () => {
    assert.equal(hint(), '');
    assert.equal(hint({ status: 'sudah_diisi', diingatkanPada: '2027-01-25T02:12:00.000Z' }), '');
    assert.equal(hint({ bisaDiingatkan: false, diingatkanPada: '2027-01-25T02:12:00.000Z' }), '');
  });
});

describe('galatRincian', () => {
  const http = (status, data = {}) => ({ response: { status, data, headers: {} } });

  it('404 berkode: sesi tidak ada pada tanggal itu, data lama dibuang', () => {
    const g = galatRincian(http(404, { kode: 'TIDAK_DITEMUKAN' }));
    assert.equal(g.judul, 'Sesi tidak ditemukan');
    assert.match(g.pesan, /tidak ada pada tanggal tersebut/);
    assert.deepEqual([g.buang, g.bisaUlang], [true, false]);
  });

  it('rute belum ada dan akses dicabut juga membuang data', () => {
    assert.equal(galatRincian(http(404)).judul, 'Rincian belum tersedia');
    assert.equal(galatRincian(http(404)).buang, true);
    assert.equal(galatRincian(http(403)).buang, true);
  });

  it('422: tanggal atau id ditolak server, data lama dibuang', () => {
    const g = galatRincian(http(422, { kode: 'ISIAN_TIDAK_SAH' }));
    assert.deepEqual([g.judul, g.buang, g.bisaUlang], ['Rincian belum bisa dimuat', true, false]);
  });

  it('gangguan sementara mempertahankan data dan bisa diulang', () => {
    for (const galat of [http(500), http(429), new Error('jaringan')]) {
      const g = galatRincian(galat);
      assert.deepEqual([g.judul, g.buang, g.bisaUlang], ['Rincian belum bisa dimuat', false, true]);
    }
  });

  it('dataGagal: tidak ada galat berarti null', () => {
    assert.equal(dataGagal({ isError: false, error: null }), null);
    assert.equal(dataGagal({ isError: true, error: http(500) }).bisaUlang, true);
  });
});

describe('tanpaDataPribadi', () => {
  it('tombol pengingat tidak menerima nama murid, jurnal, atau nama pengirim', () => {
    const hasil = tanpaDataPribadi(sesi({
      tidakHadir: [{ nama: 'Bunga' }], jurnal: { materi: 'm' }, pengingat: [{ oleh: 'Ratna' }], diisiOleh: 'Maya',
    }));
    for (const kunci of ['tidakHadir', 'jurnal', 'pengingat', 'diisiOleh']) assert.equal(kunci in hasil, false, kunci);
    assert.equal(hasil.sesiId, 's1');
    assert.equal(hasil.bisaDiingatkan, true);
  });

  it('penanda "sebagian digantikan" ikut tanpa nama pengganti, supaya tombol panel tetap tampil', () => {
    const hasil = tanpaDataPribadi(sesi({ status: 'sudah_diisi', penggantian: { lengkap: false, pengganti: [{ pegawaiId: 1, nama: 'Budi' }] } }));
    assert.deepEqual(hasil.penggantian, { lengkap: false, pengganti: [] });
    assert.doesNotMatch(JSON.stringify(hasil), /Budi/);
  });
});

describe('rincian sesi yang sudah ditunjuk penggantinya', () => {
  const pengganti = [{ pegawaiId: 1, nama: 'Budi' }];
  it('keterangan tidak lagi menyebut menunggu pengganti bila sudah lengkap', () => {
    for (const [status, awal] of [['guru_berhalangan', 'Guru sedang izin atau sakit'], ['guru_nonaktif', 'Guru ini nonaktif']]) {
      const k = (lengkap) => teks(keteranganStatus(sesi({ status, penggantian: { lengkap, pengganti } }), meta(), ZONA));
      assert.equal(k(true), `${awal} dan penggantinya sudah ditunjuk. Ini bukan kelalaian guru. Pengingat tidak dikirim.`);
      assert.equal(k(false), `${awal} dan sebagian jam masih menunggu pengganti. Ini bukan kelalaian guru. Pengingat tidak dikirim.`);
    }
  });

  it('nama pengganti tidak ikut ke variabel tombol pengingat', () => {
    assert.equal('penggantian' in tanpaDataPribadi(sesi({ penggantian: { lengkap: true, pengganti } })), false);
  });
});
