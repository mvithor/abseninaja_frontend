import { useState } from "react";
import { useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import AlertOtomatis from "src/components/alerts/AlertOtomatis";
import PageContainer from "src/components/container/PageContainer";
import ParentCard from "src/components/shared/ParentCard";
import AdminSekolahForm from "src/apps/super-admin/admin-sekolah/Add/AdminSekolahForm";
import {
    PESAN_GALAT_MUAT_SEKOLAH,
    ekstrakPesanGalatAdminSekolah,
} from "src/apps/super-admin/admin-sekolah/Add/validasiAdminSekolah";
import axiosInstance from "src/utils/axiosInstance";

const fetchSchoolById = async ({ queryKey }) => {
    const [, sekolah_id] = queryKey;
    const response = await axiosInstance.get(`/api/v1/super-admin/pendaftaran/${sekolah_id}`);
    return response.data;
};

const AdminSekolahAdd = () => {
    const [success, setSuccess] = useState("");
    const [error, setError] = useState("");
    const { sekolah_id } = useParams();

    // Mengambil data sekolah dengan useQuery
    const { data: schoolData, isLoading: isFetching, isError, error: queryError } = useQuery({
        queryKey: ['school', sekolah_id],
        queryFn: fetchSchoolById,
        enabled: !!sekolah_id 
    });

    const pesanGalat = error || (isError ? ekstrakPesanGalatAdminSekolah(queryError, PESAN_GALAT_MUAT_SEKOLAH) : "");
    const namaSekolah = schoolData?.nama;

    return (
        <PageContainer
            title={namaSekolah ? `Tambah Admin Sekolah: ${namaSekolah}` : "Tambah Admin Sekolah"}
            description="Tambah Admin Sekolah"
        >
            {pesanGalat && (
                <AlertOtomatis
                    severity="error"
                    durasi={0}
                    tombolTutup={Boolean(error)}
                    onTutup={() => setError("")}
                    sx={{ mb: 2 }}
                >
                    {pesanGalat}
                </AlertOtomatis>
            )}
            {success && (
                <AlertOtomatis
                    severity="success"
                    onTutup={() => setSuccess("")}
                    sx={{ mb: 2 }}
                >
                    {success}
                </AlertOtomatis>
            )}
            <ParentCard title={namaSekolah ? `Form Tambah Admin Sekolah: ${namaSekolah}` : "Form Tambah Admin Sekolah"}>
                <AdminSekolahForm 
                    setSuccess={setSuccess} 
                    setError={setError} 
                    sekolah_id={sekolah_id} 
                    nama_admin={schoolData?.nama_admin} 
                    email={schoolData?.email} 
                    isLoading={isFetching}
                />
            </ParentCard>
        </PageContainer>
    );
};

export default AdminSekolahAdd;
