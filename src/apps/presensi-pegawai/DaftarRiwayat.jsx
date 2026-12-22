import PropTypes from 'prop-types';
import { useSelector } from 'react-redux';
import { Box, Button, Typography } from '@mui/material';
import { IconEdit } from '@tabler/icons-react';
import ChipStatusPresensi from './ChipStatusPresensi';
import { adalahTanpaKeterangan, adalahTanpaPulang, barisTampilan, formatTanggal } from './aturanPresensi';
import { pilihLabelJabatanKepalaKecil } from '../../utils/sekolahSesi';

const Butir = ({ label, nilai }) => (
  <Box sx={{ minWidth: 0 }}>
    <Typography variant="caption" color="text.secondary" component="div">{label}</Typography>
    <Typography variant="body2" sx={{ fontWeight: 600 }}>{nilai ?? '-'}</Typography>
  </Box>
);
Butir.propTypes = { label: PropTypes.string, nilai: PropTypes.node };

/**
 * Daftar per tanggal (urutan dari server). Satu kolom di ponsel 360 px, tanpa gulir mendatar.
 * `tampilkanAlasanKoreksi`: layar pegawai menampilkan kalimat dan alasan koreksi; layar kepala sekolah hanya penanda.
 * `onKoreksi` (opsional) menambah tombol Koreksi per baris untuk kepala sekolah.
 */
const DaftarRiwayat = ({ daftar, zona, tampilkanAlasanKoreksi = false, onKoreksi }) => {
  const jabatanKecil = useSelector(pilihLabelJabatanKepalaKecil);
  return (
    <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'grid', gap: 1.5 }}>
      {daftar.map((baris) => {
        const t = barisTampilan(baris, zona);
        return (
          <Box
            component="li"
            // Satu baris per tanggal. `id` bernilai null untuk hari tanpa catatan lalu berganti sesudah koreksi; key berubah
            // akan melepas tombol pemicu dari DOM dan memutus pemulihan fokus dialog bertumpuk.
            key={baris.tanggal}
            sx={{ border: '1px solid', borderColor: 'grey.300', borderRadius: '8px', p: 2, bgcolor: 'background.paper' }}
          >
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1, flexWrap: 'wrap', mb: 1.5 }}>
              <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>{formatTanggal(baris.tanggal)}</Typography>
              <ChipStatusPresensi status={t.status} tanpaKeterangan={adalahTanpaKeterangan(baris)} tanpaPulang={adalahTanpaPulang(baris)} />
            </Box>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 1.5 }}>
              <Butir label="Masuk" nilai={t.masuk} />
              <Butir label="Pulang" nilai={t.pulang} />
              <Butir label="Terlambat" nilai={t.terlambat} />
            </Box>
            {(t.lokasi || t.tanda.length > 0) && (
              <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>
                {[t.lokasi, ...t.tanda].filter(Boolean).join(' | ')}
              </Typography>
            )}
            {t.dikoreksi && (
              <Box sx={{ mt: 1.5, borderLeft: '3px solid', borderColor: 'info.main', pl: 1.5 }}>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {tampilkanAlasanKoreksi ? `Dikoreksi oleh ${jabatanKecil}` : 'Dikoreksi'}
                </Typography>
                {tampilkanAlasanKoreksi && baris.koreksi?.alasan && (
                  <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
                    Alasan: {baris.koreksi.alasan}
                  </Typography>
                )}
              </Box>
            )}
            {onKoreksi && (
              <Box sx={{ mt: 1.5 }}>
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<IconEdit size={16} aria-hidden="true" />}
                  onClick={(e) => onKoreksi(baris, e.currentTarget)}
                  sx={{ minHeight: 44 }}
                >
                  Koreksi
                </Button>
              </Box>
            )}
          </Box>
        );
      })}
    </Box>
  );
};

DaftarRiwayat.propTypes = {
  daftar: PropTypes.array.isRequired,
  zona: PropTypes.string,
  tampilkanAlasanKoreksi: PropTypes.bool,
  onKoreksi: PropTypes.func,
};

export default DaftarRiwayat;
