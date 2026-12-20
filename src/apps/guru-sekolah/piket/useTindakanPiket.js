// Tulisan guru piket (tunjuk, ganti, batalkan): satu kiriman sekaligus, lalu daftar dimuat ulang sebelum tindakan
// berikutnya, karena `kelompok_id` berganti saat pengganti diubah. Hasil yang tidak pasti (jaringan putus atau 5xx)
// tidak dikirim ulang sendiri.
import { useRef, useState } from 'react';
import { rekamSesi } from '../../../utils/cacheSesi.js';
import { klasifikasiHasilTidakPasti } from '../../../utils/hasilTidakPasti.js';
import { hariIniDiZona } from '../../agenda-akademik/aturanAgenda.js';
import { uraiGalatPiket } from './aturanPiket.js';

// Galat yang dapat diperbaiki dari dialog yang sama. Selain ini daftar sudah usang: dialog ditutup dan daftar dimuat ulang.
const TETAP_DI_DIALOG = ['PENGGANTI_TIDAK_SAH', 'PENGGANTI_BENTROK', 'ALASAN_WAJIB', 'ISIAN_TIDAK_SAH', 'SEDANG_DIPROSES'];
export const PESAN_TIDAK_PASTI = 'Belum dapat dipastikan apakah perubahan tersimpan. Periksa daftar sebelum mengulang.';
export const PESAN_GANTI_HARI = 'Tanggal sudah berganti, jadi tidak ada yang dikirim. Daftar dimuat ulang; pilih lagi sesinya.';

export default function useTindakanPiket({ zona, hariKlien, muatUlang }) {
  const [mengirim, setMengirim] = useState(false);
  // `tempat`: 'dialog' (dialog tetap terbuka) atau 'halaman'.
  const [hasil, setHasil] = useState(null);
  const mengirimRef = useRef(false);

  /** `tugas` mengembalikan `{ pesan, catatan }`. Hasilnya `{ tutup, kode }`; `null` bila masih ada kiriman berjalan. */
  const jalankan = async (tugas) => {
    if (mengirimRef.current) return null;
    mengirimRef.current = true;
    setMengirim(true);
    setHasil(null);
    const masihSah = rekamSesi();
    try {
      if (hariIniDiZona(zona) !== hariKlien) {
        setHasil({ tempat: 'halaman', jenis: 'galat', pesan: PESAN_GANTI_HARI });
        await muatUlang();
        return { tutup: true };
      }
      const berhasil = await tugas({ sesiMasihSama: masihSah });
      if (!masihSah()) return { tutup: true };
      setHasil({ tempat: 'halaman', jenis: 'berhasil', ...berhasil });
      await muatUlang();
      return { tutup: true };
    } catch (galat) {
      if (!masihSah()) return { tutup: true };
      const g = uraiGalatPiket(galat);
      if (klasifikasiHasilTidakPasti(galat).hasilTidakPasti) {
        setHasil({ tempat: 'halaman', jenis: 'galat', pesan: PESAN_TIDAK_PASTI, detik: g.detik });
        await muatUlang();
        return { tutup: true };
      }
      const tetap = g.jenis === 'sibuk' || TETAP_DI_DIALOG.includes(g.kode);
      setHasil({ tempat: tetap ? 'dialog' : 'halaman', jenis: 'galat', pesan: g.pesan, detik: g.detik });
      if (!tetap) await muatUlang();
      return { tutup: !tetap, kode: g.kode };
    } finally {
      mengirimRef.current = false;
      setMengirim(false);
    }
  };

  return {
    mengirim,
    hasil,
    jalankan,
    /** Galat milik dialog tidak boleh muncul lagi di dialog sesi lain; jeda server tetap berlaku lewat `hasil`. */
    tutupDialog: () => setHasil((lama) => (lama?.tempat === 'dialog' && !lama.detik ? null : lama)),
  };
}
