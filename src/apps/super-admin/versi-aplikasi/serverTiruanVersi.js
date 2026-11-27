// Server tiruan rute versi aplikasi untuk `*.test.js`; tidak diimpor kode aplikasi. Penolakannya mengikuti backend komit
// 36727ef: penanda `diubah_pada_diharapkan` yang salah bentuk dijawab 400, yang basi dijawab 409, dan keduanya tidak
// menyimpan apa pun. Seperti di server, penanda bersifat opsional.

export const PESAN_VERSI_BERUBAH = (
  'Pengaturan versi sudah diubah sejak halaman ini dibuka. Muat ulang, periksa nilainya, lalu simpan lagi.'
);

const POLA_WAKTU_ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
const AWAL_WAKTU_SIMPAN = Date.parse('2026-11-28T06:00:00.000Z');

const tolak = (status, kode, msg) => Object.assign(new Error(String(status)), {
  response: { status, data: { success: false, msg, message: msg, kode } },
});

/** @param {{android: object, ios: object}} awal bentuk jawaban GET per platform */
export function buatServerTiruanVersi(awal) {
  const data = structuredClone(awal);
  let jumlahSimpan = 0;
  const server = {
    /** `[metode, jalur, badan?]` untuk tiap permintaan yang diterima, termasuk yang ditolak. */
    catatan: [],
    /** Diisi uji: GET berikutnya putus jaringan selama bernilai true. */
    getPutus: false,
    /** Diisi uji: GET berikutnya tidak pernah dijawab selama bernilai true. */
    getMacet: false,
    /** Diisi uji: PUT tetap disimpan, tetapi jawabannya hilang. */
    jawabanPutHilang: false,
    data: () => structuredClone(data),
    /** Perubahan oleh admin lain; `diubah_pada` ikut berganti. */
    ubahOlehAdminLain(platform, ubah = {}) {
      jumlahSimpan += 1;
      data[platform] = {
        ...data[platform], diubah_oleh: 9, ...ubah,
        diubah_pada: new Date(AWAL_WAKTU_SIMPAN + jumlahSimpan * 1000).toISOString(),
      };
      return structuredClone(data[platform]);
    },
    async get(jalur) {
      server.catatan.push(['get', jalur]);
      if (server.getMacet) return new Promise(() => {});
      if (server.getPutus) throw new Error('Network Error');
      return { data: { success: true, data: server.data() } };
    },
    async put(jalur, badan) {
      server.catatan.push(['put', jalur, structuredClone(badan)]);
      const platform = jalur.split('/').pop();
      const { diubah_pada_diharapkan: diharapkan, ...isi } = badan;
      if (diharapkan !== undefined) {
        if (diharapkan !== null && !(typeof diharapkan === 'string' && POLA_WAKTU_ISO.test(diharapkan))) {
          throw tolak(400, 'DATA_TIDAK_VALID',
            'diubah_pada_diharapkan harus berupa nilai diubah_pada dari server atau null.');
        }
        if (diharapkan !== data[platform].diubah_pada) throw tolak(409, 'VERSI_SUDAH_BERUBAH', PESAN_VERSI_BERUBAH);
      }
      const lama = data[platform];
      const batas = lama.kode_build_minimum === null ? 1 : Math.max(lama.kode_build_minimum, lama.kode_build_terbaru);
      if (isi.kode_build_minimum > batas) {
        throw tolak(400, 'URUTAN_VERSI_MINIMUM', `kode_build_minimum hanya boleh dinaikkan sampai ${batas}.`);
      }
      const tersimpan = server.ubahOlehAdminLain(platform, { ...isi, diubah_oleh: 7 });
      if (server.jawabanPutHilang) throw new Error('Network Error');
      return { data: { success: true, msg: 'Versi aplikasi berhasil disimpan.', data: tersimpan } };
    },
  };
  return server;
}
