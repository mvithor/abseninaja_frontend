import { useMemo } from 'react';
import PropTypes from 'prop-types';
import Grid from '@mui/material/Grid';
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  FormHelperText,
  InputAdornment,
  MenuItem,
  Typography,
} from '@mui/material';
import {
  IconBriefcase,
  IconUser,
  IconPhone,
  IconHome,
} from '@tabler/icons-react';
import Autocomplete from '@mui/material/Autocomplete';
import { useQuery } from '@tanstack/react-query';
import SubmitButton from 'src/components/button-group/SubmitButton';
import CancelButton from 'src/components/button-group/CancelButton';
import CustomFormLabel from 'src/components/forms/theme-elements/CustomFormLabel';
import CustomSelect from 'src/components/forms/theme-elements/CustomSelect';
import CustomOutlinedInput from 'src/components/forms/theme-elements/CustomOutlinedInput';
import CustomTextField from 'src/components/forms/theme-elements/CustomTextField';
import axiosInstance from 'src/utils/axiosInstance';
import {
  gabungkanOpsiSiswaTautan,
  kueriDropdownSiswaUbahWali,
  labelOpsiSiswaWali,
} from '../waliSiswaHelper';

const DAFTAR_KOSONG = [];

const HUBUNGAN_OPTIONS = [
  { value: 'Ayah', label: 'Ayah' },
  { value: 'Ibu', label: 'Ibu' },
  { value: 'Kakak', label: 'Kakak' },
  { value: 'Paman', label: 'Paman' },
  { value: 'Bibi', label: 'Bibi' },
  { value: 'wali_lainnya', label: 'Wali Lainnya' },
];

const WalisSiswaEditForm = ({
  waliSiswaData,
  potretSiswaTertaut = null,
  handleChange,
  handleSubmit,
  handleCancel,
  isLoading = false,
  isSubmitting = false,
  terkunciHasil = false,
  sudahBerhasil = false,
  setWaliSiswaData,
}) => {
  const kueriDropdown = useMemo(
    () => kueriDropdownSiswaUbahWali({ potret: potretSiswaTertaut, waliData: waliSiswaData }),
    // Hanya id murid yang menentukan kueri; objek form berubah tiap ketikan.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [potretSiswaTertaut?.siswa_id, waliSiswaData?.siswa_id],
  );

  const { data: siswaDropdown = DAFTAR_KOSONG, isLoading: isSiswaLoading } = useQuery({
    queryKey: kueriDropdown.queryKey,
    queryFn: async () => {
      const res = await axiosInstance.get(kueriDropdown.url);
      return Array.isArray(res.data?.data) ? res.data.data : [];
    },
    refetchOnWindowFocus: false,
  });

  const siswaOptions = useMemo(
    () => gabungkanOpsiSiswaTautan(siswaDropdown, potretSiswaTertaut ?? waliSiswaData),
    [siswaDropdown, potretSiswaTertaut, waliSiswaData],
  );

  const onPhoneChange = (e) => {
    const clean = (e.target.value || '').replace(/\D/g, '');
    handleChange({ target: { name: 'nomor_telepon', value: clean } });
  };

  if (isLoading || isSiswaLoading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" height="40px">
        <CircularProgress />
      </Box>
    );
  }

  const sedangKirim = Boolean(isSubmitting || sudahBerhasil);
  const terkunci = sedangKirim || Boolean(terkunciHasil);
  const selectedSiswa = siswaOptions.find((s) => s.id === waliSiswaData.siswa_id) || null;
  const muridTerpilihTidakAktif = Boolean(selectedSiswa?.tidak_lagi_di_kelas);

  return (
    <Box component="form" onSubmit={handleSubmit} sx={{ mt: -5 }}>
      <Grid container spacing={2} rowSpacing={1}>
        <Grid size={{ xs: 12, md: 6 }}>
          <CustomFormLabel htmlFor="name" sx={{ mt: 3 }}>Nama Wali Murid</CustomFormLabel>
          <CustomOutlinedInput
            id="name"
            name="name"
            value={waliSiswaData.name || ''}
            onChange={handleChange}
            startAdornment={<InputAdornment position="start"><IconUser /></InputAdornment>}
            fullWidth
            disabled={terkunci}
          />
        </Grid>

        <Grid size={{ xs: 12, md: 6 }}>
          <CustomFormLabel htmlFor="siswa_id" sx={{ mt: 3 }}>Nama Murid</CustomFormLabel>
          <Autocomplete
            id="siswa_id"
            options={siswaOptions}
            getOptionLabel={labelOpsiSiswaWali}
            isOptionEqualToValue={(opt, val) => opt?.id === val?.id}
            value={selectedSiswa}
            disabled={terkunci}
            onChange={(_, newValue) => {
              setWaliSiswaData((prev) => ({ ...prev, siswa_id: newValue ? newValue.id : '' }));
            }}
            renderOption={(props, option) => {
              const { key, ...restProps } = props;
              const nama = option?.User?.name || '-';
              const kelas = option?.Kelas?.nama_kelas || '';
              return (
                <li key={key ?? option.id} {...restProps}>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', gap: 1 }}>
                    <Typography variant="body2">
                      {nama}
                      {!option?.tidak_lagi_di_kelas && kelas ? ` — ${kelas}` : ''}
                    </Typography>
                    {option?.tidak_lagi_di_kelas && (
                      <Chip label="Tidak lagi aktif" size="small" color="warning" variant="outlined" />
                    )}
                  </Box>
                </li>
              );
            }}
            renderInput={(params) => (
              <CustomTextField
                {...params}
                fullWidth
                placeholder="Cari / Pilih nama murid"
                aria-label="Pilih nama murid"
                InputProps={{ ...params.InputProps, style: { height: 43 } }}
              />
            )}
          />
          {muridTerpilihTidakAktif && (
            <FormHelperText sx={{ color: 'text.primary', mx: 0 }}>
              Murid tertaut ini tidak lagi aktif di sekolah. Data wali tetap dapat diperbarui selama tautan murid tidak dipindahkan; memindahkan tautan ke murid tidak aktif akan ditolak.
            </FormHelperText>
          )}
        </Grid>

        <Grid size={{ xs: 12, md: 6 }}>
          <CustomFormLabel htmlFor="hubungan" sx={{ mt: 1.85 }}>Hubungan Keluarga</CustomFormLabel>
          <CustomSelect
            id="hubungan"
            name="hubungan"
            value={waliSiswaData.hubungan || ''}
            disabled={terkunci}
            onChange={(e) => {
              handleChange({ target: { name: 'hubungan', value: e.target.value } });
            }}
            fullWidth
            displayEmpty
          >
            <MenuItem value="" disabled>Pilih Hubungan</MenuItem>
            {HUBUNGAN_OPTIONS.map((o) => (
              <MenuItem key={o.value} value={o.value}>{o.label}</MenuItem>
            ))}
          </CustomSelect>
        </Grid>

        <Grid size={{ xs: 12, md: 6 }}>
          <CustomFormLabel htmlFor="pekerjaan" sx={{ mt: 1.85 }}>Pekerjaan</CustomFormLabel>
          <CustomOutlinedInput
            id="pekerjaan"
            name="pekerjaan"
            value={waliSiswaData.pekerjaan || ''}
            onChange={handleChange}
            startAdornment={<InputAdornment position="start"><IconBriefcase /></InputAdornment>}
            fullWidth
            disabled={terkunci}
          />
        </Grid>

        <Grid size={{ xs: 12, md: 6 }}>
          <CustomFormLabel htmlFor="nomor_telepon" sx={{ mt: 1.85 }}>Nomor Telepon</CustomFormLabel>
          <CustomOutlinedInput
            id="nomor_telepon"
            name="nomor_telepon"
            value={waliSiswaData.nomor_telepon || ''}
            onChange={onPhoneChange}
            startAdornment={<InputAdornment position="start"><IconPhone /></InputAdornment>}
            fullWidth
            disabled={terkunci}
          />
        </Grid>

        <Grid size={{ xs: 12, md: 6 }}>
          <CustomFormLabel htmlFor="alamat" sx={{ mt: 1.85 }}>Alamat</CustomFormLabel>
          <CustomOutlinedInput
            id="alamat"
            name="alamat"
            value={waliSiswaData.alamat || ''}
            onChange={handleChange}
            startAdornment={<InputAdornment position="start"><IconHome /></InputAdornment>}
            fullWidth
            disabled={terkunci}
          />
        </Grid>

        <Grid size={{ xs: 12, md: 6 }}>
          <CustomFormLabel htmlFor="is_wali_utama" sx={{ mt: 1.85 }}>Apakah Wali Utama?</CustomFormLabel>
          <CustomSelect
            id="is_wali_utama"
            name="is_wali_utama"
            value={String(!!waliSiswaData.is_wali_utama)}
            disabled={terkunci}
            onChange={(e) => {
              const boolVal = e.target.value === 'true';
              setWaliSiswaData((prev) => ({ ...prev, is_wali_utama: boolVal }));
            }}
            fullWidth
          >
            <MenuItem value="true">Iya</MenuItem>
            <MenuItem value="false">Tidak</MenuItem>
          </CustomSelect>
        </Grid>
      </Grid>

      <Box sx={{ display: 'flex', justifyContent: 'flex-start', gap: 2, mt: 4 }}>
        {terkunciHasil && !sedangKirim ? (
          // Terkunci karena hasil belum pasti: tidak sedang mengirim, jadi tanpa putaran pemuatan.
          <Button type="button" variant="contained" disabled sx={{ textTransform: 'none' }}>Simpan</Button>
        ) : (
          <SubmitButton isLoading={sedangKirim}>Simpan</SubmitButton>
        )}
        <CancelButton onClick={handleCancel}>Batal</CancelButton>
      </Box>
    </Box>
  );
};

WalisSiswaEditForm.propTypes = {
  waliSiswaData: PropTypes.object.isRequired,
  potretSiswaTertaut: PropTypes.object,
  handleChange: PropTypes.func.isRequired,
  handleSubmit: PropTypes.func.isRequired,
  handleCancel: PropTypes.func.isRequired,
  isLoading: PropTypes.bool,
  isSubmitting: PropTypes.bool,
  terkunciHasil: PropTypes.bool,
  sudahBerhasil: PropTypes.bool,
  setWaliSiswaData: PropTypes.func.isRequired,
};

export default WalisSiswaEditForm;
