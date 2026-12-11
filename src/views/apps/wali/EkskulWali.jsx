import { useState } from 'react';
import PropTypes from 'prop-types';
import { Box, Collapse, Typography, ButtonBase } from '@mui/material';
import Grid from '@mui/material/Grid';
import { IconBallFootball, IconChevronDown, IconTrophy } from '@tabler/icons-react';
import PageContainer from 'src/components/container/PageContainer';
import AvatarInisial from 'src/components/dashboard-guru-bk/AvatarInisial';
import { lavender, ubinIkon, UNGU_TUA } from 'src/components/glass/gayaDasbor';
import { formatJam, rentangJam } from 'src/components/wali-mobile/mobileConfig';
import { useSesiMobile } from 'src/components/wali-mobile/sesiMobile';
import { useEkskulAnak, useKatalogEkskul } from 'src/components/wali-mobile/useMobileWali';
import { ChipStatus, JudulHalaman, KartuSesiPantau, KartuWali, KeadaanPantau } from 'src/apps/wali/pantau/komponen';

const JARAK = { xs: 2, lg: 2.5 };

const Logo = ({ url, nama, ukuran = 48 }) =>
  url ? (
    <Box component="img" src={url} alt="" sx={{ width: ukuran, height: ukuran, borderRadius: '14px', objectFit: 'cover', flexShrink: 0 }} />
  ) : (
    <Box aria-hidden sx={(theme) => ubinIkon(theme, UNGU_TUA, ukuran)} title={nama}>
      <IconBallFootball size={ukuran / 2} />
    </Box>
  );
Logo.propTypes = { url: PropTypes.string, nama: PropTypes.string, ukuran: PropTypes.number };

const Jadwal = ({ jadwal }) =>
  jadwal?.length ? (
    <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap' }}>
      {jadwal.map((j, i) => (
        <ChipStatus key={`${j.hari}-${i}`} nada="primer">
          {j.hari || j.nama_hari} {j.jam ? formatJam(j.jam) : rentangJam(j.jam_mulai, j.jam_selesai)}
        </ChipStatus>
      ))}
    </Box>
  ) : (
    <Typography sx={{ fontSize: 14, color: 'text.secondary' }}>Jadwal belum diatur.</Typography>
  );
Jadwal.propTypes = { jadwal: PropTypes.array };

const EkskulAnak = () => {
  const q = useEkskulAnak();
  return (
    <KeadaanPantau query={q} kosong={(d) => !d?.anak?.length} pesanKosong="Belum ada anak yang terhubung." bingkai judul="Ekskul anak">
      {(d) => (
        <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: JARAK }}>
          {d.anak.map((a, i) => (
            <KartuWali key={a.siswa.id} judul={a.siswa.nama} subjudul={a.siswa.kelas || 'Belum ada kelas'} tunda={60 + i * 60}>
              {!a.terdaftar ? (
                <Typography sx={{ fontSize: 15, color: 'text.secondary' }}>Belum terdaftar di ekskul mana pun semester ini.</Typography>
              ) : (
                <Box sx={{ display: 'grid', gap: 1.5 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                    <Logo url={a.ekskul?.logo_url} nama={a.ekskul?.nama_ekskul} />
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography sx={{ fontWeight: 700, fontSize: 17 }}>{a.ekskul?.nama_ekskul}</Typography>
                      {a.pembina?.length > 0 && <Typography sx={{ fontSize: 13.5, color: 'text.secondary' }}>Pembina: {a.pembina.join(', ')}</Typography>}
                    </Box>
                    <ChipStatus nada={a.status === 'disetujui' ? 'sukses' : 'peringatan'}>{a.status === 'disetujui' ? 'Terdaftar' : 'Menunggu verifikasi'}</ChipStatus>
                  </Box>
                  <Jadwal jadwal={a.jadwal} />
                  {a.anggota?.length > 0 && (
                    <Box>
                      <Typography sx={{ fontSize: 13.5, fontWeight: 700, color: 'text.secondary', mb: 0.75 }}>Teman satu ekskul ({a.anggota.length})</Typography>
                      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
                        {a.anggota.slice(0, 8).map((m) => (
                          <Box key={m.id} sx={(theme) => ({ display: 'flex', alignItems: 'center', gap: 0.75, pl: 0.5, pr: 1.25, py: 0.5, borderRadius: '999px', bgcolor: lavender(theme.palette.mode) })}>
                            <AvatarInisial nama={m.nama} />
                            <Typography sx={{ fontSize: 13.5, fontWeight: 600 }}>{m.nama}</Typography>
                          </Box>
                        ))}
                      </Box>
                    </Box>
                  )}
                </Box>
              )}
            </KartuWali>
          ))}
        </Box>
      )}
    </KeadaanPantau>
  );
};

const ItemKatalog = ({ e }) => {
  const [buka, setBuka] = useState(false);
  return (
    <Box component="li" sx={(theme) => ({ borderRadius: '20px', bgcolor: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.75)' })}>
      <ButtonBase onClick={() => setBuka((b) => !b)} aria-expanded={buka} sx={{ width: '100%', justifyContent: 'flex-start', textAlign: 'left', gap: 1.5, p: 1.5, borderRadius: '20px' }}>
        <Logo url={e.logo_url} nama={e.nama_ekskul} ukuran={44} />
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontWeight: 700, fontSize: 15.5 }}>{e.nama_ekskul}</Typography>
          <Typography noWrap sx={{ fontSize: 13.5, color: 'text.secondary' }}>{e.jadwal?.map((j) => j.hari).join(', ') || 'Jadwal belum diatur'}</Typography>
        </Box>
        {e.prestasi?.length > 0 && <ChipStatus nada="peringatan" ikon={IconTrophy}>{e.prestasi.length}</ChipStatus>}
        <Box component="span" sx={{ display: 'inline-flex', transform: buka ? 'rotate(180deg)' : 'none', transition: 'transform .2s' }}>
          <IconChevronDown size={20} aria-hidden />
        </Box>
      </ButtonBase>
      <Collapse in={buka} unmountOnExit>
        <Box sx={{ px: 1.75, pb: 1.75, display: 'grid', gap: 1.25 }}>
          {e.deskripsi && <Typography sx={{ fontSize: 14.5 }}>{e.deskripsi}</Typography>}
          <Jadwal jadwal={e.jadwal} />
          {e.pembina?.length > 0 && <Typography sx={{ fontSize: 13.5, color: 'text.secondary' }}>Pembina: {e.pembina.join(', ')}</Typography>}
          {e.prestasi?.length > 0 && (
            <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
              {e.prestasi.map((p) => (
                <Typography component="li" key={p.id} sx={{ fontSize: 14 }}>
                  {p.nama_prestasi} <Box component="span" sx={{ color: 'text.secondary' }}>({p.tingkat})</Box>
                </Typography>
              ))}
            </Box>
          )}
        </Box>
      </Collapse>
    </Box>
  );
};
ItemKatalog.propTypes = { e: PropTypes.object.isRequired };

const Katalog = () => {
  const q = useKatalogEkskul();
  return (
    <KartuWali judul="Ekskul di sekolah" subjudul={q.data?.semester ? `Semester ${q.data.semester.semester} ${q.data.semester.tahun_ajaran}` : ' '} tunda={100}>
      <KeadaanPantau query={q} kosong={(d) => !d?.daftar_ekskul?.length} pesanKosong="Sekolah belum memiliki ekskul." ikonKosong={IconBallFootball} tinggi={300}>
        {(d) => (
          <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'grid', gap: 1 }}>
            {d.daftar_ekskul.map((e) => <ItemKatalog key={e.id} e={e} />)}
          </Box>
        )}
      </KeadaanPantau>
    </KartuWali>
  );
};

const EkskulWali = () => {
  const { status, pesan } = useSesiMobile();
  return (
    <PageContainer title="Ekskul · Orang Tua / Wali" description="Ekstrakurikuler anak">
      <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: JARAK }}>
        <JudulHalaman judul="Ekstrakurikuler" sub="Ekskul yang diikuti anak dan pilihan ekskul di sekolah." />
        {status !== 'aktif' ? (
          <KartuSesiPantau sesi={status} pesan={pesan} />
        ) : (
          <Grid container spacing={JARAK}>
            <Grid size={{ xs: 12, lg: 5 }}>
              <EkskulAnak />
            </Grid>
            <Grid size={{ xs: 12, lg: 7 }}>
              <Katalog />
            </Grid>
          </Grid>
        )}
      </Box>
    </PageContainer>
  );
};

export default EkskulWali;
