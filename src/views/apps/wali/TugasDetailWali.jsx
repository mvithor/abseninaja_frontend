import PropTypes from 'prop-types';
import { useParams } from 'react-router-dom';
import { Box, Link, Typography } from '@mui/material';
import Grid from '@mui/material/Grid';
import { IconExternalLink, IconFileText, IconLink, IconPaperclip } from '@tabler/icons-react';
import PageContainer from 'src/components/container/PageContainer';
import { lavender, UNGU_TUA } from 'src/components/glass/gayaDasbor';
import { ada, formatWaktu, statusTugas } from 'src/components/wali-mobile/mobileConfig';
import { useSesiMobile } from 'src/components/wali-mobile/sesiMobile';
import { useTugasDetail } from 'src/components/wali-mobile/useMobileWali';
import { ChipStatus, JudulHalaman, KartuSesiPantau, KartuWali, KeadaanPantau } from 'src/apps/wali/pantau/komponen';
import { URL_WALI } from 'src/apps/wali/navWali';

const JARAK = { xs: 2, lg: 2.5 };

const ukuran = (b) => (b == null ? '' : b > 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

const Info = ({ label, children }) => (
  <Box sx={(theme) => ({ p: 1.5, borderRadius: '16px', bgcolor: lavender(theme.palette.mode) })}>
    <Typography sx={{ fontSize: 12.5, color: 'text.secondary' }}>{label}</Typography>
    <Typography sx={{ fontSize: 15, fontWeight: 600, mt: 0.25 }}>{children}</Typography>
  </Box>
);
Info.propTypes = { label: PropTypes.node, children: PropTypes.node };

const DaftarLampiran = ({ items }) => (
  <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'grid', gap: 1 }}>
    {items.map((l) => {
      const tautan = l.type === 'LINK' || (!l.file_url && l.link_url);
      const href = tautan ? l.link_url : l.file_url;
      const Ikon = tautan ? IconLink : IconFileText;
      return (
        <Box component="li" key={l.id}>
          <Link href={href || undefined} target="_blank" rel="noopener noreferrer" underline="none" sx={(theme) => ({ display: 'flex', alignItems: 'center', gap: 1.25, p: 1.25, borderRadius: '16px', color: 'text.primary', bgcolor: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.05)' : '#fff', '&:hover': { color: UNGU_TUA } })}>
            <Box aria-hidden sx={(theme) => ({ width: 40, height: 40, borderRadius: '12px', display: 'grid', placeItems: 'center', color: UNGU_TUA, bgcolor: lavender(theme.palette.mode, true), flexShrink: 0 })}>
              <Ikon size={20} />
            </Box>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography noWrap sx={{ fontWeight: 600, fontSize: 14.5 }}>{tautan ? href : l.file_name}</Typography>
              <Typography sx={{ fontSize: 12.5, color: 'text.secondary' }}>{tautan ? 'Tautan' : ukuran(l.file_size)}</Typography>
            </Box>
            <IconExternalLink size={18} aria-hidden />
          </Link>
        </Box>
      );
    })}
  </Box>
);
DaftarLampiran.propTypes = { items: PropTypes.array.isRequired };

const TugasDetailWali = () => {
  const { id } = useParams();
  const { status, pesan, timeZone } = useSesiMobile();
  const q = useTugasDetail(id);

  return (
    <PageContainer title="Detail Tugas · Orang Tua / Wali" description="Detail tugas anak">
      <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: JARAK }}>
        {status !== 'aktif' ? (
          <>
            <JudulHalaman judul="Detail tugas" kembali={`${URL_WALI}/tugas`} />
            <KartuSesiPantau sesi={status} pesan={pesan} />
          </>
        ) : (
          <KeadaanPantau query={q} tinggi={420} bingkai>
            {({ data: t }) => {
              const st = statusTugas(t.status_pengumpulan);
              const p = t.pengumpulan;
              return (
                <>
                  <JudulHalaman
                    kembali={`${URL_WALI}/tugas`}
                    judul={t.judul}
                    sub={`${t.offering?.mata_pelajaran} · ${t.guru?.nama || ''}`}
                    aksi={<ChipStatus besar nada={st.nada}>{t.status_pengumpulan_label || st.label}</ChipStatus>}
                  />
                  <Grid container spacing={JARAK}>
                    <Grid size={{ xs: 12, lg: 8 }} sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: JARAK, alignContent: 'start' }}>
                      <KartuWali judul="Instruksi" tunda={60}>
                        <Typography sx={{ fontSize: 15.5, lineHeight: 1.7, whiteSpace: 'pre-wrap' }}>{ada(t.instruksi) ? t.instruksi : 'Guru tidak menuliskan instruksi.'}</Typography>
                        {t.lampiran_guru?.length > 0 && (
                          <Box sx={{ mt: 2 }}>
                            <Typography sx={{ fontWeight: 700, fontSize: 14.5, mb: 1, display: 'flex', alignItems: 'center', gap: 0.75 }}>
                              <IconPaperclip size={18} aria-hidden /> Lampiran dari guru
                            </Typography>
                            <DaftarLampiran items={t.lampiran_guru} />
                          </Box>
                        )}
                      </KartuWali>
                      <KartuWali judul="Pengumpulan anak" tunda={120}>
                        {p ? (
                          <Box sx={{ display: 'grid', gap: 1.5 }}>
                            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0,1fr))' }, gap: 1 }}>
                              <Info label="Dikumpulkan">{formatWaktu(p.submitted_at, timeZone)}</Info>
                              <Info label="Ketepatan waktu">{p.is_late ? 'Terlambat' : 'Tepat waktu'}</Info>
                            </Box>
                            {ada(p.jawaban_text) && <Typography sx={{ fontSize: 15, whiteSpace: 'pre-wrap' }}>{p.jawaban_text}</Typography>}
                            {ada(p.jawaban_link) && (
                              <DaftarLampiran items={[{ id: 'jawaban-link', type: 'LINK', link_url: p.jawaban_link }]} />
                            )}
                            {p.lampiran?.length > 0 && <DaftarLampiran items={p.lampiran} />}
                          </Box>
                        ) : (
                          <Typography sx={{ fontSize: 15, color: 'text.secondary' }}>
                            Anak belum mengumpulkan tugas ini.{t.allow_late && t.late_until ? ` Masih bisa dikumpulkan terlambat sampai ${formatWaktu(t.late_until, timeZone)}.` : ''}
                          </Typography>
                        )}
                      </KartuWali>
                    </Grid>
                    <Grid size={{ xs: 12, lg: 4 }} sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: JARAK, alignContent: 'start' }}>
                      <KartuWali judul="Nilai" tunda={90}>
                        {p?.score != null ? (
                          <>
                            <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1 }}>
                              <Typography sx={{ fontSize: 44, fontWeight: 700, lineHeight: 1 }}>{p.score}</Typography>
                              <Typography sx={{ fontSize: 15, color: 'text.secondary' }}>/ {t.max_score}</Typography>
                            </Box>
                            {t.kkm != null && (
                              <Box sx={{ mt: 1 }}>
                                <ChipStatus nada={p.score >= t.kkm ? 'sukses' : 'galat'}>{p.score >= t.kkm ? 'Mencapai KKM' : 'Belum mencapai KKM'} ({t.kkm})</ChipStatus>
                              </Box>
                            )}
                            {ada(p.feedback) && (
                              <Box sx={(theme) => ({ mt: 1.5, p: 1.5, borderRadius: '16px', bgcolor: lavender(theme.palette.mode) })}>
                                <Typography sx={{ fontSize: 12.5, color: 'text.secondary' }}>Catatan guru</Typography>
                                <Typography sx={{ fontSize: 15 }}>{p.feedback}</Typography>
                              </Box>
                            )}
                          </>
                        ) : (
                          <Typography sx={{ fontSize: 15, color: 'text.secondary' }}>Belum dinilai.</Typography>
                        )}
                      </KartuWali>
                      <KartuWali judul="Rincian" tunda={150}>
                        <Box sx={{ display: 'grid', gap: 1 }}>
                          <Info label="Tenggat">{formatWaktu(t.due_at, timeZone)}</Info>
                          {t.allow_late && t.late_until && <Info label="Batas pengumpulan terlambat">{formatWaktu(t.late_until, timeZone)}</Info>}
                          <Info label="Cara pengumpulan">{t.submission_mode_label}</Info>
                          <Info label="Jenis">{[t.kategori_tugas_label, t.jenis_tugas_label, t.jenis_soal_label].filter(Boolean).join(' · ')}</Info>
                          <Info label="Nilai maksimal / KKM">{t.max_score ?? '-'} / {t.kkm ?? '-'}</Info>
                        </Box>
                      </KartuWali>
                    </Grid>
                  </Grid>
                </>
              );
            }}
          </KeadaanPantau>
        )}
      </Box>
    </PageContainer>
  );
};

export default TugasDetailWali;
