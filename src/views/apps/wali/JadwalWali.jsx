// Jadwal orang tua, mengikuti rancangan: tab Pelajaran (sepekan), Ekskul, Ujian, dan Piket. Ujian dan Piket hanya tampil
// bila server menyatakannya di `meta.fitur`.
import PropTypes from 'prop-types';
import { useSearchParams } from 'react-router-dom';
import { IconCalendar } from '@tabler/icons-react';
import PageContainer from 'src/components/container/PageContainer';
import { tanggalHariIni } from 'src/components/wali-mobile/mobileConfig';
import { useSesiMobile } from 'src/components/wali-mobile/sesiMobile';
import { VARIABEL } from 'src/apps/kepala-sekolah/desain/variabel';
import { KartuSesiPantau, KeadaanPantau, TabPil } from 'src/apps/wali/pantau/komponen';
import BilahAnak from 'src/apps/wali/kehadiran/BilahAnak';
import { useDaftarAnak } from 'src/apps/wali/kehadiran/usePerAnak';
import TabPelajaran from 'src/apps/wali/jadwal/TabPelajaran';
import TabEkskul from 'src/apps/wali/jadwal/TabEkskul';
import TabUjian from 'src/apps/wali/jadwal/TabUjian';
import TabPiket from 'src/apps/wali/jadwal/TabPiket';
import { fiturJadwal } from 'src/apps/wali/jadwal/dataUjianPiket';
import 'src/apps/wali/dasbor/beranda.css';
import 'src/apps/wali/kehadiran/kehadiran.css';
import 'src/apps/wali/jadwal/jadwal.css';

const TANPA_ANAK = 'Belum ada anak yang terhubung dengan akun ini. Silakan hubungi pihak sekolah.';

const TAB = Object.freeze({
  pelajaran: { label: 'Pelajaran', judul: 'Jadwal pelajaran', sub: 'Jadwal belajar per hari dengan status kehadiran', Isi: TabPelajaran },
  ekskul: { label: 'Ekskul', judul: 'Jadwal ekskul', sub: 'Kegiatan ekstrakurikuler yang diikuti anak', Isi: TabEkskul },
  ujian: { label: 'Ujian', judul: 'Jadwal ujian', sub: 'Ujian dan penilaian yang akan datang', Isi: TabUjian },
  piket: { label: 'Piket', judul: 'Jadwal piket', sub: 'Giliran piket kebersihan kelas', Isi: TabPiket },
});

/** "pelajaran dan ekskul", atau "pelajaran, ekskul, ujian, dan piket" bila tab tambahan ada. */
const sebutJadwal = (tersedia) => (tersedia.length > 2
  ? `${tersedia.slice(0, -1).join(', ')}, dan ${tersedia.at(-1)}`
  : tersedia.join(' dan '));

const Isi = ({ tab, tersedia, hariIni, anakPantau }) => {
  const { q, daftar, anak, pilih } = anakPantau;
  return (
    <KeadaanPantau query={q} kosong={() => !anak} pesanKosong={TANPA_ANAK} tinggi={420}>
      {() => {
        // Server tetap mengirim ujian semua tingkat untuk murid tanpa kelas; tab lain bergantung pada kelas.
        if (anak.tanpaKelas && tab !== 'ujian') {
          return (
            <>
              <BilahAnak daftar={daftar} anak={anak} pilih={pilih} />
              <section className="kt">
                <div className="kosong">
                  <span className="ki"><IconCalendar size={22} stroke={1.8} aria-hidden="true" /></span>
                  <b>{`${anak.panggil} belum dimasukkan ke kelas`}</b>
                  <span>{`Jadwal ${sebutJadwal(tersedia.filter((k) => k !== 'ujian'))} muncul setelah sekolah menetapkan kelas ${anak.panggil}. Biasanya diatur admin sekolah di awal semester.`}</span>
                </div>
              </section>
            </>
          );
        }
        const Tab = TAB[tab].Isi;
        return <Tab key={anak.id} daftar={daftar} anak={anak} pilih={pilih} hariIni={hariIni} />;
      }}
    </KeadaanPantau>
  );
};
Isi.propTypes = {
  tab: PropTypes.string.isRequired, tersedia: PropTypes.array.isRequired, hariIni: PropTypes.string.isRequired,
  anakPantau: PropTypes.object.isRequired,
};

const JadwalWali = () => {
  const { status, pesan, timeZone } = useSesiMobile();
  const [sp, setSp] = useSearchParams();
  const anakPantau = useDaftarAnak();
  const fitur = fiturJadwal(anakPantau.q.data);
  // Pelajaran dan Ekskul tidak punya penanda; Ujian dan Piket hilang bila penandanya tidak ada.
  const tersedia = Object.keys(TAB).filter((k) => fitur[k] !== false);
  const tab = tersedia.includes(sp.get('tab')) ? sp.get('tab') : 'pelajaran';
  const gantiTab = (nilai) =>
    setSp(
      (prev) => {
        const n = new URLSearchParams(prev);
        n.set('tab', nilai);
        return n;
      },
      { replace: true },
    );

  return (
    <PageContainer title="Jadwal · Orang Tua / Wali" description={`Jadwal ${sebutJadwal(tersedia)} anak`}>
      <div className="bw hal" style={VARIABEL}>
        <div className="kepala">
          <div>
            <h1 className="ju">{TAB[tab].judul}</h1>
            <div className="sub">{TAB[tab].sub}</div>
          </div>
          {status === 'aktif' && (
            <div className="acts jtab">
              <TabPil
                label="Jenis jadwal"
                nilai={tab}
                onUbah={gantiTab}
                opsi={tersedia.map((k) => ({ nilai: k, label: TAB[k].label }))}
              />
            </div>
          )}
        </div>
        {status !== 'aktif' ? <KartuSesiPantau sesi={status} pesan={pesan} /> : <Isi tab={tab} tersedia={tersedia} anakPantau={anakPantau} hariIni={tanggalHariIni(anakPantau.anak?.zona || timeZone)} />}
      </div>
    </PageContainer>
  );
};

export default JadwalWali;
