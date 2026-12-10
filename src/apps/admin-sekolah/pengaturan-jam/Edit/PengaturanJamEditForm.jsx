import Grid from '@mui/material/Grid';
import {
  Box,
  CircularProgress,
} from "@mui/material";
import PemilihJam from "src/components/forms/pemilih/PemilihJam";
import CustomFormLabel from "src/components/forms/theme-elements/CustomFormLabel";
import SubmitButton from "src/components/button-group/SubmitButton";
import CancelButton from "src/components/button-group/CancelButton";

const PengaturanJamEditForm = ({
  jamData,
  handleTimeChange,
  handleSubmit,
  handleCancel,
  isLoading,
}) => {
  if (isLoading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" height="40px">
        <CircularProgress />
      </Box>
    );
  }

  const getFieldLabel = (field) => {
    return field
      .replace("_", " ")
      .replace(/\b\w/g, (char) => char.toUpperCase());
  };

  return (
    <Box component="form" onSubmit={handleSubmit} sx={{ mt: -3 }}>
      <Grid container spacing={2} rowSpacing={1}>
        {["jam_masuk", "jam_terlambat", "jam_alpa", "jam_pulang"].map((field) => (
          <Grid size={{ xs: 12, md: 6 }} key={field}>
            <CustomFormLabel htmlFor={field} sx={{ mt: 1.85 }}>
              {getFieldLabel(field)}
            </CustomFormLabel>
            <PemilihJam
              id={field}
              name={field}
              value={jamData[field] ? new Date(`1970-01-01T${jamData[field]}`) : null}
              onChange={(value) => handleTimeChange(field, value)}
              required
            />
          </Grid>
        ))}
      </Grid>
      <Box sx={{ display: "flex", justifyContent: "flex-start", gap: 2, mt: 4 }}>
        <SubmitButton type="submit">Simpan</SubmitButton>
        <CancelButton onClick={handleCancel}>Batal</CancelButton>
      </Box>
    </Box>
  );
};

export default PengaturanJamEditForm;
