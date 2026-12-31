// Rincian mata pelajaran (rancangan "rinci"): kelas, guru, dan jam per minggu.
import PropTypes from 'prop-types';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { KeadaanGagal, KeadaanMuat } from '../../../components/ui/Keadaan.jsx';
import { useLayar } from '../../../portals/konteksLayar.js';
import { DialogJadwal, Subjek, TombolBatal } from './Bagian.jsx';
import { jamOffering } from './susun.js';
import { rincianMapel } from './tulisMapel.js';
import useSusunan from './useSusunan.js';

const DialogRincian = ({ mapel, onTutup, onUbah, onPilihGuru }) => {
  const navigate = useNavigate();
  const layar = useLayar('mata-pelajaran');
  const d = useSusunan(['jadwal']);
  const rincian = useQuery(rincianMapel(mapel.id));
  const kelas = Array.isArray(rincian.data) ? rincian.data : [];

  let isi;
  if (rincian.isError) isi = <KeadaanGagal judul="Rincian belum dapat dimuat" onUlang={rincian.refetch} />;
  else if (!rincian.data) isi = <KeadaanMuat teks="Memuat rincian" />;
  else if (!kelas.length) isi = <p className="js-pt">Belum diajarkan di kelas mana pun. Tekan Ubah untuk memilih kelas.</p>;
  else {
    isi = (
      <ul className="js-rc">
        {kelas.map((k) => {
          const n = d.jadwal.data ? jamOffering(d.jadwal.data, k.kode_offering) : null;
          return (
            <li key={k.id}>
              <b>{k.nama_kelas}</b>
              <span>
                {k.guru?.length ? k.guru.join(', ') : (
                  <button type="button" className="js-ln" onClick={() => onPilihGuru(k.id)}>Pilih guru</button>
                )}
              </span>
              <em>{n === null ? '' : (n ? `${n} jam` : 'Belum dijadwalkan')}</em>
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <DialogJadwal
      onTutup={onTutup}
      judul="Rincian mata pelajaran"
      sub={rincian.data ? `${kelas.length} kelas` : mapel.nama_mapel}
      kaki={(
        <>
          {kelas.length > 0 && (
            <button type="button" className="js-ln js-n" onClick={() => navigate(layar.alamat(`mata-pelajaran/detail/${mapel.id}`))}>
              Pindahkan kelas
            </button>
          )}
          <TombolBatal onClick={onTutup} teks="Tutup" />
          <button type="button" className="dabt utama" onClick={onUbah}>Ubah</button>
        </>
      )}
    >
      <Subjek judul={mapel.nama_mapel} anak={`Kode ${mapel.kode_mapel}`} />
      {isi}
    </DialogJadwal>
  );
};

DialogRincian.propTypes = {
  mapel: PropTypes.object.isRequired, onTutup: PropTypes.func.isRequired, onUbah: PropTypes.func.isRequired,
  onPilihGuru: PropTypes.func.isRequired,
};

export default DialogRincian;
