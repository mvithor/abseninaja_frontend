// Jadwal orang tua, mengikuti rancangan: tab Pelajaran (sepekan) dan Ekskul. Tab Ujian dan Piket belum dibuat karena
// server belum punya rutenya untuk wali.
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
import 'src/apps/wali/dasbor/beranda.css';
import 'src/apps/wali/kehadiran/kehadiran.css';
import 'src/apps/wali/jadwal/jadwal.css';

const TANPA_ANAK = 'Belum ada anak yang terhubung dengan akun ini. Silakan hubungi pihak sekolah.';

const TAB = Object.freeze({
  pelajaran: { judul: 'Jadwal pelajaran', sub: 'Jadwal belajar per hari dengan status kehadiran' },
  ekskul: { judul: 'Jadwal ekskul', sub: 'Kegiatan ekstrakurikuler yang diikuti anak' },
});

const Isi = ({ tab, hariIni }) => {
  const { q, daftar, anak, pilih } = useDaftarAnak();
  return (
    <KeadaanPantau query={q} kosong={() => !anak} pesanKosong={TANPA_ANAK} tinggi={420}>
      {() => {
        if (anak.tanpaKelas) {
          return (
            <>
              <BilahAnak daftar={daftar} anak={anak} pilih={pilih} />
              <section className="kt">
                <div className="kosong">
                  <span className="ki"><IconCalendar size={22} stroke={1.8} aria-hidden="true" /></span>
                  <b>{`${anak.panggil} belum dimasukkan ke kelas`}</b>
                  <span>{`Jadwal pelajaran dan ekskul muncul setelah sekolah menetapkan kelas ${anak.panggil}. Biasanya diatur admin sekolah di awal semester.`}</span>
                </div>
              </section>
            </>
          );
        }
        const Tab = tab === 'ekskul' ? TabEkskul : TabPelajaran;
        return <Tab key={anak.id} daftar={daftar} anak={anak} pilih={pilih} hariIni={hariIni} />;
      }}
    </KeadaanPantau>
  );
};
Isi.propTypes = { tab: PropTypes.string.isRequired, hariIni: PropTypes.string.isRequired };

const JadwalWali = () => {
  const { status, pesan, timeZone } = useSesiMobile();
  const [sp, setSp] = useSearchParams();
  const tab = sp.get('tab') === 'ekskul' ? 'ekskul' : 'pelajaran';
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
    <PageContainer title="Jadwal · Orang Tua / Wali" description="Jadwal pelajaran dan ekskul anak">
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
                opsi={[{ nilai: 'pelajaran', label: 'Pelajaran' }, { nilai: 'ekskul', label: 'Ekskul' }]}
              />
            </div>
          )}
        </div>
        {status !== 'aktif' ? <KartuSesiPantau sesi={status} pesan={pesan} /> : <Isi tab={tab} hariIni={tanggalHariIni(timeZone)} />}
      </div>
    </PageContainer>
  );
};

export default JadwalWali;
