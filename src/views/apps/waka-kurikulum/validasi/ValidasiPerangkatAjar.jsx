import { useState } from 'react';
import { Link as RouterLink, useNavigate, useParams } from 'react-router-dom';
import { Alert, Box, Button, Card, CardContent, Chip, CircularProgress, Stack, Typography } from '@mui/material';
import Grid from '@mui/material/Grid';
import { IconArrowLeft, IconCircleCheck, IconX } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import PageContainer from 'src/components/container/PageContainer';
import PdfViewer from 'src/components/perangkat-ajar/PdfViewer';
import { useSemesterTerpilih } from 'src/components/perangkat-ajar/useSemesterTerpilih';
import {
  isIdAngka,
  labelPenugasan,
  PESAN_SEMESTER_ARSIP,
  pesanGalat,
  STATUS_CONFIG,
  STATUS_PERANGKAT,
  WAKA_API,
} from 'src/components/perangkat-ajar/perangkatAjarConfig';
import FormValidasi, { InfoDokumen } from 'src/apps/waka-kurikulum/validasi/FormValidasi';
import { kabarkanValidasiSelesai, urlDetailGuru } from 'src/apps/waka-kurikulum/validasi/kanalValidasi';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import axiosInstance from 'src/utils/axiosInstance';

// Tinggi area PDF: layar penuh dikurangi header aplikasi dan judul halaman.
const TINGGI_PDF = { xs: '70vh', lg: 'calc(100vh - 210px)' };

const cariDokumen = (detail, dokumenId) => {
  for (const penugasan of detail?.penugasan || []) {
    const dokumen = penugasan.dokumen?.find((d) => d.id === dokumenId);
    if (dokumen) return { penugasan, dokumen };
  }
  return null;
};

// Halaman validasi satu dokumen perangkat ajar, dibuka di tab baru dari detail guru / dashboard Waka.
const ValidasiPerangkatAjar = () => {
  const { guruId, dokumenId } = useParams();
  const navigate = useNavigate();
  const timezone = useSchoolTimezone();
  const [selesai, setSelesai] = useState('');
  const { semesterId, isArsip, isLoading: isSemesterLoading } = useSemesterTerpilih(WAKA_API);
  const idValid = isIdAngka(guruId);
  const kembali = urlDetailGuru(guruId, semesterId);

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['waka-perangkat-guru-detail', guruId, semesterId],
    queryFn: async () => {
      const res = await axiosInstance.get(`${WAKA_API}/perangkat-ajar/guru/${guruId}`, { params: { semester_ajaran_id: semesterId } });
      return res.data?.data || null;
    },
    enabled: idValid && Boolean(semesterId),
    refetchOnWindowFocus: false,
  });

  const temuan = cariDokumen(data, dokumenId);
  const dokumen = temuan?.dokumen;
  const menunggu = dokumen?.status === STATUS_PERANGKAT.MENUNGGU_VALIDASI;
  // Pratinjau hanya untuk dokumen yang sedang divalidasi atau sudah disetujui.
  const tampilkanPdf = Boolean(dokumen?.id && dokumen?.versi_terakhir) && (menunggu || selesai || dokumen.status === STATUS_PERANGKAT.DISETUJUI);

  const handleSukses = (msg) => {
    setSelesai(msg);
    kabarkanValidasiSelesai(msg);
  };

  // Tab ini dibuka lewat window.open, jadi biasanya bisa ditutup oleh skrip. Bila tidak (mis. dibuka
  // manual dari bilah alamat), kembali ke detail guru.
  const tutupTab = () => {
    window.close();
    setTimeout(() => navigate(kembali), 300);
  };

  const memuat = isSemesterLoading || (idValid && isLoading);
  const judul = dokumen ? `Validasi ${dokumen.jenis?.label || 'Dokumen'}` : 'Validasi Perangkat Ajar';

  const renderPanel = () => {
    if (selesai) {
      return (
        <Stack spacing={2}>
          <Alert severity="success" icon={<IconCircleCheck size={22} />}>{selesai}</Alert>
          <Typography variant="body2" color="text.secondary">
            {/* Di mode demo halaman ini dibuka di tab yang sama. */}
            {import.meta.env.VITE_DEMO === '1'
              ? 'Halaman detail guru sudah diperbarui.'
              : 'Halaman detail guru di tab sebelumnya sudah diperbarui otomatis.'}
          </Typography>
          <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap' }}>
            <Button variant="contained" startIcon={<IconX size={18} />} onClick={tutupTab}>Tutup tab ini</Button>
            <Button component={RouterLink} to={kembali} startIcon={<IconArrowLeft size={18} />}>Ke detail guru</Button>
          </Stack>
        </Stack>
      );
    }
    if (isArsip) {
      return (
        <Stack spacing={2}>
          <InfoDokumen dokumen={dokumen} timezone={timezone} />
          <Alert severity="info">{PESAN_SEMESTER_ARSIP}</Alert>
        </Stack>
      );
    }
    if (!menunggu) {
      return (
        <Stack spacing={2}>
          <InfoDokumen dokumen={dokumen} timezone={timezone} />
          <Alert severity="info">
            Dokumen ini sudah tidak menunggu validasi (status: <strong>{STATUS_CONFIG[dokumen.status]?.label || dokumen.status}</strong>).
          </Alert>
          <Button component={RouterLink} to={kembali} startIcon={<IconArrowLeft size={18} />} sx={{ alignSelf: 'flex-start' }}>
            Ke detail guru
          </Button>
        </Stack>
      );
    }
    return <FormValidasi key={dokumen.id} dokumen={dokumen} timezone={timezone} onSuccess={handleSukses} onBatal={tutupTab} />;
  };

  return (
    <PageContainer title={`${judul} | Waka Kurikulum`} description="Validasi perangkat ajar guru">
      <Box sx={{ mb: 2, display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
        <Button component={RouterLink} to={kembali} startIcon={<IconArrowLeft size={18} />} sx={{ flexShrink: 0 }}>
          Detail guru
        </Button>
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography variant="h5" noWrap>{judul}</Typography>
          {temuan && (
            <Typography variant="body2" color="text.secondary" noWrap>
              {data?.guru?.nama} · {labelPenugasan(temuan.penugasan)}
            </Typography>
          )}
        </Box>
        {dokumen && (
          <Chip
            label={STATUS_CONFIG[dokumen.status]?.label || dokumen.status}
            color={STATUS_CONFIG[dokumen.status]?.color || 'default'}
            variant="outlined"
          />
        )}
      </Box>

      {memuat ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 10 }}>
          <CircularProgress />
        </Box>
      ) : !idValid ? (
        <Alert severity="error">Alamat halaman tidak valid.</Alert>
      ) : isError ? (
        <Alert severity="error">{pesanGalat(error, 'Data dokumen gagal dimuat.')}</Alert>
      ) : !dokumen ? (
        <Alert severity="warning">Dokumen tidak ditemukan pada semester ini.</Alert>
      ) : (
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, lg: 8, xl: 9 }}>
            <Card variant="outlined" sx={{ height: TINGGI_PDF, minHeight: 480, overflow: 'hidden', p: 0 }}>
              {tampilkanPdf ? (
                <PdfViewer fileUrl={`${WAKA_API}/perangkat-ajar/dokumen/${dokumen.id}/file`} judul={judul} tampilan="page=1&view=FitH&navpanes=0" />
              ) : (
                <Box sx={{ height: '100%', display: 'grid', placeItems: 'center', p: 3, bgcolor: 'grey.100' }}>
                  <Typography color="text.secondary" align="center">
                    Pratinjau hanya tersedia untuk dokumen yang menunggu validasi atau sudah disetujui.
                  </Typography>
                </Box>
              )}
            </Card>
          </Grid>
          <Grid size={{ xs: 12, lg: 4, xl: 3 }}>
            <Card variant="outlined" sx={{ position: { lg: 'sticky' }, top: { lg: 88 }, maxHeight: { lg: TINGGI_PDF.lg }, overflowY: 'auto' }}>
              <CardContent sx={{ p: 3 }}>{renderPanel()}</CardContent>
            </Card>
          </Grid>
        </Grid>
      )}
    </PageContainer>
  );
};

export default ValidasiPerangkatAjar;
