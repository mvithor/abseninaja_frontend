// Penyegaran nilai dari aplikasi sebelum keadaan RDM dibaca. Kegagalannya tidak menahan tab; yang ditahan hanya
// unduhan kelas yang punya nilai tertaut. Tanpa React dan axios.
import { galatSegarkan, segarkanSekali, sudahTersinkron } from '../nilai-aplikasi/segarkan.js';
import { ringkasSalin } from '../nilai-aplikasi/aturan.js';

/** `status`: 'tersinkron', 'berjalan', 'gagal', atau 'tidak_berlaku' (tidak ada lagi yang akan disalin ke kelas ini). */
export async function segarkanDulu({ kunci, kirim }) {
  try {
    const jawaban = await segarkanSekali({ kunci, kirim });
    if (jawaban?.dilewati === true) {
      return { status: sudahTersinkron(kunci) ? 'tersinkron' : 'berjalan', catatan: null, berubah: false };
    }
    const hasil = ringkasSalin(jawaban?.salin);
    return {
      status: 'tersinkron',
      catatan: hasil.penting ? { severity: 'info', teks: `Nilai dari aplikasi diperbarui. ${hasil.teks}` } : null,
      berubah: hasil.berubah,
    };
  } catch (error) {
    const galat = galatSegarkan(error);
    const kode = error?.response?.data?.kode;
    let status = 'gagal';
    if (kode === 'SINKRON_BERJALAN') status = 'berjalan';
    else if (galat.henti && error?.response?.status !== 403) status = 'tidak_berlaku';
    return { status, catatan: galat.catatan, berubah: galat.muatUlang };
  }
}

/**
 * Ada nilai aplikasi yang masuk ke berkas RDM (nilai TP atau SAS) di kelas ini. Tautan yang sumbernya hilang tidak
 * dihitung: server tidak memberi perannya, dan sumber itu tidak menyalin apa pun lagi. Sisanya sudah terlihat dari tautan
 * yang masih ada dan sel yang terkunci.
 */
export const adaNilaiTertaut = (aplikasi, sas) => Boolean(
  aplikasi?.penilaian?.some((p) => ['SUMATIF_TP', 'SAS'].includes(p.tautan?.peran))
  || aplikasi?.sel_terkunci?.tp?.length
  || sas?.penilaian_tertaut > 0
  || sas?.nilai_sas?.some((n) => n.terkunci),
);
