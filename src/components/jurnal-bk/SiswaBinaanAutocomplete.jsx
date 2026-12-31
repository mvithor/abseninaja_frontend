import { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { Autocomplete, Box, TextField, Typography } from '@mui/material';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import { BK_API, LINGKUP, teksNis } from 'src/components/pemetaan-siswa/pemetaanConfig';
import { belumTerbukti, cobaUlangBk } from './aksesBk';
import { mintaBuktiAkses, useTolakanMurid } from './muridDitolak';
import { useKunciBuka } from './useKunciBuka';

// Pilih siswa binaan (multi). Pencarian ke server; anggota BK otomatis dibatasi ke kelasnya.
// `daftarTerpisah`: murid terpilih ditampilkan pemanggil di luar isian, jadi tanpa chip dan petunjuk tetap tampil.
const SiswaBinaanAutocomplete = ({ value, onChange, error, daftarTerpisah = false, placeholder = 'Cari nama / NISN murid' }) => {
  const queryClient = useQueryClient();
  const [input, setInput] = useState('');
  const [q, setQ] = useState('');
  const { ids: ditolak, tolakan } = useTolakanMurid(queryClient);

  useEffect(() => {
    const timer = setTimeout(() => setQ(input.trim()), 300);
    return () => clearTimeout(timer);
  }, [input]);

  // Hasil milik pembukaan, sesi, dan penolakan terakhir ini: salinan lama tidak pernah menjadi opsi.
  const buka = useKunciBuka(`${q}|${tolakan}`);
  const kueri = useQuery({
    queryKey: ['bk-siswa-cari', q, buka],
    queryFn: () =>
      mintaBuktiAkses(
        queryClient,
        async () => {
          const res = await axiosInstance.get(`${BK_API}/pemetaan/siswa`, {
            params: { lingkup: LINGKUP.SEMUA, q: q || undefined, limit: 20 },
          });
          return (res.data?.data || []).map((s) => ({ id: s.id, nama: s.nama, nis: s.nis, kelas: s.kelas }));
        },
        (hasil) => hasil.map((s) => s.id),
      ),
    gcTime: 0,
    retry: cobaUlangBk,
  });
  const gagal = belumTerbukti(kueri);
  const options = gagal ? [] : (kueri.data || []).filter((s) => !ditolak.has(s.id));

  return (
    <Autocomplete
      multiple
      filterSelectedOptions
      options={options}
      loading={!gagal && kueri.isFetching}
      value={value}
      onChange={(_e, v) => onChange(v.filter((s) => !ditolak.has(s.id)))}
      onOpen={() => { if (gagal) kueri.refetch(); }}
      inputValue={input}
      onInputChange={(_e, v, alasan) => alasan !== 'reset' && setInput(v)}
      // Penyaringan dilakukan server
      filterOptions={(x) => x}
      getOptionLabel={(o) => o.nama}
      isOptionEqualToValue={(o, v) => o.id === v.id}
      noOptionsText={
        gagal
          ? 'Pencarian murid gagal. Periksa koneksi lalu buka lagi daftar ini.'
          : q ? 'Murid tidak ditemukan di kelas binaan' : 'Ketik nama atau NISN'
      }
      renderOption={(props, o) => {
        const { key, ...rest } = props;
        return (
          <li key={key} {...rest}>
            <Box>
              <Typography variant="body2">{o.nama}</Typography>
              <Typography variant="caption" color="text.secondary">{o.kelas?.nama || '-'} · {teksNis(o.nis)}</Typography>
            </Box>
          </li>
        );
      }}
      renderValue={daftarTerpisah ? () => null : undefined}
      disableClearable={daftarTerpisah}
      renderInput={(params) => (
        <TextField
          {...params}
          error={error}
          placeholder={value.length && !daftarTerpisah ? '' : placeholder}
          inputProps={{ ...params.inputProps, 'aria-label': 'Murid' }}
        />
      )}
    />
  );
};

SiswaBinaanAutocomplete.propTypes = {
  value: PropTypes.array.isRequired,
  onChange: PropTypes.func.isRequired,
  error: PropTypes.bool,
  daftarTerpisah: PropTypes.bool,
  placeholder: PropTypes.string,
};

export default SiswaBinaanAutocomplete;
