// Tautan aktivasi bersifat rahasia dan hanya disimpan di memori komponen.
const teksTerisi = (nilai) => (typeof nilai === 'string' && nilai.trim() !== '' ? nilai.trim() : null);

const adalahObjekBiasa = (nilai) => (
  nilai !== null
  && typeof nilai === 'object'
  && !Array.isArray(nilai)
  && !(nilai instanceof Error)
);

const normalisasiTeksBanding = (teks) => (
  String(teks || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
);

const adalahKalimatWhatsappTidakOtomatis = (kalimat) => (
  /(layanan\s+)?whatsapp.*(nonaktif|dinonaktifkan|tidak aktif|mati)/i.test(kalimat)
  || /informasi akun.*tidak dikirim otomatis/i.test(kalimat)
  || /sampaikan.*manual|disampaikan.*kepada wali/i.test(kalimat)
);

/**
 * Menentukan apakah `peringatan` dari server mengulang makna yang sudah disampaikan di `pesan`
 * (misalnya saat WhatsApp nonaktif di `addWaliSiswa`, di mana `msg` dan `peringatan` sama-sama
 * menyatakan informasi akun tidak dikirim otomatis melalui WhatsApp).
 * Peringatan lain atau peringatan yang memuat kalimat tambahan tidak ditelan.
 */
export function peringatanSamaDenganPesan(pesan, peringatan) {
  const teksPesan = teksTerisi(pesan);
  const teksPeringatan = teksTerisi(peringatan);
  if (!teksPesan || !teksPeringatan) return false;

  const normalPesan = normalisasiTeksBanding(teksPesan);
  const normalPeringatan = normalisasiTeksBanding(teksPeringatan);
  if (normalPeringatan && normalPesan.includes(normalPeringatan)) {
    return true;
  }

  const pesanMenyebutWaTidakOtomatis = (
    /whatsapp/i.test(teksPesan) && /tidak dikirim otomatis/i.test(teksPesan)
  );
  if (!pesanMenyebutWaTidakOtomatis) return false;

  const kalimatPeringatan = teksPeringatan
    .split(/[.;!\n]+/)
    .map((bagian) => bagian.trim())
    .filter(Boolean);
  return kalimatPeringatan.length > 0 && kalimatPeringatan.every(adalahKalimatWhatsappTidakOtomatis);
}

/**
 * Membaca respons sukses `POST /api/v1/admin-sekolah/wali-siswa`.
 * Menentukan apakah panel informasi menetap (peringatan, email, link_aktivasi) harus ditampilkan
 * tanpa pindah halaman otomatis.
 */
export function bacaHasilTambahWali(respons) {
  const body = adalahObjekBiasa(respons) ? respons : {};
  const data = adalahObjekBiasa(body.data) ? body.data : {};
  const pesan = teksTerisi(body.msg) ?? teksTerisi(body.message) ?? 'Wali murid berhasil ditambahkan.';
  const peringatanMentah = teksTerisi(body.peringatan);
  const peringatan = peringatanSamaDenganPesan(pesan, peringatanMentah) ? null : peringatanMentah;
  const email = teksTerisi(data.email);
  const linkAktivasi = teksTerisi(data.link_aktivasi);
  const totalAnakAngka = Number(data.total_anak);
  const totalAnak = Number.isInteger(totalAnakAngka) && totalAnakAngka >= 0 ? totalAnakAngka : null;

  return {
    pesan,
    peringatan,
    email,
    linkAktivasi,
    totalAnak,
    perluPanelMenetap: Boolean(peringatanMentah || linkAktivasi),
  };
}

/** Membaca respons sukses `POST /api/v1/admin-sekolah/import/wali-siswa`. */
export function bacaHasilImporWali(respons) {
  const body = adalahObjekBiasa(respons) ? respons : {};
  return {
    pesan: teksTerisi(body.msg) ?? teksTerisi(body.message) ?? '',
    peringatan: teksTerisi(body.peringatan),
    total: Number(body.total) || 0,
    berhasil: Number(body.berhasil) || 0,
    gagal: Number(body.gagal) || 0,
    detail_gagal: Array.isArray(body.detail_gagal) ? body.detail_gagal : [],
  };
}
