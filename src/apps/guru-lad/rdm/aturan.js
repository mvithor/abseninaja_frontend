// Aturan murni tab "Rapor (RDM)": kesiapan, pengaturan, dan nilai SAS. Tanpa React dan axios supaya dapat diuji
// dengan `node --test`. Yang berwenang tetap server; pemeriksaan di sini hanya umpan balik cepat.
import { bacaNilaiSel, tampilNilai } from '../nilai/tempel.js';

export const tampilRdm = (kelas) => kelas?.rapor === 'RDM';
/** Server tidak memberi `rapor` pada kelas lepas, padahal nilai SAS-nya masih boleh dibaca. */
export const tampilSasLepas = (kelas) => kelas?.sumber === 'ABSENIN' && Boolean(kelas?.sambungan?.lepas_pada);

export const MAKS_KALIMAT = 100;
export const PILIHAN_REMEDIAL = [
  { nilai: 'KKTP', label: 'Paling tinggi sebesar KKTP', bantuan: 'Murid yang baru tuntas lewat remedial dikirim sebesar KKTP.' },
  { nilai: 'TERTINGGI', label: 'Nilai tertinggi', bantuan: 'Yang dikirim nilai awal atau remedial terbaru, mana yang lebih tinggi.' },
  { nilai: 'AWAL', label: 'Nilai awal saja', bantuan: 'Nilai remedial tidak dipakai.' },
];
export const PILIHAN_SUSUNAN = [
  { nilai: 'TP', label: 'Satu kolom per TP' },
  { nilai: 'BAB', label: 'Satu kolom per bab (rata-rata TP)' },
];

// ---- kesiapan

export const TINGKAT = ['menghalangi', 'perlu_setuju', 'info'];
export const teksUntuk = (untuk) => ({ SUMATIF: 'Sumatif', SAS: 'SAS' }[untuk] ?? 'Sumatif dan SAS');

export function kelompokMasalah(masalah) {
  const hasil = { menghalangi: [], perlu_setuju: [], info: [] };
  (masalah ?? []).forEach((m) => (hasil[m.tingkat] ?? hasil.info).push(m));
  return hasil;
}

/** Berkas jenis ini bisa diisi bila tidak ada masalah menghalangi untuk jenis itu atau untuk keduanya. */
export const siapUntuk = (masalah, jenis) => !(masalah ?? []).some(
  (m) => m.tingkat === 'menghalangi' && (!m.untuk || m.untuk === jenis),
);

/** Nama murid untuk daftar ID, paling banyak `maks` nama lalu "dan n lainnya". */
export function namaMurid(peta, ids, maks = 6) {
  if (!ids?.length) return '';
  const nama = ids.slice(0, maks).map((id) => peta.get(id)?.nama ?? 'murid lain').join(', ');
  return ids.length > maks ? `${nama}, dan ${ids.length - maks} lainnya` : nama;
}

// ---- pengaturan
// Isian disimpan sebagai selisih terhadap server: { kunci: teks }. Kunci: 'sumatif', 'sas', 'remedial', 'susunan',
// 'tp:31:kktp', 'tp:31:ringkasan', 'bab:4:ringkasan'. Data server yang baru tidak menimpa isian yang belum disimpan.

const teks = (v) => (v === null || v === undefined ? '' : String(v));
export const kunciLembar = (lembar, bidang) => `${lembar.jenis === 'BAB' ? 'bab' : 'tp'}:${lembar.id}:${bidang}`;

export function nilaiServer(rdm) {
  const p = rdm?.pengaturan ?? {};
  const peta = {
    sumatif: teks(p.bobot?.sumatif),
    sas: teks(p.bobot?.sas),
    remedial: p.remedial ?? 'KKTP',
    susunan: p.susunan ?? 'TP',
  };
  (rdm?.lembar ?? []).forEach((l) => {
    peta[kunciLembar(l, 'ringkasan')] = teks(l.ringkasan);
    if (l.jenis !== 'BAB') peta[kunciLembar(l, 'kktp')] = teks(l.kktp);
  });
  return peta;
}

export function ubahIsian(edit, server, kunci, nilai) {
  const lanjut = { ...edit };
  if (nilai === server[kunci]) delete lanjut[kunci]; else lanjut[kunci] = nilai;
  return lanjut;
}

/** Isian yang masih berlaku: kunci yang sudah tidak ada di server (TP dihapus) atau sudah sama dibuang. */
export const isianBerlaku = (edit, server) => Object.fromEntries(
  Object.entries(edit).filter(([k, v]) => k in server && v !== server[k]),
);

/** Isi semua kalimat yang masih kosong dengan saran server. Tidak menyimpan apa pun. */
export function pakaiSemuaSaran(edit, server, lembar) {
  return (lembar ?? []).reduce((hasil, l) => {
    const k = kunciLembar(l, 'ringkasan');
    if (!l.saran_ringkasan || (hasil[k] ?? server[k] ?? '').trim() !== '') return hasil;
    return ubahIsian(hasil, server, k, l.saran_ringkasan);
  }, edit);
}

const bulat = (t, min, maks) => /^\d{1,3}$/.test(t) && Number(t) >= min && Number(t) <= maks;
const KARAKTER_KONTROL = /\p{Cc}/u;

/**
 * Badan `PUT /rdm/pengaturan` dari isian yang berubah saja. `galat` per kunci; bila ada galat, `badan` tidak dipakai.
 */
export function susunBadan(edit, server) {
  const berlaku = isianBerlaku(edit, server);
  const badan = {};
  const galat = {};
  const butir = { tp: new Map(), bab: new Map() };

  if ('sumatif' in berlaku || 'sas' in berlaku) {
    const sumatif = (berlaku.sumatif ?? server.sumatif).trim();
    const sas = (berlaku.sas ?? server.sas).trim();
    // Spasi tambahan saja: tidak ada yang berubah.
    if (sumatif === server.sumatif && sas === server.sas) { /* tidak dikirim */ }
    else if (sumatif === '' && sas === '') badan.bobot = null;
    else if (!bulat(sumatif, 0, 100)) galat.sumatif = 'Isi angka bulat 0 sampai 100';
    else if (!bulat(sas, 0, 100)) galat.sas = 'Isi angka bulat 0 sampai 100';
    else if (Number(sumatif) + Number(sas) === 0) galat.sas = 'Jumlah kedua bobot harus lebih dari 0';
    else badan.bobot = { sumatif: Number(sumatif), sas: Number(sas) };
  }
  if ('remedial' in berlaku) badan.remedial = berlaku.remedial;
  if ('susunan' in berlaku) badan.susunan = berlaku.susunan;

  Object.entries(berlaku).forEach(([k, nilai]) => {
    const [jenis, id, bidang] = k.split(':');
    if (!bidang) return;
    const isi = nilai.trim();
    let kirim = isi === '' ? null : isi;
    if (bidang === 'kktp' && kirim !== null) {
      if (!bulat(isi, 1, 97)) { galat[k] = 'Isi angka bulat 1 sampai 97'; return; }
      kirim = Number(isi);
    }
    if (bidang === 'ringkasan' && kirim !== null) {
      if (KARAKTER_KONTROL.test(isi)) { galat[k] = 'Tulis dalam satu baris tanpa karakter khusus'; return; }
      if (isi.length > MAKS_KALIMAT) { galat[k] = `Paling panjang ${MAKS_KALIMAT} huruf`; return; }
    }
    // Spasi tambahan saja: tidak ada yang berubah.
    if (isi === server[k]) return;
    if (!butir[jenis].has(id)) butir[jenis].set(id, { id: Number(id) });
    butir[jenis].get(id)[bidang] = kirim;
  });
  if (butir.tp.size) badan.tp = [...butir.tp.values()];
  if (butir.bab.size) badan.bab = [...butir.bab.values()];
  return { badan, galat };
}

// ---- nilai SAS (isian: { siswa_id: teks })

export const petaNilaiSas = (daftar) => new Map((daftar ?? []).map((n) => [String(n.siswa_id), n.nilai]));
export const terkunciSas = (daftar) => new Set((daftar ?? []).filter((n) => n.terkunci).map((n) => String(n.siswa_id)));

export function ubahSelSas(edit, server, siswaId, isi) {
  const kunci = String(siswaId);
  const baca = bacaNilaiSel(isi);
  const lanjut = { ...edit };
  if (!baca.galat && baca.nilai === (server.get(kunci) ?? null)) delete lanjut[kunci]; else lanjut[kunci] = isi;
  return lanjut;
}

/** Isian yang masih berlaku: murid yang sudah tidak ada di daftar, atau yang nilainya sudah sama di server, dibuang. */
export const isianSasBerlaku = (edit, server) => Object.fromEntries(
  Object.entries(edit).filter(([k, isi]) => {
    const baca = bacaNilaiSel(isi);
    return server.has(k) && (Boolean(baca.galat) || baca.nilai !== (server.get(k) ?? null));
  }),
);

/** Sel yang dikirim: hanya yang berubah, sah, ada di daftar server, dan tidak terkunci. */
export const selSas = (edit, server, terkunci) => Object.entries(isianSasBerlaku(edit, server))
  .filter(([k, isi]) => !terkunci.has(k) && !bacaNilaiSel(isi).galat)
  .map(([k, isi]) => ({ siswa_id: Number(k), nilai: bacaNilaiSel(isi).nilai }));

/** Rincian galat server menyebut "siswa" dan nama kolom `siswa_id`; di layar istilahnya "murid". */
export const istilahMurid = (teks) => teks.replace(/Siswa id/g, 'Murid').replace(/Siswa/g, 'Murid').replace(/siswa/g, 'murid');

export const jumlahDikosongkan = (sel, server) => sel.filter(
  (s) => s.nilai === null && (server.get(String(s.siswa_id)) ?? null) !== null,
).length;

export { bacaNilaiSel, tampilNilai };
