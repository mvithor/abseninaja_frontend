// Aturan murni jurnal sesi: daftar TP dan kegiatan dari `GET jurnal-harian/pilihan`, badan kirim, dan badan ubah.
// Mengikuti aplikasi ponsel: tanpa TP materi wajib; ubah hanya mengirim bidang yang berubah.

export const KEGIATAN_LAINNYA = 'lainnya';
export const MAKS_TP = 3;
export const MAKS_LAINNYA = 200;
export const ISIAN_KOSONG = Object.freeze({ materi: '', catatan: '', tp: Object.freeze([]), kegiatan: Object.freeze([]), lainnya: '' });

const larik = (v) => (Array.isArray(v) ? v : []);
const urut = (a, b) => (Number(a.urutan) || 0) - (Number(b.urutan) || 0);
const teks = (v) => String(v ?? '').trim();
const potong = (v) => [...teks(v)].slice(0, MAKS_LAINNYA).join('');
const himpunan = (daftar) => [...new Set(daftar)].sort().join('|');

export function uraiPilihan(badan) {
  const bab = [...larik(badan?.data?.bab)].sort(urut)
    .map((b) => ({ id: b.id, nama: teks(b.nama), tp: [...larik(b.tp)].sort(urut) }))
    .filter((b) => b.tp.length > 0);
  const maks = badan?.meta?.maks_tp;
  return { maksTp: Number.isInteger(maks) && maks > 0 ? maks : MAKS_TP, bab, kegiatan: larik(badan?.data?.kegiatan) };
}

export const daftarTp = (pilihan) => larik(pilihan?.bab).flatMap((b) => b.tp);

/** TP tersimpan (salinan teksnya) menurut bentuk `pilihan` server. */
export const tpTersimpan = (detail) => larik(detail?.pilihan?.tp)
  .map((t) => ({ id: t.lad_tp_ref, kode: teks(t.tp_kode), rumusan: teks(t.tp_rumusan) }));

export const isianAwal = (detail) => ({
  materi: detail?.materi ?? '',
  catatan: detail?.catatan ?? '',
  tp: tpTersimpan(detail).map((t) => t.id),
  kegiatan: larik(detail?.pilihan?.kegiatan),
  lainnya: detail?.pilihan?.kegiatan_lainnya ?? '',
});

/** '' bila isian boleh dikirim, selain itu kalimat untuk guru. `ubah`: seperti ponsel, catatan saja sudah cukup. */
export function periksaIsian(pilihan, isi, { ubah = false } = {}) {
  if (!teks(isi.materi) && isi.tp.length === 0 && !(ubah && teks(isi.catatan))) {
    return daftarTp(pilihan).length > 0 ? 'Isi materi pembelajaran atau pilih tujuan pembelajaran.' : 'Materi pembelajaran wajib diisi.';
  }
  if (isi.kegiatan.includes(KEGIATAN_LAINNYA) && !teks(isi.lainnya)) return 'Isi keterangan kegiatan Lainnya atau lepas pilihannya.';
  return '';
}

/** Bidang `POST submit`: hanya yang terisi dan masih ditawarkan server (larik kosong ditolak server). */
export function badanKirim(pilihan, isi) {
  const tp = daftarTp(pilihan).map((t) => t.id).filter((id) => isi.tp.includes(id));
  const kegiatan = larik(pilihan?.kegiatan).map((k) => k.kode).filter((k) => isi.kegiatan.includes(k));
  return {
    ...(teks(isi.materi) ? { materi: teks(isi.materi) } : {}),
    catatan: teks(isi.catatan) || null,
    ...(tp.length ? { tp_ref: tp } : {}),
    ...(kegiatan.length ? { kegiatan } : {}),
    ...(kegiatan.includes(KEGIATAN_LAINNYA) ? { kegiatan_lainnya: potong(isi.lainnya) } : {}),
  };
}

/** Bidang `PUT :id`: hanya yang diubah. TP tersimpan yang sudah hilang dari daftar tidak dikirim ulang. */
export function badanUbah(pilihan, awal, kini, { bolehPilihan = true } = {}) {
  const badan = {};
  if (teks(kini.materi) !== teks(awal.materi)) badan.materi = teks(kini.materi);
  if (teks(kini.catatan) !== teks(awal.catatan)) badan.catatan = teks(kini.catatan);
  if (!bolehPilihan || !pilihan) return badan;
  if (himpunan(kini.tp) !== himpunan(awal.tp)) {
    const tersedia = daftarTp(pilihan).map((t) => t.id);
    badan.tp_ref = kini.tp.filter((id) => tersedia.includes(id));
  }
  const adaLainnya = kini.kegiatan.includes(KEGIATAN_LAINNYA);
  const teksBerubah = adaLainnya && potong(kini.lainnya) !== potong(awal.lainnya);
  if (himpunan(kini.kegiatan) !== himpunan(awal.kegiatan)) {
    const kode = larik(pilihan.kegiatan).map((k) => k.kode).filter((k) => kini.kegiatan.includes(k));
    if (kode.length) {
      badan.kegiatan = kode;
      if (kode.includes(KEGIATAN_LAINNYA) && (teksBerubah || !awal.kegiatan.includes(KEGIATAN_LAINNYA))) {
        badan.kegiatan_lainnya = potong(kini.lainnya);
      }
    }
  } else if (teksBerubah) badan.kegiatan_lainnya = potong(kini.lainnya);
  return badan;
}

/** Ada isian yang berbeda dari yang tersimpan (atau dari formulir kosong). */
export const berubah = (awal, kini) => teks(kini.materi) !== teks(awal.materi) || teks(kini.catatan) !== teks(awal.catatan)
  || himpunan(kini.tp) !== himpunan(awal.tp) || himpunan(kini.kegiatan) !== himpunan(awal.kegiatan)
  || (kini.kegiatan.includes(KEGIATAN_LAINNYA) && potong(kini.lainnya) !== potong(awal.lainnya));

const samaBidang = {
  materi: (a, b) => teks(a.materi) === teks(b.materi),
  catatan: (a, b) => teks(a.catatan) === teks(b.catatan),
  tp: (a, b) => himpunan(a.tp) === himpunan(b.tp),
  kegiatan: (a, b) => himpunan(a.kegiatan) === himpunan(b.kegiatan),
  lainnya: (a, b) => potong(a.lainnya) === potong(b.lainnya),
};

/** Draf hanya memuat bidang yang benar-benar berbeda dari `awal`: yang kembali seperti semula dianggap tidak disentuh. */
export const bidangDiubah = (awal, draf) => Object.fromEntries(
  Object.entries(draf ?? {}).filter(([bidang]) => !samaBidang[bidang](awal, { ...awal, ...draf })),
);

/**
 * Bidang pada badan ubah yang di server sudah berbeda dari yang dilihat guru (`awal`) dan belum sama dengan isiannya.
 * Mengirimnya akan menimpa, jadi harus disetujui dulu.
 */
export function selisihJurnal(awal, server, isi, badan) {
  const bidang = {
    materi: ['materi'], catatan: ['catatan'], tp_ref: ['tp'], kegiatan: ['kegiatan', 'lainnya'], kegiatan_lainnya: ['kegiatan', 'lainnya'],
  };
  return [...new Set(Object.keys(badan).flatMap((k) => bidang[k] ?? []))]
    .filter((b) => !samaBidang[b](awal, server) && !samaBidang[b](server, isi));
}

const LABEL_BIDANG = { materi: 'Materi', catatan: 'Catatan', tp: 'Tujuan pembelajaran', kegiatan: 'Kegiatan', lainnya: 'Keterangan kegiatan' };

/** Nilai beberapa bidang isian sebagai teks: [[label, nilai]]. Dipakai untuk menunjukkan yang akan diganti. */
export function ringkasIsian(isian, pilihan, bidang) {
  const tp = daftarTp(pilihan);
  const kegiatan = larik(pilihan?.kegiatan);
  return bidang.map((b) => {
    let nilai = isian[b];
    if (b === 'tp') nilai = larik(nilai).map((id) => tp.find((t) => t.id === id)?.kode ?? 'TP lama').join(', ');
    if (b === 'kegiatan') nilai = larik(nilai).map((k) => kegiatan.find((x) => x.kode === k)?.label ?? k).join(', ');
    return [LABEL_BIDANG[b], teks(nilai) || '(kosong)'];
  });
}
