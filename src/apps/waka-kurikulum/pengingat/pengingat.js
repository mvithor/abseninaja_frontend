// Aturan murni pengingat perangkat ajar: badan permintaan, pemberitahuan hasil, dan tombol mana yang boleh tampil.
// Server lama tidak punya rutenya dan tidak mengirim `diingatkan_pada` atau `guru_belum_diingatkan`: tanpa kunci itu
// tombol pengingat tidak ditampilkan sama sekali.
import { WAKA_API } from '../../../components/perangkat-ajar/perangkatAjarConfig.js';

export const JALUR_INGATKAN = `${WAKA_API}/perangkat-ajar/ingatkan`;

/** Server mendukung pengingat bila barisnya membawa kunci `diingatkan_pada`, walau nilainya null. */
export const dukungPengingat = (baris) => Boolean(baris) && 'diingatkan_pada' in baris;

/** `pengingat_bisa: false` = POST akan dijawab 409 untuk semester itu. Tanpa kuncinya (server lama) tetap ditawarkan. */
export const pengingatBisa = (wadah) => wadah?.pengingat_bisa !== false;

export const badanPengingat = ({ semesterId, guruId, jenis }) => ({
  semester_ajaran_id: semesterId,
  ...(guruId ? { guru_ids: [guruId] } : { semua: true }),
  ...(jenis ? { jenis } : {}),
});

export const kirimPengingat = async (http, badan) => {
  const data = (await http.post(JALUR_INGATKAN, badan)).data?.data;
  return { terkirim: data?.terkirim ?? [], dilewati: data?.dilewati ?? [] };
};

const SEBAB = Object.freeze({
  SUDAH_DIINGATKAN: 'sudah diingatkan hari ini.',
  TIDAK_ADA_YANG_KURANG: 'tidak punya dokumen yang belum diunggah.',
  TIDAK_DITEMUKAN: 'tidak ditemukan di semester ini.',
  AKUN_TIDAK_AKTIF: 'akunnya tidak aktif.',
});

export const pemberitahuanPengingat = ({ terkirim, dilewati }, { guruId, nama } = {}) => {
  if (terkirim.length) {
    return { judul: 'Pengingat terkirim', teks: guruId ? `${nama} diberi tahu.` : `${terkirim.length} guru diberi tahu.` };
  }
  if (!guruId) return { judul: 'Tidak ada yang perlu diingatkan', teks: 'Guru yang belum mengunggah sudah diingatkan hari ini.' };
  const sebab = dilewati[0]?.sebab;
  return {
    judul: 'Pengingat tidak dikirim',
    teks: `${nama} ${SEBAB[sebab] ?? 'tidak diberi tahu.'}`,
    ...(sebab === 'SUDAH_DIINGATKAN' ? {} : { jenis: 'galat' }),
  };
};

/** Tombol sebuah guru dianggap sudah terkirim bila server menyebutnya terkirim atau sudah diingatkan. */
export const guruTertandai = ({ terkirim, dilewati }) => [
  ...terkirim,
  ...dilewati.filter((d) => d.sebab === 'SUDAH_DIINGATKAN').map((d) => d.guru_id),
];
