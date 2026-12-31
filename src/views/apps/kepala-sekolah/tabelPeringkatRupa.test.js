// Tabel peringkat guru memakai susunan grid rancangan (.kg-t-rank): avatar + (nama di atas, mapel atau status di bawah),
// nilai gabungan (angka, bilah, "N komponen") dan sel komponen (angka di atas pecahan) bertumpuk dengan jarak 6 px.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';
import { susunPeringkat } from '../../../apps/kepala-sekolah/aturanKinerjaGuru.js';

let m;
before(async () => { m = await muatModulUji({ tab: 'src/views/apps/kepala-sekolah/kinerja-guru/TabPeringkat.jsx' }); });

const K = (nilai, pembilang, penyebut) => ({ nilai, pembilang, penyebut });
const komponen = {
  kehadiran_mengajar: K(100, 30, 30), ketepatan_waktu: K(90, 27, 30), keterisian: K(96.7, 58, 60), perangkat_ajar: K(null, 0, 0),
  tugas_penilaian: { nilai: 58.3, tugas: K(50, 1, 2), penilaian: K(66.7, 2, 3) },
};
const baris = (id, nama, ubah = {}) => ({
  status: 'terperingkat', alasan: null, guru: { id, nama }, mapel: ['Bahasa Indonesia'], kepala_sekolah: false, slot_wajib: 30, slot_hadir: 30,
  hari_efektif: 10, slot_belum_final: 0, komponen, gabungan: { nilai: 87.1, komponen_dipakai: 4 },
  peringkat: { gabungan: id, kehadiran_mengajar: 1, ketepatan_waktu: 3, keterisian: 1, perangkat_ajar: null, tugas_penilaian: 2 }, ...ubah,
});
const isi = () => susunPeringkat({
  data: [baris(1, 'Drs. Bambang Suryadi, M.Pd.'), baris(2, 'Reza Mahendra', { status: 'belum_cukup_data', alasan: 'DATA_BELUM_CUKUP', gabungan: { nilai: null, komponen_dipakai: 0 }, peringkat: null })],
  meta: { periode: { dari: '2026-12-01', sampai: '2026-12-14' } },
}, { komponen: 'gabungan' });
const gambar = () => renderDangkal(m.tab.TabelPeringkat, { isi: isi(), onBuka: () => {} }).render();
const kelas = (el) => String(el.props?.className ?? '').split(' ');
const dengan = (pohon, nama, tipe = 'div') => cariSemua(pohon, (e) => e.type === tipe && kelas(e).includes(nama));

describe('tabel peringkat guru (rancangan .kg-t-rank)', () => {
  it('grid ber-role table dengan kepala dan baris; baris bisa difokus dan dibuka', () => {
    const pohon = gambar();
    const tabel = dengan(pohon, 'kg-t-rank')[0];
    assert.equal(tabel.props.role, 'table');
    assert.equal(dengan(pohon, 'kg-h').length, 1);
    const baru = dengan(pohon, 'kg-r');
    assert.equal(baru.length, 2);
    assert.equal(baru[0].props.tabIndex, 0);
    assert.equal(baru[0].props.role, 'row');
  });

  it('kolom komponen mengikuti jumlah komponen yang tampil (Ketepatan waktu tetap tersembunyi)', () => {
    const tabel = dengan(gambar(), 'kg-t-rank')[0];
    assert.match(tabel.props.style['--c'], /repeat\(4,minmax\(76px,\.7fr\)\)/);
    assert.doesNotMatch(teksPohon(gambar()), /Ketepatan waktu/);
  });

  it('sel guru: avatar di kiri, nama di atas mapel dalam satu kolom (bukan mapel di bawah avatar)', () => {
    const who = dengan(gambar(), 'who', 'span')[0];
    const [avatar, kolom] = who.props.children;
    assert.ok(kelas(avatar).includes('ph-av'));
    const teks = teksPohon(kolom);
    assert.match(teks, /Drs\. Bambang Suryadi, M\.Pd\./);
    assert.match(teks, /Bahasa Indonesia/);
    assert.equal(cariSemua(kolom, (e) => e.type === 'b').length, 1);
  });

  it('nilai gabungan: angka, bilah, lalu jumlah komponen; tanpa nilai "belum berlaku" tanpa bilah', () => {
    const gb = dengan(gambar(), 'gb', 'span');
    assert.match(teksPohon(gb[0]), /87,1.*4 komponen/);
    assert.equal(dengan(gb[0], 'kg-bar', 'span').length, 1);
    assert.equal(dengan(gb[1], 'kg-bar', 'span').length, 0);
    assert.match(teksPohon(gb[1]), /belum berlaku/);
  });

  it('sel komponen: angka di atas pecahan; komponen tanpa nilai memakai "belum berlaku"', () => {
    const cm = dengan(gambar(), 'cm', 'span').filter((e) => e.props.role === 'cell');
    assert.match(teksPohon(cm[0]), /100,0.*30\/30/);
    assert.match(teksPohon(cm[2]), /belum berlaku/);
  });
});
