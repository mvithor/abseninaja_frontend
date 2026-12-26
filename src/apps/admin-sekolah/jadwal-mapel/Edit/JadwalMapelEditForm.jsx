import Grid from "@mui/material/Grid";
import {
  Alert,
  Box,
  InputAdornment,
  MenuItem,
  CircularProgress,
  Chip, // (boleh tetap ada meski tidak dipakai lagi)
} from "@mui/material";
import { IconBuilding } from "@tabler/icons-react";
import SubmitButton from "src/components/button-group/SubmitButton";
import CancelButton from "src/components/button-group/CancelButton";
import CustomFormLabel from "src/components/forms/theme-elements/CustomFormLabel";
import CustomOutlinedInput from "src/components/forms/theme-elements/CustomOutlinedInput";
import CustomSelect from "src/components/forms/theme-elements/CustomSelect";
import { useEffect, useMemo } from "react";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import axiosInstance from "src/utils/axiosInstance";
import { opsiKelasDropdown } from 'src/apps/admin-sekolah/opsiDropdown';
import KeteranganNonKbm from "src/apps/admin-sekolah/jadwal-mapel/KeteranganNonKbm";
import { opsiSusunan } from "src/apps/admin-sekolah/penyusunan-jadwal/useSusunan";
import { jamTitik } from "src/apps/admin-sekolah/penyusunan-jadwal/susun";

const fetcher = async (url) => (await axiosInstance.get(url)).data.data;
const strEq = (a, b) => String(a ?? "") === String(b ?? "");
const hasOption = (options, id) => options?.some((o) => strEq(o.id, id));

const JadwalMapelEditForm = ({
  jadwalData,
  setJadwalData,
  handleChange,
  handleSubmit,
  handleCancel,
  isLoading,
}) => {
  const { data: kelasOptions = [], isLoading: isKelasLoading } = useQuery(opsiKelasDropdown(axiosInstance));

  const { data: waktuData, isLoading: isWaktuLoading } = useQuery({
    queryKey: ["waktuOptions"],
    queryFn: () => fetcher("/api/v1/admin-sekolah/dropdown/waktu"),
  });

  const waktuOptions = useMemo(() => waktuData ?? [], [waktuData]);
  const { data: hariOptions = [] } = useQuery(opsiSusunan('hari'));

  const { data: offeringOptions = [], isLoading: isOfferingLoading } = useQuery({
    queryKey: ["offeringOptions", jadwalData?.kelas_id || ""],
    enabled: !!jadwalData?.kelas_id,
    placeholderData: keepPreviousData,
    queryFn: () =>
      fetcher(
        `/api/v1/admin-sekolah/dropdown/offering?kelas_id=${jadwalData.kelas_id}`
      ),
  });

  const { data: guruOptions = [], isLoading: isGuruLoading } = useQuery({
    queryKey: ["guruOptions"],
    queryFn: () => fetcher("/api/v1/admin-sekolah/dropdown/guru-mapel"),
    placeholderData: keepPreviousData,
  });

  // 🔎 Filter waktu berdasarkan hari yang sedang diedit (jadwalData.hari_id)
  const waktuOptionsFiltered = useMemo(() => {
    const hid = jadwalData?.hari_id;
    if (!hid) return waktuOptions;
    return (waktuOptions || []).filter((w) => strEq(w.hari_id, hid));
  }, [waktuOptions, jadwalData?.hari_id]);

  // Jika waktu_id terpilih tidak termasuk waktu hari ini, kosongkan agar valid.
  // Daftar yang belum tiba (atau gagal dimuat) bukan alasan mengosongkan isian dari server.
  useEffect(() => {
    if (!waktuData || !jadwalData?.waktu_id) return;
    if (!hasOption(waktuOptionsFiltered, jadwalData.waktu_id)) {
      setJadwalData((prev) => ({
        ...prev,
        waktu_id: "",
        kategori: "",
      }));
    }
  }, [waktuData, waktuOptionsFiltered, jadwalData?.waktu_id, setJadwalData]);

  // derive kategori dari waktu_id bila ada (fallback ke yang sudah ada di state)
  const selectedWaktu = useMemo(
    () => waktuOptions.find((w) => strEq(w.id, jadwalData?.waktu_id)),
    [waktuOptions, jadwalData?.waktu_id]
  );
  const kategori = selectedWaktu?.kategori_waktu || jadwalData?.kategori || "";
  const isKBM = kategori === "KBM";

  // Slot dipindah antarjam sejenis: jam pelajaran tidak boleh jatuh ke istirahat, yang akan mengosongkan mapel dan gurunya.
  const sejenis = (w) => !kategori || (w.kategori_waktu === "KBM") === isKBM;
  const jamTujuan = waktuOptionsFiltered.filter(sejenis);
  const hariTujuan = hariOptions.filter((h) => waktuOptions.some((w) => strEq(w.hari_id, h.id) && sejenis(w)));

  // Pindah hari: jam yang mulainya sama langsung terpilih, selain itu dipilih sendiri.
  const onChangeHari = (value) => {
    const mulai = jamTitik(selectedWaktu?.jam_mulai ?? jadwalData?.waktu);
    const sama = waktuOptions.find((w) => strEq(w.hari_id, value) && sejenis(w) && jamTitik(w.jam_mulai) === mulai);
    const nama = hariOptions.find((h) => strEq(h.id, value))?.nama_hari;
    setJadwalData((prev) => ({ ...prev, hari_id: value, hari: nama ?? prev.hari, waktu_id: sama?.id ?? "", kategori }));
  };

  // Prefill kelas_id dari nama_kelas (sekali saat options siap)
  useEffect(() => {
    if (!jadwalData?.kelas_id && jadwalData?.nama_kelas && kelasOptions.length) {
      const match = kelasOptions.find((k) => k.nama_kelas === jadwalData.nama_kelas);
      if (match) {
        setJadwalData((prev) => ({ ...prev, kelas_id: match.id }));
      }
    }
  }, [jadwalData?.kelas_id, jadwalData?.nama_kelas, kelasOptions, setJadwalData]);

  // Jika Non-KBM → kosongkan offering_id & guru_id. Kategori kosong berarti belum diketahui, bukan non-KBM.
  useEffect(() => {
    if (kategori && !isKBM) {
      if (jadwalData?.offering_id || jadwalData?.guru_id) {
        setJadwalData((prev) => ({ ...prev, offering_id: "", guru_id: "" }));
      }
    }
  }, [isKBM, kategori, jadwalData?.offering_id, jadwalData?.guru_id, setJadwalData]);

  const guruByOffering = useMemo(
    () => guruOptions.filter((g) => strEq(g.offering_id, jadwalData?.offering_id)),
    [guruOptions, jadwalData?.offering_id]
  );

  // onChange offering (reset guru). Hanya di sini guru_id dikosongkan: guru awal dari server boleh tidak ada di
  // daftar aktif (guru nonaktif tetap boleh dipertahankan).
  const onChangeOffering = (value) => {
    setJadwalData((prev) => ({ ...prev, offering_id: value || "", guru_id: "" }));
  };

  const anyLoading =
    isLoading || isKelasLoading || isWaktuLoading || (isKBM && isOfferingLoading);

  // Tanpa kategori, menyimpan akan mengirim offering dan guru null. jadwalData.id kosong = jadwal belum dimuat.
  const pesanJenisJam =
    jadwalData?.id && !anyLoading && !kategori
      ? waktuData
        ? "Jam pada jadwal ini tidak ditemukan di daftar waktu, jadi belum bisa disimpan."
        : "Gagal memuat daftar waktu, jadi jenis jam belum diketahui. Muat ulang halaman."
      : "";

  const hasCurrentOffering = hasOption(offeringOptions, jadwalData?.offering_id);
  const hasCurrentGuru =
    jadwalData?.guru_id && guruByOffering.some((g) => strEq(g.id, jadwalData?.guru_id));

  return (
    <Box component="form" onSubmit={(e) => handleSubmit(e, isKBM)} sx={{ mt: -4 }}>
      {/* ❌ Tidak ada lagi blok error di sini; semua error ke Alerts (view) */}
      <Grid container spacing={2} rowSpacing={1}>
        {/* Kelas (read-only) */}
        <Grid size={{ xs: 12, md: 6 }}>
          <CustomFormLabel sx={{ mt: 1.85 }}>Kelas</CustomFormLabel>
          <CustomOutlinedInput
            value={
              jadwalData?.nama_kelas ||
              (jadwalData?.kelas_id ? `Kelas #${jadwalData.kelas_id}` : "")
            }
            readOnly
            fullWidth
            startAdornment={
              <InputAdornment position="start">
                <IconBuilding size={18} />
              </InputAdornment>
            }
          />
        </Grid>

        {/* Hari: slot bisa dipindah ke hari lain */}
        <Grid size={{ xs: 12, md: 6 }}>
          <CustomFormLabel sx={{ mt: 1.85 }}>Hari</CustomFormLabel>
          <CustomSelect
            name="hari_id"
            value={jadwalData?.hari_id || ""}
            onChange={(e) => onChangeHari(e.target.value)}
            fullWidth
            displayEmpty
            MenuProps={{ disablePortal: true, PaperProps: { style: { maxHeight: 300 } } }}
          >
            <MenuItem value="" disabled>Pilih hari</MenuItem>
            {jadwalData?.hari_id && !hasOption(hariTujuan, jadwalData.hari_id) && (
              <MenuItem value={jadwalData.hari_id}>{jadwalData?.hari || "-"}</MenuItem>
            )}
            {hariTujuan.map((h) => (
              <MenuItem key={h.id} value={h.id}>{h.nama_hari}</MenuItem>
            ))}
          </CustomSelect>
        </Grid>

        {/* Waktu (hanya hari yang dipilih) */}
        <Grid size={{ xs: 12, md: 6 }}>
          <CustomFormLabel sx={{ mt: 1.85 }}>Waktu</CustomFormLabel>
          <CustomSelect
            name="waktu_id"
            value={jadwalData?.waktu_id || ""}
            onChange={handleChange}
            fullWidth
            displayEmpty
            MenuProps={{ disablePortal: true, PaperProps: { style: { maxHeight: 300 } } }}
          >
            <MenuItem value="" disabled>Pilih waktu</MenuItem>
            {jadwalData?.waktu_id && !hasOption(jamTujuan, jadwalData.waktu_id) && (
              <MenuItem value={jadwalData.waktu_id}>{`${jadwalData.waktu} • ${kategori}`}</MenuItem>
            )}
            {jamTujuan.map((w) => (
              <MenuItem key={w.id} value={w.id}>
                {`${jamTitik(w.jam_mulai)} - ${jamTitik(w.jam_selesai)} • ${w.kategori_waktu}`}
              </MenuItem>
            ))}
          </CustomSelect>
        </Grid>

        {/* Jam non-KBM: jelaskan mengapa offering dan guru tidak ada */}
        {kategori && !isKBM && (
          <Grid size={{ xs: 12 }}>
            <KeteranganNonKbm />
          </Grid>
        )}

        {/* Offering (KBM only) */}
        {isKBM && (
          <Grid size={{ xs: 12, md: 6 }}>
            <CustomFormLabel sx={{ mt: 1.85 }}>
              Offering (Mapel • Kode • Kelas)
            </CustomFormLabel>
            <CustomSelect
              name="offering_id"
              value={jadwalData?.offering_id || ""}
              onChange={(e) => onChangeOffering(e.target.value)}
              fullWidth
              required
              displayEmpty
              disabled={!jadwalData?.kelas_id || isOfferingLoading}
              MenuProps={{ disablePortal: true, PaperProps: { style: { maxHeight: 300 } } }}
            >
              <MenuItem value="" disabled>
                {isOfferingLoading
                  ? "Memuat..."
                  : !jadwalData?.kelas_id
                  ? "Pilih Kelas terlebih dahulu"
                  : "Pilih Offering"}
              </MenuItem>

              {!isOfferingLoading && jadwalData?.offering_id && !hasCurrentOffering && (
                <MenuItem value={jadwalData.offering_id}>
                  {(jadwalData?.nama_mapel || "-") +
                    " • " +
                    (jadwalData?.nama_kelas || "-") +
                    " • " +
                    (jadwalData?.kode_offering || "-")}
                </MenuItem>
              )}

              {offeringOptions.map((o) => (
                <MenuItem key={o.id} value={o.id}>
                  {o.label}
                </MenuItem>
              ))}
            </CustomSelect>
          </Grid>
        )}

        {/* Guru (opsional; KBM only) */}
        {isKBM && (
          <Grid size={{ xs: 12, md: 6 }}>
            <CustomFormLabel sx={{ mt: 1.85 }}>Guru Pengampu</CustomFormLabel>
            <CustomSelect
              name="guru_id"
              value={jadwalData?.guru_id || ""}
              onChange={handleChange}
              fullWidth
              displayEmpty
              disabled={!jadwalData?.offering_id || isGuruLoading}
              MenuProps={{ disablePortal: true, PaperProps: { style: { maxHeight: 300 } } }}
            >
              <MenuItem value="">
                {jadwalData?.offering_id
                  ? "Tanpa Guru"
                  : "Pilih Offering terlebih dahulu"}
              </MenuItem>

              {!isGuruLoading && jadwalData?.guru_id && !hasCurrentGuru && (
                <MenuItem value={jadwalData.guru_id}>
                  {jadwalData?.nama_guru || "Guru terpilih"}
                </MenuItem>
              )}

              {guruByOffering.map((g) => (
                <MenuItem key={g.id} value={g.id}>
                  {g.nama_guru}
                </MenuItem>
              ))}
            </CustomSelect>
          </Grid>
        )}

        {/* Info KBM (display-only) */}
        {isKBM && (
          <Grid size={{ xs: 12, md: 6 }}>
            <CustomFormLabel sx={{ mt: 1.85 }}>Info KBM</CustomFormLabel>
            <CustomOutlinedInput
              readOnly
              fullWidth
              value={`${jadwalData?.nama_mapel || "-"} • ${jadwalData?.nama_kelas || "-"} • ${
                jadwalData?.kode_offering || "-"
              }`}
            />
          </Grid>
        )}

        {pesanJenisJam && (
          <Grid size={{ xs: 12 }}>
            <Alert severity="error">{pesanJenisJam}</Alert>
          </Grid>
        )}

        {/* Aksi */}
        <Grid size={{ xs: 12 }} sx={{ display: "flex", gap: 2, mt: 2 }}>
          <SubmitButton isLoading={anyLoading} disabled={!kategori || !jadwalData?.waktu_id}>
            {anyLoading ? <CircularProgress size={18} /> : "Simpan"}
          </SubmitButton>
          <CancelButton onClick={handleCancel}>Batal</CancelButton>
        </Grid>
      </Grid>
    </Box>
  );
};

export default JadwalMapelEditForm;
