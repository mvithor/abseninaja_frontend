import { useMemo, useState } from "react";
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
import { targetDialogSalin } from "src/apps/admin-sekolah/semester-ajaran/salin/salinSemester";
import { PARAM_SALIN } from "src/apps/admin-sekolah/semester-ajaran/aktivasiSemester";

const SEMESTER_KOSONG = Object.freeze([]);
import { useQuery } from "@tanstack/react-query";
import axiosInstance from "src/utils/axiosInstance";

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
  const [rowsPerPage, setRowsPerPage] = useState(5);
  const [searchQuery, setSearchQuery] = useState("");
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  // baris target yang dialognya sedang terbuka (potret saat dibuka): muat ulang daftar di latar tidak menutup dialog
  const [targetSalin, setTargetSalin] = useState(null);
  // ?salin=<id> yang sudah ditangani (dibuka atau ditutup), supaya tidak membuka dialog lagi
  const [urlSalinDitangani, setUrlSalinDitangani] = useState(null);

  const { data: semester = SEMESTER_KOSONG, isLoading, isFetching, isError, error: queryError } = useQuery({
    queryKey: ['semester'],
    queryFn: fetchSemester
  });

  // dialog salin dibuka dari aksi baris, atau dari ?salin=<id> (arahan form tambah/ubah semester)
  const idSalinUrl = searchParams.get(PARAM_SALIN);
  const idUrlBaru = idSalinUrl && idSalinUrl !== urlSalinDitangani ? idSalinUrl : null;
  const { target: targetDariUrl, peringatan: peringatanSalin } = targetDialogSalin({
    idUrl: idUrlBaru,
    daftar: semester,
    // semester yang baru ditambahkan belum ada di cache lama: tunggu muat ulang sebelum menyatakan tidak ditemukan
    memuat: isLoading || isFetching,
  });
  if (targetDariUrl && !targetSalin) {
    setTargetSalin(targetDariUrl);
    setUrlSalinDitangani(idSalinUrl);
  }

  const bukaSalin = (id) => {
    const { target } = targetDialogSalin({ idDialog: id, daftar: semester });
    if (target) setTargetSalin(target);
  };

  const tutupSalin = () => {
    setTargetSalin(null);
    if (idSalinUrl) {
      setUrlSalinDitangani(idSalinUrl);
      setSearchParams((sebelum) => {
        const berikut = new URLSearchParams(sebelum);
        berikut.delete(PARAM_SALIN);
        return berikut;
      }, { replace: true });
    }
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
          <AddButton
            icon={<IconPlus size={20} color="white" />}
            onClick={handleAdd}
          >
            Tambah Periode
          </AddButton>
          <FilterButton />
        </Box>

        {peringatanSalin && !isError && (
          <Alert severity="warning" onClose={tutupSalin} sx={{ mb: 2 }}>
            {peringatanSalin}
          </Alert>
        )}

        <SemesterAjaranTable
          semester={filteredSemester}
          page={page}
          rowsPerPage={rowsPerPage}
          handleChangePage={handleChangePage}
          handleChangeRowsPerPage={handleRowsPerPageChange}
          handleEdit={handleEdit}
          handleSalin={bukaSalin}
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
        />
      )}
    </PageContainer>
  );
};

export default SemesterAjaranList;
