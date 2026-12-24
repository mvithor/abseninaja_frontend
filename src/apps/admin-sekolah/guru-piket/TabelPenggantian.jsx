// Tabel "Daftar penggantian" rancangan (.gg-tb): ketuk baris untuk rincian; di lebar sempit tiap baris menjadi kartu.
import { Fragment, useState } from 'react';
import PropTypes from 'prop-types';
import BarisPerHalaman from '../../../components/ui/BarisPerHalaman.jsx';
import { BARIS_AWAL, potongHalaman } from '../../../components/ui/barisPerHalaman.js';
import { formatTanggal } from '../../agenda-akademik/aturanAgenda.js';
import { kelasPenggantian, rentangJam } from './aturan.js';

/** Status dan peringatan yang perlu terlihat tanpa membuka rincian. */
export const StatusKelas = ({ baris: p, status }) => (
  <>
    <span className={`gg-st ${status.toLowerCase().replaceAll(' ', '-')}`}>{status}</span>
    {p.izin_tidak_berlaku === true && <span className="gg-awas">Izin guru asal tidak berlaku lagi</span>}
    {p.pengganti_tidak_tersedia === true && <span className="gg-awas">Pengganti tidak tersedia</span>}
  </>
);
StatusKelas.propTypes = { baris: PropTypes.object.isRequired, status: PropTypes.string.isRequired };

const TabelPenggantian = ({ baris, perTanggal, hariIni, status, aksi, onRinci }) => {
  const [halaman, setHalaman] = useState(0);
  const [perHalaman, setPerHalaman] = useState(BARIS_AWAL);
  const aman = perHalaman < 0 ? 0 : Math.min(halaman, Math.max(0, Math.ceil(baris.length / perHalaman) - 1));
  const tampil = potongHalaman(baris, aman, perHalaman);
  const adaAksi = baris.some((p) => aksi(p));
  const lebar = adaAksi ? 6 : 5;
  return (
    <>
      <table className="ds-tb gg-tb" aria-label="Daftar penggantian">
        <thead>
          <tr>
            <th scope="col">Jam</th>
            <th scope="col">Kelas</th>
            <th scope="col">Guru tidak hadir</th>
            <th scope="col">Diganti oleh</th>
            <th scope="col">Status kelas</th>
            {adaAksi && <th scope="col">Aksi</th>}
          </tr>
        </thead>
        <tbody>
          {tampil.map((p, i) => (
            <Fragment key={p.kelompok_id}>
              {perTanggal && p.tanggal !== tampil[i - 1]?.tanggal && (
                <tr className="gg-hari"><th scope="rowgroup" colSpan={lebar}>{p.tanggal === hariIni ? 'Hari ini, ' : ''}{formatTanggal(p.tanggal)}</th></tr>
              )}
              <tr className="gg-br" onClick={() => onRinci(p)}>
                <td className="c-jam">
                  <button
                    type="button"
                    className="ds-nama"
                    aria-haspopup="dialog"
                    aria-label={`Rincian ${rentangJam(p)}, ${kelasPenggantian(p)}`}
                    onClick={(e) => { e.stopPropagation(); onRinci(p); }}
                  >
                    {rentangJam(p)}
                  </button>
                </td>
                <td className="c-kl">{kelasPenggantian(p)}</td>
                <td className="c-asal">{p.guru_asal?.nama || '-'}</td>
                <td className="c-gt"><b>{p.pengganti?.nama || '-'}</b></td>
                <td className="c-st"><StatusKelas baris={p} status={status(p)} /></td>
                {adaAksi && (
                  <td className={aksi(p) ? 'c-ak' : 'c-ak nol'}>
                    {/* Klik tombol aksi tidak ikut membuka rincian. */}
                    <span className="gg-tbl" role="presentation" onClick={(e) => e.stopPropagation()}>{aksi(p)}</span>
                  </td>
                )}
              </tr>
            </Fragment>
          ))}
        </tbody>
      </table>
      {baris.length > BARIS_AWAL && (
        <BarisPerHalaman
          total={baris.length}
          halaman={aman}
          perHalaman={perHalaman}
          onHalaman={setHalaman}
          onPerHalaman={(n) => { setPerHalaman(n); setHalaman(0); }}
        />
      )}
    </>
  );
};

TabelPenggantian.propTypes = {
  baris: PropTypes.array.isRequired,
  perTanggal: PropTypes.bool.isRequired,
  hariIni: PropTypes.string.isRequired,
  status: PropTypes.func.isRequired,
  aksi: PropTypes.func.isRequired,
  onRinci: PropTypes.func.isRequired,
};

export default TabelPenggantian;
