import Grid from "@mui/material/Grid";
import {
  Box,
  InputAdornment,
  MenuItem,
  CircularProgress,
  Alert
} from "@mui/material";
import { IconFileText, IconCalendarTime, IconClock } from "@tabler/icons-react";
import SubmitButton from "src/components/button-group/SubmitButton";
import CancelButton from "src/components/button-group/CancelButton";
import CustomFormLabel from "src/components/forms/theme-elements/CustomFormLabel";
import CustomOutlinedInput from "src/components/forms/theme-elements/CustomOutlinedInput";
import CustomSelect from "src/components/forms/theme-elements/CustomSelect";
import { useQuery } from "@tanstack/react-query";
import axiosInstance from "src/utils/axiosInstance";

import { PenyediaTanggalDayjs, PemilihJamDayjs, PemilihTanggalDayjs } from "src/apps/admin-sekolah/ppdb/pemilihDayjs";
import dayjs from "dayjs";

const upper = (v) => String(v || "").trim().toUpperCase();

const toDayjs = (val) => {
  if (!val) return null;
  const d = dayjs(val);
  return d.isValid() ? d : null;
};

const mergeDateTimeToIso = (dateVal, timeVal) => {
  // dateVal & timeVal: dayjs|null
  if (!dateVal && !timeVal) return "";

  const base = dateVal && dateVal.isValid()
    ? dateVal
    : (timeVal && timeVal.isValid() ? timeVal : null);

  if (!base) return "";

  const y = base.year();
  const m = base.month();
  const d = base.date();

  const tBase = timeVal && timeVal.isValid() ? timeVal : base;
  const hh = tBase.hour();
  const mm = tBase.minute();

  const merged = dayjs()
    .year(y)
    .month(m)
    .date(d)
    .hour(hh)
    .minute(mm)
    .second(0)
    .millisecond(0);

  return merged.isValid() ? merged.toISOString() : "";
};

const PpdbPeriodEditForm = ({
  periodData,
  handleChange,
  handleSubmit,
  handleCancel,
  isLoading
}) => {
  const status = upper(periodData?.status);
  const isDraft = status === "DRAFT";
  const isOpen = status === "OPEN";
  const canEditOpenAt = isDraft;          
  const canEditCloseAt = isDraft || isOpen;
  const canSubmit = isDraft || isOpen;

  const { data: tahunAjaranOptions = [], isLoading: isTahunAjaranLoading, isError: tahunAjaranError } = useQuery({
    queryKey: ["tahunAjaranOptionsTarget"],
    queryFn: async () => {
      const response = await axiosInstance.get("/api/v1/admin-sekolah/dropdown/tahun-ajaran-target");
      return Array.isArray(response.data?.data) ? response.data.data : [];
    },
    refetchOnWindowFocus: false
  });

  const emitChange = (name, value) => {
    handleChange({
      target: {
        name,
        value
      }
    });
  };

  const openDT = toDayjs(periodData.open_at);
  const closeDT = toDayjs(periodData.close_at);

  const openDate = openDT ? openDT.startOf("day") : null;
  const openTime = openDT ? openDT : null;

  const closeDate = closeDT ? closeDT.startOf("day") : null;
  const closeTime = closeDT ? closeDT : null;

  if (isLoading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" height="40px">
        <CircularProgress />
      </Box>
    );
  }

  return (
    <PenyediaTanggalDayjs>
      <Box component="form" onSubmit={handleSubmit} sx={{ mt: -3 }}>
        {!canSubmit && (
          <Alert severity="warning" sx={{ mb: 2 }}>
            Periode dengan status <b>{status || "-"}</b> tidak dapat diedit.
          </Alert>
        )}

        {isOpen && (
          <Alert severity="info" sx={{ mb: 2 }}>
            Status <b>OPEN</b>: hanya boleh <b>memperpanjang waktu tutup</b> (close_at). Nama, target tahun ajaran, dan open_at dikunci.
          </Alert>
        )}

        <Grid container spacing={2} rowSpacing={1}>
          <Grid size={{ xs: 12, md: 6 }}>
            <CustomFormLabel htmlFor="nama" sx={{ mt: 1.85 }}>
              Nama Periode
            </CustomFormLabel>
            <CustomOutlinedInput
              id="nama"
              name="nama"
              value={periodData.nama || ""}
              onChange={handleChange}
              startAdornment={
                <InputAdornment position="start">
                  <IconFileText />
                </InputAdornment>
              }
              fullWidth
              required
              disabled={!isDraft}
            />
          </Grid>

          <Grid size={{ xs: 12, md: 6 }}>
            <CustomFormLabel htmlFor="tahun_ajaran_target_id" sx={{ mt: 1.85 }}>
              Target Tahun Ajaran
            </CustomFormLabel>
            <CustomSelect
              id="tahun_ajaran_target_id"
              name="tahun_ajaran_target_id"
              value={periodData.tahun_ajaran_target_id || ""}
              onChange={handleChange}
              fullWidth
              required
              displayEmpty
              disabled={!isDraft || isTahunAjaranLoading || tahunAjaranError}
              inputProps={{ "aria-label": "Pilih Target Tahun Ajaran" }}
            >
              <MenuItem value="" disabled>
                {isTahunAjaranLoading
                  ? "Memuat..."
                  : tahunAjaranError
                    ? "Gagal memuat data"
                    : "Pilih Target Tahun Ajaran"}
              </MenuItem>
              {tahunAjaranOptions.map((option) => (
                <MenuItem key={option.id} value={option.id}>
                  {option.tahun_ajaran}
                </MenuItem>
              ))}
            </CustomSelect>
          </Grid>

          {/* OPEN: DATE */}
          <Grid size={{ xs: 12, md: 6 }}>
            <CustomFormLabel sx={{ mt: 1.85 }}>
              Tanggal Buka
            </CustomFormLabel>

            <PemilihTanggalDayjs
              value={openDate}
              onChange={(val) => {
                const iso = mergeDateTimeToIso(val, openTime);
                emitChange("open_at", iso);
              }}
              disabled={!canEditOpenAt}
              slotProps={{
                textField: {
                  placeholder: "Pilih tanggal buka",
                  InputProps: {
                    startAdornment: (
                      <InputAdornment position="start">
                        <IconCalendarTime />
                      </InputAdornment>
                    ),
                  },
                }
              }}
            />
          </Grid>

          {/* OPEN: TIME */}
          <Grid size={{ xs: 12, md: 6 }}>
            <CustomFormLabel sx={{ mt: 1.85 }}>
              Jam Buka
            </CustomFormLabel>

            <PemilihJamDayjs
              timeSteps={{ minutes: 5 }}
              value={openTime}
              onChange={(val) => {
                const iso = mergeDateTimeToIso(openDate || val, val);
                emitChange("open_at", iso);
              }}
              disabled={!canEditOpenAt}
              slotProps={{
                textField: {
                  placeholder: "Pilih jam buka",
                  InputProps: {
                    startAdornment: (
                      <InputAdornment position="start">
                        <IconClock />
                      </InputAdornment>
                    ),
                  },
                }
              }}
            />
          </Grid>

          {/* CLOSE: DATE */}
          <Grid size={{ xs: 12, md: 6 }}>
            <CustomFormLabel sx={{ mt: 1.85 }}>
              Tanggal Tutup
            </CustomFormLabel>

            <PemilihTanggalDayjs
              value={closeDate}
              onChange={(val) => {
                const iso = mergeDateTimeToIso(val, closeTime);
                emitChange("close_at", iso);
              }}
              minDate={openDate || undefined}
              disabled={!canEditCloseAt}
              slotProps={{
                textField: {
                  placeholder: "Pilih tanggal tutup",
                  InputProps: {
                    startAdornment: (
                      <InputAdornment position="start">
                        <IconCalendarTime />
                      </InputAdornment>
                    ),
                  },
                }
              }}
            />
          </Grid>

          {/* CLOSE: TIME */}
          <Grid size={{ xs: 12, md: 6 }}>
            <CustomFormLabel sx={{ mt: 1.85 }}>
              Jam Tutup
            </CustomFormLabel>

            <PemilihJamDayjs
              timeSteps={{ minutes: 5 }}
              value={closeTime}
              onChange={(val) => {
                const iso = mergeDateTimeToIso(closeDate || val, val);
                emitChange("close_at", iso);
              }}
              disabled={!canEditCloseAt}
              slotProps={{
                textField: {
                  placeholder: "Pilih jam tutup",
                  InputProps: {
                    startAdornment: (
                      <InputAdornment position="start">
                        <IconClock />
                      </InputAdornment>
                    ),
                  },
                }
              }}
              minTime={
                openDT && closeDate && openDate && closeDate.isSame(openDate, "day")
                  ? openDT
                  : undefined
              }
            />
          </Grid>
        </Grid>

        <Box sx={{ display: "flex", justifyContent: "flex-start", gap: 2, mt: 4 }}>
          <SubmitButton type="submit" disabled={!canSubmit}>
            Simpan
          </SubmitButton>
          <CancelButton onClick={handleCancel}>Batal</CancelButton>
        </Box>
      </Box>
    </PenyediaTanggalDayjs>
  );
};

export default PpdbPeriodEditForm;