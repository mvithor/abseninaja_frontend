import { useState } from 'react';
import PropTypes from 'prop-types';
import PilihanDaftar from './PilihanDaftar';
import KolomTeks from './KolomTeks';

const LAINNYA = '__lainnya__';

// Pilihan pekerjaan dari daftar umum + "Lainnya" yang membuka kolom teks.
const PilihPekerjaan = ({ id, opsi, nilai, onChange, label, galat }) => {
  const dalamDaftar = opsi.includes(nilai);
  const [modeLain, setModeLain] = useState(Boolean(nilai) && !dalamDaftar);
  const aktif = modeLain ? LAINNYA : dalamDaftar ? nilai : '';

  return (
    <>
      <PilihanDaftar
        id={id}
        label={label}
        galat={galat}
        nilai={aktif}
        opsi={[...opsi.map((p) => ({ kode: p, label: p })), { kode: LAINNYA, label: 'Lainnya (tulis sendiri)' }]}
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
        <div className="dalain">
          <KolomTeks nilai={dalamDaftar ? '' : nilai} onChange={onChange} placeholder="Tulis pekerjaannya" label={`${label} (tulis sendiri)`} galat={galat} />
        </div>
      )}
    </>
  );
};

PilihPekerjaan.propTypes = {
  id: PropTypes.string.isRequired,
  opsi: PropTypes.arrayOf(PropTypes.string).isRequired,
  nilai: PropTypes.string,
  onChange: PropTypes.func.isRequired,
  label: PropTypes.string.isRequired,
  galat: PropTypes.string,
};

export default PilihPekerjaan;
