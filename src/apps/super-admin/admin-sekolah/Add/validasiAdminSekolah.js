export const PANJANG_MIN_SANDI = 8;
export const BATAS_BYTE_SANDI = 72;
export const KETERANGAN_SANDI = 'Minimal 8 karakter dan maksimal 72 byte (UTF-8).';
export const PESAN_GALAT_BAWAAN = 'Terjadi kesalahan saat menambahkan admin sekolah.';
export const PESAN_GALAT_MUAT_SEKOLAH = 'Gagal memuat data sekolah.';

const textEncoder = new TextEncoder();

export const hitungByteUtf8 = (teks) => {
  if (typeof teks !== 'string' || teks.length === 0) return 0;
  return textEncoder.encode(teks).length;
};

export const validasiSandiAdminSekolah = (password) => {
  if (typeof password !== 'string' || password.length === 0) {
    return 'Sandi wajib diisi.';
  }
  if (password.length < PANJANG_MIN_SANDI) {
    return `Sandi harus memiliki minimal ${PANJANG_MIN_SANDI} karakter.`;
  }
  if (hitungByteUtf8(password) > BATAS_BYTE_SANDI) {
    return `Sandi tidak boleh melebihi ${BATAS_BYTE_SANDI} byte (UTF-8).`;
  }
  return '';
};

export const ekstrakPesanGalatAdminSekolah = (error, bawaan = PESAN_GALAT_BAWAAN) => {
  const data = error?.response?.data;

  if (typeof data?.msg === 'string' && data.msg.trim().length > 0) {
    return data.msg.trim();
  }

  if (typeof data?.message === 'string' && data.message.trim().length > 0) {
    return data.message.trim();
  }

  if (Array.isArray(data?.errors)) {
    const daftar = data.errors
      .map((item) => {
        if (typeof item === 'string') return item.trim();
        if (typeof item?.msg === 'string') return item.msg.trim();
        if (typeof item?.message === 'string') return item.message.trim();
        return '';
      })
      .filter(Boolean);

    if (daftar.length > 0) {
      return daftar.join('; ');
    }
  }

  return bawaan;
};

export const tombolTerkunciAdminSekolah = ({ isPending = false, isSuccess = false } = {}) =>
  Boolean(isPending || isSuccess);

export const prosesKirimAdminSekolah = ({
  password,
  sekolahId,
  isPending = false,
  isSuccess = false,
  onGalatSandi,
  onKirim,
}) => {
  if (tombolTerkunciAdminSekolah({ isPending, isSuccess })) {
    return { terkirim: false, alasan: 'terkunci' };
  }

  const pesanSandi = validasiSandiAdminSekolah(password);
  if (pesanSandi) {
    onGalatSandi?.(pesanSandi);
    return { terkirim: false, alasan: 'sandi_tidak_valid', pesan: pesanSandi };
  }

  onKirim?.({
    password,
    sekolah_id: sekolahId,
  });
  return { terkirim: true };
};
