// "Rincian penggantian": mata pelajaran, jenis dan teks alasan, pemilih, dan status; tombol yang sama dengan baris tabel.
import PropTypes from 'prop-types';
import KerangkaDialog from '../../../components/ui/Dialog.jsx';
import { formatTanggal } from '../../agenda-akademik/aturanAgenda.js';
import {
  LABEL_SEBAB_BATAL, kelasBesertaJam, kelasPenggantian, labelAlasan, labelPelaku, mapelPenggantian, rentangJam,
} from './aturan.js';
import { teksPemilih } from './kolomPenggantian.jsx';
import { StatusKelas } from './TabelPenggantian.jsx';

const DialogRincianPenggantian = ({ baris: p, status, onTutup, onGanti, onBatal }) => {
  const mendadak = p.status === 'DIKONFIRMASI' && p.alasan_jenis === 'BERHALANGAN' && !p.jenis_izin && p.jumlah_berhalangan_guru_asal > 1;
  const isi = [
    ['Guru tidak hadir', p.guru_asal?.nama || '-'],
    ['Diganti oleh', p.pengganti?.nama || '-'],
    ['Jenis alasan', labelAlasan(p.alasan_jenis, p.jenis_izin)],
    p.alasan && ['Alasan', p.alasan],
    teksPemilih(p) && ['Dipilih oleh', teksPemilih(p).replace(/^Dipilih (oleh )?/, '')],
    ['Status kelas', <StatusKelas key="s" baris={p} status={status} />],
    p.status === 'DIBATALKAN' && p.sebab_batal && ['Sebab batal', labelPelaku(LABEL_SEBAB_BATAL, p.sebab_batal)],
  ].filter(Boolean);
  return (
    <KerangkaDialog
      buka
      garis
      onTutup={onTutup}
      judul="Rincian penggantian"
      sub={formatTanggal(p.tanggal)}
      kaki={onBatal ? (
        <>
          <button type="button" className="dabt polos gg-cabut" onClick={onBatal}>Batalkan penggantian</button>
          {onGanti && <button type="button" className="dabt utama" onClick={onGanti}>Ganti pengganti</button>}
        </>
      ) : <button type="button" className="dabt polos" onClick={onTutup}>Tutup</button>}
    >
      <div className="gg-subjek">
        <b>{kelasPenggantian(p)}, {mapelPenggantian(p)}</b>
        <small>{kelasBesertaJam(p) ?? rentangJam(p)}{p.jumlah_jam > 0 ? `, ${p.jumlah_jam} jam pelajaran` : ''}</small>
      </div>
      <dl className="ds-dl">
        {isi.map(([label, nilai]) => <div key={label}><dt>{label}</dt><dd>{nilai}</dd></div>)}
      </dl>
      {mendadak && (
        <p className="gg-mendadak">
          {`Pengganti ditunjuk mendadak untuk guru ini pada ${p.jumlah_berhalangan_guru_asal} penggantian aktif di rentang ini`}
        </p>
      )}
    </KerangkaDialog>
  );
};

DialogRincianPenggantian.propTypes = {
  baris: PropTypes.object.isRequired,
  status: PropTypes.string.isRequired,
  onTutup: PropTypes.func.isRequired,
  /** Kosong bila sudah lewat batas atau tidak dapat diubah. */
  onGanti: PropTypes.func,
  onBatal: PropTypes.func,
};

export default DialogRincianPenggantian;
