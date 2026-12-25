// Menu Penilaian: tiga tab (praktik dan tes, Mid dan Ujian Semester, dari tugas). Tab disimpan di alamat, sehingga
// kembali dari lembar nilai tidak mengulang pilihan.
import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { IconPlus } from '@tabler/icons-react';
import HalamanPenilaian, { Kepala } from 'src/apps/guru-sekolah/penilaian-bersama/HalamanPenilaian';
import { buatApiPenilaian } from 'src/apps/guru-sekolah/penilaian-bersama/apiPenilaian';
import { ulangiMuat } from 'src/apps/guru-sekolah/penilaian-bersama/galatPenilaian';
import { bacaTab, gabungMid, subJudul, TAB } from 'src/apps/guru-sekolah/penilaian/aturanDaftar';
import { IsiDaftar } from 'src/apps/guru-sekolah/penilaian/Bagian';
import DaftarMid from 'src/apps/guru-sekolah/penilaian/DaftarMid';
import DaftarSesi from 'src/apps/guru-sekolah/penilaian/DaftarSesi';
import DaftarTugasSiap from 'src/apps/guru-sekolah/penilaian/DaftarTugasSiap';
import FormSesi from 'src/apps/guru-sekolah/penilaian/FormSesi';
import useDaftarPenilaian from 'src/apps/guru-sekolah/penilaian/useDaftarPenilaian';
import 'src/apps/guru-sekolah/penilaian/penilaianGuru.css';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import { RUTE_PENILAIAN_ISI } from 'src/theme/admin/rute';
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
  const tab = bacaTab(params);
  const [offeringId, setOfferingId] = useState('');
  const [awalBuat, setAwalBuat] = useState(null);

  const semester = useQuery({
    queryKey: ['guru-penilaian-semester', userId],
    queryFn: () => api.semesterAktif({ sesiMasihSama: rekamSesi() }),
    retry: ulangiMuat,
  });
  const terkunci = semester.data?.is_locked === true;
  // Selama status semester belum terbaca, tombol tulis ditahan.
  const tahanTulis = terkunci || Boolean(semester.isLoading);

  const { harian, pts, pas, tugas } = useDaftarPenilaian(api, userId);
  const kelas = gabungMid(pts.data?.data, pas.data?.data);
  const jumlahMid = kelas.reduce((n, k) => n + Number(Boolean(k.PTS?.penilaian_id)) + Number(Boolean(k.PAS?.penilaian_id)), 0);

  const bukaNilai = (id) => navigate(`${RUTE_PENILAIAN_ISI}?id=${encodeURIComponent(id)}`);
  const bukaTugas = (id) => navigate(`${RUTE_PENILAIAN_ISI}?tugas=${encodeURIComponent(id)}`);
  const buat = (awal) => setAwalBuat({ jenis: 'PRAKTIK', ...awal });
  const tutupBuat = () => {
    // Hasil yang belum pasti mungkin sudah tersimpan: daftar dibaca ulang.
    klien.invalidateQueries({ queryKey: ['guru-penilaian-sesi', userId] });
    setAwalBuat(null);
  };

  const tombolBuat = tahanTulis ? null : (
    <button type="button" className="btn-p pn-buat" onClick={() => buat()}>
      <IconPlus size={18} stroke={1.8} aria-hidden="true" />
      Buat penilaian
    </button>
  );
  const daftarTab = [
    [TAB.HARIAN, 'Praktik dan tes', harian.data?.total],
    [TAB.MID, 'Mid dan Ujian Semester', pts.data && pas.data ? jumlahMid : undefined],
    [TAB.TUGAS, 'Dari tugas', tugas.data?.total],
  ];

  return (
    <HalamanPenilaian judul="Penilaian" keterangan="Menilai praktik, tes, mid dan ujian semester, serta tugas">
      <div className="pnx">
        <Kepala judul="Penilaian" sub={[subJudul(semester.data)]} aksi={tombolBuat} />
        {terkunci && <div className="gp-note mute" role="status"><p>Semester sudah dikunci: nilai hanya bisa dibaca.</p></div>}
        <div className="kx-seg pn-tab" role="group" aria-label="Kelompok penilaian">
          {daftarTab.map(([kunci, label, jumlah]) => (
            <button key={kunci} type="button" aria-pressed={tab === kunci} onClick={() => setParams(kunci === TAB.HARIAN ? {} : { tab: kunci }, { replace: true })}>
              {label}
              {jumlah !== undefined && <em>{jumlah}</em>}
            </button>
          ))}
        </div>
        {tab === TAB.HARIAN && (
          // Daftar PTS dan PAS memberi pilihan kelas; kegagalannya tidak menutup daftar praktik dan tes.
          <IsiDaftar kueri={[harian]} judulGagal="Daftar penilaian belum bisa dimuat">
            {() => (
              <DaftarSesi
                daftar={harian.data.data} kelas={kelas} offeringId={offeringId} onKelas={setOfferingId} zona={zona}
                terkunci={tahanTulis} onBuka={bukaNilai} tombolBuat={tombolBuat}
              />
            )}
          </IsiDaftar>
        )}
        {tab === TAB.MID && (
          <IsiDaftar kueri={[pts, pas]} judulGagal="Daftar penilaian belum bisa dimuat">
            {() => <DaftarMid kelas={kelas} offeringId={offeringId} onKelas={setOfferingId} terkunci={tahanTulis} onBuka={bukaNilai} onBuat={buat} />}
          </IsiDaftar>
        )}
        {tab === TAB.TUGAS && (
          <IsiDaftar kueri={[tugas]} judulGagal="Daftar tugas belum bisa dimuat">
            {() => <DaftarTugasSiap daftar={tugas.data.data} total={tugas.data.total} zona={zona} onBuka={bukaTugas} />}
          </IsiDaftar>
        )}
      </div>
      {awalBuat && (
        <FormSesi
          api={api} userId={userId} awal={awalBuat} hariIni={hariIni} onTutup={tutupBuat}
          onSelesai={(id, pesan) => {
            klien.invalidateQueries({ queryKey: ['guru-penilaian-sesi', userId] });
            navigate(`${RUTE_PENILAIAN_ISI}?id=${encodeURIComponent(id)}`, { state: { pesan } });
          }}
        />
      )}
    </HalamanPenilaian>
  );
};

export default PenilaianPage;
