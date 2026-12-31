import { useEffect, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { useQueryClient } from '@tanstack/react-query';
import { io } from 'socket.io-client';
import axiosInstance from 'src/utils/axiosInstance';
import { KUNCI_KANTIN, putarBunyiMasuk } from './kantin';

const MAKS_NOTIF_TERBARU = 10;

/**
 * Langganan notifikasi pembayaran masuk real-time (MPM scan QR meja kantin) untuk portal Admin Kantin.
 * Menghubungkan Socket.IO terautentikasi ke ruang unit kantin aktif, menyegarkan saldo/transaksi otomatis,
 * dan memutar bunyi singkat bila suara diaktifkan.
 */
const usePembayaranMasukKantin = ({ kantinId, aktif = true } = {}) => {
  const accessToken = useSelector((state) => state.user?.accessToken);
  const userId = useSelector((state) => state.user?.userId);
  const queryClient = useQueryClient();

  const [terhubung, setTerhubung] = useState(false);
  const [suaraAktif, setSuaraAktif] = useState(true);
  const [daftarMasuk, setDaftarMasuk] = useState([]);
  const suaraRef = useRef(suaraAktif);
  suaraRef.current = suaraAktif;

  useEffect(() => {
    if (!aktif || !kantinId || !accessToken) {
      setTerhubung(false);
      return undefined;
    }

    const baseUrl = axiosInstance.defaults?.baseURL || '';
    const socket = io(baseUrl || undefined, {
      auth: { token: accessToken },
      transports: ['websocket', 'polling'],
      withCredentials: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 2000,
    });

    const gabungRuang = () => {
      socket.emit('kantin:gabung', {}, (ack) => {
        setTerhubung(Boolean(ack?.ok));
      });
    };

    socket.on('connect', gabungRuang);
    socket.on('disconnect', () => setTerhubung(false));
    socket.on('kantin:pembayaran-masuk', (event) => {
      if (!event?.transaksi_id) return;
      setDaftarMasuk((prev) => {
        if (prev.some((x) => x.transaksi_id === event.transaksi_id)) return prev;
        return [event, ...prev].slice(0, MAKS_NOTIF_TERBARU);
      });
      if (suaraRef.current) putarBunyiMasuk();
      queryClient.invalidateQueries({ queryKey: [KUNCI_KANTIN.profil, userId] });
      queryClient.invalidateQueries({ queryKey: [KUNCI_KANTIN.transaksi, userId] });
      queryClient.invalidateQueries({ queryKey: [KUNCI_KANTIN.rekonsiliasi, userId] });
    });

    return () => {
      socket.removeAllListeners();
      socket.disconnect();
      setTerhubung(false);
    };
  }, [aktif, kantinId, accessToken, queryClient, userId]);

  const hapusNotif = (transaksiId) => {
    setDaftarMasuk((prev) => prev.filter((item) => item.transaksi_id !== transaksiId));
  };

  const bersihkanSemua = () => setDaftarMasuk([]);

  return {
    terhubung,
    suaraAktif,
    setSuaraAktif,
    daftarMasuk,
    hapusNotif,
    bersihkanSemua,
  };
};

export default usePembayaranMasukKantin;
