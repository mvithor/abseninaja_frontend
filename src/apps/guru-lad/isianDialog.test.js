// Halaman kelas digambar ulang saat sinkron berjalan dan sesudah datanya dimuat ulang. Dialog isian yang sedang terbuka
// hanya mengisi ulang saat dibuka, bukan setiap induknya memberi objek `awal` baru, supaya ketikan guru tidak hilang.
import { before, test } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal } from '../../utils/ujiKomponen.js';

let m;
before(async () => {
  m = await muatModulUji(
    {
      umum: 'src/apps/guru-lad/komponen/FormDialog.jsx',
      proyek: 'src/apps/guru-lad/proyek/ProyekFormDialog.jsx',
      pertemuan: 'src/apps/guru-lad/kehadiran/PertemuanFormDialog.jsx',
    },
    { tiruan: { '(^|/)axiosInstance(\\.js)?$': 'export default {};', '(^|/)utils/unggah(\\.js)?$': 'export const kirimUnggah = () => {};' } },
  );
});

const diam = () => {};

/** Buka dialog, ketik pada isian pertama, gambar ulang dengan `awal` baru berisi sama, lalu tutup dan buka lagi. */
function jalan(komponen, props, awal, ketikan) {
  const r = renderDangkal(komponen, { ...props, buka: true, awal: awal() });
  const isian = () => cariSemua(r.render(), (_e, n) => n === 'KolomIsian')[0].props;
  const mula = isian().value;
  isian().onChange({ target: { value: ketikan } });
  r.render({ ...props, buka: true, awal: awal() });
  const sesudahGambarUlang = isian().value;
  r.render({ ...props, buka: false, awal: awal() });
  r.render({ ...props, buka: true, awal: awal() });
  return { mula, sesudahGambarUlang, dibukaLagi: isian().value };
}

test('FormDialog (ubah TP, lingkup materi, murid)', () => {
  const hasil = jalan(
    m.umum.default,
    { judul: 'Ubah TP', bidang: [{ kunci: 'rumusan', label: 'Rumusan' }], onSimpan: diam, onTutup: diam },
    () => ({ rumusan: 'lama' }),
    'sedang diketik',
  );
  assert.deepEqual(hasil, { mula: 'lama', sesudahGambarUlang: 'sedang diketik', dibukaLagi: 'lama' });
});

test('ProyekFormDialog', () => {
  const hasil = jalan(
    m.proyek.default,
    { judul: 'Ubah proyek', onSimpan: diam, onTutup: diam },
    () => ({ nama: 'lama', jenis: 'INDIVIDU' }),
    'sedang diketik',
  );
  assert.deepEqual(hasil, { mula: 'lama', sesudahGambarUlang: 'sedang diketik', dibukaLagi: 'lama' });
});

test('PertemuanFormDialog', () => {
  const hasil = jalan(
    m.pertemuan.default,
    {
      judul: 'Ubah pertemuan', hariIni: '2026-12-01', zona: 'Asia/Jakarta', pertemuan: [], lm: [], onSimpan: diam, onTutup: diam,
    },
    () => ({ tanggal: '2026-11-02', lingkup_materi_id: null }),
    '2026-11-09',
  );
  assert.deepEqual(hasil, { mula: '2026-11-02', sesudahGambarUlang: '2026-11-09', dibukaLagi: '2026-11-02' });
});
