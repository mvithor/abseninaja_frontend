import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Box, Typography } from "@mui/material";
import Alerts from "src/components/alerts/Alerts";
import FilterButton from "src/components/button-group/FilterButton";
import SearchButton from "src/components/button-group/SearchButton";
import PageContainer from "src/components/container/PageContainer";
import ParentCard from "src/components/shared/ParentCard";
import PerizinanPegawaiTable from "src/apps/admin-sekolah/perizinan-pegawai/List/PerizinanPegawaiTable";
import { useQuery } from "@tanstack/react-query";
import axiosInstance from "src/utils/axiosInstance";
import SemesterKosong from "src/components/semester-kosong/SemesterKosong";
import { adalahTanpaSemesterAktif } from "src/utils/semesterKosong";
import { useLayar } from 'src/portals/konteksLayar';

const fetchPerizinanPegawai = async () => {
    try {
        const response = await axiosInstance.get('/api/v1/admin-sekolah/perizinan-pegawai');
        return response.data.data;
    } catch (error) {
        if (adalahTanpaSemesterAktif(error)) throw error;
        if (process.env.NODE_ENV !== 'production') {
            console.error('Error fetching perizinan pegawai:', error);
        }
        throw new Error('Terjadi kesalahan saat mengambil data perizinan pegawai. Silakan coba lagi.'); 
    }
};

const PerizinanPegawaiList = () => {
    const [page, setPage] = useState(0);
    const [rowsPerPage, setRowsPerPage] = useState(10);
    const [searchQuery, setSearchQuery] = useState("");
    const navigate = useNavigate();
    const layar = useLayar('perizinan-pegawai');

    const { data: perizinan = [], isLoading, isError, error: queryError } = useQuery({
        queryKey: ['perizinanPegawai'],
        queryFn: fetchPerizinanPegawai,
        select: (data) => Array.isArray(data) ? data : [], 
    });
    // Libur semester: keadaan kosong, bukan galat.
    const semesterKosong = adalahTanpaSemesterAktif(queryError);

    const handleSearchChange = (event) => {
        setSearchQuery(event.target.value);
    };

    const filteredPerizinanPegawai = (perizinan || [])
    .filter((perizinan) => perizinan.nama_pegawai?.toLowerCase().includes(searchQuery.toLowerCase()))
    .sort((a, b) => a.nama_pegawai?.localeCompare(b.nama_pegawai));

    const handleChangePage = (event, newPage) => {
        setPage(newPage);
    };

    const handleEdit = (id) => {
        navigate(layar.alamat(`perizinan-pegawai/edit/${id}`))
    };

    const handleRowsPerPageChange = (event) => {
        setRowsPerPage(parseInt(event.target.value, 10));
        setPage(0);
    };

    return (
        <PageContainer title="Perizinan Pegawai" description="Perizinan Pegawai">
            <ParentCard title="Perizinan Pegawai">
                <Box
                    sx={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 2, 
                        width: '100%',
                        mb: 2,
                    }}
                    >
                <SearchButton
                    value={searchQuery}
                    onChange={handleSearchChange}
                    placeholder="Cari Nama Pegawai"
                />
                <FilterButton/>
                </Box>
                {semesterKosong ? (
                  <SemesterKosong peran={layar.waka ? 'guru' : 'admin'} />
                ) : (
                  <>
                  {layar.disembunyikan('alasan') && (
                    <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                      Alasan, lampiran, dan catatan admin disembunyikan.
                    </Typography>
                  )}
                  <PerizinanPegawaiTable
                      bacaSaja={layar.bacaSaja}
                      tanpaAlasan={layar.disembunyikan('alasan')}
                      tanpaLampiran={layar.disembunyikan('lampiran')}
                      tanpaCatatan={layar.disembunyikan('catatan-admin')}
                      perizinan={filteredPerizinanPegawai}
                      page={page}
                      rowsPerPage={rowsPerPage}
                      handleChangePage={handleChangePage}
                      handleChangeRowsPerPage={handleRowsPerPageChange}
                      handleEdit={handleEdit}
                      isLoading={isLoading}
                      isError={isError}
                      errorMessage={queryError?.message || "Terjadi kesalahan saat memuat data"}  
                  />
                  </>
                )}
            </ParentCard>
        </PageContainer>
    );
};

export default PerizinanPegawaiList;
