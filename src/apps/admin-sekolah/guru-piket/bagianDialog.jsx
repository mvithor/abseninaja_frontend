// Potongan dialog guru pengganti (rancangan .gg-d): kerangka dengan tombol kirim, label berketerangan, gagal muat,
// dan isian alasan penunjukan.
import PropTypes from 'prop-types';
import { CircularProgress } from '@mui/material';
import KerangkaDialog from '../../../components/ui/Dialog.jsx';
import KeteranganSumber from '../../../components/ui/KeteranganSumber.jsx';
import { Galat } from '../dasbor/umum/Isian.jsx';
import { pesanMuat } from './api.js';
import { MAKS_ALASAN } from './aturan.js';

/** `kirim` dari useKirim: galat server di atas tombol, hitung mundur jeda, dan dialog tidak bisa ditutup selagi mengirim. */
export const DialogPengganti = ({
  judul, sub, tombol, teksBatal = 'Batal', bahaya = false, lebar, kirim, tunggu = false, onKirim, onTutup, children,
}) => (
  <KerangkaDialog
    buka
    garis
    kelas="gg-dlg"
    lebar={lebar}
    sibuk={kirim.mengirim}
    judul={judul}
    sub={sub}
    onTutup={onTutup}
    kaki={(
      <>
        {kirim.galat && <div className="gg-galat"><Galat>{kirim.galat}</Galat></div>}
        <button type="button" className="dabt polos" onClick={onTutup} disabled={kirim.mengirim}>{teksBatal}</button>
        <button
          type="button"
          className={`dabt ${bahaya ? 'gg-bahaya' : 'utama'}`}
          onClick={onKirim}
          disabled={kirim.mengirim || kirim.sisaDetik > 0 || tunggu}
        >
          {kirim.mengirim && <CircularProgress size={16} color="inherit" aria-hidden="true" />}
          {kirim.sisaDetik > 0 ? `${tombol} (${kirim.sisaDetik} detik)` : tombol}
        </button>
      </>
    )}
  >
    <div className="gg-badan-dlg" inert={kirim.mengirim}>{children}</div>
  </KerangkaDialog>
);
DialogPengganti.propTypes = {
  judul: PropTypes.string.isRequired,
  sub: PropTypes.string,
  tombol: PropTypes.string.isRequired,
  teksBatal: PropTypes.string,
  bahaya: PropTypes.bool,
  lebar: PropTypes.number,
  kirim: PropTypes.shape({ galat: PropTypes.string, mengirim: PropTypes.bool, sisaDetik: PropTypes.number }).isRequired,
  /** Isian masih diperiksa ke server. */
  tunggu: PropTypes.bool,
  onKirim: PropTypes.func.isRequired,
  onTutup: PropTypes.func.isRequired,
  children: PropTypes.node,
};

export const Label = ({ untuk, teks, info, sumber, children }) => (
  <div className="gg-lbl">
    {untuk ? <label className="gg-h" htmlFor={untuk}>{teks}</label> : <span className="gg-h">{teks}</span>}
    {info && <KeteranganSumber judul={teks} teks={info} sumber={sumber} />}
    {children}
  </div>
);
Label.propTypes = {
  untuk: PropTypes.string, teks: PropTypes.string.isRequired, info: PropTypes.string, sumber: PropTypes.string,
  children: PropTypes.node,
};

export const GalatMuatan = ({ kueri }) => (
  <div className="gg-muat">
    <Galat>{pesanMuat(kueri.error)}</Galat>
    <button type="button" className="dabt polos" onClick={() => kueri.refetch()}>Coba lagi</button>
  </div>
);
GalatMuatan.propTypes = { kueri: PropTypes.object.isRequired };

/** Jenis alasan ditentukan server dari izin guru asal (`guruAsal`); null pada server lama: tidak ditulis. */
export const IsianAlasan = ({ guruAsal, nilai, onUbah, galat }) => {
  const berizin = guruAsal?.berizin;
  const wajib = berizin === false;
  let label = 'Alasan';
  if (wajib) label = 'Alasan (wajib)';
  else if (berizin === true) label = 'Alasan (opsional)';
  let jenis = 'Berhalangan';
  if (berizin === true) jenis = guruAsal.jenis_izin === 'Sakit' ? 'Sakit' : 'Izin';
  return (
    <div className="gg-alasan">
      {typeof berizin === 'boolean' && (
        <div className="gg-lbl">
          <span className="gg-jns">Jenis alasan: <b>{jenis}</b></span>
          <KeteranganSumber
            judul="Jenis alasan"
            teks={berizin
              ? 'Terisi sendiri dari izin guru yang sudah disetujui. Alasan boleh dikosongkan.'
              : 'Guru ini tidak punya izin pada tanggal itu, jadi dicatat berhalangan. Alasan wajib diisi, paling sedikit 5 huruf.'}
            sumber="Izin pegawai"
          />
        </div>
      )}
      <div className="gg-f">
        <Label untuk="piket-alasan" teks={label}><span className="gg-n">{nilai.length}/{MAKS_ALASAN}</span></Label>
        <textarea
          id="piket-alasan"
          rows={2}
          maxLength={MAKS_ALASAN}
          value={nilai}
          placeholder="Contoh: mengikuti pelatihan di dinas"
          onChange={(e) => onUbah(e.target.value)}
          aria-required={wajib}
          aria-invalid={Boolean(galat)}
        />
        <Galat>{galat}</Galat>
      </div>
    </div>
  );
};
IsianAlasan.propTypes = {
  guruAsal: PropTypes.shape({ berizin: PropTypes.bool, jenis_izin: PropTypes.string }),
  nilai: PropTypes.string.isRequired,
  onUbah: PropTypes.func.isRequired,
  galat: PropTypes.string,
};
