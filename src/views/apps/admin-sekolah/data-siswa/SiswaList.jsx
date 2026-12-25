import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Box, Dialog, DialogTitle, DialogContent, DialogActions, Button, MenuItem, Stack } from "@mui/material";
import { IconPlus } from "@tabler/icons-react";
import { validate as isUUID } from "uuid";
import AlertOtomatis from "src/components/alerts/AlertOtomatis";
import Alerts from "src/components/alerts/Alerts";
import AddButton from "src/components/button-group/AddButton";
import SearchButton from "src/components/button-group/SearchButton";
import FilterButton from "src/components/button-group/FilterButton";
import PageContainer from "src/components/container/PageContainer";
import ParentCard from "src/components/shared/ParentCard";
import DialogKonfirmasiHapus from "src/components/hapus/DialogKonfirmasiHapus";
import PanelPeringatanHapus from "src/components/hapus/PanelPeringatanHapus";
import useDialogHapus from "src/components/hapus/useDialogHapus";
import { sinkronkanSasaranDialog } from "src/components/hapus/keadaanDialogHapus";
import {
  OPSI_MUTASI_HAPUS,
  buatPermintaanHapusSiswa,
  perluMuatUlangSetelahGalatHapus,
  siapkanVariabelHapusAkun,
} from "src/components/hapus/permintaanHapus";
import { sasaranHapusSiswa } from "src/components/hapus/sasaranHapus";
import SiswaTable from "src/apps/admin-sekolah/data-siswa/List/SiswaTable";
import DialogStatusMurid from "src/apps/admin-sekolah/data-siswa/List/DialogStatusMurid";
import {
  OPSI_MUTASI_STATUS_MURID,
  TINDAKAN_STATUS_MURID,
  bacaGalatStatusMurid,
  bacaHasilStatusMurid,
  bukaDialogStatusMurid,
  buatPermintaanStatusMurid,
  dialogStatusDariSaranHapus,
  kunciSasaranMurid,
  perluMuatUlangSetelahGalatStatus,
} from "src/apps/admin-sekolah/data-siswa/statusMurid";
import {
  buatGalatTanpaKirim,
  catatHasilMutasiPadaKunci,
  useKunciHasilTidakPasti,
} from "src/utils/hasilTidakPasti";
import { useQuery, useMutation, useQueryClient, keepPreviousData } from "@tanstack/react-query";
import axiosInstance from "src/utils/axiosInstance";
import { bacaPenolakanHapus } from "src/utils/penolakanHapus";
import CustomFormLabel from "src/components/forms/theme-elements/CustomFormLabel";
import CustomSelect from "src/components/forms/theme-elements/CustomSelect";
import CustomTextField from "src/components/forms/theme-elements/CustomTextField";
import { ambilKelasDropdown } from 'src/apps/admin-sekolah/opsiDropdown';

const fetchKelasList = async () => {
  try {
    return await ambilKelasDropdown(axiosInstance);
  } catch (e) {
    if (process.env.NODE_ENV !== "production") console.error("Error kelas:", e);
    return [];
  }
};

const KUNCI_DAFTAR_MURID = Object.freeze([Object.freeze(["siswa-paged"])]);

const fetchSiswaPaged = async ({ queryKey }) => {
  const [, params] = queryKey;
  const qs = new URLSearchParams();
  qs.set("page", String(params.page ?? 1));       
  qs.set("limit", String(params.limit ?? 10));

  Object.entries(params.filters || {}).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "") qs.append(k, v);
  });

  const url = `/api/v1/admin-sekolah/siswa?${qs.toString()}`;
  const res = await axiosInstance.get(url);
  return {
    rows: Array.isArray(res.data?.data) ? res.data.data : [],
    meta: res.data?.meta || { page: 1, limit: params.limit ?? 10, total: 0, total_pages: 0 },
  };
};

const SiswaList = () => {
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [filterOpen, setFilterOpen] = useState(false);
  const dialogHapus = useDialogHapus();
  // Sasaran tetap disimpan saat dialog menutup supaya isinya tidak berganti selama animasi memudar (A-L1).
  const [dialogStatus, setDialogStatus] = useState({ terbuka: false, sasaran: null });
  const [galatStatus, setGalatStatus] = useState(null);
  const [peringatanStatus, setPeringatanStatus] = useState([]);

  const [filters, setFilters] = useState({
    q: "",       
    kelas_id: "",  
    nama_kelas: "", 
    nis: "",     
    sort_by: "created_at",  
    sort_order: "desc",    
  });

  // draft di dialog
  const [draft, setDraft] = useState(filters);
  const [kelasOptions, setKelasOptions] = useState([]);

  const navigate = useNavigate();
  const queryClient = useQueryClient();

  // dropdown kelas
  useEffect(() => {
    const load = async () => setKelasOptions(await fetchKelasList());
    load();
  }, []);

  const effectiveLimit = rowsPerPage === -1 ? "all" : rowsPerPage;

  const { data, isLoading, isError, error: queryError } = useQuery({
    queryKey: [
      "siswa-paged",
      {
        page: page + 1,
        limit: effectiveLimit,
        filters,
      },
    ],
    queryFn: fetchSiswaPaged,
    placeholderData: keepPreviousData,
    refetchOnWindowFocus: false,
  });

  const rows = data?.rows ?? [];
  const meta = data?.meta ?? { page: 1, limit: effectiveLimit, total: 0, total_pages: 0 };
  const totalCount = meta.total ?? rows.length;

  const handleSearchChange = (e) => {
    const val = e.target.value;
    setFilters((p) => ({ ...p, q: val }));
    setPage(0);
  };

  // pagination handlers
  const handleChangePage = (_e, newPage) => setPage(newPage);
  const handleChangeRowsPerPage = (e) => {
    const next = parseInt(e.target.value, 10);
    setRowsPerPage(next);
    setPage(0);
  };

  const handleAdd = () => navigate("/dashboard/admin-sekolah/siswa/tambah");

  const { target: targetHapus, galat: galatHapus, perbaruiSasaran } = dialogHapus;
  useEffect(() => {
    if (!targetHapus || !galatHapus?.adalahKonfirmasiNamaSalah) return;
    const sasaranTerbaru = sinkronkanSasaranDialog(targetHapus, data?.rows, sasaranHapusSiswa);
    if (sasaranTerbaru) perbaruiSasaran(sasaranTerbaru);
  }, [targetHapus, galatHapus, data?.rows, perbaruiSasaran]);

  const deleteMutation = useMutation({
    ...OPSI_MUTASI_HAPUS,
    mutationFn: async (variabel) => {
      const { url, opsi } = buatPermintaanHapusSiswa(variabel);
      const response = await axiosInstance.delete(url, opsi);
      return response.data;
    },
    onSuccess: (res, variables) => {
      queryClient.invalidateQueries({ queryKey: ['siswa-paged'] });
      const hasil = dialogHapus.catatBerhasil(res, {
        idSasaran: variables.id,
        nama: variables.nama,
        pesanBawaan: 'Data murid berhasil dihapus',
      });
      setSuccess(hasil.pesan);
      setError('');
      setTimeout(() => setSuccess(''), 3000);
    },
    onError: (err, variables) => {
      const penolakan = bacaPenolakanHapus(err, {
        pesanBawaan: 'Terjadi kesalahan saat menghapus data murid',
      });
      dialogHapus.catatGalat(penolakan, {
        idSasaran: variables.id,
        nama: variables.nama,
      });
      if (perluMuatUlangSetelahGalatHapus(penolakan)) {
        queryClient.invalidateQueries({ queryKey: ['siswa-paged'] });
      }
    },
  });

  const sasaranStatus = dialogStatus.sasaran;
  const kunciStatus = useKunciHasilTidakPasti(kunciSasaranMurid(sasaranStatus?.id), {
    daftarKunciKueri: KUNCI_DAFTAR_MURID,
  });

  const statusMutation = useMutation({
    ...OPSI_MUTASI_STATUS_MURID,
    mutationFn: async (variabel) => {
      const permintaan = buatPermintaanStatusMurid(variabel);
      if (!permintaan) throw buatGalatTanpaKirim('Permintaan perubahan status murid tidak valid.');
      const response = await axiosInstance.post(permintaan.url, permintaan.data);
      return response.data;
    },
    onSuccess: (res, variables, konteks) => {
      catatHasilMutasiPadaKunci({ kunci: kunciSasaranMurid(variables.id), hasilTidakPasti: false, sesi: konteks?.sesiKunci });
      queryClient.invalidateQueries({ queryKey: ['siswa-paged'] });
      queryClient.invalidateQueries({ queryKey: ['murid-nonaktif'] });
      const hasil = bacaHasilStatusMurid(res, variables.tindakan);
      setDialogStatus((prev) => ({ ...prev, terbuka: false }));
      setGalatStatus(null);
      setSuccess(hasil.pesan);
      setError('');
      if (hasil.peringatan) {
        setPeringatanStatus((prev) => [
          ...prev,
          { id: `${Date.now()}-${prev.length}`, nama: variables.nama, teks: hasil.peringatan },
        ]);
      }
    },
    onError: (err, variables, konteks) => {
      const info = bacaGalatStatusMurid(err);
      catatHasilMutasiPadaKunci({
        kunci: kunciSasaranMurid(variables.id),
        hasilTidakPasti: info.hasilTidakPasti,
        pesan: info.pesan,
        sesi: konteks?.sesiKunci,
      });
      setGalatStatus(info.hasilTidakPasti ? null : info);
      if (perluMuatUlangSetelahGalatStatus(info)) {
        queryClient.invalidateQueries({ queryKey: ['siswa-paged'] });
      }
    },
  });

  const handleEdit = (id) => {
    if (!id || !isUUID(id)) return;
    navigate(`/dashboard/admin-sekolah/siswa/edit/${id}`);
  };

  const handleDelete = (row) => {
    const sasaran = sasaranHapusSiswa(row);
    if (!sasaran || !isUUID(sasaran.id)) return;
    dialogHapus.buka(sasaran);
  };

  const handleAksiStatus = (row, tindakan) => {
    if (statusMutation.isPending) return;
    const sasaran = bukaDialogStatusMurid(row, tindakan);
    if (!sasaran) return;
    setGalatStatus(null);
    setDialogStatus({ terbuka: true, sasaran });
  };

  const handleAksiSaranHapus = (kodeSaran) => {
    const sasaran = dialogStatusDariSaranHapus(kodeSaran, dialogHapus.target);
    if (!sasaran || !isUUID(sasaran.id)) return;
    dialogHapus.tutup();
    setGalatStatus(null);
    setDialogStatus({ terbuka: true, sasaran });
  };

  const handleKonfirmasiStatus = ({ tindakan, alasanKode, catatan }) => {
    if (!dialogStatus.terbuka || !sasaranStatus || kunciStatus.terkunci || statusMutation.isPending) return;
    setGalatStatus(null);
    statusMutation.mutate({
      id: sasaranStatus.id,
      nama: sasaranStatus.nama,
      tindakan,
      alasanKode,
      catatan,
    });
  };

  const handleTutupDialogStatus = () => {
    if (statusMutation.isPending || kunciStatus.sedangMuatUlang) return;
    setDialogStatus((prev) => ({ ...prev, terbuka: false }));
    setGalatStatus(null);
  };

  const handleConfirmDelete = (konfirmasiNama) => {
    const variabel = siapkanVariabelHapusAkun(dialogHapus.target, konfirmasiNama);
    if (!variabel) return;
    dialogHapus.bersihkanGalat();
    deleteMutation.mutate(variabel);
  };

  // Filter dialog controls
  const openFilter = () => {
    setDraft(filters);
    setFilterOpen(true);
  };
  const closeFilter = () => setFilterOpen(false);
  const clearFilter = () => {
    setDraft({
      q: filters.q,     
      kelas_id: "",
      nama_kelas: "",
      nis: "",
      sort_by: "created_at",
      sort_order: "desc",
    });
  };
  const applyFilter = () => {
    setFilters(draft);
    setPage(0);
    setFilterOpen(false);
  };

  return (
    <PageContainer title="Data Murid" description="Data Murid">
      <ParentCard title="Data Murid">
        <Alerts error={error} success={success} />
        <PanelPeringatanHapus
          peringatan={dialogHapus.daftarPeringatan}
          onTutup={dialogHapus.bersihkanPeringatan}
          sx={{ mb: 2 }}
        />
        {peringatanStatus.length > 0 && (
          <Stack spacing={1} sx={{ mb: 2 }}>
            {peringatanStatus.map((item) => (
              <AlertOtomatis
                key={item.id}
                severity="warning"
                durasi={0}
                tombolTutup
                onTutup={() => setPeringatanStatus((prev) => prev.filter((p) => p.id !== item.id))}
              >
                {item.nama ? `${item.nama}: ${item.teks}` : item.teks}
              </AlertOtomatis>
            ))}
          </Stack>
        )}
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 2,
            width: "100%",
            mb: 3,
            mt: -2,
          }}
        >
          <SearchButton
            value={filters.q}
            onChange={handleSearchChange}
            placeholder="Cari Nama Murid"
          />
          <Box sx={{ display: "flex", gap: 1 }}>
            <AddButton icon={<IconPlus size={20} color="white" />} onClick={handleAdd}>
              Tambah Murid
            </AddButton>
            <FilterButton onClick={openFilter} />
          </Box>
        </Box>

        <SiswaTable
          siswa={rows}
          page={page}
          rowsPerPage={rowsPerPage}
          totalCount={totalCount}
          handleChangePage={handleChangePage}
          handleChangeRowsPerPage={handleChangeRowsPerPage}
          handleEdit={handleEdit}
          handleDelete={handleDelete}
          handleAksiStatus={handleAksiStatus}
          isLoading={isLoading}
          isError={isError}
          errorMessage={queryError?.message || "Terjadi kesalahan saat memuat data"}
        />
      </ParentCard>
      {/* Dialog Konfirmasi Hapus */}
      <DialogKonfirmasiHapus
        open={dialogHapus.open}
        entitas="murid"
        nama={dialogHapus.target?.nama ?? ''}
        memproses={deleteMutation.isPending}
        galat={dialogHapus.galat}
        onBatal={dialogHapus.tutup}
        onKonfirmasi={handleConfirmDelete}
        onAksiSaran={handleAksiSaranHapus}
      />

      {/* Dialog Nonaktifkan / Keluarkan Murid */}
      <DialogStatusMurid
        open={dialogStatus.terbuka}
        tindakan={sasaranStatus?.tindakan ?? TINDAKAN_STATUS_MURID.NONAKTIFKAN}
        nama={sasaranStatus?.nama ?? ''}
        memproses={statusMutation.isPending}
        galat={galatStatus}
        entriKunci={kunciStatus.entri}
        labelDaftar="daftar murid"
        onMuatUlang={kunciStatus.muatUlang}
        onBatal={handleTutupDialogStatus}
        onKonfirmasi={handleKonfirmasiStatus}
      />

      {/* Dialog Filter */}
      <Dialog open={filterOpen} onClose={closeFilter} fullWidth maxWidth="sm">
        <DialogTitle>Filter Murid</DialogTitle>
        <DialogContent>
          <CustomFormLabel htmlFor="kelas_id" sx={{ mt: 1.85 }}>
            Kelas
          </CustomFormLabel>
          <CustomSelect
            id="kelas_id"
            name="kelas_id"
            value={draft.kelas_id}
            onChange={(e) => setDraft((p) => ({ ...p, kelas_id: e.target.value }))}
            fullWidth
            displayEmpty
            inputProps={{ "aria-label": "Pilih Kelas" }}
            MenuProps={{
              anchorOrigin: { vertical: "bottom", horizontal: "left" },
              transformOrigin: { vertical: "top", horizontal: "left" },
              PaperProps: { style: { maxHeight: 300, overflowY: "auto" } },
            }}
          >
            <MenuItem value="">Semua Kelas</MenuItem>
            {kelasOptions.map((k) => (
              <MenuItem key={k.id} value={k.id}>
                {k.nama_kelas}
              </MenuItem>
            ))}
          </CustomSelect>
          <CustomFormLabel htmlFor="nis" sx={{ mt: 1.85 }}>
            NISN
          </CustomFormLabel>
          <CustomTextField
            id="nis"
            name="nis"
            value={draft.nis}
            onChange={(e) => setDraft((p) => ({ ...p, nis: e.target.value }))}
            fullWidth
            placeholder="Masukkan NISN"
          />
          <CustomFormLabel htmlFor="sort_by" sx={{ mt: 1.85 }}>
            Urutkan Berdasarkan
          </CustomFormLabel>
          <CustomSelect
            id="sort_by"
            name="sort_by"
            value={draft.sort_by}
            onChange={(e) => setDraft((p) => ({ ...p, sort_by: e.target.value }))}
            fullWidth
            displayEmpty
            inputProps={{ "aria-label": "Pilih Kolom Urutan" }}
            MenuProps={{
              anchorOrigin: { vertical: "bottom", horizontal: "left" },
              transformOrigin: { vertical: "top", horizontal: "left" },
              PaperProps: { style: { maxHeight: 300, overflowY: "auto" } },
            }}
          >
            <MenuItem value="nama">Nama</MenuItem>
            <MenuItem value="kelas">Kelas</MenuItem>
            <MenuItem value="nis">NISN</MenuItem>
          </CustomSelect>

          <CustomFormLabel htmlFor="sort_order" sx={{ mt: 1.85 }}>
            Arah Urutan
          </CustomFormLabel>
          <CustomSelect
            id="sort_order"
            name="sort_order"
            value={draft.sort_order}
            onChange={(e) => setDraft((p) => ({ ...p, sort_order: e.target.value }))}
            fullWidth
            displayEmpty
            inputProps={{ "aria-label": "Pilih Arah Urutan" }}
            MenuProps={{
              anchorOrigin: { vertical: "bottom", horizontal: "left" },
              transformOrigin: { vertical: "top", horizontal: "left" },
              PaperProps: { style: { maxHeight: 300, overflowY: "auto" } },
            }}
          >
            <MenuItem value="asc">Naik (A→Z/Terlama)</MenuItem>
            <MenuItem value="desc">Turun (Z→A/Terbaru)</MenuItem>
          </CustomSelect>

          <Box sx={{ mt: 3, mb: -2, display: "flex", gap: 1 }}>
            <Button onClick={closeFilter}>Batal</Button>
            <Button onClick={clearFilter} color="secondary" variant="outlined">
              Reset
            </Button>
            <Button onClick={applyFilter} variant="contained">
              Terapkan
            </Button>
          </Box>
        </DialogContent>
        <DialogActions />
      </Dialog>
    </PageContainer>
  );
};

export default SiswaList;
