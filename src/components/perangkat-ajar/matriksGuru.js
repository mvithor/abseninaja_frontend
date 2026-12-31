// Susunan matriks Perangkat Ajar guru: baris = jenis dokumen (menurut urutan kemunculan), kolom = penugasan.
// Penyaring tidak membuang sel; sel yang tidak cocok diredupkan (rancangan).

import { labelPenugasan } from './perangkatAjarConfig.js';
import { KATEGORI, kategoriDokumen } from './statusGuru.js';
import { pecahan } from './hitunganPerangkat.js';

/** Kategori mana yang masuk ke segmen status. "belum_unggah" tidak memuat yang terkunci. */
export const cocokPenyaring = (kategori, penyaring) => {
  if (!penyaring || penyaring === 'semua') return true;
  if (penyaring === 'terkunci') return kategori === KATEGORI.TERKUNCI;
  if (penyaring === 'disetujui') return kategori === KATEGORI.DISETUJUI;
  if (penyaring === 'menunggu_validasi') return kategori === KATEGORI.MENUNGGU;
  if (penyaring === 'perlu_revisi') return kategori === KATEGORI.PERLU_REVISI || kategori === KATEGORI.DRAF_PERBAIKAN;
  if (penyaring === 'belum_unggah') {
    return [KATEGORI.BELUM_UNGGAH, KATEGORI.KUNCI_DIBUKA, KATEGORI.DRAF_BELUM_DIKIRIM].includes(kategori);
  }
  return true;
};

const waktuTertua = (daftar) => daftar.reduce((a, b) => (new Date(b).getTime() < new Date(a).getTime() ? b : a));

export const susunMatriks = (penugasanList, { q = '', penyaring = 'semua' } = {}, now = new Date()) => {
  const kata = q.trim().toLowerCase();
  const urutan = [];
  const label = new Map();
  penugasanList.forEach((p) => (p.dokumen || []).forEach((d) => {
    const kode = d.jenis?.kode;
    if (!kode || label.has(kode)) return;
    label.set(kode, d.jenis?.label || kode);
    urutan.push(kode);
  }));

  const kolom = penugasanList.map((p) => {
    const dokumen = p.dokumen || [];
    const terunggah = dokumen.filter((d) => d.status !== 'belum_unggah').length;
    return {
      id: p.id,
      penugasan: p,
      judul: p.mapel?.nama || '-',
      sub: `${labelPenugasan(p).split(' · ').slice(1).join(' · ')} · ${pecahan(terunggah, dokumen.length)} diunggah`,
    };
  });

  let adaYangCocok = false;
  const baris = urutan.map((kode) => {
    const sel = penugasanList.map((p) => {
      const dokumen = (p.dokumen || []).find((d) => d.jenis?.kode === kode);
      if (!dokumen) return null;
      const kategori = kategoriDokumen(dokumen, now);
      const teks = `${label.get(kode)} ${labelPenugasan(p)}`.toLowerCase();
      const cocok = cocokPenyaring(kategori, penyaring) && (!kata || teks.includes(kata));
      if (cocok) adaYangCocok = true;
      return { penugasan: p, dokumen, kategori, cocok };
    });
    const tenggat = sel.filter((s) => s?.dokumen.deadline).map((s) => s.dokumen.deadline);
    return { kode, label: label.get(kode), tenggat: tenggat.length ? waktuTertua(tenggat) : null, sel };
  });

  return { kolom, baris, adaYangCocok };
};
