// Rekaman dan berkas biner, dimuat malas per peran lewat Vite. Hanya diimpor kode demo.
// Folder `rekaman/` atau `berkas/` yang kosong atau belum ada menghasilkan daftar kosong dan build tetap berhasil.

import daftarPeranSemua from './peran.json';
import { namaDariJalur, peranTersedia } from './peran.js';
import { buatToko } from './adapter.js';

const REKAMAN = import.meta.glob('./rekaman/*.json', { import: 'default' });
// Berkas biner dimuat sebagai modul berisi `data:`, BUKAN aset: `?url` biasa menyalin berkasnya ke `dist/assets/` juga
// pada build tanpa `VITE_DEMO`, walau modul ini terbuang (dijaga `asetDemo.test.js`).
const BERKAS = import.meta.glob(['./berkas/*', './berkas-peraga/*.pdf'], { query: '?url&inline', import: 'default' });
const letakBerkas = (nama) => (nama.startsWith('berkas-peraga/') ? `./${nama}` : `./berkas/${nama}`);
const PERAGA = Object.keys(BERKAS).filter((letak) => letak.startsWith('./berkas-peraga/'))
  .map((letak) => ({ berkas: letak.slice(2), tipe: 'application/pdf' }));
const alamatBlob = new Map();

async function muatBerkas(nama) {
  const muat = BERKAS[letakBerkas(nama)];
  if (!muat) return null;
  return (await fetch(await muat())).blob();
}

// Simulasi tulisan ditulis terpisah; tanpa berkasnya semua tulisan dijawab "Mode demo: tidak disimpan".
const SIMULASI = import.meta.glob('./simulasi/index.js');
const muatSimulasi = SIMULASI['./simulasi/index.js'];
export const tanganiTulis = muatSimulasi
  ? async (permintaan) => (await muatSimulasi()).tanganiTulis(permintaan)
  : null;

const PEMUAT = Object.fromEntries(Object.entries(REKAMAN).map(([jalur, muat]) => [namaDariJalur(jalur), muat]));

export const sumber = {
  daftarPeran: () => Object.keys(PEMUAT),
  muat: (peran) => PEMUAT[peran](),
  muatBerkas,
  /** Membuat alamat `blob:` untuk berkas peraga dan berkas luar satu peran, sebelum jawaban pertama peran itu. */
  async siapkanBerkas(daftar = []) {
    await Promise.all([...PERAGA, ...daftar].map(async ({ berkas, tipe }) => {
      if (alamatBlob.has(berkas)) return;
      const isi = await muatBerkas(berkas);
      if (!isi) return;
      // Nama di belakang `#` menjaga akhiran berkas, yang dipakai layar untuk mengenali PDF.
      alamatBlob.set(berkas, `${URL.createObjectURL(tipe ? new Blob([isi], { type: tipe }) : isi)}#${berkas.split('/').pop()}`);
    }));
  },
  alamatBerkas: (nama) => alamatBlob.get(nama) ?? null,
};

export const toko = buatToko(sumber);
export const TOMBOL_PERAN = peranTersedia(daftarPeranSemua, sumber.daftarPeran());
