// Bantuan dan Sumber Data (K8, paket DK-A): halaman statis. Penjelasan `cara_hitung` dari server diambil dari jawaban
// yang SUDAH ada di cache; halaman ini tidak memanggil server.
import { useQueryClient } from '@tanstack/react-query';
import { Box, Typography } from '@mui/material';
import PageContainer from 'src/components/container/PageContainer';
import { kunciKepsek } from 'src/apps/kepala-sekolah/apiKepalaSekolah';
import {
  TIDAK_DITAMPILKAN, definisiBantuan, kumpulCaraHitung,
} from 'src/apps/kepala-sekolah/aturanKepalaSekolah';
import { usePenggunaKepsek } from 'src/apps/kepala-sekolah/usePenggunaKepsek';
import { GAYA_KARTU } from 'src/apps/kepala-sekolah/komponen/gaya';

const BELUM_DIMUAT = 'Belum dimuat. Buka layar terkait agar penjelasan dari server tampil di sini.';

const Bagian = ({ id, judul, children }) => (
  <Box component="section" aria-labelledby={id} sx={{ ...GAYA_KARTU }}>
    <Typography id={id} component="h2" variant="subtitle1" fontWeight={600} sx={{ mb: 1.5 }}>{judul}</Typography>
    {children}
  </Box>
);

export const BantuanPage = () => {
  const { userId, jabatanKecil } = usePenggunaKepsek();
  const queryClient = useQueryClient();
  // Membaca cache tanpa memicu pengambilan data.
  const topik = kumpulCaraHitung(userId ? queryClient.getQueriesData({ queryKey: kunciKepsek(userId) }) : []);

  return (
    <PageContainer title="Bantuan dan Sumber Data" description={`Arti angka dan asal data dashboard ${jabatanKecil}`}>
      <Box component="header" sx={{ mb: 2.5 }}>
        <Typography component="h1" variant="h4" fontWeight={700}>Bantuan dan Sumber Data</Typography>
        <Typography variant="body2" color="text.secondary">Arti setiap angka dan asal datanya</Typography>
      </Box>

      <Box sx={{ display: 'grid', gap: 2 }}>
        <Bagian id="bantuan-angka" judul="Arti setiap angka">
          <Box component="dl" sx={{ m: 0, display: 'grid', gap: 2 }}>
            {topik.map((t) => (
              <Box key={t.kunci}>
                <Typography component="dt" variant="subtitle2" fontWeight={600}>{t.judul}</Typography>
                <Typography component="dd" variant="body2" sx={{ m: 0 }}>{t.cara ?? BELUM_DIMUAT}</Typography>
                {t.sumber && (
                  <Typography component="dd" variant="caption" color="text.secondary" sx={{ m: 0, display: 'block' }}>
                    {`Sumber: ${t.sumber}`}
                  </Typography>
                )}
              </Box>
            ))}
          </Box>
        </Bagian>

        <Bagian id="bantuan-definisi" judul="Definisi singkat">
          <Box component="dl" sx={{ m: 0, display: 'grid', gap: 2 }}>
            {definisiBantuan(jabatanKecil).map((d) => (
              <Box key={d.kunci}>
                <Typography component="dt" variant="subtitle2" fontWeight={600}>{d.judul}</Typography>
                <Typography component="dd" variant="body2" sx={{ m: 0 }}>{d.isi}</Typography>
              </Box>
            ))}
          </Box>
        </Bagian>

        <Bagian id="bantuan-tidak" judul="Yang sengaja tidak ditampilkan">
          <Box component="ul" sx={{ m: 0, pl: 2.5, display: 'grid', gap: 1 }}>
            {TIDAK_DITAMPILKAN.map((teks) => <Typography key={teks} component="li" variant="body2">{teks}</Typography>)}
          </Box>
        </Bagian>
      </Box>
    </PageContainer>
  );
};

export default BantuanPage;
