import Grid from "@mui/material/Grid";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Box,
  Button,
  MenuItem,
  InputAdornment,
  Typography,
} from "@mui/material";
import {
  IconTrophy,
  IconBuilding,
} from "@tabler/icons-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { LocalizationProvider } from "@mui/x-date-pickers";
import { AdapterDateFns } from "@mui/x-date-pickers/AdapterDateFns";
import { DatePicker } from "@mui/x-date-pickers";
import CustomOutlinedInput from "src/components/forms/theme-elements/CustomOutlinedInput";
import CustomFormLabel from "src/components/forms/theme-elements/CustomFormLabel";
import CustomTextField from "src/components/forms/theme-elements/CustomTextField";
import CustomSelect from "src/components/forms/theme-elements/CustomSelect";
import SubmitButton from "src/components/button-group/SubmitButton";
import CancelButton from "src/components/button-group/CancelButton";
import AlertStatusUnggah from "src/components/berkas/AlertStatusUnggah";
import { turunkanKunciKirim } from "src/components/berkas/keadaanFormUnggah";
import {
  KONFIG_DAFTAR_UNGGAH,
  invalidasiDaftarUnggah,
} from "src/components/berkas/muatUlangDaftar";
import useObjectUrl from "src/hooks/useObjectUrl";
import { ekstrakInfoGalatUnggah } from "src/utils/galatUnggah";
import { kirimUnggah } from "src/utils/unggah";
import {
  ACCEPT_FOTO_PRESTASI,
  ACCEPT_SERTIFIKAT_PRESTASI,
  bangunFormDataPrestasiMadrasah,
  bisaPratinjauGambarLokal,
  validasiBerkasFotoPrestasi,
  validasiBerkasPrestasiGabungan,
  validasiBerkasSertifikatPrestasi,
} from "../../prestasi-siswa/prestasiHelper";

const enumKategoriSifat = [
  { label: "Akademik", value: "AKADEMIK" },
  { label: "Non Akademik", value: "NON_AKADEMIK" },
];

const enumKategoriBidang = [
  { label: "Sains", value: "SAINS" },
  { label: "Humaniora", value: "HUMANIORA" },
  { label: "Olahraga", value: "OLAHRAGA" },
  { label: "Seni", value: "SENI" },
  { label: "Keagamaan", value: "KEAGAMAAN" },
  { label: "Lingkungan", value: "LINGKUNGAN" },
  { label: "Teknologi", value: "TEKNOLOGI" },
  { label: "Lainnya", value: "LAINNYA" },
];

const enumTingkat = [
  { label: "Sekolah", value: "SEKOLAH" },
  { label: "Kecamatan", value: "KECAMATAN" },
  { label: "Kabupaten", value: "KABUPATEN" },
  { label: "Kota", value: "KOTA" },
  { label: "Provinsi", value: "PROVINSI" },
  { label: "Nasional", value: "NASIONAL" },
  { label: "Internasional", value: "INTERNASIONAL" },
];

const enumPeringkat = [
  { label: "Juara 1", value: "JUARA_1" },
  { label: "Juara 2", value: "JUARA_2" },
  { label: "Juara 3", value: "JUARA_3" },
  { label: "Harapan 1", value: "HARAPAN_1" },
  { label: "Harapan 2", value: "HARAPAN_2" },
  { label: "Harapan 3", value: "HARAPAN_3" },
  { label: "Finalis", value: "FINALIS" },
];

const PrestasiMadrasahForm = ({ setSuccess, setError }) => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const terpasangRef = useRef(true);
  const [statusUnggah, setStatusUnggah] = useState(null);
  const [galatUnggah, setGalatUnggah] = useState(null);

  const [formState, setFormState] = useState({
    nama_prestasi: "",
    kategori_sifat: "",
    kategori_bidang: "",
    tingkat: "",
    peringkat: "",
    penyelenggara: "",
    tanggal_pencapaian: null,  
    lokasi: "",
    link_berita: "",
    deskripsi: "",
    buktiSertifikatFile: null, 
    fotoKegiatanFile: null,   
  });

  useEffect(() => {
    terpasangRef.current = true;
    return () => {
      terpasangRef.current = false;
    };
  }, []);

  const fotoLokalPratinjau = bisaPratinjauGambarLokal(formState.fotoKegiatanFile)
    ? formState.fotoKegiatanFile
    : null;
  const fotoPreviewUrl = useObjectUrl(fotoLokalPratinjau);

  const mutation = useMutation({
    mutationKey: ["tambahPrestasiMadrasah"],
    mutationFn: async (formData) => {
      const response = await kirimUnggah({
        metode: "post",
        url: "/api/v1/admin-sekolah/prestasi-madrasah",
        data: formData,
        onStatus: (status) => {
          if (terpasangRef.current) setStatusUnggah(status);
        },
      });
      return response.data;
    },
    onSuccess: (data) => {
      invalidasiDaftarUnggah(queryClient, "prestasiMadrasah");
      if (!terpasangRef.current) return;
      setStatusUnggah(null);
      setGalatUnggah(null);
      setSuccess(data.msg || "Prestasi madrasah berhasil ditambahkan");
      setError("");
      setTimeout(() => {
        if (terpasangRef.current) navigate("/dashboard/admin-sekolah/prestasi-institusi");
      }, 3000);
    },
    onError: (error) => {
      if (!terpasangRef.current) return;
      setStatusUnggah(null);
      const info = ekstrakInfoGalatUnggah(error);
      if (info.dibatalkan) return;
      setGalatUnggah(info);
      setError("");
      setSuccess("");
    },
  });

  const {
    prosesAtauSelesai: sedangMengirimAtauSelesai,
    isianTerkunci,
    terkunciHasilTidakPasti,
    tombolSimpanTerkunci,
  } = turunkanKunciKirim({ mutasi: mutation, galatUnggah });

  const handleChange = (event) => {
    if (isianTerkunci) return;
    const { name, value } = event.target;
    setFormState((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleDateChange = (date) => {
    if (isianTerkunci) return;
    setFormState((prevState) => {
      const updated = { ...prevState };
      if (date) {
        updated.tanggal_pencapaian = date;
      } else {
        updated.tanggal_pencapaian = null;
      }
      return updated;
    });
  };

  const handleBuktiSertifikatChange = (event) => {
    if (isianTerkunci) return;
    const file = event.target.files[0];

    if (!file) {
      setFormState((prev) => ({ ...prev, buktiSertifikatFile: null }));
      return;
    }

    const hasilTunggal = validasiBerkasSertifikatPrestasi(file);
    if (!hasilTunggal.valid) {
      setError(hasilTunggal.pesan);
      setFormState((prev) => ({ ...prev, buktiSertifikatFile: null }));
      setTimeout(() => setError(""), 3000);
      return;
    }

    const hasilGabungan = validasiBerkasPrestasiGabungan({
      buktiSertifikat: file,
      fotoKegiatan: formState.fotoKegiatanFile,
    });
    if (!hasilGabungan.valid) {
      setError(hasilGabungan.pesan);
      setFormState((prev) => ({ ...prev, buktiSertifikatFile: null }));
      setTimeout(() => setError(""), 3000);
      return;
    }

    setFormState((prev) => ({
      ...prev,
      buktiSertifikatFile: file,
    }));
  };

  const handleFotoKegiatanChange = (event) => {
    if (isianTerkunci) return;
    const file = event.target.files[0];

    if (!file) {
      setFormState((prev) => ({ ...prev, fotoKegiatanFile: null }));
      return;
    }

    const hasilTunggal = validasiBerkasFotoPrestasi(file);
    if (!hasilTunggal.valid) {
      setError(hasilTunggal.pesan);
      setFormState((prev) => ({ ...prev, fotoKegiatanFile: null }));
      setTimeout(() => setError(""), 3000);
      return;
    }

    const hasilGabungan = validasiBerkasPrestasiGabungan({
      buktiSertifikat: formState.buktiSertifikatFile,
      fotoKegiatan: file,
    });
    if (!hasilGabungan.valid) {
      setError(hasilGabungan.pesan);
      setFormState((prev) => ({ ...prev, fotoKegiatanFile: null }));
      setTimeout(() => setError(""), 3000);
      return;
    }

    setFormState((prev) => ({
      ...prev,
      fotoKegiatanFile: file,
    }));
  };

  const kirimPrestasi = () => {
    if (tombolSimpanTerkunci) return;
    const {
      nama_prestasi,
      kategori_sifat,
      kategori_bidang,
      tingkat,
      peringkat,
      penyelenggara,
      tanggal_pencapaian,
      buktiSertifikatFile,
      fotoKegiatanFile,
    } = formState;

    if (
      !nama_prestasi ||
      !kategori_sifat ||
      !kategori_bidang ||
      !tingkat ||
      !peringkat ||
      !penyelenggara ||
      !tanggal_pencapaian
    ) {
      setError("Lengkapi seluruh field wajib bertanda *.");
      setSuccess("");
      return;
    }

    const hasilBerkas = validasiBerkasPrestasiGabungan({
      buktiSertifikat: buktiSertifikatFile,
      fotoKegiatan: fotoKegiatanFile,
    });
    if (!hasilBerkas.valid) {
      setError(hasilBerkas.pesan);
      setSuccess("");
      return;
    }

    setError("");
    setGalatUnggah(null);
    setStatusUnggah(null);

    const formData = bangunFormDataPrestasiMadrasah({
      data: formState,
      buktiSertifikat: buktiSertifikatFile,
      fotoKegiatan: fotoKegiatanFile,
    });

    mutation.mutate(formData);
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    kirimPrestasi();
  };

  const handleCancel = () => navigate(-1);

  return (
    <Box component="form" onSubmit={handleSubmit} sx={{ mt: -4 }}>
      <Grid container spacing={2} rowSpacing={1}>
        <Grid size={{ xs: 12, md: 6 }}>
          <CustomFormLabel htmlFor="nama_prestasi" sx={{ mt: 1.85 }}>
            Nama Prestasi
          </CustomFormLabel>
          <CustomOutlinedInput
            id="nama_prestasi"
            name="nama_prestasi"
            value={formState.nama_prestasi}
            onChange={handleChange}
            disabled={isianTerkunci}
            startAdornment={
              <InputAdornment position="start">
                <IconTrophy />
              </InputAdornment>
            }
            placeholder="Contoh: Juara 1 Lomba Film Pendek Madrasah"
            fullWidth
            required
          />
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <CustomFormLabel htmlFor="kategori_sifat" sx={{ mt: 1.85 }}>
            Sifat Prestasi
          </CustomFormLabel>
          <CustomSelect
            id="kategori_sifat"
            name="kategori_sifat"
            value={formState.kategori_sifat}
            onChange={handleChange}
            disabled={isianTerkunci}
            fullWidth
            required
          >
            <MenuItem value="" disabled>
              Pilih Sifat Prestasi
            </MenuItem>
            {enumKategoriSifat.map((opt) => (
              <MenuItem key={opt.value} value={opt.value}>
                {opt.label}
              </MenuItem>
            ))}
          </CustomSelect>
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <CustomFormLabel htmlFor="kategori_bidang" sx={{ mt: 1.85 }}>
            Bidang Prestasi
          </CustomFormLabel>
          <CustomSelect
            id="kategori_bidang"
            name="kategori_bidang"
            value={formState.kategori_bidang}
            onChange={handleChange}
            disabled={isianTerkunci}
            fullWidth
            required
          >
            <MenuItem value="" disabled>
              Pilih Bidang Prestasi
            </MenuItem>
            {enumKategoriBidang.map((opt) => (
              <MenuItem key={opt.value} value={opt.value}>
                {opt.label}
              </MenuItem>
            ))}
          </CustomSelect>
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <CustomFormLabel htmlFor="tingkat" sx={{ mt: 1.85 }}>
            Tingkat
          </CustomFormLabel>
          <CustomSelect
            id="tingkat"
            name="tingkat"
            value={formState.tingkat}
            onChange={handleChange}
            disabled={isianTerkunci}
            fullWidth
            required
          >
            <MenuItem value="" disabled>
              Pilih Tingkat
            </MenuItem>
            {enumTingkat.map((opt) => (
              <MenuItem key={opt.value} value={opt.value}>
                {opt.label}
              </MenuItem>
            ))}
          </CustomSelect>
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <CustomFormLabel htmlFor="peringkat" sx={{ mt: 1.85 }}>
            Peringkat
          </CustomFormLabel>
          <CustomSelect
            id="peringkat"
            name="peringkat"
            value={formState.peringkat}
            onChange={handleChange}
            disabled={isianTerkunci}
            fullWidth
          >
            <MenuItem value="" disabled>
              Pilih Peringkat
            </MenuItem>
            {enumPeringkat.map((opt) => (
              <MenuItem key={opt.value} value={opt.value}>
                {opt.label}
              </MenuItem>
            ))}
          </CustomSelect>
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <CustomFormLabel htmlFor="penyelenggara" sx={{ mt: 1.85 }}>
            Penyelenggara
          </CustomFormLabel>
          <CustomOutlinedInput
            id="penyelenggara"
            name="penyelenggara"
            value={formState.penyelenggara}
            onChange={handleChange}
            disabled={isianTerkunci}
            placeholder="Contoh: Kementerian Agama RI"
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
          <CustomFormLabel htmlFor="tanggal_pencapaian" sx={{ mt: 1.85 }}>
            Tanggal Pencapaian
          </CustomFormLabel>
          <LocalizationProvider dateAdapter={AdapterDateFns}>
            <DatePicker
              value={formState.tanggal_pencapaian || null}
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
        <Grid size={{ xs: 12, md: 6 }}>
          <CustomFormLabel htmlFor="lokasi" sx={{ mt: 1.85 }}>
            Lokasi (Opsional)
          </CustomFormLabel>
          <CustomOutlinedInput
            id="lokasi"
            name="lokasi"
            value={formState.lokasi}
            onChange={handleChange}
            disabled={isianTerkunci}
            placeholder="Contoh: Jakarta, Bandung, Online, dll."
            fullWidth
          />
        </Grid>
        <Grid size={{ xs: 12 }}>
          <CustomFormLabel htmlFor="link_berita" sx={{ mt: 1.85 }}>
            Link Berita (Opsional)
          </CustomFormLabel>
          <CustomOutlinedInput
            id="link_berita"
            name="link_berita"
            value={formState.link_berita}
            onChange={handleChange}
            disabled={isianTerkunci}
            placeholder="Masukkan URL berita resmi jika ada"
            fullWidth
          />
        </Grid>
        <Grid size={{ xs: 12 }}>
          <CustomFormLabel htmlFor="deskripsi" sx={{ mt: 1.85 }}>
            Deskripsi (Opsional)
          </CustomFormLabel>
          <CustomTextField
            id="deskripsi"
            name="deskripsi"
            value={formState.deskripsi}
            onChange={handleChange}
            disabled={isianTerkunci}
            multiline
            minRows={3}
            fullWidth
            placeholder="Tuliskan ringkasan prestasi, detail lomba, atau catatan penting lainnya."
          />
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <CustomFormLabel htmlFor="bukti_sertifikat" sx={{ mt: 1.85 }}>
            Bukti Sertifikat (PDF atau Gambar)
          </CustomFormLabel>
          <Box
            display="flex"
            flexDirection="column"
            alignItems="flex-start"
            gap={1}
            mb={1}
          >
            {formState.buktiSertifikatFile && (
              <Typography variant="body2">
                File terpilih: {formState.buktiSertifikatFile.name}
              </Typography>
            )}
            <CustomOutlinedInput
              id="bukti_sertifikat"
              name="bukti_sertifikat"
              type="file"
              inputProps={{ accept: ACCEPT_SERTIFIKAT_PRESTASI }}
              onChange={handleBuktiSertifikatChange}
              disabled={isianTerkunci}
              fullWidth
            />
            <Typography variant="caption" sx={{ mt: 0.5 }}>
              Format PDF (maks 9,5 MiB) atau gambar JPG/PNG/WebP/HEIC (maks 12 MiB).
            </Typography>
          </Box>
        </Grid>

        {/* Foto Kegiatan (Image) */}
        <Grid size={{ xs: 12, md: 6 }}>
          <CustomFormLabel htmlFor="foto_kegiatan" sx={{ mt: 1.85 }}>
            Foto Kegiatan (Gambar)
          </CustomFormLabel>
          <Box
            display="flex"
            flexDirection="column"
            alignItems="flex-start"
            gap={1}
            mb={1}
          >
            {formState.fotoKegiatanFile && (
              fotoPreviewUrl ? (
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
                    src={fotoPreviewUrl}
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
                  File terpilih: {formState.fotoKegiatanFile.name}
                </Typography>
              )
            )}
            <CustomOutlinedInput
              id="foto_kegiatan"
              name="foto_kegiatan"
              type="file"
              inputProps={{ accept: ACCEPT_FOTO_PRESTASI }}
              onChange={handleFotoKegiatanChange}
              disabled={isianTerkunci}
              fullWidth
            />
            <Typography variant="caption" sx={{ mt: 0.5 }}>
              Format gambar JPG/PNG/WebP/HEIC, maksimal 12 MiB.
            </Typography>
          </Box>
        </Grid>
      </Grid>

      <AlertStatusUnggah
        statusUnggah={statusUnggah}
        galatUnggah={galatUnggah}
        labelDaftar={KONFIG_DAFTAR_UNGGAH.prestasiMadrasah.labelDaftar}
        daftarAktifDiHalaman={KONFIG_DAFTAR_UNGGAH.prestasiMadrasah.daftarAktifDiHalaman}
        sedangMengirim={mutation.isPending}
        onTutup={() => setGalatUnggah(null)}
        onPeriksaDaftar={() => {
          invalidasiDaftarUnggah(queryClient, "prestasiMadrasah");
          navigate(KONFIG_DAFTAR_UNGGAH.prestasiMadrasah.ruteDaftar);
        }}
        onCobaLagi={kirimPrestasi}
        sx={{ mt: 3 }}
      />

      <Box
        sx={{ display: "flex", justifyContent: "flex-start", gap: 2, mt: 4 }}
      >
        {terkunciHasilTidakPasti && !sedangMengirimAtauSelesai ? (
          <Button type="submit" variant="contained" disabled sx={{ minWidth: "100px", height: "38px", textTransform: "none" }}>
            Simpan
          </Button>
        ) : (
          <SubmitButton isLoading={sedangMengirimAtauSelesai}>Simpan</SubmitButton>
        )}
        <CancelButton onClick={handleCancel}>Batal</CancelButton>
      </Box>
    </Box>
  );
};

export default PrestasiMadrasahForm;
