import { useId } from 'react';
import PropTypes from 'prop-types';
import { Alert, Box, Button, Skeleton, Typography } from '@mui/material';
import { teksDiperbarui } from '../aturanKepalaSekolah';
import { GAYA_KARTU } from './gaya';
import InfoCaraHitung from './InfoCaraHitung';

export const PESAN_HASIL_TERSIMPAN = 'Pembaruan terakhir gagal, angka di bawah hasil tersimpan sebelumnya.';

/** Galat satu kartu: pesan dari server (atau teks baku) dan "Coba lagi" yang memuat ulang hanya kueri kartu ini. */
export const GalatKartu = ({ pesan, onUlang, terkunci = false }) => (
  <Alert
    severity="error"
    role="alert"
    sx={{ alignItems: 'center' }}
    action={onUlang ? <Button color="inherit" size="small" onClick={onUlang} disabled={terkunci}>Coba lagi</Button> : null}
  >
    {pesan}
  </Alert>
);

GalatKartu.propTypes = { pesan: PropTypes.string.isRequired, onUlang: PropTypes.func, terkunci: PropTypes.bool };

/**
 * Kartu dashboard: judul, ikon info cara hitung, isi (memuat, galat, atau `children`), lalu sumber dan waktu pembaruan.
 * `meta` memuat `sumber`, `diperbarui_pada`, `zona`, dan `cara_hitung` dari server; tidak dihitung ulang di klien.
 * Saat galat, isi hasil disembunyikan. Bila ada hasil yang dipertahankan dari pengambilan sebelumnya (`hasilTersimpan`),
 * isi tetap tampil bersama pernyataan bahwa pembaruan terakhir gagal, supaya angka lama tidak disajikan diam-diam.
 * Kontrol masukan (mis. pemilih tanggal) diletakkan di luar kartu oleh pemakai.
 */
const KartuDashboard = ({
  judul, meta, memuat = false, galat = '', onUlang, ulangTerkunci = false, aksi, tinggiMuat = 72, hasilTersimpan = false, refJudul,
  children,
}) => {
  const idJudul = useId();
  const diperbarui = teksDiperbarui(meta);
  const sumber = typeof meta?.sumber === 'string' && meta.sumber.trim() ? `Sumber: ${meta.sumber.trim()}` : null;
  const keterangan = [sumber, diperbarui].filter(Boolean).join(' · ');

  return (
    <Box component="section" aria-labelledby={idJudul} aria-busy={memuat || undefined} sx={{ ...GAYA_KARTU, height: '100%' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, mb: 1.5 }}>
        {/* `refJudul` (opsional): judul dapat difokuskan secara terprogram, mis. sebagai tujuan fokus cadangan sesudah memuat. */}
        <Typography
          id={idJudul}
          component="h2"
          variant="subtitle1"
          fontWeight={600}
          ref={refJudul}
          tabIndex={refJudul ? -1 : undefined}
          sx={refJudul ? { outline: 'none' } : undefined}
        >
          {judul}
        </Typography>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, flexShrink: 0 }}>
          {aksi}
          <InfoCaraHitung judul={judul} teks={meta?.cara_hitung} />
        </Box>
      </Box>
      {memuat && <Skeleton variant="rounded" height={tinggiMuat} />}
      {!memuat && galat && <GalatKartu pesan={galat} onUlang={onUlang} terkunci={ulangTerkunci} />}
      {!memuat && galat && hasilTersimpan && (
        <Alert severity="warning" sx={{ mt: 1.5, mb: 1.5 }}>{PESAN_HASIL_TERSIMPAN}</Alert>
      )}
      {!memuat && (!galat || hasilTersimpan) && children}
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
  ulangTerkunci: PropTypes.bool,
  aksi: PropTypes.node,
  tinggiMuat: PropTypes.number,
  hasilTersimpan: PropTypes.bool,
  refJudul: PropTypes.oneOfType([PropTypes.func, PropTypes.shape({ current: PropTypes.any })]),
  children: PropTypes.node,
};

export default KartuDashboard;
