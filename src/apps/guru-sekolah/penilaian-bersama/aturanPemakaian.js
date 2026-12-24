// Jawaban "Penilaian ini dipakai untuk apa?" menjadi tautan LAD (kontrak bagian 8). `tp` disimpan sebagai id kelas yang
// sedang dipilih beserta kode dan rumusannya, karena id TP berbeda tiap kelas.

export const PEMAKAIAN_AWAL = Object.freeze({ pilihan: 'NANTI', tp: Object.freeze([]), cara: 'SENDIRI' });
export const MAKS_TP_GABUNGAN = 10;

export const PILIHAN_PEMAKAIAN = Object.freeze([
  { kunci: 'TP', judul: 'Menilai tujuan pembelajaran (sumatif)', ket: 'Angkanya dipakai untuk nilai TP di LAD.' },
  { kunci: 'LATIHAN', judul: 'Latihan, tidak masuk nilai TP', ket: 'Tercatat sebagai latihan (formatif).' },
  { kunci: 'PAS', judul: 'Penilaian akhir semester', ket: 'Dicatat sekarang, dihitung mulai Februari.' },
  { kunci: 'NANTI', judul: 'Nanti saja', ket: 'Muncul di LAD sebagai belum ditautkan.' },
]);

export const semuaTp = (pilihanTp) => (pilihanTp?.lm ?? []).flatMap((lm) => lm.tp ?? []);

export const pemakaianLengkap = (pemakaian) => pemakaian.pilihan !== 'TP' || pemakaian.tp.length > 0;

export const ubahTp = (pemakaian, tp) => {
  const ada = pemakaian.tp.some((t) => t.id === tp.id);
  const daftar = ada
    ? pemakaian.tp.filter((t) => t.id !== tp.id)
    : [...pemakaian.tp, { id: tp.id, kode: tp.kode, rumusan: tp.rumusan }].slice(0, MAKS_TP_GABUNGAN);
  return { ...pemakaian, tp: daftar };
};

/** Isi satu butir `tautan` (tanpa asal). `null` = jangan ditautkan. */
export function peranTautan(pemakaian, idTp = pemakaian.tp.map((t) => t.id)) {
  switch (pemakaian.pilihan) {
    case 'LATIHAN': return { peran: 'FORMATIF' };
    case 'PAS': return { peran: 'SAS' };
    case 'TP':
      if (idTp.length === 0) return null;
      if (idTp.length > 1 && pemakaian.cara !== 'GABUNGAN') return { peran: 'TIDAK_DIHITUNG' };
      return { peran: 'SUMATIF_TP', tp: idTp.map((id) => ({ tp_id: id })) };
    default: return null;
  }
}

const rapi = (teks) => String(teks ?? '').trim().replace(/\s+/g, ' ').toLowerCase();

/**
 * Id TP kelas lain yang sama dengan pilihan guru, dicocokkan `kode` dan `rumusan`. `null` bila ada yang tidak ketemu atau
 * cocok lebih dari satu: guru harus memilih untuk kelas itu (kontrak 8.6).
 */
export function cocokkanTp(pilihanTp, dipilih) {
  const calon = semuaTp(pilihanTp);
  const hasil = dipilih.map((t) => {
    const cocok = calon.filter((c) => rapi(c.kode) === rapi(t.kode) && rapi(c.rumusan) === rapi(t.rumusan));
    return cocok.length === 1 ? cocok[0].id : null;
  });
  return hasil.includes(null) ? null : hasil;
}

/** Perlu TP hanya bila pilihan "menilai TP" dan lebih dari satu TP tidak diisi sendiri. */
export const perluCocokTp = (pemakaian) => {
  const t = peranTautan(pemakaian);
  return Boolean(t?.tp);
};
