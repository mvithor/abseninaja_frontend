import PropTypes from 'prop-types';
import { useParams } from 'react-router-dom';
import { Box, Button, Typography } from '@mui/material';
import Grid from '@mui/material/Grid';
import { IconExternalLink, IconTrophy } from '@tabler/icons-react';
import PageContainer from 'src/components/container/PageContainer';
import AvatarInisial from 'src/components/dashboard-guru-bk/AvatarInisial';
import { lavender, ORANYE_TUA, ubinIkon } from 'src/components/glass/gayaDasbor';
import { ada, formatTanggal } from 'src/components/wali-mobile/mobileConfig';
import { useSesiMobile } from 'src/components/wali-mobile/sesiMobile';
import { usePrestasiDetail } from 'src/components/wali-mobile/useMobileWali';
import { ChipStatus, JudulHalaman, KartuSesiPantau, KartuWali, KeadaanPantau } from 'src/apps/wali/pantau/komponen';
import { URL_WALI } from 'src/apps/wali/navWali';

const JARAK = { xs: 2, lg: 2.5 };

const Baris = ({ label, children }) =>
  ada(children) ? (
    <Box sx={(theme) => ({ display: 'flex', gap: 2, py: 1.1, borderBottom: '1px solid', borderColor: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(110,122,170,0.12)', '&:last-of-type': { borderBottom: 0 } })}>
      <Typography sx={{ width: 140, flexShrink: 0, fontSize: 14, color: 'text.secondary' }}>{label}</Typography>
      <Typography sx={{ fontSize: 15, fontWeight: 600, minWidth: 0 }}>{children}</Typography>
    </Box>
  ) : null;
Baris.propTypes = { label: PropTypes.node, children: PropTypes.node };

const PrestasiDetailWali = () => {
  const { id } = useParams();
  const { status, pesan } = useSesiMobile();
  const q = usePrestasiDetail(id);
  return (
    <PageContainer title="Detail Prestasi · Orang Tua / Wali" description="Detail prestasi anak">
      <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: JARAK }}>
        {status !== 'aktif' ? (
          <>
            <JudulHalaman judul="Detail prestasi" kembali={`${URL_WALI}/prestasi`} />
            <KartuSesiPantau sesi={status} pesan={pesan} />
          </>
        ) : (
          <KeadaanPantau query={q} tinggi={360} bingkai>
            {({ data: p }) => (
              <>
                <JudulHalaman kembali={`${URL_WALI}/prestasi`} judul={p.nama_prestasi} sub={[p.penyelenggara, formatTanggal(p.tanggal_pencapaian, { panjang: true })].filter(ada).join(' · ')} />
                <Grid container spacing={JARAK}>
                  <Grid size={{ xs: 12, lg: 8 }} sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: JARAK, alignContent: 'start' }}>
                    <KartuWali tunda={60}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1.5 }}>
                        <Box aria-hidden sx={(theme) => ubinIkon(theme, ORANYE_TUA, 56)}>
                          <IconTrophy size={28} />
                        </Box>
                        <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap' }}>
                          {ada(p.peringkat) && <ChipStatus besar nada="peringatan">{p.peringkat}</ChipStatus>}
                          {ada(p.tingkat) && <ChipStatus besar nada="primer">Tingkat {p.tingkat}</ChipStatus>}
                        </Box>
                      </Box>
                      <Baris label="Kategori">{p.kategori_sifat === 'AKADEMIK' ? 'Akademik' : 'Non-akademik'}</Baris>
                      <Baris label="Bidang">{p.kategori_bidang}</Baris>
                      <Baris label="Peserta">{p.jenis_peserta === 'KELOMPOK' ? 'Kelompok' : 'Individu'}</Baris>
                      <Baris label="Penyelenggara">{p.penyelenggara}</Baris>
                      <Baris label="Lokasi">{p.lokasi}</Baris>
                      <Baris label="Tanggal">{formatTanggal(p.tanggal_pencapaian, { hari: true, panjang: true })}</Baris>
                      <Baris label="Ekskul">{p.ekskul?.nama_ekskul}</Baris>
                      {ada(p.deskripsi) && <Typography sx={{ mt: 2, fontSize: 15, lineHeight: 1.7 }}>{p.deskripsi}</Typography>}
                      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mt: 2 }}>
                        {ada(p.link_berita) && <Button href={p.link_berita} target="_blank" rel="noopener noreferrer" endIcon={<IconExternalLink size={16} />} variant="outlined" sx={{ borderRadius: '999px', minHeight: 44 }}>Baca berita</Button>}
                        {ada(p.bukti_sertifikat_url) && <Button href={p.bukti_sertifikat_url} target="_blank" rel="noopener noreferrer" endIcon={<IconExternalLink size={16} />} variant="outlined" sx={{ borderRadius: '999px', minHeight: 44 }}>Lihat sertifikat</Button>}
                      </Box>
                    </KartuWali>
                    {ada(p.foto_kegiatan_url) && (
                      <KartuWali judul="Foto kegiatan" tunda={100}>
                        <Box component="img" src={p.foto_kegiatan_url} alt={`Foto kegiatan ${p.nama_prestasi}`} loading="lazy" sx={{ width: '100%', borderRadius: '18px', display: 'block' }} />
                      </KartuWali>
                    )}
                  </Grid>
                  <Grid size={{ xs: 12, lg: 4 }}>
                    <KartuWali judul="Anggota" subjudul={`${p.anggota_total} siswa`} tunda={120}>
                      <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'grid', gap: 1 }}>
                        {(p.anggota || []).map((a) => (
                          <Box component="li" key={a.siswa_id} sx={(theme) => ({ display: 'flex', alignItems: 'center', gap: 1.25, p: 1, borderRadius: '14px', bgcolor: lavender(theme.palette.mode) })}>
                            <AvatarInisial nama={a.nama_siswa} />
                            <Typography sx={{ fontWeight: 600, fontSize: 14.5 }}>{a.nama_siswa}</Typography>
                          </Box>
                        ))}
                      </Box>
                    </KartuWali>
                  </Grid>
                </Grid>
              </>
            )}
          </KeadaanPantau>
        )}
      </Box>
    </PageContainer>
  );
};

export default PrestasiDetailWali;
