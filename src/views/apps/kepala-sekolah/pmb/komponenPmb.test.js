// Komponen PMB rinci (K3-B) dirender dangkal dengan isi dari aturanPmb. Data contoh hanya di berkas uji ini.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../../utils/ujiKomponen.js';
import { susunPmbRinci } from '../../../../apps/kepala-sekolah/aturanPmb.js';

let m;
before(async () => {
  m = await muatModulUji({
    gelombang: 'src/views/apps/kepala-sekolah/pmb/KartuGelombang.jsx',
    dokumen: 'src/views/apps/kepala-sekolah/pmb/KelengkapanDokumen.jsx',
    perhatian: 'src/views/apps/kepala-sekolah/pmb/PerluPerhatianPmb.jsx',
    harian: 'src/views/apps/kepala-sekolah/pmb/PendaftarPerHari.jsx',
  });
});

const HARI = Array.from({ length: 14 }, (_, i) => ({ tanggal: `2027-01-${String(i + 12).padStart(2, '0')}`, jumlah: i === 13 ? 5 : i % 3 }));
const isi = susunPmbRinci({
  data: {
    periode: { id: 'p', nama: 'PMB 2027' },
    gelombang: [
      { id: 'g2', nama: 'Gelombang 2', total_pendaftar: 64, tanggal_mulai: '2027-01-04', tanggal_selesai: '2027-02-28', status: 'berjalan', kuota: 120, kuota_sumber: 'jalur' },
      { id: 'g3', nama: 'Gelombang 3', total_pendaftar: 0, tanggal_mulai: '2027-03-01', tanggal_selesai: '2027-04-30', status: 'akan_datang', kuota: null, kuota_sumber: null },
    ],
    dokumen: [{ jenis: 'PAS_FOTO', label: 'Pas foto', wajib_untuk: 'semua', menunggu: 12, disetujui: 130, perlu_perbaikan: 0, belum_diunggah: 15 }],
    perlu_perhatian: { berkas_menunggu_lama: 8, perlu_perbaikan_belum_diunggah_ulang: 0, tertua_menunggu_pada: '2027-01-05T03:00:00.000Z', ambang_hari: 3 },
    pendaftar_per_hari: HARI,
    baru_hari_ini: 5,
  },
  meta: { zona: 'Asia/Jakarta' },
});

const kelas = (pohon, nama) => cariSemua(pohon, (el) => String(el.props?.className ?? '').split(' ').includes(nama));
const teksKelas = (pohon, nama) => kelas(pohon, nama).map(teksPohon);

describe('KartuGelombang', () => {
  it('nama, rentang, tag, angka besar, kuota, persen, bilah, dan kaki', () => {
    const r = renderDangkal(m.gelombang.default, { g: isi.gelombang[0] });
    const pohon = r.render();
    assert.equal(teksPohon(cariSemua(pohon, (el) => el.type === 'h2')[0]), 'Gelombang 2');
    assert.deepEqual(teksKelas(pohon, 'kx-sb'), ['4 Jan sampai 28 Feb 2027']);
    assert.match(teksPohon(pohon), /Dibuka/);
    const bg = kelas(pohon, 'bg')[0];
    assert.equal(teksPohon(bg), '64dari 120 kuota53%');
    const bilah = kelas(pohon, 'pm-pb')[0];
    assert.equal(bilah.props.role, 'img');
    assert.match(bilah.props['aria-label'], /64 dari 120/);
    const isiBilah = kelas(pohon, 'a')[0];
    assert.equal(isiBilah.props.style.width, '53.3%');
    assert.deepEqual(teksKelas(pohon, 'ft'), ['Ditutup 34 hari lagi']);
    r.bongkar();
  });

  it('tanpa data diterima per gelombang: tanpa baris Diterima, Menunggu, Perbaikan, dan tanpa tombol ingatkan', () => {
    const r = renderDangkal(m.gelombang.default, { g: isi.gelombang[0] });
    const pohon = r.render();
    assert.equal(kelas(pohon, 'mini').length, 0);
    assert.doesNotMatch(teksPohon(pohon), /Ingatkan|Diterima|Perbaikan/);
    assert.equal(cariSemua(pohon, (el) => el.type === 'button').length, 0);
    r.bongkar();
  });

  it('kuota kosong: "-" bukan 0, persen "-", bilah kosong, kartu redup untuk gelombang akan dibuka', () => {
    const r = renderDangkal(m.gelombang.default, { g: isi.gelombang[1] });
    const pohon = r.render();
    assert.equal(teksPohon(kelas(pohon, 'bg')[0]), '0kuota -' + '-');
    assert.equal(kelas(pohon, 'a')[0].props.style.width, '0%');
    assert.ok(String(pohon.props.className).split(' ').includes('off'));
    assert.deepEqual(teksKelas(pohon, 'ft'), ['Dibuka 35 hari lagi']);
    r.bongkar();
  });
});

describe('KelengkapanDokumen', () => {
  it('baris per jenis: nama, disetujui dari total, bilah bersegmen, keterangan lebih dari nol, persen', () => {
    const r = renderDangkal(m.dokumen.default, { dokumen: isi.dokumen });
    const pohon = r.render();
    const li = cariSemua(pohon, (el) => el.type === 'li');
    assert.equal(li.length, 1);
    assert.equal(teksPohon(kelas(li[0], 'nm')[0]), 'Pas foto130 dari 157 disetujui');
    assert.equal(teksPohon(kelas(li[0], 'ex')[0]), '12 menunggu15 belum diunggah');
    assert.equal(teksPohon(kelas(li[0], 'v')[0]), '83%');
    const segmen = cariSemua(kelas(li[0], 'pm-sb')[0], (el) => el.type === 'i');
    assert.deepEqual(segmen.map((s) => s.props.style.flex), [130, 12, 15]);
    r.bongkar();
  });

  it('jenis tanpa berkas sama sekali: persen "-"', () => {
    const kosong = susunPmbRinci({ data: { dokumen: [{ label: 'Rapor' }] }, meta: {} }).dokumen;
    const r = renderDangkal(m.dokumen.default, { dokumen: kosong });
    const pohon = r.render();
    assert.equal(teksPohon(kelas(pohon, 'v')[0]), '-');
    r.bongkar();
  });
});

describe('PerluPerhatianPmb', () => {
  it('baris judul dan rincian tanpa tombol; kosong menampilkan keadaan kosong', () => {
    const r = renderDangkal(m.perhatian.default, { butir: isi.perhatian });
    const pohon = r.render();
    const li = cariSemua(pohon, (el) => el.type === 'li');
    assert.equal(li.length, 2);
    assert.equal(teksPohon(li[1]), 'Kuota Gelombang 2 terisi 53%64 dari 120 pendaftar.');
    assert.equal(teksPohon(li[0]), '8 berkas menunggu verifikasi lebih dari 3 hariAntrean tertua sejak 5 Jan 2027.');
    assert.equal(cariSemua(pohon, (el) => el.type === 'button').length, 0);
    const kosong = renderDangkal(m.perhatian.default, { butir: [] }).render();
    assert.match(teksPohon(kosong), /Tidak ada yang perlu perhatian saat ini\./);
    r.bongkar();
  });
});

describe('PendaftarPerHari', () => {
  it('14 batang, hari ini bertanda, label awal dan akhir, ringkasan jumlah dan rata-rata', () => {
    const r = renderDangkal(m.harian.default, { harian: isi.harian });
    const pohon = r.render();
    const batang = kelas(pohon, 'c');
    assert.equal(batang.length, 14);
    assert.equal(batang.filter((b) => String(b.props.className).split(' ').includes('on')).length, 1);
    assert.equal(String(batang[13].props.className).includes('on'), true);
    assert.equal(batang[13].props.title, '25 Jan 2027: 5 pendaftar baru');
    assert.equal(cariSemua(batang[13], (el) => el.type === 'i')[0].props.style.height, '100%');
    assert.equal(teksPohon(kelas(pohon, 'pm-cx')[0]), '12 JanHari ini, 25 Jan');
    assert.equal(teksPohon(kelas(pohon, 'pm-cs')[0]), '17 pendaftar baru dalam 14 hari, rata-rata 1,2 per hari.');
    r.bongkar();
  });
});
