// Aturan tampilan PMB rinci (K3-B): gelombang bertanggal dan berkuota, kelengkapan dokumen, perlu perhatian, pendaftar per hari.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { csvPmbRinci, susunPmbRinci } from './aturanPmb.js';

const HARI = Array.from({ length: 14 }, (_, i) => ({ tanggal: `2027-01-${String(i + 12).padStart(2, '0')}`, jumlah: i === 13 ? 5 : i % 3 }));

const jawaban = (data, meta = { zona: 'Asia/Jakarta' }) => ({ data: { periode: { id: 'p', nama: 'PMB 2027' }, ...data }, meta });

const GELOMBANG = [
  { id: 'g1', nama: 'Gelombang 1', total_pendaftar: 94, tanggal_mulai: '2026-11-02', tanggal_selesai: '2026-12-31', status: 'selesai', kuota: 120, kuota_sumber: 'gelombang' },
  { id: 'g2', nama: 'Gelombang 2', total_pendaftar: 64, tanggal_mulai: '2027-01-04', tanggal_selesai: '2027-02-28', status: 'berjalan', kuota: 120, kuota_sumber: 'jalur' },
  { id: 'g3', nama: 'Gelombang 3', total_pendaftar: 0, tanggal_mulai: '2027-03-01', tanggal_selesai: '2027-04-30', status: 'akan_datang', kuota: null, kuota_sumber: null },
];

const DOKUMEN = [
  { jenis: 'PAS_FOTO', label: 'Pas foto', wajib_untuk: 'semua', menunggu: 12, disetujui: 130, perlu_perbaikan: 1, belum_diunggah: 15 },
  { jenis: 'KARTU_KELUARGA', label: 'Kartu keluarga', wajib_untuk: 'semua', menunggu: 0, disetujui: 0, perlu_perbaikan: 0, belum_diunggah: 0 },
];

const LENGKAP = {
  gelombang: GELOMBANG,
  dokumen: DOKUMEN,
  perlu_perhatian: {
    berkas_menunggu_lama: 8, perlu_perbaikan_belum_diunggah_ulang: 7, tertua_menunggu_pada: '2027-01-05T03:00:00.000Z', ambang_hari: 3,
  },
  pendaftar_per_hari: HARI,
  baru_hari_ini: 5,
};

describe('susunPmbRinci: keadaan', () => {
  it('tanpa periode aktif: tidak aktif', () => {
    assert.deepEqual(susunPmbRinci({ data: null, meta: { status: 'tidak_aktif' } }), { aktif: false });
    assert.deepEqual(susunPmbRinci(undefined), { aktif: false });
  });

  it('server lama (tanpa kunci K3): aktif, semua bagian kosong, tanpa galat', () => {
    const r = susunPmbRinci(jawaban({ total_pendaftar: 3, gelombang: [{ id: 'g', nama: 'Gelombang 1', total_pendaftar: 3 }] }));
    assert.equal(r.aktif, true);
    assert.equal(r.dokumen.length, 0);
    assert.equal(r.perhatian.length, 0);
    assert.equal(r.harian, null);
    assert.equal(r.gelombang[0].kuota, null);
    assert.equal(r.gelombang[0].persen, null);
    assert.equal(r.gelombang[0].tag, null);
    assert.equal(r.gelombang[0].rentang, null);
    assert.equal(r.gelombang[0].kaki, null);
  });
});

describe('susunPmbRinci: gelombang', () => {
  const g = susunPmbRinci(jawaban(LENGKAP)).gelombang;

  it('tag status, rentang tanggal, angka dan persen kuota', () => {
    assert.deepEqual(g.map((x) => x.tag), ['Ditutup', 'Dibuka', 'Akan dibuka']);
    assert.deepEqual(g.map((x) => x.rentang), ['2 Nov sampai 31 Des 2026', '4 Jan sampai 28 Feb 2027', '1 Mar sampai 30 Apr 2027']);
    assert.deepEqual(g.map((x) => x.total), [94, 64, 0]);
    assert.deepEqual(g.map((x) => x.kuota), [120, 120, null]);
    assert.deepEqual(g.map((x) => x.persen), [78, 53, null]);
    assert.deepEqual(g.map((x) => x.lebar), [78.3, 53.3, 0]);
  });

  it('kaki memakai tanggal hari ini dari deret pendaftar (tanpa jam mesin)', () => {
    // hari ini = 2027-01-25 (titik terakhir)
    assert.deepEqual(g.map((x) => x.kaki), ['Ditutup 31 Desember 2026', 'Ditutup 34 hari lagi', 'Dibuka 35 hari lagi']);
  });

  it('kuota nol atau tanggal sebagian: persen null, rentang sebagian', () => {
    const r = susunPmbRinci(jawaban({
      ...LENGKAP,
      gelombang: [
        { id: 'a', nama: 'A', total_pendaftar: 4, kuota: 0, status: 'berjalan', tanggal_mulai: '2027-01-04', tanggal_selesai: null },
        { id: 'b', nama: 'B', total_pendaftar: 4, kuota: 10, status: 'selesai', tanggal_mulai: null, tanggal_selesai: '2027-01-10' },
        { id: 'c', nama: 'C', total_pendaftar: 4, kuota: 10, status: 'tidak dikenal', tanggal_mulai: null, tanggal_selesai: null },
      ],
    })).gelombang;
    assert.deepEqual(r.map((x) => x.persen), [null, 40, 40]);
    assert.deepEqual(r.map((x) => x.rentang), ['Mulai 4 Jan 2027', 'Sampai 10 Jan 2027', null]);
    assert.equal(r[2].tag, null);
    assert.equal(r[0].kaki, null);
  });

  it('kuota melebihi 100 persen: bilah dipotong 100, angka apa adanya', () => {
    const [x] = susunPmbRinci(jawaban({ ...LENGKAP, gelombang: [{ id: 'a', nama: 'A', total_pendaftar: 150, kuota: 100, status: 'berjalan' }] })).gelombang;
    assert.equal(x.persen, 150);
    assert.equal(x.lebar, 100);
  });

  it('tanpa nama memakai Gelombang n; tanpa total memakai null', () => {
    const [x] = susunPmbRinci(jawaban({ ...LENGKAP, gelombang: [{ id: 'a' }] })).gelombang;
    assert.equal(x.nama, 'Gelombang 1');
    assert.equal(x.total, null);
  });
});

describe('susunPmbRinci: dokumen', () => {
  const d = susunPmbRinci(jawaban(LENGKAP)).dokumen;

  it('disetujui dari total, persen, bagian bilah, dan keterangan hanya yang lebih dari nol', () => {
    assert.equal(d[0].label, 'Pas foto');
    assert.equal(d[0].total, 158);
    assert.equal(d[0].persen, 82);
    assert.equal(d[0].ringkas, '130 dari 158 disetujui');
    assert.deepEqual(d[0].bagian.map((b) => [b.kunci, b.n]), [['disetujui', 130], ['menunggu', 12], ['perbaikan', 1], ['belum', 15]]);
    assert.deepEqual(d[0].tambahan.map((b) => [b.n, b.teks]), [[12, 'menunggu'], [1, 'perbaikan'], [15, 'belum diunggah']]);
  });

  it('semua nol: persen "-" (null), tanpa keterangan tambahan', () => {
    assert.equal(d[1].total, 0);
    assert.equal(d[1].persen, null);
    assert.equal(d[1].tambahan.length, 0);
  });
});

describe('susunPmbRinci: perlu perhatian', () => {
  it('berkas menunggu lama memakai ambang dari server dan tanggal tertua; perbaikan; kuota gelombang berjalan', () => {
    const p = susunPmbRinci(jawaban(LENGKAP)).perhatian;
    assert.deepEqual(p.map((x) => x.judul), [
      '8 berkas menunggu verifikasi lebih dari 3 hari',
      '7 berkas perlu diperbaiki',
      'Kuota Gelombang 2 terisi 53%',
    ]);
    assert.equal(p[0].rincian, 'Antrean tertua sejak 5 Jan 2027.');
    assert.equal(p[1].rincian, 'Panitia sudah meminta perbaikan. Menunggu orang tua mengunggah ulang.');
    assert.equal(p[2].rincian, '64 dari 120 pendaftar.');
  });

  it('angka nol dibuang; tanggal tertua null: tanpa baris rincian tanggal', () => {
    const p = susunPmbRinci(jawaban({
      ...LENGKAP,
      gelombang: [],
      perlu_perhatian: { berkas_menunggu_lama: 2, perlu_perbaikan_belum_diunggah_ulang: 0, tertua_menunggu_pada: null, ambang_hari: 3 },
    })).perhatian;
    assert.equal(p.length, 1);
    assert.equal(p[0].judul, '2 berkas menunggu verifikasi lebih dari 3 hari');
    assert.equal(p[0].rincian, null);
  });

  it('tertua menurut zona sekolah (WITA): 2027-01-05T17:00Z jatuh pada 6 Jan', () => {
    const p = susunPmbRinci(jawaban({
      ...LENGKAP, perlu_perhatian: { berkas_menunggu_lama: 1, perlu_perbaikan_belum_diunggah_ulang: 0, tertua_menunggu_pada: '2027-01-05T17:00:00.000Z', ambang_hari: 3 },
    }, { zona: 'Asia/Makassar' })).perhatian;
    assert.equal(p[0].rincian, 'Antrean tertua sejak 6 Jan 2027.');
  });

  it('tanpa ambang_hari dari server: tidak mengarang angka, kalimat tanpa jumlah hari', () => {
    const p = susunPmbRinci(jawaban({ ...LENGKAP, perlu_perhatian: { berkas_menunggu_lama: 2 } })).perhatian;
    assert.equal(p[0].judul, '2 berkas menunggu verifikasi lebih lama dari batas');
  });
});

describe('susunPmbRinci: pendaftar per hari', () => {
  const h = susunPmbRinci(jawaban(LENGKAP)).harian;

  it('14 titik, hari ini ditandai, awal dan akhir, jumlah dan rata-rata', () => {
    assert.equal(h.titik.length, 14);
    assert.equal(h.titik.filter((t) => t.hariIni).length, 1);
    assert.equal(h.titik[13].hariIni, true);
    assert.equal(h.awal, '12 Jan');
    assert.equal(h.akhir, 'Hari ini, 25 Jan');
    assert.equal(h.jumlah, HARI.reduce((s, t) => s + t.jumlah, 0));
    assert.equal(h.rata, '1,2');
  });

  it('tinggi batang relatif terhadap terbesar, minimal 4 persen', () => {
    assert.equal(h.titik[13].tinggi, 100);
    assert.equal(h.titik[0].tinggi, 4);
    assert.equal(h.titik[2].tinggi, 40);
  });

  it('semua nol: semua batang 4 persen, rata-rata 0,0', () => {
    const r = susunPmbRinci(jawaban({ ...LENGKAP, pendaftar_per_hari: HARI.map((t) => ({ ...t, jumlah: 0 })) })).harian;
    assert.ok(r.titik.every((t) => t.tinggi === 4));
    assert.equal(r.rata, '0,0');
  });
});

describe('csvPmbRinci', () => {
  it('berisi hitungan yang tampil saja, tanpa nama orang', () => {
    const teks = csvPmbRinci(susunPmbRinci(jawaban(LENGKAP)));
    const baris = teks.split('\r\n');
    assert.ok(baris.includes('"Gelombang","Mulai","Selesai","Status","Pendaftar","Kuota"'));
    assert.ok(baris.includes('"Gelombang 2","2027-01-04","2027-02-28","Dibuka","64","120"'));
    assert.ok(baris.includes('"Gelombang 3","2027-03-01","2027-04-30","Akan dibuka","0","-"'));
    assert.ok(baris.includes('"Dokumen","Disetujui","Menunggu","Perlu perbaikan","Belum diunggah"'));
    assert.ok(baris.includes('"Pas foto","130","12","1","15"'));
    assert.ok(baris.includes('"Tanggal","Pendaftar baru"'));
    assert.ok(baris.includes('"2027-01-25","5"'));
    assert.ok(teks.endsWith('\r\n'));
  });
});

describe('tanggal berbentuk timestamp ISO dinormalisasi (tinjauan K3)', () => {
  const ISO = (tanggal) => `${tanggal}T00:00:00.000Z`;
  const respons = (tanggalHarian, mulai = '2027-01-04', selesai = '2027-02-28') => ({
    meta: { zona: 'Asia/Jakarta' },
    data: {
      periode: { id: 'p', nama: 'PMB 2027' },
      total_pendaftar: 3,
      gelombang: [{ id: 'g1', nama: 'Gelombang 1', total_pendaftar: 3, tanggal_mulai: mulai, tanggal_selesai: selesai, status: 'berjalan', kuota: 10, kuota_sumber: 'gelombang' }],
      pendaftar_per_hari: [{ tanggal: tanggalHarian[0], jumlah: 1 }, { tanggal: tanggalHarian[1], jumlah: 3 }],
    },
  });

  it('pendaftar per hari memakai tanggal polos: tanpa NaN, hari ini terbaca, kaki gelombang dihitung', () => {
    const polos = susunPmbRinci(respons(['2027-01-24', '2027-01-25']));
    const iso = susunPmbRinci(respons([ISO('2027-01-24'), ISO('2027-01-25')]));
    assert.deepEqual(iso.harian.titik.map((t) => t.tanggal), ['2027-01-24', '2027-01-25']);
    assert.equal(iso.harian.hariIni, '2027-01-25');
    assert.equal(iso.harian.akhir, polos.harian.akhir);
    assert.deepEqual(iso.harian.titik.map((t) => t.teks), polos.harian.titik.map((t) => t.teks));
    assert.equal(iso.gelombang[0].kaki, polos.gelombang[0].kaki);
    assert.doesNotMatch(JSON.stringify(iso), /NaN|T00:00/);
  });

  it('tanggal gelombang berupa ISO juga terbaca', () => {
    const iso = susunPmbRinci(respons([ISO('2027-01-24'), ISO('2027-01-25')], ISO('2027-01-04'), ISO('2027-02-28')));
    assert.equal(iso.gelombang[0].kaki, 'Ditutup 34 hari lagi');
  });
});
