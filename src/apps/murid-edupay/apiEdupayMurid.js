import axios from 'axios';
import axiosInstance from 'src/utils/axiosInstance';
import { ambilDeviceId } from 'src/utils/deviceId';
import { bacaSesiMurid, hapusSesiMurid, simpanSesiMurid } from './aturanEdupayMurid';

const BASIS_MURID_KANTIN = '/api/v1/mobile/siswa/kantin';

const klienMurid = axios.create({
  baseURL: axiosInstance.defaults?.baseURL || '',
  timeout: 20000,
  headers: { 'Content-Type': 'application/json' },
});

klienMurid.interceptors.request.use((config) => {
  const sesi = bacaSesiMurid();
  if (sesi?.accessToken) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${sesi.accessToken}`;
  }
  return config;
});

export const masukMuridMobile = async ({ email, password }) => {
  const res = await klienMurid.post('/api/v1/mobile/auth/login', {
    email: String(email || '').trim(),
    password: String(password || ''),
    deviceId: ambilDeviceId(),
  });
  const body = res.data || {};
  const token = body.accessToken || body.token || body.data?.accessToken || body.data?.token;
  const role = String(body.role || body.user?.role || body.data?.role || '').trim().toLowerCase();
  if (!token) {
    throw new Error('Token sesi tidak diterima dari server.');
  }
  if (role && role !== 'siswa') {
    throw new Error('Halaman ini khusus akun murid. Gunakan halaman login utama untuk peran lain.');
  }
  const sesi = {
    accessToken: token,
    nama: body.name || body.user?.name || body.data?.name || '',
    email: String(email || '').trim(),
    role: role || 'siswa',
  };
  simpanSesiMurid(sesi);
  return sesi;
};

export const keluarMuridMobile = async () => {
  try {
    await klienMurid.delete('/api/v1/mobile/auth/logout');
  } catch {
    // Tetap bersihkan sesi lokal walau server sudah menutup sesi.
  } finally {
    hapusSesiMurid();
  }
};

export const ambilDompetMurid = async () =>
  (await klienMurid.get(`${BASIS_MURID_KANTIN}/dompet`)).data.data;

export const ambilRiwayatMurid = async (params = {}) =>
  (await klienMurid.get(`${BASIS_MURID_KANTIN}/transaksi`, { params })).data.data;

export const ambilDetailTransaksiMurid = async (id) =>
  (await klienMurid.get(`${BASIS_MURID_KANTIN}/transaksi/${id}`)).data.data;

export const simpanPinMurid = async (payload) =>
  (await klienMurid.put(`${BASIS_MURID_KANTIN}/dompet/pin`, payload)).data;

export const ambilMenuKantinMurid = async (kantinId, params = {}) =>
  (await klienMurid.get(`${BASIS_MURID_KANTIN}/kantin/${kantinId}/menu`, { params })).data.data;

export const terbitkanQrBayarMurid = async ({ pin }) =>
  (await klienMurid.post(`${BASIS_MURID_KANTIN}/qr-bayar`, { pin })).data.data;

export const cekQrKantinMurid = async (kodeQr) =>
  (await klienMurid.get(`${BASIS_MURID_KANTIN}/qr-kantin`, { params: { kode_qr: kodeQr } })).data.data;

export const bayarQrKantinMurid = async (payload) =>
  (await klienMurid.post(`${BASIS_MURID_KANTIN}/bayar-qr`, payload)).data;

export const ambilDaftarSakuMurid = async () =>
  (await klienMurid.get(`${BASIS_MURID_KANTIN}/saku`)).data.data;

export const ambilMutasiSakuMurid = async (params = {}) =>
  (await klienMurid.get(`${BASIS_MURID_KANTIN}/saku/mutasi`, { params })).data.data;

export const buatSakuMurid = async (payload) =>
  (await klienMurid.post(`${BASIS_MURID_KANTIN}/saku`, payload)).data;

export const ubahSakuMurid = async ({ sakuId, payload }) =>
  (await klienMurid.put(`${BASIS_MURID_KANTIN}/saku/${sakuId}`, payload)).data;

export const pindahDanaSakuMurid = async ({ sakuId, payload }) =>
  (await klienMurid.post(`${BASIS_MURID_KANTIN}/saku/${sakuId}/pindah`, payload, {
    headers: { 'Idempotency-Key': payload.idempotency_key },
  })).data;

export const tutupSakuMurid = async ({ sakuId, payload }) =>
  (await klienMurid.post(`${BASIS_MURID_KANTIN}/saku/${sakuId}/tutup`, payload, {
    headers: payload?.idempotency_key ? { 'Idempotency-Key': payload.idempotency_key } : undefined,
  })).data;

export const ambilDaftarKegiatanMurid = async () =>
  (await klienMurid.get(`${BASIS_MURID_KANTIN}/kegiatan`)).data.data;

export const bayarKegiatanMurid = async ({ kegiatanId, payload }) =>
  (await klienMurid.post(`${BASIS_MURID_KANTIN}/kegiatan/${kegiatanId}/bayar`, payload, {
    headers: { 'Idempotency-Key': payload.idempotency_key },
  })).data;

export const ambilRingkasanBulananMurid = async (params = {}) =>
  (await klienMurid.get(`${BASIS_MURID_KANTIN}/ringkasan-bulanan`, { params })).data.data;
