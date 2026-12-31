import { useEffect, useMemo, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Scanner } from '@yudiel/react-qr-scanner';
import {
  Alert,
  Box,
  Button,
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
  Tab,
  Tabs,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import Grid from '@mui/material/Grid';
import {
  IconArrowLeft,
  IconCalendarEvent,
  IconCamera,
  IconCheck,
  IconKey,
  IconLogout,
  IconMinus,
  IconPigMoney,
  IconPlus,
  IconQrcode,
  IconReceipt,
  IconRefresh,
  IconScan,
  IconToolsKitchen2,
  IconWallet,
} from '@tabler/icons-react';
import PageContainer from 'src/components/container/PageContainer';
import Bingkai from 'src/components/ui/Bingkai';
import KepalaHalaman from 'src/components/ui/KepalaHalaman';
import CustomFormLabel from 'src/components/forms/theme-elements/CustomFormLabel';
import CustomOutlinedInput from 'src/components/forms/theme-elements/CustomOutlinedInput';
import 'src/apps/admin-kantin/kantinDesain.css';
import {
  BATAS_KANTIN,
  apakahQrKantin,
  buatKunciIdempotensi,
  formatJamDetik,
  formatRupiah,
  formatWaktu,
  metaJenisTransaksi,
  metaKategoriMenu,
  metaStatusDompet,
  pesanGalatKantin,
  sisaLimitHarian,
  tambahItemKeranjang,
  ubahJumlahKeranjang,
} from 'src/apps/admin-kantin/kantin';
import FotoMenu from 'src/apps/admin-kantin/menu/FotoMenu';
import StrukTransaksiDialog from 'src/apps/admin-kantin/transaksi/StrukTransaksiDialog';
import useMutasiUang from 'src/apps/admin-kantin/useMutasiUang';
import { penyimpanKunciHasilTidakPasti, useKunciHasilTidakPasti } from 'src/utils/hasilTidakPasti';
import {
  PRESET_NOMINAL_BAYAR,
  bacaSesiMurid,
  bangunPayloadBayarQr,
  bulanSaatIni,
  formatLabelBulan,
  hitungSisaDetik,
  labelJenisUnit,
  sasaranBayarQrMurid,
  validasiAturPinMurid,
  validasiBayarQrKantin,
  validasiBuatQrCpm,
  validasiBulanRingkasan,
  validasiMasukMurid,
} from 'src/apps/murid-edupay/aturanEdupayMurid';
import {
  ambilDaftarSakuMurid,
  ambilDetailTransaksiMurid,
  ambilDompetMurid,
  ambilMenuKantinMurid,
  ambilRingkasanBulananMurid,
  ambilRiwayatMurid,
  bayarQrKantinMurid,
  cekQrKantinMurid,
  keluarMuridMobile,
  masukMuridMobile,
  simpanPinMurid,
  terbitkanQrBayarMurid,
} from 'src/apps/murid-edupay/apiEdupayMurid';
import TabSakuMurid from 'src/apps/murid-edupay/TabSakuMurid';
import TabKegiatanMurid from 'src/apps/murid-edupay/TabKegiatanMurid';

const KUNCI_MURID = Object.freeze({
  dompet: 'edupay-murid-dompet',
  riwayat: 'edupay-murid-riwayat',
  detail: 'edupay-murid-detail',
  menu: 'edupay-murid-menu',
});

const FILTER_JENIS = Object.freeze([
  { kode: '', label: 'Semua' },
  { kode: 'BELANJA', label: 'Belanja' },
  { kode: 'BAYAR_KEGIATAN', label: 'Kegiatan' },
  { kode: 'TOPUP', label: 'Isi Saldo' },
  { kode: 'REVERSAL', label: 'Pembatalan' },
  { kode: 'REFUND', label: 'Pengembalian' },
]);

const EdupayMuridPage = () => {
  const queryClient = useQueryClient();
  const [sesi, setSesi] = useState(() => bacaSesiMurid());

  // Form masuk murid
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [galatMasuk, setGalatMasuk] = useState('');
  const [sedangMasuk, setSedangMasuk] = useState(false);

  // Navigasi tab
  const [tabAktif, setTabAktif] = useState(0);

  // Tab 0: Scan & Bayar QR Meja Kantin (MPM)
  const [kameraBuka, setKameraBuka] = useState(false);
  const [kodeQrInput, setKodeQrInput] = useState('');
  const [infoQrKantin, setInfoQrKantin] = useState(null);
  const [galatCekQr, setGalatCekQr] = useState('');
  const [sedangCekQr, setSedangCekQr] = useState(false);
  const [modeBayar, setModeBayar] = useState('nominal'); // 'nominal' | 'menu'
  const [sumberSakuMpmId, setSumberSakuMpmId] = useState('');
  const [nominalInput, setNominalInput] = useState('');
  const [keranjangMpm, setKeranjangMpm] = useState([]);
  const [catatanMpm, setCatatanMpm] = useState('');
  const [pinMpm, setPinMpm] = useState('');
  const [galatBayarMpm, setGalatBayarMpm] = useState('');
  const [buktiBayar, setBuktiBayar] = useState(null);

  // Tab 1: Tunjukkan QR Bayar Dinamis 60 Detik (CPM)
  const [pinCpm, setPinCpm] = useState('');
  const [qrDinamis, setQrDinamis] = useState(null);
  const [sisaDetikQr, setSisaDetikQr] = useState(0);
  const [galatCpm, setGalatCpm] = useState('');

  // Tab 2: Katalog Menu
  const [kantinMenuId, setKantinMenuId] = useState(null);

  // Tab 5: Riwayat & Struk + Ringkasan Bulanan
  const [filterJenis, setFilterJenis] = useState('');
  const [bulanRingkasan, setBulanRingkasan] = useState(() => bulanSaatIni());
  const [trxDipilihId, setTrxDipilihId] = useState(null);

  // Tab 4: Keamanan PIN
  const [sandiAkun, setSandiAkun] = useState('');
  const [pinLama, setPinLama] = useState('');
  const [pinBaru, setPinBaru] = useState('');
  const [konfirmasiPin, setKonfirmasiPin] = useState('');
  const [galatPin, setGalatPin] = useState('');
  const [suksesPin, setSuksesPin] = useState('');

  const dompetQuery = useQuery({
    queryKey: [KUNCI_MURID.dompet, sesi?.email],
    queryFn: ambilDompetMurid,
    enabled: Boolean(sesi?.accessToken),
    retry: false,
  });

  const dataDompet = dompetQuery.data;
  const murid = dataDompet?.siswa || null;
  const dompet = dataDompet?.dompet || null;
  const pemakaianHariIni = dataDompet?.pemakaian_hari_ini ?? 0;
  const timeZone = dataDompet?.zona_waktu || 'Asia/Jakarta';
  const daftarKantin = useMemo(() => dataDompet?.daftar_kantin || [], [dataDompet?.daftar_kantin]);
  const sisaLimit = sisaLimitHarian(dompet, pemakaianHariIni);
  const statusDompet = metaStatusDompet(dompet);

  useEffect(() => {
    if (!kantinMenuId && daftarKantin.length > 0) {
      const aktif = daftarKantin.find((k) => k.is_aktif) || daftarKantin[0];
      if (aktif?.id) setKantinMenuId(aktif.id);
    }
  }, [daftarKantin, kantinMenuId]);

  // Countdown 1 detik untuk QR Bayar Dinamis (CPM)
  useEffect(() => {
    if (!qrDinamis?.kedaluwarsa_pada) {
      setSisaDetikQr(0);
      return undefined;
    }
    const perbarui = () => setSisaDetikQr(hitungSisaDetik(qrDinamis.kedaluwarsa_pada));
    perbarui();
    const timer = setInterval(perbarui, 1000);
    return () => clearInterval(timer);
  }, [qrDinamis]);

  // Tangani sesi 401 otomatis di seluruh query maupun mutasi murid (termasuk bersihkan kunci hasil belum pasti)
  const akhiriSesiKarena401 = () => {
    keluarMuridMobile().finally(() => {
      penyimpanKunciHasilTidakPasti.bersihkan();
      setSesi(null);
      setInfoQrKantin(null);
      setQrDinamis(null);
      setBuktiBayar(null);
      setGalatMasuk('Sesi akun berakhir. Silakan masuk kembali.');
      queryClient.clear();
    });
  };

  useEffect(() => {
    if (dompetQuery.isError && dompetQuery.error?.response?.status === 401) {
      akhiriSesiKarena401();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dompetQuery.isError, dompetQuery.error]);

  const riwayatQuery = useQuery({
    queryKey: [KUNCI_MURID.riwayat, sesi?.email, filterJenis],
    queryFn: () => ambilRiwayatMurid({ page: 1, limit: 30, ...(filterJenis ? { jenis_transaksi: filterJenis } : {}) }),
    enabled: Boolean(sesi?.accessToken) && tabAktif === 5,
  });

  const bulanRingkasanSah = validasiBulanRingkasan(bulanRingkasan) === '' ? bulanRingkasan : '';
  const ringkasanBulananQuery = useQuery({
    queryKey: ['edupay-murid-ringkasan-bulanan', sesi?.email, bulanRingkasanSah || 'ini'],
    queryFn: () => ambilRingkasanBulananMurid(bulanRingkasanSah ? { bulan: bulanRingkasanSah } : {}),
    enabled: Boolean(sesi?.accessToken) && tabAktif === 5,
  });

  const detailTrxQuery = useQuery({
    queryKey: [KUNCI_MURID.detail, sesi?.email, trxDipilihId],
    queryFn: () => ambilDetailTransaksiMurid(trxDipilihId),
    enabled: Boolean(sesi?.accessToken) && Boolean(trxDipilihId),
  });

  const menuKantinQuery = useQuery({
    queryKey: [KUNCI_MURID.menu, sesi?.email, kantinMenuId],
    queryFn: () => ambilMenuKantinMurid(kantinMenuId, { is_tersedia: true, page: 1, limit: 50 }),
    enabled: Boolean(sesi?.accessToken) && Boolean(kantinMenuId) && tabAktif === 4,
  });

  const adalahUnitKoperasiMpm = String(infoQrKantin?.kantin?.jenis_unit || 'KANTIN').toUpperCase() === 'KOPERASI';
  const sakuKoperasiQuery = useQuery({
    queryKey: ['edupay-murid-saku', sesi?.email],
    queryFn: ambilDaftarSakuMurid,
    enabled: Boolean(sesi?.accessToken) && adalahUnitKoperasiMpm,
    retry: false,
  });
  const daftarSakuKoperasi = (sakuKoperasiQuery.data?.items || []).filter(
    (s) => String(s.kategori || '').toUpperCase() === 'KOPERASI',
  );
  const sakuKoperasiTerpilih = adalahUnitKoperasiMpm
    ? daftarSakuKoperasi.find((s) => String(s.id) === String(sumberSakuMpmId)) || null
    : null;

  const sasaranMpmAktif = infoQrKantin?.kode_qr_kantin
    ? sasaranBayarQrMurid({
        siswa_id: murid?.id || sesi?.email || '',
        kode_qr_kantin: infoQrKantin.kode_qr_kantin,
        sumber_saku_id: sakuKoperasiTerpilih?.id || null,
        nominal: modeBayar === 'nominal' ? Number(nominalInput || 0) : undefined,
        items: modeBayar === 'menu' ? keranjangMpm : undefined,
        total_disetujui:
          modeBayar === 'menu'
            ? keranjangMpm.reduce((acc, it) => acc + Math.trunc(Number(it.harga || 0)) * Math.trunc(Number(it.jumlah || 0)), 0)
            : undefined,
      })
    : null;
  const kunciBayarMpm = useKunciHasilTidakPasti(sasaranMpmAktif);

  const segarkanDompetDanRiwayat = () => {
    queryClient.invalidateQueries({ queryKey: [KUNCI_MURID.dompet] });
    queryClient.invalidateQueries({ queryKey: [KUNCI_MURID.riwayat] });
    queryClient.invalidateQueries({ queryKey: ['edupay-murid-saku'] });
  };

  const bayarMpmMutation = useMutasiUang({
    jenis: 'belanja',
    kirim: bayarQrKantinMurid,
    sasaranDari: (v) => sasaranBayarQrMurid({ ...v, siswa_id: murid?.id || sesi?.email || '' }),
    onBerhasil: (res, { sudahTercatat }) => {
      segarkanDompetDanRiwayat();
      setGalatBayarMpm('');
      setPinMpm('');
      setNominalInput('');
      setKeranjangMpm([]);
      setCatatanMpm('');
      setBuktiBayar({
        ...(res?.data || {}),
        sudahTercatat,
        namaKantin: res?.data?.kantin?.nama_kantin || infoQrKantin?.kantin?.nama_kantin || 'Unit Kantin',
      });
    },
    onGagal: (err, { belumPasti, pesan }) => {
      if (err?.response?.status === 401) {
        akhiriSesiKarena401();
        return;
      }
      if (belumPasti) {
        segarkanDompetDanRiwayat();
        setGalatBayarMpm(pesan);
        return;
      }
      const status = err?.response?.status;
      const kode = err?.response?.data?.kode;
      if (status === 409 && kode === 'HARGA_BERUBAH') {
        const totalTerbaru = err?.response?.data?.data?.total_terbaru;
        if (infoQrKantin?.kode_qr_kantin) {
          cekQrKantinMurid(infoQrKantin.kode_qr_kantin)
            .then((segar) => {
              setInfoQrKantin(segar);
              const petaHarga = new Map((segar.menu_tersedia || []).map((m) => [Number(m.id), m]));
              setKeranjangMpm((prev) =>
                prev
                  .filter((it) => petaHarga.has(Number(it.menu_id)))
                  .map((it) => ({ ...it, harga: Number(petaHarga.get(Number(it.menu_id)).harga) })),
              );
            })
            .catch(() => {});
        }
        setGalatBayarMpm(
          totalTerbaru !== undefined
            ? `Harga menu baru saja berubah menjadi ${formatRupiah(totalTerbaru)}. Periksa ulang total lalu konfirmasi kembali.`
            : pesanGalatKantin(err, 'Harga menu baru saja berubah. Periksa ulang pesanan lalu coba lagi.'),
        );
        return;
      }
      if (status === 423 || kode === 'PIN_SALAH' || kode === 'PIN_TERKUNCI') {
        setPinMpm('');
        segarkanDompetDanRiwayat();
      }
      setGalatBayarMpm(pesanGalatKantin(err, 'Gagal memproses pembayaran QR kantin.'));
    },
  });

  const buatQrCpmMutation = useMutation({
    mutationFn: terbitkanQrBayarMurid,
    onSuccess: (data) => {
      setGalatCpm('');
      setPinCpm('');
      setQrDinamis(data);
    },
    onError: (err) => {
      if (err?.response?.status === 401) {
        akhiriSesiKarena401();
        return;
      }
      setPinCpm('');
      segarkanDompetDanRiwayat();
      setGalatCpm(pesanGalatKantin(err, 'Gagal membuat kode QR bayar.'));
    },
  });

  const ubahPinMutation = useMutation({
    mutationFn: simpanPinMurid,
    onSuccess: (res) => {
      setGalatPin('');
      setSuksesPin(res?.msg || 'PIN dompet berhasil disimpan.');
      setSandiAkun('');
      setPinLama('');
      setPinBaru('');
      setKonfirmasiPin('');
      segarkanDompetDanRiwayat();
    },
    onError: (err) => {
      if (err?.response?.status === 401) {
        akhiriSesiKarena401();
        return;
      }
      setSuksesPin('');
      setGalatPin(pesanGalatKantin(err, 'Gagal menyimpan PIN dompet.'));
    },
  });

  const handleMasuk = async (e) => {
    e.preventDefault();
    if (sedangMasuk) return;
    const galatForm = validasiMasukMurid({ email, password });
    if (galatForm) {
      setGalatMasuk(galatForm);
      return;
    }
    setGalatMasuk('');
    setSedangMasuk(true);
    try {
      const hasil = await masukMuridMobile({ email, password });
      penyimpanKunciHasilTidakPasti.bersihkan();
      queryClient.clear();
      setSesi(hasil);
      setPassword('');
    } catch (err) {
      setGalatMasuk(err?.response?.data?.msg || err?.response?.data?.message || err?.message || 'Gagal masuk akun murid.');
    } finally {
      setSedangMasuk(false);
    }
  };

  const handleKeluar = async () => {
    await keluarMuridMobile();
    penyimpanKunciHasilTidakPasti.bersihkan();
    setSesi(null);
    setInfoQrKantin(null);
    setQrDinamis(null);
    setBuktiBayar(null);
    queryClient.clear();
  };

  const verifikasiKodeQrKantin = async (kodeRaw) => {
    const kode = String(kodeRaw || '').trim();
    if (!kode) return;
    if (!apakahQrKantin(kode)) {
      setGalatCekQr('Format kode QR kantin tidak valid. Pastikan memindai QR resmi di etalase kantin.');
      return;
    }
    setGalatCekQr('');
    setGalatBayarMpm('');
    setSedangCekQr(true);
    try {
      const data = await cekQrKantinMurid(kode);
      setInfoQrKantin(data);
      setKodeQrInput(kode);
      setKameraBuka(false);
      setKeranjangMpm([]);
      setSumberSakuMpmId('');
    } catch (err) {
      setInfoQrKantin(null);
      setGalatCekQr(pesanGalatKantin(err, 'Kode QR kantin tidak dikenali.'));
    } finally {
      setSedangCekQr(false);
    }
  };

  const handleSubmitBayarMpm = (e) => {
    e.preventDefault();
    const nominalAngka = Number(String(nominalInput || '').replace(/\D/g, ''));
    const galat = validasiBayarQrKantin({
      kodeQrKantin: infoQrKantin?.kode_qr_kantin,
      kantinAktif: infoQrKantin?.kantin?.is_aktif !== false,
      jenisUnit: infoQrKantin?.kantin?.jenis_unit || 'KANTIN',
      sumberSaku: sakuKoperasiTerpilih,
      mode: modeBayar,
      nominal: nominalAngka,
      keranjang: keranjangMpm,
      pin: pinMpm,
      dompet,
      sisaLimit,
      catatan: catatanMpm,
      kirimUlang: kunciBayarMpm.terkunci,
    });
    if (galat) {
      setGalatBayarMpm(galat);
      return;
    }
    setGalatBayarMpm('');
    bayarMpmMutation.ajukan(
      bangunPayloadBayarQr({
        kodeQrKantin: infoQrKantin.kode_qr_kantin,
        sumberSakuId: sakuKoperasiTerpilih?.id || null,
        mode: modeBayar,
        nominal: nominalAngka,
        keranjang: keranjangMpm,
        pin: pinMpm,
        idempotencyKey: buatKunciIdempotensi('mpm'),
        catatan: catatanMpm,
      }),
    );
  };

  const handleBuatQrCpm = (e) => {
    e.preventDefault();
    const galat = validasiBuatQrCpm({ dompet, pin: pinCpm });
    if (galat) {
      setGalatCpm(galat);
      return;
    }
    setGalatCpm('');
    buatQrCpmMutation.mutate({ pin: pinCpm });
  };

  const handleSimpanPin = (e) => {
    e.preventDefault();
    const galat = validasiAturPinMurid({
      dompet,
      punyaPin: Boolean(dompet?.punya_pin),
      bisaAturPin: dataDompet?.bisa_atur_pin !== false,
      sandiAkun,
      pinLama,
      pinBaru,
      konfirmasiPin,
    });
    if (galat) {
      setGalatPin(galat);
      setSuksesPin('');
      return;
    }
    setGalatPin('');
    ubahPinMutation.mutate({
      pin_baru: pinBaru,
      ...(dompet?.punya_pin ? { pin_lama: pinLama } : { sandi_akun: sandiAkun }),
    });
  };

  const totalKeranjangMpm = keranjangMpm.reduce((acc, it) => acc + Number(it.harga) * Number(it.jumlah), 0);
  const qtyKeranjangMpm = new Map(keranjangMpm.map((it) => [it.menu_id, it.jumlah]));
  const persenLimit =
    dompet?.limit_harian && dompet.limit_harian > 0
      ? Math.min(100, Math.round((pemakaianHariIni / dompet.limit_harian) * 100))
      : 0;

  if (!sesi?.accessToken) {
    return (
      <PageContainer title="EduPay E-Wallet Murid" description="Portal web dompet kantin cashless untuk murid">
        <Bingkai kelas="ktn">
          <Box sx={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', p: 2 }}>
            <Paper variant="outlined" sx={{ p: { xs: 3, sm: 4 }, width: '100%', maxWidth: 420 }}>
              <Button
                component={RouterLink}
                to="/login"
                size="small"
                color="inherit"
                startIcon={<IconArrowLeft size={16} />}
                sx={{ mb: 2, px: 0 }}
              >
                Kembali ke halaman login
              </Button>
              <Stack direction="row" spacing={1.25} alignItems="center" sx={{ mb: 1 }}>
                <IconWallet size={28} />
                <Typography variant="h5" fontWeight={700}>
                  EduPay E-Wallet Murid
                </Typography>
              </Stack>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2.5 }}>
                Masuk dengan akun murid untuk melihat saldo, riwayat jajan, scan QR meja kantin, atau membuat QR bayar.
              </Typography>

              {galatMasuk && (
                <Alert severity="error" sx={{ mb: 2 }}>
                  {galatMasuk}
                </Alert>
              )}

              <Box component="form" onSubmit={handleMasuk} noValidate>
                <CustomFormLabel htmlFor="murid-email" sx={{ mt: 0 }}>
                  Email Akun Murid
                </CustomFormLabel>
                <CustomOutlinedInput
                  id="murid-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@sekolah.sch.id"
                  fullWidth
                  required
                />
                <CustomFormLabel htmlFor="murid-password">Sandi Akun</CustomFormLabel>
                <CustomOutlinedInput
                  id="murid-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan sandi akun"
                  fullWidth
                  required
                />
                <Button
                  type="submit"
                  variant="contained"
                  size="large"
                  disabled={sedangMasuk}
                  fullWidth
                  sx={{ mt: 3 }}
                >
                  {sedangMasuk ? 'Sedang masuk...' : 'Masuk ke EduPay Murid'}
                </Button>
              </Box>
            </Paper>
          </Box>
        </Bingkai>
      </PageContainer>
    );
  }

  return (
    <PageContainer title="EduPay E-Wallet Murid" description="Dompet kantin cashless dan pembayaran QR murid">
      <Bingkai kelas="ktn">
        <Box sx={{ maxWidth: 1040, mx: 'auto', px: { xs: 1.5, sm: 3 }, py: { xs: 2, sm: 3 } }}>
          <KepalaHalaman
            judul={`EduPay · ${murid?.nama || sesi?.nama || 'Dompet Murid'}`}
            sub={[
              murid?.nis ? `NISN: ${murid.nis}` : '',
              murid?.kelas ? `Kelas: ${murid.kelas}` : '',
              statusDompet.label,
            ]}
          >
            <Button
              variant="outlined"
              size="small"
              startIcon={<IconRefresh size={16} />}
              disabled={dompetQuery.isFetching}
              onClick={segarkanDompetDanRiwayat}
            >
              Segarkan
            </Button>
            <Button
              variant="outlined"
              size="small"
              color="error"
              startIcon={<IconLogout size={16} />}
              onClick={handleKeluar}
            >
              Keluar
            </Button>
          </KepalaHalaman>

          {dompetQuery.isLoading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
              <CircularProgress />
            </Box>
          ) : dompetQuery.isError ? (
            <Alert
              severity="error"
              action={(
                <Button color="inherit" size="small" onClick={() => dompetQuery.refetch()}>
                  Coba lagi
                </Button>
              )}
            >
              {pesanGalatKantin(dompetQuery.error, 'Gagal memuat ringkasan dompet murid.')}
            </Alert>
          ) : (
            <Stack spacing={2.5}>
              {/* Kartu Ringkasan Saldo & Limit */}
              <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 } }}>
                <Grid container spacing={2} alignItems="center">
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <Typography variant="caption" color="text.secondary">
                      Saku Utama (Jajan Kantin)
                    </Typography>
                    <Typography variant="h3" fontWeight={700} color="primary.main">
                      {formatRupiah(dompet?.saldo ?? 0)}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
                      Total di Saku: <strong>{formatRupiah(dataDompet?.total_saldo_saku ?? 0)}</strong>
                      {' · '}Total Dana: <strong>{formatRupiah(dataDompet?.total_saldo_keseluruhan ?? dompet?.saldo ?? 0)}</strong>
                    </Typography>
                    <Stack direction="row" spacing={0.75} sx={{ mt: 1 }} flexWrap="wrap" useFlexGap>
                      <Chip size="small" label={statusDompet.label} color={statusDompet.color} />
                      <Chip
                        size="small"
                        label={dompet?.punya_pin ? 'PIN Aktif' : 'PIN Belum Diatur'}
                        color={dompet?.punya_pin ? 'success' : 'warning'}
                        variant="outlined"
                      />
                    </Stack>
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <Typography variant="body2" fontWeight={600}>
                      Pemakaian Hari Ini: {formatRupiah(pemakaianHariIni)}
                    </Typography>
                    {dompet?.limit_harian !== null && dompet?.limit_harian !== undefined ? (
                      <Box sx={{ mt: 0.75 }}>
                        <Typography variant="caption" color="text.secondary">
                          Batas harian: {formatRupiah(dompet.limit_harian)} · Sisa:{' '}
                          <strong>{formatRupiah(sisaLimit)}</strong>
                        </Typography>
                        <LinearProgress variant="determinate" value={persenLimit} sx={{ mt: 0.5, height: 6 }} />
                      </Box>
                    ) : (
                      <Typography variant="caption" color="text.secondary">
                        Batas harian: Tanpa batas
                      </Typography>
                    )}
                  </Grid>
                </Grid>
              </Paper>

              {/* Tab Navigasi Utama */}
              <Paper variant="outlined">
                <Tabs
                  value={tabAktif}
                  onChange={(_, v) => setTabAktif(v)}
                  variant="scrollable"
                  scrollButtons="auto"
                  aria-label="Menu E-Wallet Murid"
                >
                  <Tab icon={<IconScan size={18} />} iconPosition="start" label="Scan QR Kantin" />
                  <Tab icon={<IconQrcode size={18} />} iconPosition="start" label="QR Bayar ke Kasir" />
                  <Tab icon={<IconPigMoney size={18} />} iconPosition="start" label="Saku (Pockets)" />
                  <Tab icon={<IconCalendarEvent size={18} />} iconPosition="start" label="Kegiatan Sekolah" />
                  <Tab icon={<IconToolsKitchen2 size={18} />} iconPosition="start" label="Katalog Menu" />
                  <Tab icon={<IconReceipt size={18} />} iconPosition="start" label="Riwayat & Struk" />
                  <Tab icon={<IconKey size={18} />} iconPosition="start" label="Keamanan PIN" />
                </Tabs>
              </Paper>

              {/* TAB 0: SCAN & BAYAR QR MEJA KANTIN (MPM) */}
              {tabAktif === 0 && (
                <section className="ktn-kartu">
                  <div className="ktn-kartu-judul">
                    <div>
                      <h2>Bayar dengan Scan QR Meja Kantin</h2>
                      <p>Pindai poster QR di etalase kantin, masukkan nominal atau pilih menu, lalu konfirmasi PIN.</p>
                    </div>
                    <Button
                      variant={kameraBuka ? 'outlined' : 'contained'}
                      color={kameraBuka ? 'inherit' : 'primary'}
                      startIcon={<IconCamera size={17} />}
                      onClick={() => setKameraBuka((v) => !v)}
                    >
                      {kameraBuka ? 'Tutup Kamera' : 'Buka Kamera Scan'}
                    </Button>
                  </div>

                  {kameraBuka && (
                    <Box sx={{ maxWidth: 360, mx: 'auto', mb: 2, overflow: 'hidden', borderRadius: 2 }}>
                      <Scanner
                        onScan={(hasil) => {
                          const nilai = Array.isArray(hasil) ? hasil[0]?.rawValue : hasil?.rawValue;
                          if (nilai) verifikasiKodeQrKantin(nilai);
                        }}
                        onError={() => {
                          setGalatCekQr('Kamera tidak dapat diakses. Gunakan kolom input kode QR kantin di bawah.');
                          setKameraBuka(false);
                        }}
                      />
                    </Box>
                  )}

                  <Box
                    component="form"
                    onSubmit={(e) => {
                      e.preventDefault();
                      verifikasiKodeQrKantin(kodeQrInput);
                    }}
                    sx={{ display: 'flex', gap: 1, mb: 2 }}
                  >
                    <CustomOutlinedInput
                      size="small"
                      value={kodeQrInput}
                      onChange={(e) => setKodeQrInput(e.target.value)}
                      placeholder="Tempel atau ketik kode QR meja kantin (EDPKNT1....)"
                      fullWidth
                    />
                    <Button type="submit" variant="outlined" disabled={sedangCekQr} sx={{ whiteSpace: 'nowrap', flexShrink: 0 }}>
                      {sedangCekQr ? 'Memeriksa...' : 'Cek QR'}
                    </Button>
                  </Box>

                  {galatCekQr && (
                    <Alert severity="error" sx={{ mb: 2 }}>
                      {galatCekQr}
                    </Alert>
                  )}

                  {infoQrKantin && (
                    <Box component="form" onSubmit={handleSubmitBayarMpm} noValidate>
                      <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
                        <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap sx={{ mb: 0.5 }}>
                          <Typography variant="caption" color="text.secondary">
                            Tujuan Pembayaran
                          </Typography>
                          <Chip
                            size="small"
                            label={labelJenisUnit(infoQrKantin.kantin?.jenis_unit)}
                            color={adalahUnitKoperasiMpm ? 'info' : 'default'}
                            variant="outlined"
                          />
                        </Stack>
                        <Typography variant="h6" fontWeight={700}>
                          {infoQrKantin.kantin?.nama_kantin}
                        </Typography>
                        {infoQrKantin.kantin?.lokasi && (
                          <Typography variant="caption" color="text.secondary" display="block">
                            Lokasi: {infoQrKantin.kantin.lokasi}
                          </Typography>
                        )}
                        {adalahUnitKoperasiMpm && (
                          <Typography variant="caption" color="info.main" display="block" sx={{ mt: 0.5 }}>
                            Belanja Koperasi Sekolah tidak memotong limit jajan makan siang dan dapat memakai Saku Koperasi.
                          </Typography>
                        )}
                      </Paper>

                      {adalahUnitKoperasiMpm && (
                        <Box sx={{ mb: 2 }}>
                          <CustomFormLabel sx={{ mt: 0 }}>Sumber Dana Pembayaran Koperasi</CustomFormLabel>
                          <Stack spacing={0.75}>
                            <Button
                              type="button"
                              size="small"
                              variant={!sumberSakuMpmId ? 'contained' : 'outlined'}
                              onClick={() => setSumberSakuMpmId('')}
                              sx={{ justifyContent: 'space-between' }}
                            >
                              <span>Saku Utama</span>
                              <strong>{formatRupiah(dompet?.saldo ?? 0)}</strong>
                            </Button>
                            {daftarSakuKoperasi.map((s) => (
                              <Button
                                key={s.id}
                                type="button"
                                size="small"
                                variant={String(sumberSakuMpmId) === String(s.id) ? 'contained' : 'outlined'}
                                onClick={() => setSumberSakuMpmId(String(s.id))}
                                sx={{ justifyContent: 'space-between' }}
                              >
                                <span>{`${s.nama_saku} (Saku Koperasi)`}</span>
                                <strong>{formatRupiah(s.saldo)}</strong>
                              </Button>
                            ))}
                          </Stack>
                        </Box>
                      )}

                      {kunciBayarMpm.entri && (
                        <Alert severity="warning" sx={{ mb: 2 }}>
                          {kunciBayarMpm.entri.pesan}
                        </Alert>
                      )}
                      {galatBayarMpm && (
                        <Alert severity="error" sx={{ mb: 2 }}>
                          {galatBayarMpm}
                        </Alert>
                      )}

                      <Stack direction="row" spacing={1} sx={{ mb: 2 }}>
                        <Chip
                          label="Nominal Langsung (Cepat)"
                          clickable
                          color={modeBayar === 'nominal' ? 'primary' : 'default'}
                          variant={modeBayar === 'nominal' ? 'filled' : 'outlined'}
                          onClick={() => setModeBayar('nominal')}
                        />
                        <Chip
                          label={`Pilih Menu (${infoQrKantin.menu_tersedia?.length || 0})`}
                          clickable
                          color={modeBayar === 'menu' ? 'primary' : 'default'}
                          variant={modeBayar === 'menu' ? 'filled' : 'outlined'}
                          onClick={() => setModeBayar('menu')}
                        />
                      </Stack>

                      {modeBayar === 'nominal' ? (
                        <Stack spacing={1.5} sx={{ mb: 2 }}>
                          <CustomFormLabel htmlFor="mpm-nominal" sx={{ mt: 0 }}>
                            Nominal Pembayaran (Rp)
                          </CustomFormLabel>
                          <CustomOutlinedInput
                            id="mpm-nominal"
                            value={nominalInput}
                            onChange={(e) => setNominalInput(e.target.value.replace(/\D/g, ''))}
                            inputProps={{ inputMode: 'numeric' }}
                            placeholder="Contoh: 15000"
                            fullWidth
                          />
                          <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                            {PRESET_NOMINAL_BAYAR.map((n) => (
                              <Chip
                                key={n}
                                label={formatRupiah(n)}
                                clickable
                                variant="outlined"
                                onClick={() => setNominalInput(String(n))}
                              />
                            ))}
                          </Stack>
                        </Stack>
                      ) : (
                        <Stack spacing={1.25} sx={{ mb: 2 }}>
                          {(infoQrKantin.menu_tersedia || []).length === 0 ? (
                            <Typography variant="body2" color="text.secondary">
                              Belum ada menu tersedia di kantin ini. Gunakan mode Nominal Langsung.
                            </Typography>
                          ) : (
                            (infoQrKantin.menu_tersedia || []).map((menu) => {
                              const qty = qtyKeranjangMpm.get(menu.id) || 0;
                              return (
                                <Paper
                                  key={menu.id}
                                  variant="outlined"
                                  sx={{ p: 1.5, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1 }}
                                >
                                  <Box sx={{ minWidth: 0 }}>
                                    <Typography variant="body2" fontWeight={600}>
                                      {menu.nama_menu}
                                    </Typography>
                                    <Typography variant="caption" color="primary.main" fontWeight={700}>
                                      {formatRupiah(menu.harga)}
                                    </Typography>
                                  </Box>
                                  <Stack direction="row" alignItems="center" spacing={0.5}>
                                    {qty > 0 && (
                                      <>
                                        <IconButton
                                          size="small"
                                          aria-label="kurangi menu"
                                          onClick={() => setKeranjangMpm((prev) => ubahJumlahKeranjang(prev, menu.id, -1))}
                                        >
                                          <IconMinus size={16} />
                                        </IconButton>
                                        <Typography variant="body2" fontWeight={700} sx={{ minWidth: 20, textAlign: 'center' }}>
                                          {qty}
                                        </Typography>
                                      </>
                                    )}
                                    <IconButton
                                      size="small"
                                      color="primary"
                                      aria-label="tambah menu"
                                      onClick={() => setKeranjangMpm((prev) => tambahItemKeranjang(prev, menu))}
                                    >
                                      <IconPlus size={16} />
                                    </IconButton>
                                  </Stack>
                                </Paper>
                              );
                            })
                          )}
                          <Divider />
                          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <Typography variant="subtitle2">Total Pilihan Menu</Typography>
                            <Typography variant="h6" color="primary.main" fontWeight={700}>
                              {formatRupiah(totalKeranjangMpm)}
                            </Typography>
                          </Box>
                        </Stack>
                      )}

                      <CustomFormLabel htmlFor="mpm-catatan">Catatan Pesanan (Opsional)</CustomFormLabel>
                      <CustomOutlinedInput
                        id="mpm-catatan"
                        size="small"
                        value={catatanMpm}
                        onChange={(e) => setCatatanMpm(e.target.value)}
                        placeholder="Misal: Es teh manis sedikit es"
                        inputProps={{ maxLength: BATAS_KANTIN.CATATAN_MAX }}
                        fullWidth
                      />

                      <CustomFormLabel htmlFor="mpm-pin">PIN Transaksi 6 Digit</CustomFormLabel>
                      <CustomOutlinedInput
                        id="mpm-pin"
                        type="password"
                        autoComplete="off"
                        value={pinMpm}
                        onChange={(e) => setPinMpm(e.target.value.replace(/\D/g, '').slice(0, BATAS_KANTIN.PIN_PANJANG))}
                        inputProps={{ inputMode: 'numeric', maxLength: BATAS_KANTIN.PIN_PANJANG }}
                        placeholder="••••••"
                        fullWidth
                        required
                      />

                      <Button
                        type="submit"
                        variant="contained"
                        size="large"
                        disabled={bayarMpmMutation.isPending}
                        fullWidth
                        sx={{ mt: 2.5 }}
                      >
                        {bayarMpmMutation.isPending ? 'Memproses pembayaran...' : 'Bayar Sekarang'}
                      </Button>
                    </Box>
                  )}
                </section>
              )}

              {/* TAB 1: TUNJUKKAN QR BAYAR DINAMIS 60 DETIK KE KASIR (CPM) */}
              {tabAktif === 1 && (
                <section className="ktn-kartu">
                  <div className="ktn-kartu-judul">
                    <div>
                      <h2>QR Bayar Dinamis untuk Kasir (60 Detik)</h2>
                      <p>Tunjukkan QR sekali pakai ini ke kasir POS agar pembayaran selesai tanpa mengetik PIN di meja kasir.</p>
                    </div>
                  </div>

                  {galatCpm && (
                    <Alert severity="error" sx={{ mb: 2 }}>
                      {galatCpm}
                    </Alert>
                  )}

                  {qrDinamis && sisaDetikQr > 0 ? (
                    <Paper variant="outlined" sx={{ p: 3, textAlign: 'center', maxWidth: 380, mx: 'auto' }}>
                      <Chip
                        color={sisaDetikQr <= 15 ? 'warning' : 'success'}
                        label={`Berlaku ${sisaDetikQr} detik lagi (hingga ${formatJamDetik(qrDinamis.kedaluwarsa_pada, timeZone)})`}
                        sx={{ mb: 2 }}
                      />
                      {qrDinamis.qr_image_url && (
                        <Box
                          component="img"
                          src={qrDinamis.qr_image_url}
                          alt="Kode QR bayar dinamis murid"
                          sx={{ width: 240, height: 240, maxWidth: '100%', display: 'block', mx: 'auto', mb: 1.5 }}
                        />
                      )}
                      <Typography
                        variant="caption"
                        color="text.secondary"
                        sx={{ fontFamily: 'monospace', wordBreak: 'break-all', display: 'block', mb: 2 }}
                      >
                        {qrDinamis.token_qr_bayar}
                      </Typography>
                      <Button variant="outlined" size="small" onClick={() => setQrDinamis(null)}>
                        Buat QR Baru
                      </Button>
                    </Paper>
                  ) : (
                    <Box component="form" onSubmit={handleBuatQrCpm} sx={{ maxWidth: 420 }} noValidate>
                      {qrDinamis && sisaDetikQr === 0 && (
                        <Alert severity="info" sx={{ mb: 2 }}>
                          Kode QR bayar sebelumnya sudah kedaluwarsa. Masukkan PIN untuk membuat kode QR baru.
                        </Alert>
                      )}
                      <CustomFormLabel htmlFor="cpm-pin" sx={{ mt: 0 }}>
                        Masukkan PIN 6 Digit untuk Terbitkan QR
                      </CustomFormLabel>
                      <CustomOutlinedInput
                        id="cpm-pin"
                        type="password"
                        autoComplete="off"
                        value={pinCpm}
                        onChange={(e) => setPinCpm(e.target.value.replace(/\D/g, '').slice(0, BATAS_KANTIN.PIN_PANJANG))}
                        inputProps={{ inputMode: 'numeric', maxLength: BATAS_KANTIN.PIN_PANJANG }}
                        placeholder="••••••"
                        fullWidth
                        required
                      />
                      <Button
                        type="submit"
                        variant="contained"
                        startIcon={<IconQrcode size={18} />}
                        disabled={buatQrCpmMutation.isPending}
                        sx={{ mt: 2 }}
                      >
                        {buatQrCpmMutation.isPending ? 'Membuat QR...' : 'Tampilkan QR Bayar (60 Detik)'}
                      </Button>
                    </Box>
                  )}
                </section>
              )}

              {/* TAB 2: SAKU PENYISIHAN (POCKETS) */}
              {tabAktif === 2 && (
                <TabSakuMurid
                  sesi={sesi}
                  murid={murid}
                  dompet={dompet}
                  timeZone={timeZone}
                  onSegarkanDompet={segarkanDompetDanRiwayat}
                  onSesiHabis401={akhiriSesiKarena401}
                />
              )}

              {/* TAB 3: PROGRAM & TAGIHAN KEGIATAN SEKOLAH */}
              {tabAktif === 3 && (
                <TabKegiatanMurid
                  sesiEmail={sesi?.email}
                  muridId={murid?.id}
                  dompet={dompet}
                  timeZone={timeZone}
                  onSesiHabis={akhiriSesiKarena401}
                  onSegarkanDompet={segarkanDompetDanRiwayat}
                />
              )}

              {/* TAB 4: KATALOG MENU KANTIN */}
              {tabAktif === 4 && (
                <section className="ktn-kartu">
                  <div className="ktn-kartu-judul">
                    <div>
                      <h2>Katalog Menu Kantin Sekolah</h2>
                      <p>Lihat daftar menu dan harga terkini dari unit kantin aktif di sekolah.</p>
                    </div>
                  </div>
                  <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mb: 2 }}>
                    {daftarKantin.filter((k) => k.is_aktif).map((k) => (
                      <Chip
                        key={k.id}
                        label={k.nama_kantin}
                        clickable
                        color={kantinMenuId === k.id ? 'primary' : 'default'}
                        variant={kantinMenuId === k.id ? 'filled' : 'outlined'}
                        onClick={() => setKantinMenuId(k.id)}
                      />
                    ))}
                  </Stack>

                  {menuKantinQuery.isLoading ? (
                    <Box sx={{ display: 'flex', justifyContent: 'center', py: 5 }}>
                      <CircularProgress />
                    </Box>
                  ) : menuKantinQuery.isError ? (
                    <Alert
                      severity="error"
                      action={(
                        <Button color="inherit" size="small" onClick={() => menuKantinQuery.refetch()}>
                          Coba lagi
                        </Button>
                      )}
                    >
                      {pesanGalatKantin(menuKantinQuery.error, 'Gagal memuat katalog menu.')}
                    </Alert>
                  ) : (menuKantinQuery.data?.items || []).length === 0 ? (
                    <Typography variant="body2" color="text.secondary" align="center" sx={{ py: 4 }}>
                      Belum ada menu tersedia di unit kantin ini.
                    </Typography>
                  ) : (
                    <Grid container spacing={1.5}>
                      {(menuKantinQuery.data?.items || []).map((menu) => (
                        <Grid key={menu.id} size={{ xs: 12, sm: 6, md: 4 }}>
                          <Paper variant="outlined" sx={{ p: 1.75, height: '100%' }}>
                            <Chip size="small" label={metaKategoriMenu(menu.kategori)} variant="outlined" sx={{ mb: 1 }} />
                            <Box sx={{ mb: 1 }}>
                              <FotoMenu src={menu.foto_url} nama={menu.nama_menu} />
                            </Box>
                            <Typography variant="subtitle2" fontWeight={700}>
                              {menu.nama_menu}
                            </Typography>
                            <Typography variant="h6" color="primary.main" sx={{ mt: 0.75 }}>
                              {formatRupiah(menu.harga)}
                            </Typography>
                          </Paper>
                        </Grid>
                      ))}
                    </Grid>
                  )}
                </section>
              )}

              {/* TAB 5: RIWAYAT TRANSAKSI & STRUK */}
              {tabAktif === 5 && (
                <Stack spacing={2}>
                  <section className="ktn-kartu">
                    <div className="ktn-kartu-judul">
                      <div>
                        <h2>{`Ringkasan Pengeluaran · ${formatLabelBulan(ringkasanBulananQuery.data?.bulan || bulanRingkasanSah)}`}</h2>
                        <p>
                          {`Total pengeluaran: ${formatRupiah(ringkasanBulananQuery.data?.total_pengeluaran ?? 0)} (${ringkasanBulananQuery.data?.jumlah_transaksi ?? 0} transaksi)`}
                        </p>
                      </div>
                      <CustomOutlinedInput
                        size="small"
                        type="month"
                        value={bulanRingkasan}
                        onChange={(e) => setBulanRingkasan(e.target.value)}
                        inputProps={{ 'aria-label': 'Pilih bulan ringkasan' }}
                      />
                    </div>
                    {ringkasanBulananQuery.isError ? (
                      <Alert
                        severity="error"
                        action={(
                          <Button color="inherit" size="small" onClick={() => ringkasanBulananQuery.refetch()}>
                            Coba lagi
                          </Button>
                        )}
                      >
                        {pesanGalatKantin(ringkasanBulananQuery.error, 'Gagal memuat ringkasan pengeluaran bulanan.')}
                      </Alert>
                    ) : (
                      <Grid container spacing={1.5}>
                        <Grid size={{ xs: 6, sm: 3 }}>
                          <Paper variant="outlined" sx={{ p: 1.5 }}>
                            <Typography variant="caption" color="text.secondary">Jajan Kantin</Typography>
                            <Typography variant="h6" fontWeight={700}>
                              {formatRupiah(ringkasanBulananQuery.data?.total_kantin ?? 0)}
                            </Typography>
                          </Paper>
                        </Grid>
                        <Grid size={{ xs: 6, sm: 3 }}>
                          <Paper variant="outlined" sx={{ p: 1.5 }}>
                            <Typography variant="caption" color="text.secondary">Koperasi / ATK</Typography>
                            <Typography variant="h6" fontWeight={700}>
                              {formatRupiah(ringkasanBulananQuery.data?.total_koperasi ?? 0)}
                            </Typography>
                          </Paper>
                        </Grid>
                        <Grid size={{ xs: 6, sm: 3 }}>
                          <Paper variant="outlined" sx={{ p: 1.5 }}>
                            <Typography variant="caption" color="text.secondary">Kegiatan Sekolah</Typography>
                            <Typography variant="h6" fontWeight={700}>
                              {formatRupiah(ringkasanBulananQuery.data?.total_kegiatan ?? 0)}
                            </Typography>
                          </Paper>
                        </Grid>
                        <Grid size={{ xs: 6, sm: 3 }}>
                          <Paper variant="outlined" sx={{ p: 1.5 }}>
                            <Typography variant="caption" color="text.secondary">Total Isi Saldo</Typography>
                            <Typography variant="h6" fontWeight={700} color="primary.main">
                              {formatRupiah(ringkasanBulananQuery.data?.total_topup ?? 0)}
                            </Typography>
                          </Paper>
                        </Grid>
                      </Grid>
                    )}
                  </section>

                  <section className="ktn-kartu">
                  <div className="ktn-kartu-judul">
                    <div>
                      <h2>Riwayat Transaksi Dompet</h2>
                      <p>Klik transaksi untuk melihat rincian struk lengkap.</p>
                    </div>
                  </div>
                  <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap sx={{ mb: 2 }}>
                    {FILTER_JENIS.map((f) => (
                      <Chip
                        key={f.kode || 'semua'}
                        label={f.label}
                        clickable
                        color={filterJenis === f.kode ? 'primary' : 'default'}
                        variant={filterJenis === f.kode ? 'filled' : 'outlined'}
                        onClick={() => setFilterJenis(f.kode)}
                      />
                    ))}
                  </Stack>

                  {riwayatQuery.isLoading ? (
                    <Box sx={{ display: 'flex', justifyContent: 'center', py: 5 }}>
                      <CircularProgress />
                    </Box>
                  ) : riwayatQuery.isError ? (
                    <Alert
                      severity="error"
                      action={(
                        <Button color="inherit" size="small" onClick={() => riwayatQuery.refetch()}>
                          Coba lagi
                        </Button>
                      )}
                    >
                      {pesanGalatKantin(riwayatQuery.error, 'Gagal memuat riwayat transaksi.')}
                    </Alert>
                  ) : (riwayatQuery.data?.items || []).length === 0 ? (
                    <Typography variant="body2" color="text.secondary" align="center" sx={{ py: 4 }}>
                      Belum ada riwayat transaksi.
                    </Typography>
                  ) : (
                    <TableContainer>
                      <Table size="small">
                        <TableHead>
                          <TableRow>
                            <TableCell>Waktu</TableCell>
                            <TableCell>Jenis</TableCell>
                            <TableCell>Kantin / Keterangan</TableCell>
                            <TableCell align="right">Nominal</TableCell>
                            <TableCell align="center">Struk</TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {(riwayatQuery.data?.items || []).map((row) => {
                            const meta = metaJenisTransaksi(row.jenis_transaksi, row.tipe_mutasi);
                            return (
                              <TableRow key={row.id} hover>
                                <TableCell>{formatWaktu(row.dibuat_pada, timeZone)}</TableCell>
                                <TableCell>
                                  <Chip size="small" label={meta.label} color={meta.color} variant="outlined" />
                                </TableCell>
                                <TableCell>
                                  <Typography variant="body2" fontWeight={600}>
                                    {row.kantin?.nama_kantin || row.kode_transaksi}
                                  </Typography>
                                  {row.catatan && (
                                    <Typography variant="caption" color="text.secondary">
                                      {row.catatan}
                                    </Typography>
                                  )}
                                </TableCell>
                                <TableCell align="right">
                                  <Typography variant="body2" fontWeight={700}>
                                    {meta.tanda}
                                    {formatRupiah(row.nominal)}
                                  </Typography>
                                </TableCell>
                                <TableCell align="center">
                                  <Button size="small" variant="text" onClick={() => setTrxDipilihId(row.id)}>
                                    Detail
                                  </Button>
                                </TableCell>
                              </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>
                    </TableContainer>
                  )}
                  </section>
                </Stack>
              )}

              {/* TAB 6: KEAMANAN PIN */}
              {tabAktif === 6 && (
                <section className="ktn-kartu">
                  <div className="ktn-kartu-judul">
                    <div>
                      <h2>{dompet?.punya_pin ? 'Ubah PIN Transaksi' : 'Atur PIN Transaksi Pertama'}</h2>
                      <p>PIN 6 digit melindungi setiap transaksi jajan di kantin. Lupa PIN dapat direset melalui Admin Sekolah.</p>
                    </div>
                  </div>
                  <Box component="form" onSubmit={handleSimpanPin} sx={{ maxWidth: 420 }} noValidate>
                    {galatPin && (
                      <Alert severity="error" sx={{ mb: 2 }}>
                        {galatPin}
                      </Alert>
                    )}
                    {suksesPin && (
                      <Alert severity="success" sx={{ mb: 2 }}>
                        {suksesPin}
                      </Alert>
                    )}

                    {dompet?.punya_pin ? (
                      <>
                        <CustomFormLabel htmlFor="pin-lama" sx={{ mt: 0 }}>
                          PIN Lama (6 Digit)
                        </CustomFormLabel>
                        <CustomOutlinedInput
                          id="pin-lama"
                          type="password"
                          autoComplete="off"
                          value={pinLama}
                          onChange={(e) => setPinLama(e.target.value.replace(/\D/g, '').slice(0, BATAS_KANTIN.PIN_PANJANG))}
                          inputProps={{ inputMode: 'numeric', maxLength: BATAS_KANTIN.PIN_PANJANG }}
                          placeholder="••••••"
                          fullWidth
                        />
                      </>
                    ) : (
                      <>
                        <CustomFormLabel htmlFor="sandi-akun-pin" sx={{ mt: 0 }}>
                          Sandi Akun Murid (Verifikasi)
                        </CustomFormLabel>
                        <CustomOutlinedInput
                          id="sandi-akun-pin"
                          type="password"
                          value={sandiAkun}
                          onChange={(e) => setSandiAkun(e.target.value)}
                          placeholder="Masukkan sandi login akun"
                          fullWidth
                        />
                      </>
                    )}

                    <CustomFormLabel htmlFor="pin-baru">PIN Baru (6 Digit)</CustomFormLabel>
                    <CustomOutlinedInput
                      id="pin-baru"
                      type="password"
                      autoComplete="off"
                      value={pinBaru}
                      onChange={(e) => setPinBaru(e.target.value.replace(/\D/g, '').slice(0, BATAS_KANTIN.PIN_PANJANG))}
                      inputProps={{ inputMode: 'numeric', maxLength: BATAS_KANTIN.PIN_PANJANG }}
                      placeholder="••••••"
                      fullWidth
                    />

                    <CustomFormLabel htmlFor="pin-konfirmasi">Ulangi PIN Baru</CustomFormLabel>
                    <CustomOutlinedInput
                      id="pin-konfirmasi"
                      type="password"
                      autoComplete="off"
                      value={konfirmasiPin}
                      onChange={(e) => setKonfirmasiPin(e.target.value.replace(/\D/g, '').slice(0, BATAS_KANTIN.PIN_PANJANG))}
                      inputProps={{ inputMode: 'numeric', maxLength: BATAS_KANTIN.PIN_PANJANG }}
                      placeholder="••••••"
                      fullWidth
                    />

                    <Button
                      type="submit"
                      variant="contained"
                      disabled={ubahPinMutation.isPending}
                      sx={{ mt: 2.5 }}
                    >
                      {ubahPinMutation.isPending ? 'Menyimpan...' : 'Simpan PIN Transaksi'}
                    </Button>
                  </Box>
                </section>
              )}
            </Stack>
          )}
        </Box>
      </Bingkai>

      {/* Dialog Bukti Pembayaran Resmi (Siap Ditunjukkan ke Pedagang) */}
      <Dialog open={Boolean(buktiBayar)} onClose={() => setBuktiBayar(null)} maxWidth="xs" fullWidth aria-labelledby="judul-bukti-bayar-murid">
        <DialogTitle id="judul-bukti-bayar-murid">
          {buktiBayar?.sudahTercatat ? 'Pembayaran Sudah Tercatat' : 'Pembayaran Berhasil'}
        </DialogTitle>
        <DialogContent dividers>
          <Stack spacing={1.5} alignItems="center" textAlign="center">
            <Chip icon={<IconCheck size={16} />} label="LUNAS · EDUPAY KANTIN" color="success" />
            <Typography variant="h3" fontWeight={700} color="success.main">
              {formatRupiah(buktiBayar?.transaksi?.nominal ?? 0)}
            </Typography>
            <Typography variant="subtitle1" fontWeight={700}>
              {buktiBayar?.namaKantin}
            </Typography>
            <Paper variant="outlined" sx={{ p: 2, width: '100%', textAlign: 'left' }}>
              <Typography variant="body2">
                Pembeli: <strong>{buktiBayar?.siswa?.nama || murid?.nama || '-'}</strong>
              </Typography>
              <Typography variant="body2">
                Kode: <strong>{buktiBayar?.transaksi?.kode_transaksi || '-'}</strong>
              </Typography>
              <Typography variant="body2">
                Waktu: <strong>{formatWaktu(buktiBayar?.transaksi?.dibuat_pada, timeZone)}</strong>
              </Typography>
              <Typography variant="body2">
                Sisa Saldo: <strong>{formatRupiah(buktiBayar?.dompet?.saldo ?? 0)}</strong>
              </Typography>
              {buktiBayar?.transaksi?.catatan && (
                <Typography variant="body2">
                  Catatan: <strong>{buktiBayar.transaksi.catatan}</strong>
                </Typography>
              )}
            </Paper>
            <Typography variant="caption" color="text.secondary">
              Tunjukkan bukti ini ke pedagang. Notifikasi pembayaran masuk juga telah dikirim otomatis ke layar pedagang.
            </Typography>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button variant="contained" fullWidth onClick={() => setBuktiBayar(null)}>
            Selesai
          </Button>
        </DialogActions>
      </Dialog>

      <StrukTransaksiDialog
        buka={Boolean(trxDipilihId)}
        transaksi={detailTrxQuery.data}
        isLoading={detailTrxQuery.isLoading}
        timeZone={timeZone}
        onTutup={() => setTrxDipilihId(null)}
      />
    </PageContainer>
  );
};

export default EdupayMuridPage;
