// PMB (K6, paket DK-A): ringkasan periode PMB yang sedang berlaku. Satu panggilan.
import { useQuery } from '@tanstack/react-query';
import {
  Box, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography,
} from '@mui/material';
import PageContainer from 'src/components/container/PageContainer';
import axiosInstance from 'src/utils/axiosInstance';
import {
  OPSI_KUERI, ambilPmb, kunciPmb, pesanGalatKueri,
} from 'src/apps/kepala-sekolah/apiKepalaSekolah';
import { namaGelombang, namaPeriode, susunPmb } from 'src/apps/kepala-sekolah/aturanKepalaSekolah';
import { useArahkanBilaTerlarang, usePenggunaKepsek } from 'src/apps/kepala-sekolah/usePenggunaKepsek';
import KartuDashboard from 'src/apps/kepala-sekolah/komponen/KartuDashboard';

export const PESAN_PMB_KOSONG = 'Tidak ada periode PMB yang sedang berlaku';

const Angka = ({ nilai, label }) => (
  <Box sx={{ minWidth: 0 }}>
    <Typography variant="h4" fontWeight={700}>{nilai ?? '-'}</Typography>
    <Typography variant="body2">{label}</Typography>
  </Box>
);

const Deret = ({ children }) => (
  <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', sm: 'repeat(3, minmax(0, 1fr))' } }}>
    {children}
  </Box>
);

export const PmbPage = () => {
  const { userId } = usePenggunaKepsek();
  const pmb = useQuery({
    queryKey: kunciPmb(userId),
    queryFn: ({ signal }) => ambilPmb(axiosInstance, signal),
    enabled: Boolean(userId),
    ...OPSI_KUERI,
  });
  useArahkanBilaTerlarang(pmb.error);
  const isi = pmb.data ? susunPmb(pmb.data) : null;

  return (
    <PageContainer title="PMB" description="Ringkasan penerimaan murid baru">
      <Box component="header" sx={{ mb: 2.5 }}>
        <Typography component="h1" variant="h4" fontWeight={700}>PMB</Typography>
        <Typography variant="body2" color="text.secondary">Penerimaan murid baru pada periode yang sedang berlaku</Typography>
      </Box>

      <KartuDashboard
        judul={isi?.aktif ? namaPeriode(isi.periode) : 'Periode PMB'}
        meta={pmb.data?.meta}
        memuat={pmb.isLoading}
        galat={pesanGalatKueri(pmb)}
        onUlang={() => pmb.refetch()}
        hasilTersimpan={Boolean(pmb.data)}
        tinggiMuat={160}
      >
        {isi && !isi.aktif && <Typography variant="body1">{PESAN_PMB_KOSONG}</Typography>}
        {isi?.aktif && (
          <Box sx={{ display: 'grid', gap: 3 }}>
            <Box component="section" aria-labelledby="pmb-pendaftar">
              <Typography id="pmb-pendaftar" component="h3" variant="subtitle2" fontWeight={600} sx={{ mb: 1 }}>Pendaftar</Typography>
              <Deret>
                <Angka nilai={isi.total} label="Total pendaftar" />
                <Angka nilai={isi.menunggu} label="Menunggu verifikasi" />
                <Angka nilai={isi.diterima} label="Diterima" />
              </Deret>
            </Box>
            <Box component="section" aria-labelledby="pmb-berkas">
              <Typography id="pmb-berkas" component="h3" variant="subtitle2" fontWeight={600} sx={{ mb: 1 }}>Kelengkapan berkas</Typography>
              <Deret>
                {isi.berkas.map((b) => <Angka key={b.kunci} nilai={b.nilai} label={b.label} />)}
              </Deret>
            </Box>
            <Box component="section" aria-labelledby="pmb-gelombang">
              <Typography id="pmb-gelombang" component="h3" variant="subtitle2" fontWeight={600} sx={{ mb: 1 }}>Per gelombang</Typography>
              {isi.gelombang.length === 0 ? (
                <Typography variant="body2">Belum ada gelombang pada periode ini.</Typography>
              ) : (
                <TableContainer sx={{ overflowX: 'hidden' }}>
                  <Table size="small" sx={{ tableLayout: 'fixed' }} aria-label="Pendaftar per gelombang">
                    <TableHead>
                      <TableRow>
                        <TableCell sx={{ fontWeight: 600 }}>Gelombang</TableCell>
                        <TableCell align="right" sx={{ fontWeight: 600 }}>Pendaftar</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {isi.gelombang.map((g, urut) => (
                        <TableRow key={g?.id ?? urut}>
                          <TableCell sx={{ overflowWrap: 'anywhere' }}>{namaGelombang(g, urut)}</TableCell>
                          <TableCell align="right">{Number.isFinite(g?.total_pendaftar) ? g.total_pendaftar : '-'}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              )}
            </Box>
          </Box>
        )}
      </KartuDashboard>
    </PageContainer>
  );
};

export default PmbPage;
