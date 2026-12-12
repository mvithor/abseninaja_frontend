import PropTypes from 'prop-types';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Alert, Box, ButtonBase, MenuItem, Pagination, TextField, Typography } from '@mui/material';
import { IconChevronRight, IconClipboardCheck } from '@tabler/icons-react';
import PageContainer from 'src/components/container/PageContainer';
import { lavender } from 'src/components/glass/gayaDasbor';
import { formatWaktu, STATUS_TUGAS, statusTugas } from 'src/components/wali-mobile/mobileConfig';
import { useSesiMobile } from 'src/components/wali-mobile/sesiMobile';
import { useMapelTugas, useNamaAnak, useTugas } from 'src/components/wali-mobile/useMobileWali';
import { ChipStatus, JudulHalaman, KartuSesiPantau, KartuWali, KeadaanPantau, TabPil } from 'src/apps/wali/pantau/komponen';
import { URL_WALI } from 'src/apps/wali/navWali';

const LIMIT = 10;
const JARAK = { xs: 2, lg: 2.5 };

export const KartuTugas = ({ t, onBuka, timeZone }) => {
  const st = statusTugas(t.status_pengumpulan);
  const nilai = t.pengumpulan?.score;
  return (
    <ButtonBase
      onClick={onBuka}
      sx={(theme) => ({
        width: '100%',
        justifyContent: 'flex-start',
        textAlign: 'left',
        gap: 1.5,
        p: 1.75,
        borderRadius: '20px',
        bgcolor: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.75)',
        border: '1px solid',
        borderColor: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(110,122,170,0.14)',
        '&:hover': { bgcolor: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.08)' : '#fff' },
        '&.Mui-focusVisible': { outline: `3px solid ${theme.palette.primary.light}` },
      })}
    >
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography sx={{ fontSize: 13, fontWeight: 700, color: 'primary.main' }}>{t.offering?.mata_pelajaran}</Typography>
        <Typography sx={{ fontWeight: 700, fontSize: 16, lineHeight: 1.35, mt: 0.25 }}>{t.judul}</Typography>
        <Typography sx={{ fontSize: 13.5, color: 'text.secondary', mt: 0.5 }}>
          Tenggat {formatWaktu(t.due_at, timeZone)} · {t.submission_mode_label}
        </Typography>
        <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap', mt: 1 }}>
          <ChipStatus nada={st.nada}>{t.status_pengumpulan_label || st.label}</ChipStatus>
          {nilai != null && <ChipStatus nada={nilai >= (t.kkm ?? 0) ? 'sukses' : 'galat'}>Nilai {nilai}</ChipStatus>}
          {t.is_overdue && t.allow_late && t.status_pengumpulan === 'BELUM_KUMPUL' && <ChipStatus nada="peringatan">Masih bisa dikumpulkan terlambat</ChipStatus>}
        </Box>
      </Box>
      <IconChevronRight size={20} aria-hidden />
    </ButtonBase>
  );
};
KartuTugas.propTypes = { t: PropTypes.object.isRequired, onBuka: PropTypes.func, timeZone: PropTypes.string };

const TugasWali = () => {
  const navigate = useNavigate();
  const { status: sesi, pesan, timeZone } = useSesiMobile();
  const [sp, setSp] = useSearchParams();
  const status = sp.get('status') || '';
  const mapel = sp.get('mapel') || '';
  const page = Number(sp.get('page')) || 1;
  const ubah = (kunci, nilai) =>
    setSp((prev) => {
      const n = new URLSearchParams(prev);
      if (nilai) n.set(kunci, nilai);
      else n.delete(kunci);
      if (kunci !== 'page') n.delete('page');
      return n;
    });

  const qMapel = useMapelTugas();
  const qAnak = useNamaAnak();
  const q = useTugas({ status, mapel, page, limit: LIMIT });
  const total = q.data?.meta?.total || 0;
  const jumlahHalaman = Math.max(1, Math.ceil(total / LIMIT));
  const jumlahAnak = qAnak.data?.data?.length || 1;
  const kelas = q.data?.data?.[0]?.offering?.kelas;

  return (
    <PageContainer title="Tugas · Orang Tua / Wali" description="Tugas anak dari guru">
      <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: JARAK, maxWidth: { lg: 920 }, mx: { lg: 'auto' }, width: '100%' }}>
        <JudulHalaman judul="Tugas" sub="Tugas dari guru beserta status pengumpulan dan nilainya. Anak mengumpulkan tugas lewat akun siswa." />
        {sesi !== 'aktif' ? (
          <KartuSesiPantau sesi={sesi} pesan={pesan} />
        ) : (
          <>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5, alignItems: 'center' }}>
              <TabPil label="Saring status" nilai={status} onUbah={(v) => ubah('status', v)} opsi={[{ nilai: '', label: 'Semua' }, ...STATUS_TUGAS.map((s) => ({ nilai: s.kode, label: s.label }))]} />
              <TextField
                select
                size="small"
                label="Mata pelajaran"
                value={mapel}
                onChange={(e) => ubah('mapel', e.target.value)}
                SelectProps={{ displayEmpty: true }}
                InputLabelProps={{ shrink: true }}
                sx={{ minWidth: 220, flex: { xs: 1, sm: '0 0 auto' }, '& .MuiOutlinedInput-root': { borderRadius: '999px', bgcolor: 'background.paper', minHeight: 46 } }}
              >
                <MenuItem value="">Semua mata pelajaran</MenuItem>
                {(qMapel.data?.data || []).map((m) => (
                  <MenuItem key={m.id} value={m.id}>
                    {m.nama_mapel}
                  </MenuItem>
                ))}
              </TextField>
            </Box>
            {jumlahAnak > 1 && kelas && (
              <Alert severity="info" variant="outlined" sx={{ borderRadius: '16px', bgcolor: 'background.paper' }}>
                Daftar tugas ini untuk anak di kelas <b>{kelas}</b>. Tugas anak lain belum dapat ditampilkan di halaman ini.
              </Alert>
            )}
            <KartuWali tunda={60}>
              <KeadaanPantau query={q} kosong={(d) => !d?.data?.length} pesanKosong={status || mapel ? 'Tidak ada tugas yang cocok dengan saringan.' : 'Belum ada tugas pada semester ini.'} ikonKosong={IconClipboardCheck} tinggi={360}>
                {(d) => (
                  <Box sx={{ display: 'grid', gap: 1.25, opacity: q.isPlaceholderData ? 0.6 : 1 }}>
                    <Typography sx={{ fontSize: 14, color: 'text.secondary' }}>{total} tugas</Typography>
                    {d.data.map((t) => (
                      <KartuTugas key={t.id} t={t} timeZone={timeZone} onBuka={() => navigate(`${URL_WALI}/tugas/${t.id}`)} />
                    ))}
                    {jumlahHalaman > 1 && (
                      <Box sx={(theme) => ({ display: 'flex', justifyContent: 'center', pt: 1, '& .Mui-selected': { bgcolor: `${lavender(theme.palette.mode, true)} !important` } })}>
                        <Pagination count={jumlahHalaman} page={page} onChange={(_, p) => ubah('page', p > 1 ? String(p) : '')} shape="rounded" size="large" />
                      </Box>
                    )}
                  </Box>
                )}
              </KeadaanPantau>
            </KartuWali>
          </>
        )}
      </Box>
    </PageContainer>
  );
};

export default TugasWali;
