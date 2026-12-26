import Grid from "@mui/material/Grid";
import { useRef, useState } from 'react';
import {
  Box,
  MenuItem,
  Dialog,
  DialogContent,
  DialogActions,
  Button,
  CircularProgress,
} from '@mui/material';
import { Download as DownloadIcon } from '@mui/icons-material';
import { useQuery, useMutation } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import { picuUnduhBlob } from 'src/utils/unduhBerkas';
import CustomFormLabel from 'src/components/forms/theme-elements/CustomFormLabel';
import CustomSelect from 'src/components/forms/theme-elements/CustomSelect';
import AlertOtomatis from 'src/components/alerts/AlertOtomatis';
import QrCodeGenerate from 'src/apps/admin-sekolah/qr-code/QrCodeGenerate';
import {
  BATAS_WAKTU_UNDUH_ZIP_MS,
  bacaGalatKartuPelajar,
  buatPermintaanUnduhKartuMurid,
  namaBerkasZipKelas,
  teksBarisKartu,
} from 'src/apps/admin-sekolah/qr-code/kartuPelajar';
import PageContainer from 'src/components/container/PageContainer';
import ParentCard from 'src/components/shared/ParentCard';
import { opsiKelasDropdown } from 'src/apps/admin-sekolah/opsiDropdown';
import { rekamSesi } from 'src/utils/cacheSesi';

const LARIK_KOSONG = Object.freeze([]);

const QrCodeGenerateList = () => {
  const [selectedKelas, setSelectedKelas] = useState('');
  const [selectedSiswa, setSelectedSiswa] = useState('');
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  // Satu objek pratinjau: murid sasaran, data kartu, dan galat unduh satuan (C-M3: tampil di dalam dialog).
  const [pratinjau, setPratinjau] = useState(null);
  const [dialogPratinjauTerbuka, setDialogPratinjauTerbuka] = useState(false);
  const [sedangUnduhKelas, setSedangUnduhKelas] = useState(false);
  const [sedangUnduhSiswa, setSedangUnduhSiswa] = useState(false);
  const kunciUnduhKelasRef = useRef(false);
  const kunciUnduhSiswaRef = useRef(false);
  const [error, setError] = useState('');

  // Fetch kelas
  const {
    data: kelasOptions = LARIK_KOSONG,
    isLoading: loadingKelas,
    isError: isErrorKelas,
    error: errorKelas,
  } = useQuery(opsiKelasDropdown(axiosInstance));

  // Fetch siswa
  const {
    data: siswa = LARIK_KOSONG,
    isLoading: loadingSiswa,
    isError: isErrorSiswa,
    error: errorSiswa,
  } = useQuery({
    queryKey: ['siswaOptions', selectedKelas],
    queryFn: async () => {
      if (!selectedKelas) return [];
      const response = await axiosInstance.get(`/api/v2/admin-sekolah/siswa?kelas_id=${selectedKelas}`);
      return response.data.data;
    },
    enabled: !!selectedKelas,
  });

  // Handle dropdown changes
  const handleChange = (event) => {
    const { name, value } = event.target;
    if (name === 'kelas_id') {
      setSelectedKelas(value);
      setSelectedSiswa('');
      setPage(0);
      setError('');
    } else if (name === 'id') {
      setSelectedSiswa(value);
      setPage(0);
      setError('');
    }
  };

  // Preview QR Code
  const { mutate: previewQrCode, isPending: sedangMuatPreview } = useMutation({
    mutationFn: async ({ siswaId }) => {
      const response = await axiosInstance.get(`/api/v1/admin-sekolah/generate-qr/preview/${siswaId}`);
      return response.data;
    },
    onSuccess: (data, variables) => {
      setError('');
      setPratinjau({ target: { id: variables.siswaId, nama: variables.nama }, data, galatUnduh: '' });
      setDialogPratinjauTerbuka(true);
    },
    onError: async (err) => {
      const info = await bacaGalatKartuPelajar(err, 'preview');
      if (!info.dibatalkan) setError(info.pesan);
    },
  });

  const handlePreview = (siswaId) => {
    if (sedangMuatPreview) return;
    const baris = siswa.find((s) => s.id === siswaId);
    previewQrCode({
      siswaId,
      nama: baris?.User?.name || '',
    });
  };

  // Isi pratinjau dipertahankan sampai dialog selesai memudar; dibuang saat transisi keluar selesai.
  const closePreview = () => {
    if (kunciUnduhSiswaRef.current || sedangUnduhSiswa) return;
    setDialogPratinjauTerbuka(false);
  };

  // Handle download kartu pelajar seluruh kelas (ZIP)
  const handleDownloadKelas = async () => {
    if (kunciUnduhKelasRef.current || sedangUnduhKelas) return;
    if (!selectedKelas) {
      setError('Pilih kelas terlebih dahulu.');
      return;
    }

    kunciUnduhKelasRef.current = true;
    // Sesi dicatat saat unduhan dimulai: berkas tidak dibuka dan galat tidak ditampilkan bila sesi berakhir selama GET.
    const sesiMasihSah = rekamSesi();
    setError('');
    setSedangUnduhKelas(true);
    try {
      const response = await axiosInstance.get(
        `/api/v1/admin-sekolah/kartu-pelajar/download/kelas/${selectedKelas}`,
        {
          responseType: 'blob',
          timeout: BATAS_WAKTU_UNDUH_ZIP_MS,
        }
      );

      if (!sesiMasihSah()) return;
      const namaBerkas = namaBerkasZipKelas(selectedKelas, kelasOptions);
      picuUnduhBlob(new Blob([response.data], { type: 'application/zip' }), namaBerkas);
    } catch (err) {
      const info = await bacaGalatKartuPelajar(err, 'kelas');
      if (!info.dibatalkan && sesiMasihSah()) setError(info.pesan);
    } finally {
      kunciUnduhKelasRef.current = false;
      setSedangUnduhKelas(false);
    }
  };

  // Handle download kartu pelajar satuan (PNG) dari dialog pratinjau
  const handleDownloadSiswa = async () => {
    if (kunciUnduhSiswaRef.current || sedangUnduhSiswa) return;
    const permintaan = buatPermintaanUnduhKartuMurid(pratinjau);
    if (!permintaan) {
      setPratinjau((prev) => (prev ? { ...prev, galatUnduh: 'Murid untuk kartu ini tidak diketahui. Tutup lalu buka ulang pratinjau.' } : prev));
      return;
    }

    kunciUnduhSiswaRef.current = true;
    const sesiMasihSah = rekamSesi();
    setPratinjau((prev) => (prev ? { ...prev, galatUnduh: '' } : prev));
    setSedangUnduhSiswa(true);
    try {
      const response = await axiosInstance.get(permintaan.url, permintaan.opsi);
      if (!sesiMasihSah()) return;
      picuUnduhBlob(new Blob([response.data], { type: 'image/png' }), permintaan.namaBerkas);
    } catch (err) {
      const info = await bacaGalatKartuPelajar(err, 'siswa');
      if (!info.dibatalkan && sesiMasihSah()) {
        setPratinjau((prev) => (prev ? { ...prev, galatUnduh: info.pesan } : prev));
      }
    } finally {
      kunciUnduhSiswaRef.current = false;
      setSedangUnduhSiswa(false);
    }
  };

  return (
    <PageContainer title="Generate QR-Code" description="Generate QR-Code">
      <ParentCard title="Generate QR-Code Murid">
        {error && (
          <AlertOtomatis
            severity="error"
            durasi={0}
            tombolTutup
            onTutup={() => setError('')}
            sx={{ mb: 2 }}
          >
            {error}
          </AlertOtomatis>
        )}
        <Box sx={{ mb: 4, mt: error ? 0 : -6 }}>
          <Grid container spacing={2} alignItems="center">
          <Grid size={{ xs: 12, sm: 5 }}>
          <CustomFormLabel sx={{ mt: 1.85 }}>Kelas</CustomFormLabel>
            <CustomSelect
                name="kelas_id"
                value={selectedKelas}
                onChange={handleChange}
                displayEmpty
                disabled={loadingKelas}
                fullWidth
                inputProps={{ "aria-label": "Pilih Kelas" }}
                MenuProps={{
                anchorOrigin: {
                    vertical: "bottom",
                    horizontal: "left",
                },
                transformOrigin: {
                    vertical: "top",
                    horizontal: "left",
                },
                PaperProps: {
                    style: {
                    maxHeight: 300,
                    overflowY: 'auto',
                    },
                },
                }}
            >
                <MenuItem value="" disabled>
                Pilih Kelas
                </MenuItem>
                {kelasOptions.map((kelas) => (
                <MenuItem key={`kelas-${kelas.id}`} value={kelas.id}>
                    {kelas.nama_kelas}
                </MenuItem>
                ))}
            </CustomSelect>
            </Grid>
            <Grid size={{ xs: 12, sm: 5 }}>
            <CustomFormLabel sx={{ mt: 1.85 }}>Nama Murid</CustomFormLabel>
            <CustomSelect
                name="id"
                value={selectedSiswa}
                onChange={handleChange}
                displayEmpty
                disabled={loadingSiswa || !selectedKelas}
                fullWidth
                inputProps={{ "aria-label": "Pilih Murid" }}
                MenuProps={{
                anchorOrigin: {
                    vertical: "bottom",
                    horizontal: "left",
                },
                transformOrigin: {
                    vertical: "top",
                    horizontal: "left",
                },
                PaperProps: {
                    style: {
                    maxHeight: 300,
                    overflowY: 'auto',
                    },
                },
                }}
            >
                <MenuItem value="" disabled>
                Pilih Murid
                </MenuItem>
                {siswa.map((s) => (
                <MenuItem key={`siswa-${s.id}`} value={s.id}>
                    {teksBarisKartu(s).nama}
                </MenuItem>
                ))}
            </CustomSelect>
            </Grid>

            <Grid size={{ xs: 12, sm: 2 }} sx={{ mt: 5 }}>
              {!selectedSiswa && (
                <Button
                  variant="outlined"
                  startIcon={<DownloadIcon />}
                  onClick={handleDownloadKelas}
                  disabled={!selectedKelas || sedangUnduhKelas}
                >
                  {sedangUnduhKelas ? 'Mengunduh...' : 'Download'}
                </Button>
              )}
            </Grid>
          </Grid>
        </Box>
        <QrCodeGenerate
          siswa={selectedSiswa ? siswa.filter((s) => s.id === selectedSiswa) : siswa}
          page={page}
          rowsPerPage={rowsPerPage}
          handleChangePage={(e, newPage) => setPage(newPage)}
          handleChangeRowsPerPage={(e) => setRowsPerPage(parseInt(e.target.value, 10))}
          handlePreview={handlePreview}
          isLoading={loadingKelas || loadingSiswa}
          isError={isErrorKelas || isErrorSiswa}
          errorMessage={errorKelas?.response?.data?.msg || errorSiswa?.response?.data?.msg || ''}
        />
        <Dialog
          open={dialogPratinjauTerbuka && Boolean(pratinjau)}
          onClose={closePreview}
          maxWidth="sm"
          fullWidth
          aria-label={pratinjau?.target?.nama ? `Pratinjau kartu pelajar ${pratinjau.target.nama}` : 'Pratinjau kartu pelajar'}
          slotProps={{ transition: { onExited: () => setPratinjau(null) } }}
        >
          <DialogContent>
            {pratinjau?.galatUnduh ? (
              <AlertOtomatis
                severity="error"
                durasi={0}
                tombolTutup
                onTutup={() => setPratinjau((prev) => (prev ? { ...prev, galatUnduh: '' } : prev))}
                sx={{ mb: 2 }}
              >
                {pratinjau.galatUnduh}
              </AlertOtomatis>
            ) : null}
            {pratinjau?.data?.card_url ? (
              <img
                src={pratinjau.data.card_url}
                alt={pratinjau?.target?.nama ? `Kartu pelajar ${pratinjau.target.nama}` : 'Pratinjau kartu pelajar'}
                style={{ width: '100%', borderRadius: '8px' }}
              />
            ) : (
              <CircularProgress />
            )}
          </DialogContent>
          <DialogActions>
            <Button onClick={closePreview} variant="outlined" color="secondary" disabled={sedangUnduhSiswa}>
              Tutup
            </Button>
            <Button
              onClick={handleDownloadSiswa}
              variant="contained"
              color="primary"
              disabled={sedangUnduhSiswa}
            >
              {sedangUnduhSiswa ? 'Mengunduh...' : 'Download Kartu'}
            </Button>
          </DialogActions>
        </Dialog>
      </ParentCard>
    </PageContainer>
  );
};

export default QrCodeGenerateList;
