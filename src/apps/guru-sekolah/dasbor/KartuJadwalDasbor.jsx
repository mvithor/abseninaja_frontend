// Kartu "Jadwal mengajar hari ini" (gr-jad). Tersembunyi selama memuat dan bila server belum mendukung. Tombol membuka
// layar isi absensi; pada server yang belum punya rute isian tombol hanya memunculkan keterangan.
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import PropTypes from 'prop-types';
import { GalatKp } from 'src/apps/kepala-sekolah/desain/Kartu';
import KartuGuru from '../desain/KartuGuru';
import TagGuru from '../desain/TagGuru';
import { susunJadwal } from './jadwalDasbor';
import { RUTE_RIWAYAT_JURNAL } from '../../../theme/admin/rute';

const KETERANGAN_ISI = 'Pengisian absensi dilakukan lewat aplikasi ponsel.';

const KartuJadwalDasbor = ({ jadwal, hariIni }) => {
  const [keterangan, setKeterangan] = useState(false);
  const navigate = useNavigate();
  if (jadwal.isPending || jadwal.data === null) return null;
  const { sub, kosong, baris } = susunJadwal(jadwal.data, hariIni);
  const galat = jadwal.isError && !jadwal.data;

  return (
    <KartuGuru
      id="gr-jad" ikon="cal" judul="Jadwal mengajar hari ini" sub={sub}
      ekstra={<button type="button" className="bt" onClick={() => navigate(RUTE_RIWAYAT_JURNAL)}>Riwayat jurnal</button>}
    >
      {galat ? (
        <GalatKp judul="Jadwal belum bisa dimuat" pesan="Jadwal mengajar gagal dimuat. Coba lagi sebentar." onUlang={() => jadwal.refetch()} />
      ) : baris.length === 0 ? (
        <div className="kx-ok"><b>Tidak ada jadwal mengajar</b><span>{kosong}</span></div>
      ) : (
        <ul className="gr-jd">
          {baris.map((j) => (
            <li key={j.id}>
              <span className="tm"><b>{j.mulai}</b><small>{`sampai ${j.selesai}`}</small></span>
              <span className="nm"><b>{j.judul}</b><small>{j.absensi}</small>{j.ganti && <small>{j.ganti}</small>}</span>
              <span className="rt">
                {j.tag && <TagGuru {...j.tag} />}
                {j.aksi && (
                  <button type="button" className="bt" onClick={() => (j.tujuan ? navigate(j.tujuan) : setKeterangan(true))}>{j.aksi}</button>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
      {keterangan && <div className="gp-note mute" role="status"><p>{KETERANGAN_ISI}</p></div>}
    </KartuGuru>
  );
};

KartuJadwalDasbor.propTypes = { jadwal: PropTypes.object.isRequired, hariIni: PropTypes.string.isRequired };

export default KartuJadwalDasbor;
