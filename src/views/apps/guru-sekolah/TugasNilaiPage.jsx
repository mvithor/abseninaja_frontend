// Menilai satu murid dengan antrean (?tugas=, &siswa= bila dibuka dari rincian): murid yang mengumpulkan dan belum
// bernilai, kelas demi kelas. Permintaan: daftar tugas (dipakai bersama) lalu satu roster-pengumpulan per kelas yang
// sedang dinilai, dan satu simpan per murid.
import { useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { IconCheck } from '@tabler/icons-react';
import HalamanPenilaian, { Kosong, Memuat } from 'src/apps/guru-sekolah/penilaian-bersama/HalamanPenilaian';
import { buatApiPenilaian } from 'src/apps/guru-sekolah/penilaian-bersama/apiPenilaian';
import KepalaTugas from 'src/apps/guru-sekolah/tugas/KepalaTugas';
import LembarNilai from 'src/apps/guru-sekolah/tugas/LembarNilai';
import useSemuaTugas from 'src/apps/guru-sekolah/tugas/useSemuaTugas';
import { gabungTugas, grupDari, perluBaris } from 'src/apps/guru-sekolah/tugas/kelompokTugas';
import { antreanKelas, tugasBerikutnya, urutanKelas } from 'src/apps/guru-sekolah/tugas/antreanNilai';
import 'src/apps/guru-sekolah/tugas/tugas.css';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import axiosInstance from 'src/utils/axiosInstance';
import { RUTE_TUGAS, RUTE_TUGAS_NILAI, RUTE_TUGAS_RINCIAN } from 'src/theme/admin/rute';

const alamatRincian = (id) => `${RUTE_TUGAS_RINCIAN}?id=${encodeURIComponent(id)}`;

const Antrean = ({ api, userId, tugasId, siswaAwal = null, dari, asal = '' }) => {
  const zona = useSchoolTimezone();
  const navigate = useNavigate();
  const semua = useSemuaTugas(api, userId);
  const grup = useMemo(() => (semua.data ? gabungTugas(semua.data) : null), [semua.data]);
  const [urutan, setUrutan] = useState(null);
  const [antre, setAntre] = useState([]);
  const [dimuat, setDimuat] = useState(0);
  const [pos, setPos] = useState(0);
  const [dinilai, setDinilai] = useState([]); // yang disimpan di antrean ini
  const [dilewati, setDilewati] = useState([]); // yang dilewati dan belum bernilai
  const [info, setInfo] = useState('');
  const [judul, setJudul] = useState('Beri nilai');

  // Urutan kelas dibekukan sekali: hitungan daftar berubah sesudah tiap simpan. Daftar yang gagal dimuat tidak menahan
  // penilaian kelas yang dibuka.
  if (!urutan && (grup || semua.isError)) setUrutan(urutanKelas(grup && grupDari(grup, tugasId), tugasId));

  const kembali = asal === 'rinci'
    ? { ke: alamatRincian(tugasId), teks: 'Rincian tugas', state: { dari } }
    : { ke: dari, teks: 'Daftar tugas' };

  if (!urutan) return <><KepalaTugas judul={judul} kembali={kembali} /><Memuat tinggi={[320, 200]} /></>;

  const entri = antre[pos] ?? null;
  const kelas = entri?.t ?? urutan[dimuat];

  if (!kelas) {
    const n = dinilai.length;
    const lewat = dilewati.length;
    const lain = grup ? tugasBerikutnya(grup, tugasId) : null;
    const lanjutkan = () => {
      if (lain.mode === 'TEXT') navigate(alamatRincian(lain.id), { state: { dari, fokusNilai: true } });
      else navigate(`${RUTE_TUGAS_NILAI}?tugas=${encodeURIComponent(lain.id)}`, { replace: true, state: { dari } });
    };
    return (
      <>
        <KepalaTugas judul={judul} kembali={kembali} />
        <section className="kt tg-kosong">
          <span aria-hidden="true"><IconCheck size={26} stroke={2.2} /></span>
          <b>{n ? `${n} jawaban sudah dinilai` : 'Belum ada nilai yang disimpan'}</b>
          <p>
            {lewat ? `${lewat} dilewati dan masih menunggu. ` : ''}
            {lain ? `Berikutnya: ${lain.judul}, ${lain.perlu} menunggu.` : 'Tidak ada tugas lain yang menunggu dinilai.'}
          </p>
          <div className="tg-dua">
            <Link className="btn-s tg-tautbtn" to={RUTE_TUGAS}>Ke daftar tugas</Link>
            {lain && <button type="button" className="btn-p" onClick={lanjutkan}>Nilai tugas berikutnya</button>}
          </div>
        </section>
      </>
    );
  }

  // Perkiraan untuk kelas yang daftarnya belum diminta, menurut hitungan daftar tugas.
  const belum = urutan.slice(dimuat + (entri ? 0 : 1)).reduce((jumlah, id) => {
    const baris = semua.data?.find((t) => t.id === id);
    return jumlah + (baris ? perluBaris(baris) : 0);
  }, 0);

  return (
    <LembarNilai
      key={kelas} api={api} userId={userId} tugasId={kelas} siswaId={entri?.s ?? null}
      nomor={pos + 1} jumlah={antre.length + belum} info={info} kembali={kembali} zona={zona}
      onAntre={(murid, tugas) => {
        setJudul(tugas?.judul ?? 'Beri nilai');
        const ids = antreanKelas(murid, dimuat === 0 ? siswaAwal : null);
        // Aman dipanggil dua kali: satu kelas hanya diantrekan sekali.
        setAntre((a) => (a.some((x) => x.t === kelas) ? a : [...a, ...ids.map((s) => ({ t: kelas, s }))]));
        setDimuat(urutan.indexOf(kelas) + 1);
      }}
      onMaju={({ info: pesan = '', kunci, lewati = false }) => {
        setInfo(pesan);
        if (kunci && lewati) setDilewati((d) => (d.includes(kunci) || dinilai.includes(kunci) ? d : [...d, kunci]));
        if (kunci && !lewati) {
          setDinilai((d) => (d.includes(kunci) ? d : [...d, kunci]));
          setDilewati((d) => d.filter((x) => x !== kunci));
        }
        setPos((p) => p + 1);
        window.scrollTo?.(0, 0);
      }}
      onMundur={() => {
        setInfo('');
        setPos((p) => Math.max(0, p - 1));
        window.scrollTo?.(0, 0);
      }}
      onKertas={() => navigate(alamatRincian(kelas), { replace: true, state: { dari, fokusNilai: true } })}
    />
  );
};

Antrean.propTypes = {
  api: PropTypes.object.isRequired,
  userId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  tugasId: PropTypes.string.isRequired,
  siswaAwal: PropTypes.string,
  dari: PropTypes.string.isRequired,
  asal: PropTypes.string,
};

const TugasNilaiPage = () => {
  const userId = useSelector((state) => state.user.userId);
  const [alamat] = useSearchParams();
  const { state: kiriman } = useLocation();
  const tugasId = alamat.get('tugas');
  const siswa = alamat.get('siswa');
  const api = useMemo(() => buatApiPenilaian(axiosInstance), []);

  return (
    <HalamanPenilaian judul="Beri nilai" keterangan="Menilai tugas satu murid demi satu">
      <div className="tgx">
        {tugasId
          ? <Antrean key={`${tugasId}|${siswa ?? ''}`} api={api} userId={userId} tugasId={tugasId} siswaAwal={siswa} dari={kiriman?.dari ?? RUTE_TUGAS} asal={kiriman?.asal} />
          : <Kosong judul="Tugas tidak dipilih" pesan="Buka tugas dari daftar." />}
      </div>
    </HalamanPenilaian>
  );
};

export default TugasNilaiPage;
