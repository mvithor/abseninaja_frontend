// Tab Ekskul: kegiatan yang diikuti anak terpilih. Server hanya mengirim satu ekskul per anak dan tanpa tempat latihan.
import PropTypes from 'prop-types';
import { IconCalendar, IconClock, IconUser, IconUsersGroup } from '@tabler/icons-react';
import Info from 'src/apps/wali/dasbor/Info';
import { KeadaanPantau } from 'src/apps/wali/pantau/komponen';
import BilahAnak from 'src/apps/wali/kehadiran/BilahAnak';
import { formatTanggal } from 'src/components/wali-mobile/mobileConfig';
import { useEkskulTerpilih } from 'src/apps/wali/kehadiran/usePerAnak';
import { ekskulAnak, susunPekan } from './dataJadwal';
import Pekan from './Pekan';
import { PENJELASAN } from './penjelasan';

const Kosong = ({ judul, teks }) => (
  <section className="kt">
    <div className="kosong">
      <span className="ki"><IconUsersGroup size={22} stroke={1.8} aria-hidden="true" /></span>
      <b>{judul}</b>
      <span>{teks}</span>
    </div>
  </section>
);
Kosong.propTypes = { judul: PropTypes.string.isRequired, teks: PropTypes.string.isRequired };

const TagEkskul = ({ ekskul, hariIni }) => {
  if (ekskul.menunggu) return <span className="tg">Menunggu verifikasi</span>;
  if (!ekskul.berikutnya) return null;
  if (ekskul.berikutnya === hariIni) return <span className="tg jalan">Hari ini</span>;
  return <span className="tg next">{`Berikutnya ${formatTanggal(ekskul.berikutnya, { hari: true }).replace(/ \d{4}$/, '')}`}</span>;
};
TagEkskul.propTypes = { ekskul: PropTypes.object.isRequired, hariIni: PropTypes.string.isRequired };

const Kartu = ({ ekskul, hariIni }) => (
  <div className="ekg">
    <article className="kt has-inf ek" aria-label={ekskul.nama}>
      <Info {...PENJELASAN.ekskul} />
      <div className="ek-h">
        <span className="ico" aria-hidden="true"><IconUsersGroup size={20} stroke={1.8} /></span>
        <h2>{ekskul.nama}</h2>
        <TagEkskul ekskul={ekskul} hariIni={hariIni} />
      </div>
      <ul className="fc">
        {ekskul.jadwal.map((j) => [
          j.hari && (
            <li key={`h-${j.hari}-${j.jam}`}>
              <IconCalendar size={18} stroke={1.8} aria-hidden="true" />
              <span>{`Setiap ${j.hari}`}</span>
            </li>
          ),
          j.jam && (
            <li key={`j-${j.hari}-${j.jam}`}>
              <IconClock size={18} stroke={1.8} aria-hidden="true" />
              <span>{j.jam}</span>
            </li>
          ),
        ])}
        {!ekskul.jadwal.length && (
          <li>
            <IconCalendar size={18} stroke={1.8} aria-hidden="true" />
            <span>Jadwal latihan belum ditetapkan</span>
          </li>
        )}
        {ekskul.pembina.length > 0 && (
          <li>
            <IconUser size={18} stroke={1.8} aria-hidden="true" />
            <span>{`Pembina ${ekskul.pembina.join(', ')}`}</span>
          </li>
        )}
      </ul>
    </article>
  </div>
);
Kartu.propTypes = { ekskul: PropTypes.object.isRequired, hariIni: PropTypes.string.isRequired };

const TabEkskul = ({ daftar, anak, pilih, hariIni }) => {
  const q = useEkskulTerpilih(anak.id);
  return (
    <>
      <BilahAnak daftar={daftar} anak={anak} pilih={pilih}>
        <Pekan pekan={susunPekan(hariIni)} />
      </BilahAnak>
      <KeadaanPantau query={q} tinggi={260}>
        {(data) => {
          const ekskul = ekskulAnak(data, anak.id, hariIni);
          if (!ekskul) return <Kosong judul="Ekskul belum bisa ditampilkan" teks={`Data ekskul ${anak.panggil} belum tersedia di halaman ini.`} />;
          if (!ekskul.ikut) {
            return <Kosong judul={`${anak.panggil} belum ikut ekskul`} teks="Ekskul didaftarkan lewat sekolah. Kalau sudah mendaftar, jadwalnya muncul di sini." />;
          }
          return <Kartu ekskul={ekskul} hariIni={hariIni} />;
        }}
      </KeadaanPantau>
    </>
  );
};
TabEkskul.propTypes = {
  daftar: PropTypes.array.isRequired, anak: PropTypes.object.isRequired, pilih: PropTypes.func.isRequired, hariIni: PropTypes.string.isRequired,
};

export default TabEkskul;
