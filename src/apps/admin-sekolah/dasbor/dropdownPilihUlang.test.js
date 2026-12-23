// Memilih lagi butir yang terpasang: seperti `select`, tidak boleh mengosongkan isian atau mengatur ulang saringan.
import { readFileSync, readdirSync } from 'node:fs';
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { cariSemua, muatModulUji, renderDangkal, pilihButirDropdown } from '../../../utils/ujiKomponen.js';

let M;
before(async () => {
  M = await muatModulUji({
    d: 'src/apps/admin-sekolah/dasbor/umum/Dropdown.jsx',
    daftar: 'src/apps/wali/masukan/PilihanDaftar.jsx',
    kerja: 'src/apps/wali/masukan/PilihPekerjaan.jsx',
    nilai: 'src/apps/wali/nilai/IsiNilai.jsx',
  });
});

const OPSI = [{ nilai: 'a', teks: 'Satu', dipilih: true }, { nilai: 'b', teks: 'Dua' }, { nilai: 'k', teks: 'Rentang khusus', dipilih: true, bisaDiulang: true }];
const elemen = (props) => {
  const dipanggil = [];
  return { dipanggil, type: M.d.default, props: { id: 'u', label: 'Uji', teks: 'Satu', opsi: OPSI, onPilih: (v) => dipanggil.push(v), ...props } };
};

describe('Dropdown: memilih lagi butir yang terpasang', () => {
  it('dengan abaikanPilihUlang tidak memanggil onPilih, kecuali butir lain atau butir bisaDiulang', () => {
    const d = elemen({ abaikanPilihUlang: true });
    pilihButirDropdown(d, 'a');
    assert.deepEqual(d.dipanggil, []);
    pilihButirDropdown(d, 'b');
    pilihButirDropdown(d, 'k');
    assert.deepEqual(d.dipanggil, ['b', 'k']);
  });

  it('lewat Enter dan Spasi pun sama, dan menunya tetap tertutup sesudahnya', () => {
    for (const key of ['Enter', ' ']) {
      const d = elemen({ abaikanPilihUlang: true });
      const r = renderDangkal(d.type, d.props);
      const cari = (cocok) => cariSemua(r.render(), cocok)[0];
      cari((el) => el.props.role === 'combobox' && el.props.onClick).props.onClick();
      cari((el, n) => n === 'Box' && el.props.onKeyDown).props.onKeyDown({ key, preventDefault: () => {} });
      assert.deepEqual(d.dipanggil, [], key);
      assert.equal(cari((_el, n) => n === 'Popover').props.open, false, key);
    }
  });

  it('pemakai lain tidak berubah: tanpa prop, pilih ulang tetap memanggil (pilih ganda melepas centang)', () => {
    const d = elemen({ ganda: true, tetapTerbuka: () => true });
    pilihButirDropdown(d, 'a');
    assert.deepEqual(d.dipanggil, ['a']);
  });
});

// Adapter pengganti select bawaan, sampai ke Dropdown nyata.
const dropdown = (komponen, props) => {
  const pohon = renderDangkal(komponen, props).render();
  return cariSemua(pohon, (_el, n) => n === 'Dropdown')[0];
};

describe('pengganti select bawaan', () => {
  it('pekerjaan: memilih lagi "Lainnya" tidak memanggil onChange, jadi teks bebas tidak hilang', () => {
    const ubah = [];
    const luar = renderDangkal(M.kerja.default, { id: 'k', label: 'Pekerjaan ayah', opsi: ['Petani'], nilai: 'Pengrajin', onChange: (v) => ubah.push(v) }).render();
    const daftar = cariSemua(luar, (_el, n) => n === 'PilihanDaftar')[0];
    pilihButirDropdown(dropdown(daftar.type, daftar.props));
    assert.deepEqual(ubah, []);
  });

  it('penghasilan dan rancangan nilai: nilai yang sama tidak memanggil, nilai lain memanggil', () => {
    const ubah = [];
    const daftar = dropdown(M.daftar.default, { id: 'p', label: 'Penghasilan', opsi: [{ kode: 'x', label: 'X' }, { kode: 'y', label: 'Y' }], nilai: 'x', onChange: (v) => ubah.push(v) });
    const semester = dropdown(M.nilai.PilihanRancangan, { label: 'Semester', nilai: 'genap', onUbah: (v) => ubah.push(v), opsi: [{ nilai: 'ganjil', label: 'Ganjil' }, { nilai: 'genap', label: 'Genap' }] });
    pilihButirDropdown(daftar);
    pilihButirDropdown(semester);
    assert.deepEqual(ubah, []);
    pilihButirDropdown(daftar, 'y');
    pilihButirDropdown(semester, 'ganjil');
    assert.deepEqual(ubah, ['y', 'ganjil']);
  });
});

describe('setiap pemakai Dropdown sudah diputuskan', () => {
  // Pemakai yang aman dipanggil ulang dengan nilai sama (hanya menyetel nilai itu lagi, atau pilih ganda).
  const AMAN = {
    'DialogSemuaKelas.jsx': 1, 'DialogUnduh.jsx': 1, 'DialogTambahPiket.jsx': 2, 'PilihKandidat.jsx': 1,
    'DialogBuatPengumuman.jsx': 1, 'KartuTren.jsx': 1, 'KehadiranPegawai.jsx': 2,
    // Tanpa butir terpasang: templat balasan BK selalu diterapkan, dan penambah kelas Tim BK selalu menambah.
    'PercakapanPelapor.jsx': 1, 'TimBkFormDialog.jsx': 1,
  };
  const src = fileURLToPath(new URL('../../../', import.meta.url));
  const berkas = readdirSync(src, { recursive: true }).filter((f) => f.endsWith('.jsx'));

  it('tiap <Dropdown memakai abaikanPilihUlang, kecuali yang terdaftar aman', () => {
    const tanpa = {};
    let jumlah = 0;
    for (const f of berkas) {
      const sumber = readFileSync(`${src}${f}`, 'utf8');
      for (const elemenSumber of sumber.match(/<Dropdown\b[\s\S]*?\/>/g) ?? []) {
        jumlah += 1;
        const nama = f.split('/').pop();
        if (!/\babaikanPilihUlang\b/.test(elemenSumber)) tanpa[nama] = (tanpa[nama] ?? 0) + 1;
      }
    }
    assert.ok(jumlah > 20, `hanya ${jumlah} pemakai terbaca`);
    assert.deepEqual(tanpa, AMAN);
  });

  it('"Rentang khusus" tetap dapat dibuka lagi walau sedang terpasang', () => {
    for (const f of ['views/apps/kepala-sekolah/kinerja-guru/KepalaKinerja.jsx', 'views/apps/kepala-sekolah/MuridPerluPerhatianPage.jsx']) {
      assert.match(readFileSync(`${src}${f}`, 'utf8'), /\bbisaDiulang:/, f);
    }
  });
});
