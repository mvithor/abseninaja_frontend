// "Tampilkan untuk": Semua, satu tingkat, atau satu kelas. Bisa dicari karena sekolah besar punya ratusan kelas.
import { useMemo } from 'react';
import PropTypes from 'prop-types';
import { Autocomplete, TextField } from '@mui/material';
import { SARINGAN_SEMUA, opsiSaringan } from 'src/apps/agenda-akademik/aturanCakupan';

const samaOpsi = (a, b) => a.kunci === b.kunci;
const kelompokOpsi = (opsi) => opsi.grup;
const labelOpsi = (opsi) => opsi.label;
// Kelas tunggal bisa bernama sama dengan tingkatnya, jadi kunci tidak boleh dari label.
const kunciOpsi = (opsi) => opsi.kunci;

const PemilihSaringan = ({ sasaran, saringan = null, onUbah }) => {
  const opsi = useMemo(() => opsiSaringan(sasaran), [sasaran]);
  return (
    <Autocomplete
      size="small"
      disableClearable
      options={opsi}
      value={saringan ?? SARINGAN_SEMUA}
      groupBy={kelompokOpsi}
      getOptionLabel={labelOpsi}
      getOptionKey={kunciOpsi}
      isOptionEqualToValue={samaOpsi}
      noOptionsText="Tidak ada yang cocok"
      onChange={(_e, pilih) => onUbah(pilih?.jenis ? pilih : null)}
      renderInput={(params) => <TextField {...params} label="Tampilkan untuk" />}
      sx={{ width: { xs: '100%', sm: 220 } }}
    />
  );
};

PemilihSaringan.propTypes = {
  sasaran: PropTypes.shape({ tingkat: PropTypes.array.isRequired }).isRequired,
  saringan: PropTypes.shape({ kunci: PropTypes.string, jenis: PropTypes.string, label: PropTypes.string }),
  onUbah: PropTypes.func.isRequired,
};

export default PemilihSaringan;
