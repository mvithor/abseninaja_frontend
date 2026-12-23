import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useParams, useNavigate } from "react-router-dom";
import axiosInstance from "src/utils/axiosInstance";
import PageContainer from "src/components/container/PageContainer";
import ParentCard from "src/components/shared/ParentCard";
import Alerts from "src/components/alerts/Alerts";
import PegawaiStafEditForm from "src/apps/admin-sekolah/data-staf/Edit/PegawaiStafEditForm";
import { muatUlangDasborGuru } from 'src/apps/admin-sekolah/kunciAngkaDasbor';
import { tanggalKeYMD } from 'src/components/forms/pemilih/formatPemilih';

const fetchPegawaiStafById = async (id) => {
  try {
    const response = await axiosInstance.get(`/api/v1/admin-sekolah/pegawai/${id}`);
    const stafData = response.data.data;

    return {
      ...stafData,
      name: stafData?.AkunPegawai?.name || "",
      email: stafData?.AkunPegawai?.email || "",
    };
  } catch (error) {
    if (process.env.NODE_ENV !== 'production') {
      console.error('Error fetching pegawai staf:', error);
    }
    throw new Error('Terjadi kesalahan saat mengambil data pegawai staf. Silakan coba lagi.');
  }
};

const PegawaiStafEdit = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [stafData, setStafData] = useState({
    name: '',
    email: '',
    nip: '',
    tempat_lahir: '',
    tanggal_lahir: null,
    alamat: '',
    nomor_telepon: '',
    kategori_pegawai_id: '',
    subkategori_pegawai_id: ''
  });

  const queryClient = useQueryClient();

  const { data, isLoading: isFetching, isError, error: queryError } = useQuery({
    queryKey: ['PegawaiStaf', id],
    queryFn: () => fetchPegawaiStafById(id)
  });

  useEffect(() => {
    if (data) {
      setStafData(data);
    }
  }, [data]);

  const mutation = useMutation({
    mutationFn: async (payload) => {
      return await axiosInstance.put(`/api/v1/admin-sekolah/pegawai/${id}`, payload);
    },
    onSuccess: (response) => {
      setSuccess(response.data.msg || 'Pegawai staf berhasil diperbarui.');
      queryClient.invalidateQueries({ queryKey: ['PegawaiStaf'] });
      // Kategori pegawai dapat diubah di sini, jadi jumlah guru ikut berubah.
      muatUlangDasborGuru(queryClient);
      setTimeout(() => {
        navigate('/dashboard/admin-sekolah/pegawai/staf');
      }, 3000);
    },
    onError: (err) => {
      const msg = err?.response?.data?.msg || err?.message || 'Terjadi kesalahan saat memperbarui data pegawai';
      const details = err?.response?.data?.errors || [];
      if (Array.isArray(details) && details.length > 0) {
        setError(details.join(', '));
      } else {
        setError(msg);
      }
      setTimeout(() => setError(''), 3000);
    }
  });

  const handleChange = (event) => {
    const { name, value } = event.target;

    setStafData((prev) => ({
      ...prev,
      [name]: value,
      ...(name === 'kategori_pegawai_id' ? { subkategori_pegawai_id: '' } : null),
    }));
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!stafData) return;

    // Pemilih memberi Date: dikirim sebagai tanggal kalendernya. Teks tersimpan diteruskan apa adanya.
    const { tanggal_lahir } = stafData;

    const payload = {
      data: {
        id: stafData.id,
        kategori_pegawai_id: stafData.kategori_pegawai_id,
        subkategori_pegawai_id: stafData.subkategori_pegawai_id || null,
        nip: stafData.nip,
        tempat_lahir: stafData.tempat_lahir,
        tanggal_lahir: tanggal_lahir instanceof Date ? tanggalKeYMD(tanggal_lahir) : tanggal_lahir,
        alamat: stafData.alamat,
        nomor_telepon: stafData.nomor_telepon,
        user_id: stafData.user_id,
        sekolah_id: stafData.sekolah_id,
        User: {
          name: stafData.name,
          email: stafData.email,
        },
      },
    };

    mutation.mutate(payload);
  };

  const handleCancel = () => {
    navigate(-1);
  };

  return (
    <PageContainer title="Form Edit Pegawai Staf" description="Form Edit Pegawai Staf">
      <ParentCard title="Form Edit Pegawai Staf" description="Form Edit Pegawai Staf">
        <Alerts error={error || (isError && queryError?.message)} success={success} />
        <PegawaiStafEditForm
          stafData={stafData || {}}
          handleChange={handleChange}
          handleSubmit={handleSubmit}
          handleCancel={handleCancel}
          isLoading={isFetching || mutation.isPending}
        />
      </ParentCard>
    </PageContainer>
  );
};

export default PegawaiStafEdit;
