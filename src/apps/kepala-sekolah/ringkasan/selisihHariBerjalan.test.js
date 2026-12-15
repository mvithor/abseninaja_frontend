// Keputusan pemilik 15 Des: selama hari berjalan (belum final) baris selisih "dari kemarin" tidak tampil, seperti dasbor admin.
// Sesudah hari final tampil seperti semula; "Sama" juga hanya pada hari final.
import { readFileSync } from 'node:fs';
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, namaElemen, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';
import { hariSudahFinal } from './aturanK1.js';

const AKAR = 'src/apps/kepala-sekolah/ringkasan';
let m;
before(async () => { m = await muatModulUji({ angka: `${AKAR}/AngkaUtama.jsx` }); });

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
const baris = (pohon) => cariSemua(pohon, (el) => el.type === 'div' && /(^| )kx-d( |$)/.test(el.props?.className ?? '')).map(teksPohon);

describe('hariSudahFinal: penanda hari final untuk kartu ringkasan', () => {
  const dasar = { zona: 'Asia/Jakarta', tanggal: '2027-01-25', jamFinal: '19:00' };
  it('sebelum jam final belum, tepat dan sesudahnya sudah (WIB)', () => {
    assert.equal(hariSudahFinal({ ...dasar, diperbaruiPada: '2027-01-25T11:59:00Z' }), false); // 18.59 WIB
    assert.equal(hariSudahFinal({ ...dasar, diperbaruiPada: '2027-01-25T12:00:00Z' }), true); // 19.00 WIB
    assert.equal(hariSudahFinal({ ...dasar, diperbaruiPada: '2027-01-25T14:00:00Z' }), true);
  });
  it('mengikuti zona sekolah (WIT lebih awal dari WIB)', () => {
    const j = { ...dasar, zona: 'Asia/Jayapura' };
    assert.equal(hariSudahFinal({ ...j, diperbaruiPada: '2027-01-25T09:59:00Z' }), false); // 18.59 WIT
    assert.equal(hariSudahFinal({ ...j, diperbaruiPada: '2027-01-25T10:00:00Z' }), true);
  });
  it('dihitung sesudah tanggalnya lewat: final; jam jawaban berdetik atau bertitik dibaca', () => {
    assert.equal(hariSudahFinal({ ...dasar, diperbaruiPada: '2027-01-25T17:30:00Z' }), true); // 26 Jan 00.30 WIB
    assert.equal(hariSudahFinal({ ...dasar, jamFinal: '19.00.30', diperbaruiPada: '2027-01-25T12:00:10Z' }), false);
  });
  it('tanpa jam final atau tanpa waktu hitung yang sah: belum final (selisih tidak tampil)', () => {
    for (const jamFinal of [null, undefined, '', 'sore']) assert.equal(hariSudahFinal({ ...dasar, jamFinal, diperbaruiPada: '2027-01-25T17:30:00Z' }), false, String(jamFinal));
    for (const diperbaruiPada of [null, undefined, '', 'bukan waktu']) assert.equal(hariSudahFinal({ ...dasar, diperbaruiPada }), false, String(diperbaruiPada));
  });
});

describe('baris selisih kartu murid', () => {
  const murid = { keadaan: 'angka', persen: 91.5, hadir: 183, wajib: 200, belum: 0 };
  const garis = (selisih) => ({ nilai: [90, 91.5], selisih, sebelum: '2027-01-24', terakhir: 90 });
  const kartu = (props) => gambar(m.angka.default, { murid, garis: garis(1.5), tanggal: '2027-01-25', userId: 1, meta: {}, memuat: {}, ...props });

  it('hari berjalan: tanpa panah naik, tanpa turun, tanpa Sama', () => {
    for (const selisih of [1.5, -2, 0]) assert.deepEqual(baris(kartu({ garis: garis(selisih), final: false })), [], String(selisih));
    assert.deepEqual(baris(kartu({ garis: garis(1.5) })), [], 'tanpa penanda = belum final');
  });
  it('hari final: panah naik, turun, dan Sama tampil seperti semula', () => {
    assert.match(baris(kartu({ garis: garis(1.5), final: true }))[0], /▲ \+1,5 poin dari kemarin/);
    assert.match(baris(kartu({ garis: garis(-2), final: true }))[0], /▼ -2 poin dari kemarin/);
    assert.match(baris(kartu({ garis: garis(0), final: true }))[0], /Sama.*dari kemarin/);
  });
  it('bagian lain kartu tetap: angka, keterangan, dan garis mini', () => {
    const teks = teksPohon(kartu({ final: false }));
    assert.match(teks, /91,5/);
    assert.match(teks, /183 dari 200 murid/);
  });
});

describe('baris selisih kartu pegawai dan sambungan halaman', () => {
  it('IsiPegawai meneruskan penanda final ke baris selisih', () => {
    const sumber = readFileSync(new URL('./AngkaUtama.jsx', import.meta.url), 'utf8');
    assert.match(sumber, /<Selisih garis=\{garis\} tanggal=\{tanggal\} final=\{final\} \/>/g);
    assert.equal((sumber.match(/<Selisih /g) ?? []).length, 2);
    assert.match(sumber, /<IsiPegawai [^>]*final=\{final\}/);
  });
  it('halaman Ringkasan menurunkan penanda dari diperbarui_pada dan jam_final /bantuan tanpa memuat panggilan per baris', () => {
    const halaman = readFileSync(new URL('../../../views/dashboard/KepalaSekolah.jsx', import.meta.url), 'utf8');
    assert.match(halaman, /hariSudahFinal\(\{/);
    assert.match(halaman, /kunciBantuan\(userId\)/);
    assert.match(halaman, /final=\{hariFinal\}/);
  });
});
