import PropTypes from 'prop-types';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { Box, Button, ButtonBase, Typography } from '@mui/material';
import Grid from '@mui/material/Grid';
import { IconArrowRight, IconBellOff, IconCalendarOff, IconClipboardCheck, IconForms } from '@tabler/icons-react';
import PageContainer from 'src/components/container/PageContainer';
import AvatarInisial from 'src/components/dashboard-guru-bk/AvatarInisial';
import { isiBergaris, lavender, salam, ubinIkon, UNGU_TUA } from 'src/components/glass/gayaDasbor';
import { masukBertahap } from 'src/components/glass/glassGaya';
import { formatJam, formatTanggal, formatWaktu, NADA_STATUS_HARI_INI, nadaBadge, statusTugas, tanggalHariIni } from 'src/components/wali-mobile/mobileConfig';
import { useSesiMobile } from 'src/components/wali-mobile/sesiMobile';
import { useJadwalHariIni, useNotifikasi, useStatusHariIni, useTugas } from 'src/components/wali-mobile/useMobileWali';
import { useDaftarAnak } from 'src/components/wali-data/useAnakWali';
import { ChipStatus, KartuSesiPantau, KartuWali, KeadaanPantau } from 'src/apps/wali/pantau/komponen';
import { ISI_DATA_ANAK_SIAP, MENU_WALI, URL_DATA_ANAK, URL_WALI } from 'src/apps/wali/navWali';

const JARAK = { xs: 2, lg: 2.5 };

const TombolLihat = ({ to, children = 'Lihat semua' }) => (
  <Button component={RouterLink} to={to} endIcon={<IconArrowRight size={16} />} sx={{ minHeight: 40, borderRadius: '999px', fontWeight: 600, flexShrink: 0, '&:hover': { color: 'primary.main' } }}>
    {children}
  </Button>
);
TombolLihat.propTypes = { to: PropTypes.string.isRequired, children: PropTypes.node };

// ─── Kehadiran hari ini (PRD §4 Layar 3) ─────────────────────────────────────

const KehadiranHariIni = () => {
  const q = useStatusHariIni();
  return (
    <KartuWali judul="Kehadiran hari ini" subjudul="Diperbarui otomatis setiap 5 menit" aksi={<TombolLihat to={`${URL_WALI}/kehadiran`}>Rekap</TombolLihat>} tunda={60}>
      <KeadaanPantau query={q} kosong={(d) => !d?.anak?.length} pesanKosong="Belum ada anak yang terhubung dengan akun ini.">
        {(d) => (
          <Box sx={{ display: 'grid', gap: 1.25, gridTemplateColumns: { xs: '1fr', sm: d.anak.length > 1 ? 'repeat(2, minmax(0, 1fr))' : '1fr' } }}>
            {d.anak.map((a) => (
              <Box key={a.siswa_id} sx={(theme) => ({ p: 1.75, borderRadius: '20px', bgcolor: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.75)', border: '1px solid', borderColor: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(110,122,170,0.14)' })}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
                  <AvatarInisial nama={a.nama} />
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography noWrap sx={{ fontWeight: 700, fontSize: 15.5 }}>{a.nama}</Typography>
                    <Typography noWrap sx={{ fontSize: 13, color: 'text.secondary' }}>{a.kelas || 'Belum ada kelas'}</Typography>
                  </Box>
                  <ChipStatus besar nada={NADA_STATUS_HARI_INI[a.label] || 'netral'}>{a.label}</ChipStatus>
                </Box>
                <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1, mt: 1.5 }}>
                  {[
                    ['Masuk', a.jam_masuk],
                    ['Pulang', a.jam_pulang],
                  ].map(([l, v]) => (
                    <Box key={l} sx={(theme) => ({ px: 1.5, py: 1, borderRadius: '14px', bgcolor: lavender(theme.palette.mode) })}>
                      <Typography sx={{ fontSize: 12.5, color: 'text.secondary' }}>Jam {l.toLowerCase()}</Typography>
                      <Typography sx={{ fontSize: 17, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{v ? formatJam(v) : '–'}</Typography>
                    </Box>
                  ))}
                </Box>
              </Box>
            ))}
          </Box>
        )}
      </KeadaanPantau>
    </KartuWali>
  );
};

// ─── Jadwal hari ini (ringkas) ───────────────────────────────────────────────

const JadwalRingkas = () => {
  const q = useJadwalHariIni();
  return (
    <KartuWali judul="Pelajaran hari ini" aksi={<TombolLihat to={`${URL_WALI}/jadwal`}>Jadwal</TombolLihat>} tunda={120}>
      <KeadaanPantau query={q} kosong={(d) => !d?.anak?.some((a) => a.jadwal?.length)} pesanKosong="Tidak ada pelajaran hari ini." ikonKosong={IconCalendarOff}>
        {(d) => (
          <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 2 }}>
            {d.anak.filter((a) => a.jadwal?.length).map((a) => {
              // Tampilkan yang sedang/akan berlangsung dulu; bila semua selesai, tiga terakhir.
              const kbm = a.jadwal.filter((j) => j.kategori === 'KBM');
              const mulai = kbm.findIndex((j) => j.badge?.code !== 'SELESAI' && j.badge?.code !== 'HADIR');
              const tampil = mulai < 0 ? kbm.slice(-3) : kbm.slice(mulai, mulai + 3);
              return (
                <Box key={a.siswa.id}>
                  {d.anak.length > 1 && <Typography sx={{ fontSize: 13.5, fontWeight: 700, color: 'text.secondary', mb: 0.75 }}>{a.siswa.nama}</Typography>}
                  <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'grid', gap: 0.75 }}>
                    {tampil.map((j) => (
                      <Box component="li" key={j.id} sx={{ display: 'flex', alignItems: 'center', gap: 1.5, py: 0.75 }}>
                        <Typography sx={{ width: 96, flexShrink: 0, fontSize: 13.5, fontWeight: 600, color: 'text.secondary', fontVariantNumeric: 'tabular-nums' }}>{formatJam(j.waktu)}</Typography>
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                          <Typography noWrap sx={{ fontWeight: 600, fontSize: 15 }}>{j.mata_pelajaran}</Typography>
                          {j.nama_guru && <Typography noWrap sx={{ fontSize: 13, color: 'text.secondary' }}>{j.nama_guru}</Typography>}
                        </Box>
                        {j.badge && <ChipStatus nada={nadaBadge(j.badge.code)}>{j.badge.text}</ChipStatus>}
                      </Box>
                    ))}
                  </Box>
                </Box>
              );
            })}
          </Box>
        )}
      </KeadaanPantau>
    </KartuWali>
  );
};

// ─── Tugas yang belum dikumpulkan ────────────────────────────────────────────

const TugasRingkas = () => {
  const q = useTugas({ status: 'BELUM_KUMPUL', limit: 3 });
  const navigate = useNavigate();
  const { timeZone } = useSesiMobile();
  return (
    <KartuWali judul="Tugas tertunda" subjudul="Belum dikumpulkan anak" aksi={<TombolLihat to={`${URL_WALI}/tugas`} />} tunda={180}>
      <KeadaanPantau query={q} kosong={(d) => !d?.data?.length} pesanKosong="Semua tugas sudah dikumpulkan. Bagus!" ikonKosong={IconClipboardCheck} tinggi={120}>
        {(d) => (
          <Box sx={{ display: 'grid', gap: 0.5, mx: -1 }}>
            {d.data.map((t) => (
              <ButtonBase key={t.id} onClick={() => navigate(`${URL_WALI}/tugas/${t.id}`)} sx={(theme) => ({ justifyContent: 'flex-start', textAlign: 'left', gap: 1.5, p: 1, borderRadius: '16px', '&:hover': { bgcolor: lavender(theme.palette.mode) } })}>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography sx={{ fontWeight: 600, fontSize: 15, lineHeight: 1.35 }}>{t.judul}</Typography>
                  <Typography noWrap sx={{ fontSize: 13, color: 'text.secondary', mt: 0.25 }}>{t.offering?.mata_pelajaran}</Typography>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mt: 0.5, flexWrap: 'wrap' }}>
                    <ChipStatus nada={statusTugas(t.status_pengumpulan).nada}>{t.status_pengumpulan_label || statusTugas(t.status_pengumpulan).label}</ChipStatus>
                    <Typography sx={{ fontSize: 12.5, color: 'text.secondary' }}>Tenggat {formatWaktu(t.due_at, timeZone, { jam: false })}</Typography>
                  </Box>
                </Box>
              </ButtonBase>
            ))}
          </Box>
        )}
      </KeadaanPantau>
    </KartuWali>
  );
};

// ─── Notifikasi terbaru ──────────────────────────────────────────────────────

const NotifRingkas = () => {
  const q = useNotifikasi({ tab: 'ALL', unread: false });
  const { timeZone } = useSesiMobile();
  return (
    <KartuWali judul="Notifikasi terbaru" aksi={<TombolLihat to={`${URL_WALI}/notifikasi`} />} tunda={140}>
      <KeadaanPantau query={q} kosong={(d) => !d?.pages?.[0]?.length} pesanKosong="Belum ada notifikasi." ikonKosong={IconBellOff} tinggi={140}>
        {(d) => (
          <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'grid', gap: 1.25 }}>
            {d.pages[0].slice(0, 4).map((n) => (
              <Box component="li" key={n.id} sx={{ display: 'flex', gap: 1.25 }}>
                <Box aria-hidden sx={{ width: 8, height: 8, mt: 0.9, borderRadius: '50%', flexShrink: 0, bgcolor: n.read_at ? 'transparent' : '#E03131' }} />
                <Box sx={{ minWidth: 0 }}>
                  <Typography sx={{ fontWeight: n.read_at ? 500 : 700, fontSize: 14.5, lineHeight: 1.35 }}>{n.title}</Typography>
                  <Typography noWrap sx={{ fontSize: 13, color: 'text.secondary' }}>{n.short}</Typography>
                  <Typography sx={{ fontSize: 12, color: 'text.secondary', mt: 0.25 }}>{formatWaktu(n.created_at, timeZone)}</Typography>
                </Box>
              </Box>
            ))}
          </Box>
        )}
      </KeadaanPantau>
    </KartuWali>
  );
};

// ─── Isian data anak (portal web) ────────────────────────────────────────────

const IsianDataRingkas = () => {
  const { data: list = [], isPending, isError } = useDaftarAnak();
  const total = list.reduce((n, a) => n + (a.total_bagian || 0), 0);
  const lengkap = list.reduce((n, a) => n + (a.bagian_lengkap || 0), 0);
  const pct = total ? Math.round((lengkap / total) * 100) : 0;
  if (isError || (!isPending && !list.length)) return null;
  return (
    <KartuWali tunda={200}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
        <Box aria-hidden sx={(theme) => ubinIkon(theme, UNGU_TUA, 44)}>
          <IconForms size={22} />
        </Box>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontWeight: 700, fontSize: 16 }}>Isi data anak</Typography>
          <Typography sx={{ fontSize: 13.5, color: 'text.secondary' }}>{isPending ? 'Memuat…' : lengkap >= total ? 'Semua data sudah lengkap. Terima kasih!' : `${lengkap} dari ${total} bagian lengkap`}</Typography>
        </Box>
      </Box>
      <Box sx={(theme) => ({ mt: 1.5, height: 10, borderRadius: '999px', bgcolor: lavender(theme.palette.mode, true), overflow: 'hidden' })}>
        <Box sx={{ height: '100%', width: `${pct}%`, borderRadius: '999px', ...isiBergaris, transition: 'width .6s' }} />
      </Box>
      <Button component={RouterLink} to={URL_DATA_ANAK} fullWidth endIcon={<IconArrowRight size={18} />} sx={(theme) => ({ mt: 1.75, minHeight: 48, borderRadius: '999px', fontWeight: 700, color: 'text.primary', bgcolor: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.08)' : '#fff', boxShadow: theme.palette.mode === 'dark' ? 'none' : '0 4px 14px rgba(76,84,180,0.10)', '&:hover': { color: 'text.primary', bgcolor: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.14)' : '#fff' } })}>
        {lengkap >= total ? 'Lihat isian' : 'Lanjutkan mengisi'}
      </Button>
    </KartuWali>
  );
};

// ─── Akses cepat ─────────────────────────────────────────────────────────────

const BUTIR_AKSES_CEPAT = MENU_WALI.filter((m) => !m.ponsel && !m.tanpaAksesCepat && m.kode !== 'data-anak').concat(MENU_WALI.filter((m) => m.kode === 'data-anak')).slice(0, 6);

const AksesCepat = () => (
  <Box component="nav" aria-label="Akses cepat" sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(4, 1fr)', sm: `repeat(${BUTIR_AKSES_CEPAT.length}, 1fr)` }, gap: 1, ...masukBertahap(40) }}>
    {BUTIR_AKSES_CEPAT.map((m, i) => {
      const Ikon = m.ikon;
      return (
        <ButtonBase key={m.kode} component={RouterLink} to={m.path} sx={{ flexDirection: 'column', gap: 0.75, py: 1, borderRadius: '18px', display: { xs: i > 3 ? 'none' : 'flex', sm: 'flex' } }}>
          <Box aria-hidden sx={(theme) => ({ ...ubinIkon(theme, UNGU_TUA, 52), borderRadius: '18px' })}>
            <Ikon size={24} />
          </Box>
          <Typography sx={{ fontSize: 13, fontWeight: 600, textAlign: 'center', lineHeight: 1.2 }}>{m.label}</Typography>
        </ButtonBase>
      );
    })}
  </Box>
);

const BerandaWali = () => {
  const { status, pesan, timeZone } = useSesiMobile();
  const aktif = status === 'aktif';
  return (
    <PageContainer title="Beranda Orang Tua / Wali" description="Pantau kehadiran, jadwal, dan tugas anak">
      <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: JARAK }}>
        <Box sx={masukBertahap(0)}>
          <Typography component="h1" sx={{ fontWeight: 600, fontSize: { xs: 24, lg: 30 }, lineHeight: 1.3, letterSpacing: '-0.02em' }}>
            {salam(timeZone)}, Bapak/Ibu!
          </Typography>
          <Typography sx={{ fontSize: 15, color: 'text.secondary', mt: 0.25 }}>{formatTanggal(tanggalHariIni(timeZone), { hari: true, panjang: true })}</Typography>
        </Box>

        {!aktif ? (
          <Grid container spacing={JARAK}>
            <Grid size={{ xs: 12, lg: 8 }}>
              <KartuSesiPantau sesi={status} pesan={pesan} />
            </Grid>
            <Grid size={{ xs: 12, lg: 4 }}>
              {ISI_DATA_ANAK_SIAP && <IsianDataRingkas />}
            </Grid>
          </Grid>
        ) : (
          <>
            <Box sx={{ display: { lg: 'none' } }}>
              <AksesCepat />
            </Box>
            <Grid container spacing={JARAK}>
              <Grid size={{ xs: 12, lg: 8 }} sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: JARAK, alignContent: 'start' }}>
                <KehadiranHariIni />
                <JadwalRingkas />
              </Grid>
              <Grid size={{ xs: 12, lg: 4 }} sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: JARAK, alignContent: 'start' }}>
                <TugasRingkas />
                <NotifRingkas />
                {ISI_DATA_ANAK_SIAP && <IsianDataRingkas />}
              </Grid>
            </Grid>
          </>
        )}
      </Box>
    </PageContainer>
  );
};

export default BerandaWali;
