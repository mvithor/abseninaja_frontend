// Garis waktu riwayat: versi terbaru di atas; tiap versi = keputusan (atau menunggu) lalu unggahannya.

/** `riwayat`: jawaban rute riwayat (`{ versi, diunggah_pada, nama_file, ukuran, terlambat, keputusan }`). */
export const peristiwaRiwayat = (riwayat) => {
  const urut = [...riwayat].sort((a, b) => b.versi - a.versi);
  return urut.flatMap((item, i) => {
    const k = item.keputusan;
    const hasil = [];
    if (k) {
      const disetujui = k.status === 'disetujui';
      hasil.push({
        jenis: disetujui ? 'D' : 'R', judul: disetujui ? 'Disetujui' : 'Diminta revisi',
        versi: item.versi, oleh: k.oleh, pada: k.pada, catatan: k.catatan,
      });
    } else if (i === 0) {
      hasil.push({ jenis: 'M', judul: 'Menunggu validasi', versi: item.versi });
    }
    hasil.push({
      jenis: 'U', judul: 'Diunggah', versi: item.versi, pada: item.diunggah_pada, terlambat: Boolean(item.terlambat), item,
    });
    // Penanda "Terbaru" hanya di peristiwa paling atas, dan hanya bila ada versi sebelumnya.
    if (i === 0 && urut.length > 1) hasil[0].terbaru = true;
    return hasil;
  });
};
