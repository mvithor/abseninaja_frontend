import axiosInstance from 'src/utils/axiosInstance';
import { kirimUnggah } from 'src/utils/unggah';
import { KANTIN_API } from './kantin';

// Klien HTTP tipis untuk seluruh endpoint Portal Admin Kantin (/api/v1/kantin).
// Respons backend mengikuti amplop standar { success, msg, data }.

export const ambilProfilKantin = async () =>
  (await axiosInstance.get(`${KANTIN_API}/profil`)).data.data;

export const ambilQrKantin = async () =>
  (await axiosInstance.get(`${KANTIN_API}/qr-kantin`)).data.data;

export const ambilDaftarMenu = async (params = {}) =>
  (await axiosInstance.get(`${KANTIN_API}/menu`, { params })).data.data;

export const buatMenuKantin = async (payload, { onStatus, signal } = {}) =>
  (
    await kirimUnggah({
      metode: 'post',
      url: `${KANTIN_API}/menu`,
      data: payload,
      onStatus,
      signal,
    })
  ).data;

export const ubahMenuKantin = async ({ id, payload, onStatus, signal }) =>
  (
    await kirimUnggah({
      metode: 'put',
      url: `${KANTIN_API}/menu/${id}`,
      data: payload,
      onStatus,
      signal,
    })
  ).data;

export const hapusMenuKantin = async (id) =>
  (await axiosInstance.delete(`${KANTIN_API}/menu/${id}`)).data;

export const cariSiswaDompet = async (params = {}) =>
  (await axiosInstance.get(`${KANTIN_API}/siswa`, { params })).data.data;

export const ambilDetailDompet = async (params = {}) =>
  (await axiosInstance.get(`${KANTIN_API}/dompet`, { params })).data.data;

export const intipQrBayarDompet = async (tokenQrBayar) =>
  (await axiosInstance.post(`${KANTIN_API}/dompet/intip-qr`, { token_qr_bayar: tokenQrBayar })).data.data;

export const simpanPinDompet = async ({ siswaId, payload }) =>
  (await axiosInstance.put(`${KANTIN_API}/dompet/${siswaId}/pin`, payload)).data;

export const simpanLimitHarian = async ({ siswaId, payload }) =>
  (await axiosInstance.put(`${KANTIN_API}/dompet/${siswaId}/limit`, payload)).data;

export const prosesTopupSaldo = async (payload, konfigurasi) =>
  (await axiosInstance.post(`${KANTIN_API}/dompet/topup`, payload, konfigurasi)).data;

export const prosesBelanjaKasir = async (payload, konfigurasi) =>
  (await axiosInstance.post(`${KANTIN_API}/transaksi/belanja`, payload, konfigurasi)).data;

export const ambilDaftarTransaksi = async (params = {}) =>
  (await axiosInstance.get(`${KANTIN_API}/transaksi`, { params })).data.data;

export const ambilDetailTransaksi = async (id) =>
  (await axiosInstance.get(`${KANTIN_API}/transaksi/${id}`)).data.data;

export const prosesReversalTransaksi = async ({ id, payload }, konfigurasi) =>
  (await axiosInstance.post(`${KANTIN_API}/transaksi/${id}/reversal`, payload, konfigurasi)).data;

export const ambilDaftarPencairan = async (params = {}) =>
  (await axiosInstance.get(`${KANTIN_API}/pencairan`, { params })).data.data;

export const ambilRingkasanPencairan = async () =>
  (await axiosInstance.get(`${KANTIN_API}/pencairan/ringkasan`)).data.data;

export const ajukanPencairanMandiri = async (payload, konfigurasi) =>
  (await axiosInstance.post(`${KANTIN_API}/pencairan/mandiri`, payload, konfigurasi)).data;

export const ambilRekeningKantin = async () =>
  (await axiosInstance.get(`${KANTIN_API}/rekening`)).data.data;

export const ajukanRekeningKantin = async (payload) =>
  (await axiosInstance.post(`${KANTIN_API}/rekening`, payload)).data;

export const ambilRekonsiliasiKantin = async () =>
  (await axiosInstance.get(`${KANTIN_API}/rekonsiliasi`)).data.data;
