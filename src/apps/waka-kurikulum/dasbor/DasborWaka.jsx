// Isi dasbor Waka Kurikulum (antrean kerja): sapaan dan semester, progres per jenis, pekerjaan yang menunggu, tenggat
// terdekat, kelengkapan, dan guru yang belum lengkap. Dirender di dalam HalamanWaka (memakai toast halaman).
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { labelSemester, useSemesterTerpilih } from 'src/components/perangkat-ajar/useSemesterTerpilih';
import { isIdAngka, pesanGalat, WAKA_API } from 'src/components/perangkat-ajar/perangkatAjarConfig';
import GuruBelumLengkapCard from 'src/components/dashboard-waka-kurikulum/GuruBelumLengkapCard';
import { salam } from 'src/components/glass/gayaDasbor';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import { bukaTabValidasi, useDengarValidasi } from '../validasi/kanalValidasi.js';
import DialogSetujui from '../perangkat-ajar/PermintaanBukaKunci/DialogSetujui.jsx';
import DialogTolak from '../perangkat-ajar/PermintaanBukaKunci/DialogTolak.jsx';
import { useToast } from '../../admin-sekolah/dasbor/umum/konteksToast.js';
import KepalaHalaman from '../tampilan/KepalaHalaman.jsx';
import PemilihSemesterWaka from '../tampilan/PemilihSemesterWaka.jsx';
import {
  BannerArsip, KartuTanpaPenugasan, KeadaanGagal, KeadaanKosong, Rangka,
} from '../tampilan/Keadaan.jsx';
import {
  URL_WAKA, jenisBawaan, susunJenis, tanggalPanjang, urlDaftarGuru, waktuDiperbarui,
} from './aturanDasborWaka.js';
import useDasborWaka from './useDasborWaka.js';
import { useIngatkan } from '../pengingat/useIngatkan.js';
import KartuProgres from './KartuProgres.jsx';
import KartuKerja from './KartuKerja.jsx';
import { KartuKelengkapan, KartuTenggat } from './KartuSamping.jsx';
import './dasbor.css';

const Memuat = () => (
  <>
    <div className="kt wskl" aria-hidden="true"><Rangka tinggi={22} lebar="30%" /><Rangka tinggi={96} /></div>
    <div className="wg2" aria-hidden="true">
      <div className="kt wskl"><Rangka tinggi={22} lebar="40%" /><Rangka /><Rangka /><Rangka /></div>
      <div className="kt wskl"><Rangka tinggi={22} lebar="50%" /><Rangka tinggi={128} lebar={128} /><Rangka tinggi={16} lebar="70%" /></div>
    </div>
    <span className="vh" role="status">Memuat ringkasan perangkat ajar</span>
  </>
);

const DasborWaka = () => {
  const user = useSelector((state) => state.user);
  const navigate = useNavigate();
  const zona = useSchoolTimezone();
  const toast = useToast();
  const {
    options, semesterId, semesterTerpilih, setSemesterId, isArsip,
    isLoading: memuatSemester, isError: galatSemester, luring: semesterLuring, refetch: ulangSemester,
  } = useSemesterTerpilih(WAKA_API);
  const [tab, setTab] = useState('M');
  const [jenisDipilih, setJenisDipilih] = useState('');
  const [keputusan, setKeputusan] = useState(null);
  const {
    ringkasan, tenggat, kunci, antrean, guruLewat, guruRevisi,
  } = useDasborWaka({ semesterId, tab });

  useDengarValidasi((pesan) => pesan && toast({ judul: pesan }));
  const pengingat = useIngatkan(semesterId);

  const data = ringkasan.data;
  const semester = semesterTerpilih ? labelSemester(semesterTerpilih) : '';
  const daftar = susunJenis({ perJenis: data?.per_jenis, deadline: tenggat.data, zona });
  const diperbarui = waktuDiperbarui(ringkasan.dataUpdatedAt, zona);

  const bukaDaftar = (status) => navigate(urlDaftarGuru({ semesterId, status }));
  const bukaJenis = (jenis) => navigate(urlDaftarGuru({ semesterId, jenis }));
  const bukaLain = (jalur) => navigate(`${URL_WAKA}/${jalur}${semesterId ? `?semester=${semesterId}` : ''}`);

  const bukaGuru = (guruId) => {
    if (isIdAngka(guruId)) {
      navigate(`${URL_WAKA}/perangkat-ajar/guru/${guruId}${semesterId ? `?semester=${semesterId}` : ''}`);
    }
  };

  // Validasi dibuka di tab baru (pratinjau PDF besar). Pada semester arsip server menolak validasi: cukup detail guru.
  const periksa = (butir) => {
    if (isArsip || !isIdAngka(butir.guru?.id)) bukaGuru(butir.guru?.id);
    else bukaTabValidasi(butir.guru.id, butir.dokumen_id, semesterId);
  };

  const tutup = () => setKeputusan(null);
  const selesai = (pesan, teks) => { tutup(); toast({ judul: pesan, teks }); };
  const ditutup = (pesan) => { tutup(); toast({ judul: pesan, jenis: 'galat' }); };

  const badan = () => {
    if (galatSemester || semesterLuring) {
      return <KeadaanGagal judul="Daftar semester belum bisa dimuat" onUlang={() => ulangSemester()} />;
    }
    if (ringkasan.isError) {
      return (
        <KeadaanGagal
          judul="Ringkasan perangkat ajar belum bisa dimuat"
          pesan={ringkasan.error?.response ? pesanGalat(ringkasan.error, 'Ringkasan perangkat ajar gagal dimuat.') : undefined}
          onUlang={() => ringkasan.refetch()}
        />
      );
    }
    if (!memuatSemester && !semesterId) {
      return <section className="kt"><KeadaanKosong ikon="cal" judul="Belum ada semester ajaran" /></section>;
    }
    if (!data) {
      return ringkasan.fetchStatus === 'paused'
        ? <KeadaanGagal judul="Ringkasan perangkat ajar belum bisa dimuat" onUlang={() => ringkasan.refetch()} />
        : <Memuat />;
    }
    if (!data.ringkasan?.total && data.total_guru === 0) return <KartuTanpaPenugasan />;
    return (
      <div className="wkol">
        <KartuProgres
          ringkasan={data.ringkasan}
          daftar={daftar}
          dipilih={jenisDipilih || jenisBawaan(daftar)}
          onPilih={setJenisDipilih}
          arsip={isArsip}
          semester={semester}
          diperbarui={diperbarui}
          onBukaStatus={bukaDaftar}
          onBukaJenis={bukaJenis}
        />
        <div className="wg2">
          <div className="wkol">
            <KartuKerja
              tab={tab}
              onTab={setTab}
              ringkasan={data.ringkasan}
              daftar={daftar}
              antrean={antrean}
              kunci={kunci}
              guruLewat={guruLewat}
              guruRevisi={guruRevisi}
              arsip={isArsip}
              diperbarui={diperbarui}
              pengingat={pengingat}
              onPeriksa={periksa}
              onSetujui={(butir) => setKeputusan({ mode: 'setujui', butir })}
              onTolak={(butir) => setKeputusan({ mode: 'tolak', butir })}
              onGuru={bukaGuru}
              onBukaStatus={bukaDaftar}
              onBukaKunci={() => bukaLain('perangkat-ajar/permintaan-buka-kunci')}
            />
          </div>
          <div className="wkol wsamp">
            <KartuTenggat
              daftar={daftar}
              kueri={tenggat}
              arsip={isArsip}
              diperbarui={diperbarui}
              pengingat={pengingat}
              onSemua={() => bukaLain('deadline')}
            />
            <KartuKelengkapan data={data} diperbarui={diperbarui} onBukaStatus={bukaDaftar} />
            {/* Belum ada rancangannya: kartu lama dipertahankan. */}
            <GuruBelumLengkapCard
              guruList={data.guru_belum_lengkap || []}
              isLoading={false}
              onBuka={bukaGuru}
              onLihatSemua={() => bukaDaftar('belum_unggah')}
            />
          </div>
        </div>
      </div>
    );
  };

  return (
    <>
      <KepalaHalaman
        judul={`${salam(zona)}, ${user?.name || 'Waka Kurikulum'}`}
        sub={[tanggalPanjang(zona), `Perangkat ajar semester ${semester || 'aktif'}`]}
      >
        <PemilihSemesterWaka options={options} value={semesterId} onChange={setSemesterId} isLoading={memuatSemester} />
      </KepalaHalaman>

      {isArsip && <BannerArsip onBukaArsip={() => navigate(`${URL_WAKA}/arsip`)} />}

      {badan()}

      {keputusan?.mode === 'setujui' && (
        <DialogSetujui
          key={keputusan.butir.id}
          target={keputusan.butir}
          timezone={zona}
          onClose={tutup}
          onSelesai={selesai}
          onDitutup={ditutup}
        />
      )}
      {keputusan?.mode === 'tolak' && (
        <DialogTolak
          key={keputusan.butir.id}
          target={keputusan.butir}
          onClose={tutup}
          onSelesai={selesai}
          onDitutup={ditutup}
        />
      )}
    </>
  );
};

export default DasborWaka;
