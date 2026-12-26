import axiosInstance from 'src/utils/axiosInstance';

export const SUPER_ADMIN_KANTIN_API = '/api/v1/super-admin/kantin';

export const ambilPencairanSuperAdmin = async (params = {}) =>
  (await axiosInstance.get(`${SUPER_ADMIN_KANTIN_API}/pencairan`, { params })).data.data;

export const putuskanPencairanSuperAdmin = async ({ id, payload }) =>
  (await axiosInstance.post(`${SUPER_ADMIN_KANTIN_API}/pencairan/${id}/keputusan`, payload)).data;

export const ambilPengembalianSuperAdmin = async (params = {}) =>
  (await axiosInstance.get(`${SUPER_ADMIN_KANTIN_API}/pengembalian-saldo`, { params })).data.data;

export const putuskanPengembalianSuperAdmin = async ({ id, payload }) =>
  (await axiosInstance.post(`${SUPER_ADMIN_KANTIN_API}/pengembalian-saldo/${id}/keputusan`, payload)).data;
