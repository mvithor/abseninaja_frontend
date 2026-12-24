// Membuat atau mengubah tugas (?id=). Permintaan: baru = list-jadwal; ubah draf = rincian, prefill, list-jadwal; ubah
// tugas terbit = rincian saja. Daftar TP diminta sekali per kelas pertama yang dipilih, daftar murid hanya bila perlu.
import { useMemo } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { useQuery } from '@tanstack/react-query';
import HalamanPenilaian, { Kepala, Kosong, Memuat } from 'src/apps/guru-sekolah/penilaian-bersama/HalamanPenilaian';
import { GalatKp } from 'src/apps/kepala-sekolah/desain/Kartu';
import { buatApiPenilaian } from 'src/apps/guru-sekolah/penilaian-bersama/apiPenilaian';
import { ulangiMuat, uraiGalatNilai } from 'src/apps/guru-sekolah/penilaian-bersama/galatPenilaian';
import FormulirTugas from 'src/apps/guru-sekolah/tugas/FormulirTugas';
import { ISIAN_TUGAS_AWAL, isianDari, kelasDariJadwal } from 'src/apps/guru-sekolah/tugas/aturanTugas';
import 'src/apps/guru-sekolah/tugas/tugas.css';
import { hariIniDiZona } from 'src/apps/agenda-akademik/aturanAgenda';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import axiosInstance from 'src/utils/axiosInstance';
import { RUTE_TUGAS, RUTE_TUGAS_RINCIAN } from 'src/theme/admin/rute';

// Isian dibentuk sekali dari data ini; muat ulang otomatis tidak boleh mengganti draf yang sedang diketik.
const SEKALI = { gcTime: 0, staleTime: Infinity, refetchOnWindowFocus: false, refetchOnReconnect: false, retry: ulangiMuat };

const TugasFormPage = () => {
  const userId = useSelector((state) => state.user.userId);
  const zona = useSchoolTimezone();
  const hariIni = hariIniDiZona(zona);
  const navigate = useNavigate();
  const id = useSearchParams()[0].get('id');
  const api = useMemo(() => buatApiPenilaian(axiosInstance), []);

  const rincian = useQuery({ queryKey: ['guru-tugas-form', userId, id, 'rincian'], queryFn: () => api.rincianTugas(id), enabled: Boolean(id), ...SEKALI });
  const status = rincian.data?.status;
  const prefill = useQuery({ queryKey: ['guru-tugas-form', userId, id, 'prefill'], queryFn: () => api.prefillTugas(id), enabled: status === 'DRAFT', ...SEKALI });
  const jadwal = useQuery({
    queryKey: ['guru-tugas-jadwal', userId],
    queryFn: () => api.listJadwal(),
    enabled: !id || status === 'DRAFT',
    retry: ulangiMuat,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const kelasList = useMemo(() => kelasDariJadwal(jadwal.data?.data?.groups), [jadwal.data]);

  const mode = !id ? 'baru' : status === 'DRAFT' ? 'draf' : 'terbit';
  const judul = mode === 'baru' ? 'Buat tugas' : mode === 'draf' ? 'Ubah draf' : 'Ubah tugas';
  const kembali = id ? `${RUTE_TUGAS_RINCIAN}?id=${encodeURIComponent(id)}` : RUTE_TUGAS;
  const selesai = (tujuan, pesan) => navigate(
    tujuan ? `${RUTE_TUGAS_RINCIAN}?id=${encodeURIComponent(tujuan)}` : RUTE_TUGAS,
    { replace: true, state: pesan ? { pesan } : null },
  );

  // Muat ulang yang gagal tidak membongkar formulir: isian dan lampiran yang dipilih hanya ada di memori.
  const gagal = [rincian, prefill, jadwal].find((q) => q.isError && !q.data);
  const semesterTerkunci = jadwal.data?.meta?.semester_aktif?.is_locked || rincian.data?.semester_terkunci;
  const dinilai = (rincian.data?.metrics?.submissions_graded ?? 0) > 0;

  let isi;
  if (gagal) {
    isi = <GalatKp judul="Tugas belum bisa dimuat" pesan={uraiGalatNilai(gagal.error).pesan} onUlang={() => gagal.refetch()} />;
  } else if ((id && !rincian.data) || (mode === 'draf' && !prefill.data) || (mode !== 'terbit' && !jadwal.data)) {
    isi = <Memuat tinggi={[240, 200]} />;
  } else if (semesterTerkunci) {
    isi = <Kosong judul="Semester terkunci" pesan="Tugas tidak dapat dibuat atau diubah pada semester yang sudah dikunci." />;
  } else if (status === 'ARCHIVED') {
    isi = <Kosong judul="Tugas diarsipkan" pesan="Tugas yang diarsipkan tidak dapat diubah." />;
  } else if (mode === 'terbit' && dinilai) {
    isi = <Kosong judul="Tugas sudah dinilai" pesan="Sesudah ada nilai, isi tugas tidak dapat diubah." />;
  } else if (mode === 'baru' && kelasList.length === 0) {
    isi = <Kosong judul="Belum ada kelas" pesan="Belum ada jadwal mengajar pada semester aktif, jadi tugas belum bisa dibuat." />;
  } else {
    let sumber = rincian.data;
    if (mode === 'draf') {
      sumber = { ...prefill.data, offering_id: prefill.data.offering_id ?? rincian.data.offering_id };
      // `prefill` menghitung tanggal menurut WIB; `due_at` dari rincian dibaca menurut zona sekolah, sama dengan rincian.
      if (rincian.data.due_at) Object.assign(sumber, { due_date: null, due_at: rincian.data.due_at });
      if (rincian.data.late_until) Object.assign(sumber, { late_until_date: null, late_until: rincian.data.late_until });
    }
    const awal = mode === 'baru' ? ISIAN_TUGAS_AWAL : isianDari(sumber, zona);
    isi = (
      <FormulirTugas
        key={id ?? 'baru'} api={api} userId={userId} hariIni={hariIni} awal={awal} mode={mode} tugas={rincian.data ?? null}
        kelasList={kelasList} onSelesai={selesai}
      />
    );
  }

  return (
    <HalamanPenilaian judul={judul} keterangan="Tugas untuk murid">
      <Kepala
        judul={judul}
        sub={mode === 'terbit' && rincian.data ? ['Tugas terbit: judul, instruksi, batas waktu, dan nilai maksimal yang masih bisa diubah.'] : []}
        // Tautan, bukan navigate: penahan pergi menangkapnya bila ada isian yang belum dikirim.
        aksi={<Link className="btn-s" to={kembali}>Kembali</Link>}
      />
      {isi}
    </HalamanPenilaian>
  );
};

export default TugasFormPage;
