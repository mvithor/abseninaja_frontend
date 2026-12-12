// Isian objek jam (jam masuk, jam pulang, toleransi, hari kerja). Dipakai form jam bawaan dan dialog jam kerja.
import PropTypes from 'prop-types';
import { Box, Checkbox, FormControlLabel, FormGroup, FormHelperText } from '@mui/material';
import CustomTextField from 'src/components/forms/theme-elements/CustomTextField';
import CustomFormLabel from 'src/components/forms/theme-elements/CustomFormLabel';
import PemilihJam from 'src/components/forms/pemilih/PemilihJam';
import { hmKeTanggal, jamKeHM } from 'src/components/forms/pemilih/formatPemilih';
import { PILIHAN_HARI } from '../aturanJamKerja';

const IsianJam = ({ idDasar, isian, galat = {}, disabled = false, onUbah, awalanGalat = '' }) => {
  const g = (kunci) => galat[`${awalanGalat}${kunci}`];
  const ubahHari = (hari, dipilih) => {
    const berikut = dipilih ? [...isian.hari_kerja, hari] : isian.hari_kerja.filter((h) => h !== hari);
    onUbah({ hari_kerja: [...new Set(berikut)].sort((a, b) => a - b) });
  };
  return (
    <>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, columnGap: 2 }}>
        <Box>
          <CustomFormLabel htmlFor={`${idDasar}-masuk`}>Jam masuk</CustomFormLabel>
          <PemilihJam
            id={`${idDasar}-masuk`}
            value={hmKeTanggal(isian.jam_masuk)}
            onChange={(d) => onUbah({ jam_masuk: jamKeHM(d) ?? '' })}
            disabled={disabled}
            error={Boolean(g('jam_masuk'))}
            helperText={g('jam_masuk')}
          />
        </Box>
        <Box>
          <CustomFormLabel htmlFor={`${idDasar}-pulang`}>Jam pulang</CustomFormLabel>
          <PemilihJam
            id={`${idDasar}-pulang`}
            value={hmKeTanggal(isian.jam_pulang)}
            onChange={(d) => onUbah({ jam_pulang: jamKeHM(d) ?? '' })}
            disabled={disabled}
            error={Boolean(g('jam_pulang'))}
            helperText={g('jam_pulang')}
          />
        </Box>
      </Box>

      <CustomFormLabel htmlFor={`${idDasar}-toleransi`}>Toleransi keterlambatan (menit)</CustomFormLabel>
      <CustomTextField
        id={`${idDasar}-toleransi`}
        fullWidth
        value={isian.toleransi_menit}
        onChange={(e) => onUbah({ toleransi_menit: e.target.value })}
        disabled={disabled}
        inputProps={{ inputMode: 'numeric' }}
        error={Boolean(g('toleransi_menit'))}
        helperText={g('toleransi_menit') ?? 'Pegawai yang masuk melewati batas ini ditandai terlambat (0 sampai 1439).'}
      />

      <Box component="fieldset" sx={{ border: 0, p: 0, m: 0, mt: 3, minWidth: 0 }}>
        <Box component="legend" sx={{ typography: 'subtitle1', fontWeight: 600, mb: 0.5, p: 0 }}>Hari kerja</Box>
        <FormGroup row sx={{ columnGap: 1 }}>
          {PILIHAN_HARI.map((hari) => (
            <FormControlLabel
              key={hari.nilai}
              sx={{ minHeight: 44, mr: 2 }}
              control={(
                <Checkbox
                  checked={isian.hari_kerja.includes(hari.nilai)}
                  onChange={(e) => ubahHari(hari.nilai, e.target.checked)}
                  disabled={disabled}
                />
              )}
              label={hari.label}
            />
          ))}
        </FormGroup>
        {g('hari_kerja') && <FormHelperText error role="alert">{g('hari_kerja')}</FormHelperText>}
      </Box>
    </>
  );
};

IsianJam.propTypes = {
  idDasar: PropTypes.string.isRequired,
  isian: PropTypes.object.isRequired,
  galat: PropTypes.object,
  disabled: PropTypes.bool,
  onUbah: PropTypes.func.isRequired,
  awalanGalat: PropTypes.string,
};

export default IsianJam;
