import PropTypes from "prop-types";
import { useMemo, useState } from "react";
import Grid from "@mui/material/Grid";
import {
  Box,
  Button,
  InputAdornment,
  CircularProgress,
  MenuItem,
  Typography
} from "@mui/material";
import Autocomplete from "@mui/material/Autocomplete";
import { IconIdBadge2, IconUser } from "@tabler/icons-react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import axiosInstance from "src/utils/axiosInstance";
import { kosongkanBilaDitolak } from "src/utils/pilihanBerkas";
import SubmitButton from "src/components/button-group/SubmitButton";
import CancelButton from "src/components/button-group/CancelButton";
import CustomTextField from "src/components/forms/theme-elements/CustomTextField";
import CustomFormLabel from "src/components/forms/theme-elements/CustomFormLabel";
import CustomSelect from "src/components/forms/theme-elements/CustomSelect";
import CustomOutlinedInput from "src/components/forms/theme-elements/CustomOutlinedInput";
import TombolBerkas from "src/components/berkas/TombolBerkas";
import useObjectUrl from "src/hooks/useObjectUrl";
import { pilihSumberBerkas } from "src/utils/berkas";
import { LocalizationProvider } from "@mui/x-date-pickers";
import { AdapterDateFns } from "@mui/x-date-pickers/AdapterDateFns";
import { DatePicker } from "@mui/x-date-pickers";
import {
  ACCEPT_FOTO_PRESTASI,
  ACCEPT_SERTIFIKAT_PRESTASI,
  bisaPratinjauGambarLokal,
  gabungkanOpsiSiswa,
  harusGantiFormDenganGalatDropdown,
  simpanOpsiSiswaTerpilih,
  susunSertakanAnggotaAwal,
  turunkanPilihanSiswa,
} from "../prestasiHelper";

const LARIK_KOSONG = Object.freeze([]);

const jenisPesertaOptions = [
  { value: "INDIVIDU", label: "Individu" },
  { value: "REGU", label: "Regu / Kelompok" }
];

const kategoriSifatOptions = [
  { value: "AKADEMIK", label: "Akademik" },
  { value: "NON_AKADEMIK", label: "Non Akademik" }
];

const kategoriBidangOptions = [
  { value: "SAINS", label: "Sains" },
  { value: "HUMANIORA", label: "Humaniora" },
  { value: "OLAHRAGA", label: "Olahraga" },
  { value: "SENI", label: "Seni" },
  { value: "KEAGAMAAN", label: "Keagamaan" },
  { value: "LINGKUNGAN", label: "Lingkungan" },
  { value: "TEKNOLOGI", label: "Teknologi" },
  { value: "LAINNYA", label: "Lainnya" }
];

const tingkatOptions = [
  { value: "SEKOLAH", label: "Sekolah" },
  { value: "KECAMATAN", label: "Kecamatan" },
  { value: "KABUPATEN", label: "Kabupaten" },
  { value: "KOTA", label: "Kota" },
  { value: "PROVINSI", label: "Provinsi" },
  { value: "NASIONAL", label: "Nasional" },
  { value: "INTERNASIONAL", label: "Internasional" }
];

const peringkatOptions = [
  { value: "JUARA_1", label: "Juara 1" },
  { value: "JUARA_2", label: "Juara 2" },
  { value: "JUARA_3", label: "Juara 3" },
  { value: "HARAPAN_1", label: "Harapan 1" },
  { value: "HARAPAN_2", label: "Harapan 2" },
  { value: "HARAPAN_3", label: "Harapan 3" },
  { value: "FINALIS", label: "Finalis" },
];

const PrestasiSiswaEditForm = ({
  prestasiData,
  berkasSertifikat = null,
  anggotaAwal = LARIK_KOSONG,
  siapMuatDropdown = true,
  handleChange,
  handleSubmit,
  handleCancel,
  handleDateChange,
  handleFileChange,
  filesState,
  isLoading,
  isSubmitting = false,
  isianTerkunci = false,
  disabledSubmit = false
}) => {
  const [opsiTersimpan, setOpsiTersimpan] = useState(LARIK_KOSONG);

  const sertakanCsv = useMemo(
    () => susunSertakanAnggotaAwal(anggotaAwal),
    [anggotaAwal]
  );

  const {
    data: siswaOptionsRaw = LARIK_KOSONG,
    isLoading: isSiswaLoading,
    isError: isSiswaError,
    dataUpdatedAt: siswaDataUpdatedAt
  } = useQuery({
    queryKey: ["siswaOptions", sertakanCsv],
    enabled: siapMuatDropdown,
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const res = await axiosInstance.get("/api/v1/admin-sekolah/dropdown/siswa", {
        ...(sertakanCsv ? { params: { sertakan: sertakanCsv } } : {}),
      });
      return res.data.data;
    }
  });

  const siswaOptions = useMemo(
    () => gabungkanOpsiSiswa(siswaOptionsRaw, anggotaAwal, opsiTersimpan),
    [siswaOptionsRaw, anggotaAwal, opsiTersimpan]
  );

  const {
    data: ekskulOptions = LARIK_KOSONG,
    isLoading: isEkskulLoading,
    isError: isEkskulError,
    dataUpdatedAt: ekskulDataUpdatedAt
  } = useQuery({
    queryKey: ["ekskulOptions"],
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const res = await axiosInstance.get("/api/v1/admin-sekolah/dropdown/ekskul");
      return res.data.data;
    }
  });

  const siswaIds = prestasiData?.siswa_ids ?? LARIK_KOSONG;
  const selectedSiswa = useMemo(
    () => turunkanPilihanSiswa(siswaIds, siswaOptions, anggotaAwal, opsiTersimpan),
    [siswaIds, siswaOptions, anggotaAwal, opsiTersimpan]
  );

  const berkasAktif = berkasSertifikat ?? prestasiData?.berkas ?? null;
  const sumberSertifikat = pilihSumberBerkas(berkasAktif, prestasiData?.bukti_sertifikat_url);
  const labelTombolSertifikat =
    sumberSertifikat?.jenis === "berkas" && !sumberSertifikat.bisaPratinjau
      ? "Unduh Sertifikat"
      : "Lihat Sertifikat";

  const fotoLokalPratinjau = bisaPratinjauGambarLokal(filesState.foto_kegiatan)
    ? filesState.foto_kegiatan
    : null;
  const fotoLokalUrl = useObjectUrl(fotoLokalPratinjau);

  const pernahAdaOpsiSiswa = siswaDataUpdatedAt > 0 || siswaOptions.length > 0;
  const pernahAdaOpsiEkskul = ekskulDataUpdatedAt > 0 || ekskulOptions.length > 0;
  const gantiFormKarenaGalatDropdown = harusGantiFormDenganGalatDropdown({
    isSiswaError,
    isEkskulError,
    pernahAdaOpsiSiswa,
    pernahAdaOpsiEkskul,
  });

  if (isLoading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" height="40px">
        <CircularProgress />
      </Box>
    );
  }

  if (gantiFormKarenaGalatDropdown) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" height="40px">
        <Typography color="error">Gagal memuat data dropdown</Typography>
      </Box>
    );
  }

  return (
    <Box component="form" onSubmit={handleSubmit} sx={{ mt: -5 }}>
      <Box sx={{ borderRadius: 2, mt: 0 }}>
        <Grid container spacing={2} rowSpacing={1}>
          {/* NAMA PRESTASI */}
          <Grid size={{ xs: 12, md: 6 }}>
            <CustomFormLabel htmlFor="nama_prestasi" sx={{ mt: 4 }}>
              Nama Prestasi
            </CustomFormLabel>
            <CustomOutlinedInput
              id="nama_prestasi"
              name="nama_prestasi"
              value={prestasiData.nama_prestasi || ""}
              onChange={handleChange}
              disabled={isianTerkunci}
              startAdornment={
                <InputAdornment position="start">
                  <IconIdBadge2 />
                </InputAdornment>
              }
              fullWidth
              required
            />
          </Grid>

          {/* JENIS PESERTA */}
          <Grid size={{ xs: 12, md: 6 }}>
            <CustomFormLabel htmlFor="jenis_peserta" sx={{ mt: 4 }}>
              Jenis Peserta
            </CustomFormLabel>
            <CustomSelect
              id="jenis_peserta"
              name="jenis_peserta"
              value={prestasiData.jenis_peserta || ""}
              onChange={handleChange}
              disabled={isianTerkunci}
              fullWidth
              required
            >
              <MenuItem value="" disabled>
                Pilih Jenis Peserta
              </MenuItem>
              {jenisPesertaOptions.map((opt) => (
                <MenuItem key={opt.value} value={opt.value}>
                  {opt.label}
                </MenuItem>
              ))}
            </CustomSelect>
          </Grid>

          {/* KATEGORI SIFAT */}
          <Grid size={{ xs: 12, md: 6 }}>
            <CustomFormLabel htmlFor="kategori_sifat" sx={{ mt: 1.85 }}>
              Kategori (Akademik / Non Akademik)
            </CustomFormLabel>
            <CustomSelect
              id="kategori_sifat"
              name="kategori_sifat"
              value={prestasiData.kategori_sifat || ""}
              onChange={handleChange}
              disabled={isianTerkunci}
              fullWidth
              required
            >
              <MenuItem value="" disabled>
                Pilih Kategori Sifat
              </MenuItem>
              {kategoriSifatOptions.map((opt) => (
                <MenuItem key={opt.value} value={opt.value}>
                  {opt.label}
                </MenuItem>
              ))}
            </CustomSelect>
          </Grid>

          {/* KATEGORI BIDANG */}
          <Grid size={{ xs: 12, md: 6 }}>
            <CustomFormLabel htmlFor="kategori_bidang" sx={{ mt: 1.85 }}>
              Bidang Prestasi
            </CustomFormLabel>
            <CustomSelect
              id="kategori_bidang"
              name="kategori_bidang"
              value={prestasiData.kategori_bidang || ""}
              onChange={handleChange}
              disabled={isianTerkunci}
              fullWidth
              required
            >
              <MenuItem value="" disabled>
                Pilih Bidang Prestasi
              </MenuItem>
              {kategoriBidangOptions.map((opt) => (
                <MenuItem key={opt.value} value={opt.value}>
                  {opt.label}
                </MenuItem>
              ))}
            </CustomSelect>
          </Grid>

          {/* TINGKAT */}
          <Grid size={{ xs: 12, md: 6 }}>
            <CustomFormLabel htmlFor="tingkat" sx={{ mt: 1.85 }}>
              Tingkat Lomba
            </CustomFormLabel>
            <CustomSelect
              id="tingkat"
              name="tingkat"
              value={prestasiData.tingkat || ""}
              onChange={handleChange}
              disabled={isianTerkunci}
              fullWidth
              required
            >
              <MenuItem value="" disabled>
                Pilih Tingkat
              </MenuItem>
              {tingkatOptions.map((opt) => (
                <MenuItem key={opt.value} value={opt.value}>
                  {opt.label}
                </MenuItem>
              ))}
            </CustomSelect>
          </Grid>

          {/* PERINGKAT */}
          <Grid size={{ xs: 12, md: 6 }}>
            <CustomFormLabel htmlFor="peringkat" sx={{ mt: 1.85 }}>
              Peringkat
            </CustomFormLabel>
            <CustomSelect
              id="peringkat"
              name="peringkat"
              value={prestasiData.peringkat || ""}
              onChange={handleChange}
              disabled={isianTerkunci}
              fullWidth
              required
            >
              <MenuItem value="" disabled>
                Pilih Peringkat
              </MenuItem>
              {peringkatOptions.map((opt) => (
                <MenuItem key={opt.value} value={opt.value}>
                  {opt.label}
                </MenuItem>
              ))}
            </CustomSelect>
          </Grid>

          {/* PENYELENGGARA */}
          <Grid size={{ xs: 12, md: 6 }}>
            <CustomFormLabel htmlFor="penyelenggara" sx={{ mt: 1.85 }}>
              Penyelenggara
            </CustomFormLabel>
            <CustomOutlinedInput
              id="penyelenggara"
              name="penyelenggara"
              value={prestasiData.penyelenggara || ""}
              onChange={handleChange}
              disabled={isianTerkunci}
              startAdornment={
                <InputAdornment position="start">
                  <IconUser />
                </InputAdornment>
              }
              fullWidth
              required
            />
          </Grid>

          {/* TANGGAL PENCAPAIAN */}
          <Grid size={{ xs: 12, md: 6 }}>
            <CustomFormLabel htmlFor="tanggal_pencapaian" sx={{ mt: 1.85 }}>
              Tanggal Pencapaian
            </CustomFormLabel>
            <LocalizationProvider dateAdapter={AdapterDateFns}>
              <DatePicker
                value={prestasiData.tanggal_pencapaian || null}
                onChange={handleDateChange}
                disabled={isianTerkunci}
                slotProps={{
                  textField: {
                    fullWidth: true,
                    size: "medium",
                    InputProps: {
                      sx: {
                        height: "46px",
                        paddingHorizontal: 0,
                      },
                    },
                  },
                }}
              />
            </LocalizationProvider>
          </Grid>

          {/* LOKASI */}
          <Grid size={{ xs: 12, md: 6 }}>
            <CustomFormLabel htmlFor="lokasi" sx={{ mt: 1.85 }}>
              Lokasi (Opsional)
            </CustomFormLabel>
            <CustomOutlinedInput
              id="lokasi"
              name="lokasi"
              value={prestasiData.lokasi || ""}
              onChange={handleChange}
              disabled={isianTerkunci}
              placeholder="Contoh: Jakarta, Bandung, Online, dll."
              fullWidth
            />
          </Grid>

          {/* LINK BERITA */}
          <Grid size={{ xs: 12 }}>
            <CustomFormLabel htmlFor="link_berita" sx={{ mt: 1.85 }}>
              Link Berita (Opsional)
            </CustomFormLabel>
            <CustomOutlinedInput
              id="link_berita"
              name="link_berita"
              value={prestasiData.link_berita || ""}
              onChange={handleChange}
              disabled={isianTerkunci}
              placeholder="Masukkan URL berita resmi jika ada"
              fullWidth
            />
          </Grid>

          {/* EKSKUL (OPSIONAL) */}
          <Grid size={{ xs: 12, md: 6 }}>
            <CustomFormLabel htmlFor="ekskul_id" sx={{ mt: 1.85 }}>
              Terkait Ekskul (Opsional)
            </CustomFormLabel>
            <CustomSelect
              id="ekskul_id"
              name="ekskul_id"
              value={prestasiData.ekskul_id || ""}
              onChange={handleChange}
              disabled={isianTerkunci}
              fullWidth
              displayEmpty
            >
              <MenuItem value="">
                Tidak terkait ekskul
              </MenuItem>
              {isEkskulLoading ? (
                <MenuItem value="" disabled>
                  Memuat...
                </MenuItem>
              ) : (
                ekskulOptions.map((opt) => (
                  <MenuItem key={opt.id} value={opt.id}>
                    {opt.nama_ekskul}
                  </MenuItem>
                ))
              )}
            </CustomSelect>
            {isEkskulError && (
              <Typography variant="caption" color="error" sx={{ mt: 0.5, display: "block" }}>
                Gagal memperbarui daftar ekskul.
              </Typography>
            )}
          </Grid>

          {/* DESKRIPSI */}
          <Grid size={{ xs: 12 }}>
            <CustomFormLabel htmlFor="deskripsi" sx={{ mt: 1.85 }}>
              Deskripsi / Keterangan (Opsional)
            </CustomFormLabel>
            <CustomTextField
              id="deskripsi"
              name="deskripsi"
              value={prestasiData.deskripsi || ""}
              onChange={handleChange}
              disabled={isianTerkunci}
              fullWidth
              multiline
              minRows={3}
            />
          </Grid>

          {/* MULTI SELECT SISWA (ANGGOTA) */}
          <Grid size={{ xs: 12 }}>
            <CustomFormLabel htmlFor="siswa_ids" sx={{ mt: 1.85 }}>
              Anggota (Siswa)
            </CustomFormLabel>
            <Autocomplete
              multiple
              id="siswa_ids"
              options={siswaOptions}
              isOptionEqualToValue={(option, value) => option.id === value.id}
              getOptionLabel={(option) =>
                option?.User?.name
                  ? `${option.User.name}${
                      option?.Kelas?.nama_kelas ? ` — ${option.Kelas.nama_kelas}` : ""
                    }${option?.tidak_lagi_di_kelas ? " (tidak lagi di kelas)" : ""}`
                  : "-"
              }
              loading={isSiswaLoading}
              value={selectedSiswa}
              disabled={isianTerkunci}
              onChange={(event, newValue) => {
                setOpsiTersimpan((prev) => simpanOpsiSiswaTerpilih(prev, newValue));
                const ids = newValue.map((opt) => opt.id);
                handleChange({
                  target: { name: "siswa_ids", value: ids }
                });
              }}
              limitTags={3}
              size="small"
              renderOption={(props, option) => (
                <li {...props} key={option.id}>
                  {option?.User?.name || "-"}
                  {option?.Kelas?.nama_kelas ? ` — ${option.Kelas.nama_kelas}` : ""}
                  {option?.tidak_lagi_di_kelas ? " (tidak lagi di kelas)" : ""}
                </li>
              )}
              renderInput={(params) => (
                <CustomTextField
                  {...params}
                  placeholder="Cari / pilih siswa"
                  sx={{
                    "& .MuiInputBase-root": {
                      minHeight: 44,
                      paddingTop: "2px",
                      paddingBottom: "2px"
                    },
                    "& .MuiChip-root": {
                      height: 24,
                      fontSize: 12,
                      marginTop: 0.5
                    }
                  }}
                />
              )}
            />
            <Typography variant="caption" sx={{ mt: 0.5, display: "block" }}>
              • INDIVIDU: wajib 1 siswa &bull; REGU: minimal 2 siswa
            </Typography>
            {isSiswaError && (
              <Typography variant="caption" color="error" sx={{ mt: 0.5, display: "block" }}>
                Gagal memperbarui daftar siswa. Pilihan yang sudah ada tetap dipertahankan.
              </Typography>
            )}
          </Grid>

          {/* BUKTI SERTIFIKAT (PDF ATAU GAMBAR) */}
          <Grid size={{ xs: 12, md: 6 }}>
            <CustomFormLabel htmlFor="bukti_sertifikat" sx={{ mt: 1.85 }}>
              Bukti Sertifikat (PDF atau Gambar)
            </CustomFormLabel>
            <Box display="flex" flexDirection="column" alignItems="flex-start" gap={1} mb={1}>
              {sumberSertifikat && (
                <TombolBerkas
                  berkas={berkasAktif}
                  urlLama={prestasiData.bukti_sertifikat_url}
                  label={labelTombolSertifikat}
                  judulDialog="Bukti Sertifikat Prestasi Siswa"
                  tampilkanUkuran
                />
              )}
              {filesState.bukti_sertifikat && (
                <Typography variant="body2">
                  File baru: {filesState.bukti_sertifikat.name}
                </Typography>
              )}
              <CustomOutlinedInput
                id="bukti_sertifikat"
                name="bukti_sertifikat"
                type="file"
                inputProps={{ accept: ACCEPT_SERTIFIKAT_PRESTASI }}
                onChange={(e) => {
                  const file = e.target.files[0] || null;
                  kosongkanBilaDitolak(e.target, handleFileChange("bukti_sertifikat", file));
                }}
                fullWidth
                disabled={isianTerkunci}
              />
              <Typography variant="caption" sx={{ mt: 0.5 }}>
                Format PDF (maks 9,5 MiB) atau gambar JPG/PNG/WebP/HEIC (maks 12 MiB).
              </Typography>
            </Box>
          </Grid>

          {/* FOTO KEGIATAN (IMAGE) */}
          <Grid size={{ xs: 12, md: 6 }}>
            <CustomFormLabel htmlFor="foto_kegiatan" sx={{ mt: 1.85 }}>
              Foto Kegiatan (Gambar)
            </CustomFormLabel>
            <Box display="flex" flexDirection="column" alignItems="flex-start" gap={1} mb={1}>
              {prestasiData.foto_kegiatan_url && !filesState.foto_kegiatan && (
                <Box
                  sx={{
                    border: "1px solid #E0E0E0",
                    borderRadius: 2,
                    p: 1,
                    backgroundColor: "#FAFAFA",
                    maxWidth: 160,
                    maxHeight: 160,
                    overflow: "hidden",
                  }}
                >
                  <img
                    src={prestasiData.foto_kegiatan_url}
                    alt="Foto Kegiatan"
                    style={{
                      width: "100%",
                      height: "auto",
                      objectFit: "contain",
                    }}
                  />
                </Box>
              )}
              {filesState.foto_kegiatan && (
                fotoLokalUrl ? (
                  <Box
                    sx={{
                      border: "1px solid #E0E0E0",
                      borderRadius: 2,
                      p: 1,
                      backgroundColor: "#FAFAFA",
                      maxWidth: 160,
                      maxHeight: 160,
                      overflow: "hidden",
                    }}
                  >
                    <img
                      src={fotoLokalUrl}
                      alt="Preview Foto Kegiatan"
                      style={{
                        width: "100%",
                        height: "auto",
                        objectFit: "contain",
                      }}
                    />
                  </Box>
                ) : (
                  <Typography variant="body2">
                    File baru: {filesState.foto_kegiatan.name}
                  </Typography>
                )
              )}
              <CustomOutlinedInput
                id="foto_kegiatan"
                name="foto_kegiatan"
                type="file"
                inputProps={{ accept: ACCEPT_FOTO_PRESTASI }}
                onChange={(e) => {
                  const file = e.target.files[0] || null;
                  kosongkanBilaDitolak(e.target, handleFileChange("foto_kegiatan", file));
                }}
                fullWidth
                disabled={isianTerkunci}
              />
              <Typography variant="caption" sx={{ mt: 0.5 }}>
                Format gambar JPG/PNG/WebP/HEIC, maksimal 12 MiB.
              </Typography>
            </Box>
          </Grid>
        </Grid>
      </Box>

      <Box sx={{ display: "flex", justifyContent: "flex-start", gap: 2, mt: 3 }}>
        {disabledSubmit && !isSubmitting ? (
          <Button type="submit" variant="contained" disabled sx={{ minWidth: "100px", height: "38px", textTransform: "none" }}>
            Simpan
          </Button>
        ) : (
          <SubmitButton type="submit" isLoading={isSubmitting}>
            Simpan
          </SubmitButton>
        )}
        <CancelButton onClick={handleCancel}>Batal</CancelButton>
      </Box>
    </Box>
  );
};

PrestasiSiswaEditForm.propTypes = {
  prestasiData: PropTypes.object.isRequired,
  berkasSertifikat: PropTypes.object,
  anggotaAwal: PropTypes.array,
  siapMuatDropdown: PropTypes.bool,
  handleChange: PropTypes.func.isRequired,
  handleSubmit: PropTypes.func.isRequired,
  handleCancel: PropTypes.func.isRequired,
  handleDateChange: PropTypes.func.isRequired,
  handleFileChange: PropTypes.func.isRequired,
  filesState: PropTypes.shape({
    bukti_sertifikat: PropTypes.any,
    foto_kegiatan: PropTypes.any,
  }).isRequired,
  isLoading: PropTypes.bool.isRequired,
  isSubmitting: PropTypes.bool,
  isianTerkunci: PropTypes.bool,
  disabledSubmit: PropTypes.bool
};

export default PrestasiSiswaEditForm;
