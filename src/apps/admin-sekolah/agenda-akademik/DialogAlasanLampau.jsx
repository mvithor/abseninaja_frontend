import { useState } from 'react';
import PropTypes from 'prop-types';
import { Box, FormHelperText } from '@mui/material';
import DialogKonfirmasi from 'src/components/dialog/DialogKonfirmasi';
import CustomFormLabel from 'src/components/forms/theme-elements/CustomFormLabel';
import CustomOutlinedInput from 'src/components/forms/theme-elements/CustomOutlinedInput';
import { PANJANG_ALASAN } from 'src/apps/agenda-akademik/aturanAgenda';

const TEKS = {
  simpan: { judul: 'Simpan perubahan pada tanggal lampau?', tombol: 'Simpan' },
  hapus: { judul: 'Hapus agenda pada tanggal lampau?', tombol: 'Hapus' },
};

/** Konfirmasi wajib beralasan. Dipasang hanya selama ada permintaan yang menunggu, jadi alasan selalu mulai kosong. */
const DialogAlasanLampau = ({ hapus = false, sibuk = false, onKonfirmasi, onTutup }) => {
  const [alasan, setAlasan] = useState('');
  const sah = alasan.trim().length >= PANJANG_ALASAN.min;
  const teks = hapus ? TEKS.hapus : TEKS.simpan;

  return (
    <DialogKonfirmasi
      buka
      judul={teks.judul}
      isi="Agenda ini mencakup tanggal yang sudah lewat. Catatan kehadiran yang sudah ada tidak diubah."
      tombol={teks.tombol}
      sibuk={sibuk}
      bisaKonfirmasi={sah}
      onKonfirmasi={() => { if (sah) onKonfirmasi(alasan.trim()); }}
      onTutup={onTutup}
    >
      <Box>
        <CustomFormLabel htmlFor="alasan-lampau" sx={{ mt: 2 }}>Alasan perubahan</CustomFormLabel>
        <CustomOutlinedInput
          id="alasan-lampau"
          value={alasan}
          onChange={(e) => setAlasan(e.target.value)}
          inputProps={{ maxLength: PANJANG_ALASAN.maks }}
          multiline
          rows={2}
          fullWidth
          required
          autoFocus
        />
        <FormHelperText>{`Wajib diisi, minimal ${PANJANG_ALASAN.min} huruf.`}</FormHelperText>
      </Box>
    </DialogKonfirmasi>
  );
};

DialogAlasanLampau.propTypes = {
  hapus: PropTypes.bool,
  sibuk: PropTypes.bool,
  onKonfirmasi: PropTypes.func.isRequired,
  onTutup: PropTypes.func.isRequired,
};

export default DialogAlasanLampau;
