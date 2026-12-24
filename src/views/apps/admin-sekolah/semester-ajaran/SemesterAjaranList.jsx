import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Alert, Box } from "@mui/material";
import { IconPlus } from "@tabler/icons-react";
import AddButton from "src/components/button-group/AddButton";
import FilterButton from "src/components/button-group/FilterButton";
import SearchButton from "src/components/button-group/SearchButton";
import PageContainer from "src/components/container/PageContainer";
import ParentCard from "src/components/shared/ParentCard";
import SemesterAjaranTable from "src/apps/admin-sekolah/semester-ajaran/List/SemesterAjaranTable";
import DialogSalinSemester from "src/apps/admin-sekolah/semester-ajaran/salin/DialogSalinSemester";
import { keputusanUrlSalin, targetDialogSalin } from "src/apps/admin-sekolah/semester-ajaran/salin/salinSemester";
import { PARAM_SALIN } from "src/apps/admin-sekolah/semester-ajaran/aktivasiSemester";
import { useQuery } from "@tanstack/react-query";
import axiosInstance from "src/utils/axiosInstance";
import { useLayar } from 'src/portals/konteksLayar';

const SEMESTER_KOSONG = Object.freeze([]);

const fetchSemester = async () => {
  try {
    const response = await axiosInstance.get('/api/v1/admin-sekolah/semester-ajaran');
    return response.data.data;
  } catch (error) {
    if (process.env.NODE_ENV !== 'production') {
      console.error('Error fetching semester ajaran:', error);
    }
    throw new Error('Terjadi kesalahan saat mengambil data semester ajaran. Silakan coba lagi');
  }
};

const SemesterAjaranList = () => {
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [searchQuery, setSearchQuery] = useState("");
  const navigate = useNavigate();
  const layar = useLayar('semester-ajaran');
  // Waka hanya melihat pratinjau: tanpa tambah, ubah, dan tombol Salin.
  const hanyaPratinjau = !layar.boleh('salin');
  const [searchParams, setSearchParams] = useSearchParams();
  // baris target yang dialognya sedang terbuka (potret saat dibuka): muat ulang daftar di latar tidak menutup dialog
  const [targetSalin, setTargetSalin] = useState(null);
  const [peringatanSalin, setPeringatanSalin] = useState("");

  const { data: semester = SEMESTER_KOSONG, isLoading, isFetching, isError, error: queryError } = useQuery({
    queryKey: ['semester'],
    queryFn: fetchSemester
  });

  // dialog salin dibuka dari aksi baris, atau dari ?salin=<id> (arahan form tambah/ubah semester)
  const urlSalin = keputusanUrlSalin({
    idUrl: searchParams.get(PARAM_SALIN),
    daftar: semester,
    // semester yang baru ditambahkan belum ada di cache lama: tunggu muat ulang (atau coba lagi bila gagal) lebih dulu
    memuat: isLoading || isFetching || isError,
  });

  // ?salin= ditangani SEKALI lalu dibuang dari riwayat (replace): Kembali dari Ubah Semester tidak membuka dialog lagi
  useEffect(() => {
    if (urlSalin.aksi !== "buka" && urlSalin.aksi !== "peringatan") return;
    if (urlSalin.aksi === "buka") setTargetSalin((sekarang) => sekarang ?? urlSalin.target);
    else setPeringatanSalin(urlSalin.peringatan);
    setSearchParams((sebelum) => {
      const berikut = new URLSearchParams(sebelum);
      berikut.delete(PARAM_SALIN);
      return berikut;
    }, { replace: true });
  }, [urlSalin.aksi, urlSalin.target, urlSalin.peringatan, setSearchParams]);

  const bukaSalin = (id) => {
    const { target } = targetDialogSalin({ idDialog: id, daftar: semester });
    if (target) setTargetSalin(target);
  };

  const tutupSalin = () => {
    setTargetSalin(null);
  };

  const handleSearchChange = (event) => {
    setSearchQuery(event.target.value);
    setPage(0);
  };

  const filteredSemester = useMemo(() => {
    const q = (searchQuery || "").trim().toLowerCase();
    if (!q) return semester;

    return semester.filter((row) => {
      const tahun = (row?.TahunAjaran?.tahun_ajaran || "").toLowerCase();
      const sem = (row?.semester || "").toLowerCase();
      return tahun.includes(q) || sem.includes(q);
    });
  }, [semester, searchQuery]);

  const handleChangePage = (event, newPage) => {
    setPage(newPage);
  };

  const handleAdd = () => {
    navigate('/dashboard/admin-sekolah/semester-ajaran/tambah');
  };

  const handleEdit = (id) => {
    navigate(`/dashboard/admin-sekolah/semester-ajaran/edit/${id}`);
  };

  const handleRowsPerPageChange = (event) => {
    setRowsPerPage(parseInt(event.target.value, 10));
    setPage(0);
  };

  return (
    <PageContainer title="Semester | Tahun Ajaran" description="Semester dan Tahun Ajaran">
      <ParentCard title="Semester dan Tahun Ajaran">
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 2,
            width: '100%',
            mb: 2,
            mt: -2
          }}
        >
          <SearchButton
            value={searchQuery}
            onChange={handleSearchChange}
            placeholder="Cari Tahun Ajaran / Semester"
          />
          {layar.boleh('tambah') && (
            <AddButton
              icon={<IconPlus size={20} color="white" />}
              onClick={handleAdd}
            >
              Tambah Periode
            </AddButton>
          )}
          <FilterButton />
        </Box>

        {peringatanSalin && !isError && (
          <Alert severity="warning" onClose={() => setPeringatanSalin("")} sx={{ mb: 2 }}>
            {peringatanSalin}
          </Alert>
        )}

        <SemesterAjaranTable
          semester={filteredSemester}
          page={page}
          rowsPerPage={rowsPerPage}
          handleChangePage={handleChangePage}
          handleChangeRowsPerPage={handleRowsPerPageChange}
          handleEdit={layar.boleh('ubah') ? handleEdit : undefined}
          handleSalin={bukaSalin}
          hanyaPratinjau={hanyaPratinjau}
          adaSemesterLain={semester.length > 1}
          isLoading={isLoading}
          isError={isError}
          errorMessage={queryError?.message || "Terjadi kesalahan saat memuat data"}
        />
      </ParentCard>
      {targetSalin && (
        <DialogSalinSemester
          key={targetSalin.id}
          target={targetSalin}
          daftarSemester={semester}
          onTutup={tutupSalin}
          hanyaPratinjau={hanyaPratinjau}
        />
      )}
    </PageContainer>
  );
};

export default SemesterAjaranList;
