import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { Alert, Typography } from '@mui/material';
import Grid from '@mui/material/Grid';
import CustomFormLabel from 'src/components/forms/theme-elements/CustomFormLabel';
import PemilihTanggal from 'src/components/forms/pemilih/PemilihTanggal';
import { adalahTanggalSah, tanggalKeYMD } from 'src/components/forms/pemilih/formatPemilih';
import { PENANDA_TANGGAL_TIDAK_SAH } from './tanggalSemester.js';
import { tanggalUntukPemilih } from './tanggalUntukPemilih.js';

const KOLOM = [
  { name: 'tanggal_mulai', label: 'Tanggal mulai' },
  { name: 'tanggal_selesai', label: 'Tanggal selesai' },
];

/** Dua isian tanggal semester (item Grid) beserta keterangan dan pesan penahan yang menetap. */
export default function IsianTanggalSemester({ nilai, onChange, disabled = false, keterangan = '', galat = '' }) {
  const galatRef = useRef(null);
  const [mentah, setMentah] = useState({});
  useEffect(() => {
    if (galat) galatRef.current?.scrollIntoView?.({ block: 'nearest' });
  }, [galat]);

  return (
    <>
      {KOLOM.map(({ name, label }) => (
        <Grid key={name} size={{ xs: 12, md: 6 }}>
          <CustomFormLabel htmlFor={name} sx={{ mt: 1.85 }}>{label}</CustomFormLabel>
          <PemilihTanggal
            id={name}
            name={name}
            value={tanggalUntukPemilih(nilai[name], mentah[name])}
            onChange={(tanggal) => {
              setMentah((lama) => ({ ...lama, [name]: tanggal }));
              // Date tak sah (diketik sebagian atau 31/02) ditandai agar induk menahan simpan; kosong tetap ''.
              const tidakSah = tanggal instanceof Date && !adalahTanggalSah(tanggal);
              onChange({ target: { name, value: tidakSah ? PENANDA_TANGGAL_TIDAK_SAH : (tanggalKeYMD(tanggal) ?? '') } });
            }}
            disabled={disabled}
          />
        </Grid>
      ))}
      {keterangan && (
        <Grid size={{ xs: 12 }}>
          <Typography variant="caption" color="text.secondary">{keterangan}</Typography>
        </Grid>
      )}
      {galat && (
        <Grid size={{ xs: 12 }}>
          <Alert ref={galatRef} severity="error">{galat}</Alert>
        </Grid>
      )}
    </>
  );
}

IsianTanggalSemester.propTypes = {
  nilai: PropTypes.shape({ tanggal_mulai: PropTypes.string, tanggal_selesai: PropTypes.string }).isRequired,
  onChange: PropTypes.func.isRequired,
  disabled: PropTypes.bool,
  keterangan: PropTypes.string,
  galat: PropTypes.string,
};
