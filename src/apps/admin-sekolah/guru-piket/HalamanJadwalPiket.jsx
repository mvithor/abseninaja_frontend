// "Guru piket": daftar jadwal piket, tambah, dan cabut.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { useSelector } from 'react-redux';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import SemesterKosong from 'src/components/semester-kosong/SemesterKosong';
import axiosInstance from '../../../utils/axiosInstance.js';
import Bingkai from '../../../components/ui/Bingkai.jsx';
import Ikon from '../../../components/ui/Ikon.jsx';
import KepalaHalaman from '../../../components/ui/KepalaHalaman.jsx';
import { KeadaanGagal, KeadaanKosong, KeadaanMuat } from '../../../components/ui/Keadaan.jsx';
import { useSchoolTimezone } from '../../../hooks/useSchoolTimezone.js';
import { adalahTanpaSemesterAktif } from '../../../utils/semesterKosong.js';
import { hariIniSekolah } from '../../../utils/waktuSekolah.js';
import { useLayar } from '../../../portals/konteksLayar.js';
import { TombolTambah } from '../data-sekolah/bagian.jsx';
import '../data-sekolah/dataSekolah.css';
import { DataUsang } from '../dasbor/umum/Kartu.jsx';
import { PenyediaToast } from '../dasbor/umum/Toast.jsx';
import { useToast } from '../dasbor/umum/konteksToast.js';
import { cabutPiket, kunciPiket, opsiPiket, pesanMuat } from './api.js';
import { berhalanganHariIni, hariSekolah, teksJadwalPiket } from './aturan.js';
import DialogKirim from './DialogKirim.jsx';
import DialogTambahPiket from './DialogTambahPiket.jsx';
import PapanPiket from './PapanPiket.jsx';
import useKirim from './useKirim.js';
import './guruPiket.css';

const DialogCabut = ({ sasaran, userId, onTutup, onBerhasil }) => {
  const queryClient = useQueryClient();
  const kirim = useKirim({
    kirim: (id) => cabutPiket(axiosInstance, id),
    muatUlang: () => queryClient.invalidateQueries({ queryKey: kunciPiket(userId) }),
    berhasil: onBerhasil,
  });
  return (
    <DialogKirim
      judul="Cabut jadwal piket?"
      keterangan={`Jadwal piket ${sasaran.nama || '-'} (${teksJadwalPiket(sasaran)}) akan dihapus.`}
      tombol="Ya, cabut"
      kirim={kirim}
      onKirim={() => kirim.kirim(sasaran.id)}
      onTutup={onTutup}
    />
  );
};
DialogCabut.propTypes = {
  sasaran: PropTypes.object.isRequired, userId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  onTutup: PropTypes.func.isRequired, onBerhasil: PropTypes.func.isRequired,
};

// Hari sekolah mengikuti Jam Pelajaran; dibaca sekali per halaman.
const opsiHari = (klien, userId, sekolahId) => ({
  queryKey: ['hari', userId, sekolahId],
  queryFn: async () => (await klien.get('/api/v1/admin-sekolah/hari')).data?.data ?? [],
  select: hariSekolah,
  staleTime: 5 * 60_000,
});

const IsiHalaman = () => {
  const userId = useSelector((state) => state.user?.userId);
  const sekolahId = useSelector((state) => state.user?.sekolahId);
  const hariIni = hariIniSekolah(useSchoolTimezone());
  const toast = useToast();
  const layar = useLayar('guru-piket');
  // Isian awal dialog tambah: `null` berarti tertutup.
  const [tambah, setTambah] = useState(null);
  const [sasaran, setSasaran] = useState(null);
  const kueri = useQuery(opsiPiket(axiosInstance, userId));
  const sekolah = useQuery(opsiHari(axiosInstance, userId, sekolahId)).data ?? null;
  const { data, error, refetch } = kueri;
  const izin = data ? berhalanganHariIni(data, hariIni) : null;
  const tombolTambah = <TombolTambah label="Tambah jadwal piket" onClick={() => setTambah({})} />;

  let isi;
  if (data) {
    isi = (
      <>
        {error && <DataUsang onUlang={() => refetch()} />}
        {izin && (
          <div className="gp-bn" role="note">
            <Ikon nama="ssoff" s={18} />
            <span>
              <b>{izin.nama.length === 1 ? `${izin.nama[0]} berhalangan hari ini.` : `${izin.nama.length} guru piket berhalangan hari ini.`}</b>
              {izin.sisa ? ` Piket hari ini tinggal ${izin.sisa} orang.` : ' Tidak ada guru piket lain hari ini.'}
            </span>
            <button type="button" aria-haspopup="dialog" onClick={() => setTambah({ jenis: 'tanggal', tanggal: hariIni })}>
              Tambah piket untuk hari ini
            </button>
          </div>
        )}
        {data.length ? (
          <PapanPiket daftar={data} sekolah={sekolah} hariIni={hariIni} onTambah={setTambah} onCabut={setSasaran} />
        ) : (
          <section className="kt">
            <KeadaanKosong ikon="sspk" judul="Belum ada jadwal piket" teks="Tambahkan guru piket per hari atau per tanggal.">
              {tombolTambah}
            </KeadaanKosong>
          </section>
        )}
      </>
    );
  } else if (adalahTanpaSemesterAktif(error)) isi = <SemesterKosong peran={layar.waka ? 'guru' : 'admin'} ringkas />;
  else if (error) isi = <KeadaanGagal judul="Jadwal piket gagal dimuat" pesan={pesanMuat(error)} onUlang={() => refetch()} />;
  else isi = <KeadaanMuat teks="Memuat jadwal piket" />;

  return (
    <Bingkai kelas="ds gp">
      <div className="ds-badan">
        <KepalaHalaman judul="Guru Piket" sub={['Guru yang bertugas piket, setiap minggu atau pada satu tanggal']}>
          {tombolTambah}
        </KepalaHalaman>
        {isi}
      </div>

      {tambah && (
        <DialogTambahPiket
          awal={tambah}
          daftar={data ?? []}
          sekolah={sekolah}
          onTutup={() => setTambah(null)}
          onBerhasil={(nama) => {
            setTambah(null);
            toast({ judul: 'Jadwal piket ditambahkan', teks: nama });
          }}
        />
      )}
      {sasaran && (
        <DialogCabut
          sasaran={sasaran}
          userId={userId}
          onTutup={() => setSasaran(null)}
          onBerhasil={() => {
            toast({ judul: 'Jadwal piket dicabut', teks: sasaran.nama || '' });
            setSasaran(null);
          }}
        />
      )}
    </Bingkai>
  );
};

const HalamanJadwalPiket = () => (
  <PenyediaToast>
    <IsiHalaman />
  </PenyediaToast>
);

export default HalamanJadwalPiket;
