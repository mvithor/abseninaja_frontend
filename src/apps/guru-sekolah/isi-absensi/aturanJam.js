// Keadaan per jam satu blok. Server yang mengirim `jam[]` pada jadwal hari ini menentukan jam mana yang sudah berisi dan
// mana yang masih boleh diisi. Server lama tidak, sehingga web hanya menulis yang pasti diterima (operasional.MD 71).

export const jamBlok = (blok) => (Array.isArray(blok?.jam) && blok.jam.length
  ? blok.jam.map((j, i) => ({
    id: j.jadwal_id, ke: j.jam_ke ?? i + 1, absensi: Boolean(j.absensi_sudah_diisi), jurnalId: j.jurnal_id ?? null,
    // Server baru memisahkan keduanya (jam bukan KBM menerima jurnal tetapi tidak absensi).
    bisaAbsensi: Boolean(j.bisa_diisi_absensi ?? j.bisa_diisi), bisaJurnal: Boolean(j.bisa_diisi_jurnal ?? j.bisa_diisi),
  }))
  : null);

/**
 * Alasan isian BARU tidak dapat dibuat; '' = boleh. Mengubah yang sudah tersimpan tidak dibatasi di layar (server
 * bagian 27 tidak membatasinya dengan jam, sama dengan aplikasi ponsel); penolakan server ditampilkan apa adanya.
 */
export const alasanTanpaIsiBaru = (blok) => {
  if (blok?.riwayat) {
    return blok.dapat_ubah_absensi === false || blok.dapat_ubah_jurnal === false
      ? 'Dibuka dari riwayat jurnal. Yang belum diisi tidak dapat ditambahkan dari sini.'
      : 'Dibuka dari riwayat jurnal. Isian yang tersimpan dapat diubah; yang belum diisi tidak dapat ditambahkan dari sini.';
  }
  if (blok?.izin_guru) return 'Guru tercatat izin atau sakit pada sesi ini. Isian baru tidak dapat dibuat, dan server dapat menolak perubahan.';
  if (blok?.keadaan === 'tertutup') return 'Sesi ini sudah tertutup. Isian yang tersimpan masih dapat diubah; yang belum diisi tidak dapat ditambahkan.';
  return '';
};

/**
 * Sasaran jurnal satu blok. Tiap sasaran adalah jurnal tersimpan (`jurnalId`) atau jam yang akan dibuatkan (`jam`:
 * semua jam blok untuk satu kiriman `apply_block`, atau tepat satu jam). `ke` null = seluruh blok atau tidak diketahui.
 * `baru`: id jurnal yang dibuat di layar ini per jam. `terisi`: jam yang berisi absensi menurut id-list, null bila
 * belum diketahui. `tertutup`: jam tanpa jurnal yang tidak dapat diisi lagi.
 */
export function sasaranJurnalSesi({ blok, jamIds, jam, baru = {}, sasaran, terisi = null, satu = null }) {
  if (jam) {
    const semua = jam.map((j) => ({ ...j, jurnalId: j.jurnalId ?? baru[j.id] ?? null }));
    // Sesudah absensi diisi satu jam saja (`satu`), jurnal ditawarkan per jam, bukan satu kiriman blok.
    const sempit = semua.some((j) => j.id === satu && !j.jurnalId && j.bisaJurnal);
    if (!sempit && semua.every((j) => !j.jurnalId && j.bisaJurnal)) {
      return { daftar: [{ kunci: 'blok', ke: null, jurnalId: null, jam: semua.map((j) => j.id) }], tertutup: [], catatan: '' };
    }
    return {
      daftar: semua.filter((j) => j.jurnalId || j.bisaJurnal)
        .map((j) => ({ kunci: j.id, ke: j.ke, jurnalId: j.jurnalId, jam: [j.id] })),
      tertutup: semua.filter((j) => !j.jurnalId && !j.bisaJurnal).map((j) => j.ke),
      catatan: '',
    };
  }
  const banyak = jamIds.length > 1;
  const jurnalId = blok.jurnal_id ?? baru[blok.id] ?? Object.values(baru)[0] ?? null;
  if (jurnalId) {
    return {
      daftar: [{ kunci: 'jurnal', ke: null, jurnalId, jam: jamIds }],
      tertutup: [],
      catatan: banyak ? 'Yang dibuka di sini jurnal satu jam. Jurnal jam lain diperiksa lewat aplikasi ponsel.' : '',
    };
  }
  if (blok.jurnal_sudah_diisi) return { daftar: [], tertutup: [], catatan: '' };
  let tujuan = sasaran.apply_block ? jamIds : [sasaran.jadwal_pelajaran_id];
  let catatan = '';
  // Lewat jam selesai, server hanya menerima jurnal untuk jam yang absensinya sudah tersimpan.
  if (blok.keadaan === 'terlewat_boleh_dilengkapi' && tujuan.length > 1) {
    const ada = jamIds.filter((id) => terisi?.includes(id));
    if (ada.length !== jamIds.length) {
      tujuan = ada.slice(0, 1);
      if (tujuan.length) {
        catatan = `Dari web, jurnal hanya dapat diisi untuk jam ke ${jamIds.indexOf(tujuan[0]) + 1}. Jam lain lewat aplikasi ponsel.`;
      }
    }
  }
  if (!tujuan.length) return { daftar: [], tertutup: [], catatan };
  const ke = banyak && tujuan.length === 1 ? jamIds.indexOf(tujuan[0]) + 1 : null;
  return { daftar: [{ kunci: 'baru', ke, jurnalId: null, jam: tujuan }], tertutup: [], catatan };
}
