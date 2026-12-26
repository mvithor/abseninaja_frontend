// Menyimpan tugas ke satu kelas, lalu kelas berikutnya (kontrak bagian 5): buat draf (dengan kunci buat) atau perbarui
// draf yang sudah ada, unggah lampiran dalam satu permintaan, terbitkan, lalu tautkan ke LAD. Kelas yang gagal dapat
// diulang sendiri tanpa membuat tugas kembar.
import { galatSesiBerganti } from '../../../utils/cacheSesi.js';
import { kirimBerkunci } from '../penilaian-bersama/kirimBerkunci.js';
import { uraiGalatNilai } from '../penilaian-bersama/galatPenilaian.js';
import { tautkanPenilaian } from '../penilaian-bersama/tautkan.js';

const BERUBAH = 'Lampiran tugas ini berubah di tempat lain.';

export const keadaanKelas = (offeringId, id = null) => ({
  offeringId, id, status: null, selesai: false, unggahan: null, asal: {}, terkirim: [], ragu: [], tertinggal: [], tahap: null, galat: '',
  jenisGalat: null, tautan: null, dibaca: null, terbitBelumPasti: false,
});

/**
 * `sisa`: berkas pilihan yang perlu diunggah. Tidak diunggah: objek berkas yang pasti sudah ada di server (`asal`: id
 * lampiran -> objek berkas) dan yang sudah dikirim tanpa jawaban (`terkirim`); berkas yang dipilih ulang dianggap baru.
 * `tertinggal`: lampiran di server yang tidak diwakili berkas pilihan dan tidak tampil di formulir (`terlihat`).
 */
export function pilahUnggahan(berkas, lampiran = [], asal = {}, terlihat = [], terkirim = []) {
  const dipakai = new Set(terlihat);
  const sisa = berkas.filter((b) => {
    if (terkirim.includes(b)) return false;
    const ada = lampiran.find((l) => !dipakai.has(l.id) && asal[l.id] === b);
    if (ada) dipakai.add(ada.id);
    return !ada;
  });
  return { sisa, tertinggal: lampiran.filter((l) => !dipakai.has(l.id)) };
}

/**
 * @param {object} opsi
 * @param {(offeringId:string)=>object} opsi.buat badan POST
 * @param {(offeringId:string)=>void} [opsi.gantiKunci] menyimpan `kunci_buat` baru untuk kelas itu saja
 * @param {(offeringId:string)=>object} opsi.ubah badan PUT untuk draf yang sudah ada (kosong = tidak perlu)
 * @param {(tugasId:string, berkas:File[])=>Promise<unknown>} opsi.unggah
 * @param {string[]} [opsi.terlihat] id lampiran draf yang sudah tampil di formulir
 * `dibaca` pada hasil: id lampiran di server, hanya bila terbit ditolak karena lampiran berubah dan rincian berhasil dibaca
 * @returns {Promise<object>} keadaan baru; tidak pernah melempar
 */
export async function kirimSatuKelas({
  api, unggah, keadaan, buat, ubah, gantiKunci = null, berkas = [], terlihat = [], terbitkan = false, pemakaian, konfig,
}) {
  const k = { ...keadaan, galat: '', jenisGalat: null, tahap: 'simpan', dibaca: null };
  // Rincian terbaru menjadi pegangan: lampiran yang sudah tidak ada di server dilepas dari pasangan berkasnya.
  const bacaDraf = async () => {
    const rincian = await api.rincianTugas(k.id, konfig);
    k.status = rincian.status;
    k.terbitBelumPasti = false;
    const lampiran = rincian.lampiran ?? [];
    const ada = new Set(lampiran.map((l) => l.id));
    k.asal = Object.fromEntries(Object.entries(k.asal).filter(([id]) => ada.has(id)));
    k.ragu = k.ragu.filter((id) => ada.has(id));
    // Jawaban unggahan terakhir tidak diterima, tetapi sesudahnya muncul lampiran baru. Tidak dapat dipastikan lampiran
    // mana milik berkas mana, jadi berkasnya tidak diunggah lagi dan guru yang memutuskan dari daftar di draf.
    const { unggahan } = k;
    const muncul = unggahan ? lampiran.filter((l) => !unggahan.sebelum.includes(l.id)).map((l) => l.id) : [];
    if (muncul.length > 0) {
      k.terkirim = [...k.terkirim, ...unggahan.berkas];
      k.ragu = [...k.ragu, ...muncul];
      k.unggahan = null;
    }
    return lampiran;
  };
  // Server menolak terbit (LAMPIRAN_BERUBAH): rincian dibaca sekali lalu ditampilkan. Tidak diterbitkan ulang sendiri.
  const lampiranBerubah = async (dilihat) => {
    const hasil = { ...k, selesai: false, jenisGalat: 'lampiran' };
    const asal = k.asal;
    let lampiran;
    try {
      lampiran = await bacaDraf();
    } catch {
      return { ...hasil, galat: `${BERUBAH} Daftar terbarunya belum bisa dimuat. Tekan Coba terbitkan lagi; lampiran diperiksa ulang sebelum terbit.` };
    }
    const { tertinggal } = pilahUnggahan(berkas, lampiran, k.asal, terlihat, k.terkirim);
    const dibaca = lampiran.map((l) => l.id);
    const hilang = dilihat.filter((id) => !dibaca.includes(id));
    const bagian = [BERUBAH];
    if (tertinggal.length > 0) bagian.push(`Periksa lampiran di draf: ${tertinggal.map((l) => l.file_name).join(', ')}. Hapus yang tidak ingin ikut terbit.`);
    if (hilang.length > 0) bagian.push('Ada lampiran yang sudah dihapus dari draf.');
    if (hilang.some((id) => berkas.includes(asal[id]))) bagian.push('Berkas pilihan yang lampirannya dihapus akan diunggah lagi; tekan Batal bila tidak ingin ikut terbit.');
    bagian.push('Sesudah diperiksa, tekan Coba terbitkan lagi.');
    return { ...k, selesai: false, jenisGalat: 'lampiran', tertinggal, dibaca, galat: bagian.join(' ') };
  };
  try {
    let lampiran = [];
    let adaSebelumnya = Boolean(k.id);
    if (!k.id) {
      const jawaban = await kirimBerkunci(
        () => api.buatTugas(buat(k.offeringId), konfig),
        gantiKunci && (() => gantiKunci(k.offeringId)),
      );
      k.id = jawaban.data.id;
      k.status = jawaban.data.status ?? 'DRAFT';
      // Kunci buat yang sama sudah pernah sampai: isi terbaru ditulis ke draf itu.
      adaSebelumnya = Boolean(jawaban.already_exists);
    }
    if (adaSebelumnya) {
      lampiran = await bacaDraf();
      const data = ubah(k.offeringId);
      if (k.status === 'DRAFT' && Object.keys(data).length > 0) await api.ubahTugas(k.id, data, konfig);
    }
    if (k.status === 'DRAFT') {
      const { sisa, tertinggal } = pilahUnggahan(berkas, lampiran, k.asal, terlihat, k.terkirim);
      k.tertinggal = tertinggal;
      if (sisa.length > 0) {
        k.tahap = 'unggah';
        // Unggahan terikat pada sesi saat dipanggil, jadi sesi akun semula diperiksa tepat sebelumnya.
        if (konfig?.sesiMasihSama?.() === false) throw galatSesiBerganti();
        k.unggahan = { sebelum: lampiran.map((l) => l.id), berkas: sisa };
        const jawaban = await unggah(k.id, sisa);
        // Server membalas ID menurut urutan unggah, jadi pasangannya pasti.
        const baru = jawaban?.data?.data;
        if (baru?.length === sisa.length) {
          k.asal = { ...k.asal, ...Object.fromEntries(baru.map((l, i) => [l.id, sisa[i]])) };
          k.unggahan = null;
        }
      }
      if (terbitkan) {
        k.tahap = 'terbit';
        // Lampiran yang belum pernah ditampilkan tidak ikut terbit diam-diam: tampilkan dulu, guru yang memutuskan.
        const diketahui = new Set((keadaan.tertinggal ?? []).map((l) => l.id));
        if (tertinggal.some((l) => !diketahui.has(l.id))) {
          const nama = tertinggal.map((l) => l.file_name).join(', ');
          const belumPasti = tertinggal.some((l) => k.ragu.includes(l.id));
          // Bukan unggahan tab ini dan belum pernah ditampilkan: ditambahkan dari tempat lain.
          const dariLuar = tertinggal.some((l) => !diketahui.has(l.id) && !(l.id in k.asal));
          return {
            ...k,
            selesai: false,
            jenisGalat: 'lampiran',
            galat: belumPasti
              ? `Jawaban unggahan sebelumnya tidak diterima, jadi berkas yang sudah dikirim tidak diunggah lagi. Periksa lampiran di draf: ${nama}. Hapus yang tidak ingin ikut terbit. Bila ada berkas yang kurang, batalkan pilihannya lalu pilih lagi. Sesudah itu tekan Coba terbitkan lagi.`
              : `${dariLuar ? `${BERUBAH} Periksa lampiran di draf` : 'Draf masih memuat lampiran di luar berkas yang dipilih'}: ${nama}. Hapus yang tidak ingin ikut terbit, lalu tekan Coba terbitkan lagi.`,
          };
        }
        // Semua yang tampil di layar: daftar di formulir, daftar di hasil kirim, dan lampiran berkas pilihan.
        const dilihat = [...new Set([
          ...terlihat,
          ...diketahui,
          ...Object.keys(k.asal).filter((id) => berkas.includes(k.asal[id])),
        ])];
        try {
          await api.terbitkanTugas(k.id, { lampiran_ids: dilihat }, konfig);
        } catch (galat) {
          if (uraiGalatNilai(galat).kode !== 'LAMPIRAN_BERUBAH') throw galat;
          return await lampiranBerubah(dilihat);
        }
        k.status = 'PUBLISHED';
      }
    }
    if (k.status === 'PUBLISHED' && pemakaian) {
      k.tautan = await tautkanPenilaian({ api, offeringId: k.offeringId, asal: 'TUGAS_MAPEL', asalRef: k.id, pemakaian, konfig });
    }
    k.tahap = null;
    k.selesai = true;
  } catch (galat) {
    const u = uraiGalatNilai(galat);
    k.galat = u.pesan;
    k.jenisGalat = u.jenis;
    k.selesai = false;
    if (k.tahap === 'terbit' && jawabanBelumPasti(k)) k.terbitBelumPasti = true;
  }
  return k;
}

/** Kelas satu per satu; berhenti bila masalahnya bukan pada kelas itu (jaringan, server, atau batas permintaan). */
export async function kirimSemua(daftar, kirim, onKemajuan) {
  const hasil = [...daftar];
  for (let i = 0; i < hasil.length; i += 1) {
    if (hasil[i].selesai) continue;
    hasil[i] = await kirim(hasil[i]);
    onKemajuan?.([...hasil]);
    if (['jaringan', 'server', 'sibuk'].includes(hasil[i].jenisGalat)) break;
  }
  return hasil;
}

/** Tersimpan, tetapi tautan LAD-nya masih perlu keputusan guru. */
export const perluTindakan = (k) => ['konfirmasi', 'pilih_tp', 'gagal'].includes(k.tautan?.status);
/** Draf yang memuat lampiran di luar berkas yang dipilih atau yang unggahannya belum pasti. */
export const adaTertinggal = (k) => k.status === 'DRAFT' && k.tertinggal?.length > 0;
/** Panel hasil tetap ditampilkan: masih ada yang perlu dilihat guru. */
export const perluDilihat = (k) => perluTindakan(k) || adaTertinggal(k);

export const TAHAP = Object.freeze({ simpan: 'menyimpan', unggah: 'mengunggah lampiran', terbit: 'menerbitkan' });

/** Jawaban tidak diterima atau server galat: permintaannya bisa saja sudah berhasil. */
const jawabanBelumPasti = (k) => ['jaringan', 'server'].includes(k.jenisGalat);

/** Satu kalimat keadaan kelas untuk panel hasil. */
export function ringkasKelas(k) {
  if (k.selesai) return k.status === 'PUBLISHED' ? 'Terbit.' : 'Tersimpan sebagai draf.';
  if (!k.galat) return 'Belum dikirim.';
  // Jawaban terbit pernah hilang dan rincian belum terbaca lagi: apa pun galat sesudahnya, statusnya tetap belum pasti.
  if (k.terbitBelumPasti) return `Belum pasti sudah terbit. ${k.galat}`;
  const belumPasti = jawabanBelumPasti(k);
  if (k.tahap === 'unggah') return `Lampiran ${belumPasti ? 'belum pasti terunggah' : 'gagal diunggah'}. Tugas tersimpan sebagai draf. ${k.galat}`;
  if (k.tahap === 'terbit') return `${belumPasti ? 'Belum pasti sudah terbit.' : 'Belum terbit. Tugas tersimpan sebagai draf.'} ${k.galat}`;
  if (belumPasti) return `Belum pasti tersimpan. ${k.galat}`;
  return `Gagal ${TAHAP[k.tahap] ?? 'mengirim'}. ${k.galat}`;
}

/**
 * Keterangan satu berkas pilihan menurut keadaan per kelas. "Diterima" hanya bila server membalas ID-nya. Berkas yang
 * jawaban unggahannya hilang perlu diperiksa selama lampiran barunya (`ragu`) masih ada; sesudah dihapus, berkas itu
 * tidak diunggah lagi dengan sendirinya.
 */
export function keteranganBerkas(berkas, daftar = []) {
  const jumlah = daftar.length;
  const diterima = daftar.filter((k) => Object.values(k.asal).includes(berkas));
  const tanpaJawaban = daftar.filter((k) => k.terkirim.includes(berkas) && !diterima.includes(k));
  const periksa = tanpaJawaban.filter((k) => k.ragu.length > 0).length;
  const dihapus = tanpaJawaban.length - periksa;
  // Jawaban unggahan hilang dan belum diperiksa ulang.
  const tertunda = daftar.filter((k) => jawabanBelumPasti(k) && k.unggahan?.berkas.includes(berkas)).length;
  const bagian = [];
  if (diterima.length > 0) bagian.push(jumlah === 1 ? 'sudah dikirim' : `sudah diterima ${diterima.length} dari ${jumlah} kelas`);
  if (tertunda > 0) bagian.push(`belum pasti sampai${jumlah === 1 ? '' : ` di ${tertunda} kelas`}, diperiksa saat dikirim lagi`);
  if (periksa > 0) bagian.push(`belum pasti sampai${jumlah === 1 ? '' : ` di ${periksa} kelas`}, periksa lampiran di draf`);
  if (dihapus > 0) bagian.push(`lampirannya sudah dihapus${jumlah === 1 ? '' : ` di ${dihapus} kelas`}, batalkan lalu pilih lagi untuk mengirim ulang`);
  return bagian.join('; ') || 'belum diunggah';
}

/** UUID v4; `randomUUID` tidak tersedia di alamat http biasa. */
export function kunciBaru() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  const b = globalThis.crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (n) => n.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
