// Menyimpan tugas ke satu kelas, lalu kelas berikutnya (kontrak bagian 5): buat draf (dengan kunci buat) atau perbarui
// draf yang sudah ada, unggah lampiran dalam satu permintaan, terbitkan, lalu tautkan ke LAD. Kelas yang gagal dapat
// diulang sendiri tanpa membuat tugas kembar.
import { galatSesiBerganti } from '../../../utils/cacheSesi.js';
import { kirimBerkunci } from '../penilaian-bersama/kirimBerkunci.js';
import { uraiGalatNilai } from '../penilaian-bersama/galatPenilaian.js';
import { tautkanPenilaian } from '../penilaian-bersama/tautkan.js';

export const keadaanKelas = (offeringId, id = null) => ({
  offeringId, id, status: null, selesai: false, unggahan: null, asal: {}, tertinggal: [], tahap: null, galat: '',
  jenisGalat: null, tautan: null,
});

// Sama dengan `sanitasiNama` di server: nama yang tersimpan bukan selalu nama berkas di perangkat.
const namaTersimpan = (nama) => {
  const dasar = String(nama ?? '').split(/[\\/]/).pop()
    .replace(/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069"<>]/g, '') // eslint-disable-line no-control-regex
    .replace(/^[.\s]+/, '').trimEnd();
  return [...dasar].slice(0, 255).join('') || 'berkas';
};
// Gambar dikodekan ulang server sehingga ukurannya berubah: hanya namanya yang dapat dicocokkan.
const gambar = (nama, tipe) => String(tipe ?? '').startsWith('image/') || /\.(jpe?g|png|hei[cf])$/i.test(nama);
const kunciLampiran = (nama, ukuran, tipe) => (gambar(nama, tipe) ? nama : `${nama}|${Number(ukuran)}`);
// Berkas di perangkat guru: pilihan lain bernama sama berbeda ukuran atau waktu ubah.
const sidikLokal = (b) => `${b.name}|${b.size}|${b.lastModified}`;

/** Catatan satu unggahan: berkas yang dikirim dan lampiran yang sudah ada sebelum itu. */
export const catatUnggahan = (berkas, lampiran = []) => ({
  sebelum: lampiran.map((l) => l.id),
  berkas: berkas.map((b) => ({ sidik: sidikLokal(b), kunci: kunciLampiran(namaTersimpan(b.name), b.size, b.type) })),
});

/** Lampiran yang muncul sesudah unggahan terakhir berasal dari berkas unggahan itu. @returns id lampiran -> sidik */
export function catatAsal(asal, unggahan, lampiran = []) {
  if (!unggahan) return asal;
  const hasil = { ...asal };
  const baru = lampiran.filter((l) => !unggahan.sebelum.includes(l.id) && !hasil[l.id]);
  unggahan.berkas.forEach(({ sidik, kunci }) => {
    const i = baru.findIndex((l) => kunciLampiran(l.file_name, l.file_size, l.mime_type) === kunci);
    if (i >= 0) hasil[baru.splice(i, 1)[0].id] = sidik;
  });
  return hasil;
}

/**
 * `sisa`: berkas pilihan yang belum ada di server (hanya yang pernah dikirim, sama persis, dan sampai yang tidak dikirim
 * lagi). `tertinggal`: lampiran di server yang tidak diwakili berkas pilihan dan tidak tampil di formulir (`terlihat`).
 */
export function pilahUnggahan(berkas, lampiran = [], asal = {}, terlihat = []) {
  const dipakai = new Set(terlihat);
  const sisa = berkas.filter((b) => {
    const ada = lampiran.find((l) => !dipakai.has(l.id) && asal[l.id] === sidikLokal(b));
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
 * @returns {Promise<object>} keadaan baru; tidak pernah melempar
 */
export async function kirimSatuKelas({
  api, unggah, keadaan, buat, ubah, gantiKunci = null, berkas = [], terlihat = [], terbitkan = false, pemakaian, konfig,
}) {
  const k = { ...keadaan, galat: '', jenisGalat: null, tahap: 'simpan' };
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
      const rincian = await api.rincianTugas(k.id, konfig);
      k.status = rincian.status;
      lampiran = rincian.lampiran ?? [];
      k.asal = catatAsal(k.asal, k.unggahan, lampiran);
      k.unggahan = null;
      const data = ubah(k.offeringId);
      if (k.status === 'DRAFT' && Object.keys(data).length > 0) await api.ubahTugas(k.id, data, konfig);
    }
    if (k.status === 'DRAFT') {
      const { sisa, tertinggal } = pilahUnggahan(berkas, lampiran, k.asal, terlihat);
      k.tertinggal = tertinggal;
      if (sisa.length > 0) {
        k.tahap = 'unggah';
        // Unggahan terikat pada sesi saat dipanggil, jadi sesi akun semula diperiksa tepat sebelumnya.
        if (konfig?.sesiMasihSama?.() === false) throw galatSesiBerganti();
        k.unggahan = catatUnggahan(sisa, lampiran);
        await unggah(k.id, sisa);
      }
      if (terbitkan) {
        k.tahap = 'terbit';
        // Lampiran yang belum pernah ditampilkan tidak ikut terbit diam-diam: tampilkan dulu, guru yang memutuskan.
        const diketahui = new Set((keadaan.tertinggal ?? []).map((l) => l.id));
        if (tertinggal.some((l) => !diketahui.has(l.id))) {
          const nama = tertinggal.map((l) => l.file_name).join(', ');
          return {
            ...k,
            selesai: false,
            jenisGalat: 'lampiran',
            galat: `Draf masih memuat lampiran di luar berkas yang dipilih: ${nama}. Hapus yang tidak ingin ikut terbit, lalu tekan Coba terbitkan lagi.`,
          };
        }
        await api.terbitkanTugas(k.id, konfig);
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
/** Draf yang masih memuat lampiran di luar berkas yang dipilih. */
export const adaTertinggal = (k) => k.status === 'DRAFT' && k.tertinggal?.length > 0;
/** Panel hasil tetap ditampilkan: masih ada yang perlu dilihat guru. */
export const perluDilihat = (k) => perluTindakan(k) || adaTertinggal(k);

export const TAHAP = Object.freeze({ simpan: 'menyimpan', unggah: 'mengunggah lampiran', terbit: 'menerbitkan' });

/** Satu kalimat keadaan kelas untuk panel hasil. */
export function ringkasKelas(k) {
  if (k.selesai) return k.status === 'PUBLISHED' ? 'Terbit.' : 'Tersimpan sebagai draf.';
  if (!k.galat) return 'Belum dikirim.';
  if (k.tahap === 'unggah') return `Lampiran gagal diunggah. Tugas tersimpan sebagai draf. ${k.galat}`;
  if (k.tahap === 'terbit') return `Belum terbit. Tugas tersimpan sebagai draf. ${k.galat}`;
  return `Gagal ${TAHAP[k.tahap] ?? 'mengirim'}. ${k.galat}`;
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
