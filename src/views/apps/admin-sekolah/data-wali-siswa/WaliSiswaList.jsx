import { useCallback, useState, useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import {
  Box,
  Dialog,
  DialogContent,
  DialogActions,
  DialogTitle,
  Button,
  MenuItem,
} from "@mui/material";
import { IconPlus } from "@tabler/icons-react";
import Alerts from "src/components/alerts/Alerts";
import AddButton from "src/components/button-group/AddButton";
import FilterButton from "src/components/button-group/FilterButton";
import SearchButton from "src/components/button-group/SearchButton";
import PageContainer from "src/components/container/PageContainer";
import ParentCard from "src/components/shared/ParentCard";
import DialogKonfirmasiHapus from "src/components/hapus/DialogKonfirmasiHapus";
import PanelPeringatanHapus from "src/components/hapus/PanelPeringatanHapus";
import useDialogHapus from "src/components/hapus/useDialogHapus";
import { sinkronkanSasaranDialog } from "src/components/hapus/keadaanDialogHapus";
import {
  OPSI_MUTASI_HAPUS,
  buatPermintaanHapusWali,
  perluMuatUlangSetelahGalatHapus,
  siapkanVariabelHapusAkun,
} from "src/components/hapus/permintaanHapus";
import { sasaranHapusWali } from "src/components/hapus/sasaranHapus";
import DialogTerbitkanTautanWali from "src/apps/admin-sekolah/data-wali-siswa/List/DialogTerbitkanTautanWali";
import WaliSiswaTable from "src/apps/admin-sekolah/data-wali-siswa/List/WaliSiswaTable";
import {
  OPSI_MUTASI_TAUTAN_WALI,
  bacaGalatTautanAktivasiWali,
  bacaHasilTautanAktivasiWali,
  buatPermintaanTautanAktivasiWali,
  jawabanTautanMasihBerlaku,
  kunciTerbitkanTautanWali,
  sasaranTerbitkanTautanWali,
} from "src/apps/admin-sekolah/data-wali-siswa/tautanAktivasiWali";
import useStatusWhatsapp from "src/apps/admin-sekolah/whatsApp/useStatusWhatsapp";
import {
  QUERY_KEY_WHATSAPP_STATUS,
  adalahGalatWhatsappNonaktif,
  bacaPesanGalatWhatsapp,
} from "src/apps/admin-sekolah/whatsApp/statusWhatsapp";
import { useQuery, useMutation, useQueryClient, keepPreviousData } from "@tanstack/react-query";
import axiosInstance from "src/utils/axiosInstance";
import {
  buatGalatTanpaKirim,
  catatHasilMutasiPadaKunci,
  penyimpanKunciHasilTidakPasti,
  useKunciHasilTidakPasti,
} from "src/utils/hasilTidakPasti";
import { bacaPenolakanHapus } from "src/utils/penolakanHapus";
import CustomFormLabel from "src/components/forms/theme-elements/CustomFormLabel";
import CustomSelect from "src/components/forms/theme-elements/CustomSelect";

const KUNCI_DAFTAR_WALI = Object.freeze([["waliSiswa-filter"]]);
const KUNCI_MUTASI_TAUTAN_WALI = Object.freeze(["terbitkanTautanAktivasiWali"]);

const fetchKelasList = async () => {
  try {
    const res = await axiosInstance.get("/api/v1/admin-sekolah/dropdown/kelas");
    return Array.isArray(res.data?.data) ? res.data.data : [];
  } catch (e) {
    if (process.env.NODE_ENV !== "production") console.error("Err kelas:", e);
    return [];
  }
};

const fetchWaliSiswaFilter = async ({ queryKey }) => {
  const [, params] = queryKey;
  const qs = new URLSearchParams();

  const isAll =
    String(params.limit).toLowerCase() === "all" ||
    String(params.limit) === "-1";
  qs.set("page", String(isAll ? 1 : (params.page ?? 1)));
  qs.set("limit", isAll ? "all" : String(params.limit ?? 10));

  Object.entries(params.filters || {}).forEach(([k, v]) => {
    if (v === undefined || v === null || v === "") return;
    if (k === "has_nomor_telepon") {
      qs.append(k, String(v).toLowerCase() === "true" ? "true" : "false");
    } else {
      qs.append(k, v);
    }
  });

  const url = `/api/v1/admin-sekolah/wali-siswa?${qs.toString()}`;

  try {
    const res = await axiosInstance.get(url);
    return {
      rows: Array.isArray(res.data?.data) ? res.data.data : [],
      meta:
        res.data?.meta || {
          page: Number(qs.get("page")) || 1,
          limit: isAll ? "all" : Number(qs.get("limit")) || 10,
          total: 0,
          total_pages: 0,
        },
    };
  } catch (err) {
    if (process.env.NODE_ENV !== "production") {
      console.error("Error fetching wali siswa(filter):", err);
    }
    throw err;
  }
};

const WaliSiswaList = () => {
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const dialogHapus = useDialogHapus();
  const [sasaranTautan, setSasaranTautan] = useState(null);
  const [hasilTautan, setHasilTautan] = useState(null);
  const [galatTautan, setGalatTautan] = useState(null);
  const terpasangRef = useRef(true);
  const permintaanAktifRef = useRef({ id: 0, targetId: null, terbuka: false });
  const nomorPermintaanRef = useRef(0);
  const kunciKirimTautanRef = useRef(false);
  const [resendLoadingIds, setResendLoadingIds] = useState(new Set());
  const [resendSentIds, setResendSentIds] = useState(new Set());
  const [filterOpen, setFilterOpen] = useState(false);
  const [filters, setFilters] = useState({
    q: "",               
    kelas_id: "",     
    hubungan: "",        
    status_akun: "",     
    has_nomor_telepon: "",
    sort_by: "nama_siswa",
    sort_order: "asc", 
  });

  const [draftFilters, setDraftFilters] = useState(filters);
  const [kelasOptions, setKelasOptions] = useState([]);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { fiturAktif: whatsappAktif } = useStatusWhatsapp();
  const sesiKunci = useSyncExternalStore(
    penyimpanKunciHasilTidakPasti.langgan,
    penyimpanKunciHasilTidakPasti.sesi,
    penyimpanKunciHasilTidakPasti.sesi,
  );
  const penandaAkun = useSelector(
    (state) => `${state?.user?.userId ?? ""}:${state?.user?.isLoggedIn ? 1 : 0}`,
  );
  const sesiSebelumnyaRef = useRef(`${sesiKunci}|${penandaAkun}`);
  const kunciTautan = useKunciHasilTidakPasti(kunciTerbitkanTautanWali(sasaranTautan?.id), {
    daftarKunciKueri: KUNCI_DAFTAR_WALI,
  });

  useEffect(() => {
    const load = async () => {
      const data = await fetchKelasList();
      setKelasOptions(data);
    };
    load();
  }, []);

  const limitParam = useMemo(
    () => (rowsPerPage === -1 ? "all" : rowsPerPage),
    [rowsPerPage]
  );

  const {
    data,
    isLoading,
    isError,
    error: queryError,
  } = useQuery({
    queryKey: [
      "waliSiswa-filter",
      {
        page: page + 1,         
        limit: limitParam,     
        filters,
      },
    ],
    queryFn: fetchWaliSiswaFilter,
    refetchOnWindowFocus: false,
    placeholderData: keepPreviousData,
  });

  const rows = data?.rows ?? [];
  const meta = data?.meta ?? { page: 1, limit: limitParam, total: 0, total_pages: 0 };
  const totalCount = typeof meta.total === "number" ? meta.total : rows.length;

  const { target: targetHapus, galat: galatHapus, perbaruiSasaran } = dialogHapus;
  useEffect(() => {
    if (!targetHapus || !galatHapus?.adalahKonfirmasiNamaSalah) return;
    const sasaranTerbaru = sinkronkanSasaranDialog(targetHapus, data?.rows, sasaranHapusWali);
    if (sasaranTerbaru) perbaruiSasaran(sasaranTerbaru);
  }, [targetHapus, galatHapus, data?.rows, perbaruiSasaran]);

  // Delete
  const deleteMutation = useMutation({
    ...OPSI_MUTASI_HAPUS,
    mutationFn: async (variabel) => {
      const { url, opsi } = buatPermintaanHapusWali(variabel);
      const response = await axiosInstance.delete(url, opsi);
      return response.data;
    },
    onSuccess: (res, variables) => {
      queryClient.invalidateQueries({ queryKey: ["waliSiswa-filter"] });
      const hasil = dialogHapus.catatBerhasil(res, {
        idSasaran: variables.id,
        nama: variables.nama,
        pesanBawaan: "Wali murid berhasil dihapus",
      });
      setSuccess(hasil.pesan);
      setTimeout(() => setSuccess(""), 3000);
    },
    onError: (err, variables) => {
      const penolakan = bacaPenolakanHapus(err, {
        pesanBawaan: "Terjadi kesalahan saat menghapus data wali murid",
      });
      dialogHapus.catatGalat(penolakan, {
        idSasaran: variables.id,
        nama: variables.nama,
      });
      if (perluMuatUlangSetelahGalatHapus(penolakan)) {
        queryClient.invalidateQueries({ queryKey: ["waliSiswa-filter"] });
      }
    },
  });

  // Terbitkan ulang tautan aktivasi wali (POST tanpa badan, gcTime: 0)
  const terbitkanTautanMutation = useMutation({
    ...OPSI_MUTASI_TAUTAN_WALI,
    mutationKey: KUNCI_MUTASI_TAUTAN_WALI,
    mutationFn: async ({ id }) => {
      const permintaan = buatPermintaanTautanAktivasiWali(id);
      if (!permintaan) throw buatGalatTanpaKirim("Data wali murid tidak valid.");
      const res = await axiosInstance.post(permintaan.url);
      return res.data;
    },
    onMutate: (variables) => ({
      sesiKunci: penyimpanKunciHasilTidakPasti.sesi(),
      idPermintaan: variables?.idPermintaan,
      targetId: variables?.id,
    }),
    onSuccess: (res, variables, konteks) => {
      const targetId = konteks?.targetId ?? variables?.id;
      const kunci = kunciTerbitkanTautanWali(targetId);
      catatHasilMutasiPadaKunci({ kunci, hasilTidakPasti: false, sesi: konteks?.sesiKunci });
      const masihBerlaku = jawabanTautanMasihBerlaku({
        terpasang: terpasangRef.current,
        terbuka: permintaanAktifRef.current.terbuka,
        sesiKirim: konteks?.sesiKunci,
        sesiKini: penyimpanKunciHasilTidakPasti.sesi(),
        idPermintaanKirim: konteks?.idPermintaan ?? variables?.idPermintaan,
        idPermintaanAktif: permintaanAktifRef.current.id,
        targetIdKirim: targetId,
        targetIdAktif: permintaanAktifRef.current.targetId,
      });
      if (!masihBerlaku) return;
      setGalatTautan(null);
      setHasilTautan(bacaHasilTautanAktivasiWali(res));
    },
    onError: (err, variables, konteks) => {
      const targetId = konteks?.targetId ?? variables?.id;
      const info = bacaGalatTautanAktivasiWali(err);
      const kunci = kunciTerbitkanTautanWali(targetId);
      catatHasilMutasiPadaKunci({
        kunci,
        hasilTidakPasti: info.hasilTidakPasti,
        pesan: info.pesan,
        sesi: konteks?.sesiKunci,
      });
      const sesiSama = konteks?.sesiKunci === penyimpanKunciHasilTidakPasti.sesi();
      if (info.muatUlangDaftar && sesiSama && terpasangRef.current) {
        queryClient.invalidateQueries({ queryKey: ["waliSiswa-filter"] });
      }
      const masihBerlaku = jawabanTautanMasihBerlaku({
        terpasang: terpasangRef.current,
        terbuka: permintaanAktifRef.current.terbuka,
        sesiKirim: konteks?.sesiKunci,
        sesiKini: penyimpanKunciHasilTidakPasti.sesi(),
        idPermintaanKirim: konteks?.idPermintaan ?? variables?.idPermintaan,
        idPermintaanAktif: permintaanAktifRef.current.id,
        targetIdKirim: targetId,
        targetIdAktif: permintaanAktifRef.current.targetId,
      });
      if (!masihBerlaku) return;
      setGalatTautan(info.hasilTidakPasti ? null : info);
    },
    onSettled: (_data, _err, variables, konteks) => {
      const idSelesai = konteks?.idPermintaan ?? variables?.idPermintaan;
      if (permintaanAktifRef.current.id === idSelesai) {
        kunciKirimTautanRef.current = false;
      }
    },
  });

  const resetMutasiTautanRef = useRef(null);
  resetMutasiTautanRef.current = terbitkanTautanMutation.reset;

  const bersihkanMemoriMutasiTautan = useCallback(() => {
    resetMutasiTautanRef.current?.();
    const cacheMutasi = queryClient?.getMutationCache?.();
    if (!cacheMutasi) return;
    for (const mutasi of cacheMutasi.findAll({ mutationKey: KUNCI_MUTASI_TAUTAN_WALI })) {
      if (mutasi.state?.status !== "pending") {
        cacheMutasi.remove(mutasi);
      }
    }
  }, [queryClient]);

  useEffect(() => {
    terpasangRef.current = true;
    return () => {
      terpasangRef.current = false;
      permintaanAktifRef.current = { id: 0, targetId: null, terbuka: false };
      kunciKirimTautanRef.current = false;
      bersihkanMemoriMutasiTautan();
    };
  }, [bersihkanMemoriMutasiTautan]);

  useEffect(() => {
    const kunciSesiSaatIni = `${sesiKunci}|${penandaAkun}`;
    if (sesiSebelumnyaRef.current === kunciSesiSaatIni) return;
    sesiSebelumnyaRef.current = kunciSesiSaatIni;
    nomorPermintaanRef.current += 1;
    permintaanAktifRef.current = { id: 0, targetId: null, terbuka: false };
    kunciKirimTautanRef.current = false;
    bersihkanMemoriMutasiTautan();
    setSasaranTautan(null);
    setHasilTautan(null);
    setGalatTautan(null);
  }, [sesiKunci, penandaAkun, bersihkanMemoriMutasiTautan]);

  const handleBukaDialogTautan = (row) => {
    const sasaran = sasaranTerbitkanTautanWali(row);
    if (!sasaran) return;
    nomorPermintaanRef.current += 1;
    permintaanAktifRef.current = { id: nomorPermintaanRef.current, targetId: sasaran.id, terbuka: true };
    kunciKirimTautanRef.current = false;
    bersihkanMemoriMutasiTautan();
    setSasaranTautan(sasaran);
    setHasilTautan(null);
    setGalatTautan(null);
  };

  const handleTutupDialogTautan = () => {
    if (terbitkanTautanMutation.isPending || kunciTautan.sedangMuatUlang) return;
    nomorPermintaanRef.current += 1;
    permintaanAktifRef.current = { id: nomorPermintaanRef.current, targetId: null, terbuka: false };
    kunciKirimTautanRef.current = false;
    bersihkanMemoriMutasiTautan();
    setSasaranTautan(null);
    setHasilTautan(null);
    setGalatTautan(null);
  };

  const handleKonfirmasiTerbitkanTautan = () => {
    if (!sasaranTautan?.id || kunciKirimTautanRef.current || terbitkanTautanMutation.isPending || kunciTautan.terkunci) {
      return;
    }
    kunciKirimTautanRef.current = true;
    kunciTautan.tutupCatatan();
    setGalatTautan(null);
    nomorPermintaanRef.current += 1;
    const idPermintaan = nomorPermintaanRef.current;
    permintaanAktifRef.current = { id: idPermintaan, targetId: sasaranTautan.id, terbuka: true };
    terbitkanTautanMutation.mutate({ id: sasaranTautan.id, idPermintaan });
  };

  // Resend
  const resendMutation = useMutation({
    mutationFn: async (id) => {
      const res = await axiosInstance.post(`/api/v1/admin-sekolah/wali-siswa/${id}/resend`);
      return res.data;
    },
    onSuccess: (res, id) => {
      setResendSentIds((prev) => new Set(prev).add(id));
      setSuccess(res?.msg || "Info akun berhasil dikirim ulang");
      setTimeout(() => setSuccess(""), 3000);
    },
    onError: (err) => {
      const msg = bacaPesanGalatWhatsapp(err, "Gagal mengirim ulang info akun");
      setError(msg);
      if (adalahGalatWhatsappNonaktif(err)) {
        queryClient.invalidateQueries({ queryKey: QUERY_KEY_WHATSAPP_STATUS });
      }
      setTimeout(() => setError(""), 4000);
    },
    onSettled: (_d, _e, id) => {
      setResendLoadingIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    },
  });

  const handleResend = (id) => {
    setResendLoadingIds((prev) => new Set(prev).add(id));
    resendMutation.mutate(id);
  };

  const handleSearchChange = (e) => {
    const val = e.target.value;
    setFilters((prev) => ({ ...prev, q: val }));
    setPage(0);
  };

  const handleChangePage = (_e, newPage) => setPage(newPage);

  const handleRowsPerPageChange = (e) => {
    const next = parseInt(e.target.value, 10); 
    setRowsPerPage(next);
    setPage(0); 
  };

  const handleAdd = () => navigate("/dashboard/admin-sekolah/wali-siswa/tambah");
  const handleEdit = (id) => navigate(`/dashboard/admin-sekolah/wali-siswa/edit/${id}`);

  const handleDelete = (konfirmasiNama) => {
    const variabel = siapkanVariabelHapusAkun(dialogHapus.target, konfirmasiNama);
    if (!variabel) return;
    dialogHapus.bersihkanGalat();
    deleteMutation.mutate(variabel);
  };

  const handleOpenConfirmDialog = (row) => {
    const sasaran = sasaranHapusWali(row);
    if (!sasaran) {
      setError("Wali murid tidak ditemukan");
      return;
    }
    dialogHapus.buka(sasaran);
  };

  const openFilter = () => {
    setDraftFilters(filters);
    setFilterOpen(true);
  };
  const closeFilter = () => setFilterOpen(false);
  const applyFilter = () => {
    setFilters(draftFilters);
    setPage(0);
    setFilterOpen(false);
  };
  const clearFilter = () => {
    setDraftFilters({
      q: filters.q,        
      kelas_id: "",
      hubungan: "",
      status_akun: "",
      has_nomor_telepon: "",
      sort_by: "nama_siswa",
      sort_order: "asc",
    });
  };

  return (
    <PageContainer title="Wali Murid" description="Wali Murid">
      <ParentCard title="Wali Murid">
        <Alerts error={error} success={success} />
        <PanelPeringatanHapus
          peringatan={dialogHapus.daftarPeringatan}
          onTutup={dialogHapus.bersihkanPeringatan}
          sx={{ mb: 2 }}
        />
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 2,
            width: "100%",
            mb: 2,
          }}
        >
          <SearchButton
            value={filters.q}
            onChange={handleSearchChange}
            placeholder="Cari nama wali / murid"
          />
          <Box sx={{ display: "flex", gap: 1, alignItems: "center" }}>
            <AddButton icon={<IconPlus size={20} color="white" />} onClick={handleAdd}>
              Tambah Wali
            </AddButton>
            <FilterButton onClick={openFilter} />
          </Box>
        </Box>

        <WaliSiswaTable
          waliSiswa={rows}
          page={page}
          rowsPerPage={rowsPerPage}
          totalCount={totalCount}                
          handleChangePage={handleChangePage}
          handleChangeRowsPerPage={handleRowsPerPageChange}
          handleEdit={handleEdit}
          handleDelete={handleOpenConfirmDialog}
          handleResend={handleResend}
          handleTerbitkanTautan={handleBukaDialogTautan}
          tampilkanResend={whatsappAktif === true}
          resendLoadingIds={resendLoadingIds}
          resendSentIds={resendSentIds}
          isLoading={isLoading}
          isError={isError}
          errorMessage={queryError?.message || "Terjadi kesalahan saat memuat data"}
        />
      </ParentCard>
      <Dialog open={filterOpen} onClose={closeFilter} fullWidth maxWidth="sm">
        <DialogTitle>Filter Wali Murid</DialogTitle>
        <DialogContent>
          <CustomFormLabel htmlFor="kelas_id" sx={{ mt: 1.85 }}>
            Kelas
          </CustomFormLabel>
          <CustomSelect
            id="kelas_id"
            name="kelas_id"
            value={draftFilters.kelas_id}
            onChange={(e) => setDraftFilters((p) => ({ ...p, kelas_id: e.target.value }))}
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
          <CustomFormLabel htmlFor="hubungan" sx={{ mt: 1.85 }}>
            Hubungan
          </CustomFormLabel>
          <CustomSelect
            id="hubungan"
            name="hubungan"
            value={draftFilters.hubungan}
            onChange={(e) => setDraftFilters((p) => ({ ...p, hubungan: e.target.value }))}
            fullWidth
            displayEmpty
            inputProps={{ "aria-label": "Pilih Hubungan" }}
            MenuProps={{
              anchorOrigin: { vertical: "bottom", horizontal: "left" },
              transformOrigin: { vertical: "top", horizontal: "left" },
              PaperProps: { style: { maxHeight: 300, overflowY: "auto" } },
            }}
          >
            <MenuItem value="">Semua</MenuItem>
            <MenuItem value="Ayah">Ayah</MenuItem>
            <MenuItem value="Ibu">Ibu</MenuItem>
            <MenuItem value="Kakak">Kakak</MenuItem>
            <MenuItem value="Paman">Paman</MenuItem>
            <MenuItem value="Bibi">Bibi</MenuItem>
            <MenuItem value="wali_lainnya">Wali Lainnya</MenuItem>
          </CustomSelect>
          <CustomFormLabel htmlFor="status_akun" sx={{ mt: 1.85 }}>
            Status Akun
          </CustomFormLabel>
          <CustomSelect
            id="status_akun"
            name="status_akun"
            value={draftFilters.status_akun}
            onChange={(e) => setDraftFilters((p) => ({ ...p, status_akun: e.target.value }))}
            fullWidth
            displayEmpty
            inputProps={{ "aria-label": "Pilih Status Akun" }}
            MenuProps={{
              anchorOrigin: { vertical: "bottom", horizontal: "left" },
              transformOrigin: { vertical: "top", horizontal: "left" },
              PaperProps: { style: { maxHeight: 300, overflowY: "auto" } },
            }}
          >
            <MenuItem value="">Semua</MenuItem>
            <MenuItem value="aktif">Aktif</MenuItem>
            <MenuItem value="nonaktif">Belum Aktif</MenuItem>
          </CustomSelect>
          <CustomFormLabel htmlFor="has_nomor_telepon" sx={{ mt: 1.85 }}>
            Nomor Telepon
          </CustomFormLabel>
          <CustomSelect
            id="has_nomor_telepon"
            name="has_nomor_telepon"
            value={draftFilters.has_nomor_telepon}
            onChange={(e) =>
              setDraftFilters((p) => ({ ...p, has_nomor_telepon: e.target.value }))
            }
            fullWidth
            displayEmpty
            inputProps={{ "aria-label": "Filter Nomor Telepon" }}
            MenuProps={{
              anchorOrigin: { vertical: "bottom", horizontal: "left" },
              transformOrigin: { vertical: "top", horizontal: "left" },
              PaperProps: { style: { maxHeight: 300, overflowY: "auto" } },
            }}
          >
            <MenuItem value="">Semua</MenuItem>
            <MenuItem value="true">Hanya yang ada nomor</MenuItem>
            <MenuItem value="false">Tanpa nomor / kosong</MenuItem>
          </CustomSelect>
          <CustomFormLabel htmlFor="sort_by" sx={{ mt: 1.85 }}>
            Urutkan Berdasarkan
          </CustomFormLabel>
          <CustomSelect
            id="sort_by"
            name="sort_by"
            value={draftFilters.sort_by}
            onChange={(e) => setDraftFilters((p) => ({ ...p, sort_by: e.target.value }))}
            fullWidth
            displayEmpty
            inputProps={{ "aria-label": "Pilih Kolom Urutan" }}
            MenuProps={{
              anchorOrigin: { vertical: "bottom", horizontal: "left" },
              transformOrigin: { vertical: "top", horizontal: "left" },
              PaperProps: { style: { maxHeight: 300, overflowY: "auto" } },
            }}
          >
            <MenuItem value="nama_siswa">Nama Murid</MenuItem>
            <MenuItem value="nama_wali">Nama Wali</MenuItem>
            <MenuItem value="kelas">Kelas</MenuItem>
          </CustomSelect>
          <CustomFormLabel htmlFor="sort_order" sx={{ mt: 1.85 }}>
            Arah Urutan
          </CustomFormLabel>
          <CustomSelect
            id="sort_order"
            name="sort_order"
            value={draftFilters.sort_order}
            onChange={(e) => setDraftFilters((p) => ({ ...p, sort_order: e.target.value }))}
            fullWidth
            displayEmpty
            inputProps={{ "aria-label": "Pilih Arah Urutan" }}
            MenuProps={{
              anchorOrigin: { vertical: "bottom", horizontal: "left" },
              transformOrigin: { vertical: "top", horizontal: "left" },
              PaperProps: { style: { maxHeight: 300, overflowY: "auto" } },
            }}
          >
            <MenuItem value="asc">A → Z / Terlama</MenuItem>
            <MenuItem value="desc">Z → A / Terbaru</MenuItem>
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
      <DialogKonfirmasiHapus
        open={dialogHapus.open}
        entitas="tautan wali"
        nama={dialogHapus.target?.nama ?? ''}
        petunjuk={dialogHapus.target?.petunjuk}
        memproses={deleteMutation.isPending}
        galat={dialogHapus.galat}
        onBatal={dialogHapus.tutup}
        onKonfirmasi={handleDelete}
      />
      <DialogTerbitkanTautanWali
        open={Boolean(sasaranTautan)}
        sasaran={sasaranTautan}
        memproses={terbitkanTautanMutation.isPending}
        hasil={hasilTautan}
        galat={galatTautan}
        entriKunci={kunciTautan.entri}
        catatan={kunciTautan.catatan}
        onMuatUlang={kunciTautan.muatUlang}
        onTutupCatatan={kunciTautan.tutupCatatan}
        onTutup={handleTutupDialogTautan}
        onKonfirmasi={handleKonfirmasiTerbitkanTautan}
      />
    </PageContainer>
  );
};

export default WaliSiswaList;
