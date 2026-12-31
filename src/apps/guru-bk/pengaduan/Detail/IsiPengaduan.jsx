import PropTypes from 'prop-types';
import { Box } from '@mui/material';
import { IconShieldLock } from '@tabler/icons-react';
import { metaStatusPengaduan } from 'src/components/pengaduan-bk/pengaduanConfig';
import { formatTanggalWaktu } from 'src/components/perangkat-ajar/perangkatAjarConfig';
import { LabelStatusPengaduan, TagUrgensi } from '../PapanPengaduan';
import { FONT_JUDUL, RADIUS, useToken } from '../../tampilan/tokenBk';
import { Bagian } from './bagianLaci';

/** Isi pengaduan apa adanya dari pelapor anonim (rancangan .ad-isi). */
const IsiPengaduan = ({ pengaduan: p, timezone }) => {
  const t = useToken();
  return (
    <Bagian>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px 12px' }}>
        <Box component="h2" sx={{ m: 0, font: `600 17px/1.5 ${FONT_JUDUL}` }}>{p.kategori?.label}</Box>
        <TagUrgensi kode={p.urgensi?.kode} />
        <LabelStatusPengaduan kode={p.status?.kode} label={metaStatusPengaduan(p.status?.kode).label} />
      </Box>
      <Box component="p" sx={{ m: '8px 0 0', fontSize: 13, lineHeight: 1.6, color: t.t5 }}>
        Tiket {p.kode_tiket} · masuk {formatTanggalWaktu(p.dibuat_pada, timezone)}
        {p.tingkat ? ` · pelapor dari tingkat ${p.tingkat}` : ''}
      </Box>
      <Box component="p" sx={{ m: '16px 0 0', fontSize: 14, lineHeight: 1.75, whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>
        {p.isi}
      </Box>
      <Box component="p" sx={{ m: '12px 0 20px', fontSize: 14, lineHeight: 1.6, color: t.t7, overflowWrap: 'anywhere' }}>
        <Box component="b" sx={{ color: t.t9 }}>Lokasi kejadian:</Box> {p.lokasi || '-'}
      </Box>
      <Box
        sx={{ display: 'flex', alignItems: 'flex-start', gap: '12px', p: '14px 16px', borderRadius: `${RADIUS}px`, bgcolor: t.m50, fontSize: 14, lineHeight: 1.7, color: t.t7, '& svg': { flex: '0 0 16px', mt: '3px', color: t.m600 } }}
      >
        <IconShieldLock size={16} aria-hidden="true" />
        <span>Pelapor anonim. Jangan mencoba mengidentifikasi pelapor; fokus pada penanganan kejadian.</span>
      </Box>
    </Bagian>
  );
};

IsiPengaduan.propTypes = { pengaduan: PropTypes.object.isRequired, timezone: PropTypes.string };

export default IsiPengaduan;
