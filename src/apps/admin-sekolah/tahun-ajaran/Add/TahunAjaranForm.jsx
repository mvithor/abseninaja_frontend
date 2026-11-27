import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Box,
  InputAdornment,
  MenuItem,
  Typography
} from "@mui/material";
import { useMutation } from "@tanstack/react-query";
import { IconCalendarEvent } from "@tabler/icons-react";
import Grid from "@mui/material/Grid";
import CustomFormLabel from "src/components/forms/theme-elements/CustomFormLabel";
import SubmitButton from "src/components/button-group/SubmitButton";
import CancelButton from "src/components/button-group/CancelButton";
import CustomOutlinedInput from "src/components/forms/theme-elements/CustomOutlinedInput";
import CustomSelect from "src/components/forms/theme-elements/CustomSelect";
import axiosInstance from "src/utils/axiosInstance";
import {
  OPSI_MUTASI_TAHUN_AJARAN,
  navigasiSesudahTambahTahunAjaran,
  pesanGalatTahunAjaran,
  tahunAjaranTerkunci,
} from "./kirimTahunAjaran";

const isLockedOptions = [
  { value: "true", label: "Terkunci" },
  { value: "false", label: "Terbuka" }
];

const TahunAjaranForm = ({ setSuccess, setError }) => {
  const navigate = useNavigate();
  const [formState, setFormState] = useState({
    tahun_ajaran: "",
    is_locked: "false",
  });

  const [tahunError, setTahunError] = useState("");

  const kunciKirimRef = useRef(false);

  const mutation = useMutation({
    ...OPSI_MUTASI_TAHUN_AJARAN,
    mutationKey: ["tambahTahunAjaran"],
    mutationFn: async (newTahunAjaran) => {
      const response = await axiosInstance.post("/api/v1/admin-sekolah/tahun-ajaran", newTahunAjaran);
      return response.data;
    },
    onSuccess: (data) => {
      setSuccess(data?.msg || "Tahun ajaran berhasil ditambahkan");
      setError("");
    },
    onError: (error) => {
      // pesan menetap sampai ditutup; hasil belum pasti tidak dinyatakan gagal
      setError(pesanGalatTahunAjaran(error).pesan);
      setSuccess("");
    },
    onSettled: () => {
      kunciKirimRef.current = false;
    },
  });

  // kembali ke daftar sesudah berhasil; timer dibersihkan bila layar ditinggalkan lebih dulu
  const navigasiSukses = navigasiSesudahTambahTahunAjaran(mutation.isSuccess);
  const alamatSukses = navigasiSukses?.alamat ?? null;
  const tundaSukses = navigasiSukses?.tundaMs ?? 0;
  useEffect(() => {
    if (!alamatSukses) return undefined;
    const t = setTimeout(() => navigate(alamatSukses), tundaSukses);
    return () => clearTimeout(t);
  }, [alamatSukses, tundaSukses, navigate]);

  const terkunci = () =>
    tahunAjaranTerkunci({
      sedangMengirim: mutation.isPending,
      sudahBerhasil: mutation.isSuccess,
      kunciKirim: kunciKirimRef.current,
    });
  const tampilTerkunci = tahunAjaranTerkunci({
    sedangMengirim: mutation.isPending,
    sudahBerhasil: mutation.isSuccess,
  });

  const handleChange = (event) => {
    if (terkunci()) return;
    const { name, value } = event.target;

    if (name === "tahun_ajaran") {
      let clean = value.replace(/[^0-9]/g, "");
      if (clean.length > 8) clean = clean.slice(0, 8);

      let formatted = clean;
      if (clean.length > 4) {
        formatted = `${clean.slice(0, 4)}/${clean.slice(4)}`;
      }

      setFormState((prevState) => ({
        ...prevState,
        tahun_ajaran: formatted,
      }));

      // Live validation
      if (formatted.length === 9 && /^\d{4}\/\d{4}$/.test(formatted) === false) {
        setTahunError("Format tahun ajaran tidak valid (contoh: 2024/2025)");
      } else {
        setTahunError("");
      }

      return;
    }

    setFormState((prevState) => ({
      ...prevState,
      [name]: value,
    }));
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    if (terkunci()) return;

    const tahunRegex = /^\d{4}\/\d{4}$/;
    if (!tahunRegex.test(formState.tahun_ajaran)) {
      setTahunError("Format tahun ajaran harus 2024/2025");
      return;
    }

    kunciKirimRef.current = true;
    setError("");
    mutation.mutate({
      tahun_ajaran: formState.tahun_ajaran,
      is_locked: formState.is_locked === "true",
    });
  };

  const handleCancel = () => {
    navigate(-1);
  };

  return (
    <Box component="form" onSubmit={handleSubmit} sx={{ mt: -4 }}>
      <Grid container spacing={2} rowSpacing={1}>
        <Grid size={{ xs: 12, md: 6 }}>
          <CustomFormLabel htmlFor="tahun_ajaran" sx={{ mt: 1.85 }}>Tahun Ajaran</CustomFormLabel>
          <CustomOutlinedInput
            id="tahun_ajaran"
            name="tahun_ajaran"
            placeholder="Contoh: 2024/2025"
            value={formState.tahun_ajaran}
            onChange={handleChange}
            fullWidth
            required
            error={!!tahunError}
            disabled={tampilTerkunci}
            startAdornment={
              <InputAdornment position="start">
                <IconCalendarEvent size={20} />
              </InputAdornment>
            }
          />
          {tahunError && (
            <Typography variant="caption" color="error">
              {tahunError}
            </Typography>
          )}
        </Grid>

        <Grid size={{ xs: 12, md: 6 }}>
          <CustomFormLabel htmlFor="is_locked" sx={{ mt: 1.85 }}>Status Penguncian</CustomFormLabel>
          <CustomSelect
            id="is_locked"
            name="is_locked"
            value={formState.is_locked}
            onChange={handleChange}
            fullWidth
            required
            disabled={tampilTerkunci}
          >
            {isLockedOptions.map((option) => (
              <MenuItem key={option.value} value={option.value}>
                {option.label}
              </MenuItem>
            ))}
          </CustomSelect>
        </Grid>

        <Grid size={{ xs: 12 }} sx={{ display: 'flex', gap: 2, mt: 2 }}>
          <SubmitButton isLoading={tampilTerkunci}>
            Simpan
          </SubmitButton>
          <CancelButton onClick={handleCancel}>
            Batal
          </CancelButton>
        </Grid>
      </Grid>
    </Box>
  );
};

export default TahunAjaranForm;
