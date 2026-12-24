// Semua tenggat semester ini. Pencarian menyaring di sisi klien: jumlah barisnya satu per jenis.
import PropTypes from 'prop-types';
import { KolomCari } from '../../tampilan/Alat.jsx';
import { BULAN_PENDEK, cocokJenis } from '../aturanTenggat.js';
import LabelTenggat from './LabelTenggat.jsx';

const DaftarTenggat = ({ baris, terpilih, cari, onCari, bacaSaja, onPilih, onTambah }) => {
  const tampil = baris.filter((b) => cocokJenis(b, cari));
  return (
    <section className="kt tg-sm">
      <div className="kpkartu">
        <div>
          <h2>Semua tenggat semester ini</h2>
          <p>Ketuk satu jenis untuk membuka tanggalnya di kalender.</p>
        </div>
        <KolomCari nilai={cari} onUbah={onCari} petunjuk="Cari jenis / keterangan" label="Cari tenggat" />
      </div>
      {tampil.length === 0 ? (
        <p className="wcat">Tidak ada tenggat yang cocok dengan pencarian.</p>
      ) : (
        // Desktop mengalir per kolom: jumlah baris kisi mengikuti separuh daftar.
        <ul style={{ '--tg-baris': Math.ceil(tampil.length / 2) }}>
          {tampil.map((b) => {
            if (!b.tanggal) {
              return (
                <li className="tg-br kosongan" key={b.kode}>
                  <span className="tg-bt"><b>Belum</b></span>
                  <span className="tg-bn"><b>{b.label}</b><span>Tidak terkunci otomatis</span></span>
                  {!bacaSaja && (
                    <button type="button" className="dabt lunak tg-atur" onClick={() => onTambah({ jenis: b.kode })} aria-label={`Atur tenggat ${b.label}`}>
                      Atur
                    </button>
                  )}
                </li>
              );
            }
            const [, bulan, tgl] = b.tanggal.split('-').map(Number);
            return (
              <li key={b.kode}>
                <button type="button" className="tg-br" aria-current={b.kode === terpilih ? 'date' : undefined} onClick={() => onPilih(b)}>
                  <span className="tg-bt"><b>{tgl}</b><span>{BULAN_PENDEK[bulan - 1]}</span></span>
                  <span className="tg-bn"><b>{b.label}</b><span>{b.sisa}</span></span>
                  <LabelTenggat status={b.status} />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};

DaftarTenggat.propTypes = {
  baris: PropTypes.array.isRequired,
  terpilih: PropTypes.string,
  cari: PropTypes.string.isRequired,
  onCari: PropTypes.func.isRequired,
  bacaSaja: PropTypes.bool.isRequired,
  onPilih: PropTypes.func.isRequired,
  onTambah: PropTypes.func.isRequired,
};

export default DaftarTenggat;
