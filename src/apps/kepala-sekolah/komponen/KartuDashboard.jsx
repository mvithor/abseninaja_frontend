import { useId } from 'react';
import PropTypes from 'prop-types';
import { Alert, Box, Button, Skeleton, Typography } from '@mui/material';
import { teksDiperbarui } from '../aturanKepalaSekolah';
import { GAYA_KARTU } from './gaya';
import InfoCaraHitung from './InfoCaraHitung';

/** Galat satu kartu: pesan dari server (atau teks baku) dan "Coba lagi" yang memuat ulang hanya kueri kartu ini. */
export const GalatKartu = ({ pesan, onUlang }) => (
  <Alert
    severity="error"
    role="alert"
    sx={{ alignItems: 'center' }}
    action={onUlang ? <Button color="inherit" size="small" onClick={onUlang}>Coba lagi</Button> : null}
  >
    {pesan}
  </Alert>
);

GalatKartu.propTypes = { pesan: PropTypes.string.isRequired, onUlang: PropTypes.func };

/**
 * Kartu dashboard: judul, ikon info cara hitung, isi (memuat, galat, atau `children`), lalu sumber dan waktu pembaruan.
 * `meta` memuat `sumber`, `diperbarui_pada`, `zona`, dan `cara_hitung` dari server; tidak dihitung ulang di klien.
 * Saat galat, `children` tetap tampil (mis. pemilih tanggal agar masukan dapat diperbaiki) kecuali `isiSaatGalat` false,
 * untuk isi yang hanya bermakna bila datanya ada.
 */
const KartuDashboard = ({
  judul, meta, memuat = false, galat = '', onUlang, aksi, tinggiMuat = 72, isiSaatGalat = true, children,
}) => {
  const idJudul = useId();
  const diperbarui = teksDiperbarui(meta);
  const sumber = typeof meta?.sumber === 'string' && meta.sumber.trim() ? `Sumber: ${meta.sumber.trim()}` : null;
  const keterangan = [sumber, diperbarui].filter(Boolean).join(' · ');

  return (
    <Box component="section" aria-labelledby={idJudul} aria-busy={memuat || undefined} sx={{ ...GAYA_KARTU, height: '100%' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, mb: 1.5 }}>
        <Typography id={idJudul} component="h2" variant="subtitle1" fontWeight={600}>{judul}</Typography>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, flexShrink: 0 }}>
          {aksi}
          <InfoCaraHitung judul={judul} teks={meta?.cara_hitung} />
        </Box>
      </Box>
      {memuat && <Skeleton variant="rounded" height={tinggiMuat} />}
      {!memuat && galat && <GalatKartu pesan={galat} onUlang={onUlang} />}
      {!memuat && (!galat || isiSaatGalat) && children}
      {!memuat && keterangan && (
        <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 1.5 }}>
          {keterangan}
        </Typography>
      )}
    </Box>
  );
};

KartuDashboard.propTypes = {
  judul: PropTypes.string.isRequired,
  meta: PropTypes.shape({
    sumber: PropTypes.string, diperbarui_pada: PropTypes.string, zona: PropTypes.string, cara_hitung: PropTypes.string,
  }),
  memuat: PropTypes.bool,
  galat: PropTypes.string,
  onUlang: PropTypes.func,
  aksi: PropTypes.node,
  tinggiMuat: PropTypes.number,
  isiSaatGalat: PropTypes.bool,
  children: PropTypes.node,
};

export default KartuDashboard;
