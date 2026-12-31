// Isi panel lonceng: judul, tab Semua dan Belum dibaca, daftar, lalu kaki. Bila semua sudah dibaca, kakinya tinggal satu
// tombol "Lihat semua notifikasi".
import { useRef } from 'react';
import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import { IconArrowRight, IconCheck } from '@tabler/icons-react';

const TAB = [['semua', 'Semua'], ['baru', 'Belum dibaca']];

export const KosongLonceng = ({ belumSaja }) => (
  <div className="wok">
    <span aria-hidden="true"><IconCheck size={22} stroke={2} /></span>
    <b>{belumSaja ? 'Tidak ada yang belum dibaca' : 'Belum ada notifikasi'}</b>
  </div>
);
KosongLonceng.propTypes = { belumSaja: PropTypes.bool.isRequired };

const PanelLonceng = ({ tab, onTab, belumDibaca, onTandaiSemua, sibuk = false, gagalTandai = false, urlSemua, onTutup, children }) => {
  const tabAktif = useRef(null);
  const tandaiSemua = () => {
    onTandaiSemua();
    // Tombolnya hilang sesudah semua terbaca: fokus dipindah dulu ke tab yang aktif.
    tabAktif.current?.focus();
  };
  return (
    <>
      <div className="nop-h"><h2>Notifikasi</h2></div>
      <div className="nop-t" role="tablist" aria-label="Saringan notifikasi">
        {TAB.map(([kode, label]) => (
          <button
            key={kode}
            ref={tab === kode ? tabAktif : undefined}
            type="button"
            role="tab"
            aria-selected={tab === kode}
            onClick={() => onTab(kode)}
          >
            {kode === 'baru' ? `${label} ${belumDibaca}` : label}
          </button>
        ))}
      </div>
      <div className="nop-l">{children}</div>
      {gagalTandai && <p className="nop-galat" role="alert">Belum berhasil menandai dibaca. Coba lagi.</p>}
      <div className="nop-f">
        {belumDibaca > 0 && (
          <button type="button" className="nop-b" disabled={sibuk} onClick={tandaiSemua}>
            <IconCheck size={16} stroke={2} aria-hidden="true" />Tandai semua dibaca
          </button>
        )}
        <Link className="nop-b utama" to={urlSemua} onClick={onTutup}>
          {belumDibaca > 0 ? 'Lihat semua' : 'Lihat semua notifikasi'}<IconArrowRight size={16} stroke={1.6} aria-hidden="true" />
        </Link>
      </div>
    </>
  );
};

PanelLonceng.propTypes = {
  tab: PropTypes.oneOf(['semua', 'baru']).isRequired, onTab: PropTypes.func.isRequired, belumDibaca: PropTypes.number.isRequired,
  onTandaiSemua: PropTypes.func.isRequired, sibuk: PropTypes.bool, gagalTandai: PropTypes.bool,
  urlSemua: PropTypes.string.isRequired, onTutup: PropTypes.func.isRequired, children: PropTypes.node,
};

export default PanelLonceng;
