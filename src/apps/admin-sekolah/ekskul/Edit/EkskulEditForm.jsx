import Grid from '@mui/material/Grid';
import {
  Alert,
  Box,
  Button,
  InputAdornment,
  CircularProgress,
  Autocomplete,
  Typography,
} from "@mui/material";
import { IconBuilding } from "@tabler/icons-react";
import CustomTextField from "src/components/forms/theme-elements/CustomTextField";
import CustomOutlinedInput from "src/components/forms/theme-elements/CustomOutlinedInput";
import SubmitButton from "src/components/button-group/SubmitButton";
import CancelButton from "src/components/button-group/CancelButton";
import CustomFormLabel from "src/components/forms/theme-elements/CustomFormLabel";
import useObjectUrl from "src/hooks/useObjectUrl";
import { ACCEPT_FOTO_PRESTASI, bisaPratinjauGambarLokal } from "src/apps/admin-sekolah/prestasi-siswa/prestasiHelper";
import { samaPembina } from "src/apps/admin-sekolah/ekskul/pembinaEkskul";

const EkskulEditForm = ({
  ekskulData,
  pegawaiOptions = [],
  handleChange,
  handleSubmit,
  handleCancel,
  isLoading,
  isSubmitting = false,
  isianTerkunci = false,
  disabledSubmit = false,
  isPegawaiLoading = false,
  isPegawaiError = false,
  pembinaWajib = false,
  onPembinaChange,
  onLogoChange,
}) => {
  const logoPratinjau = bisaPratinjauGambarLokal(ekskulData.logo_file) ? ekskulData.logo_file : null;
  const logoLokalUrl = useObjectUrl(logoPratinjau);

  // Dropdown guru tidak menahan form: pembina awal sudah berasal dari detail ekskul.
  if (isLoading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" height="40px">
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box component="form" onSubmit={handleSubmit} sx={{ mt: -4.5 }}>
      <Grid container spacing={2} rowSpacing={1}>
        <Grid size={{ xs: 12, md: 6 }}>
          <CustomFormLabel htmlFor="nama_ekskul" sx={{ mt: 1.85 }}>Nama</CustomFormLabel>
          <CustomOutlinedInput
            id="nama_ekskul"
            name="nama_ekskul"
            value={ekskulData.nama_ekskul || ""}
            onChange={handleChange}
            disabled={isianTerkunci}
            startAdornment={
              <InputAdornment position="start">
                <IconBuilding />
              </InputAdornment>
            }
            fullWidth
            required
          />
        </Grid>

        <Grid size={{ xs: 12, md: 6 }}>
          <CustomFormLabel htmlFor="deskripsi" sx={{ mt: 1.85 }}>Deskripsi</CustomFormLabel>
          <CustomOutlinedInput
            id="deskripsi"
            name="deskripsi"
            value={ekskulData.deskripsi || ""}
            onChange={handleChange}
            disabled={isianTerkunci}
            fullWidth
            required
          />
        </Grid>

        <Grid size={{ xs: 12, md: 6 }}>
          <CustomFormLabel htmlFor="pembina" sx={{ mt: 1.85 }}>Pembina</CustomFormLabel>
          <Autocomplete
            multiple
            id="pembina"
            options={pegawaiOptions}
            getOptionLabel={(option) => option?.nama || "-"}
            isOptionEqualToValue={samaPembina}
            loading={isPegawaiLoading}
            loadingText="Memuat daftar guru..."
            disabled={isianTerkunci}
            value={ekskulData.pembinaTerpilih || []}
            onChange={(event, newValue) => {
              onPembinaChange(newValue);
            }}
            renderInput={(params) => (
              <CustomTextField {...params} placeholder="Pilih Pembina Ekskul" />
            )}
          />
          {/* Semester baru dan libur semester: detail datang tanpa pembina, dan server menolak daftar kosong. */}
          {!ekskulData.pembinaTerpilih?.length && (
            <Alert severity={pembinaWajib ? "error" : "info"} sx={{ mt: 1 }}>
              Belum ada pembina untuk semester aktif. Pembina semester aktif perlu dipilih lagi sebelum menyimpan;
              pembina semester sebelumnya tetap tersimpan sebagai riwayat.
            </Alert>
          )}
          {isPegawaiError && (
            <Typography variant="caption" color="error" sx={{ mt: 0.5, display: "block" }}>
              Gagal memuat daftar guru. Pembina yang sudah tercatat tetap dipertahankan.
            </Typography>
          )}
        </Grid>

        <Grid size={{ xs: 12, md: 6 }}>
          <CustomFormLabel htmlFor="logo" sx={{ mt: 1.85 }}>
            Logo
          </CustomFormLabel>
          <Box
            display="flex"
            flexDirection="column"
            alignItems="flex-start"
            gap={1}
            mb={1}
          >
            {ekskulData.logo_file ? (
              logoLokalUrl ? (
                <Box
                  sx={{
                    border: '1px solid #E0E0E0',
                    borderRadius: 2,
                    p: 1,
                    backgroundColor: '#FAFAFA',
                    maxWidth: 140,
                    maxHeight: 140,
                    overflow: 'hidden'
                  }}
                >
                  <img
                    src={logoLokalUrl}
                    alt="Preview Logo"
                    style={{ width: '100%', height: 'auto', objectFit: 'contain' }}
                  />
                </Box>
              ) : (
                <Typography variant="body2">
                  File baru: {ekskulData.logo_file.name}
                </Typography>
              )
            ) : ekskulData.logo_url ? (
              <Box
                sx={{
                  border: '1px solid #E0E0E0',
                  borderRadius: 2,
                  p: 1,
                  backgroundColor: '#FAFAFA',
                  maxWidth: 140,
                  maxHeight: 140,
                  overflow: 'hidden'
                }}
              >
                <img
                  src={ekskulData.logo_url}
                  alt="Preview Logo"
                  style={{ width: '100%', height: 'auto', objectFit: 'contain' }}
                />
              </Box>
            ) : null}
            <CustomOutlinedInput
              id="logo"
              name="logo"
              type="file"
              inputProps={{ accept: ACCEPT_FOTO_PRESTASI }}
              onChange={onLogoChange}
              disabled={isianTerkunci}
              fullWidth
            />
          </Box>
        </Grid>
      </Grid>

      <Box sx={{ display: "flex", justifyContent: "flex-start", gap: 2, mt: 4 }}>
        {disabledSubmit && !isSubmitting ? (
          <Button type="submit" variant="contained" disabled sx={{ minWidth: "100px", height: "38px", textTransform: "none" }}>
            Simpan
          </Button>
        ) : (
          <SubmitButton type="submit" isLoading={isSubmitting}>Simpan</SubmitButton>
        )}
        <CancelButton onClick={handleCancel}>Batal</CancelButton>
      </Box>
    </Box>
  );
};

export default EkskulEditForm;
