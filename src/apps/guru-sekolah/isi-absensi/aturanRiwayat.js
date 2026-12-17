// Satu butir riwayat jurnal (satu blok pada satu tanggal) menjadi sesi layar Isi absensi. Hanya untuk mengubah yang
// tersimpan: server menerima isian baru hanya pada hari dan jamnya.

const jamUrut = (a, b) => String(a.jam_mulai).localeCompare(String(b.jam_mulai));

/** Rute riwayat dan detail jurnal mengirim `HH:MM:SS`; layar menulis jam tanpa detik seperti jadwal. */
export const jamMenit = (nilai) => (/^\d\d:\d\d/.test(nilai ?? '') ? nilai.slice(0, 5) : null);

/**
 * Butir semua halaman riwayat: jadwal yang dipindah di antara dua permintaan dapat muncul lagi sesudah kursor. Butir yang
 * seluruh id jurnalnya sudah tampil dibuang. Butir yang masih membawa id baru dibiarkan utuh, supaya ringkasan materinya
 * cocok dengan jurnal yang dibuka.
 */
export function gabungButir(halaman) {
  const sudah = new Set();
  return halaman.flatMap((h) => h?.data ?? []).filter((butir) => {
    const adaBaru = butir.jurnal_ids.some((id) => !sudah.has(id));
    butir.jurnal_ids.forEach((id) => sudah.add(id));
    return adaBaru;
  });
}

/**
 * `rinci`: detail jurnal tiap jam butir itu. `roster`: `meta` daftar murid, yaitu jam blok menurut jadwal sekarang, supaya
 * jam yang berabsensi tanpa jurnal ikut terbaca; dipakai hanya bila memuat semua jam berjurnal (susunan jadwal dapat sudah
 * berubah). Jam di kepala layar ikut blok itu, sama dengan baris riwayatnya.
 */
export function blokRiwayat(rinci, roster) {
  const urut = [...rinci].sort(jamUrut);
  const berjurnal = urut.map((r) => r.jadwal_pelajaran_id);
  const blockIds = roster?.block_ids;
  const sesuai = Boolean(blockIds?.length) && berjurnal.every((id) => blockIds.includes(id));
  const jadwalIds = sesuai ? blockIds : berjurnal;
  const jamBlokIni = (bidang, cadangan) => (sesuai ? jamMenit(roster[bidang]) : null) ?? jamMenit(cadangan);
  const jurnalJam = (id) => urut.find((r) => r.jadwal_pelajaran_id === id)?.id ?? null;
  const jam = jadwalIds.map((id, i) => ({
    jadwal_id: id, jam_ke: i + 1, jurnal_id: jurnalJam(id),
    absensi_sudah_diisi: true, bisa_diisi: false, bisa_diisi_absensi: false, bisa_diisi_jurnal: false,
  }));
  return {
    tanggal: urut[0].tanggal,
    blok: {
      riwayat: true, id: jadwalIds[0], jadwal_ids: jadwalIds, jam,
      mapel: urut[0].mapel, kelas: urut[0].kelas,
      jam_mulai: jamBlokIni('jam_mulai', urut[0].jam_mulai), jam_selesai: jamBlokIni('jam_selesai', urut[urut.length - 1].jam_selesai),
      keadaan: 'tertutup', izin_guru: false, absensi_sudah_diisi: true, jurnal_sudah_diisi: true, jurnal_id: jurnalJam(jadwalIds[0]),
    },
  };
}
