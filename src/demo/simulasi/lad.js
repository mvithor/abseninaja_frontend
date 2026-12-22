// Penyegaran otomatis halaman Kelas Saya (LAD) saat dibuka: tidak ada yang disalin di demo, jadi dijawab "tidak ada yang
// berubah" tanpa peringatan. Sinkron paksa (tombol) tidak ditangani di sini, sehingga tetap "Mode demo: tidak disimpan".
import { badanJson, jawab } from './bantu.js';

const SINKRON = '/api/v1/lad/absenin/sinkron';
const SEGARKAN = /^\/api\/v1\/lad\/kelas\/[^/]+\/kehadiran\/segarkan$/;

export function tanganiLad({ metode, jalur, badan }) {
  if (metode !== 'POST') return null;
  if (jalur === SINKRON && badanJson(badan)?.paksa !== true) return jawab(200, { dilewati: true });
  if (SEGARKAN.test(jalur)) return jawab(200, { dilewati: false });
  return null;
}
