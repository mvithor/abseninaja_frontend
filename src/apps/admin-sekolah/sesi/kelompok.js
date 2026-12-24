// Urutan baris, kelompok per pasangan jam, dan penempatan jeda (kontrak v1.2). Tanpa React.
import { adalahHariIni, menitDariJam } from './waktu.js';

const PERINGKAT = Object.freeze({
  belum_diisi: 0, guru_nonaktif: 1, guru_berhalangan: 1, berlangsung: 2, sudah_diisi: 3, belum_mulai: 4,
});

const menit = (jam) => menitDariJam(jam) ?? 0;

/** Menurut jam mulai, jam selesai, status (yang perlu perhatian di atas), lalu nama kelas. */
export const urutkanSesi = (daftar) => [...daftar].sort((a, b) => (
  menit(a.jamMulai) - menit(b.jamMulai)
  || menit(a.jamSelesai) - menit(b.jamSelesai)
  || (PERINGKAT[a.status] ?? 5) - (PERINGKAT[b.status] ?? 5)
  || a.kelas.nama.localeCompare(b.kelas.nama, 'id', { numeric: true })
));

/** 'Jam ke-1 sampai 2', atau 'Jam ke-4' bila satu jam. */
export function teksJamKe(awal, akhir) {
  if (!awal) return '';
  return akhir && akhir !== awal ? `Jam ke-${awal} sampai ${akhir}` : `Jam ke-${awal}`;
}

const SEBUTAN = [
  ['belumDiisi', 'belum_diisi', 'belum diisi'],
  ['berlangsung', 'berlangsung', 'berlangsung'],
  ['guruNonaktif', 'guru_nonaktif', 'guru nonaktif'],
  ['guruBerhalangan', 'guru_berhalangan', 'guru izin atau sakit'],
];

/** `{ jumlah, belumDiisi, berlangsung, guruNonaktif, guruBerhalangan, teks: '2 sesi · 1 belum diisi' }` */
export function ringkasKelompok(baris) {
  const hasil = { jumlah: baris.length };
  const perhatian = [];
  SEBUTAN.forEach(([kunci, status, sebutan]) => {
    hasil[kunci] = baris.filter((s) => s.status === status).length;
    if (hasil[kunci]) perhatian.push(`${hasil[kunci]} ${sebutan}`);
  });
  hasil.teks = [`${baris.length} sesi`, perhatian.join(', ')].filter(Boolean).join(' · ');
  return hasil;
}

const angkaJamKe = (baris, bidang) => baris.map((s) => s[bidang]).filter(Boolean);

function susunKelompok(baris, meta, kini) {
  const { jamMulai, jamSelesai } = baris[0];
  const awal = angkaJamKe(baris, 'jamKeAwal');
  const akhir = angkaJamKe(baris, 'jamKeAkhir');
  return {
    jenis: 'jam',
    kunci: `jam:${jamMulai}-${jamSelesai}`,
    jamMulai,
    jamSelesai,
    teksJamKe: teksJamKe(awal.length ? Math.min(...awal) : null, akhir.length ? Math.max(...akhir) : null),
    sekarang: adalahHariIni(meta) && kini !== null && menit(jamMulai) <= kini && kini < menit(jamSelesai),
    baris,
    ringkasan: ringkasKelompok(baris),
  };
}

/**
 * Larik butir berurutan: `{ jenis: 'jam', ... }` dan `{ jenis: 'jeda', kunci, nama, jamMulai, jamSelesai }`.
 * Satu kelompok = pasangan jam mulai dan selesai yang sama. Jeda berada sebelum kelompok pertama yang mulai pada atau
 * sesudah jeda selesai; sebagai pemisah, jeda tidak ditampilkan di atas kelompok pertama atau sesudah yang terakhir.
 */
export function kelompokkanPerJam(daftar, meta) {
  const perJam = new Map();
  urutkanSesi(daftar).forEach((s) => {
    const kunci = `${s.jamMulai}-${s.jamSelesai}`;
    if (!perJam.has(kunci)) perJam.set(kunci, []);
    perJam.get(kunci).push(s);
  });
  const kini = menitDariJam(meta?.jamServer);
  const jeda = [...(meta?.jeda ?? [])].sort((a, b) => menit(a.jamSelesai) - menit(b.jamSelesai));
  const hasil = [];
  let terpakai = 0;
  [...perJam.values()].forEach((baris) => {
    const mulai = menit(baris[0].jamMulai);
    while (terpakai < jeda.length && menit(jeda[terpakai].jamSelesai) <= mulai) {
      const j = jeda[terpakai];
      if (hasil.length) hasil.push({ jenis: 'jeda', kunci: `jeda:${j.jamMulai}-${j.jamSelesai}`, ...j });
      terpakai += 1;
    }
    hasil.push(susunKelompok(baris, meta, kini));
  });
  return hasil;
}
