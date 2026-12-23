// Pengiriman Perangkat Ajar guru: satu permintaan (PDF, opsional Word), atau dua langkah (PDF, lalu lampiran Word
// pertama pada versi itu). Setiap permintaan lewat `kirimUnggah`, jadi ulang otomatisnya tidak berbeda.

import { penyimpanKunciHasilTidakPasti } from '../../utils/hasilTidakPasti.js';
import { kirimUnggah } from '../../utils/unggah.js';
import { validasiFileWord } from './lampiranWord.js';
import { HEADER_FITUR } from './finalisasiPerangkat.js';
import { GURU_API } from './perangkatAjarConfig.js';

const galatSesiBerganti = () => Object.assign(new Error('Unggahan dibatalkan.'), { name: 'AbortError' });

// Dibentuk seperti penolakan 422 agar tidak dibaca sebagai hasil belum pasti: tidak ada yang terkirim.
const galatWordTidakSah = (msg) => Object.assign(new Error(msg), { response: { status: 422, data: { msg } } });

/**
 * @param {object} opsi
 * @param {boolean} [opsi.draf] Simpan sebagai draf (belum dikirim ke Waka); hanya bila kemampuan `finalisasi` ada.
 * @param {{ dokumenId: string, versi: number }|null} [opsi.tersimpan] Versi ber-PDF yang sudah ada; bila diisi,
 *   hanya Word yang dikirim (lampiran pertama, atau lanjutan sesudah Word gagal).
 * @param {(t: { dokumenId: string, versi: number }) => void} [opsi.onTersimpan] Dipanggil begitu PDF pada langkah
 *   pertama tersimpan, sebelum Word dikirim.
 * @param {() => boolean} [opsi.wordMasihTersedia] Diperiksa sesudah PDF tersimpan: server dapat berhenti menerima
 *   lampiran selagi PDF terkirim.
 * @returns {Promise<{ badan: object, wordTertunda?: true }|{ lampiranVersi: number }|{ lampiranTidakTersedia: true }>}
 */
export async function kirimPerangkatAjar({
  penugasanId, jenis, pdf, word = null, draf = false, duaLangkah = false, tersimpan = null, onTersimpan, onStatus,
  onUploadProgress, wordMasihTersedia = () => true, kirim = kirimUnggah,
}) {
  const sesi = penyimpanKunciHasilTidakPasti.sesi();
  const pos = (url, data) => kirim({
    metode: 'post', url, data, headers: HEADER_FITUR, onStatus, onUploadProgress,
  });
  let sasaran = tersimpan;

  if (!sasaran) {
    const formData = new FormData();
    formData.append('penugasan_id', penugasanId);
    formData.append('jenis', jenis);
    formData.append('file', pdf);
    // Backend tanpa kemampuan lampiran_word menolak field `sumber`; pemanggil hanya mengisi `word` bila ada.
    if (word && !duaLangkah) formData.append('sumber', word);
    // Hanya bila server menyatakan kemampuan `finalisasi`: backend lama mengabaikan `draf` dan langsung mengirim.
    if (draf) formData.append('draf', '1');
    const res = await pos(`${GURU_API}/perangkat-ajar/unggah`, formData);
    if (!(duaLangkah && word)) return { badan: res.data };

    const dokumen = res.data?.data;
    // Pada draf, versi yang baru disimpan ada di `draf.versi`; `versi_terakhir` tetap versi terkirim (28.15.1).
    const versiBaru = dokumen?.draf?.versi ?? dokumen?.versi_terakhir;
    if (!dokumen?.id || !versiBaru) return { badan: res.data, wordTertunda: true };
    sasaran = { dokumenId: dokumen.id, versi: versiBaru };
    // Berkas milik sesi yang memilihnya: akun yang masuk sesudahnya tidak diberi tahu dan tidak mengirimkannya.
    if (penyimpanKunciHasilTidakPasti.sesi() !== sesi) throw galatSesiBerganti();
    onTersimpan?.(sasaran);
    if (!wordMasihTersedia()) return { lampiranTidakTersedia: true };
  }

  const pesanWord = validasiFileWord(word);
  if (pesanWord) throw galatWordTidakSah(pesanWord);
  const formData = new FormData();
  formData.append('file', word);
  formData.append('versi', sasaran.versi);
  await pos(`${GURU_API}/perangkat-ajar/dokumen/${encodeURIComponent(sasaran.dokumenId)}/sumber`, formData);
  return { lampiranVersi: sasaran.versi };
}
