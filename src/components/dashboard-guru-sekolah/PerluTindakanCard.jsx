import PropTypes from 'prop-types';
import { Box, Button, Card, Typography } from '@mui/material';
import { IconChecks, IconChevronRight, IconFileText, IconUpload } from '@tabler/icons-react';
import KeadaanKosong from 'src/components/dashboard-guru-bk/KeadaanKosong';
import { permukaanGlass, sorotKaca } from 'src/components/glass/glassGaya';
import { RADIUS_DASBOR, ubinIkon } from 'src/components/glass/gayaDasbor';
import {
  formatTanggalWaktu,
  isKunciDibuka,
  labelPenugasan,
  sisaWaktuDeadline,
  STATUS_PERANGKAT,
} from 'src/components/perangkat-ajar/perangkatAjarConfig';

const MAKS_ITEM = 5;

// Dokumen yang bisa (dan perlu) diunggah sekarang, sebagai baris ringkas (pola "Recent emails" referensi):
// judul di luar kartu, baris tanpa garis pemisah, tombol unggah langsung di tiap baris.
const PerluTindakanCard = ({ items, timezone, onUnggah, onLihatSemua }) => {
  const tampil = items.slice(0, MAKS_ITEM);

  return (
    <Box>
      <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1.5, mb: 1.5, px: 1 }}>
        <Typography component="h2" sx={{ fontSize: '1.375rem', fontWeight: 600, letterSpacing: '-0.01em' }}>Perlu Tindakan</Typography>
        <Typography variant="body1" color="text.secondary">{items.length} dokumen</Typography>
        {items.length > MAKS_ITEM && (
          <Button size="small" onClick={onLihatSemua} endIcon={<IconChevronRight size={16} />} sx={{ ml: 'auto', fontWeight: 600 }}>
            Lihat semua
          </Button>
        )}
      </Box>

      <Card elevation={0} sx={(theme) => ({ ...permukaanGlass(theme), borderRadius: RADIUS_DASBOR, p: { xs: 1, sm: 1.5 } })}>
        {tampil.length === 0 ? (
          <KeadaanKosong positif icon={IconChecks} title="Tidak ada yang perlu diunggah">
            Semua perangkat ajar yang bisa diunggah sudah Anda kirim.
          </KeadaanKosong>
        ) : (
          tampil.map(({ penugasan, dokumen }) => {
            const revisi = dokumen.status === STATUS_PERANGKAT.PERLU_REVISI;
            const dibuka = isKunciDibuka(dokumen);
            const batas = dibuka ? dokumen.kunci_dibuka.sampai : dokumen.deadline;
            return (
              <Box
                key={`${penugasan.id}-${dokumen.jenis?.kode}`}
                sx={(theme) => ({
                  display: 'grid',
                  gridTemplateColumns: { xs: '44px minmax(0, 1fr)', sm: '44px minmax(0, 1fr) auto' },
                  alignItems: 'center',
                  columnGap: 2,
                  rowGap: 1,
                  px: { xs: 1, sm: 1.5 },
                  py: 1.25,
                  borderRadius: '16px',
                  transition: 'background-color .15s',
                  '&:hover': { bgcolor: sorotKaca(theme) },
                })}
              >
                <Box aria-hidden sx={(theme) => ubinIkon(theme, revisi ? '#D9480F' : '#5E5CE6', 44)}>
                  <IconFileText size={22} stroke={1.6} />
                </Box>
                <Box sx={{ minWidth: 0 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                    <Typography variant="body1" sx={{ fontWeight: 600 }}>{dokumen.jenis?.label}</Typography>
                    {revisi && <Typography component="span" variant="body2" sx={{ color: 'error.main', fontWeight: 600 }}>Perlu revisi</Typography>}
                    {dibuka && <Typography component="span" variant="body2" sx={{ color: 'warning.dark', fontWeight: 600 }}>Akses dibuka Waka</Typography>}
                  </Box>
                  <Typography variant="body2" color="text.secondary" noWrap>
                    {labelPenugasan(penugasan)}
                    {batas && ` · ${dibuka ? 'dibuka s.d.' : 'deadline'} ${formatTanggalWaktu(batas, timezone)} (${sisaWaktuDeadline(batas)})`}
                  </Typography>
                  {revisi && dokumen.feedback_terakhir?.catatan && (
                    <Typography variant="body2" sx={{ color: 'error.dark', mt: 0.25 }} noWrap>
                      “{dokumen.feedback_terakhir.catatan}”
                    </Typography>
                  )}
                </Box>
                <Button
                  onClick={() => onUnggah(penugasan, dokumen)}
                  startIcon={<IconUpload size={16} />}
                  sx={(theme) => ({
                    gridColumn: { xs: '2', sm: 'auto' },
                    justifySelf: { xs: 'start', sm: 'end' },
                    minHeight: 40,
                    px: 2,
                    borderRadius: '999px',
                    fontWeight: 600,
                    whiteSpace: 'nowrap',
                    color: revisi ? 'error.dark' : 'text.primary',
                    bgcolor: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.08)' : '#fff',
                    boxShadow: theme.palette.mode === 'dark' ? 'none' : '0 4px 14px rgba(76,84,180,0.12)',
                    '&:hover': { bgcolor: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.14)' : '#fff', boxShadow: '0 8px 20px rgba(94,92,230,0.2)' },
                  })}
                >
                  {revisi ? 'Unggah ulang' : 'Unggah'}
                </Button>
              </Box>
            );
          })
        )}
      </Card>
    </Box>
  );
};

PerluTindakanCard.propTypes = {
  items: PropTypes.array.isRequired,
  timezone: PropTypes.string,
  onUnggah: PropTypes.func.isRequired,
  onLihatSemua: PropTypes.func.isRequired,
};

export default PerluTindakanCard;
