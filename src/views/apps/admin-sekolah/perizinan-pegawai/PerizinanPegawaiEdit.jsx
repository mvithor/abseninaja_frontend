import { useState, useEffect, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useParams, useNavigate } from "react-router-dom";
import axiosInstance from "src/utils/axiosInstance";
import PageContainer from "src/components/container/PageContainer";
import ParentCard from "src/components/shared/ParentCard";
import Alerts from "src/components/alerts/Alerts";
import AlertOtomatis from "src/components/alerts/AlertOtomatis";
import useKeputusanIzin, { analisisGalatKeputusan } from "src/hooks/useKeputusanIzin";
import PerizinanPegawaiEditForm from "src/apps/admin-sekolah/perizinan-pegawai/Edit/PerizinanPegawaiEditForm";
import { muatUlangAngkaDasbor } from 'src/apps/admin-sekolah/kunciAngkaDasbor';
import { catatanTerlaluPanjang } from 'src/apps/admin-sekolah/catatanIzin';
import { useLayar } from 'src/portals/konteksLayar';

const fetchPerizinanPegawaiById = async (id) => {
  try {
    const response = await axiosInstance.get(`/api/v1/admin-sekolah/perizinan-pegawai/${id}`);
    return response.data.data;
  } catch (error) {
    if (process.env.NODE_ENV !== 'production') {
      console.error('Error fetching perizinan pegawai:', error);
    }
    throw new Error('Terjadi kesalahan saat mengambil data perizinan pegawai. Silakan coba lagi.');
  }
};

const IsiPerizinanPegawaiEdit = ({ id }) => {
  const navigate = useNavigate();
  const layar = useLayar('perizinan-pegawai');

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [perizinanData, setPerizinanData] = useState({
    nama_pegawai: '',
    email_pegawai: '',
    kategori: '',
    sub_kategori: '',
    jenis_izin: '',
    tanggal_izin: '',
    alasan: '',
    lampiran: '',
    disetujui_oleh: '',
    status: '',
    catatan_admin: '',
  });

  const queryClient = useQueryClient();

  const { data, isLoading: isFetching, isError, error: queryError } = useQuery({
    queryKey: ['perizinanPegawai', id],
    queryFn: () => fetchPerizinanPegawaiById(id)
  });

  useEffect(() => {
    if (data) {
      setPerizinanData((prev) => ({
        ...prev,
        nama_pegawai: data.nama_pegawai || '',
        email_pegawai: data.email_pegawai || '',
        kategori: data.kategori || '',
        sub_kategori: data.sub_kategori || '',
        jenis_izin: data.jenis_izin || '',
        tanggal_izin: data.tanggal_izin || '',
        alasan: data.alasan || '',
        lampiran: data.lampiran || '',
        disetujui_oleh: data.disetujui_oleh || '',
        status: data.status || 'Menunggu',
        catatan_admin: data.catatan_admin || '',
      }));
    }
  }, [data]);

  const keputusan = useKeputusanIzin();
  const timerGalatRef = useRef(null);
  const timerPindahRef = useRef(null);

  useEffect(() => () => {
    clearTimeout(timerGalatRef.current);
    clearTimeout(timerPindahRef.current);
  }, []);

  const mutation = useMutation({
    mutationFn: async (payload) => {
      return await axiosInstance.put(`/api/v1/admin-sekolah/perizinan-pegawai/${id}`, payload);
    },
    // Luring langsung gagal, bukan dijeda lalu terkirim sendiri saat daring.
    networkMode: 'always',
    retry: false,
    onSuccess: (response) => {
      // Simpan tetap mati sampai halaman dibongkar: kiriman kedua dapat membalik keputusan dan notifikasinya.
      keputusan.berhasil(id);
      setSuccess(response.data.msg || 'Perizinan berhasil diperbarui');
      queryClient.invalidateQueries({ queryKey: ['perizinanPegawai'] });
      queryClient.invalidateQueries({ queryKey: ['perizinanPegawai', id] });
      muatUlangAngkaDasbor(queryClient);
      // Jawaban yang tiba sesudah halaman ditinggalkan tidak boleh menarik admin kembali ke daftar.
      if (!keputusan.terpasang()) return;
      timerPindahRef.current = setTimeout(() => {
        navigate(layar.alamat('perizinan-pegawai'));
      }, 3000);
    },
    onError: (err) => {
      const hasil = analisisGalatKeputusan(err);
      if (hasil.jenis === 'ditolak') {
        setError(hasil.teks);
        timerGalatRef.current = setTimeout(() => setError(''), 3000);
        return;
      }
      // Hanya daftarnya: memuat ulang detail akan menimpa isian status dan catatan admin.
      if (hasil.jenis === 'belum_pasti') {
        queryClient.invalidateQueries({ queryKey: ['perizinanPegawai'], exact: true, refetchType: 'all' });
      }
      keputusan.catat(hasil);
    },
    onSettled: keputusan.selesai,
  });

  const handleChange = (event) => {
    const { name, value } = event.target;
    setPerizinanData((prev) => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const payload = {
      status: perizinanData.status,
      catatan_admin: perizinanData.catatan_admin ?? '',
    };
    // Enter pada formulir juga lewat sini, walau tombol Simpan mati.
    if (catatanTerlaluPanjang(payload.catatan_admin)) return;
    if (!keputusan.mulai(id)) return;
    // Galat percobaan sebelumnya beserta timernya tidak boleh menyentuh percobaan ini.
    clearTimeout(timerGalatRef.current);
    setError('');
    mutation.mutate(payload);
  };

  const handleCancel = () => {
    navigate(-1);
  };

  const berkasLampiran = data?.berkas ?? null;

  return (
    <PageContainer title="Edit Perizinan Pegawai" description="Edit Perizinan Pegawai">
      <ParentCard title="Edit Perizinan Pegawai">
        <Alerts error={error || (isError && queryError?.message)} success={success} />
        {keputusan.pesan && (
          <AlertOtomatis severity="warning" durasi={0} tombolTutup onTutup={keputusan.tutup} sx={{ mb: 5 }}>
            {keputusan.pesan.teks}
          </AlertOtomatis>
        )}
        <PerizinanPegawaiEditForm
          perizinanData={perizinanData}
          berkas={berkasLampiran}
          handleChange={handleChange}
          handleSubmit={handleSubmit}
          handleCancel={handleCancel}
          isLoading={isFetching || mutation.isPending}
          tombolNonaktif={keputusan.dijeda || keputusan.tersimpan(id)}
        />
      </ParentCard>
    </PageContainer>
  );
};

const PerizinanPegawaiEdit = () => {
  const { id } = useParams();
  // Isi diikat pada id: pesan, jeda, dan isian satu izin tidak terbawa ke izin lain.
  return <IsiPerizinanPegawaiEdit key={id} id={id} />;
};

export default PerizinanPegawaiEdit;
