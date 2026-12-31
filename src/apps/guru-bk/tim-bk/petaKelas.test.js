// Peta kelas Tim BK: pemilih guru BK berada di kolom kanan pada tiap baris, dengan atau tanpa label "Belum ada guru".
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, renderDangkal } from '../../../utils/ujiKomponen.js';

let m;
before(async () => {
  m = await muatModulUji({ peta: 'src/apps/guru-bk/tim-bk/PetaKelas.jsx', token: 'src/apps/guru-bk/tampilan/tokenBk.js' });
});

const KELAS = [
  { id: 1, nama: 'X-1', tingkat: 'X', bk: { id: 'bk-a', nama: 'Guru Satu' } },
  { id: 2, nama: 'X-2', tingkat: 'X', bk: null },
];
const baris = (bolehKelola) => {
  globalThis.__uji = {};
  const kosong = () => {};
  const pohon = renderDangkal(m.peta.default, {
    kelas: KELAS, anggota: [], bolehKelola, onPilihBk: kosong, onTampilkanSemua: kosong, onToggleAktif: kosong, onAturKelas: kosong,
  }).render();
  return cariSemua(pohon, (el) => el.props.component === 'li');
};
// Anak terakhir baris: pemilih (boleh kelola) atau nama guru BK.
const kanan = (li) => li.props.children.filter(Boolean).at(-1);

describe('Peta kelas: kolom guru BK', () => {
  for (const bolehKelola of [true, false]) {
    it(`${bolehKelola ? 'pemilih' : 'nama guru'} di kolom ketiga pada tiap baris; di ponsel kembali satu kolom`, () => {
      const daftar = baris(bolehKelola);
      assert.equal(daftar.length, 2);
      for (const li of daftar) {
        const sel = kanan(li);
        if (bolehKelola) assert.ok(cariNama(sel, 'Dropdown'));
        assert.equal(sel.props.sx.gridColumn, 3);
        assert.equal(sel.props.sx[m.token.PONSEL_BK].gridColumn, 'auto');
      }
    });
  }
});
