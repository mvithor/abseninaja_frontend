import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import Grid from '@mui/material/Grid';
import { useNavigate } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  FormControlLabel,
  IconButton,
  InputAdornment,
  MenuItem,
  Paper,
  Stack,
  Switch,
  Typography,
} from '@mui/material';
import {
  IconBriefcase,
  IconCheck,
  IconCopy,
  IconHome,
  IconLock,
  IconMail,
  IconPhone,
  IconUser,
} from '@tabler/icons-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Autocomplete from '@mui/material/Autocomplete';
import { Visibility, VisibilityOff } from '@mui/icons-material';
import AlertOtomatis from 'src/components/alerts/AlertOtomatis';
import PanelHasilTidakPasti from 'src/components/alerts/PanelHasilTidakPasti';
import CatatanSesudahMuatUlang from 'src/components/alerts/CatatanSesudahMuatUlang';
import CustomOutlinedInput from 'src/components/forms/theme-elements/CustomOutlinedInput';
import CustomFormLabel from 'src/components/forms/theme-elements/CustomFormLabel';
import CustomTextField from 'src/components/forms/theme-elements/CustomTextField';
import CustomSelect from 'src/components/forms/theme-elements/CustomSelect';
import SubmitButton from 'src/components/button-group/SubmitButton';
import CancelButton from 'src/components/button-group/CancelButton';
import axiosInstance from 'src/utils/axiosInstance';
import { catatHasilMutasiPadaKunci, useKunciHasilTidakPasti } from 'src/utils/hasilTidakPasti';
import {
  AWALAN_KUERI_PERIKSA_WALI,
  KUNCI_TAMBAH_WALI,
  OPSI_MUTASI_TAMBAH_WALI,
  PESAN_PEMERIKSAAN_WALI_BELUM_DIMUAT,
  adalahEmailSudahDigunakan,
  bacaDaftarPeriksaWali,
  bacaGalatSimpanWali,
  kueriPeriksaWaliTersimpan,
  langkahPemulihanTambahWali,
  teksHasilPeriksaWali,
  validasiNamaWali,
} from '../waliSiswaHelper';
import { bacaHasilTambahWali } from '../../whatsApp/statusWhatsapp';
import useStatusWhatsapp from '../../whatsApp/useStatusWhatsapp';

const DAFTAR_KOSONG = [];
const KUNCI_PERIKSA_WALI = Object.freeze([AWALAN_KUERI_PERIKSA_WALI]);

/** Daftar wali bernama sama: dimuat selama hasil tambah belum pasti (kueri aktif untuk muat ulang) dan sesudahnya. */
const PeriksaWaliTersimpan = ({ nama }) => {
  const kueri = kueriPeriksaWaliTersimpan(nama);
  const { data, isError } = useQuery({
    queryKey: kueri.queryKey,
    queryFn: async () => {
      const res = await axiosInstance.get(kueri.url);
      return bacaDaftarPeriksaWali(res.data);
    },
    refetchOnWindowFocus: false,
    retry: false,
  });
  // Data yang sudah dimuat tetap ditampilkan walau pengambilan ulang berikutnya gagal.
  if (data === undefined) {
    return isError ? <Typography variant="body2" sx={{ mb: 1 }}>{PESAN_PEMERIKSAAN_WALI_BELUM_DIMUAT}</Typography> : null;
  }
  return (
    <Typography variant="body2" component="div" sx={{ mb: 1 }}>
      {teksHasilPeriksaWali(nama, data)}
    </Typography>
  );
};
PeriksaWaliTersimpan.propTypes = { nama: PropTypes.string };

const DaftarLangkah = ({ langkah }) => (
  <Box component="ul" sx={{ m: 0, pl: 2.25 }}>
    {langkah.map((teks) => (
      <Typography component="li" variant="body2" key={teks} sx={{ mb: 0.25 }}>{teks}</Typography>
    ))}
  </Box>
);
DaftarLangkah.propTypes = { langkah: PropTypes.arrayOf(PropTypes.string).isRequired };

const enumHubunganKeluarga = ['Ayah', 'Ibu', 'Kakak', 'Paman', 'Bibi', 'Wali Lainnya'];

const KEADAAN_AWAL_WALI = Object.freeze({
  name: '',
  email: '',
  password: '',
  hubungan: '',
  pekerjaan: '',
  nomor_telepon: '',
  alamat: '',
  siswaTerpilih: [],
  anak: [],
});

const WaliSiswaForm = ({ setSuccess, setError }) => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const kunciKirimRef = useRef(false);

  const [showPassword, setShowPassword] = useState(false);
  const [sudahBerhasil, setSudahBerhasil] = useState(false);
  const [galatSimpan, setGalatSimpan] = useState(null);
  const [pernahTidakPasti, setPernahTidakPasti] = useState(false);
  const kunciTambah = useKunciHasilTidakPasti(KUNCI_TAMBAH_WALI, { daftarKunciKueri: KUNCI_PERIKSA_WALI });
  const { fiturAktif: whatsappAktif } = useStatusWhatsapp();
  // Tautan aktivasi bersifat rahasia: disimpan di state lokal komponen ini; entri cache mutasi TanStack dibuang
  // saat form dilepas (`gcTime: 0`). Tidak pernah dicatat ke konsol, URL, atau penyimpanan peramban.
  const [hasilTambah, setHasilTambah] = useState(null);
  const [tautanTersalin, setTautanTersalin] = useState(false);
  const [galatSalin, setGalatSalin] = useState('');
  const [formState, setFormState] = useState(() => ({ ...KEADAAN_AWAL_WALI }));

  useEffect(() => {
    if (!sudahBerhasil || hasilTambah?.perluPanelMenetap) return undefined;
    const timer = setTimeout(() => navigate('/dashboard/admin-sekolah/wali-siswa'), 2000);
    return () => clearTimeout(timer);
  }, [sudahBerhasil, hasilTambah, navigate]);

  useEffect(() => {
    if (kunciTambah.terkunci) setPernahTidakPasti(true);
  }, [kunciTambah.terkunci]);

  useEffect(() => {
    if (!tautanTersalin) return undefined;
    const timer = setTimeout(() => setTautanTersalin(false), 2500);
    return () => clearTimeout(timer);
  }, [tautanTersalin]);

  const { data: siswaOptions = DAFTAR_KOSONG, isError: siswaError } = useQuery({
    queryKey: ['siswaOptions'],
    queryFn: async () => {
      const response = await axiosInstance.get('/api/v1/admin-sekolah/dropdown/siswa');
      return Array.isArray(response.data?.data) ? response.data.data : [];
    },
    refetchOnWindowFocus: false,
  });

  const mutation = useMutation({
    ...OPSI_MUTASI_TAMBAH_WALI,
    mutationKey: ['tambahWaliSiswa'],
    mutationFn: async (payload) => {
      const response = await axiosInstance.post('/api/v1/admin-sekolah/wali-siswa', payload);
      return response.data;
    },
    onSuccess: (data, _variables, konteks) => {
      catatHasilMutasiPadaKunci({ kunci: KUNCI_TAMBAH_WALI, hasilTidakPasti: false, sesi: konteks?.sesiKunci });
      const hasil = bacaHasilTambahWali(data);
      setGalatSimpan(null);
      setPernahTidakPasti(false);
      setError?.('');
      setSudahBerhasil(true);
      setHasilTambah(hasil);
      setTautanTersalin(false);
      setGalatSalin('');
      if (!hasil.perluPanelMenetap) {
        setSuccess?.(hasil.pesan);
      } else {
        setSuccess?.('');
      }
      queryClient.invalidateQueries({ queryKey: ['waliSiswa-filter'] });
    },
    onError: (err, variables, konteks) => {
      const info = bacaGalatSimpanWali(err, {
        pesanBawaan: 'Terjadi kesalahan saat menambahkan data wali murid.',
      });
      catatHasilMutasiPadaKunci({
        kunci: KUNCI_TAMBAH_WALI,
        hasilTidakPasti: info.hasilTidakPasti,
        pesan: info.pesan,
        konteks: { nama: variables?.name ?? '' },
        sesi: konteks?.sesiKunci,
      });
      setGalatSimpan(info.hasilTidakPasti ? null : info);
      setError?.('');
      setSuccess?.('');
      if (info.hasilTidakPasti) {
        queryClient.invalidateQueries({ queryKey: ['waliSiswa-filter'] });
      }
    },
    onSettled: () => {
      kunciKirimRef.current = false;
    },
  });

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormState((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleToggleWaliUtama = (siswaId, checked) => {
    setFormState((prev) => ({
      ...prev,
      anak: prev.anak.map((a) => (
        a.siswa_id === siswaId ? { ...a, is_wali_utama: checked } : a
      )),
    }));
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    if (kunciKirimRef.current || mutation.isPending || sudahBerhasil || kunciTambah.terkunci) return;
    const galatNama = validasiNamaWali(formState.name);
    if (galatNama) {
      setGalatSimpan({ pesan: galatNama, hasilTidakPasti: false });
      return;
    }
    kunciKirimRef.current = true;
    kunciTambah.tutupCatatan();
    setGalatSimpan(null);
    setError?.('');
    setSuccess?.('');

    const hubunganMapped = formState.hubungan === 'Wali Lainnya' ? 'wali_lainnya' : formState.hubungan;
    const payload = {
      name: formState.name.trim(),
      email: formState.email,
      password: formState.password,
      hubungan: hubunganMapped,
      pekerjaan: formState.pekerjaan || null,
      nomor_telepon: formState.nomor_telepon,
      alamat: formState.alamat || null,
      anak: formState.anak,
    };

    mutation.mutate(payload);
  };

  const handleSalinTautan = async () => {
    if (!hasilTambah?.linkAktivasi) return;
    try {
      await navigator.clipboard.writeText(hasilTambah.linkAktivasi);
      setTautanTersalin(true);
      setGalatSalin('');
    } catch {
      setGalatSalin('Salin otomatis tidak tersedia di peramban ini. Pilih teks tautan di atas lalu salin manual.');
    }
  };

  const handleTambahLain = () => {
    setHasilTambah(null);
    setSudahBerhasil(false);
    setTautanTersalin(false);
    setGalatSalin('');
    setGalatSimpan(null);
    setPernahTidakPasti(false);
    setSuccess?.('');
    setError?.('');
    setFormState({ ...KEADAAN_AWAL_WALI });
  };

  const handleCancel = () => navigate(-1);

  if (siswaError) return <div>Terjadi kesalahan saat memuat daftar murid.</div>;

  if (hasilTambah?.perluPanelMenetap) {
    return (
      <Paper variant="outlined" sx={{ p: 3, borderRadius: 2 }}>
        <Stack spacing={2}>
          <Alert severity="success">
            {hasilTambah.pesan}
          </Alert>

          {hasilTambah.peringatan && (
            <Alert severity="warning">
              {hasilTambah.peringatan}
            </Alert>
          )}

          <Box>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
              Email Akun Wali
            </Typography>
            <Typography variant="body1" fontWeight={600} sx={{ wordBreak: 'break-all' }}>
              {hasilTambah.email || '-'}
            </Typography>
          </Box>

          {hasilTambah.linkAktivasi && (
            <Box>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.75 }}>
                Tautan Aktivasi Akun (bersifat rahasia, sampaikan langsung kepada wali terkait)
              </Typography>
              <Alert severity="warning" sx={{ mb: 1 }}>
                Tautan ini hanya tampil sekali. Sesudah halaman ini ditinggalkan, tautan tidak dapat ditampilkan ulang dari web; salin sebelum kembali ke daftar.
              </Alert>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ xs: 'stretch', sm: 'center' }}>
                <CustomOutlinedInput
                  id="link-aktivasi-wali"
                  value={hasilTambah.linkAktivasi}
                  fullWidth
                  size="small"
                  readOnly
                  inputProps={{
                    'aria-label': 'Tautan aktivasi akun wali',
                    onFocus: (e) => e.target.select(),
                  }}
                />
                <Button
                  type="button"
                  variant="contained"
                  color={tautanTersalin ? 'success' : 'primary'}
                  startIcon={tautanTersalin ? <IconCheck size={16} /> : <IconCopy size={16} />}
                  onClick={handleSalinTautan}
                  sx={{ flexShrink: 0, textTransform: 'none' }}
                >
                  {tautanTersalin ? 'Tersalin' : 'Salin Tautan'}
                </Button>
              </Stack>
              {galatSalin && (
                <Typography variant="caption" color="error" sx={{ display: 'block', mt: 0.5 }}>
                  {galatSalin}
                </Typography>
              )}
            </Box>
          )}

          <Stack direction="row" spacing={1.5} sx={{ pt: 1 }} flexWrap="wrap">
            <Button
              type="button"
              variant="contained"
              onClick={() => navigate('/dashboard/admin-sekolah/wali-siswa')}
              sx={{ textTransform: 'none' }}
            >
              Kembali ke Daftar Wali
            </Button>
            <Button
              type="button"
              variant="outlined"
              onClick={handleTambahLain}
              sx={{ textTransform: 'none' }}
            >
              Tambah Wali Lain
            </Button>
          </Stack>
        </Stack>
      </Paper>
    );
  }

  const terkunci = Boolean(mutation.isPending || sudahBerhasil || kunciTambah.terkunci);
  const langkahPemulihan = langkahPemulihanTambahWali({ whatsappAktif });

  return (
    <Box component="form" onSubmit={handleSubmit} sx={{ mt: -4 }}>
      <PanelHasilTidakPasti
        entri={kunciTambah.entri}
        labelDaftar="data wali"
        onMuatUlang={kunciTambah.muatUlang}
        dinonaktifkan={mutation.isPending}
        sx={{ mt: 4, mb: 1 }}
      >
        <PeriksaWaliTersimpan nama={kunciTambah.entri?.konteks?.nama ?? formState.name} />
        <DaftarLangkah langkah={langkahPemulihan} />
      </PanelHasilTidakPasti>
      <CatatanSesudahMuatUlang catatan={kunciTambah.catatan} onTutup={kunciTambah.tutupCatatan} sx={{ mt: 4, mb: 1 }}>
        <PeriksaWaliTersimpan nama={kunciTambah.catatan?.konteks?.nama} />
        <DaftarLangkah langkah={langkahPemulihan} />
      </CatatanSesudahMuatUlang>
      {galatSimpan && (
        <AlertOtomatis
          severity="error"
          durasi={0}
          tombolTutup
          onTutup={() => setGalatSimpan(null)}
          sx={{ mt: 4, mb: 1 }}
        >
          {galatSimpan.pesan}
          {pernahTidakPasti && adalahEmailSudahDigunakan(galatSimpan) && (
            <Box sx={{ mt: 1 }}>
              <Typography variant="body2" sx={{ mb: 0.5 }}>
                Percobaan sebelumnya kemungkinan sudah tersimpan:
              </Typography>
              <DaftarLangkah langkah={langkahPemulihan.slice(1)} />
            </Box>
          )}
        </AlertOtomatis>
      )}
      <Grid container spacing={2} rowSpacing={1}>
        <Grid size={{ xs: 12, md: 6 }}>
          <CustomFormLabel htmlFor="name" sx={{ mt: 1.85 }}>
            Nama Wali Murid
          </CustomFormLabel>
          <CustomOutlinedInput
            id="name"
            name="name"
            value={formState.name}
            onChange={handleChange}
            startAdornment={(
              <InputAdornment position="start">
                <IconUser />
              </InputAdornment>
            )}
            fullWidth
            required
            disabled={terkunci}
          />
        </Grid>

        <Grid size={{ xs: 12, md: 6 }}>
          <CustomFormLabel htmlFor="siswaIds" sx={{ mt: 1.85 }}>
            Pilih Murid (Boleh Lebih dari 1)
          </CustomFormLabel>
          <Autocomplete
            multiple
            id="siswaIds"
            options={siswaOptions}
            getOptionLabel={(option) => option?.User?.name || '-'}
            isOptionEqualToValue={(opt, val) => opt?.id === val?.id}
            value={formState.siswaTerpilih}
            disabled={terkunci}
            onChange={(_event, newValue) => {
              setFormState((prev) => ({
                ...prev,
                siswaTerpilih: newValue,
                anak: newValue.map((opt) => {
                  const existing = prev.anak.find((a) => a.siswa_id === opt.id);
                  return { siswa_id: opt.id, is_wali_utama: existing?.is_wali_utama ?? false };
                }),
              }));
            }}
            limitTags={2}
            size="small"
            renderOption={(props, option) => {
              const { key, ...restProps } = props;
              return (
                <li key={key ?? option.id} {...restProps}>
                  {option?.User?.name} {option?.Kelas?.nama_kelas ? `— ${option.Kelas.nama_kelas}` : ''}
                </li>
              );
            }}
            renderInput={(params) => (
              <CustomTextField
                {...params}
                placeholder="Cari / Pilih nama murid"
                sx={{
                  '& .MuiInputBase-root': {
                    minHeight: 44,
                    paddingTop: '2px',
                    paddingBottom: '2px',
                  },
                  '& .MuiChip-root': {
                    height: 24,
                    fontSize: 12,
                    marginTop: 0.5,
                  },
                }}
              />
            )}
          />
        </Grid>

        <Grid size={{ xs: 12, md: 6 }}>
          <CustomFormLabel htmlFor="email" sx={{ mt: 1.85 }}>
            Email
          </CustomFormLabel>
          <CustomOutlinedInput
            id="email"
            name="email"
            value={formState.email}
            onChange={handleChange}
            startAdornment={(
              <InputAdornment position="start">
                <IconMail />
              </InputAdornment>
            )}
            fullWidth
            required
            disabled={terkunci}
          />
        </Grid>

        <Grid size={{ xs: 12, md: 6 }}>
          <CustomFormLabel htmlFor="password" sx={{ mt: 1.85 }}>
            Password
          </CustomFormLabel>
          <CustomOutlinedInput
            id="password"
            name="password"
            value={formState.password}
            onChange={handleChange}
            required
            fullWidth
            disabled={terkunci}
            type={showPassword ? 'text' : 'password'}
            startAdornment={(
              <InputAdornment position="start">
                <IconLock />
              </InputAdornment>
            )}
            endAdornment={(
              <InputAdornment position="end">
                <IconButton
                  onClick={() => setShowPassword(!showPassword)}
                  onMouseDown={(e) => e.preventDefault()}
                  disabled={terkunci}
                >
                  {showPassword ? <Visibility /> : <VisibilityOff />}
                </IconButton>
              </InputAdornment>
            )}
          />
        </Grid>

        <Grid size={{ xs: 12, md: 6 }}>
          <CustomFormLabel htmlFor="hubungan" sx={{ mt: 1.85 }}>
            Hubungan Keluarga
          </CustomFormLabel>
          <CustomSelect
            id="hubungan"
            name="hubungan"
            value={formState.hubungan}
            onChange={handleChange}
            fullWidth
            required
            disabled={terkunci}
          >
            <MenuItem value="" disabled>
              Pilih Hubungan Keluarga
            </MenuItem>
            {enumHubunganKeluarga.map((status) => (
              <MenuItem key={status} value={status}>
                {status}
              </MenuItem>
            ))}
          </CustomSelect>
        </Grid>

        <Grid size={{ xs: 12, md: 6 }}>
          <CustomFormLabel htmlFor="pekerjaan" sx={{ mt: 1.85 }}>
            Pekerjaan
          </CustomFormLabel>
          <CustomOutlinedInput
            id="pekerjaan"
            name="pekerjaan"
            value={formState.pekerjaan}
            onChange={handleChange}
            startAdornment={(
              <InputAdornment position="start">
                <IconBriefcase />
              </InputAdornment>
            )}
            fullWidth
            disabled={terkunci}
          />
        </Grid>

        <Grid size={{ xs: 12, md: 6 }}>
          <CustomFormLabel htmlFor="nomor_telepon" sx={{ mt: 1.85 }}>
            Nomor Telepon
          </CustomFormLabel>
          <CustomOutlinedInput
            id="nomor_telepon"
            name="nomor_telepon"
            value={formState.nomor_telepon}
            onChange={(e) => {
              const onlyDigits = e.target.value.replace(/\D/g, '');
              setFormState((prev) => ({ ...prev, nomor_telepon: onlyDigits }));
            }}
            startAdornment={(
              <InputAdornment position="start">
                <IconPhone />
              </InputAdornment>
            )}
            fullWidth
            disabled={terkunci}
          />
        </Grid>

        <Grid size={{ xs: 12, md: 6 }}>
          <CustomFormLabel htmlFor="alamat" sx={{ mt: 1.85 }}>
            Alamat
          </CustomFormLabel>
          <CustomOutlinedInput
            id="alamat"
            name="alamat"
            value={formState.alamat}
            onChange={handleChange}
            startAdornment={(
              <InputAdornment position="start">
                <IconHome />
              </InputAdornment>
            )}
            fullWidth
            disabled={terkunci}
          />
        </Grid>

        {formState.anak.length > 0 && (
          <Grid size={{ xs: 12 }}>
            <Box
              sx={{
                mt: 1,
                p: 2,
                border: '1px solid',
                borderColor: 'divider',
                borderRadius: 2,
                bgcolor: 'background.paper',
              }}
            >
              <Typography variant="subtitle2" sx={{ mb: 1 }}>
                Pengaturan Wali Utama per Murid
              </Typography>
              <Stack spacing={1}>
                {formState.anak.map((a) => {
                  const siswa = formState.siswaTerpilih.find((s) => s.id === a.siswa_id);
                  return (
                    <Box
                      key={a.siswa_id}
                      sx={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        p: 1,
                        borderRadius: 1,
                        bgcolor: 'background.default',
                      }}
                    >
                      <Typography variant="body2">
                        {siswa?.User?.name || '-'}
                        {siswa?.Kelas?.nama_kelas ? ` — ${siswa.Kelas.nama_kelas}` : ''}
                      </Typography>
                      <FormControlLabel
                        control={(
                          <Switch
                            checked={!!a.is_wali_utama}
                            onChange={(e) => handleToggleWaliUtama(a.siswa_id, e.target.checked)}
                            disabled={terkunci}
                          />
                        )}
                        label="Wali Utama"
                      />
                    </Box>
                  );
                })}
              </Stack>
            </Box>
          </Grid>
        )}
      </Grid>

      <Box sx={{ display: 'flex', justifyContent: 'flex-start', gap: 2, mt: 4 }}>
        {kunciTambah.terkunci ? (
          <Button type="button" variant="contained" disabled sx={{ textTransform: 'none' }}>Simpan</Button>
        ) : (
          <SubmitButton isLoading={terkunci}>Simpan</SubmitButton>
        )}
        <CancelButton onClick={handleCancel}>Batal</CancelButton>
      </Box>
    </Box>
  );
};

WaliSiswaForm.propTypes = {
  setSuccess: PropTypes.func,
  setError: PropTypes.func,
};

export default WaliSiswaForm;
