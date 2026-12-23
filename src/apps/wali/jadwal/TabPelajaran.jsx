// Tab Pelajaran: hari ini dari `jadwal-mapel-anak` (status kehadiran), hari lain sepekan dari `jadwal-lengkap?date=`.
import PropTypes from 'prop-types';
import { IconInfoCircle, IconSun } from '@tabler/icons-react';
import { formatTanggal } from 'src/components/wali-mobile/mobileConfig';
import { useJadwalBeranda } from 'src/components/wali-mobile/useMobileWali';
import Info from 'src/apps/wali/dasbor/Info';
import { KeadaanPantau } from 'src/apps/wali/pantau/komponen';
import BilahAnak from 'src/apps/wali/kehadiran/BilahAnak';
import { NAMA_HARI, hariKe } from 'src/apps/wali/kehadiran/dataKehadiran';
import TagHadir from 'src/apps/wali/kehadiran/TagHadir';
import { useHariAktifAnak, useJadwalTanggal } from 'src/apps/wali/kehadiran/usePerAnak';
import { absensiHariIni, hariKhusus, pelajaranHariIni, pelajaranTanggal, rentangTanggal, susunPekan } from './dataJadwal';
import { DaftarHari, GridPekan } from './GridPekan';
import Pekan from './Pekan';
import { PENJELASAN } from './penjelasan';

/** Menyusun tujuh hari atau kurang menjadi satu keadaan untuk tiap hari: memuat, galat, lain (bukan anak ini), atau isi. */
const susunHari = ({ pekan, anakId, hariIni, entri, tanggal, kueri }) => pekan.hari.map((h) => {
  if (h.iso === hariIni && entri) {
    return { ...h, pelajaran: pelajaranHariIni(entri), tipeHari: entri.tipeHari };
  }
  const q = kueri[tanggal.indexOf(h.iso)];
  if (!q || q.isPending) return { ...h, pelajaran: [], memuat: true };
  if (q.isError) return { ...h, pelajaran: [], galat: q.error };
  if (q.data?.siswa && q.data.siswa.id !== anakId) return { ...h, pelajaran: [], lain: true };
  return { ...h, pelajaran: pelajaranTanggal(q.data), tipeHari: q.data?.tipeHari };
});

const TabPelajaran = ({ daftar, anak, pilih, hariIni }) => {
  const hariAktif = useHariAktifAnak(anak.id);
  const jadwalKini = useJadwalBeranda();
  const entri = jadwalKini.data?.anak?.find((a) => a.siswa?.id === anak.id) || null;
  const pekan = susunPekan(hariIni, hariAktif.data?.data?.map((h) => h.nama_hari));
  // Hari belajar harus diketahui dulu; hari ini diminta per tanggal hanya bila jadwal hari ini tidak memuat anak ini.
  const tanggal = hariAktif.isPending
    ? []
    : pekan.hari.map((h) => h.iso).filter((iso) => iso !== hariIni || (!jadwalKini.isPending && !entri));
  const kueri = useJadwalTanggal(anak.id, tanggal);
  const hari = susunHari({ pekan, anakId: anak.id, hariIni, entri, tanggal, kueri });

  const semuaGalat = hari.every((h) => h.galat);
  const gagal = hari.some((h) => h.galat);
  const ulang = () => kueri.filter((q) => q.isError).forEach((q) => q.refetch());
  const q = {
    isPending: hari.some((h) => h.memuat),
    isError: semuaGalat,
    error: hari.find((h) => h.galat)?.galat,
    refetch: ulang,
    data: {},
  };
  const belumDipetakan = !gagal && hari.every((h) => !h.lain && !h.pelajaran.length && !hariKhusus(h.tipeHari));
  const rentang = rentangTanggal(pekan.hari[0].iso, pekan.hari.at(-1).iso);
  const kini = absensiHariIni(entri);

  return (
    <>
      <BilahAnak daftar={daftar} anak={anak} pilih={pilih}>
        <Pekan pekan={pekan} />
      </BilahAnak>
      {pekan.depan && (
        <div className="note" role="status">
          <span className="ico" aria-hidden="true"><IconSun size={22} stroke={1.8} /></span>
          <div className="tx">
            <b>{`Hari ini ${NAMA_HARI[hariKe(hariIni)]}, tidak ada pelajaran`}</b>
            <span>{`Yang ditampilkan di bawah adalah jadwal mulai ${formatTanggal(pekan.hari[0].iso, { hari: true })}.`}</span>
          </div>
        </div>
      )}
      <section className="kt has-inf" aria-labelledby="h-jm">
        <Info {...PENJELASAN.pekan} />
        <div className="kt-h">
          <div>
            <h2 id="h-jm">{`Pekan ${rentang}`}</h2>
            <div className="ket">{pekan.depan ? 'Status kehadiran tampil pada hari pelajaran berlangsung' : 'Status kehadiran tampil di hari ini'}</div>
          </div>
          {kini && <TagHadir kode={kini.kode} label={kini.teks} />}
        </div>
        <KeadaanPantau query={q} tinggi={380}>
          {() => (belumDipetakan ? (
            <div className="kosong">
              <span className="ki"><IconInfoCircle size={22} stroke={1.8} aria-hidden="true" /></span>
              <b>Jadwal pelajaran belum dipetakan</b>
              <span>{`Sekolah belum menyusun jadwal${anak.kelas ? ` kelas ${anak.kelas}` : ''}.`}</span>
            </div>
          ) : (
            <>
              {hari.some((h) => h.lain) && <p className="catatan">{`Jadwal sepekan untuk ${anak.panggil} belum bisa ditampilkan.`}</p>}
              {gagal && (
                <p className="catatan">
                  Sebagian hari belum bisa dimuat. <button type="button" className="lnk" onClick={ulang}>Coba lagi</button>
                </p>
              )}
              <GridPekan hari={hari} hariIni={hariIni} />
              <DaftarHari key={anak.id} hari={hari} hariIni={hariIni} />
            </>
          ))}
        </KeadaanPantau>
      </section>
    </>
  );
};
TabPelajaran.propTypes = {
  daftar: PropTypes.array.isRequired, anak: PropTypes.object.isRequired, pilih: PropTypes.func.isRequired, hariIni: PropTypes.string.isRequired,
};

export default TabPelajaran;
