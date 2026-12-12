import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { geserBulan } from '../../../agenda-akademik/aturanAgenda.js';
import { batasTahun } from '../../../agenda-akademik/aturanLiburNasional.js';
import { rentangKisi, keDate } from '../../../admin-sekolah/agenda-akademik/Kalender/susunKalender.js';
import { KUNCI_TAMPILAN, bacaTampilan, simpanTampilan } from '../../../admin-sekolah/agenda-akademik/Kalender/tampilan.js';
import {
  BUTIR_LEGENDA_LIBUR, KUNCI_TAMPILAN_LIBUR, NAMA_LIBUR_CADANGAN, batasPanahBulan, batasPanahTahun, bulanAwal,
  bulanSesudahSimpan, bulanSesudahSimpanTahun, butirHariLibur, entriDariChip, gabungLibur, isianAwalDialogLibur, isianDariSlotLibur, namaChipLibur,
  namaHariLibur, namaSelTanggalLibur, petaTanggalLibur, pindahTahunBulan, saringEventLibur, susunEventLibur, tahunKisi,
  tahunUntukTampilan,
} from './susunLibur.js';
import { petaTahun } from '../../../admin-sekolah/agenda-akademik/Kalender/susunTahun.js';

const libur = (tanggal, ubah = {}) => ({
  id: `l-${tanggal}`, tanggal, jenis: 'LIBUR_NASIONAL', nama: `Libur ${tanggal}`, berlaku_naungan: null, sumber: null, ...ubah,
});
const BATAS = { min: 2025, maks: 2028 };

describe('tahun yang dimuat untuk satu kisi', () => {
  it('bulan di tengah tahun: satu tahun saja', () => {
    assert.deepEqual(tahunKisi('2026-06', BATAS), [2026]);
  });

  it('Desember memuat 1 Januari tahun berikutnya, dan Januari memuat akhir Desember tahun sebelumnya', () => {
    // 2026-12: kisi Senin 30 Nov sampai Minggu 3 Jan 2027. 2027-01: kisi Senin 28 Des 2026 sampai Minggu 31 Jan.
    assert.equal(rentangKisi('2026-12').sampai, '2027-01-03');
    assert.deepEqual(tahunKisi('2026-12', BATAS), [2026, 2027]);
    assert.equal(rentangKisi('2027-01').dari, '2026-12-28');
    assert.deepEqual(tahunKisi('2027-01', BATAS), [2026, 2027]);
  });

  it('paling banyak dua tahun untuk semua bulan pada tahun-tahun yang diterima server (bukan per sel atau libur)', () => {
    let terbanyak = 0;
    for (let tahun = 2020; tahun <= 2032; tahun += 1) {
      for (let bulan = 1; bulan <= 12; bulan += 1) {
        const hasil = tahunKisi(`${tahun}-${String(bulan).padStart(2, '0')}`, { min: 1900, maks: 2999 });
        terbanyak = Math.max(terbanyak, hasil.length);
        assert.ok(hasil.length >= 1 && hasil.length <= 2, `${tahun}-${bulan}`);
        assert.deepEqual(hasil, [...new Set(hasil)].sort((a, b) => a - b));
      }
    }
    assert.equal(terbanyak, 2);
  });

  it('hanya tahun dalam batas server; tahun di luar batas tidak diminta', () => {
    // Januari 2025 mulai Senin 30 Des 2024, tetapi batas bawah 2025.
    assert.equal(rentangKisi('2025-01').dari, '2024-12-30');
    assert.deepEqual(tahunKisi('2025-01', BATAS), [2025]);
    // Desember 2027 berakhir Minggu 2 Jan 2028; batas atas 2027 menolak 2028.
    assert.deepEqual(tahunKisi('2027-12', BATAS), [2027, 2028]);
    assert.deepEqual(tahunKisi('2027-12', { min: 2025, maks: 2027 }), [2027]);
    assert.deepEqual(tahunKisi('2024-06', BATAS), []);
  });

  it('batasTahun() sungguhan: tahun lalu sampai dua tahun ke depan', () => {
    const batas = batasTahun('2026-12-11');
    assert.deepEqual(batas, { min: 2025, maks: 2028 });
    assert.deepEqual(tahunKisi('2025-01', batas), [2025]);
    assert.deepEqual(tahunKisi('2028-12', batas), [2028]);
  });

  it('Tabel dan Tahun selalu satu tahun dari bulan yang dipilih, Bulan mengikuti kisi', () => {
    assert.deepEqual(tahunUntukTampilan({ tampilan: 'tabel', bulan: '2026-12', batas: BATAS }), [2026]);
    assert.deepEqual(tahunUntukTampilan({ tampilan: 'tahun', bulan: '2026-12', batas: BATAS }), [2026]);
    assert.deepEqual(tahunUntukTampilan({ tampilan: 'tahun', bulan: '2026-01', batas: BATAS }), [2026]);
    assert.deepEqual(tahunUntukTampilan({ tampilan: 'bulan', bulan: '2026-12', batas: BATAS }), [2026, 2027]);
  });
});

describe('menggabung daftar libur beberapa tahun', () => {
  it('menyatukan, membuang baris kembar (id sama), dan mengabaikan masukan bukan array', () => {
    const a = [libur('2026-12-25')];
    const b = [libur('2027-01-01'), libur('2026-12-25')];
    assert.deepEqual(gabungLibur(a, b).map((l) => l.tanggal), ['2026-12-25', '2027-01-01']);
    assert.deepEqual(gabungLibur(undefined, null, 'x'), []);
    assert.deepEqual(gabungLibur(a, undefined), a);
  });

  it('tanpa id: tanggal, jenis, dan cakupan yang sama dihitung sekali; cakupan beda tetap dua', () => {
    const tanpaId = (ubah) => ({ ...libur('2026-12-25', ubah), id: undefined });
    assert.equal(gabungLibur([tanpaId({})], [tanpaId({})]).length, 1);
    assert.equal(gabungLibur([tanpaId({})], [tanpaId({ berlaku_naungan: 'KEMENAG' })]).length, 2);
  });
});

describe('chip libur', () => {
  it('terurut menurut tanggal; libur nasional sebelum cuti bersama pada tanggal yang sama', () => {
    const hasil = susunEventLibur([
      libur('2026-12-26', { id: 'c', nama: 'Cuti Natal', jenis: 'CUTI_BERSAMA' }),
      libur('2026-12-25', { id: 'b', nama: 'Cuti 25', jenis: 'CUTI_BERSAMA' }),
      libur('2026-12-25', { id: 'a', nama: 'Hari Raya Natal' }),
      libur('2026-12-24', { id: 'z', nama: 'Malam Natal' }),
    ]);
    assert.deepEqual(hasil.map((e) => e.resource.libur.id), ['z', 'a', 'b', 'c']);
  });

  it('libur nasional dan cuti bersama satu gaya, berbeda di nama aksesibel; tidak terkunci', () => {
    const [nasional, cuti] = susunEventLibur([
      libur('2026-12-25', { nama: 'Hari Raya Natal' }),
      libur('2026-12-26', { nama: 'Cuti Bersama Natal', jenis: 'CUTI_BERSAMA' }),
    ]);
    for (const e of [nasional, cuti]) {
      assert.equal(e.resource.ikon, 'IconCalendarOff');
      assert.equal(e.resource.warna, 'error');
      assert.equal(e.allDay, true);
      assert.equal(e.resource.terkunci, undefined);
    }
    assert.equal(nasional.resource.nama, 'Libur nasional, Hari Raya Natal, Jumat, 25 Des 2026');
    assert.equal(cuti.resource.nama, 'Cuti bersama, Cuti Bersama Natal, Sabtu, 26 Des 2026');
    assert.notEqual(nasional.resource.nama.split(',')[0], cuti.resource.nama.split(',')[0]);
    assert.equal(namaChipLibur('CUTI_BERSAMA', 'X', '2026-12-26'), 'Cuti bersama, X, Sabtu, 26 Des 2026');
  });

  it('sehari penuh: akhir eksklusif tepat satu hari sesudah tanggal', () => {
    const [e] = susunEventLibur([libur('2026-12-31')]);
    assert.deepEqual(e.start, keDate('2026-12-31'));
    assert.deepEqual(e.end, keDate('2027-01-01'));
  });

  it('nama kosong atau hanya spasi memakai nama cadangan; nama berisi tetap dipakai (kontrol positif)', () => {
    const judul = (nama) => susunEventLibur([libur('2026-12-25', { nama })])[0].title;
    for (const kosong of ['', '   ', '\t', null, undefined]) assert.equal(judul(kosong), NAMA_LIBUR_CADANGAN);
    assert.equal(NAMA_LIBUR_CADANGAN, 'Libur nasional');
    assert.equal(judul('  Hari Raya Natal '), 'Hari Raya Natal');
    assert.match(susunEventLibur([libur('2026-12-25', { nama: ' ' })])[0].resource.nama, /^Libur nasional, Libur nasional, /);
  });

  it('baris dengan tanggal rusak dilewati; masukan bukan array dianggap kosong', () => {
    const hasil = susunEventLibur([libur('bukan tanggal'), null, libur('2026-12-25')]);
    assert.equal(hasil.length, 1);
    assert.deepEqual(susunEventLibur(undefined), []);
    assert.deepEqual(susunEventLibur({}), []);
  });

  it('membawa libur asli dari server agar dialog Ubah memakai id dan nilai aslinya', () => {
    const asli = libur('2026-12-25', { sumber: 'SKB 3 Menteri', berlaku_naungan: 'KEMENAG' });
    const [e] = susunEventLibur([asli]);
    assert.equal(e.resource.libur, asli);
    assert.equal(e.id, `libur:${asli.id}`);
  });
});

describe('cari menyaring chip menurut nama', () => {
  const events = susunEventLibur([
    libur('2026-12-25', { nama: 'Hari Raya Natal' }),
    libur('2026-12-26', { nama: 'Cuti Bersama Natal', jenis: 'CUTI_BERSAMA' }),
    libur('2027-01-01', { nama: 'Tahun Baru Masehi' }),
  ]);

  it('huruf besar kecil diabaikan, kata dipangkas, dan kata kosong mengembalikan semua (kontrol positif)', () => {
    assert.equal(saringEventLibur(events, '').length, 3);
    assert.equal(saringEventLibur(events, '   ').length, 3);
    assert.equal(saringEventLibur(events, undefined).length, 3);
    assert.deepEqual(saringEventLibur(events, '  NATAL ').map((e) => e.title), ['Hari Raya Natal', 'Cuti Bersama Natal']);
    assert.deepEqual(saringEventLibur(events, 'baru').map((e) => e.title), ['Tahun Baru Masehi']);
    assert.deepEqual(saringEventLibur(events, 'tidak ada'), []);
  });

  it('menyaring nama yang tampil, termasuk nama cadangan', () => {
    const polos = susunEventLibur([libur('2026-12-25', { nama: '  ' })]);
    assert.equal(saringEventLibur(polos, 'libur nasional').length, 1);
  });
});

describe('peta tanggal ke chip', () => {
  it('mengelompokkan chip per tanggal; tanggal kosong tidak ada di peta', () => {
    const events = susunEventLibur([
      libur('2026-12-25', { id: 'a' }),
      libur('2026-12-25', { id: 'b', jenis: 'CUTI_BERSAMA' }),
      libur('2026-12-26', { id: 'c' }),
    ]);
    const peta = petaTanggalLibur(events);
    assert.deepEqual(Object.keys(peta).sort(), ['2026-12-25', '2026-12-26']);
    assert.equal(peta['2026-12-25'].length, 2);
    assert.equal(peta['2026-12-24'], undefined);
    assert.deepEqual(petaTanggalLibur([]), {});
  });
});

describe('klik dan seretan tanggal', () => {
  const peta = petaTanggalLibur(susunEventLibur([libur('2026-12-25')]));
  const tanggal = (...daftar) => daftar.map(keDate);

  it('klik tanggal kosong membuka Tambah dengan tanggal itu', () => {
    assert.deepEqual(isianDariSlotLibur(tanggal('2026-12-24'), peta), { tanggal: '2026-12-24' });
  });

  it('klik sel yang berisi libur tidak membuka Tambah', () => {
    assert.equal(isianDariSlotLibur(tanggal('2026-12-25'), peta), null);
  });

  it('seretan beberapa tanggal tidak membuat rentang: dipakai tanggal awal (yang paling awal), apa pun arah seretnya', () => {
    const maju = isianDariSlotLibur(tanggal('2026-12-20', '2026-12-21', '2026-12-22'), peta);
    assert.deepEqual(maju, { tanggal: '2026-12-20' });
    assert.deepEqual(Object.keys(maju), ['tanggal']);
    assert.deepEqual(isianDariSlotLibur(tanggal('2026-12-22', '2026-12-21', '2026-12-20'), peta), { tanggal: '2026-12-20' });
  });

  it('seretan yang berawal di sel berisi libur diabaikan; yang berawal di sel kosong dan melewatinya tetap sah', () => {
    assert.equal(isianDariSlotLibur(tanggal('2026-12-25', '2026-12-26'), peta), null);
    assert.deepEqual(isianDariSlotLibur(tanggal('2026-12-24', '2026-12-25', '2026-12-26'), peta), { tanggal: '2026-12-24' });
  });

  it('pilihan kosong atau rusak tidak membuka apa pun', () => {
    for (const rusak of [[], undefined, null, [null], ['bukan tanggal']]) {
      assert.equal(isianDariSlotLibur(rusak, peta), null);
    }
  });

  it('nama aksesibel tombol tanggal membedakan sel kosong dan sel berisi', () => {
    assert.equal(namaSelTanggalLibur('2026-12-24'), 'Tambah libur pada Kamis, 24 Des 2026');
    assert.equal(namaSelTanggalLibur('2026-12-25', true), 'Jumat, 25 Des 2026. Sudah ada libur');
  });
});

describe('isian awal dialog', () => {
  it('Tambah: kosong dengan tanggal dari sel; Ubah: nilai libur yang diubah', () => {
    assert.deepEqual(isianAwalDialogLibur(null, { tanggal: '2026-12-24' }), {
      tanggal: '2026-12-24', jenis: 'LIBUR_NASIONAL', nama: '', berlaku_naungan: '', sumber: '',
    });
    assert.equal(isianAwalDialogLibur(null, null).tanggal, '');
    const ubah = isianAwalDialogLibur(libur('2026-12-25', { sumber: 'SKB', berlaku_naungan: 'KEMENAG' }), { tanggal: '2000-01-01' });
    assert.equal(ubah.tanggal, '2026-12-25');
    assert.equal(ubah.sumber, 'SKB');
    assert.equal(ubah.berlaku_naungan, 'KEMENAG');
  });
});

describe('navigasi dan batas', () => {
  it('sesudah simpan: bulan tetap bila tanggalnya masuk kisi, selain itu pindah ke bulan tanggalnya', () => {
    assert.equal(bulanSesudahSimpan('2026-12', '2026-12-15'), '2026-12');
    // Kisi Desember memuat 1 sampai 3 Januari 2027.
    assert.equal(bulanSesudahSimpan('2026-12', '2027-01-02'), '2026-12');
    assert.equal(bulanSesudahSimpan('2026-12', '2027-01-04'), '2027-01');
    assert.equal(bulanSesudahSimpan('2026-12', '2026-05-10'), '2026-05');
    assert.equal(bulanSesudahSimpan('2026-12', 'rusak'), '2026-12');
  });

  it('panah bulan nonaktif di luar batasTahun (tahun lalu sampai dua tahun depan), aktif di dalamnya', () => {
    assert.deepEqual(batasPanahBulan('2026-06', BATAS), { sebelumnyaNonaktif: false, berikutnyaNonaktif: false });
    assert.deepEqual(batasPanahBulan('2025-01', BATAS), { sebelumnyaNonaktif: true, berikutnyaNonaktif: false });
    assert.deepEqual(batasPanahBulan('2025-02', BATAS), { sebelumnyaNonaktif: false, berikutnyaNonaktif: false });
    assert.deepEqual(batasPanahBulan('2028-12', BATAS), { sebelumnyaNonaktif: false, berikutnyaNonaktif: true });
    assert.deepEqual(batasPanahBulan('2028-11', BATAS), { sebelumnyaNonaktif: false, berikutnyaNonaktif: false });
  });

  it('rantai panah dari batas bawah sampai batas atas tidak pernah keluar dari batas', () => {
    let bulan = `${BATAS.min}-01`;
    let langkah = 0;
    while (!batasPanahBulan(bulan, BATAS).berikutnyaNonaktif) {
      bulan = geserBulan(bulan, 1);
      langkah += 1;
      assert.ok(Number(bulan.slice(0, 4)) <= BATAS.maks);
    }
    assert.equal(bulan, `${BATAS.maks}-12`);
    assert.equal(langkah, (BATAS.maks - BATAS.min + 1) * 12 - 1);
  });

  it('panah tahun (Tabel) nonaktif tepat di batas', () => {
    assert.deepEqual(batasPanahTahun(2025, BATAS), { sebelumnyaNonaktif: true, berikutnyaNonaktif: false });
    assert.deepEqual(batasPanahTahun(2026, BATAS), { sebelumnyaNonaktif: false, berikutnyaNonaktif: false });
    assert.deepEqual(batasPanahTahun(2028, BATAS), { sebelumnyaNonaktif: false, berikutnyaNonaktif: true });
  });

  it('bulan awal: bulan ini, atau awal tahun titipan halaman form bila tahunnya lain', () => {
    assert.equal(bulanAwal('2026-12-11', undefined), '2026-12');
    assert.equal(bulanAwal('2026-12-11', 2026), '2026-12');
    assert.equal(bulanAwal('2026-12-11', 2027), '2027-01');
    assert.equal(bulanAwal('2026-12-11', 'abc'), '2026-12');
    assert.equal(bulanAwal('2026-12-11', 0), '2026-12');
  });

  it('bulan awal memakai bulan titipan bila sah (Agustus 2027 membuka 2027-08, bukan Januari)', () => {
    assert.equal(bulanAwal('2026-12-11', 2027, '2027-08'), '2027-08');
    assert.equal(bulanAwal('2026-12-11', 2026, '2026-03'), '2026-03');
    // Kontrol positif: titipan tanpa bulan memakai aturan lama.
    assert.equal(bulanAwal('2026-12-11', 2027, undefined), '2027-01');
    for (const rusak of ['2027-13', '2027-00', '2027-8', '27-08', 'abc', '', null, 202708, '2027-08-01']) {
      assert.equal(bulanAwal('2026-12-11', 2027, rusak), '2027-01', String(rusak));
    }
  });

  it('pindah tahun di Tabel menjaga bulan yang sama', () => {
    assert.equal(pindahTahunBulan('2026-12', 2027), '2027-12');
    assert.equal(pindahTahunBulan('2026-03', 2025), '2025-03');
  });
});

describe('pilihan tampilan dan legenda', () => {
  it('kunci penyimpanan berbeda dari milik admin sekolah, dan keduanya tidak saling menimpa', () => {
    assert.notEqual(KUNCI_TAMPILAN_LIBUR, KUNCI_TAMPILAN);
    const isi = {};
    const penyimpan = {
      getItem: (k) => (k in isi ? isi[k] : null),
      setItem: (k, v) => { isi[k] = v; },
    };
    assert.equal(simpanTampilan('tabel', penyimpan, KUNCI_TAMPILAN_LIBUR), true);
    assert.equal(bacaTampilan(penyimpan, KUNCI_TAMPILAN_LIBUR), 'tabel');
    // Admin sekolah tidak terpengaruh, dan sebaliknya.
    assert.equal(bacaTampilan(penyimpan), 'bulan');
    simpanTampilan('bulan', penyimpan);
    assert.equal(bacaTampilan(penyimpan, KUNCI_TAMPILAN_LIBUR), 'tabel');
    assert.deepEqual(Object.keys(isi).sort(), [KUNCI_TAMPILAN, KUNCI_TAMPILAN_LIBUR].sort());
  });

  it('penyimpanan rusak tidak menjatuhkan halaman; Tahun dapat disimpan, nilai asing tidak', () => {
    const rusak = { getItem() { throw new Error('x'); }, setItem() { throw new Error('y'); } };
    assert.equal(bacaTampilan(rusak, KUNCI_TAMPILAN_LIBUR), 'bulan');
    assert.equal(simpanTampilan('tabel', rusak, KUNCI_TAMPILAN_LIBUR), false);
    const isi = {};
    assert.equal(simpanTampilan('minggu', { setItem: (k, v) => { isi[k] = v; } }, KUNCI_TAMPILAN_LIBUR), false);
    assert.deepEqual(isi, {});
    assert.equal(simpanTampilan('tahun', { setItem: (k, v) => { isi[k] = v; } }, KUNCI_TAMPILAN_LIBUR), true);
    assert.deepEqual(isi, { [KUNCI_TAMPILAN_LIBUR]: 'tahun' });
  });

  it('legenda: satu butir teks tanpa libur mingguan sekolah', () => {
    assert.deepEqual(BUTIR_LEGENDA_LIBUR.map((b) => b.teks), ['Libur nasional dan cuti bersama']);
    assert.equal(BUTIR_LEGENDA_LIBUR[0].ikon, 'IconCalendarOff');
    assert.ok(BUTIR_LEGENDA_LIBUR.every((b) => !b.swatch));
  });
});

describe('tampilan Tahun: penanda dan nama aksesibel libur', () => {
  const chip = susunEventLibur([
    libur('2026-12-25', { id: 'a', nama: 'Hari Raya Natal' }),
    libur('2026-12-25', { id: 'b', nama: 'Cuti Bersama Natal', jenis: 'CUTI_BERSAMA' }),
    libur('2026-01-01', { id: 'c', nama: 'Tahun Baru' }),
    libur('2027-01-01', { id: 'd', nama: 'Tahun Baru 2027' }),
  ]);
  const { hari, jumlahBulan } = petaTahun(entriDariChip(chip), 2026);

  it('tiap libur satu hari bersifat libur; jumlah per bulan menghitung libur, bukan hari; tahun lain tidak ikut', () => {
    assert.deepEqual(Object.keys(hari).sort(), ['2026-01-01', '2026-12-25']);
    assert.ok(Object.values(hari).every((h) => h.sifat === 'LIBUR'));
    assert.deepEqual(jumlahBulan, { '2026-01': 1, '2026-12': 2 });
    assert.equal(hari['2026-12-25'].entri.length, 2);
  });

  it('nama aksesibel memakai jenis: libur nasional atau cuti bersama, beberapa dipisah titik koma', () => {
    assert.equal(namaHariLibur('2026-01-01', hari['2026-01-01'].entri), 'Kamis, 1 Jan 2026, Libur nasional: Tahun Baru');
    assert.equal(
      namaHariLibur('2026-12-25', hari['2026-12-25'].entri),
      'Jumat, 25 Des 2026, Libur nasional: Hari Raya Natal; Cuti bersama: Cuti Bersama Natal',
    );
    assert.equal(namaHariLibur('2026-12-26', undefined), 'Sabtu, 26 Des 2026, tidak ada libur');
    assert.equal(namaHariLibur('2026-12-26', []), 'Sabtu, 26 Des 2026, tidak ada libur');
  });

  it('nama libur kosong dari server memakai nama cadangan di nama aksesibel dan di daftar hari', () => {
    const kosong = susunEventLibur([libur('2026-03-03', { nama: '   ' })]);
    assert.equal(namaHariLibur('2026-03-03', kosong), 'Selasa, 3 Mar 2026, Libur nasional: Libur nasional');
    const [butir] = butirHariLibur(kosong);
    assert.equal(butir.judul, NAMA_LIBUR_CADANGAN);
  });

  it('butir daftar hari: judul, jenis, nama aksesibel chip, dan rujukan ke chipnya', () => {
    const butir = butirHariLibur(hari['2026-12-25'].entri);
    assert.deepEqual(butir.map((b) => [b.judul, b.keterangan]), [
      ['Hari Raya Natal', 'Libur nasional'], ['Cuti Bersama Natal', 'Cuti bersama'],
    ]);
    assert.equal(butir[0].nama, chip.find((c) => c.id === 'libur:a').resource.nama);
    assert.equal(butir[1].ref.resource.libur.id, 'b');
    assert.deepEqual(butirHariLibur(undefined), []);
    assert.deepEqual(entriDariChip(undefined), []);
  });
});

describe('bulan sesudah simpan di tampilan Tahun', () => {
  it('tahun yang sama tidak berpindah; tahun lain dalam batas pindah ke bulan tanggalnya', () => {
    assert.equal(bulanSesudahSimpanTahun('2026-03', '2026-12-25', BATAS), '2026-03');
    assert.equal(bulanSesudahSimpanTahun('2026-03', '2027-02-03', BATAS), '2027-02');
    assert.equal(bulanSesudahSimpanTahun('2026-03', '2025-12-31', BATAS), '2025-12');
  });

  it('tahun di luar batas server atau tanggal tidak sah tidak memindahkan', () => {
    assert.equal(bulanSesudahSimpanTahun('2026-03', '2031-01-01', BATAS), '2026-03');
    assert.equal(bulanSesudahSimpanTahun('2026-03', '2020-01-01', BATAS), '2026-03');
    assert.equal(bulanSesudahSimpanTahun('2026-03', 'bukan-tanggal', BATAS), '2026-03');
    assert.equal(bulanSesudahSimpanTahun('2026-03', undefined, BATAS), '2026-03');
  });
});
