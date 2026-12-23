// Tab status tugas dengan jumlahnya. Panah kiri dan kanan memindahkan pilihan.
import PropTypes from 'prop-types';
import { TAB_TUGAS } from './dataTugas';

/** `hitung` null: daftar dari server terpotong, jadi hanya jumlah seluruhnya yang diketahui. */
const TabTugas = ({ nilai, hitung = null, total, onUbah }) => {
  const geser = (e) => {
    const arah = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!arah) return;
    e.preventDefault();
    const i = (TAB_TUGAS.findIndex((t) => t.kode === nilai) + arah + TAB_TUGAS.length) % TAB_TUGAS.length;
    e.currentTarget.parentNode.children[i].focus();
    onUbah(TAB_TUGAS[i].kode);
  };
  return (
    <div className="tkt" role="tablist" aria-label="Status tugas">
      {TAB_TUGAS.map((t) => {
        let n = hitung ? hitung[t.kode] || 0 : null;
        if (!hitung && !t.kode) n = total;
        return (
          <button key={t.kode || 'semua'} type="button" role="tab" aria-selected={t.kode === nilai} tabIndex={t.kode === nilai ? 0 : -1} onClick={() => onUbah(t.kode)} onKeyDown={geser}>
            <span>{t.label}</span>
            {n != null && <span className={`n${t.kode === 'MELEWATI_DEADLINE' && n ? ' w' : ''}`}>{n}</span>}
          </button>
        );
      })}
    </div>
  );
};
TabTugas.propTypes = { nilai: PropTypes.string.isRequired, hitung: PropTypes.object, total: PropTypes.number, onUbah: PropTypes.func.isRequired };

export default TabTugas;
