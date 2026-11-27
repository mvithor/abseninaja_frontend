import Grid from "@mui/material/Grid";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Box,
  Button,
  InputAdornment,
  Autocomplete,
  Typography,
} from "@mui/material";
import CustomFormLabel from "src/components/forms/theme-elements/CustomFormLabel";
import CustomOutlinedInput from "src/components/forms/theme-elements/CustomOutlinedInput";
import CustomTextField from "src/components/forms/theme-elements/CustomTextField";
import SubmitButton from "src/components/button-group/SubmitButton";
import CancelButton from "src/components/button-group/CancelButton";
import AlertStatusUnggah from "src/components/berkas/AlertStatusUnggah";
import { turunkanKunciKirim } from "src/components/berkas/keadaanFormUnggah";
import {
  KONFIG_DAFTAR_UNGGAH,
  invalidasiDaftarUnggah,
  muatUlangDaftarLayar,
} from "src/components/berkas/muatUlangDaftar";
import useObjectUrl from "src/hooks/useObjectUrl";
import { IconBuilding } from "@tabler/icons-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { OPSI_MUTASI_TANPA_JEDA } from "src/utils/hasilTidakPasti";
import axiosInstance from "src/utils/axiosInstance";
import { ekstrakInfoGalatUnggah } from "src/utils/galatUnggah";
import { kirimUnggah } from "src/utils/unggah";
import { validasiBerkasLogoEkskul } from "src/apps/admin-sekolah/data-siswa/Add/imporExcelHelper";
import { validasiLogoTambahEkskul } from "src/apps/admin-sekolah/ekskul/pembinaEkskul";
import { ACCEPT_FOTO_PRESTASI, bisaPratinjauGambarLokal } from "src/apps/admin-sekolah/prestasi-siswa/prestasiHelper";

const TambahEkskulForm = ({ setSuccess, setError }) => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const terpasangRef = useRef(true);
  const [statusUnggah, setStatusUnggah] = useState(null);
  const [galatUnggah, setGalatUnggah] = useState(null);

  const [formState, setFormState] = useState({
    logo_file: null,
    nama_ekskul: "",
    deskripsi:"",
    pembinaTerpilih: [],
  });

  useEffect(() => {
    terpasangRef.current = true;
    return () => {
      terpasangRef.current = false;
    };
  }, []);

  const logoPratinjau = bisaPratinjauGambarLokal(formState.logo_file) ? formState.logo_file : null;
  const logoPreviewUrl = useObjectUrl(logoPratinjau);

  const { data: pegawaiOptions = [], isError: pegawaiError } = useQuery({
    queryKey: ["dropdownGuru"],
    queryFn: async () => {
      const response = await axiosInstance.get("/api/v1/admin-sekolah/dropdown/guru");
      return response.data.data;
    },
  });

  const mutation = useMutation({
    ...OPSI_MUTASI_TANPA_JEDA,
    mutationKey: ["tambahEkskul"],
    mutationFn: async (formData) => {
      const response = await kirimUnggah({
        metode: "post",
        url: "/api/v1/admin-sekolah/ekskul",
        data: formData,
        onStatus: (status) => {
          if (terpasangRef.current) setStatusUnggah(status);
        },
      });
      return response.data;
    },
    onSuccess: (data) => {
      invalidasiDaftarUnggah(queryClient, "ekskul");
      if (!terpasangRef.current) return;
      setStatusUnggah(null);
      setGalatUnggah(null);
      setSuccess(data.msg);
      setError("");
      setTimeout(() => {
        if (terpasangRef.current) navigate("/dashboard/admin-sekolah/ekskul");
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

  const handleFileChange = (event) => {
    if (isianTerkunci) return;
    const file = event.target.files[0];
    if (!file) {
      setFormState((prev) => ({ ...prev, logo_file: null }));
      return;
    }
    const hasil = validasiBerkasLogoEkskul(file);
    if (!hasil.valid) {
      setError(hasil.pesan);
      setFormState((prev) => ({ ...prev, logo_file: null }));
      return;
    }
    setError("");
    setGalatUnggah((prev) => (prev?.hasilTidakPasti ? prev : null));
    setFormState((prev) => ({
      ...prev,
      logo_file: file,
    }));
  };

  const kirimFormulir = () => {
    if (tombolSimpanTerkunci) return;
    const hasilLogo = validasiLogoTambahEkskul(formState.logo_file);
    if (!hasilLogo.valid) {
      setError(hasilLogo.pesan);
      return;
    }
    setError("");
    setGalatUnggah(null);
    setStatusUnggah(null);
    const formData = new FormData();
    formData.append("nama_ekskul", formState.nama_ekskul);
    if (formState.logo_file) {
      formData.append("logo", formState.logo_file);
    }
    formData.append("deskripsi", formState.deskripsi);
    formState.pembinaTerpilih.forEach((p) => {
      formData.append("pembina_ids[]", p.id);
    });
    mutation.mutate(formData);
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    kirimFormulir();
  };

  const handleCancel = () => {
    navigate(-1);
  };

  if (pegawaiError) return <div>Error loading data...</div>;

  return (
    <Box component="form" onSubmit={handleSubmit} sx={{ mt: -4 }}>
      <Grid container spacing={2} rowSpacing={1}>
      <Grid size={{ xs: 12, md: 6 }}>
          <CustomFormLabel htmlFor="nama_ekskul" sx={{ mt:1.85}}>
            Nama Ekstrakurikuler
          </CustomFormLabel>
          <CustomOutlinedInput
            id="nama_ekskul"
            name="nama_ekskul"
            value={formState.nama_ekskul}
            onChange={handleChange}
            disabled={isianTerkunci}
            placeholder="Masukkan Nama Ekskul"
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
          <CustomFormLabel htmlFor="deskripsi" sx={{ mt:1.85}}>
            Deskripsi
          </CustomFormLabel>
          <CustomOutlinedInput
            id="deskripsi"
            name="deskripsi"
            value={formState.deskripsi}
            onChange={handleChange}
            disabled={isianTerkunci}
            placeholder="Masukkan Deskripsi Ekstrakurikuler"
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
          <CustomFormLabel htmlFor="pembinaIds" sx={{ mt:1.85}}>
            Pembina
          </CustomFormLabel>
          <Autocomplete
            multiple
            id="pembinaIds"
            options={pegawaiOptions}
            getOptionLabel={(option) => option.nama}
            value={formState.pembinaTerpilih}
            disabled={isianTerkunci}
            onChange={(event, newValue) => {
                if (isianTerkunci) return;
                setFormState((prev) => ({ ...prev, pembinaTerpilih: newValue }));
            }}
            limitTags={2}
            size="small"
            renderOption={(props, option) => (
                <li {...props} key={option.id}>
                {option.nama}
                </li>
            )}
            renderInput={(params) => (
                <CustomTextField
                {...params}
                placeholder="Pilih pembina ekskul"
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
        <CustomFormLabel htmlFor="logo_file" sx={{ mt: 1.85 }}>
            Logo *
        </CustomFormLabel>
        <Box
            display="flex"
            flexDirection="column"
            alignItems="flex-start"
            gap={1}
            mb={1}
        >
            {formState.logo_file && (
              logoPreviewUrl ? (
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
                    src={logoPreviewUrl}
                    alt="Preview Logo"
                    style={{ width: '100%', height: 'auto', objectFit: 'contain' }}
                  />
                </Box>
              ) : (
                <Typography variant="body2">
                  File terpilih: {formState.logo_file.name}
                </Typography>
              )
            )}
            <CustomOutlinedInput
            id="logo_file"
            name="logo_file"
            type="file"
            inputProps={{ accept: ACCEPT_FOTO_PRESTASI }}
            onChange={handleFileChange}
            disabled={isianTerkunci}
            fullWidth
            required
            />
            <Typography variant="caption" sx={{ mt: 0.5 }}>
              Wajib diisi. Format gambar JPG/PNG/WebP/HEIC, maksimal 12 MiB.
            </Typography>
        </Box>
        </Grid>
      </Grid>
      <AlertStatusUnggah
        statusUnggah={statusUnggah}
        galatUnggah={galatUnggah}
        labelDaftar={KONFIG_DAFTAR_UNGGAH.ekskul.labelDaftar}
        daftarAktifDiHalaman={KONFIG_DAFTAR_UNGGAH.ekskul.daftarAktifDiHalaman}
        sedangMengirim={mutation.isPending}
        onTutup={() => setGalatUnggah(null)}
        onPeriksaDaftar={() => {
          invalidasiDaftarUnggah(queryClient, "ekskul");
          navigate(KONFIG_DAFTAR_UNGGAH.ekskul.ruteDaftar);
        }}
        onMuatUlang={() =>
          muatUlangDaftarLayar(queryClient, "ekskul", [["dropdownGuru"]])
        }
        onCobaLagi={kirimFormulir}
        sx={{ mt: 2 }}
      />
      <Box sx={{display: 'flex', justifyContent: 'flex-start', gap: 2, mt: 2 }} >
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

export default TambahEkskulForm;
