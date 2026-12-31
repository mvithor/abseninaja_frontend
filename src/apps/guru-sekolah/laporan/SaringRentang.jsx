// Rentang tanggal realisasi mengajar (sudah ada pada halaman guru lama). Angka rentang tampil di sini; tile kalender tetap seluruh
// semester. Draf isian tinggal di komponen; rentang yang diterapkan dipegang halaman.
import PropTypes from 'prop-types';
import { useState } from 'react';
import IsianTanggalString from 'src/components/forms/pemilih/IsianTanggalString';
import { pesanRentang } from '../../agenda-akademik/aturanLaporanKalender';
import { susunTileLapisan } from '../../kepala-sekolah/aturanLaporanKalender';
import IkonLaporan from '../../kepala-sekolah/laporan/IkonLaporan';
import { RENTANG_KOSONG } from './aturanLaporanGuru';
import './lg.css';

const SaringRentang = ({
  rentang, mulai, selesai, total, onUbah,
}) => {
  const [draf, setDraf] = useState(rentang);
  const [galat, setGalat] = useState(null);
  // Isian dipasang ulang saat dikosongkan, supaya ketikan tanggal yang tidak sah ikut hilang.
  const [versi, setVersi] = useState(0);
  const terapkan = () => {
    const pesan = pesanRentang(draf, { tanggal_mulai: mulai, tanggal_selesai: selesai });
    setGalat(pesan);
    if (!pesan) onUbah(draf);
  };
  const seluruhSemester = () => {
    setDraf(RENTANG_KOSONG);
    setGalat(null);
    setVersi((n) => n + 1);
    onUbah(RENTANG_KOSONG);
  };
  return (
    <div className="lg-rt">
      <div className="lg-rt-f">
        <div className="lg-tgl" key={`dari-${versi}`}>
          <IsianTanggalString label="Dari tanggal" nilai={draf.dari} onChange={(dari) => setDraf((d) => ({ ...d, dari }))} />
        </div>
        <div className="lg-tgl" key={`sampai-${versi}`}>
          <IsianTanggalString label="Sampai tanggal" nilai={draf.sampai} onChange={(sampai) => setDraf((d) => ({ ...d, sampai }))} />
        </div>
        <button type="button" className="btn" onClick={terapkan}>Terapkan</button>
        <button type="button" className="btn" onClick={seluruhSemester}>Seluruh semester</button>
      </div>
      {galat && <div className="lk-nt w" role="alert"><IkonLaporan nama="alr" s={18} w={1.9} /><span>{galat}</span></div>}
      {total && (
        <div className="lk-ts four">
          {susunTileLapisan('meng', { realisasi: { total } }).map((t) => (
            <div className="lk-m" key={t.label}>
              <span className="l">{t.label}</span>
              <b>{t.nilai}{t.satuan && <i className="lk-u">{t.satuan}</i>}</b>
              <small>{t.bantu}</small>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

SaringRentang.propTypes = {
  rentang: PropTypes.shape({ dari: PropTypes.string, sampai: PropTypes.string }).isRequired,
  mulai: PropTypes.string,
  selesai: PropTypes.string,
  total: PropTypes.object,
  onUbah: PropTypes.func.isRequired,
};

export default SaringRentang;
