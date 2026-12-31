// "Catatan Admin" pada halaman ubah izin: penghitung n/500 sebaris dengan label (tinggi halaman tetap). Ketikan dibatasi
// 500; catatan lama yang lebih panjang tampil utuh dan tidak dipotong, dengan pesan supaya dipendekkan.
import PropTypes from 'prop-types';
import { Box, FormHelperText, Typography } from '@mui/material';
import CustomFormLabel from 'src/components/forms/theme-elements/CustomFormLabel';
import CustomOutlinedInput from 'src/components/forms/theme-elements/CustomOutlinedInput';
import { CATATAN_MAKS, PESAN_CATATAN_PANJANG, catatanTerlaluPanjang } from './catatanIzin.js';

const IsianCatatanAdmin = ({ nilai, onChange }) => {
  const panjang = catatanTerlaluPanjang(nilai);
  return (
    <>
      <Box sx={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 1 }}>
        <CustomFormLabel htmlFor="catatan_admin" sx={{ mt: 1.5 }}>Catatan Admin</CustomFormLabel>
        <Typography id="catatan_admin-hitung" variant="caption" color={panjang ? 'error' : 'text.secondary'} sx={{ mb: '5px' }}>
          {`${nilai.length}/${CATATAN_MAKS}`}
        </Typography>
      </Box>
      <CustomOutlinedInput
        id="catatan_admin"
        name="catatan_admin"
        value={nilai}
        onChange={onChange}
        error={panjang}
        inputProps={{
          // Peramban tidak memotong nilai yang sudah lebih panjang; hanya penambahan yang ditahan.
          maxLength: CATATAN_MAKS,
          'aria-describedby': panjang ? 'catatan_admin-hitung catatan_admin-galat' : 'catatan_admin-hitung',
        }}
        fullWidth
        multiline
        minRows={2}
      />
      {panjang && <FormHelperText id="catatan_admin-galat" error role="alert">{PESAN_CATATAN_PANJANG}</FormHelperText>}
    </>
  );
};

IsianCatatanAdmin.propTypes = { nilai: PropTypes.string.isRequired, onChange: PropTypes.func.isRequired };

export default IsianCatatanAdmin;
