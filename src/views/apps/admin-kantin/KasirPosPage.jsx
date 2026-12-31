import { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { keepPreviousData, useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  CardActionArea,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  LinearProgress,
  Paper,
  Stack,
  Typography,
} from '@mui/material';
import Grid from '@mui/material/Grid';
import {
  IconLock,
  IconMinus,
  IconPlus,
  IconQrcode,
  IconShoppingCart,
  IconTrash,
} from '@tabler/icons-react';
import Alerts from 'src/components/alerts/Alerts';
import CancelButton from 'src/components/button-group/CancelButton';
import SubmitButton from 'src/components/button-group/SubmitButton';
import CustomFormLabel from 'src/components/forms/theme-elements/CustomFormLabel';
import CustomOutlinedInput from 'src/components/forms/theme-elements/CustomOutlinedInput';
import CustomTextField from 'src/components/forms/theme-elements/CustomTextField';
import PageContainer from 'src/components/container/PageContainer';
import Bingkai from 'src/components/ui/Bingkai';
import KepalaHalaman from 'src/components/ui/KepalaHalaman';
import { KolomCari } from 'src/components/ui/Alat';
import 'src/apps/admin-kantin/kantinDesain.css';
import useDebouncedValue from 'src/hooks/useDebouncedValue';
import usePesanUang from 'src/apps/admin-kantin/usePesanUang';
import PeringatanTercatat from 'src/apps/admin-kantin/PeringatanTercatat';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import {
  ambilDaftarMenu,
  ambilDetailDompet,
  cariSiswaDompet,
  intipQrBayarDompet,
  prosesBelanjaKasir,
} from 'src/apps/admin-kantin/api';
import {
  BATAS_KANTIN,
  HALAMAN_MENU_KASIR,
  KATEGORI_MENU,
  KUNCI_KANTIN,
  apakahTokenQrBayar,
  bangunPayloadCheckout,
  buatKunciIdempotensi,
  formatJamDetik,
  formatRupiah,
  gabungHalamanMenu,
  halamanMenuBerikutnya,
  hitungRingkasanKeranjang,
  metaKategoriMenu,
  metaStatusDompet,
  muridTidakAktif,
  pesanGalatKantin,
  sisaLimitHarian,
  tambahItemKeranjang,
  ubahJumlahKeranjang,
  validasiCheckout,
} from 'src/apps/admin-kantin/kantin';
import StrukTransaksiDialog from 'src/apps/admin-kantin/transaksi/StrukTransaksiDialog';
import FotoMenu from 'src/apps/admin-kantin/menu/FotoMenu';
import DialogQrKantin from 'src/apps/admin-kantin/dashboard/DialogQrKantin';
import BannerPembayaranMasuk from 'src/apps/admin-kantin/dashboard/BannerPembayaranMasuk';
import usePembayaranMasukKantin from 'src/apps/admin-kantin/usePembayaranMasukKantin';
import DialogPilihanUang from 'src/apps/admin-kantin/DialogPilihanUang';
import DialogSudahBerhasil from 'src/apps/admin-kantin/DialogSudahBerhasil';
import useMutasiUang from 'src/apps/admin-kantin/useMutasiUang';
import { PESAN_SUDAH_TERCATAT, sasaranBelanja } from 'src/apps/admin-kantin/kunciKirim';
import { useKunciHasilTidakPasti } from 'src/utils/hasilTidakPasti';

const KasirPosPage = () => {
  const userId = useSelector((state) => state.user.userId);
  const { profil, unitAktif = true } = useOutletContext() || {};
  const timeZone = useSchoolTimezone();
  const queryClient = useQueryClient();

  const [cariMenu, setCariMenu] = useState('');
  const [kategori, setKategori] = useState('');
  const cariMenuDebounced = useDebouncedValue(cariMenu, 300);
  const [kodeQrInput, setKodeQrInput] = useState('');
  const [cariSiswaInput, setCariSiswaInput] = useState('');
  const cariSiswaDebounced = useDebouncedValue(cariSiswaInput, 300);

  const [targetLookup, setTargetLookup] = useState(null); // { siswa_id } | { kode_qr }
  const [tokenQrAktif, setTokenQrAktif] = useState(null);
  const [sumberSakuId, setSumberSakuId] = useState('');
  const [keranjang, setKeranjang] = useState([]);
  const [catatan, setCatatan] = useState('');

  const [dialogPinBuka, setDialogPinBuka] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [kunciIdem, setKunciIdem] = useState('');
  const [errorPin, setErrorPin] = useState('');
  const {
    success: successMsg, setSuccess: setSuccessMsg, error: errorMsg, setError: setErrorMsg, tercatat, setTercatat, kunci: kunciPesan,
  } = usePesanUang();
  const [strukHasil, setStrukHasil] = useState(null);
  const [strukSudahTercatat, setStrukSudahTercatat] = useState(false);
  const [qrKantinBuka, setQrKantinBuka] = useState(false);
  // Struk pesanan lama yang dijawab server; keranjang dibiarkan sampai kasir memilih.
  const [pesananLama, setPesananLama] = useState(null);

  const pembayaranMasuk = usePembayaranMasukKantin({
    kantinId: profil?.kantin?.id,
    aktif: Boolean(profil?.kantin?.id && unitAktif),
  });

  const kataMenu = cariMenuDebounced.trim().slice(0, HALAMAN_MENU_KASIR.Q_MAX);
  const paramsMenu = {
    is_tersedia: true,
    limit: HALAMAN_MENU_KASIR.LIMIT,
    ...(kataMenu ? { q: kataMenu } : {}),
    ...(kategori ? { kategori } : {}),
  };
  const menuQuery = useInfiniteQuery({
    queryKey: [KUNCI_KANTIN.menu, userId, 'kasir-tersedia', paramsMenu],
    queryFn: ({ pageParam }) => ambilDaftarMenu({ ...paramsMenu, page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: halamanMenuBerikutnya,
    placeholderData: keepPreviousData,
    enabled: unitAktif,
  });

  const saranSiswaQuery = useQuery({
    queryKey: [KUNCI_KANTIN.siswa, userId, 'kasir-cari', cariSiswaDebounced],
    queryFn: () => cariSiswaDompet({ status: 'aktif', q: cariSiswaDebounced.trim(), limit: 20 }),
    enabled: unitAktif && cariSiswaDebounced.trim().length >= 1,
  });

  const dompetQuery = useQuery({
    queryKey: [KUNCI_KANTIN.dompet, userId, 'kasir', targetLookup],
    queryFn: () =>
      targetLookup?.token_qr_bayar
        ? intipQrBayarDompet(targetLookup.token_qr_bayar)
        : ambilDetailDompet(targetLookup),
    enabled: Boolean(targetLookup) && unitAktif,
    retry: false,
  });

  const segarkanSesudahBelanja = () => {
    queryClient.invalidateQueries({ queryKey: [KUNCI_KANTIN.profil, userId] });
    queryClient.invalidateQueries({ queryKey: [KUNCI_KANTIN.dompet, userId] });
    queryClient.invalidateQueries({ queryKey: [KUNCI_KANTIN.siswa, userId] });
    queryClient.invalidateQueries({ queryKey: [KUNCI_KANTIN.transaksi, userId] });
    queryClient.invalidateQueries({ queryKey: [KUNCI_KANTIN.rekonsiliasi, userId] });
  };

  const selesaikanPesanan = (struk, sudahTercatat) => {
    setKeranjang([]);
    setCatatan('');
    setStrukSudahTercatat(sudahTercatat);
    setStrukHasil(struk);
  };

  const checkoutMutation = useMutasiUang({
    jenis: 'belanja',
    kirim: prosesBelanjaKasir,
    sasaranDari: sasaranBelanja,
    onDikirim: () => setTercatat(''),
    onBerhasil: (res, { variabel, sudahTercatat }) => {
      // Token QR bayar bersifat sekali pakai: beralih ke lookup siswa_id sebelum menyegarkan dompet
      // agar muat ulang saldo tidak mengulang scan token yang baru saja hangus.
      const pembeli = siswaTerpilih?.id === variabel.siswa_id ? siswaTerpilih : undefined;
      if (variabel.token_qr_bayar) {
        setTokenQrAktif(null);
        if (pembeli?.id) setTargetLookup({ siswa_id: pembeli.id });
      }
      segarkanSesudahBelanja();
      // Jawaban belanja tidak memuat murid dan unit; struk memakai yang sedang dipilih kasir.
      const transaksi = res?.data?.transaksi;

      setDialogPinBuka(false);
      setPinInput('');
      setErrorPin('');
      setErrorMsg('');
      const struk = transaksi
        ? { ...transaksi, siswa: transaksi.siswa || pembeli, kantin: transaksi.kantin || profil?.kantin }
        : null;
      if (sudahTercatat) {
        // Keranjang bisa jadi milik pembelian berikutnya yang isinya sama, jadi kasir yang memutuskan.
        setTercatat(PESAN_SUDAH_TERCATAT.belanja);
        setPesananLama({ struk });
        return;
      }
      setSuccessMsg(res?.msg || 'Pembayaran kasir berhasil diproses.');
      selesaikanPesanan(struk, false);
    },
    onGagal: (err, { variabel, belumPasti, pesan }) => {
      const pakaiQrDinamis = Boolean(variabel?.token_qr_bayar);
      if (belumPasti) {
        // Beralih lookup dompet ke siswa_id agar muat ulang saldo tidak memicu 422 pada token QR yang mungkin sudah terpakai,
        // sambil mempertahankan tokenQrAktif untuk retry idempoten pesanan yang sama.
        if (pakaiQrDinamis && siswaTerpilih?.id) {
          setTargetLookup({ siswa_id: siswaTerpilih.id });
        }
        segarkanSesudahBelanja();
        // Peringatan menetap tampil dari kunci; pesan halaman menjaga kasir tetap tahu bila dialog sudah ditutup.
        setErrorPin('');
        setErrorMsg(pesan);
        return;
      }
      const status = err?.response?.status;
      const kode = err?.response?.data?.kode;
      const pesanServer = pesanGalatKantin(err, 'Gagal memproses pembayaran kasir.');

      if (pakaiQrDinamis) {
        if (kode === 'TOKEN_QR_TIDAK_VALID') {
          setTokenQrAktif(null);
          if (siswaTerpilih?.id) setTargetLookup({ siswa_id: siswaTerpilih.id });
        }
        if (status === 403 || status === 422 || status === 423) {
          queryClient.invalidateQueries({ queryKey: [KUNCI_KANTIN.dompet, userId] });
        }
        setErrorMsg(pesanServer);
        return;
      }

      // PIN salah/terkunci tidak membentuk transaksi, maka siapkan idempotency key baru agar retry tidak konflik.
      // 403 lain (kantin, akun, atau dompet nonaktif) bukan soal PIN: isian dan kunci dibiarkan.
      const pinSalah = status === 423 || kode === 'PIN_SALAH' || kode === 'PIN_TERKUNCI';
      if (pinSalah) {
        setKunciIdem(buatKunciIdempotensi('kasir'));
        setPinInput('');
      }
      // Status dompet dimuat ulang juga pada 403 lain supaya dompet yang dinonaktifkan terlihat.
      if (pinSalah || status === 403) queryClient.invalidateQueries({ queryKey: [KUNCI_KANTIN.dompet, userId] });
      setErrorPin(pesanServer);
    },
  });

  const menuTampil = gabungHalamanMenu(menuQuery.data?.pages);
  const totalMenu = menuQuery.data?.pages?.at(-1)?.pagination?.total ?? menuTampil.length;

  const ringkas = hitungRingkasanKeranjang(keranjang);
  const qtyPerMenu = new Map(keranjang.map((it) => [it.menu_id, it.jumlah]));
  const detailDompet = dompetQuery.data;
  const siswaTerpilih = detailDompet?.siswa || null;
  const dompet = detailDompet?.dompet || null;
  const pemakaianHariIni = detailDompet?.pemakaian_hari_ini ?? 0;
  const jenisUnitKasir = String(profil?.kantin?.jenis_unit || 'KANTIN').toUpperCase();
  const adalahUnitKoperasi = jenisUnitKasir === 'KOPERASI';
  const daftarSakuKoperasi = adalahUnitKoperasi && Array.isArray(detailDompet?.saku_koperasi)
    ? detailDompet.saku_koperasi
    : [];
  const sakuKoperasiTerpilih = adalahUnitKoperasi
    ? daftarSakuKoperasi.find((s) => String(s.id) === String(sumberSakuId)) || null
    : null;
  const statusDompet = metaStatusDompet(dompet);
  const sisaLimit = sisaLimitHarian(dompet, pemakaianHariIni);
  // Pesanan yang hasilnya belum pasti: boleh dikirim ulang walau saldo tampak sudah terpotong.
  const kunciBelanja = useKunciHasilTidakPasti(
    siswaTerpilih && keranjang.length > 0 ? sasaranBelanja({ siswa_id: siswaTerpilih.id, items: keranjang }) : null,
  );
  // Mode QR Bayar HP aktif bila token EDPQR1 telah dipindai dan cocok dengan murid terpilih (atau sedang retry hasil belum pasti).
  const modeQrDinamisAktif = Boolean(
    tokenQrAktif &&
      siswaTerpilih &&
      ((detailDompet?.mode_qr_bayar_dinamis && !dompetQuery.isError) || kunciBelanja.terkunci),
  );

  const handleScanQrSubmit = (e) => {
    e.preventDefault();
    const qr = kodeQrInput.trim();
    if (!qr) return;
    setErrorMsg('');
    setKodeQrInput('');
    if (apakahTokenQrBayar(qr)) {
      // Token QR bayar dinamis (EDPQR1.*) dikirim lewat POST /dompet/intip-qr (tidak pernah di URL query).
      setTokenQrAktif(qr);
      if (targetLookup?.token_qr_bayar === qr) dompetQuery.refetch();
      else setTargetLookup({ token_qr_bayar: qr });
      return;
    }
    setTokenQrAktif(null);
    setSumberSakuId('');
    // Kartu yang sama tidak mengganti queryKey, jadi pencariannya diulang di sini.
    if (targetLookup?.kode_qr === qr) dompetQuery.refetch();
    else setTargetLookup({ kode_qr: qr });
  };

  const handleBukaKonfirmasiBayar = () => {
    if (modeQrDinamisAktif) {
      const galatQr = validasiCheckout({
        siswa: siswaTerpilih,
        dompet,
        pemakaianHariIni,
        jenisUnit: jenisUnitKasir,
        sumberSaku: sakuKoperasiTerpilih,
        keranjang,
        tokenQrBayar: tokenQrAktif,
        tokenQrKedaluwarsaPada: detailDompet?.token_qr_kedaluwarsa_pada,
        catatan,
        unitAktif,
        kirimUlang: kunciBelanja.terkunci,
      });
      if (galatQr) {
        if (/kedaluwarsa/i.test(galatQr)) {
          setTokenQrAktif(null);
          if (siswaTerpilih?.id) setTargetLookup({ siswa_id: siswaTerpilih.id });
        }
        setErrorMsg(galatQr);
        return;
      }
      setErrorMsg('');
      const kunciBaru = buatKunciIdempotensi('kasir');
      setKunciIdem(kunciBaru);
      checkoutMutation.ajukan(
        bangunPayloadCheckout({
          siswaId: siswaTerpilih.id,
          tokenQrBayar: tokenQrAktif,
          sumberSakuId: sakuKoperasiTerpilih?.id || null,
          keranjang,
          idempotencyKey: kunciBaru,
          catatan,
        }),
      );
      return;
    }

    // Validasi tanpa PIN dulu sebelum membuka dialog PIN.
    const galatPra = validasiCheckout({
      siswa: siswaTerpilih,
      dompet,
      pemakaianHariIni,
      jenisUnit: jenisUnitKasir,
      sumberSaku: sakuKoperasiTerpilih,
      keranjang,
      pin: '000000',
      catatan,
      unitAktif,
      kirimUlang: kunciBelanja.terkunci,
    });
    if (galatPra) {
      setErrorMsg(galatPra);
      return;
    }
    setErrorMsg('');
    setErrorPin('');
    setPinInput('');
    setKunciIdem(buatKunciIdempotensi('kasir'));
    setDialogPinBuka(true);
  };

  const handleSubmitCheckout = (e) => {
    e.preventDefault();
    const galat = validasiCheckout({
      siswa: siswaTerpilih,
      dompet,
      pemakaianHariIni,
      jenisUnit: jenisUnitKasir,
      sumberSaku: sakuKoperasiTerpilih,
      keranjang,
      pin: pinInput,
      catatan,
      unitAktif,
      kirimUlang: kunciBelanja.terkunci,
    });
    if (galat) {
      setErrorPin(galat);
      return;
    }
    setErrorPin('');
    checkoutMutation.ajukan(
      bangunPayloadCheckout({
        siswaId: siswaTerpilih.id,
        pin: pinInput,
        sumberSakuId: sakuKoperasiTerpilih?.id || null,
        keranjang,
        idempotencyKey: kunciIdem,
        catatan,
      }),
    );
  };

  const persenLimit =
    dompet?.limit_harian && dompet.limit_harian > 0
      ? Math.min(100, Math.round((pemakaianHariIni / dompet.limit_harian) * 100))
      : 0;

  return (
    <PageContainer title="Kasir POS Kantin" description="Point of Sale pembayaran kartu & PIN murid">
      <Bingkai kelas="ktn">
        <div className="ktn-badan">
          <KepalaHalaman
            judul={`Kasir POS · ${profil?.kantin?.nama_kantin || 'Kantin'}`}
            sub={['Scan kartu QR murid + PIN, atau scan QR bayar dinamis dari ponsel murid untuk pembayaran cepat.']}
          >
            <Button
              variant="outlined"
              size="small"
              startIcon={<IconQrcode size={16} />}
              disabled={!unitAktif}
              onClick={() => setQrKantinBuka(true)}
            >
              QR Meja Kantin
            </Button>
            <div className="ktn-pil">
              <span>Saldo Mengendap:</span>
              <strong>{formatRupiah(profil?.kantin?.saldo_mengendap ?? 0)}</strong>
            </div>
          </KepalaHalaman>

          <BannerPembayaranMasuk
            terhubung={pembayaranMasuk.terhubung}
            suaraAktif={pembayaranMasuk.suaraAktif}
            onToggleSuara={pembayaranMasuk.setSuaraAktif}
            daftarMasuk={pembayaranMasuk.daftarMasuk}
            onHapusNotif={pembayaranMasuk.hapusNotif}
            onBersihkanSemua={pembayaranMasuk.bersihkanSemua}
            timeZone={timeZone}
          />

          <Alerts key={kunciPesan} error={errorMsg} success={successMsg} />
          <PeringatanTercatat pesan={tercatat} onTutup={() => setTercatat('')} />

          <Grid container spacing={2.5} alignItems="flex-start">
            {/* Kolom Kiri: Katalog Menu Tersedia */}
            <Grid size={{ xs: 12, lg: 7 }}>
              <section className="ktn-kartu">
                <div className="ktn-kartu-judul">
                  <div>
                    <h2>Katalog menu</h2>
                    <p>Pilih menu yang tersedia untuk ditambahkan ke keranjang.</p>
                  </div>
                </div>
                <Stack spacing={2}>
                  <div className="ktn-bilah" style={{ marginBottom: 0 }}>
                    <KolomCari
                      nilai={cariMenu}
                      onUbah={setCariMenu}
                      petunjuk="Cari menu kasir..."
                      label="Cari menu kasir"
                    />
                    <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                      <Chip
                        label="Semua"
                        clickable
                        color={kategori === '' ? 'primary' : 'default'}
                        variant={kategori === '' ? 'filled' : 'outlined'}
                        onClick={() => setKategori('')}
                      />
                      {KATEGORI_MENU.map((k) => (
                        <Chip
                          key={k.kode}
                          label={k.label}
                          clickable
                          color={kategori === k.kode ? 'primary' : 'default'}
                          variant={kategori === k.kode ? 'filled' : 'outlined'}
                          onClick={() => setKategori(k.kode)}
                        />
                      ))}
                    </Stack>
                  </div>

                  {!unitAktif ? (
                    <Alert severity="warning">Unit kantin sedang nonaktif. Layar kasir dikunci.</Alert>
                  ) : menuQuery.isLoading ? (
                    <Box sx={{ display: 'flex', justifyContent: 'center', py: 5 }}>
                      <CircularProgress />
                    </Box>
                  ) : menuQuery.isError && menuTampil.length === 0 ? (
                    <Alert
                      severity="error"
                      action={(
                        <Button color="inherit" size="small" onClick={() => menuQuery.refetch()}>
                          Coba lagi
                        </Button>
                      )}
                    >
                      {pesanGalatKantin(menuQuery.error, 'Gagal memuat menu kasir.')}
                    </Alert>
                  ) : menuTampil.length === 0 ? (
                    <Typography variant="body2" color="text.secondary" align="center" sx={{ py: 5 }}>
                      Tidak ada menu tersedia yang cocok.
                    </Typography>
                  ) : (
                    <Grid container spacing={1.5}>
                      {menuTampil.map((menu) => {
                        const qty = qtyPerMenu.get(menu.id) || 0;
                        return (
                          <Grid key={menu.id} size={{ xs: 12, sm: 6, md: 4 }}>
                            <Box
                              className="ktn-menu-item"
                              sx={{
                                height: '100%',
                                overflow: 'hidden',
                                borderColor: qty > 0 ? 'primary.main' : undefined,
                                bgcolor: qty > 0 ? 'primary.light' : undefined,
                              }}
                            >
                              <CardActionArea
                                onClick={() => setKeranjang((prev) => tambahItemKeranjang(prev, menu))}
                                sx={{
                                  p: 1.75,
                                  height: '100%',
                                  display: 'flex',
                                  flexDirection: 'column',
                                  alignItems: 'stretch',
                                  justifyContent: 'space-between',
                                }}
                              >
                                <Box>
                                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1, mb: 0.75 }}>
                                    <Chip size="small" label={metaKategoriMenu(menu.kategori)} variant="outlined" />
                                    {qty > 0 && <Chip size="small" color="primary" label={`${qty}x`} />}
                                  </Box>
                                  <Box sx={{ mb: 1 }}>
                                    <FotoMenu src={menu.foto_url} nama={menu.nama_menu} />
                                  </Box>
                                  <Typography variant="subtitle2" fontWeight={700}>
                                    {menu.nama_menu}
                                  </Typography>
                                </Box>
                                <Typography variant="h6" color="primary.main" sx={{ mt: 1.5 }}>
                                  {formatRupiah(menu.harga)}
                                </Typography>
                              </CardActionArea>
                            </Box>
                          </Grid>
                        );
                      })}
                    </Grid>
                  )}

                  {unitAktif && menuTampil.length > 0 && menuQuery.isError && (
                    <Alert
                      severity="error"
                      action={(
                        <Button color="inherit" size="small" onClick={() => menuQuery.refetch()}>
                          Coba lagi
                        </Button>
                      )}
                    >
                      {pesanGalatKantin(menuQuery.error, 'Gagal memuat menu kasir.')}
                    </Alert>
                  )}
                  {unitAktif && menuQuery.hasNextPage && (
                    <Button
                      variant="outlined"
                      disabled={menuQuery.isFetchingNextPage}
                      onClick={() => menuQuery.fetchNextPage()}
                    >
                      Muat Menu Lainnya ({menuTampil.length} dari {totalMenu})
                    </Button>
                  )}
                </Stack>
              </section>
            </Grid>

            {/* Kolom Kanan: Identitas Siswa, Info Dompet, & Keranjang Checkout */}
            <Grid size={{ xs: 12, lg: 5 }}>
              <Stack spacing={2.5}>
                {/* Pilih Siswa */}
                <section className="ktn-kartu">
                  <div className="ktn-kartu-judul">
                    <div>
                      <h2>1. Identifikasi pembeli</h2>
                      <p>Scan kartu QR / QR bayar HP murid atau cari berdasarkan nama / NISN.</p>
                    </div>
                  </div>

                  <Box component="form" onSubmit={handleScanQrSubmit} sx={{ display: 'flex', gap: 1, mb: 1.5 }}>
                    <CustomOutlinedInput
                      size="small"
                      value={kodeQrInput}
                      onChange={(e) => setKodeQrInput(e.target.value)}
                      placeholder="Scan / ketik kode QR kartu atau QR bayar HP lalu Enter..."
                      fullWidth
                    />
                    <Button
                      type="submit"
                      variant="outlined"
                      startIcon={<IconQrcode size={18} />}
                      disabled={!unitAktif}
                      sx={{ whiteSpace: 'nowrap', flexShrink: 0 }}
                    >
                      Cek QR
                    </Button>
                  </Box>

                  <Autocomplete
                    size="small"
                    options={saranSiswaQuery.data?.items || []}
                    loading={saranSiswaQuery.isFetching}
                    getOptionLabel={(opt) => `${opt.nama || '-'} (${opt.nis || 'Tanpa NISN'})`}
                    onInputChange={(_, val) => setCariSiswaInput(val)}
                    onChange={(_, val) => {
                      if (val?.id) {
                        setErrorMsg('');
                        setTokenQrAktif(null);
                        setTargetLookup({ siswa_id: val.id });
                      }
                    }}
                    renderInput={(params) => (
                      <CustomTextField {...params} label="Atau cari nama / NISN murid" placeholder="Ketik minimal 1 huruf..." />
                    )}
                  />

                  {dompetQuery.isFetching && (
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 1.5 }}>
                      <CircularProgress size={16} />
                      <Typography variant="caption" color="text.secondary">
                        Memuat dompet murid...
                      </Typography>
                    </Box>
                  )}

                  {dompetQuery.isError && (
                    <Alert
                      severity="error"
                      sx={{ mt: 1.5 }}
                      action={(
                        <Button color="inherit" size="small" onClick={() => dompetQuery.refetch()}>
                          Coba lagi
                        </Button>
                      )}
                    >
                      {pesanGalatKantin(dompetQuery.error, 'Murid tidak ditemukan.')}
                    </Alert>
                  )}

                  {siswaTerpilih && (
                    <Paper variant="outlined" sx={{ p: 1.75, mt: 1.5 }}>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 1 }}>
                        <Box>
                          <Typography variant="subtitle1" fontWeight={700}>
                            {siswaTerpilih.nama}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            NISN: {siswaTerpilih.nis || '-'} · Kelas: {siswaTerpilih.kelas || '-'}
                          </Typography>
                        </Box>
                        <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap justifyContent="flex-end">
                          {modeQrDinamisAktif && (
                            <Chip size="small" label="QR Bayar HP (Terotorisasi PIN)" color="info" />
                          )}
                          {muridTidakAktif(siswaTerpilih) && (
                            <Chip size="small" label="Murid Tidak Aktif" color="error" />
                          )}
                          <Chip size="small" label={statusDompet.label} color={statusDompet.color} />
                        </Stack>
                      </Box>

                      {modeQrDinamisAktif && (
                        <Alert
                          severity="info"
                          sx={{ mt: 1.25 }}
                          action={(
                            <Button
                              color="inherit"
                              size="small"
                              onClick={() => {
                                setTokenQrAktif(null);
                                if (siswaTerpilih?.id) setTargetLookup({ siswa_id: siswaTerpilih.id });
                              }}
                            >
                              Pakai PIN
                            </Button>
                          )}
                        >
                          {detailDompet?.token_qr_kedaluwarsa_pada
                            ? `Pembayaran langsung tanpa ketik PIN ulang. Berlaku hingga ${formatJamDetik(detailDompet.token_qr_kedaluwarsa_pada, timeZone)}.`
                            : 'Pembayaran langsung tanpa ketik PIN ulang menggunakan QR bayar HP.'}
                        </Alert>
                      )}

                      <Box sx={{ mt: 1.25 }}>
                        <Typography variant="body2">
                          Saldo Saku Utama: <strong>{formatRupiah(dompet?.saldo ?? 0)}</strong>
                        </Typography>
                        {adalahUnitKoperasi ? (
                          <Box sx={{ mt: 1 }}>
                            <Chip
                              size="small"
                              color="info"
                              variant="outlined"
                              label="Unit Koperasi Sekolah (Bebas limit makan siang)"
                              sx={{ mb: 1 }}
                            />
                            {daftarSakuKoperasi.length > 0 && (
                              <Stack spacing={0.75}>
                                <Typography variant="caption" color="text.secondary">
                                  Sumber Dana Pembayaran Koperasi:
                                </Typography>
                                <Button
                                  type="button"
                                  size="small"
                                  variant={!sumberSakuId ? 'contained' : 'outlined'}
                                  onClick={() => setSumberSakuId('')}
                                  sx={{ justifyContent: 'space-between' }}
                                >
                                  <span>Saku Utama</span>
                                  <strong>{formatRupiah(dompet?.saldo ?? 0)}</strong>
                                </Button>
                                {daftarSakuKoperasi.map((sk) => (
                                  <Button
                                    key={sk.id}
                                    type="button"
                                    size="small"
                                    variant={String(sumberSakuId) === String(sk.id) ? 'contained' : 'outlined'}
                                    onClick={() => setSumberSakuId(String(sk.id))}
                                    sx={{ justifyContent: 'space-between' }}
                                  >
                                    <span>{`${sk.nama_saku} (Saku Koperasi)`}</span>
                                    <strong>{formatRupiah(sk.saldo)}</strong>
                                  </Button>
                                ))}
                              </Stack>
                            )}
                          </Box>
                        ) : dompet?.limit_harian !== null && dompet?.limit_harian !== undefined ? (
                          <Box sx={{ mt: 1 }}>
                            <Typography variant="caption" color="text.secondary">
                              Terpakai hari ini: {formatRupiah(pemakaianHariIni)} / {formatRupiah(dompet.limit_harian)} (Sisa:{' '}
                              <strong>{formatRupiah(sisaLimit)}</strong>)
                            </Typography>
                            <LinearProgress variant="determinate" value={persenLimit} sx={{ mt: 0.5, height: 6 }} />
                          </Box>
                        ) : (
                          <Typography variant="caption" color="text.secondary">
                            Limit harian: Tanpa batas · Terpakai hari ini: {formatRupiah(pemakaianHariIni)}
                          </Typography>
                        )}
                      </Box>
                    </Paper>
                  )}
                </section>

                {/* Keranjang Belanja */}
                <section className="ktn-kartu">
                  <div className="ktn-kartu-judul">
                    <div>
                      <h2>{`2. Keranjang belanja (${ringkas.jumlahQty})`}</h2>
                      <p>Periksa daftar pesanan sebelum otorisasi PIN murid.</p>
                    </div>
                    {keranjang.length > 0 && (
                      <Button size="small" color="error" onClick={() => setKeranjang([])}>
                        Kosongkan
                      </Button>
                    )}
                  </div>

                  {kunciBelanja.entri?.pesan && (
                    <Alert severity="warning" sx={{ mb: 1.5 }}>
                      {kunciBelanja.entri.pesan}
                    </Alert>
                  )}

                  {keranjang.length === 0 ? (
                    <Typography variant="body2" color="text.secondary" align="center" sx={{ py: 3 }}>
                      Klik menu untuk menambahkan pesanan.
                    </Typography>
                  ) : (
                    <Stack spacing={1.25}>
                      {keranjang.map((it) => (
                        <Box
                          key={it.menu_id}
                          sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1 }}
                        >
                          <Box sx={{ minWidth: 0, flex: 1 }}>
                            <Typography variant="body2" fontWeight={600} noWrap>
                              {it.nama_menu}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                              {formatRupiah(it.harga)} x {it.jumlah} = {formatRupiah(it.harga * it.jumlah)}
                            </Typography>
                          </Box>
                          <Stack direction="row" alignItems="center" spacing={0.5}>
                            <IconButton
                              size="small"
                              aria-label="kurangi item"
                              onClick={() => setKeranjang((prev) => ubahJumlahKeranjang(prev, it.menu_id, -1))}
                            >
                              <IconMinus size={16} />
                            </IconButton>
                            <Typography variant="body2" fontWeight={600} sx={{ minWidth: 20, textAlign: 'center' }}>
                              {it.jumlah}
                            </Typography>
                            <IconButton
                              size="small"
                              aria-label="tambah item"
                              onClick={() => setKeranjang((prev) => ubahJumlahKeranjang(prev, it.menu_id, 1))}
                            >
                              <IconPlus size={16} />
                            </IconButton>
                            <IconButton
                              size="small"
                              color="error"
                              aria-label="hapus item"
                              onClick={() => setKeranjang((prev) => prev.filter((x) => x.menu_id !== it.menu_id))}
                            >
                              <IconTrash size={16} />
                            </IconButton>
                          </Stack>
                        </Box>
                      ))}

                      <Divider />
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Typography variant="subtitle1" fontWeight={700}>
                          Total Tagihan
                        </Typography>
                        <Typography variant="h4" color="primary.main" fontWeight={700}>
                          {formatRupiah(ringkas.totalNominal)}
                        </Typography>
                      </Box>

                      <CustomOutlinedInput
                        size="small"
                        value={catatan}
                        onChange={(e) => setCatatan(e.target.value)}
                        placeholder="Catatan pesanan (opsional)"
                        inputProps={{ maxLength: BATAS_KANTIN.CATATAN_MAX }}
                        fullWidth
                      />

                      <Button
                        variant="contained"
                        size="large"
                        startIcon={<IconShoppingCart size={20} />}
                        disabled={!unitAktif || keranjang.length === 0 || checkoutMutation.isPending}
                        onClick={handleBukaKonfirmasiBayar}
                        fullWidth
                      >
                        {checkoutMutation.isPending
                          ? 'Memproses pembayaran...'
                          : modeQrDinamisAktif
                            ? 'Bayar Sekarang (QR HP)'
                            : 'Bayar Sekarang (Verifikasi PIN)'}
                      </Button>
                    </Stack>
                  )}
                </section>
              </Stack>
            </Grid>
          </Grid>
        </div>
      </Bingkai>

      {/* Dialog Otorisasi PIN 6 Digit */}
      <Dialog
        open={dialogPinBuka}
        onClose={checkoutMutation.isPending ? undefined : () => setDialogPinBuka(false)}
        maxWidth="xs"
        fullWidth
        aria-labelledby="judul-checkout-pin"
      >
        <Box component="form" onSubmit={handleSubmitCheckout} noValidate>
          <DialogTitle id="judul-checkout-pin">Verifikasi PIN 2FA Murid</DialogTitle>
          <DialogContent dividers>
            {kunciBelanja.entri?.pesan && (
              <Alert severity="warning" sx={{ mb: 2 }}>
                {kunciBelanja.entri.pesan}
              </Alert>
            )}
            {errorPin && (
              <Alert severity="error" sx={{ mb: 2 }}>
                {errorPin}
              </Alert>
            )}
            <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
              <Typography variant="body2" color="text.secondary">
                Pembeli: <strong>{siswaTerpilih?.nama || '-'}</strong>
              </Typography>
              <Typography variant="h4" color="primary.main" fontWeight={700} sx={{ mt: 0.75 }}>
                {formatRupiah(ringkas.totalNominal)}
              </Typography>
            </Paper>
            <CustomFormLabel htmlFor="pin_checkout" sx={{ mt: 0 }}>
              Masukkan PIN 6 Digit Murid
            </CustomFormLabel>
            <CustomOutlinedInput
              id="pin_checkout"
              type="password"
              autoComplete="off"
              autoFocus
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, BATAS_KANTIN.PIN_PANJANG))}
              inputProps={{ inputMode: 'numeric', maxLength: BATAS_KANTIN.PIN_PANJANG }}
              startAdornment={<IconLock size={18} style={{ marginRight: 8 }} />}
              placeholder="••••••"
              fullWidth
              required
            />
          </DialogContent>
          <DialogActions sx={{ px: 3, py: 2, gap: 1 }}>
            <CancelButton onClick={() => setDialogPinBuka(false)} disabled={checkoutMutation.isPending} />
            <SubmitButton isLoading={checkoutMutation.isPending}>Konfirmasi Bayar</SubmitButton>
          </DialogActions>
        </Box>
      </Dialog>

      <StrukTransaksiDialog
        buka={Boolean(strukHasil)}
        transaksi={strukHasil}
        judul={strukSudahTercatat ? 'Pembayaran Sudah Tercatat Sebelumnya · Struk Kantin' : 'Pembayaran Berhasil · Struk Kantin'}
        timeZone={timeZone}
        onTutup={() => setStrukHasil(null)}
      />

      <DialogQrKantin buka={qrKantinBuka} onTutup={() => setQrKantinBuka(false)} />

      <DialogPilihanUang
        buka={Boolean(pesananLama)}
        judul="Pesanan ini sudah tercatat"
        pesan={PESAN_SUDAH_TERCATAT.belanja}
        labelAman="Pertahankan keranjang"
        onAman={() => setPesananLama(null)}
        labelLain="Pesanan selesai, buka struknya"
        onLain={() => {
          setPesananLama(null);
          selesaikanPesanan(pesananLama?.struk ?? null, true);
        }}
      />

      <DialogSudahBerhasil mutasi={checkoutMutation} />
    </PageContainer>
  );
};

export default KasirPosPage;
