import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  HARI_KISI_MAKS, JENIS_BATANG, JUDUL_AGENDA_CADANGAN, formatKisi, hariPekan, isianAwalDialog, isianDariSlot, jumlahHariKisi, keBulan, keDate, keYMD, namaSelTanggal,
  petaSel, rentangKisi, saringBatang, susunBatang, tampilanSifat, warnaIkon,
} from './susunKalender.js';

const agenda = (ubah = {}) => ({
  id: 'a1', jenis: 'KEGIATAN', sifat_hari: 'MASUK_NON_KBM', judul: 'Classmeeting', keterangan: null,
  tanggal_mulai: '2026-12-14', tanggal_selesai: '2026-12-16', diperbarui_pada: '2026-12-01T00:00:00.000Z', ...ubah,
});
const hari = (tanggal, ubah = {}) => ({
  tanggal, sifat: 'MASUK_KBM', sumber: 'BAWAAN', judul: null, pola: 'BELAJAR', agenda_ids: [], ...ubah,
});

describe('rentang kisi', () => {
  it('Desember 2026 dimulai Senin 30 Nov dan berakhir Minggu 3 Jan (lima pekan)', () => {
    assert.deepEqual(rentangKisi('2026-12'), { dari: '2026-11-30', sampai: '2027-01-03' });
  });

  it('bulan yang pas empat pekan tidak diperlebar (Februari 2027)', () => {
    assert.deepEqual(rentangKisi('2027-02'), { dari: '2027-02-01', sampai: '2027-02-28' });
  });

  it('selalu mulai Senin, berakhir Minggu, kelipatan tujuh, paling banyak 42 hari, untuk sepuluh tahun', () => {
    for (let tahun = 2024; tahun <= 2033; tahun += 1) {
      for (let bulan = 1; bulan <= 12; bulan += 1) {
        const kunci = `${tahun}-${String(bulan).padStart(2, '0')}`;
        const rentang = rentangKisi(kunci);
        assert.equal(hariPekan(rentang.dari), 0, kunci);
        assert.equal(hariPekan(rentang.sampai), 6, kunci);
        const jumlah = jumlahHariKisi(rentang);
        assert.equal(jumlah % 7, 0, kunci);
        assert.ok(jumlah <= HARI_KISI_MAKS, `${kunci}: ${jumlah} hari`);
        assert.ok(rentang.dari <= `${kunci}-01`, kunci);
      }
    }
  });

  it('enam pekan: Agustus 2026 dimulai Sabtu', () => {
    const rentang = rentangKisi('2026-08');
    assert.equal(jumlahHariKisi(rentang), 42);
    assert.deepEqual(rentang, { dari: '2026-07-27', sampai: '2026-09-06' });
  });
});

describe('batang yang bisa diubah', () => {
  it('berasal dari daftar agenda, membawa agenda utuh, dan berakhir eksklusif sehari sesudahnya', () => {
    const [b] = susunBatang({ agenda: [agenda()], hari: [] });
    assert.equal(b.resource.jenisBatang, JENIS_BATANG.AGENDA);
    assert.equal(b.resource.terkunci, false);
    assert.equal(b.resource.agenda.diperbarui_pada, '2026-12-01T00:00:00.000Z');
    assert.equal(keYMD(b.start), '2026-12-14');
    assert.equal(keYMD(b.end), '2026-12-17');
    assert.equal(b.allDay, true);
    assert.equal(b.title, 'Classmeeting');
  });

  it('nama aksesibel berbentuk jenis, judul, tanggal', () => {
    const [b] = susunBatang({ agenda: [agenda()], hari: [] });
    assert.equal(b.resource.nama, 'Kegiatan sekolah, Classmeeting, 14 Des 2026 sampai 16 Des 2026');
    const [satuHari] = susunBatang({ agenda: [agenda({ tanggal_selesai: '2026-12-14' })], hari: [] });
    assert.equal(satuHari.resource.nama, 'Kegiatan sekolah, Classmeeting, Senin, 14 Des 2026');
  });

  it('judul agenda kosong memakai nama cadangan di judul, title, dan nama aksesibel (tanpa koma kosong)', () => {
    for (const kosong of ['', '   ', '\t', null, undefined]) {
      const [b] = susunBatang({ agenda: [agenda({ judul: kosong })], hari: [] });
      assert.equal(JUDUL_AGENDA_CADANGAN, 'Agenda tanpa judul');
      assert.equal(b.resource.judul, 'Agenda tanpa judul', JSON.stringify(kosong));
      assert.equal(b.title, 'Agenda tanpa judul');
      assert.equal(b.resource.nama, 'Kegiatan sekolah, Agenda tanpa judul, 14 Des 2026 sampai 16 Des 2026');
      assert.doesNotMatch(b.resource.nama, /,\s*,|,\s{2,}/);
    }
  });

  it('judul agenda yang berisi tidak diubah, termasuk spasi di tepinya (kontrol positif)', () => {
    const [b] = susunBatang({ agenda: [agenda({ judul: '  Rapat guru ' })], hari: [] });
    assert.equal(b.resource.judul, '  Rapat guru ');
    assert.equal(b.title, '  Rapat guru ');
    assert.ok(b.resource.nama.startsWith('Kegiatan sekolah,   Rapat guru , 14 Des 2026'));
    assert.doesNotMatch(b.resource.nama, /Agenda tanpa judul/);
    assert.equal(susunBatang({ agenda: [agenda({ judul: 'Classmeeting' })], hari: [] })[0].resource.judul, 'Classmeeting');
  });

  it('hari bersumber AGENDA tidak digambar ulang, walau agenda_ids cocok atau tidak', () => {
    const hasil = susunBatang({
      agenda: [agenda()],
      hari: [
        hari('2026-12-14', { sumber: 'AGENDA', sifat: 'MASUK_NON_KBM', judul: 'Classmeeting', agenda_ids: ['a1'] }),
        hari('2026-12-17', { sumber: 'AGENDA', sifat: 'MASUK_KBM', judul: 'Tetap masuk', agenda_ids: ['a2'] }),
      ],
    });
    assert.deepEqual(hasil.map((b) => b.id), ['agenda:a1']);
  });

  it('agenda tak sah (tanggal rusak) dilewati tanpa menjatuhkan yang lain', () => {
    const hasil = susunBatang({
      agenda: [agenda({ id: 'x', tanggal_mulai: 'bukan tanggal' }), agenda({ id: 'y' }), null],
      hari: [],
    });
    assert.deepEqual(hasil.map((b) => b.id), ['agenda:y']);
  });

  it('masukan bukan array dianggap kosong', () => {
    assert.deepEqual(susunBatang({ agenda: undefined, hari: null }), []);
  });
});

describe('batang terkunci', () => {
  it('libur nasional: satu gaya, judul dari server, tanpa membaca jenis per hari', () => {
    const hasil = susunBatang({
      agenda: [],
      hari: [
        hari('2026-12-25', { sumber: 'LIBUR_NASIONAL', sifat: 'LIBUR', judul: 'Hari Raya Natal', jenis: 'LIBUR_NASIONAL' }),
        hari('2026-12-26', { sumber: 'LIBUR_NASIONAL', sifat: 'LIBUR', judul: 'Cuti Bersama Natal', jenis: 'CUTI_BERSAMA' }),
      ],
    });
    assert.equal(hasil.length, 2);
    for (const b of hasil) {
      assert.equal(b.resource.jenisBatang, JENIS_BATANG.LIBUR_NASIONAL);
      assert.equal(b.resource.terkunci, true);
      assert.equal(b.resource.ikon, 'IconCalendarOff');
      assert.equal(b.resource.warna, 'error');
      assert.equal(b.resource.agenda, null);
    }
    assert.deepEqual(hasil.map((b) => b.title), ['Hari Raya Natal', 'Cuti Bersama Natal']);
    assert.equal(hasil[0].resource.nama, 'Libur nasional atau cuti bersama, Hari Raya Natal, Jumat, 25 Des 2026, terkunci');
  });

  it('libur nasional tanpa judul memakai nama umum', () => {
    const [b] = susunBatang({ agenda: [], hari: [hari('2026-12-25', { sumber: 'LIBUR_NASIONAL', sifat: 'LIBUR' })] });
    assert.equal(b.title, 'Libur nasional');
  });

  it('judul kosong atau hanya spasi memakai nama cadangan; judul berisi tetap dipakai (kontrol positif)', () => {
    const nasional = (judul) => susunBatang({
      agenda: [], hari: [hari('2026-12-25', { sumber: 'LIBUR_NASIONAL', sifat: 'LIBUR', judul })],
    })[0].title;
    const lama = (judul) => susunBatang({
      agenda: [], hari: [hari('2026-12-02', { sumber: 'HARI_KHUSUS_LAMA', sifat: 'PULANG_CEPAT', judul })],
    })[0].title;
    for (const kosong of ['', '   ', '\t', null, undefined]) {
      assert.equal(nasional(kosong), 'Libur nasional');
      assert.equal(lama(kosong), 'Tanggal khusus (lama)');
    }
    assert.equal(nasional('  Hari Raya Natal '), 'Hari Raya Natal');
    assert.equal(lama('Pulang cepat'), 'Pulang cepat (lama)');
  });

  it('baris lama: terkunci, judul diakhiri (lama), ikon mengikuti sifat lama', () => {
    const [b] = susunBatang({
      agenda: [],
      hari: [hari('2026-12-02', { sumber: 'HARI_KHUSUS_LAMA', sifat: 'PULANG_CEPAT', judul: 'Pulang cepat' })],
    });
    assert.equal(b.title, 'Pulang cepat (lama)');
    assert.equal(b.resource.jenisBatang, JENIS_BATANG.LAMA);
    assert.equal(b.resource.terkunci, true);
    assert.equal(b.resource.ikon, 'IconClock');
  });

  it('baris lama berikon jam walau sifat lamanya masuk', () => {
    const [b] = susunBatang({
      agenda: [],
      hari: [hari('2026-12-03', { sumber: 'HARI_KHUSUS_LAMA', sifat: 'MASUK_KBM', judul: 'PH Matematika' })],
    });
    assert.equal(b.resource.ikon, 'IconClock');
    assert.equal(b.resource.nama, 'Data lama dari menu Hari, PH Matematika (lama), Kamis, 3 Des 2026, terkunci');
  });

  it('sumber lain (pola mingguan, bawaan, semester) tidak menjadi batang', () => {
    const hasil = susunBatang({
      agenda: [],
      hari: ['POLA_MINGGUAN', 'BAWAAN', 'SEMESTER'].map((sumber, i) => hari(`2026-12-0${i + 1}`, { sumber, sifat: 'LIBUR' })),
    });
    assert.deepEqual(hasil, []);
  });
});

describe('penyaringan judul', () => {
  const daftar = susunBatang({
    agenda: [agenda(), agenda({ id: 'a2', judul: 'Pembagian rapor', tanggal_mulai: '2026-12-18', tanggal_selesai: '2026-12-18' })],
    hari: [hari('2026-12-25', { sumber: 'LIBUR_NASIONAL', sifat: 'LIBUR', judul: 'Hari Raya Natal' })],
  });

  it('kata kosong tidak menyaring', () => {
    assert.equal(saringBatang(daftar, '  ').length, 3);
    assert.equal(saringBatang(daftar, undefined).length, 3);
  });

  it('mencocokkan judul tanpa membedakan huruf besar kecil, termasuk batang terkunci', () => {
    assert.deepEqual(saringBatang(daftar, 'RAPOR').map((b) => b.id), ['agenda:a2']);
    assert.deepEqual(saringBatang(daftar, 'natal').map((b) => b.id), ['nasional:2026-12-25']);
    assert.deepEqual(saringBatang(daftar, 'tidak ada'), []);
  });
});

describe('penanda sel', () => {
  const peta = petaSel([
    hari('2026-12-20', { sifat: 'LIBUR', sumber: 'POLA_MINGGUAN' }),
    hari('2026-12-19', { sifat: 'LIBUR', sumber: 'BAWAAN', pola: 'TIDAK_DIATUR' }),
    hari('2026-12-12', { sifat: 'MASUK_KBM', sumber: 'BAWAAN', pola: 'BERTENTANGAN' }),
    hari('2026-12-17', { sifat: 'MASUK_KBM', sumber: 'AGENDA', agenda_ids: ['a2'] }),
    hari('2027-01-03', { sifat: 'LIBUR', sumber: 'SEMESTER' }),
    hari('2026-12-25', { sifat: 'LIBUR', sumber: 'LIBUR_NASIONAL', judul: 'Hari Raya Natal' }),
  ]);

  it('libur mingguan hanya dari sifat LIBUR dengan sumber POLA_MINGGUAN atau BAWAAN', () => {
    assert.equal(peta['2026-12-20'].libur, true);
    assert.equal(peta['2026-12-19'].libur, true);
    assert.equal(peta['2026-12-17'].libur, false);
    assert.equal(peta['2026-12-25'].libur, false);
    assert.equal(peta['2027-01-03'].libur, false);
  });

  it('hari Minggu yang diganti Tetap masuk (sumber AGENDA) tidak diberi keterangan Libur', () => {
    const hariTetapMasuk = petaSel([hari('2026-12-20', { sifat: 'MASUK_KBM', sumber: 'AGENDA', agenda_ids: ['a3'] })]);
    assert.equal(hariTetapMasuk['2026-12-20'].libur, false);
  });

  it('di luar semester dari sumber SEMESTER', () => {
    assert.equal(peta['2027-01-03'].luarSemester, true);
    assert.equal(peta['2026-12-20'].luarSemester, false);
  });

  it('peringatan pola per tanggal untuk TIDAK_DIATUR dan BERTENTANGAN saja', () => {
    assert.equal(peta['2026-12-19'].polaBermasalah, true);
    assert.equal(peta['2026-12-12'].polaBermasalah, true);
    assert.equal(peta['2026-12-17'].polaBermasalah, false);
  });

  it('masukan bukan array menghasilkan peta kosong', () => {
    assert.deepEqual(petaSel(undefined), {});
  });
});

describe('ikon dan warna per sifat', () => {
  it('sesuai rancangan', () => {
    assert.deepEqual(tampilanSifat('LIBUR'), { ikon: 'IconCalendarOff', warna: 'error' });
    assert.deepEqual(tampilanSifat('MASUK_KBM'), { ikon: 'IconBook', warna: 'success' });
    assert.deepEqual(tampilanSifat('MASUK_NON_KBM'), { ikon: 'IconCalendarEvent', warna: 'warning' });
    assert.deepEqual(tampilanSifat('PULANG_CEPAT'), { ikon: 'IconClock', warna: 'info' });
  });

  it('sifat tak dikenal jatuh ke gaya pulang cepat', () => {
    assert.deepEqual(tampilanSifat('ASING'), tampilanSifat('PULANG_CEPAT'));
    assert.deepEqual(tampilanSifat(undefined), tampilanSifat('PULANG_CEPAT'));
  });

  it('warna warning dipetakan ke token garis, selebihnya ke warna utama', () => {
    assert.equal(warnaIkon('warning'), 'warning.garis');
    assert.equal(warnaIkon('error'), 'error.main');
    assert.equal(warnaIkon('success'), 'success.main');
    assert.equal(warnaIkon('info'), 'info.main');
  });
});

describe('isian dari slot', () => {
  it('satu klik: tanggal mulai dan selesai sama', () => {
    assert.deepEqual(isianDariSlot([keDate('2026-12-17')]), { tanggal_mulai: '2026-12-17', tanggal_selesai: '2026-12-17' });
  });

  it('seret: rentang dari tanggal pertama sampai terakhir, walau urutan terbalik', () => {
    const slot = ['2026-12-16', '2026-12-15', '2026-12-14'].map(keDate);
    assert.deepEqual(isianDariSlot(slot), { tanggal_mulai: '2026-12-14', tanggal_selesai: '2026-12-16' });
  });

  it('slot kosong menghasilkan isian kosong', () => {
    assert.deepEqual(isianDariSlot([]), { tanggal_mulai: '', tanggal_selesai: '' });
  });
});

describe('pembantu tanggal', () => {
  it('bolak-balik Date dan string tanpa bergeser, dan bulan diturunkan dari tanggal', () => {
    assert.equal(keYMD(keDate('2026-12-31')), '2026-12-31');
    assert.equal(keBulan(keDate('2026-12-31')), '2026-12');
    assert.equal(keDate('bukan'), null);
    assert.equal(keBulan(null), null);
  });

  it('nama sel tanggal untuk pembaca layar', () => {
    assert.equal(namaSelTanggal('2026-12-17'), 'Tambah agenda pada Kamis, 17 Des 2026');
    assert.equal(namaSelTanggal('2026-12-20', { libur: true }), 'Tambah agenda pada Minggu, 20 Des 2026. Libur mingguan');
    assert.equal(
      namaSelTanggal('2027-01-03', { luarSemester: true }),
      'Tambah agenda pada Minggu, 3 Jan 2027. Di luar semester',
    );
  });
});

describe('isian awal dialog', () => {
  it('Ubah memakai isian agenda apa adanya', () => {
    assert.deepEqual(isianAwalDialog(agenda(), null), {
      jenis: 'KEGIATAN', sifat_hari: 'MASUK_NON_KBM', jam_pulang: '', judul: 'Classmeeting',
      tanggal_mulai: '2026-12-14', tanggal_selesai: '2026-12-16',
    });
  });

  it('Tambah dari slot: libur sekolah bawaan dengan tanggal terisi', () => {
    assert.deepEqual(isianAwalDialog(null, { tanggal_mulai: '2026-12-14', tanggal_selesai: '2026-12-16' }), {
      jenis: 'LIBUR_SEKOLAH', sifat_hari: 'LIBUR', jam_pulang: '', judul: '',
      tanggal_mulai: '2026-12-14', tanggal_selesai: '2026-12-16',
    });
  });

  it('jalan pintas Tetap masuk: jenis TETAP_MASUK dengan sifat masuk ada pelajaran, satu tanggal', () => {
    assert.deepEqual(
      isianAwalDialog(null, { jenis: 'TETAP_MASUK', tanggal_mulai: '2026-12-25', tanggal_selesai: '2026-12-25' }),
      {
        jenis: 'TETAP_MASUK', sifat_hari: 'MASUK_KBM', jam_pulang: '', judul: '',
        tanggal_mulai: '2026-12-25', tanggal_selesai: '2026-12-25',
      },
    );
  });

  it('tanpa slot sama sekali: tanggal kosong', () => {
    const awal = isianAwalDialog(null, null);
    assert.equal(awal.tanggal_mulai, '');
    assert.equal(awal.tanggal_selesai, '');
  });
});

describe('batang Pulang Cepat', () => {
  const susun = (ubah) => susunBatang({ agenda: [agenda({ judul: 'Rapat dinas', ...ubah })], hari: [] })[0];

  it('jam pulang di depan tulisan batang dan ikut nama aksesibel; judul untuk pencarian tetap asli', () => {
    const b = susun({ sifat_hari: 'PULANG_CEPAT', jam_pulang: '11.00' });
    assert.equal(b.title, 'Pulang 11.00: Rapat dinas');
    assert.equal(b.resource.judul, 'Rapat dinas');
    assert.equal(b.resource.ikon, 'IconClock');
    assert.match(b.resource.nama, /14 Des 2026 sampai 16 Des 2026, pulang 11\.00$/);
  });

  it('tanpa jam, atau sifat lain yang masih membawa jam, tulisannya apa adanya', () => {
    for (const ubah of [{ sifat_hari: 'PULANG_CEPAT' }, { sifat_hari: 'MASUK_KBM', jam_pulang: '11.00' }]) {
      const b = susun(ubah);
      assert.equal(b.title, 'Rapat dinas');
      assert.doesNotMatch(b.resource.nama, /pulang/);
    }
  });
});

describe('format kisi tampilan Bulan', () => {
  it('lebar besar memakai nama hari penuh, lebar sempit singkatan agar tidak terpotong', () => {
    assert.deepEqual(formatKisi(false), { dateFormat: 'd', weekdayFormat: 'EEEE' });
    assert.deepEqual(formatKisi(true), { dateFormat: 'd', weekdayFormat: 'EEE' });
    assert.deepEqual(formatKisi(), formatKisi(false));
  });

  it('pola date-fns Indonesia menghasilkan Selasa dan Kamis penuh, dan Sel dan Kam singkat (kontrol positif)', async () => {
    const { format } = await import('date-fns');
    const { id } = await import('date-fns/locale');
    const selasa = new Date(2026, 11, 8);
    const kamis = new Date(2026, 11, 10);
    assert.equal(format(selasa, formatKisi(false).weekdayFormat, { locale: id }), 'Selasa');
    assert.equal(format(kamis, formatKisi(false).weekdayFormat, { locale: id }), 'Kamis');
    assert.equal(format(selasa, formatKisi(true).weekdayFormat, { locale: id }), 'Sel');
    assert.equal(format(kamis, formatKisi(true).weekdayFormat, { locale: id }), 'Kam');
    assert.equal(format(new Date(2026, 11, 1), formatKisi(true).dateFormat, { locale: id }), '1');
  });
});
