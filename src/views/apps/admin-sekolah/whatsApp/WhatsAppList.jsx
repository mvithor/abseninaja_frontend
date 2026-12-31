import { useEffect, useRef, useState } from 'react';
import {
  Alert,
  AlertTitle,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
} from '@mui/material';
import { useQueryClient } from '@tanstack/react-query';
import AlertOtomatis from 'src/components/alerts/AlertOtomatis';
import Alerts from 'src/components/alerts/Alerts';
import PageContainer from 'src/components/container/PageContainer';
import ParentCard from 'src/components/shared/ParentCard';
import WhatsAppSession from 'src/apps/admin-sekolah/whatsApp/WhatsAppSession';
import useStatusWhatsapp from 'src/apps/admin-sekolah/whatsApp/useStatusWhatsapp';
import {
  PESAN_SOCKET_WHATSAPP_GAGAL,
  PESAN_WHATSAPP_NONAKTIF_BAWAAN,
  QUERY_KEY_WHATSAPP_STATUS,
  adalahGalatWhatsappNonaktif,
  bacaPesanGalatWhatsapp,
  bolehPasangSocketWhatsapp,
  perbaruiStatusSesiDiCache,
} from 'src/apps/admin-sekolah/whatsApp/statusWhatsapp';
import useGenerasiSesi from 'src/hooks/useGenerasiSesi';
import axiosInstance from 'src/utils/axiosInstance';
import { rekamSesi } from 'src/utils/cacheSesi';
import { pesanPenolakanSoket } from './penolakanSoket';

const WhatsAppList = () => {
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [openQrDialog, setOpenQrDialog] = useState(false);
  const [qrCode, setQrCode] = useState('');
  const [currentSessionId, setCurrentSessionId] = useState(null);
  const [loadingConnect, setLoadingConnect] = useState(false);
  const [loadingLogout, setLoadingLogout] = useState(false);
  // Terpisah dari `error` yang hilang sendiri: kegagalan memuat modul socket menetap sampai ditutup (A-L4). Penolakan soket oleh
  // server juga di sini dan hilang saat sambungan berhasil.
  const [galatSocket, setGalatSocket] = useState('');

  const queryClient = useQueryClient();
  const generasiSesi = useGenerasiSesi();

  const {
    fiturAktif,
    fiturNonaktif,
    daftarSesi,
    pesanNonaktif,
    isLoading,
    isError,
    error: queryError,
  } = useStatusWhatsapp();

  // Sesi yang sedang menunggu QR, dibaca pendengar soket lewat ref: pendengar dipasang SEKALI selama layanan aktif, jadi
  // berpindah sesi tidak memutus dan menyambung ulang soket (QR yang dikirim server tepat sesudah GET tidak boleh terlewat).
  const sesiAktifRef = useRef(null);
  useEffect(() => { sesiAktifRef.current = currentSessionId; }, [currentSessionId]);
  // Modul soket selama halaman ini menjadi konsumennya; null sebelum dimuat, sesudah dilepas, atau bila gagal dimuat.
  const modulSoketRef = useRef(null);
  // Permintaan QR yang berjalan, paling banyak satu: klik berikutnya diabaikan. Dikosongkan saat halaman dilepas, layanan mati,
  // atau sesi berganti, jadi permintaan lama berhenti tanpa GET dan tanpa mengubah state.
  const mintaQrRef = useRef(null);

  // Pendengar socket HANYA dipasang ketika layanan WhatsApp benar-benar aktif.
  // Saat `aktif === false` atau status belum diketahui, `src/utils/socket` tidak dimuat sama sekali.
  // Soket tersambung hanya selama halaman ini terpasang: pelepas dari `pakaiSoket` melepas pendengar dan, bila ini konsumen
  // terakhir, memutus soket (tanpa percobaan sambung ulang sesudahnya).
  // Efek diulang tiap generasi sesi: `src/utils/socket` memutus soket dan pendengar sesi lama, lalu halaman yang masih terpasang
  // memasang pendengarnya lagi untuk sesi yang berlaku. Dialog, QR, dan pesan sebelumnya tidak terbawa.
  useEffect(() => {
    setOpenQrDialog(false);
    setQrCode('');
    setCurrentSessionId(null);
    setLoadingConnect(false);
    setError('');
    setSuccess('');
    setGalatSocket('');
    if (!bolehPasangSocketWhatsapp({ fiturAktif })) return undefined;

    let dibatalkan = false;
    let lepasSoket = null;
    // Sesi dicatat saat efek dimulai: impor asinkron yang selesai sesudah sesi berakhir (komponen masih terpasang) tidak
    // memasang konsumen dan tidak menyambung soket.
    const sesiMasihSah = rekamSesi();
    const sesiCocok = (sekolahId) => String(sesiAktifRef.current) === String(sekolahId);
    // Peristiwa sesi lama tidak menulis state atau cache sesi baru.
    const selamaSesiSah = (fn) => (...isi) => { if (sesiMasihSah()) fn(...isi); };

    const handleQr = ({ sekolah_id, qr }) => {
      if (sesiCocok(sekolah_id)) {
        setQrCode(qr);
        setOpenQrDialog(true);
      }
    };

    const handleConnected = ({ sekolah_id }) => {
      queryClient.setQueryData(
        QUERY_KEY_WHATSAPP_STATUS,
        (prev) => perbaruiStatusSesiDiCache(prev, sekolah_id, 'connected'),
      );

      if (sesiCocok(sekolah_id)) {
        setSuccess('Berhasil terhubung ke WhatsApp');
        setOpenQrDialog(false);
        setQrCode('');
        setCurrentSessionId(null);
        setLoadingConnect(false);
      }
    };

    const handleDisconnected = ({ sekolah_id }) => {
      queryClient.setQueryData(
        QUERY_KEY_WHATSAPP_STATUS,
        (prev) => perbaruiStatusSesiDiCache(prev, sekolah_id, 'disconnected'),
      );

      if (sesiCocok(sekolah_id)) {
        setError('Koneksi WhatsApp terputus. Pindai ulang QR untuk menghubungkan kembali.');
      }
    };

    const handleSessionError = ({ sekolah_id, message }) => {
      if (sesiCocok(sekolah_id)) {
        setError(message || 'Terjadi kesalahan pada sesi WhatsApp.');
        setLoadingConnect(false);
      }
    };

    const handleTersambung = () => setGalatSocket('');

    // Hanya penolakan server (membawa kode) yang diberitahukan; galat jaringan biasa dicoba ulang sendiri oleh socket.io.
    const handleGagalSambung = (err) => {
      const pesan = pesanPenolakanSoket(err);
      if (!pesan) return;
      setGalatSocket(pesan);
      setLoadingConnect(false);
    };

    import('src/utils/socket')
      .then((mod) => {
        if (dibatalkan || !sesiMasihSah()) return;
        lepasSoket = mod.pakaiSoket({
          qr: selamaSesiSah(handleQr),
          sessionConnected: selamaSesiSah(handleConnected),
          sessionDisconnected: selamaSesiSah(handleDisconnected),
          sessionError: selamaSesiSah(handleSessionError),
          connect: selamaSesiSah(handleTersambung),
          connect_error: selamaSesiSah(handleGagalSambung),
        });
        modulSoketRef.current = mod;
      })
      .catch(() => {
        // Lingkungan tanpa konfigurasi socket tetap berjalan tanpa crash, tetapi admin diberi tahu.
        if (!dibatalkan && sesiMasihSah()) setGalatSocket(PESAN_SOCKET_WHATSAPP_GAGAL);
      });

    return () => {
      dibatalkan = true;
      modulSoketRef.current = null;
      mintaQrRef.current = null;
      lepasSoket?.();
      lepasSoket = null;
    };
  }, [fiturAktif, generasiSesi, queryClient]);

  useEffect(() => {
    if (!error && !success) return undefined;
    const timer = setTimeout(() => {
      setError('');
      setSuccess('');
    }, 4000);
    return () => clearTimeout(timer);
  }, [error, success]);

  const tanganiGalatAksi = (err, fallback) => {
    setError(bacaPesanGalatWhatsapp(err, fallback));
    if (adalahGalatWhatsappNonaktif(err)) {
      queryClient.invalidateQueries({ queryKey: QUERY_KEY_WHATSAPP_STATUS });
    }
  };

  /**
   * Satu permintaan QR. Soket yang ditolak atau diputus server disambungkan lagi SEBELUM GET, karena QR dikirim lewat soket
   * selama GET berjalan. Bila server menolak soket, GET tidak dikirim: `GET /qr` dapat membuat sesi WhatsApp di server yang
   * QR dan statusnya tidak akan pernah sampai ke halaman ini. Galat jaringan atau waktu tunggu habis tidak menahan GET.
   * @returns respons GET, atau null bila tidak dikirim atau tidak berlaku lagi
   */
  const mintaQr = async (sekolahId, { saatMulai, saatGagal, pesanGagal }) => {
    if (fiturAktif !== true || mintaQrRef.current) return null;
    const minta = {};
    mintaQrRef.current = minta;
    const sesiMasihSah = rekamSesi();
    const masihBerlaku = () => mintaQrRef.current === minta && sesiMasihSah();
    try {
      setCurrentSessionId(String(sekolahId));
      saatMulai?.();
      const galatSambung = await modulSoketRef.current?.sambungkanLagi();
      if (!masihBerlaku() || pesanPenolakanSoket(galatSambung)) return null;
      const response = await axiosInstance.get(`/api/v1/admin-sekolah/wa/${sekolahId}/qr`);
      return masihBerlaku() ? response : null;
    } catch (err) {
      if (!masihBerlaku()) return null;
      tanganiGalatAksi(err, pesanGagal);
      saatGagal?.();
      return null;
    } finally {
      if (mintaQrRef.current === minta) mintaQrRef.current = null;
    }
  };

  const handleConnect = (sekolahId) => mintaQr(sekolahId, {
    pesanGagal: 'Gagal memulai koneksi WhatsApp.',
    saatMulai: () => {
      setLoadingConnect(true);
      setOpenQrDialog(true);
      setQrCode('');
    },
    saatGagal: () => {
      setLoadingConnect(false);
      setOpenQrDialog(false);
    },
  });

  const handleLogout = async (sekolahId) => {
    if (fiturAktif !== true) return;
    // DELETE yang lambat selesai sesudah sesi berakhir atau berganti: cache status (yang mungkin sudah diisi ulang akun lain)
    // tidak diperbarui dan tidak ada pesan.
    const sesiMasihSah = rekamSesi();
    try {
      setLoadingLogout(true);
      await axiosInstance.delete(`/api/v1/admin-sekolah/wa/${sekolahId}/logout`);
      if (!sesiMasihSah()) return;
      queryClient.setQueryData(
        QUERY_KEY_WHATSAPP_STATUS,
        (prev) => perbaruiStatusSesiDiCache(prev, sekolahId, 'disconnected'),
      );
      setSuccess('Berhasil keluar dari sesi WhatsApp.');
      setCurrentSessionId(null);
    } catch (err) {
      if (!sesiMasihSah()) return;
      tanganiGalatAksi(err, 'Gagal keluar dari sesi WhatsApp.');
    } finally {
      setLoadingLogout(false);
    }
  };

  const handleShowQR = async (sekolahId) => {
    const response = await mintaQr(sekolahId, { pesanGagal: 'Gagal mengambil kode QR WhatsApp.' });
    if (response?.data?.qr) {
      setQrCode(response.data.qr);
      setOpenQrDialog(true);
    }
  };

  const handleChangePage = (_event, newPage) => {
    setPage(newPage);
  };

  const handleChangeRowsPerPage = (event) => {
    setRowsPerPage(parseInt(event.target.value, 10));
    setPage(0);
  };

  const globalLoading = isLoading || loadingConnect || loadingLogout;

  return (
    <PageContainer title="WhatsApp Session" description="Manajemen Koneksi WhatsApp">
      <ParentCard title="Koneksi WhatsApp Admin Sekolah">
        {isLoading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 140 }}>
            <CircularProgress aria-label="Memeriksa status layanan WhatsApp" />
          </Box>
        ) : fiturNonaktif ? (
          <Alert severity="info">
            <AlertTitle>Layanan WhatsApp Tidak Aktif</AlertTitle>
            {pesanNonaktif || PESAN_WHATSAPP_NONAKTIF_BAWAAN} Pengiriman pesan otomatis dan pemindaian QR WhatsApp
            dinonaktifkan di server ini.
          </Alert>
        ) : (
          <>
            <Alerts error={error || (isError ? bacaPesanGalatWhatsapp(queryError) : '')} success={success} />
            {galatSocket && (
              <AlertOtomatis
                severity="warning"
                durasi={0}
                tombolTutup
                onTutup={() => setGalatSocket('')}
                sx={{ mb: 2 }}
              >
                {galatSocket}
              </AlertOtomatis>
            )}

            <WhatsAppSession
              scan={daftarSesi}
              page={page}
              rowsPerPage={rowsPerPage}
              handleChangePage={handleChangePage}
              handleChangeRowsPerPage={handleChangeRowsPerPage}
              isLoading={globalLoading}
              isError={isError}
              errorMessage={error || bacaPesanGalatWhatsapp(queryError)}
              handleConnect={handleConnect}
              handleLogout={handleLogout}
              handleShowQR={handleShowQR}
            />

            <Dialog open={openQrDialog} onClose={() => setOpenQrDialog(false)} maxWidth="sm" fullWidth>
              <DialogContent sx={{ textAlign: 'center' }}>
                {qrCode ? (
                  <img
                    src={qrCode}
                    alt="QR Code WhatsApp"
                    style={{ width: 300, height: 300 }}
                  />
                ) : (
                  <Box textAlign="center" my={5}>
                    {galatSocket || 'Menyiapkan kode QR...'}
                  </Box>
                )}
              </DialogContent>
              <DialogActions>
                <Button onClick={() => setOpenQrDialog(false)} variant="contained">
                  Tutup
                </Button>
              </DialogActions>
            </Dialog>
          </>
        )}
      </ParentCard>
    </PageContainer>
  );
};

export default WhatsAppList;
