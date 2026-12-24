// Menu Penilaian: tugas yang siap dinilai, dan penilaian langsung (praktik, tes lisan, tes tertulis, PTS, PAS). Tab dan
// jenis disimpan di alamat, sehingga kembali dari layar isi nilai tidak mengulang pilihan.
import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import HalamanPenilaian, { Kepala } from 'src/apps/guru-sekolah/penilaian-bersama/HalamanPenilaian';
import { buatApiPenilaian } from 'src/apps/guru-sekolah/penilaian-bersama/apiPenilaian';
import { ulangiMuat } from 'src/apps/guru-sekolah/penilaian-bersama/galatPenilaian';
import { bacaSaringanJenis, satuPerKelas } from 'src/apps/guru-sekolah/penilaian/aturanSesi';
import DaftarSesi from 'src/apps/guru-sekolah/penilaian/DaftarSesi';
import DaftarTugasSiap from 'src/apps/guru-sekolah/penilaian/DaftarTugasSiap';
import { DialogHapusSesi, DialogUbahSesi } from 'src/apps/guru-sekolah/penilaian/DialogSesi';
import FormSesi from 'src/apps/guru-sekolah/penilaian/FormSesi';
import 'src/apps/guru-sekolah/penilaian/penilaianGuru.css';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import { AKAR_GURU, RUTE_PENILAIAN_ISI } from 'src/theme/admin/rute';
import axiosInstance from 'src/utils/axiosInstance';
import { rekamSesi } from 'src/utils/cacheSesi';
import { hariIniSekolah } from 'src/utils/waktuSekolah';

const PenilaianPage = () => {
  const userId = useSelector((state) => state.user.userId);
  const zona = useSchoolTimezone();
  const hariIni = hariIniSekolah(zona);
  const navigate = useNavigate();
  const klien = useQueryClient();
  const api = useMemo(() => buatApiPenilaian(axiosInstance), []);
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'langsung' ? 'langsung' : 'tugas';
  const saringan = bacaSaringanJenis(params.get('jenis'));
  const [dialog, setDialog] = useState(null);

  const semester = useQuery({
    queryKey: ['guru-penilaian-semester', userId],
    queryFn: () => api.semesterAktif({ sesiMasihSama: rekamSesi() }),
    retry: ulangiMuat,
  });
  const terkunci = semester.data?.is_locked === true;
  // Selama status semester belum terbaca, tombol tulis ditahan.
  const tahanTulis = terkunci || Boolean(semester.isLoading);

  const ubahParams = (baru) => setParams(baru, { replace: true });
  const tutup = () => {
    // Hasil yang belum pasti mungkin sudah tersimpan: daftar dibaca ulang.
    klien.invalidateQueries({ queryKey: ['guru-penilaian-sesi', userId] });
    setDialog(null);
  };
  const buat = (awal) => setDialog({ jenis: 'buat', awal });

  return (
    <HalamanPenilaian judul="Penilaian" keterangan="Menilai tugas, praktik, tes, PTS, dan PAS">
      <Kepala
        judul="Penilaian"
        aksi={(
          <>
            <button type="button" className="btn-s" onClick={() => navigate(AKAR_GURU)}>Kembali</button>
            {tab === 'langsung' && !tahanTulis && (
              <button type="button" className="btn-p" onClick={() => buat({ jenis: saringan === 'HARIAN' ? 'PRAKTIK' : saringan })}>
                Buat penilaian
              </button>
            )}
          </>
        )}
      />
      {terkunci && <div className="gp-note mute" role="status"><p>Semester ini sudah dikunci. Penilaian hanya bisa dibaca.</p></div>}
      <div className="kx-seg pn-tab" role="group" aria-label="Sumber penilaian">
        <button type="button" aria-pressed={tab === 'tugas'} onClick={() => ubahParams({})}>Tugas siap dinilai</button>
        <button type="button" aria-pressed={tab === 'langsung'} onClick={() => ubahParams({ tab: 'langsung', jenis: saringan })}>Penilaian langsung</button>
      </div>
      {tab === 'tugas' ? <DaftarTugasSiap api={api} userId={userId} zona={zona} /> : (
        <DaftarSesi
          // Dipasang ulang saat berganti antara daftar per sesi dan per kelas: bentuk barisnya berbeda.
          key={satuPerKelas(saringan) ? saringan : 'sesi'}
          api={api} userId={userId} zona={zona} saringan={saringan} terkunci={tahanTulis}
          onSaringan={(jenis) => ubahParams({ tab: 'langsung', jenis })}
          onBuat={buat}
          onUbah={(sesi) => setDialog({ jenis: 'ubah', sesi })}
          onHapus={(sesi) => setDialog({ jenis: 'hapus', sesi })}
        />
      )}
      {dialog?.jenis === 'buat' && (
        <FormSesi
          api={api} userId={userId} awal={dialog.awal} hariIni={hariIni} onTutup={tutup}
          onSelesai={(id, pesan) => {
            klien.invalidateQueries({ queryKey: ['guru-penilaian-sesi', userId] });
            navigate(`${RUTE_PENILAIAN_ISI}?id=${encodeURIComponent(id)}`, { state: { pesan } });
          }}
        />
      )}
      {dialog?.jenis === 'ubah' && <DialogUbahSesi api={api} sesi={dialog.sesi} hariIni={hariIni} onTutup={() => setDialog(null)} onSelesai={tutup} />}
      {dialog?.jenis === 'hapus' && <DialogHapusSesi api={api} sesi={dialog.sesi} onTutup={tutup} onSelesai={tutup} />}
    </HalamanPenilaian>
  );
};

export default PenilaianPage;
