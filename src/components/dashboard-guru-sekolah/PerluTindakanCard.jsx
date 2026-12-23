import PropTypes from 'prop-types';
import { Box, Button, Card, Typography } from '@mui/material';
import { IconChecks, IconChevronRight, IconFileText, IconUpload } from '@tabler/icons-react';
import KeadaanKosong from 'src/components/dashboard-guru-bk/KeadaanKosong';
import { permukaanGlass, sorotKaca } from 'src/components/glass/glassGaya';
import { merahTeks, RADIUS_DASBOR, ubinIkon } from 'src/components/glass/gayaDasbor';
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
            Semua perangkat ajar yang bisa diunggah sudah terkirim.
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
                    {dibuka && <Typography component="span" variant="body2" sx={{ color: 'text.primary', fontWeight: 600 }}>Akses dibuka Waka</Typography>}
                  </Box>
                  <Typography variant="body2" color="text.secondary" noWrap>
                    {labelPenugasan(penugasan)}
                    {batas && ` · ${dibuka ? 'dibuka s.d.' : 'tenggat'} ${formatTanggalWaktu(batas, timezone)} (${sisaWaktuDeadline(batas)})`}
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
                  sx={({ palette }) => {
                    // Warna wajib diulang di hover karena tema mengisi tombol text dengan `contrastText`.
                    const warna = revisi ? merahTeks(palette) : palette.text.primary;
                    return {
                      gridColumn: { xs: '2', sm: 'auto' },
                      justifySelf: { xs: 'start', sm: 'end' },
                      minHeight: 40,
                      px: 2,
                      borderRadius: '999px',
                      fontWeight: 600,
                      whiteSpace: 'nowrap',
                      color: warna,
                      bgcolor: 'background.paper',
                      border: '1px solid',
                      borderColor: 'divider',
                      '&:hover': { color: warna, bgcolor: 'action.hover' },
                    };
                  }}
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
