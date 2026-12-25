// Membuat, menyalin (?salin=), atau mengubah tugas (?id=). Permintaan: baru = list-jadwal; salin = rincian asal dan
// list-jadwal; ubah draf = rincian, prefill, list-jadwal; ubah tugas terbit = rincian saja. Daftar TP diminta sekali per
// kelas pertama yang dipilih, daftar murid hanya bila perlu.
import { useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { useQuery } from '@tanstack/react-query';
import HalamanPenilaian, { Kosong, Memuat } from 'src/apps/guru-sekolah/penilaian-bersama/HalamanPenilaian';
import { GalatKp } from 'src/apps/kepala-sekolah/desain/Kartu';
import { buatApiPenilaian } from 'src/apps/guru-sekolah/penilaian-bersama/apiPenilaian';
import { ulangiMuat, uraiGalatNilai } from 'src/apps/guru-sekolah/penilaian-bersama/galatPenilaian';
import FormulirTugas from 'src/apps/guru-sekolah/tugas/FormulirTugas';
import KepalaTugas from 'src/apps/guru-sekolah/tugas/KepalaTugas';
import { ISIAN_TUGAS_AWAL, isianDari, kelasDariJadwal } from 'src/apps/guru-sekolah/tugas/aturanTugas';
import 'src/apps/guru-sekolah/tugas/tugas.css';
import { hariIniDiZona } from 'src/apps/agenda-akademik/aturanAgenda';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import axiosInstance from 'src/utils/axiosInstance';
import { RUTE_TUGAS, RUTE_TUGAS_RINCIAN } from 'src/theme/admin/rute';

// Isian dibentuk sekali dari data ini; muat ulang otomatis tidak boleh mengganti draf yang sedang diketik.
const SEKALI = { gcTime: 0, staleTime: Infinity, refetchOnWindowFocus: false, refetchOnReconnect: false, retry: ulangiMuat };
// Isian bawaan formulir baru menurut rancangan; KKTP boleh dikosongkan.
const AWAL_BARU = Object.freeze({ ...ISIAN_TUGAS_AWAL, kkm: '75' });
const JUDUL = { baru: 'Buat tugas', salin: 'Salin tugas', draf: 'Ubah tugas', terbit: 'Ubah tugas' };
const KETERANGAN = {
  baru: '',
  salin: 'Isian disalin dari tugas sebelumnya. Pilih kelas dan batas waktu yang baru.',
  draf: 'Draf belum terlihat oleh murid.',
  terbit: 'Tugas sudah terbit: judul, instruksi, batas waktu, dan nilai maksimal masih bisa diubah.',
};

const TugasFormPage = () => {
  const userId = useSelector((state) => state.user.userId);
  const zona = useSchoolTimezone();
  const hariIni = hariIniDiZona(zona);
  const navigate = useNavigate();
  const [alamat] = useSearchParams();
  const id = alamat.get('id');
  const asalId = id ? null : alamat.get('salin');
  const api = useMemo(() => buatApiPenilaian(axiosInstance), []);

  const rincian = useQuery({ queryKey: ['guru-tugas-form', userId, id, 'rincian'], queryFn: () => api.rincianTugas(id), enabled: Boolean(id), ...SEKALI });
  const status = rincian.data?.status;
  const prefill = useQuery({ queryKey: ['guru-tugas-form', userId, id, 'prefill'], queryFn: () => api.prefillTugas(id), enabled: status === 'DRAFT', ...SEKALI });
  const asal = useQuery({ queryKey: ['guru-tugas-form', userId, asalId, 'salin'], queryFn: () => api.rincianTugas(asalId), enabled: Boolean(asalId), ...SEKALI });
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
  const jenis = asalId ? 'salin' : mode;
  const judul = JUDUL[jenis];
  const sumberId = id ?? asalId;
  const kembali = sumberId ? `${RUTE_TUGAS_RINCIAN}?id=${encodeURIComponent(sumberId)}` : RUTE_TUGAS;
  const selesai = (tujuan, pesan) => navigate(
    tujuan ? `${RUTE_TUGAS_RINCIAN}?id=${encodeURIComponent(tujuan)}` : RUTE_TUGAS,
    { replace: true, state: pesan ? { pesan } : null },
  );

  // Muat ulang yang gagal tidak membongkar formulir: isian dan lampiran yang dipilih hanya ada di memori.
  const gagal = [rincian, prefill, asal, jadwal].find((q) => q.isError && !q.data);
  const semesterTerkunci = jadwal.data?.meta?.semester_aktif?.is_locked || rincian.data?.semester_terkunci;
  const dinilai = (rincian.data?.metrics?.submissions_graded ?? 0) > 0;

  let isi;
  if (gagal) {
    isi = <GalatKp judul="Tugas belum bisa dimuat" pesan={uraiGalatNilai(gagal.error).pesan} onUlang={() => gagal.refetch()} />;
  } else if ((id && !rincian.data) || (asalId && !asal.data) || (mode === 'draf' && !prefill.data) || (mode !== 'terbit' && !jadwal.data)) {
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
    let awal = AWAL_BARU;
    if (mode !== 'baru') awal = isianDari(sumber, zona);
    // Salinan: kelas, murid, dan tanggal dipilih ulang; lampiran tidak ikut.
    else if (asalId) awal = { ...isianDari(asal.data, zona), offeringIds: [], murid: [], tenggat: '', batasTerlambat: '' };
    isi = (
      <FormulirTugas
        key={id ?? (asalId ? `salin-${asalId}` : 'baru')} api={api} userId={userId} hariIni={hariIni} awal={awal} mode={mode}
        tugas={rincian.data ?? null} kelasList={kelasList} onSelesai={selesai} kembali={kembali}
        mapelAwal={asal.data?.jadwal?.mapel_id ? String(asal.data.jadwal.mapel_id) : ''}
        lampiranAsal={Boolean(asal.data?.lampiran?.length)}
      />
    );
  }

  return (
    <HalamanPenilaian judul={judul} keterangan="Tugas untuk murid">
      <div className="tgx">
        <KepalaTugas
          judul={judul} sub={rincian.data || mode === 'baru' ? KETERANGAN[jenis] : ''}
          kembali={{ ke: kembali, teks: sumberId ? 'Rincian tugas' : 'Daftar tugas' }}
        />
        {isi}
      </div>
    </HalamanPenilaian>
  );
};

export default TugasFormPage;
