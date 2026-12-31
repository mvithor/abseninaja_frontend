// Data halaman Kantin orang tua (/api/v1/wali/kantin, sesi web). Setiap kunci memuat id anak dan id akun; jawaban yang
// tidak menyebut anak yang diminta dibuang. Batas laju server: baca 60 dan tulis 10 per menit, jadi 4xx (termasuk 429)
// tidak diulang dan penulisan tidak pernah diulang otomatis.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSelector } from 'react-redux';
import axiosInstance from 'src/utils/axiosInstance';
import { jagaMutasiSesi } from 'src/utils/cacheSesi';
import useMutasiUang from 'src/apps/admin-kantin/useMutasiUang';
import {
  lepasPenandaRefund, penandaRefundWali, penandaTopupDaring, sasaranRefundWali, sasaranTopupDaring,
} from 'src/apps/admin-kantin/kunciKirim';
import { KUNCI_ANAK } from 'src/components/wali-data/useAnakWali';
import { anakTidakDitemukan, bolehUlang, jedaUlang, ROLE_WALI } from 'src/components/wali-data/waliConfig';
import { hasilAjukanRefund, hasilBuatTagihan, KANTIN_WALI_API, milikAnak, milikTagihanAnak } from './dataKantin';
import { sasaranBayarKegiatan, sasaranCairTabunganSemester, sasaranPindahDanaSaku } from 'src/apps/murid-edupay/aturanEdupayMurid';

const AKAR = 'wali-kantin';

const useAkun = () => ({
  userId: useSelector((state) => state.user?.userId ?? null),
  wali: useSelector((state) => state.user?.role === ROLE_WALI),
});

const ambil = async (siswaId, jalur, params) => {
  const r = await axiosInstance.get(`${KANTIN_WALI_API}/anak/${siswaId}${jalur}`, { params });
  return milikAnak(r.data?.data, siswaId);
};

const DASAR = { staleTime: 30_000, retry: (n, err) => !err?.anakLain && bolehUlang(n, err), retryDelay: jedaUlang };

/** Saldo, pemakaian hari ini, sisa batas, dan hak ubah batas satu anak. */
export const useDompetAnak = (siswaId) => {
  const { userId, wali } = useAkun();
  return useQuery({
    ...DASAR,
    queryKey: [AKAR, 'dompet', siswaId, userId],
    queryFn: () => ambil(siswaId, '/dompet'),
    enabled: wali && Boolean(siswaId),
  });
};

export const useRiwayatKantin = (siswaId, params, { aktif = true } = {}) => {
  const { userId, wali } = useAkun();
  return useQuery({
    ...DASAR,
    queryKey: [AKAR, 'riwayat', siswaId, params, userId],
    queryFn: () => ambil(siswaId, '/transaksi', params),
    enabled: wali && Boolean(siswaId) && aktif,
    // Halaman sebelumnya hanya ditahan selagi memuat bila milik anak dan akun yang sama.
    placeholderData: (data, kueri) => (kueri?.queryKey?.[2] === siswaId && kueri.queryKey.at(-1) === userId ? data : undefined),
  });
};

export const useTransaksiKantin = (siswaId, id) => {
  const { userId, wali } = useAkun();
  return useQuery({
    ...DASAR,
    queryKey: [AKAR, 'transaksi', siswaId, id, userId],
    queryFn: () => ambil(siswaId, `/transaksi/${id}`),
    enabled: wali && Boolean(siswaId) && Boolean(id),
  });
};

/**
 * Mengubah batas harian. Jawaban PUT tidak pernah dipasang di cache (`punya_pin` di sana keliru dan bidangnya tidak
 * lengkap): apa pun hasilnya, termasuk yang tidak pasti, dompet diambil ulang dari server.
 */
export const useAturBatas = (siswaId) => {
  const klien = useQueryClient();
  // Muat ulang tidak pernah ditunggu: GET yang lambat atau diulang tidak boleh menahan hasil simpan di dialog.
  const muatDompet = () => { klien.invalidateQueries({ queryKey: [AKAR, 'dompet', siswaId] }); };
  return useMutation(jagaMutasiSesi({
    mutationKey: [AKAR, 'batas', siswaId],
    mutationFn: async (badan) => (await axiosInstance.put(`${KANTIN_WALI_API}/anak/${siswaId}/limit`, badan)).data,
    onSuccess: muatDompet,
    onError: (err) => {
      muatDompet();
      if (anakTidakDitemukan(err)) klien.invalidateQueries({ queryKey: KUNCI_ANAK });
    },
  }));
};

/** Daftar tagihan top-up Payment Gateway (VA / QRIS) milik anak. */
export const useTagihanTopupAnak = (siswaId, params = {}, { aktif = true } = {}) => {
  const { userId, wali } = useAkun();
  return useQuery({
    ...DASAR,
    queryKey: [AKAR, 'tagihan-topup', siswaId, params, userId],
    queryFn: () => ambil(siswaId, '/topup/tagihan', params),
    enabled: wali && Boolean(siswaId) && aktif,
    placeholderData: (data, kueri) => (kueri?.queryKey?.[2] === siswaId && kueri.queryKey.at(-1) === userId ? data : undefined),
  });
};

/** Detail satu tagihan top-up PG milik anak. */
export const useDetailTagihanTopup = (siswaId, id) => {
  const { userId, wali } = useAkun();
  return useQuery({
    ...DASAR,
    queryKey: [AKAR, 'tagihan-topup-detail', siswaId, id, userId],
    queryFn: async () => {
      const r = await axiosInstance.get(`${KANTIN_WALI_API}/anak/${siswaId}/topup/tagihan/${id}`);
      return milikTagihanAnak(r.data?.data, siswaId);
    },
    enabled: wali && Boolean(siswaId) && Boolean(id),
  });
};

/** Pratinjau rincian biaya layanan dan total bayar sebelum membuat tagihan top-up PG. */
export const usePratinjauTopup = (siswaId, { nominal, metode, kanal }, { aktif = true } = {}) => {
  const { userId, wali } = useAkun();
  const kanalEfektif = metode === 'QRIS' ? 'QRIS' : kanal;
  const nominalAngka = Number(nominal);
  const layak = Boolean(
    aktif &&
    wali &&
    siswaId &&
    Number.isInteger(nominalAngka) &&
    nominalAngka >= 1000 &&
    (metode === 'QRIS' || (metode === 'VA' && Boolean(kanalEfektif)))
  );
  return useQuery({
    staleTime: 15_000,
    retry: (n, err) => {
      const s = err?.response?.status;
      if (s === 404 || s === 422 || s === 403 || s === 400) return false;
      return !err?.anakLain && bolehUlang(n, err);
    },
    retryDelay: jedaUlang,
    queryKey: [AKAR, 'topup-pratinjau', siswaId, nominalAngka, metode, kanalEfektif, userId],
    queryFn: async () => {
      const r = await axiosInstance.get(`${KANTIN_WALI_API}/anak/${siswaId}/topup/pratinjau`, {
        params: { nominal: nominalAngka, metode, kanal: kanalEfektif },
      });
      return r.data?.data ?? null;
    },
    enabled: layak,
  });
};

/** Membuat tagihan top-up PG (VA/QRIS) secara idempoten; percobaan yang belum pasti bertahan sesudah dialog ditutup. */
export const useBuatTagihanTopup = (siswaId, { onBerhasil, onTidakBerjalan, onGagal }) => {
  const klien = useQueryClient();
  const muatTagihan = () => {
    klien.invalidateQueries({ queryKey: [AKAR, 'tagihan-topup', siswaId] });
    klien.invalidateQueries({ queryKey: [AKAR, 'dompet', siswaId] });
  };
  return useMutasiUang({
    jenis: 'topupDaring',
    kunciMutasi: [AKAR, 'buat-tagihan-topup', siswaId],
    kirim: async (badan, konfigurasi) => {
      const headers = { 'Idempotency-Key': badan.idempotency_key };
      const r = await axiosInstance.post(`${KANTIN_WALI_API}/anak/${siswaId}/topup/tagihan`, badan, { ...konfigurasi, headers });
      if (r.data?.data?.tagihan) milikTagihanAnak(r.data.data.tagihan, siswaId);
      return r.data;
    },
    sasaranDari: (badan) => sasaranTopupDaring(siswaId, badan),
    penandaDari: ({ nominal, metode, kanal }) => ({ kunci: penandaTopupDaring(siswaId), nilai: { nominal, metode, kanal } }),
    belumPasti: (galat) => Boolean(hasilBuatTagihan(galat).takPasti),
    onBerhasil: (res) => {
      muatTagihan();
      onBerhasil(res?.data);
    },
    onTidakBerjalan: () => {
      muatTagihan();
      onTidakBerjalan();
    },
    onGagal: (galat) => {
      muatTagihan();
      if (anakTidakDitemukan(galat)) klien.invalidateQueries({ queryKey: KUNCI_ANAK });
      onGagal(hasilBuatTagihan(galat));
    },
  });
};

/** Menyinkronkan status tagihan top-up PG ke penyedia (`cekStatus`) dan memuat ulang dompet bila lunas. */
export const useSinkronTagihanTopup = (siswaId) => {
  const klien = useQueryClient();
  const muatSemua = () => {
    klien.invalidateQueries({ queryKey: [AKAR, 'tagihan-topup', siswaId] });
    klien.invalidateQueries({ queryKey: [AKAR, 'dompet', siswaId] });
    klien.invalidateQueries({ queryKey: [AKAR, 'riwayat', siswaId] });
  };
  return useMutation(jagaMutasiSesi({
    mutationKey: [AKAR, 'sinkron-tagihan-topup', siswaId],
    mutationFn: async (tagihanId) => {
      const r = await axiosInstance.post(`${KANTIN_WALI_API}/anak/${siswaId}/topup/tagihan/${tagihanId}/sinkron`, {});
      const data = r.data?.data;
      if (data?.tagihan) milikTagihanAnak(data.tagihan, siswaId);
      return data;
    },
    onSuccess: muatSemua,
    onError: (err) => {
      muatSemua();
      if (anakTidakDitemukan(err)) klien.invalidateQueries({ queryKey: KUNCI_ANAK });
    },
  }));
};

/** Daftar anak berstatus lulus/pindah yang masih memiliki saldo atau riwayat pengembalian. */
export const useAnakLayakRefund = () => {
  const { userId, wali } = useAkun();
  return useQuery({
    ...DASAR,
    queryKey: [AKAR, 'refund-anak', userId],
    queryFn: async () => (await axiosInstance.get(`${KANTIN_WALI_API}/pengembalian/anak`)).data?.data,
    enabled: wali,
  });
};

/** Daftar dana top-up PG berstatus PERLU_REFUND / DIKEMBALIKAN milik akun wali (termasuk anak lulus/pindah). */
export const useTagihanPerluRefundWali = () => {
  const { userId, wali } = useAkun();
  return useQuery({
    ...DASAR,
    queryKey: [AKAR, 'topup-perlu-refund', userId],
    queryFn: async () => (await axiosInstance.get(`${KANTIN_WALI_API}/topup/perlu-refund`)).data?.data,
    enabled: wali,
  });
};

/**
 * Mengajukan pengembalian saldo murid lulus/pindah oleh Wali Utama. Kunci idempoten mengikuti isi pengajuan, dan semua
 * tanggapan berjalan pada mutasinya sendiri supaya jawaban milik akun sebelumnya tidak menyentuh layar atau kunci akun ini.
 */
export const useAjukanRefund = ({ onBerhasil, onTidakBerjalan, onGagal }) => {
  const klien = useQueryClient();
  const muatUlang = () => {
    klien.invalidateQueries({ queryKey: [AKAR, 'refund-anak'] });
    klien.invalidateQueries({ queryKey: [AKAR, 'dompet'] });
  };
  return useMutasiUang({
    jenis: 'refundWali',
    kirim: async ({ siswaId, payload }, konfigurasi) => {
      const headers = { 'Idempotency-Key': payload.idempotency_key };
      return (await axiosInstance.post(`${KANTIN_WALI_API}/anak/${siswaId}/pengembalian`, payload, { ...konfigurasi, headers })).data;
    },
    sasaranDari: sasaranRefundWali,
    penandaDari: (variabel) => ({ kunci: penandaRefundWali(variabel.siswaId) }),
    belumPasti: (galat) => Boolean(hasilAjukanRefund(galat).takPasti),
    onBerhasil: (res, info) => {
      // Server hanya mengizinkan satu pengajuan aktif per murid, jadi percobaan lain untuk murid ini tidak berjalan.
      lepasPenandaRefund(info.variabel.siswaId);
      muatUlang();
      onBerhasil(res, info);
    },
    onTidakBerjalan: (pesan) => {
      muatUlang();
      onTidakBerjalan(pesan);
    },
    onGagal: (galat, { variabel }) => {
      // Pengajuan aktif sudah ada: percobaan yang tadinya belum pasti kini terjawab.
      if (galat?.response?.data?.kode === 'PENGEMBALIAN_SUDAH_DIAJUKAN') lepasPenandaRefund(variabel.siswaId);
      muatUlang();
      onGagal(hasilAjukanRefund(galat));
    },
  });
};

// ---------------- EduPay Pockets / Pembagian Saku Anak ----------------

export const useSakuAnak = (siswaId, { aktif = true } = {}) => {
  const { userId, wali } = useAkun();
  return useQuery({
    ...DASAR,
    queryKey: [AKAR, 'saku', siswaId, userId],
    queryFn: () => ambil(siswaId, '/saku'),
    enabled: wali && Boolean(siswaId) && aktif,
  });
};

export const useMutasiSakuAnak = (siswaId, params = {}, { aktif = true } = {}) => {
  const { userId, wali } = useAkun();
  return useQuery({
    ...DASAR,
    queryKey: [AKAR, 'saku-mutasi', siswaId, params, userId],
    queryFn: () => ambil(siswaId, '/saku/mutasi', params),
    enabled: wali && Boolean(siswaId) && aktif,
  });
};

export const useBuatSakuAnak = (siswaId) => {
  const klien = useQueryClient();
  const segarkan = () => {
    klien.invalidateQueries({ queryKey: [AKAR, 'saku', siswaId] });
    klien.invalidateQueries({ queryKey: [AKAR, 'dompet', siswaId] });
  };
  return useMutation(jagaMutasiSesi({
    mutationKey: [AKAR, 'buat-saku', siswaId],
    mutationFn: async (badan) => (await axiosInstance.post(`${KANTIN_WALI_API}/anak/${siswaId}/saku`, badan)).data,
    onSuccess: segarkan,
    onError: (err) => {
      segarkan();
      if (anakTidakDitemukan(err)) klien.invalidateQueries({ queryKey: KUNCI_ANAK });
    },
  }));
};

export const useUbahSakuAnak = (siswaId) => {
  const klien = useQueryClient();
  const segarkan = () => {
    klien.invalidateQueries({ queryKey: [AKAR, 'saku', siswaId] });
    klien.invalidateQueries({ queryKey: [AKAR, 'dompet', siswaId] });
  };
  return useMutation(jagaMutasiSesi({
    mutationKey: [AKAR, 'ubah-saku', siswaId],
    mutationFn: async ({ sakuId, payload }) =>
      (await axiosInstance.put(`${KANTIN_WALI_API}/anak/${siswaId}/saku/${sakuId}`, payload)).data,
    onSuccess: segarkan,
    onError: (err) => {
      segarkan();
      if (anakTidakDitemukan(err)) klien.invalidateQueries({ queryKey: KUNCI_ANAK });
    },
  }));
};

export const usePindahDanaSakuAnak = (siswaId, { onBerhasil, onGagal }) => {
  const klien = useQueryClient();
  const segarkan = () => {
    klien.invalidateQueries({ queryKey: [AKAR, 'saku', siswaId] });
    klien.invalidateQueries({ queryKey: [AKAR, 'saku-mutasi', siswaId] });
    klien.invalidateQueries({ queryKey: [AKAR, 'dompet', siswaId] });
  };
  return useMutasiUang({
    jenis: 'pindahSakuWali',
    kunciMutasi: [AKAR, 'pindah-saku', siswaId],
    kirim: async ({ sakuId, payload }, konfigurasi) => {
      const headers = { 'Idempotency-Key': payload.idempotency_key };
      return (await axiosInstance.post(`${KANTIN_WALI_API}/anak/${siswaId}/saku/${sakuId}/pindah`, payload, { ...konfigurasi, headers })).data;
    },
    sasaranDari: ({ sakuId, payload }) =>
      sasaranPindahDanaSaku({ siswaId, sakuId, arah: payload.arah, nominal: payload.nominal }),
    onBerhasil: (res, info) => {
      segarkan();
      onBerhasil?.(res, info);
    },
    onGagal: (galat, info) => {
      segarkan();
      if (anakTidakDitemukan(galat)) klien.invalidateQueries({ queryKey: KUNCI_ANAK });
      onGagal?.(galat, info);
    },
  });
};

export const useTutupSakuAnak = (siswaId) => {
  const klien = useQueryClient();
  const segarkan = () => {
    klien.invalidateQueries({ queryKey: [AKAR, 'saku', siswaId] });
    klien.invalidateQueries({ queryKey: [AKAR, 'saku-mutasi', siswaId] });
    klien.invalidateQueries({ queryKey: [AKAR, 'dompet', siswaId] });
  };
  return useMutation(jagaMutasiSesi({
    mutationKey: [AKAR, 'tutup-saku', siswaId],
    mutationFn: async ({ sakuId, payload }) => {
      const headers = payload?.idempotency_key ? { 'Idempotency-Key': payload.idempotency_key } : undefined;
      return (await axiosInstance.post(`${KANTIN_WALI_API}/anak/${siswaId}/saku/${sakuId}/tutup`, payload, { headers })).data;
    },
    onSuccess: segarkan,
    onError: (err) => {
      segarkan();
      if (anakTidakDitemukan(err)) klien.invalidateQueries({ queryKey: KUNCI_ANAK });
    },
  }));
};

// ---------------- Tahap 3 & 4: Kegiatan Resmi Sekolah & Tabungan Akhir Semester ----------------

export const useKegiatanAnak = (siswaId, { aktif = true } = {}) => {
  const { userId, wali } = useAkun();
  return useQuery({
    ...DASAR,
    queryKey: [AKAR, 'kegiatan', siswaId, userId],
    queryFn: () => ambil(siswaId, '/kegiatan'),
    enabled: wali && Boolean(siswaId) && aktif,
  });
};

export const useRingkasanBulananAnak = (siswaId, bulan = '', { aktif = true } = {}) => {
  const { userId, wali } = useAkun();
  return useQuery({
    ...DASAR,
    queryKey: [AKAR, 'ringkasan-bulanan', siswaId, bulan || 'ini', userId],
    queryFn: () => ambil(siswaId, '/ringkasan-bulanan', bulan ? { bulan } : undefined),
    enabled: wali && Boolean(siswaId) && aktif,
  });
};

export const useBayarKegiatanAnak = (siswaId, { onBerhasil, onGagal }) => {
  const klien = useQueryClient();
  const segarkan = () => {
    klien.invalidateQueries({ queryKey: [AKAR, 'kegiatan', siswaId] });
    klien.invalidateQueries({ queryKey: [AKAR, 'saku', siswaId] });
    klien.invalidateQueries({ queryKey: [AKAR, 'dompet', siswaId] });
    klien.invalidateQueries({ queryKey: [AKAR, 'riwayat', siswaId] });
  };
  return useMutasiUang({
    jenis: 'bayarKegiatanWali',
    kunciMutasi: [AKAR, 'bayar-kegiatan', siswaId],
    kirim: async ({ kegiatanId, payload }, konfigurasi) => {
      const headers = { 'Idempotency-Key': payload.idempotency_key };
      return (await axiosInstance.post(`${KANTIN_WALI_API}/anak/${siswaId}/kegiatan/${kegiatanId}/bayar`, payload, { ...konfigurasi, headers })).data;
    },
    sasaranDari: ({ kegiatanId, payload }) =>
      sasaranBayarKegiatan({ siswaId, kegiatanId, sumberSakuId: payload?.sumber_saku_id || null }),
    onBerhasil: (res, info) => {
      segarkan();
      onBerhasil?.(res, info);
    },
    onGagal: (galat, info) => {
      segarkan();
      if (anakTidakDitemukan(galat)) klien.invalidateQueries({ queryKey: KUNCI_ANAK });
      onGagal?.(galat, info);
    },
  });
};

export const useCairkanTabunganSemesterAnak = (siswaId, { onBerhasil, onGagal }) => {
  const klien = useQueryClient();
  const segarkan = () => {
    klien.invalidateQueries({ queryKey: [AKAR, 'saku', siswaId] });
    klien.invalidateQueries({ queryKey: [AKAR, 'saku-mutasi', siswaId] });
    klien.invalidateQueries({ queryKey: [AKAR, 'dompet', siswaId] });
    klien.invalidateQueries({ queryKey: [AKAR, 'riwayat', siswaId] });
  };
  return useMutasiUang({
    jenis: 'cairTabunganWali',
    kunciMutasi: [AKAR, 'cair-tabungan', siswaId],
    kirim: async ({ sakuId, payload }, konfigurasi) => {
      const headers = { 'Idempotency-Key': payload.idempotency_key };
      return (await axiosInstance.post(`${KANTIN_WALI_API}/anak/${siswaId}/saku/${sakuId}/cairkan-semester`, payload, { ...konfigurasi, headers })).data;
    },
    sasaranDari: ({ sakuId, payload }) =>
      sasaranCairTabunganSemester({
        siswaId,
        sakuId,
        kodeBank: payload?.kode_bank,
        nomorRekening: payload?.nomor_rekening,
      }),
    onBerhasil: (res, info) => {
      segarkan();
      onBerhasil?.(res, info);
    },
    onGagal: (galat, info) => {
      segarkan();
      if (anakTidakDitemukan(galat)) klien.invalidateQueries({ queryKey: KUNCI_ANAK });
      onGagal?.(galat, info);
    },
  });
};
