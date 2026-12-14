import { useState } from 'react';
import PropTypes from 'prop-types';
import { useNavigate } from 'react-router-dom';
import { Box, Button, ButtonBase, CircularProgress, FormControlLabel, Switch, Typography } from '@mui/material';
import { IconBellOff, IconChecks, IconClipboardList, IconInfoCircle } from '@tabler/icons-react';
import PageContainer from 'src/components/container/PageContainer';
import { lavender, ubinIkon, UNGU_TUA } from 'src/components/glass/gayaDasbor';
import { formatWaktu, TAB_NOTIF } from 'src/components/wali-mobile/mobileConfig';
import { useSesiMobile } from 'src/components/wali-mobile/sesiMobile';
import { useNotifikasi, useNotifSummary, useTandaiNotif } from 'src/components/wali-mobile/useMobileWali';
import { ChipStatus, JudulHalaman, KartuSesiPantau, KartuWali, KeadaanPantau, TabPil } from 'src/apps/wali/pantau/komponen';
import { URL_WALI } from 'src/apps/wali/navWali';
import { tautanPengumuman } from 'src/apps/pengumuman/dataPengumuman';

const JARAK = { xs: 2, lg: 2.5 };

// Skema deeplink belum disepakati (PRD §9 Q8). Yang dikenali: .../tugas/<id> dan .../prestasi/<id>.
const tujuanDeeplink = (deeplink) => {
  const m = /\/(tugas|prestasi)\/([^/?#]+)/.exec(String(deeplink || ''));
  return m ? `${URL_WALI}/${m[1]}/${m[2]}` : null;
};

const ItemNotif = ({ n, timeZone, onBaca }) => {
  const navigate = useNavigate();
  const [buka, setBuka] = useState(false);
  const tujuan = tautanPengumuman(n) || tujuanDeeplink(n.deeplink);
  const Ikon = n.type === 'TASK' ? IconClipboardList : IconInfoCircle;
  const klik = () => {
    if (!n.read_at) onBaca(n.id);
    if (tujuan) navigate(tujuan);
    else setBuka((b) => !b);
  };
  return (
    <Box component="li">
      <ButtonBase
        onClick={klik}
        aria-expanded={tujuan ? undefined : buka}
        sx={(theme) => ({
          width: '100%',
          justifyContent: 'flex-start',
          alignItems: 'flex-start',
          textAlign: 'left',
          gap: 1.5,
          p: 1.5,
          borderRadius: '20px',
          bgcolor: n.read_at ? 'transparent' : theme.palette.mode === 'dark' ? 'rgba(124,122,245,0.14)' : '#fff',
          boxShadow: !n.read_at && theme.palette.mode !== 'dark' ? '0 4px 14px rgba(76,84,180,0.10)' : 'none',
          '&:hover': { bgcolor: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.08)' : lavender(theme.palette.mode) },
        })}
      >
        <Box aria-hidden sx={(theme) => ubinIkon(theme, n.type === 'TASK' ? UNGU_TUA : '#1864AB', 44)}>
          <Ikon size={22} />
        </Box>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Typography sx={{ flex: 1, fontWeight: n.read_at ? 600 : 700, fontSize: 15, lineHeight: 1.35 }}>{n.title}</Typography>
            {!n.read_at && <Box aria-label="Belum dibaca" sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: '#E03131', flexShrink: 0 }} />}
          </Box>
          <Typography sx={{ fontSize: 14, color: 'text.secondary', mt: 0.25 }}>{n.short}</Typography>
          {buka && n.long && <Typography sx={{ fontSize: 14.5, mt: 1 }}>{n.long}</Typography>}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mt: 0.75, flexWrap: 'wrap' }}>
            <ChipStatus nada={n.type === 'TASK' ? 'primer' : 'info'}>{n.label || (n.type === 'TASK' ? 'Tugas' : 'Informasi')}</ChipStatus>
            {n.siswa_name && <Typography sx={{ fontSize: 12.5, color: 'text.secondary' }}>{n.siswa_name}</Typography>}
            <Typography sx={{ fontSize: 12.5, color: 'text.secondary' }}>· {formatWaktu(n.created_at, timeZone)}</Typography>
          </Box>
        </Box>
      </ButtonBase>
    </Box>
  );
};
ItemNotif.propTypes = { n: PropTypes.object.isRequired, timeZone: PropTypes.string, onBaca: PropTypes.func.isRequired };

const NotifikasiWali = () => {
  const { status, pesan, timeZone } = useSesiMobile();
  const [tab, setTab] = useState('ALL');
  const [unread, setUnread] = useState(false);
  const q = useNotifikasi({ tab, unread });
  const ringkas = useNotifSummary();
  const { satu, semua } = useTandaiNotif();
  const jml = ringkas.data?.data || {};

  return (
    <PageContainer title="Notifikasi · Orang Tua / Wali" description="Notifikasi dari sekolah">
      <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: JARAK, maxWidth: { lg: 820 }, mx: { lg: 'auto' }, width: '100%' }}>
        <JudulHalaman
          judul="Notifikasi"
          sub="Informasi dari sekolah dan pemberitahuan tugas anak."
          aksi={
            status === 'aktif' && jml.semua?.unread ? (
              <Button onClick={() => semua.mutate()} disabled={semua.isPending} startIcon={semua.isPending ? <CircularProgress size={16} /> : <IconChecks size={18} />} sx={{ minHeight: 44, borderRadius: '999px', fontWeight: 600, '&:hover': { color: 'primary.main' } }}>
                Tandai semua dibaca
              </Button>
            ) : null
          }
        />
        {status !== 'aktif' ? (
          <KartuSesiPantau sesi={status} pesan={pesan} />
        ) : (
          <>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
              <TabPil label="Jenis notifikasi" nilai={tab} onUbah={setTab} opsi={TAB_NOTIF.map((t) => ({ nilai: t.kode, label: t.label, lencana: jml[t.kunci]?.unread || 0 }))} />
              <FormControlLabel control={<Switch checked={unread} onChange={(e) => setUnread(e.target.checked)} />} label="Belum dibaca saja" sx={{ ml: 0, '& .MuiFormControlLabel-label': { fontSize: 14.5, fontWeight: 600 } }} />
            </Box>
            <KartuWali tunda={60}>
              <KeadaanPantau query={q} kosong={(d) => !d?.pages?.[0]?.length} pesanKosong={unread ? 'Semua notifikasi sudah dibaca.' : 'Belum ada notifikasi.'} ikonKosong={IconBellOff} tinggi={400}>
                {(d) => (
                  <>
                    <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'grid', gap: 0.75 }}>
                      {d.pages.flat().map((n) => (
                        <ItemNotif key={n.id} n={n} timeZone={timeZone} onBaca={(id) => satu.mutate(id)} />
                      ))}
                    </Box>
                    {q.hasNextPage && (
                      <Box sx={{ display: 'flex', justifyContent: 'center', pt: 2 }}>
                        <Button onClick={() => q.fetchNextPage()} disabled={q.isFetchingNextPage} variant="outlined" sx={{ minHeight: 46, borderRadius: '999px', px: 3, fontWeight: 600 }}>
                          {q.isFetchingNextPage ? 'Memuat…' : 'Muat lebih banyak'}
                        </Button>
                      </Box>
                    )}
                  </>
                )}
              </KeadaanPantau>
            </KartuWali>
          </>
        )}
      </Box>
    </PageContainer>
  );
};

export default NotifikasiWali;
