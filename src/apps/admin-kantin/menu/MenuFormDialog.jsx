import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  MenuItem,
  Stack,
  Switch,
  Typography,
} from '@mui/material';
import Grid from '@mui/material/Grid';
import { IconPhotoUp, IconTrash } from '@tabler/icons-react';
import AlertStatusUnggah from 'src/components/berkas/AlertStatusUnggah';
import { apakahKirimTerkunci } from 'src/components/berkas/keadaanFormUnggah';
import CancelButton from 'src/components/button-group/CancelButton';
import SubmitButton from 'src/components/button-group/SubmitButton';
import CustomFormLabel from 'src/components/forms/theme-elements/CustomFormLabel';
import CustomOutlinedInput from 'src/components/forms/theme-elements/CustomOutlinedInput';
import CustomSelect from 'src/components/forms/theme-elements/CustomSelect';
import useObjectUrl from 'src/hooks/useObjectUrl';
import { kosongkanBilaDitolak } from 'src/utils/pilihanBerkas';
import {
  ACCEPT_FOTO_MENU,
  BATAS_KANTIN,
  KATEGORI_MENU,
  bangunFormDataMenu,
  bisaPratinjauFotoMenu,
  validasiBerkasFotoMenu,
  validasiMenu,
} from '../kantin';

const STATE_KOSONG = {
  nama_menu: '',
  kategori: 'makanan',
  harga: '',
  is_tersedia: true,
  foto_file: null,
  hapus_foto: false,
};

const MenuFormDialog = ({
  buka,
  mode,
  awal,
  sibuk = false,
  statusUnggah = null,
  galatUnggah = null,
  errorServer = '',
  onMuatUlang,
  onTutupGalatUnggah,
  onSimpan,
  onTutup,
}) => {
  const [formState, setFormState] = useState(STATE_KOSONG);
  const [errorLokal, setErrorLokal] = useState('');
  const [sudahPeriksaTidakPasti, setSudahPeriksaTidakPasti] = useState(false);
  const fotoInputRef = useRef(null);

  useEffect(() => {
    if (!buka) return;
    setErrorLokal('');
    setSudahPeriksaTidakPasti(false);
    if (fotoInputRef.current) fotoInputRef.current.value = '';
    if (mode === 'ubah' && awal) {
      setFormState({
        nama_menu: awal.nama_menu || '',
        kategori: awal.kategori || 'makanan',
        harga: String(awal.harga ?? ''),
        is_tersedia: Boolean(awal.is_tersedia),
        foto_file: null,
        hapus_foto: false,
      });
    } else {
      setFormState(STATE_KOSONG);
    }
  }, [buka, mode, awal]);

  const fotoPratinjauLokal = bisaPratinjauFotoMenu(formState.foto_file) ? formState.foto_file : null;
  const fotoLokalUrl = useObjectUrl(fotoPratinjauLokal);
  const fotoTersimpanUrl = mode === 'ubah' && !formState.hapus_foto ? awal?.foto_url || '' : '';
  const pratinjauUrl = fotoLokalUrl || (!formState.foto_file ? fotoTersimpanUrl : '');
  const adaFoto = Boolean(formState.foto_file || fotoTersimpanUrl);

  const hasilTidakPasti = Boolean(galatUnggah?.hasilTidakPasti);
  const tombolKirimTerkunci = apakahKirimTerkunci({
    sedangMengirim: sibuk,
    hasilTidakPasti,
    sudahPeriksaHasilTidakPasti: sudahPeriksaTidakPasti,
  });

  const handleChange = (e) => {
    if (sibuk) return;
    const { name, value } = e.target;
    setFormState((prev) => ({ ...prev, [name]: value }));
  };

  const handleFileChange = (e) => {
    if (sibuk) return;
    const file = e.target.files?.[0] || null;
    if (!file) {
      setFormState((prev) => ({ ...prev, foto_file: null }));
      return;
    }
    const hasil = validasiBerkasFotoMenu(file);
    if (!hasil.valid) {
      kosongkanBilaDitolak(e.target, hasil);
      setErrorLokal(hasil.pesan || 'Berkas foto menu tidak valid.');
      setFormState((prev) => ({ ...prev, foto_file: null }));
      return;
    }
    setErrorLokal('');
    setFormState((prev) => ({ ...prev, foto_file: file, hapus_foto: false }));
  };

  const handleHapusFoto = () => {
    if (sibuk) return;
    if (fotoInputRef.current) fotoInputRef.current.value = '';
    setErrorLokal('');
    setFormState((prev) => ({
      ...prev,
      foto_file: null,
      hapus_foto: mode === 'ubah' && Boolean(awal?.foto_url || awal?.foto_berkas_id),
    }));
  };

  const kirimFormulir = () => {
    if (tombolKirimTerkunci) return;
    const kandidat = {
      ...formState,
      harga: formState.harga === '' ? '' : Number(formState.harga),
    };
    const galat = validasiMenu(kandidat);
    if (galat) {
      setErrorLokal(galat);
      return;
    }
    setErrorLokal('');
    onSimpan(bangunFormDataMenu(kandidat));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    kirimFormulir();
  };

  const pesanError = errorLokal || (!galatUnggah ? errorServer : '');

  return (
    <Dialog open={buka} onClose={sibuk ? undefined : onTutup} maxWidth="sm" fullWidth aria-labelledby="judul-form-menu">
      <Box component="form" onSubmit={handleSubmit} noValidate>
        <DialogTitle id="judul-form-menu">{mode === 'ubah' ? 'Edit Menu Kantin' : 'Tambah Menu Kantin'}</DialogTitle>
        <DialogContent dividers>
          {pesanError && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {pesanError}
            </Alert>
          )}
          <AlertStatusUnggah
            statusUnggah={statusUnggah}
            galatUnggah={galatUnggah}
            labelDaftar="daftar menu kantin"
            daftarAktifDiHalaman
            sedangMengirim={sibuk}
            onTutup={onTutupGalatUnggah}
            onMuatUlang={onMuatUlang}
            onCobaLagi={kirimFormulir}
            onStatusPeriksaBerubah={setSudahPeriksaTidakPasti}
          />
          <Grid container spacing={2}>
            <Grid size={{ xs: 12 }}>
              <CustomFormLabel htmlFor="nama_menu" sx={{ mt: 0 }}>
                Nama Menu
              </CustomFormLabel>
              <CustomOutlinedInput
                id="nama_menu"
                name="nama_menu"
                value={formState.nama_menu}
                onChange={handleChange}
                disabled={sibuk}
                placeholder="Contoh: Nasi Goreng Spesial"
                inputProps={{ maxLength: BATAS_KANTIN.NAMA_MENU_MAX }}
                fullWidth
                required
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <CustomFormLabel htmlFor="kategori" sx={{ mt: 0 }}>
                Kategori
              </CustomFormLabel>
              <CustomSelect
                id="kategori"
                name="kategori"
                value={formState.kategori}
                onChange={handleChange}
                disabled={sibuk}
                fullWidth
              >
                {KATEGORI_MENU.map((kat) => (
                  <MenuItem key={kat.kode} value={kat.kode}>
                    {kat.label}
                  </MenuItem>
                ))}
              </CustomSelect>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <CustomFormLabel htmlFor="harga" sx={{ mt: 0 }}>
                Harga (Rupiah)
              </CustomFormLabel>
              <CustomOutlinedInput
                id="harga"
                name="harga"
                type="number"
                value={formState.harga}
                onChange={handleChange}
                disabled={sibuk}
                placeholder="10000"
                inputProps={{ min: 0, step: 100 }}
                fullWidth
                required
              />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <CustomFormLabel htmlFor="foto_menu" sx={{ mt: 0 }}>
                Foto Menu (opsional)
              </CustomFormLabel>
              <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 1 }}>
                {pratinjauUrl && (
                  <Box
                    sx={{
                      border: '1px solid',
                      borderColor: 'divider',
                      borderRadius: 2,
                      p: 0.75,
                      width: 128,
                      height: 128,
                      overflow: 'hidden',
                    }}
                  >
                    <Box
                      component="img"
                      src={pratinjauUrl}
                      alt="Pratinjau foto menu"
                      sx={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 1 }}
                    />
                  </Box>
                )}
                {formState.foto_file && (
                  <Typography variant="body2" sx={{ overflowWrap: 'anywhere', maxWidth: '100%' }}>
                    Berkas terpilih: {formState.foto_file.name}
                  </Typography>
                )}
                {formState.hapus_foto && (
                  <Typography variant="caption" color="warning.main">
                    Foto menu akan dihapus saat perubahan disimpan.
                  </Typography>
                )}
                <input
                  ref={fotoInputRef}
                  id="foto_menu"
                  name="foto"
                  type="file"
                  hidden
                  accept={ACCEPT_FOTO_MENU}
                  onChange={handleFileChange}
                  disabled={sibuk}
                />
                <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                  <Button
                    type="button"
                    variant="outlined"
                    size="small"
                    startIcon={<IconPhotoUp size={16} />}
                    onClick={() => fotoInputRef.current?.click()}
                    disabled={sibuk}
                  >
                    {adaFoto ? 'Ganti Foto Menu' : 'Pilih Foto Menu'}
                  </Button>
                  {adaFoto && (
                    <Button
                      type="button"
                      variant="text"
                      size="small"
                      color="error"
                      startIcon={<IconTrash size={16} />}
                      onClick={handleHapusFoto}
                      disabled={sibuk}
                    >
                      Hapus Foto
                    </Button>
                  )}
                </Stack>
                <Typography variant="caption" color="text.secondary">
                  JPEG, PNG, WebP, atau HEIC, paling besar 12 MiB. Disimpan melalui layanan berkas terkelola.
                </Typography>
              </Box>
            </Grid>
            <Grid size={{ xs: 12 }}>
              <FormControlLabel
                control={
                  <Switch
                    checked={Boolean(formState.is_tersedia)}
                    disabled={sibuk}
                    onChange={(e) => setFormState((prev) => ({ ...prev, is_tersedia: e.target.checked }))}
                  />
                }
                label={formState.is_tersedia ? 'Tersedia di kasir' : 'Habis / disembunyikan di kasir'}
              />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2, gap: 1 }}>
          <CancelButton onClick={onTutup} disabled={sibuk} />
          {hasilTidakPasti && !sudahPeriksaTidakPasti && !sibuk ? (
            <Button type="submit" variant="contained" disabled sx={{ textTransform: 'none' }}>
              {mode === 'ubah' ? 'Simpan Perubahan' : 'Simpan Menu'}
            </Button>
          ) : (
            <SubmitButton isLoading={sibuk}>{mode === 'ubah' ? 'Simpan Perubahan' : 'Simpan Menu'}</SubmitButton>
          )}
        </DialogActions>
      </Box>
    </Dialog>
  );
};

MenuFormDialog.propTypes = {
  buka: PropTypes.bool.isRequired,
  mode: PropTypes.oneOf(['buat', 'ubah']).isRequired,
  awal: PropTypes.object,
  sibuk: PropTypes.bool,
  statusUnggah: PropTypes.object,
  galatUnggah: PropTypes.object,
  errorServer: PropTypes.string,
  onMuatUlang: PropTypes.func,
  onTutupGalatUnggah: PropTypes.func,
  onSimpan: PropTypes.func.isRequired,
  onTutup: PropTypes.func.isRequired,
};

export default MenuFormDialog;
