// Satu dropdown "Kelas" untuk tiga cakupan: semua kelas, satu tingkat, atau satu sampai beberapa kelas.
// Yang terkirim selalu berasal dari daftar tingkat dan kelas yang termuat (dijaga lagi oleh `periksaPilihan`).
const larik = (nilai) => (Array.isArray(nilai) ? nilai : []);
const sama = (a, b) => String(a) === String(b);
const angka = (nilai) => (nilai === null || nilai === undefined || nilai === '' || !Number.isFinite(Number(nilai)) ? null : Number(nilai));

export const sebutanTingkat = (nama) => (/^kelas\b/i.test(String(nama ?? '')) ? String(nama) : `Kelas ${nama}`);

/**
 * `peta`: baris per kelas dari dasbor (`id`, `tingkatId`, `jumlahMurid`), hanya untuk mengelompokkan dan menghitung murid.
 * Kelas yang tingkatnya tidak diketahui tetap bisa dipilih, di bawah "Lainnya".
 */
export function susunOpsiSasaran({ isian, tingkat, kelas, peta }) {
  const daftarKelas = larik(kelas);
  const daftarTingkat = larik(tingkat);
  const rinci = new Map(larik(peta).map((k) => [String(k.id), k]));
  const terpilih = new Set(isian.cakupan === 'kelas' ? isian.kelasIds.map(String) : []);
  const barisKelas = (k) => {
    const murid = angka(k.jumlah_murid ?? rinci.get(String(k.id))?.jumlahMurid);
    return {
      nilai: `k:${k.id}`,
      teks: String(k.nama_kelas ?? ''),
      ...(murid !== null && { kecil: `${new Intl.NumberFormat('id-ID').format(murid)} murid` }),
      dipilih: terpilih.has(String(k.id)),
    };
  };
  const tingkatKelas = (k) => k.tingkat_id ?? rinci.get(String(k.id))?.tingkatId ?? null;

  const opsi = [{
    nilai: 'semua',
    teks: daftarKelas.length ? `Semua kelas (${daftarKelas.length})` : 'Semua kelas',
    dipilih: isian.cakupan === 'semua',
    luas: true,
  }];
  const sudah = new Set();
  for (const t of daftarTingkat) {
    opsi.push({
      nilai: `t:${t.id}`,
      jenis: 'grup',
      teks: sebutanTingkat(t.nama_tingkat),
      dipilih: isian.cakupan === 'tingkat' && sama(isian.tingkatId, t.id),
      luas: true,
    });
    for (const k of daftarKelas) {
      const id = tingkatKelas(k);
      if (id === null || !sama(id, t.id)) continue;
      sudah.add(k.id);
      opsi.push(barisKelas(k));
    }
  }
  const sisa = daftarKelas.filter((k) => !sudah.has(k.id));
  if (sisa.length && daftarTingkat.length) opsi.push({ nilai: 'lainnya', jenis: 'judul', teks: 'Lainnya', dipilih: false });
  return opsi.concat(sisa.map(barisKelas));
}

/** Teks tombol. Hanya pilihan yang ada di daftar termuat yang dihitung. */
export function teksSasaran({ isian, tingkat, kelas }) {
  if (isian.cakupan === 'tingkat') {
    const t = larik(tingkat).find((x) => sama(x.id, isian.tingkatId));
    return t ? sebutanTingkat(t.nama_tingkat) : 'Pilih kelas';
  }
  if (isian.cakupan === 'kelas') {
    const terpilih = larik(kelas).filter((k) => isian.kelasIds.some((id) => sama(id, k.id)));
    if (terpilih.length === 0) return 'Pilih kelas';
    return terpilih.length === 1 ? String(terpilih[0].nama_kelas ?? '') : `${terpilih.length} kelas dipilih`;
  }
  const jumlah = larik(kelas).length;
  return jumlah ? `Semua kelas (${jumlah})` : 'Semua kelas';
}

/** Perubahan isian untuk satu pilihan. Tidak pernah melebar ke "semua" hanya karena centang terakhir dilepas. */
export function pilihSasaran(isian, nilai, { tingkat, kelas }) {
  if (nilai === 'semua') return { cakupan: 'semua', tingkatId: '', kelasIds: [] };
  const id = nilai.slice(2);
  if (nilai.startsWith('t:')) {
    const t = larik(tingkat).find((x) => sama(x.id, id));
    return t ? { cakupan: 'tingkat', tingkatId: t.id, kelasIds: [] } : {};
  }
  const k = larik(kelas).find((x) => sama(x.id, id));
  if (!k) return {};
  const lama = isian.cakupan === 'kelas' ? isian.kelasIds : [];
  const kelasIds = lama.some((x) => sama(x, k.id)) ? lama.filter((x) => !sama(x, k.id)) : [...lama, k.id];
  return { cakupan: 'kelas', tingkatId: '', kelasIds };
}
