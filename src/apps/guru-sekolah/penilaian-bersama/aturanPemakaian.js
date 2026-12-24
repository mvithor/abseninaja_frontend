// Jawaban "Penilaian ini dipakai untuk apa?" menjadi tautan LAD (kontrak bagian 8). `tp` disimpan sebagai id kelas yang
// sedang dipilih beserta kode dan rumusannya, karena id TP berbeda tiap kelas. Terjemahan dari dan ke tautan server memakai
// pembantu panel LAD (`pilihan.js`), supaya bobot TP dan proyek latihan yang tidak bisa diatur di sini tidak hilang.
import { butirTautan, CARA, isianDariTautan, PILIHAN } from '../../guru-lad/nilai-aplikasi/pilihan.js';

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

/** Isian pemilih dari tautan yang berlaku (kontrak 8.5). `tp` kosong pada "isi sendiri per TP": server tidak menyimpannya. */
export function pemakaianDariTautan(tautan, pilihanTp) {
  const isian = isianDariTautan(tautan);
  const cara = isian.cara === CARA.GABUNG ? 'GABUNGAN' : 'SENDIRI';
  if (!isian.pilihan) return PEMAKAIAN_AWAL;
  if (isian.pilihan === PILIHAN.LATIHAN) return { pilihan: 'LATIHAN', tp: [], cara };
  if (isian.pilihan === PILIHAN.SAS) return { pilihan: 'PAS', tp: [], cara };
  const daftar = semuaTp(pilihanTp);
  const tp = isian.tpId.map((id) => {
    const ada = daftar.find((x) => x.id === id);
    return { id, kode: ada?.kode ?? '', rumusan: ada?.rumusan ?? '' };
  });
  return { pilihan: 'TP', tp, cara };
}

/** Butir `tautan[]` yang akan dikirim; `null` bila tidak ada yang ditautkan. `lama`: tautan yang sedang berlaku. */
export function butirPemakaian(pemakaian, { asal, asalRef, lama = null, idTp = pemakaian.tp.map((t) => t.id) }) {
  if (!peranTautan(pemakaian, idTp)) return null;
  const pilihan = {
    LATIHAN: PILIHAN.LATIHAN, PAS: PILIHAN.SAS, TP: idTp.length === 1 ? PILIHAN.SATU : PILIHAN.BANYAK,
  }[pemakaian.pilihan];
  const cara = pemakaian.cara === 'GABUNGAN' ? CARA.GABUNG : CARA.SENDIRI;
  return butirTautan({ asal, asalRef, pilihan, tpId: idTp, cara, lama }).butir;
}

const kunciTautan = (t) => `${t.peran}:${(t.tp ?? []).map((x) => x.tp_id).sort((a, b) => a - b).join(',')}`;

/** Simpan hanya bila butirnya berbeda dari yang berlaku. */
export const tautanBerubah = (butir, lama) => Boolean(butir) && (!lama || kunciTautan(butir) !== kunciTautan(lama));

/** Akibat mengganti tautan yang perlu diketahui guru sebelum menyimpan. */
export function akibatGanti(butir, lama) {
  const baru = new Set((butir.tp ?? []).map((t) => t.tp_id));
  const hasil = [];
  if (lama.peran === 'SUMATIF_TP' && (lama.tp ?? []).some((t) => !baru.has(t.tp_id))) {
    hasil.push('Angka yang sudah masuk ke TP lama tetap ada di tabel dan menjadi isian biasa yang bisa diubah.');
  }
  if (lama.peran === 'FORMATIF' && lama.proyek_id && butir.peran !== 'FORMATIF') {
    hasil.push('Angkanya tidak lagi masuk ke proyek.');
  }
  return hasil;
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
  // Dua pilihan yang jatuh ke TP yang sama juga harus dipilih ulang: server menolak TP ganda.
  return hasil.includes(null) || new Set(hasil).size < hasil.length ? null : hasil;
}

/** Id TP pilihan guru pada kelas ini: id yang sama bila memang kelas itu, selain itu dicocokkan kode dan rumusan. */
export function idTpKelas(pilihanTp, dipilih) {
  const calon = semuaTp(pilihanTp);
  const langsung = dipilih.every((t) => calon.some((c) => c.id === t.id && c.kode === t.kode && c.rumusan === t.rumusan));
  return langsung ? dipilih.map((t) => t.id) : cocokkanTp(pilihanTp, dipilih);
}

/** Pilihan yang dibawa dari kelas lain, dengan TP milik kelas ini. Yang tidak ketemu dikosongkan untuk dipilih ulang. */
export function pemakaianUntukKelas(pemakaian, pilihanTp) {
  if (!pemakaian.tp.length || !pilihanTp) return pemakaian;
  const id = idTpKelas(pilihanTp, pemakaian.tp) ?? [];
  const tp = semuaTp(pilihanTp).filter((t) => id.includes(t.id)).map((t) => ({ id: t.id, kode: t.kode, rumusan: t.rumusan }));
  return { ...pemakaian, tp };
}

/** Perlu TP hanya bila pilihan "menilai TP" dan lebih dari satu TP tidak diisi sendiri. */
export const perluCocokTp = (pemakaian) => {
  const t = peranTautan(pemakaian);
  return Boolean(t?.tp);
};
