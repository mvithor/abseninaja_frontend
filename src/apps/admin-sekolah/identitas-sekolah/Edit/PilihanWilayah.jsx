import { useRef } from 'react';
import PropTypes from 'prop-types';
import { useQuery } from '@tanstack/react-query';
import { Alert, Autocomplete, Box, Button, FormHelperText, Typography } from '@mui/material';
import Grid from '@mui/material/Grid';
import { IconRefresh } from '@tabler/icons-react';
import CustomFormLabel from 'src/components/forms/theme-elements/CustomFormLabel';
import CustomTextField from 'src/components/forms/theme-elements/CustomTextField';
import axiosInstance from 'src/utils/axiosInstance';
import {
  TINGKAT_WILAYAH,
  keadaanDaftarWilayah,
  opsiKueriWilayah,
  opsiPilihanWilayah,
} from '../wilayahSekolah';

const tanpaKunci = (props) => {
  const sisa = { ...props };
  delete sisa.key;
  return sisa;
};

const IsianWilayah = ({ tingkat, wilayah, onPilih, terkunci }) => {
  const segarkanRef = useRef(false);
  const kodeInduk = tingkat.induk ? wilayah[tingkat.induk]?.kode ?? null : null;
  const kueri = useQuery(opsiKueriWilayah(axiosInstance, tingkat.kunci, kodeInduk, {
    segarkan: () => segarkanRef.current,
  }));
  const keadaan = keadaanDaftarWilayah({
    tingkat: tingkat.kunci,
    kodeInduk,
    data: kueri.data,
    fetchStatus: kueri.fetchStatus,
    isError: kueri.isError,
    galat: kueri.error,
  });
  const terpilih = wilayah[tingkat.kunci];
  const id = `identitas-wilayah-${tingkat.kunci}`;
  const bisaMuatUlang = ['kosong', 'galat', 'luring'].includes(keadaan.jenis);

  const muatUlang = async () => {
    segarkanRef.current = true;
    try {
      await kueri.refetch();
    } finally {
      segarkanRef.current = false;
    }
  };

  return (
    <Grid size={{ xs: 12, sm: 6 }}>
      <CustomFormLabel htmlFor={id} sx={{ mt: 1.85 }}>{tingkat.label}</CustomFormLabel>
      <Autocomplete
        id={id}
        options={opsiPilihanWilayah(kueri.data, terpilih)}
        value={terpilih}
        onChange={(_peristiwa, pilihan) => onPilih(tingkat.kunci, pilihan)}
        getOptionLabel={(opsi) => opsi.nama}
        isOptionEqualToValue={(opsi, nilai) => opsi.kode === nilai.kode}
        renderOption={(props, opsi) => (
          // Kunci bawaan memakai nama, padahal nama desa dapat kembar; kode selalu unik.
          <Box component="li" {...tanpaKunci(props)} key={opsi.kode}>
            {opsi.nama}
            {opsi.jenis ? (
              <Typography component="span" variant="caption" color="textSecondary" sx={{ ml: 1 }}>
                {opsi.jenis}
              </Typography>
            ) : null}
          </Box>
        )}
        disabled={terkunci || keadaan.nonaktif}
        loading={keadaan.jenis === 'memuat'}
        loadingText="Memuat daftar..."
        noOptionsText="Tidak ada pilihan"
        clearText="Kosongkan"
        openText="Buka daftar"
        closeText="Tutup daftar"
        renderInput={(params) => <CustomTextField {...params} placeholder={`Pilih ${tingkat.label}`} />}
      />
      {keadaan.pesan ? (
        <FormHelperText error={keadaan.jenis === 'galat'} role={bisaMuatUlang ? 'status' : undefined}>
          {keadaan.pesan}
        </FormHelperText>
      ) : null}
      {bisaMuatUlang ? (
        <Button
          type="button"
          size="small"
          startIcon={<IconRefresh size={15} />}
          onClick={muatUlang}
          disabled={kueri.fetchStatus === 'fetching'}
          aria-label={`Muat ulang daftar ${tingkat.label}`}
        >
          Muat Ulang Daftar
        </Button>
      ) : null}
    </Grid>
  );
};

IsianWilayah.propTypes = {
  tingkat: PropTypes.shape({ kunci: PropTypes.string, label: PropTypes.string, induk: PropTypes.string }).isRequired,
  wilayah: PropTypes.object.isRequired,
  onPilih: PropTypes.func.isRequired,
  terkunci: PropTypes.bool,
};

/** Empat isian wilayah bertingkat; mengganti induk mengosongkan turunannya (`pilihWilayah` di pemanggil). */
const PilihanWilayah = ({ wilayah, onPilih, terkunci = false, galat = '' }) => (
  <Box>
    <Grid container spacing={2} rowSpacing={1}>
      {TINGKAT_WILAYAH.map((tingkat) => (
        <IsianWilayah key={tingkat.kunci} tingkat={tingkat} wilayah={wilayah} onPilih={onPilih} terkunci={terkunci} />
      ))}
    </Grid>
    {galat ? <Alert severity="error" sx={{ mt: 1 }}>{galat}</Alert> : null}
  </Box>
);

PilihanWilayah.propTypes = {
  wilayah: PropTypes.object.isRequired,
  onPilih: PropTypes.func.isRequired,
  terkunci: PropTypes.bool,
  galat: PropTypes.string,
};

export default PilihanWilayah;
