// Menyimpan tugas ke satu kelas, lalu kelas berikutnya (kontrak bagian 5): buat draf (dengan kunci buat) atau perbarui
// draf yang sudah ada, unggah lampiran dalam satu permintaan, terbitkan, lalu tautkan ke LAD. Kelas yang gagal dapat
// diulang sendiri tanpa membuat tugas kembar.
import { galatSesiBerganti } from '../../../utils/cacheSesi.js';
import { kirimBerkunci } from '../penilaian-bersama/kirimBerkunci.js';
import { uraiGalatNilai } from '../penilaian-bersama/galatPenilaian.js';
import { tautkanPenilaian } from '../penilaian-bersama/tautkan.js';

export const keadaanKelas = (offeringId, id = null) => ({
  offeringId, id, status: null, selesai: false, unggahDicoba: false, lampiranSebelum: [], tahap: null, galat: '',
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
const sidik = (nama, ukuran, tipe) => (gambar(nama, tipe) ? nama : `${nama}|${Number(ukuran)}`);

/** Berkas yang belum ada di server (dipakai hanya sesudah unggahan yang hasilnya belum pasti). */
export function belumTerunggah(berkas, lampiran = []) {
  const ada = new Map();
  lampiran.forEach((l) => {
    const kunci = sidik(l.file_name, l.file_size, l.mime_type);
    ada.set(kunci, (ada.get(kunci) ?? 0) + 1);
  });
  return berkas.filter((b) => {
    const kunci = sidik(namaTersimpan(b.name), b.size, b.type);
    if (!ada.get(kunci)) return true;
    ada.set(kunci, ada.get(kunci) - 1);
    return false;
  });
}

/**
 * @param {object} opsi
 * @param {(offeringId:string)=>object} opsi.buat badan POST
 * @param {(offeringId:string)=>void} [opsi.gantiKunci] menyimpan `kunci_buat` baru untuk kelas itu saja
 * @param {(offeringId:string)=>object} opsi.ubah badan PUT untuk draf yang sudah ada (kosong = tidak perlu)
 * @param {(tugasId:string, berkas:File[])=>Promise<unknown>} opsi.unggah
 * @returns {Promise<object>} keadaan baru; tidak pernah melempar
 */
export async function kirimSatuKelas({
  api, unggah, keadaan, buat, ubah, gantiKunci = null, berkas = [], terbitkan = false, pemakaian, konfig,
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
      if (adaSebelumnya) k.unggahDicoba = true;
    }
    if (adaSebelumnya) {
      const rincian = await api.rincianTugas(k.id, konfig);
      k.status = rincian.status;
      lampiran = rincian.lampiran ?? [];
      const data = ubah(k.offeringId);
      if (k.status === 'DRAFT' && Object.keys(data).length > 0) await api.ubahTugas(k.id, data, konfig);
    }
    if (k.status === 'DRAFT') {
      const sisa = k.unggahDicoba
        ? belumTerunggah(berkas, lampiran.filter((l) => !k.lampiranSebelum.includes(l.id)))
        : berkas;
      if (sisa.length > 0) {
        k.tahap = 'unggah';
        // Unggahan terikat pada sesi saat dipanggil, jadi sesi akun semula diperiksa tepat sebelumnya.
        if (konfig?.sesiMasihSama?.() === false) throw galatSesiBerganti();
        // Lampiran yang sudah ada sebelum unggahan pertama bukan hasil unggahan ini, walau namanya sama.
        if (!k.unggahDicoba) k.lampiranSebelum = lampiran.map((l) => l.id);
        k.unggahDicoba = true;
        await unggah(k.id, sisa);
      }
      if (terbitkan) {
        k.tahap = 'terbit';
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
