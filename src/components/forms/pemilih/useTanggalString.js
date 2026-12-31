import { useState } from 'react';
import { tanggalKeYMD, ymdKeTanggal } from './formatPemilih.js';

// Nilai yang diteruskan ke induk: 'YYYY-MM-DD', atau '' untuk kosong dan tidak sah.
export const nilaiUntukInduk = (tanggal) => tanggalKeYMD(tanggal) ?? '';

// Selaraskan nilai lokal pemilih (Date, null, atau Invalid Date sementara) dengan string induk.
// Selaras bila string yang diturunkan dari nilai lokal sama dengan string induk yang dinormalkan;
// Invalid Date dan null sama-sama berarti '' sehingga nilai tidak sah tetap dipertahankan untuk pemilih
// selama induk memegang ''. Bila tidak selaras (induk mengubah nilai dari luar), nilai lokal diganti.
export function selaraskanTanggal(lokal, nilai) {
  const dariInduk = ymdKeTanggal(nilai);
  const selaras = nilaiUntukInduk(lokal) === nilaiUntukInduk(dariInduk);
  return { selaras, tanggal: selaras ? lokal : dariInduk };
}

// Pemilih tanggal yang state induknya string 'YYYY-MM-DD' (kosong = ''). Pemilih tetap menerima Date | null
// termasuk Invalid Date (mis. 31/02/2026) agar validasi bawaan MUI tampil dan pengetikan tidak macet,
// sedangkan induk hanya melihat string. Referensi Date stabil antar render selama nilai tidak berubah.
// Bila induk mengosongkan isian tidak sah dari luar, beri key baru pada pemakai agar isian dipasang ulang.
export default function useTanggalString(nilai, onChange) {
  const [lokal, setLokal] = useState(() => ymdKeTanggal(nilai));
  const { selaras, tanggal } = selaraskanTanggal(lokal, nilai);
  if (!selaras) setLokal(tanggal);

  const ubah = (tanggalBaru) => {
    setLokal(tanggalBaru ?? null);
    onChange(nilaiUntukInduk(tanggalBaru));
  };

  return { value: tanggal, onChange: ubah };
}
