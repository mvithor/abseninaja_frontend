// Membuat penilaian baru: `?jenis=` dan `?kelas=` (offering) memilih lebih dulu, mis. dari tombol "Buat" di tab Mid.
import { useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import HalamanPenilaian, { Kepala } from 'src/apps/guru-sekolah/penilaian-bersama/HalamanPenilaian';
import { buatApiPenilaian } from 'src/apps/guru-sekolah/penilaian-bersama/apiPenilaian';
import { ulangiMuat } from 'src/apps/guru-sekolah/penilaian-bersama/galatPenilaian';
import { asalIsi } from 'src/apps/guru-sekolah/penilaian/aturanDaftar';
import { LABEL_JENIS } from 'src/apps/guru-sekolah/penilaian/aturanSesi';
import { TombolKembali } from 'src/apps/guru-sekolah/penilaian/Bagian';
import FormSesi from 'src/apps/guru-sekolah/penilaian/FormSesi';
import 'src/apps/guru-sekolah/penilaian/penilaianGuru.css';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import { RUTE_PENILAIAN_ISI } from 'src/theme/admin/rute';
import axiosInstance from 'src/utils/axiosInstance';
import { rekamSesi } from 'src/utils/cacheSesi';
import { hariIniSekolah } from 'src/utils/waktuSekolah';

const PenilaianBuatPage = () => {
  const userId = useSelector((state) => state.user.userId);
  const zona = useSchoolTimezone();
  const navigate = useNavigate();
  const klien = useQueryClient();
  const [params] = useSearchParams();
  const api = useMemo(() => buatApiPenilaian(axiosInstance), []);
  const jenis = Object.hasOwn(LABEL_JENIS, params.get('jenis') ?? '') ? params.get('jenis') : 'PRAKTIK';
  const awal = { jenis, offeringId: params.get('kelas') ?? '' };

  const semester = useQuery({
    queryKey: ['guru-penilaian-semester', userId],
    queryFn: () => api.semesterAktif({ sesiMasihSama: rekamSesi() }),
    retry: ulangiMuat,
  });
  const terkunci = semester.data?.is_locked === true;
  const asal = asalIsi({ jenis });

  const buka = (id, state) => {
    klien.removeQueries({ queryKey: ['guru-penilaian-sesi', userId] });
    navigate(`${RUTE_PENILAIAN_ISI}?id=${encodeURIComponent(id)}`, { replace: true, state });
  };
  const batal = () => {
    // Hasil yang belum pasti mungkin sudah tersimpan: daftar dibaca ulang.
    klien.removeQueries({ queryKey: ['guru-penilaian-sesi', userId] });
    navigate(asal);
  };

  return (
    <HalamanPenilaian judul="Buat penilaian" keterangan="Membuat penilaian praktik, tes, mid, atau ujian semester">
      <div className="pnl-layar">
        <TombolKembali onClick={batal} />
        <Kepala judul="Buat penilaian" sub={['Nilai diisi sesudah penilaian dibuat.']} />
        {terkunci ? (
          <div className="gp-note mute" role="status"><p>Semester sudah dikunci: nilai hanya bisa dibaca.</p></div>
        ) : (
          <FormSesi
            key={`${awal.jenis}|${awal.offeringId}`} api={api} userId={userId} awal={awal} hariIni={hariIniSekolah(zona)}
            onSelesai={(id, pesan) => buka(id, { pesan })} onBuka={(id) => buka(id)} onTutup={batal}
          />
        )}
      </div>
    </HalamanPenilaian>
  );
};

export default PenilaianBuatPage;
