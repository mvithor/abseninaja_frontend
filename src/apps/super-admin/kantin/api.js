import axiosInstance from 'src/utils/axiosInstance';

export const SUPER_ADMIN_KANTIN_API = '/api/v1/super-admin/kantin';

export const ambilPencairanSuperAdmin = async (params = {}) =>
  (await axiosInstance.get(`${SUPER_ADMIN_KANTIN_API}/pencairan`, { params })).data.data;

export const putuskanPencairanSuperAdmin = async ({ id, payload }) =>
  (await axiosInstance.post(`${SUPER_ADMIN_KANTIN_API}/pencairan/${id}/keputusan`, payload)).data;

export const selesaikanManualPencairanSuperAdmin = async ({ id, payload }) =>
  (await axiosInstance.post(`${SUPER_ADMIN_KANTIN_API}/pencairan/${id}/selesaikan-manual`, payload)).data;

export const ambilPengembalianSuperAdmin = async (params = {}) =>
  (await axiosInstance.get(`${SUPER_ADMIN_KANTIN_API}/pengembalian-saldo`, { params })).data.data;

export const putuskanPengembalianSuperAdmin = async ({ id, payload }) =>
  (await axiosInstance.post(`${SUPER_ADMIN_KANTIN_API}/pengembalian-saldo/${id}/keputusan`, payload)).data;

export const selesaikanManualRefundSuperAdmin = async ({ id, payload }) =>
  (await axiosInstance.post(`${SUPER_ADMIN_KANTIN_API}/pengembalian-saldo/${id}/selesaikan-manual`, payload)).data;

export const ambilTagihanPerluRefundSuperAdmin = async (params = {}) =>
  (await axiosInstance.get(`${SUPER_ADMIN_KANTIN_API}/topup-perlu-refund`, { params })).data.data;

export const selesaikanTagihanPerluRefundSuperAdmin = async ({ id, payload }) =>
  (await axiosInstance.post(`${SUPER_ADMIN_KANTIN_API}/topup-perlu-refund/${id}/selesaikan`, payload)).data;

export const ambilSaldoKecilSuperAdmin = async (params = {}) =>
  (await axiosInstance.get(`${SUPER_ADMIN_KANTIN_API}/pengembalian-saldo/tunai-kecil`, { params })).data.data;

export const catatPenutupanTunaiSuperAdmin = async (payload) =>
  (await axiosInstance.post(`${SUPER_ADMIN_KANTIN_API}/pengembalian-saldo/tunai-kecil`, payload)).data;

export const ambilPencairanKegiatanSuperAdmin = async (params = {}) =>
  (await axiosInstance.get(`${SUPER_ADMIN_KANTIN_API}/kegiatan/pencairan`, { params })).data.data;

export const putuskanPencairanKegiatanSuperAdmin = async ({ id, payload }) =>
  (await axiosInstance.post(`${SUPER_ADMIN_KANTIN_API}/kegiatan/pencairan/${id}/keputusan`, payload)).data;
