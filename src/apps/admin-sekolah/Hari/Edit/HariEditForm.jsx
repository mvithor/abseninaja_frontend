import {
  Box,
  InputAdornment,
  CircularProgress,
  MenuItem,
  FormHelperText,
} from "@mui/material";
import { IconCalendar } from "@tabler/icons-react";
import { KATEGORI_HARI, TIPE_HARI_LAMA, TIPE_HARI_POLA, adalahBarisLama, tanggalLamaKeYMD } from "../aturanHari.js";
import { formatTanggal } from "src/apps/agenda-akademik/aturanAgenda";
import PemberitahuanAgenda from "../PemberitahuanAgenda";
import Grid from "@mui/material/Grid";
import CustomFormLabel from "src/components/forms/theme-elements/CustomFormLabel";
import SubmitButton from "src/components/button-group/SubmitButton";
import CancelButton from "src/components/button-group/CancelButton";
import CustomOutlinedInput from "src/components/forms/theme-elements/CustomOutlinedInput";
import CustomSelect from "src/components/forms/theme-elements/CustomSelect";

const isAktifOptions = [
    { value: 'true', label: "Aktif" },
    { value: 'false', label: "Nonaktif" },
];

const HariEditForm = ({ 
    hariData,
    handleChange,
    handleSubmit,
    handleCancel,
    isLoading
}) => {

    if (isLoading) {
        return (
            <Box display="flex" justifyContent="center" alignItems="center" height="40px">
                <CircularProgress />
            </Box>
        );
    }

    const barisLama = adalahBarisLama(hariData);
    const tipeTersedia = barisLama ? TIPE_HARI_LAMA : TIPE_HARI_POLA;

    return (
        <Box component="form" onSubmit={handleSubmit} sx={{ mt: -4 }}>
            <Grid container spacing={2} rowSpacing={1}>
                <Grid size={{ xs: 12 }} sx={{ mt: 4 }}>
                    <PemberitahuanAgenda />
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                    <CustomFormLabel htmlFor="nama_hari" sx={{ mt: 1.85 }}>Nama Hari</CustomFormLabel>
                    <CustomOutlinedInput
                        id="nama_hari"
                        name="nama_hari"
                        value={hariData.nama_hari || ""}
                        onChange={handleChange}
                        startAdornment={
                            <InputAdornment position="start">
                                <IconCalendar />
                            </InputAdornment>
                        }
                        fullWidth
                        required
                    />
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                    <CustomFormLabel htmlFor="kategori_hari" sx={{ mt: 1.85 }}>Kategori Hari</CustomFormLabel>
                    <CustomSelect
                        id="kategori_hari"
                        name="kategori_hari"
                        value={hariData.kategori_hari}
                        onChange={handleChange}
                        fullWidth
                        required
                    >
                        <MenuItem value="">Pilih Kategori</MenuItem>
                        {KATEGORI_HARI.map((nilai) => (
                            <MenuItem key={nilai} value={nilai}>
                                {nilai}
                            </MenuItem>
                        ))}
                    </CustomSelect>
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                    <CustomFormLabel htmlFor="tipe_hari" sx={{ mt: 1.85 }}>Tipe Hari</CustomFormLabel>
                    <CustomSelect
                        id="tipe_hari"
                        name="tipe_hari"
                        value={hariData.tipe_hari}
                        onChange={handleChange}
                        fullWidth
                        required
                    >
                        <MenuItem value="">Pilih Tipe</MenuItem>
                        {tipeTersedia.map((nilai) => (
                            <MenuItem key={nilai} value={nilai}>
                                {nilai}
                            </MenuItem>
                        ))}
                    </CustomSelect>
                </Grid>
                {barisLama && (
                    <Grid size={{ xs: 12, sm: 6 }}>
                        <CustomFormLabel htmlFor="tanggal_khusus" sx={{ mt: 1.85 }}>Tanggal Khusus</CustomFormLabel>
                        <CustomOutlinedInput
                            id="tanggal_khusus"
                            value={formatTanggal(tanggalLamaKeYMD(hariData.tanggal_khusus))}
                            inputProps={{ readOnly: true, "aria-describedby": "keterangan-tanggal-khusus" }}
                            fullWidth
                        />
                        <FormHelperText id="keterangan-tanggal-khusus">
                            Data lama, rapikan lewat Agenda Akademik.
                        </FormHelperText>
                    </Grid>
                )}

                <Grid size={{ xs: 12, md: 6 }}>
                    <CustomFormLabel htmlFor="is_aktif" sx={{ mt: 1.85 }}>Status Aktif</CustomFormLabel>
                    <CustomSelect
                        id="is_aktif"
                        name="is_aktif"
                        value={hariData.is_aktif?.toString()}
                        onChange={handleChange}
                        fullWidth
                        required
                    >
                        <MenuItem value="">Pilih Status</MenuItem>
                        {isAktifOptions.map((option) => (
                            <MenuItem key={option.value} value={option.value}>
                                {option.label}
                            </MenuItem>
                        ))}
                    </CustomSelect>
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                    <CustomFormLabel htmlFor="deskripsi_hari" sx={{ mt: 1.85 }}>Deskripsi Hari</CustomFormLabel>
                    <CustomOutlinedInput
                        id="deskripsi_hari"
                        name="deskripsi_hari"
                        value={hariData.deskripsi_hari || ""}
                        onChange={handleChange}
                        multiline
                        fullWidth
                    />
                </Grid>
            </Grid>
            <Box sx={{ display: "flex", justifyContent: "flex-start", gap: 2, mt: 3 }}>
                <SubmitButton type="submit">Simpan</SubmitButton>
                <CancelButton onClick={handleCancel}>Batal</CancelButton>
            </Box>
        </Box>
    );
};

export default HariEditForm;
