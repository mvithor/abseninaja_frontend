// Catatan di atas kartu kalender: cakupan agenda (tingkat), semester berjalan, dan peringatan dari server.
import PropTypes from 'prop-types';
import { KETERANGAN_HARI_INI_MENUNGGU } from '../../../agenda-akademik/aturanLaporanKalender';
import { PESAN_CAKUPAN_SEKOLAH, tanggalHariPanjang } from '../../aturanLaporanKalender';
import IkonLaporan from '../IkonLaporan';

const CatatanKalender = ({
  namaTingkat, berjalan, hariIni, peringatan, namaData = 'realisasi dan kehadiran', menunggu = false,
}) => (
  <div className="lk-nts">
    <div className="lk-nt i">
      <IkonLaporan nama="info" s={18} w={1.9} />
      <span>
        {namaTingkat === null ? PESAN_CAKUPAN_SEKOLAH : (
          <>
            Angka ini menghitung agenda seluruh sekolah dan agenda khusus tingkat <b>{namaTingkat}</b>. Agenda yang khusus kelas tertentu tidak ikut.
          </>
        )}
      </span>
    </div>
    {berjalan && (
      <div className="lk-nt w">
        <IkonLaporan nama="clock" s={18} w={1.9} />
        <span>
          Semester ini sedang berjalan. Data {namaData} dihitung sampai <b>{tanggalHariPanjang(hariIni)}</b> dan masih dapat berubah.
        </span>
      </div>
    )}
    {menunggu && (
      <div className="lk-nt i"><IkonLaporan nama="clock" s={18} w={1.9} /><span>{KETERANGAN_HARI_INI_MENUNGGU}</span></div>
    )}
    {peringatan.map((kalimat) => (
      <div className="lk-nt w" key={kalimat}><IkonLaporan nama="alr" s={18} w={1.9} /><span>{kalimat}</span></div>
    ))}
  </div>
);

CatatanKalender.propTypes = {
  namaTingkat: PropTypes.string,
  berjalan: PropTypes.bool.isRequired,
  hariIni: PropTypes.string,
  peringatan: PropTypes.arrayOf(PropTypes.string).isRequired,
  namaData: PropTypes.string,
  menunggu: PropTypes.bool,
};

export default CatatanKalender;
