import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  JENIS_AGENDA, JUDUL_AGENDA_CADANGAN, agendaTerdekat, formatRentang, formatTanggal, gantiJenis, geserBulan, geserHari, hariIniDiZona,
  isianAgenda, jarakWaktu, judulAgendaTampil, keteranganPilihan, labelBulan, labelSifatHari, menyentuhLampau, rentangBulan, ringkasDampak,
  sifatUntukJenis, susunBadanAgenda, tambahKonfirmasiLampau, teksPeringatanPola, validasiAgenda,
} from './aturanAgenda.js';

const sah = (ubah = {}) => ({
  jenis: 'LIBUR_SEKOLAH', sifat_hari: 'LIBUR', judul: 'Libur semester ganjil',
  tanggal_mulai: '2026-12-21', tanggal_selesai: '2027-01-02', ...ubah,
});

describe('pasangan jenis dan sifat hari', () => {
  it('libur sekolah hanya LIBUR; tetap masuk ada pelajaran atau pulang cepat; jenis lain hari masuk', () => {
    const khusus = { LIBUR_SEKOLAH: ['LIBUR'], TETAP_MASUK: ['MASUK_KBM', 'PULANG_CEPAT'] };
    for (const { nilai } of JENIS_AGENDA) {
      assert.deepEqual(sifatUntukJenis(nilai), khusus[nilai] ?? ['MASUK_KBM', 'MASUK_NON_KBM', 'PULANG_CEPAT']);
    }
  });

  it('tetap masuk hanya satu tanggal', () => {
    const tetap = sah({ jenis: 'TETAP_MASUK', sifat_hari: 'MASUK_KBM' });
    assert.ok(validasiAgenda(tetap).tanggal_selesai);
    assert.deepEqual(validasiAgenda({ ...tetap, tanggal_selesai: tetap.tanggal_mulai }), {});
  });

  it('tetap masuk dua tanggal berturut-turut (selisih tepat satu hari) ditolak, termasuk lintas bulan dan tahun', () => {
    const tetap = sah({ jenis: 'TETAP_MASUK', sifat_hari: 'MASUK_KBM' });
    const pesan = 'Tetap masuk hanya untuk satu tanggal. Samakan dengan tanggal mulai.';
    for (const [mulai, selesai] of [['2026-12-21', '2026-12-22'], ['2026-12-31', '2027-01-01'], ['2028-02-28', '2028-02-29']]) {
      assert.deepEqual(
        validasiAgenda({ ...tetap, tanggal_mulai: mulai, tanggal_selesai: selesai }),
        { tanggal_selesai: pesan },
        `${mulai} sampai ${selesai}`,
      );
    }
    // Jenis lain tetap boleh dua hari: aturan satu tanggal hanya milik Tetap masuk.
    assert.deepEqual(validasiAgenda(sah({ tanggal_selesai: '2026-12-22' })), {});
  });

  it('mengganti jenis membetulkan sifat yang tidak cocok dan mempertahankan yang cocok', () => {
    assert.equal(gantiJenis(sah(), 'KEGIATAN').sifat_hari, 'MASUK_KBM');
    assert.equal(gantiJenis(sah({ jenis: 'KEGIATAN', sifat_hari: 'MASUK_NON_KBM' }), 'ADMINISTRASI').sifat_hari, 'MASUK_NON_KBM');
    assert.equal(gantiJenis(sah({ jenis: 'KEGIATAN', sifat_hari: 'MASUK_KBM' }), 'LIBUR_SEKOLAH').sifat_hari, 'LIBUR');
  });

  it('keterangan pilihan menyebut akibatnya; agenda biasa menunjuk ke Tetap masuk', () => {
    assert.match(keteranganPilihan('LIBUR_SEKOLAH', 'LIBUR'), /scan gerbang ditolak/);
    assert.match(keteranganPilihan('TETAP_MASUK', 'MASUK_KBM'), /Sekolah buka/);
    assert.match(keteranganPilihan('KEGIATAN', 'MASUK_KBM'), /tidak membuka sekolah/);
  });
});

describe('validasi isian agenda', () => {
  it('isian sah tanpa galat', () => {
    assert.deepEqual(validasiAgenda(sah()), {});
  });

  it('isian kosong: judul dan kedua tanggal diminta', () => {
    assert.deepEqual(Object.keys(validasiAgenda(isianAgenda(null))).sort(), ['judul', 'tanggal_mulai', 'tanggal_selesai']);
  });

  it('judul 3 sampai 120 huruf sesudah dipangkas', () => {
    assert.ok(validasiAgenda(sah({ judul: '  ab  ' })).judul);
    assert.equal(validasiAgenda(sah({ judul: 'abc' })).judul, undefined);
    assert.equal(validasiAgenda(sah({ judul: 'a'.repeat(120) })).judul, undefined);
    assert.ok(validasiAgenda(sah({ judul: 'a'.repeat(121) })).judul);
  });

  it('satu hari sah; selesai sebelum mulai dan tanggal yang tidak ada ditolak', () => {
    assert.deepEqual(validasiAgenda(sah({ tanggal_selesai: '2026-12-21' })), {});
    assert.ok(validasiAgenda(sah({ tanggal_selesai: '2026-12-20' })).tanggal_selesai);
    assert.ok(validasiAgenda(sah({ tanggal_mulai: '2027-02-30' })).tanggal_mulai);
  });

  it('batas 93 hari: tepat 93 diterima, 94 ditolak (salah ketik tahun)', () => {
    const mulai = '2027-01-01';
    assert.equal(validasiAgenda(sah({ tanggal_mulai: mulai, tanggal_selesai: geserHari(mulai, 92) })).tanggal_selesai, undefined);
    assert.ok(validasiAgenda(sah({ tanggal_mulai: mulai, tanggal_selesai: geserHari(mulai, 93) })).tanggal_selesai);
    assert.ok(validasiAgenda(sah({ tanggal_selesai: '2028-01-02' })).tanggal_selesai);
  });
});

describe('pulang cepat', () => {
  const pulang = (ubah = {}) => sah({
    jenis: 'KEGIATAN', sifat_hari: 'PULANG_CEPAT', jam_pulang: '11.00', judul: 'Rapat dinas', ...ubah,
  });

  it('jam pulang wajib dan berformat HH.mm seperti kontrak', () => {
    assert.deepEqual(validasiAgenda(pulang()), {});
    assert.deepEqual(validasiAgenda(pulang({ jam_pulang: '00.00' })), {});
    assert.deepEqual(validasiAgenda(pulang({ jam_pulang: '23.59' })), {});
    for (const jam of ['', undefined, '11:00', '24.00', '11.60', '9.00']) {
      assert.deepEqual(validasiAgenda(pulang({ jam_pulang: jam })), { jam_pulang: 'Isi jam pulang.' }, String(jam));
    }
  });

  it('jam_pulang hanya terkirim untuk Pulang Cepat, juga saat isian lama masih menyimpannya', () => {
    assert.equal(susunBadanAgenda(pulang()).jam_pulang, '11.00');
    for (const sifat of ['MASUK_KBM', 'MASUK_NON_KBM']) {
      assert.ok(!('jam_pulang' in susunBadanAgenda(pulang({ sifat_hari: sifat }))), sifat);
    }
    assert.ok(!('jam_pulang' in susunBadanAgenda(sah())));
  });

  it('mengubah agenda Pulang Cepat mempertahankan jamnya', () => {
    const lama = { ...pulang(), diperbarui_pada: '2026-12-01T00:00:00.000Z' };
    assert.equal(susunBadanAgenda(isianAgenda(lama), lama).jam_pulang, '11.00');
    assert.equal(isianAgenda({ ...lama, jam_pulang: null }).jam_pulang, '');
  });

  it('mengganti jenis mempertahankan pulang cepat bila cocok, dan melepasnya untuk libur', () => {
    assert.equal(gantiJenis(pulang(), 'TETAP_MASUK').sifat_hari, 'PULANG_CEPAT');
    assert.equal(gantiJenis(pulang(), 'LIBUR_SEKOLAH').sifat_hari, 'LIBUR');
  });

  it('keterangan menyebut batas akibatnya; hari libur diarahkan ke Tetap masuk', () => {
    assert.match(keteranganPilihan('KEGIATAN', 'PULANG_CEPAT'), /Scan pulang.*tidak ikut dipotong.*Tetap masuk/s);
    assert.match(keteranganPilihan('TETAP_MASUK', 'PULANG_CEPAT'), /Sekolah buka/);
    assert.doesNotMatch(keteranganPilihan('TETAP_MASUK', 'PULANG_CEPAT'), /tidak berlaku/);
  });

  it('label keadaan hari memuat jam bila ada', () => {
    assert.equal(labelSifatHari('PULANG_CEPAT', '11.00'), 'Pulang cepat, pulang 11.00');
    assert.equal(labelSifatHari('PULANG_CEPAT', null), 'Pulang cepat');
    assert.equal(labelSifatHari('MASUK_KBM', '11.00'), 'Masuk, ada pelajaran');
    assert.equal(labelSifatHari('SIFAT_BARU', null), 'SIFAT_BARU');
  });
});

describe('badan kiriman', () => {
  it('POST sesuai contoh kontrak; keterangan selalu null; tanpa bidang tambahan', () => {
    assert.deepEqual(susunBadanAgenda(sah({ judul: ' Libur semester ganjil ' })), {
      jenis: 'LIBUR_SEKOLAH', sifat_hari: 'LIBUR', judul: 'Libur semester ganjil', keterangan: null,
      tanggal_mulai: '2026-12-21', tanggal_selesai: '2027-01-02',
    });
  });

  it('PUT menyertakan diperbarui_pada persis seperti dari server', () => {
    const badan = susunBadanAgenda(sah(), { diperbarui_pada: '2026-12-12T03:10:00.000Z' });
    assert.equal(badan.diperbarui_pada, '2026-12-12T03:10:00.000Z');
  });

  it('konfirmasi lampau menambah konfirmasi_lampau dan alasan', () => {
    assert.deepEqual(tambahKonfirmasiLampau({ judul: 'x' }, '  salah tanggal  '), {
      judul: 'x', konfirmasi_lampau: true, alasan: 'salah tanggal',
    });
  });
});

describe('tanggal lampau', () => {
  const hariIni = '2026-12-11';
  it('hari ini bukan lampau; kemarin lampau', () => {
    assert.equal(menyentuhLampau(hariIni, { tanggal_mulai: '2026-12-11' }), false);
    assert.equal(menyentuhLampau(hariIni, { tanggal_mulai: '2026-12-10' }), true);
  });

  it('nilai lama ATAU baru yang lampau cukup; null diabaikan', () => {
    assert.equal(menyentuhLampau(hariIni, { tanggal_mulai: '2026-12-01' }, { tanggal_mulai: '2027-01-01' }), true);
    assert.equal(menyentuhLampau(hariIni, { tanggal_mulai: '2027-01-01' }, { tanggal_mulai: '2026-12-01' }), true);
    assert.equal(menyentuhLampau(hariIni, null, { tanggal_mulai: '2027-01-01' }), false);
  });

  it('hari ini mengikuti zona sekolah', () => {
    const saat = new Date('2026-12-11T16:30:00Z');
    assert.equal(hariIniDiZona('Asia/Jakarta', saat), '2026-12-11');
    assert.equal(hariIniDiZona('Asia/Jayapura', saat), '2026-12-12');
  });
});

describe('bulan dan format', () => {
  it('rentang satu bulan, termasuk Februari kabisat', () => {
    assert.deepEqual(rentangBulan('2026-12'), { dari: '2026-12-01', sampai: '2026-12-31' });
    assert.deepEqual(rentangBulan('2028-02'), { dari: '2028-02-01', sampai: '2028-02-29' });
  });

  it('geser bulan melewati pergantian tahun', () => {
    assert.equal(geserBulan('2026-12', 1), '2027-01');
    assert.equal(geserBulan('2027-01', -1), '2026-12');
    assert.equal(labelBulan('2027-01'), 'Januari 2027');
  });

  it('tanggal dan rentang berbahasa Indonesia', () => {
    assert.equal(formatTanggal('2026-12-25'), 'Jumat, 25 Des 2026');
    assert.equal(formatRentang('2026-12-25', '2026-12-25'), 'Jumat, 25 Des 2026');
    assert.equal(formatRentang('2026-12-21', '2027-01-02'), '21 Des 2026 sampai 2 Jan 2027');
    assert.equal(formatTanggal(null), '-');
  });
});

describe('peringatan pola mingguan dan dampak', () => {
  it('sesuai kode kontrak backend', () => {
    assert.match(teksPeringatanPola([{ kode: 'POLA_TIDAK_LENGKAP', hari: ['Sabtu'] }]), /hari Sabtu\./);
    assert.match(teksPeringatanPola([{ kode: 'POLA_TIDAK_LENGKAP', hari: ['Jumat', 'Sabtu'] }]), /Jumat dan Sabtu/);
    assert.match(teksPeringatanPola([{ kode: 'POLA_BERTENTANGAN', hari: ['Jumat'] }]), /masuk sekaligus libur/);
    assert.match(teksPeringatanPola([{ kode: 'POLA_BELUM_DIATUR' }]), /belum diatur/);
    assert.match(teksPeringatanPola([{ kode: 'NAMA_HARI_TIDAK_DIKENAL' }]), /tidak dikenali/);
  });

  it('kosong, kode lain, atau bentuk asing tidak menampilkan apa pun', () => {
    for (const nilai of [undefined, [], [{ kode: 'SEMESTER_TANPA_TANGGAL' }], [{ kode: 'POLA_TIDAK_LENGKAP', hari: [] }]]) {
      assert.equal(teksPeringatanPola(nilai), null);
    }
  });

  it('dampak menyebut jumlah dan bahwa catatan tidak diubah', () => {
    const hasil = ringkasDampak({ alpa_otomatis_sudah_ada: 12, tk_pegawai_otomatis_sudah_ada: 3 });
    assert.equal(hasil.adaCatatan, true);
    assert.match(hasil.teks, /12 alpa otomatis murid dan 3 Tanpa Keterangan otomatis pegawai/);
    assert.match(hasil.teks, /tidak dihapus atau diubah/);
  });

  it('dampak nol tetap diringkas; tanpa dampak tidak ada ringkasan', () => {
    assert.equal(ringkasDampak({ alpa_otomatis_sudah_ada: 0, tk_pegawai_otomatis_sudah_ada: 0 }).adaCatatan, false);
    assert.equal(ringkasDampak(null), null);
  });
});

describe('agenda terdekat', () => {
  const a = (mulai, selesai = mulai) => ({ id: mulai, tanggal_mulai: mulai, tanggal_selesai: selesai });
  const hariIni = '2026-12-11';

  it('membuang yang sudah selesai, mempertahankan yang sedang berlangsung, urut terdekat, dibatasi', () => {
    const daftar = [a('2027-01-05'), a('2026-12-01', '2026-12-05'), a('2026-12-10', '2026-12-12'), a('2026-12-11')];
    assert.deepEqual(agendaTerdekat(daftar, hariIni).map((x) => x.id), ['2026-12-10', '2026-12-11', '2027-01-05']);
    assert.equal(agendaTerdekat(daftar, hariIni, 1).length, 1);
  });

  it('butir tanpa tanggal sah diabaikan', () => {
    assert.deepEqual(agendaTerdekat([{}, null, a('2026-12-20')], hariIni).map((x) => x.id), ['2026-12-20']);
  });

  it('jarak waktu', () => {
    assert.equal(jarakWaktu(a('2026-12-11'), hariIni), 'Hari ini');
    assert.equal(jarakWaktu(a('2026-12-10', '2026-12-12'), hariIni), 'Sedang berlangsung');
    assert.equal(jarakWaktu(a('2026-12-12'), hariIni), 'Besok');
    assert.equal(jarakWaktu(a('2026-12-25'), hariIni), '14 hari lagi');
  });
});

describe('judul agenda untuk ditampilkan', () => {
  it('judul berisi dipakai apa adanya, tanpa dipangkas', () => {
    assert.equal(judulAgendaTampil('Asesmen sumatif'), 'Asesmen sumatif');
    assert.equal(judulAgendaTampil('  Rapat guru  '), '  Rapat guru  ');
  });

  it('null, undefined, kosong, dan hanya spasi memakai judul cadangan, tidak pernah kata "null"', () => {
    for (const kosong of [null, undefined, '', '   ', '\n\t']) {
      assert.equal(judulAgendaTampil(kosong), JUDUL_AGENDA_CADANGAN);
    }
    assert.equal(JUDUL_AGENDA_CADANGAN, 'Agenda tanpa judul');
    assert.doesNotMatch(judulAgendaTampil(null), /null/i);
  });

  it('judul berupa teks "null" yang sungguhan tidak diganti (kontrol positif)', () => {
    assert.equal(judulAgendaTampil('null'), 'null');
    assert.equal(judulAgendaTampil(0), '0');
  });
});
