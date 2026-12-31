// Kalender dan rincian berdampingan, daftar semua tenggat di bawahnya. Pasang dengan `key` semester.
import { useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { geserBulan, pilihanAwal } from '../aturanTenggat.js';
import DaftarTenggat from './DaftarTenggat.jsx';
import KalenderTenggat from './KalenderTenggat.jsx';
import SampingTenggat from './RincianTenggat.jsx';
import '../tenggat.css';

const PapanTenggat = ({ baris, hariIni, bacaSaja, unggahan, minta, pengingat, onTambah, onUbah, onHapus, onBukaKunci }) => {
  // Kosong = belum dipilih pengguna: ikuti data yang termuat.
  const [dipilih, setDipilih] = useState(null);
  const [cari, setCari] = useState('');
  const sampingRef = useRef(null);
  const pilihan = dipilih ?? pilihanAwal(baris, hariIni, bacaSaja);
  const ubah = (bagian) => setDipilih({ ...pilihan, ...bagian });

  return (
    <div className="tgm tg-w">
      <div className="tg-cal">
        <KalenderTenggat
          baris={baris} bulan={pilihan.bulan} terpilih={pilihan.tgl} hariIni={bacaSaja ? '' : hariIni}
          onPilih={(tgl) => ubah({ tgl, kode: null })}
          onGeser={(n) => ubah({ bulan: geserBulan(pilihan.bulan, n) })}
        />
        <SampingTenggat
          ref={sampingRef} baris={baris} tanggal={pilihan.tgl} kode={pilihan.kode} hariIni={hariIni}
          unggahan={unggahan} minta={minta} bacaSaja={bacaSaja} pengingat={pengingat} onPilihJenis={(kode) => ubah({ kode })}
          onTambah={onTambah} onUbah={onUbah} onHapus={onHapus} onBukaKunci={onBukaKunci}
        />
      </div>
      <DaftarTenggat
        baris={baris} cari={cari} onCari={setCari} bacaSaja={bacaSaja} onTambah={onTambah}
        terpilih={baris.find((b) => b.tanggal === pilihan.tgl && (!pilihan.kode || b.kode === pilihan.kode))?.kode}
        onPilih={(b) => {
          setDipilih({ tgl: b.tanggal, bulan: b.tanggal.slice(0, 7), kode: b.kode });
          sampingRef.current?.scrollIntoView({ block: 'nearest' });
        }}
      />
    </div>
  );
};

PapanTenggat.propTypes = {
  baris: PropTypes.array.isRequired,
  hariIni: PropTypes.string.isRequired,
  bacaSaja: PropTypes.bool.isRequired,
  unggahan: PropTypes.instanceOf(Map).isRequired,
  minta: PropTypes.instanceOf(Map).isRequired,
  pengingat: PropTypes.object,
  onTambah: PropTypes.func.isRequired,
  onUbah: PropTypes.func.isRequired,
  onHapus: PropTypes.func.isRequired,
  onBukaKunci: PropTypes.func.isRequired,
};

export default PapanTenggat;
