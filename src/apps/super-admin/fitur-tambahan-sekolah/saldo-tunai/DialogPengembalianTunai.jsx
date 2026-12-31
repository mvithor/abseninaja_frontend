import { useState } from 'react';
import PropTypes from 'prop-types';
import {
  Alert, Box, Button, Checkbox, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel,
  FormHelperText, Typography,
} from '@mui/material';
import CustomFormLabel from 'src/components/forms/theme-elements/CustomFormLabel';
import CustomOutlinedInput from 'src/components/forms/theme-elements/CustomOutlinedInput';
import { formatRupiah } from '../../../admin-kantin/kantin';
import { BATAS_TUNAI, periksaIsian } from './saldoTunai';

/**
 * Konfirmasi satu pengembalian tunai. `murid` selalu data terbaru dari daftar (null bila sudah tidak ada di sana). Persetujuan
 * (centang) dipegang layar, karena layar yang tahu kapan datanya berubah. `memeriksaUlang`: daftar sedang disegarkan di latar;
 * formulir tetap tampil, tetapi belum dapat dikirim.
 */
const DialogPengembalianTunai = ({
  murid, tahap, disetujui, memeriksaUlang, sibuk, galat, onSetujui, onKirim, onTutup, onPeriksaUlang,
}) => {
  const [bukti, setBukti] = useState('');
  const [catatan, setCatatan] = useState('');
  const [galatIsian, setGalatIsian] = useState({});

  const siap = tahap === 'siap' && Boolean(murid);
  const nominal = siap ? formatRupiah(murid.saldo) : '';
  const bolehKirim = siap && disetujui && !memeriksaUlang && !sibuk;

  const tutup = () => {
    if (!sibuk) onTutup();
  };

  const kirim = (e) => {
    e.preventDefault();
    if (!bolehKirim) return;
    const salah = periksaIsian({ bukti, catatan });
    setGalatIsian(salah);
    if (Object.keys(salah).length === 0) onKirim({ bukti, catatan });
  };

  return (
    <Dialog open onClose={tutup} fullWidth maxWidth="sm" aria-labelledby="judul-pengembalian-tunai">
      <Box component="form" onSubmit={kirim} noValidate>
        <DialogTitle id="judul-pengembalian-tunai">Catat Pengembalian Tunai</DialogTitle>
        <DialogContent dividers>
          {galat && <Alert severity="error" sx={{ mb: 2, overflowWrap: 'anywhere' }}>{galat}</Alert>}

          {tahap === 'memeriksa' && (
            <Box role="status" sx={{ display: 'flex', alignItems: 'center', gap: 2, py: 2 }}>
              <CircularProgress size={24} />
              <Typography>Memeriksa saldo terbaru...</Typography>
            </Box>
          )}

          {tahap === 'gagal' && (
            <Alert severity="error" action={<Button color="inherit" size="small" onClick={onPeriksaUlang}>Coba lagi</Button>}>
              Saldo terbaru gagal dimuat, jadi pengembalian belum dapat dicatat.
            </Alert>
          )}

          {tahap === 'siap' && !murid && (
            <Alert severity="warning">
              Murid ini tidak ada lagi di daftar. Saldonya mungkin sudah dikembalikan, dompetnya dibekukan, atau ada pengajuan
              pengembalian. Jangan serahkan uang.
            </Alert>
          )}

          {siap && (
            <>
              <Typography>Nama: <strong>{murid.nama_siswa || '-'}</strong></Typography>
              <Typography>NISN: <strong>{murid.nis || '-'}</strong></Typography>
              <Typography>Sekolah: <strong>{murid.nama_sekolah || '-'}</strong></Typography>
              <Typography variant="h5" sx={{ mt: 1, mb: 2 }}>{nominal}</Typography>

              <Alert severity="warning">
                Catat dulu, baru serahkan uang. Uang diserahkan hanya sesudah layar menyatakan tercatat. Seluruh saldo murid akan
                menjadi Rp 0 dan pencatatan ini tidak dapat dibatalkan dari layar ini.
              </Alert>

              <CustomFormLabel htmlFor="bukti_penyerahan">Nomor kuitansi (wajib)</CustomFormLabel>
              <CustomOutlinedInput
                id="bukti_penyerahan"
                value={bukti}
                onChange={(e) => setBukti(e.target.value)}
                placeholder="Contoh: KW-001"
                disabled={sibuk}
                error={Boolean(galatIsian.bukti)}
                aria-describedby="keterangan_bukti"
                fullWidth
                required
              />
              <FormHelperText id="keterangan_bukti" error={Boolean(galatIsian.bukti)}>
                {galatIsian.bukti || `Siapkan kuitansinya sebelum mencatat. ${BATAS_TUNAI.BUKTI_MIN} sampai ${BATAS_TUNAI.BUKTI_MAX} karakter.`}
              </FormHelperText>

              <CustomFormLabel htmlFor="catatan_pengembalian">Catatan (opsional)</CustomFormLabel>
              <CustomOutlinedInput
                id="catatan_pengembalian"
                value={catatan}
                onChange={(e) => setCatatan(e.target.value)}
                disabled={sibuk}
                error={Boolean(galatIsian.catatan)}
                aria-describedby="keterangan_catatan"
                multiline
                rows={2}
                fullWidth
              />
              <FormHelperText id="keterangan_catatan" error={Boolean(galatIsian.catatan)}>
                {galatIsian.catatan || `Paling banyak ${BATAS_TUNAI.CATATAN_MAX} karakter.`}
              </FormHelperText>

              <FormControlLabel
                sx={{ mt: 2 }}
                control={(
                  <Checkbox
                    checked={disetujui}
                    disabled={sibuk}
                    onChange={(e) => onSetujui(e.target.checked)}
                  />
                )}
                label={`Pengembalian ${nominal} akan dicatat`}
              />
            </>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={tutup} disabled={sibuk}>{siap ? 'Batal' : 'Tutup'}</Button>
          {siap && (
            <Button
              type="submit"
              variant="contained"
              disabled={!bolehKirim}
              startIcon={sibuk || memeriksaUlang ? <CircularProgress size={16} color="inherit" /> : null}
            >
              {sibuk && 'Mencatat...'}
              {!sibuk && (memeriksaUlang ? 'Memeriksa saldo...' : `Catat ${nominal}`)}
            </Button>
          )}
        </DialogActions>
      </Box>
    </Dialog>
  );
};

DialogPengembalianTunai.propTypes = {
  murid: PropTypes.object,
  tahap: PropTypes.oneOf(['memeriksa', 'siap', 'gagal']).isRequired,
  disetujui: PropTypes.bool.isRequired,
  memeriksaUlang: PropTypes.bool.isRequired,
  sibuk: PropTypes.bool.isRequired,
  galat: PropTypes.string,
  onSetujui: PropTypes.func.isRequired,
  onKirim: PropTypes.func.isRequired,
  onTutup: PropTypes.func.isRequired,
  onPeriksaUlang: PropTypes.func.isRequired,
};

export default DialogPengembalianTunai;
