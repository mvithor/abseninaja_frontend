import { useState } from 'react';
import PropTypes from 'prop-types';
import { Box } from '@mui/material';
import PilihanChip from './PilihanChip';
import KolomTeks from './KolomTeks';

const LAINNYA = '__lainnya__';

// Pilihan pekerjaan dari daftar umum + "Lainnya" yang membuka kolom teks.
const PilihPekerjaan = ({ opsi, nilai, onChange, aksen, label }) => {
  const dalamDaftar = opsi.includes(nilai);
  const [modeLain, setModeLain] = useState(Boolean(nilai) && !dalamDaftar);
  const aktif = modeLain ? LAINNYA : dalamDaftar ? nilai : '';

  return (
    <Box>
      <PilihanChip
        ariaLabel={label}
        aksen={aksen}
        nilai={aktif}
        opsi={[...opsi.map((p) => ({ kode: p, label: p })), { kode: LAINNYA, label: 'Lainnya…' }]}
        onChange={(kode) => {
          if (kode === LAINNYA) {
            setModeLain(true);
            if (dalamDaftar) onChange('');
          } else {
            setModeLain(false);
            onChange(kode);
          }
        }}
      />
      {modeLain && (
        <Box sx={{ mt: 1.25 }}>
          <KolomTeks nilai={dalamDaftar ? '' : nilai} onChange={onChange} placeholder="Tulis pekerjaannya" label={`${label} (tulis sendiri)`} aksen={aksen} />
        </Box>
      )}
    </Box>
  );
};

PilihPekerjaan.propTypes = {
  opsi: PropTypes.arrayOf(PropTypes.string).isRequired,
  nilai: PropTypes.string,
  onChange: PropTypes.func.isRequired,
  aksen: PropTypes.string.isRequired,
  label: PropTypes.string.isRequired,
};

export default PilihPekerjaan;
