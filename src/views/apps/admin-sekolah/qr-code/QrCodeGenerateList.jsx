import Grid from "@mui/material/Grid";
import { useState } from 'react';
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
  BATAS_WAKTU_UNDUH_PNG_MS,
  BATAS_WAKTU_UNDUH_ZIP_MS,
  bacaGalatKartuPelajar,
  namaBerkasPngMurid,
  namaBerkasZipKelas,
  tentukanSasaranUnduhPratinjau,
} from 'src/apps/admin-sekolah/qr-code/kartuPelajar';
import PageContainer from 'src/components/container/PageContainer';
import ParentCard from 'src/components/shared/ParentCard';

const LARIK_KOSONG = Object.freeze([]);

const QrCodeGenerateList = () => {
  const [selectedKelas, setSelectedKelas] = useState('');
  const [selectedSiswa, setSelectedSiswa] = useState('');
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(5);
  const [previewData, setPreviewData] = useState(null);
  const [previewTarget, setPreviewTarget] = useState(null);
  const [sedangUnduhKelas, setSedangUnduhKelas] = useState(false);
  const [sedangUnduhSiswa, setSedangUnduhSiswa] = useState(false);
  const [error, setError] = useState('');

  // Fetch kelas
  const {
    data: kelasOptions = LARIK_KOSONG,
    isLoading: loadingKelas,
    isError: isErrorKelas,
    error: errorKelas,
  } = useQuery({
    queryKey: ['kelasOptions'],
    queryFn: async () => {
      const response = await axiosInstance.get('/api/v1/admin-sekolah/dropdown/kelas');
      return response.data.data;
    },
  });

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
      setPreviewTarget({ id: variables.siswaId, nama: variables.nama });
      setPreviewData(data);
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

  const closePreview = () => {
    if (sedangUnduhSiswa) return;
    setPreviewData(null);
    setPreviewTarget(null);
  };

  // Handle download kartu pelajar seluruh kelas (ZIP)
  const handleDownloadKelas = async () => {
    if (sedangUnduhKelas) return;
    if (!selectedKelas) {
      setError('Pilih kelas terlebih dahulu.');
      return;
    }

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

      const namaBerkas = namaBerkasZipKelas(selectedKelas, kelasOptions);
      picuUnduhBlob(new Blob([response.data], { type: 'application/zip' }), namaBerkas);
    } catch (err) {
      const info = await bacaGalatKartuPelajar(err, 'kelas');
      if (!info.dibatalkan) setError(info.pesan);
    } finally {
      setSedangUnduhKelas(false);
    }
  };

  // Handle download kartu pelajar satuan (PNG) dari dialog pratinjau
  const handleDownloadSiswa = async () => {
    if (sedangUnduhSiswa) return;
    const sasaran = tentukanSasaranUnduhPratinjau({
      previewTarget,
      selectedSiswa,
      daftarSiswa: siswa,
    });
    if (!sasaran) {
      setError('Pilih murid terlebih dahulu.');
      return;
    }

    setError('');
    setSedangUnduhSiswa(true);
    try {
      const response = await axiosInstance.get(
        `/api/v1/admin-sekolah/kartu-pelajar/download/siswa/${sasaran.id}`,
        {
          responseType: 'blob',
          timeout: BATAS_WAKTU_UNDUH_PNG_MS,
        }
      );

      const namaBerkas = namaBerkasPngMurid(sasaran.nama);
      picuUnduhBlob(new Blob([response.data], { type: 'image/png' }), namaBerkas);
    } catch (err) {
      const info = await bacaGalatKartuPelajar(err, 'siswa');
      if (!info.dibatalkan) setError(info.pesan);
    } finally {
      setSedangUnduhSiswa(false);
    }
  };

  return (
    <PageContainer title="Generate QR-Code" description="Generate QR-Code">
      <ParentCard title="Generate QR-Code Siswa">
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
            <CustomFormLabel sx={{ mt: 1.85 }}>Nama Siswa</CustomFormLabel>
            <CustomSelect
                name="id"
                value={selectedSiswa}
                onChange={handleChange}
                displayEmpty
                disabled={loadingSiswa || !selectedKelas}
                fullWidth
                inputProps={{ "aria-label": "Pilih Siswa" }}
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
                Pilih Siswa
                </MenuItem>
                {siswa.map((s) => (
                <MenuItem key={`siswa-${s.id}`} value={s.id}>
                    {s.User.name}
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
        <Dialog open={!!previewData} onClose={closePreview} maxWidth="sm" fullWidth>
          <DialogContent>
            {previewData?.card_url ? (
              <img
                src={previewData.card_url}
                alt="Preview QR Code"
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
