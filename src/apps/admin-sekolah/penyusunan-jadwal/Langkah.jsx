// Penanda langkah 1 sampai 4: urutan kerja sekaligus yang masih kurang. Angkanya dihitung dari daftar yang sudah ada.
import PropTypes from 'prop-types';
import { useNavigate } from 'react-router-dom';
import Ikon from '../../../components/ui/Ikon.jsx';
import { useLayar } from '../../../portals/konteksLayar.js';
import { penandaLangkah, susunHari } from './susun.js';
import useSusunan from './useSusunan.js';

const PERLU = ['mapel', 'offering', 'guruMapel', 'jadwal', 'waktu', 'hari', 'kelas'];

const Langkah = ({ aktif }) => {
  const navigate = useNavigate();
  const layar = useLayar(aktif);
  const d = useSusunan(PERLU);
  const butir = penandaLangkah({
    mapel: d.mapel.data,
    offering: d.offering.data,
    guruMapel: d.guruMapel.data,
    jadwal: d.jadwal.data,
    kelas: d.kelas.data,
    hari: d.waktu.data && d.hari.data ? susunHari(d.waktu.data, d.hari.data) : null,
  });
  return (
    <nav className="js-lk" aria-label="Langkah penyusunan jadwal">
      <ol>
        {butir.map((x, n) => (
          <li key={x.layar}>
            <button
              type="button"
              aria-current={x.layar === aktif ? 'step' : undefined}
              onClick={() => navigate(layar.alamat(x.layar))}
            >
              <i className={x.beres ? 'js-no ok' : 'js-no'} aria-hidden="true">
                {x.beres ? <Ikon nama="check" s={14} w={2.6} /> : n + 1}
              </i>
              <span>
                <b>{x.judul}</b>
                <span>{x.angka ?? '-'}</span>
                <small>{x.ket ?? 'Belum diketahui'}</small>
              </span>
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
};

Langkah.propTypes = { aktif: PropTypes.string.isRequired };

export default Langkah;
