// Pemilih "Penilaian ini dipakai untuk apa?" (kontrak bagian 8). Kelas yang belum ada di LAD: pemilih disembunyikan dan
// penilaian disimpan seperti biasa. Sekolah atau akun tanpa LAD (403/404): tidak ditampilkan sama sekali.
import { Fragment, useId } from 'react';
import PropTypes from 'prop-types';
import PilihTp from '../desain/PilihTp';
import { uraiGalatNilai } from './galatPenilaian.js';
import { MAKS_TP_GABUNGAN, PILIHAN_PEMAKAIAN, ubahTp } from './aturanPemakaian.js';

const PemakaianPenilaian = ({
  pilihanTp, memuat = false, galat = null, onUlang, nilai, onUbah, mati = false, tanpaNanti = false, sembunyikanJudul = false,
}) => {
  const id = useId();
  const u = galat ? uraiGalatNilai(galat) : null;
  if (u && ['akses', 'hilang', 'belum_ada'].includes(u.jenis)) return null;

  let isi;
  if (memuat) isi = <span className="sk" style={{ height: 120, borderRadius: 12 }} />;
  else if (u) {
    isi = (
      <div className="kx-er" role="alert">
        <div>{`Daftar TP belum bisa dimuat. ${u.pesan}`}</div>
        {onUlang && <button type="button" className="bt" onClick={onUlang}>Coba lagi</button>}
      </div>
    );
  } else if (!pilihanTp) return null;
  else if (!pilihanTp.tersedia) {
    return <div className="gp-note mute" role="status"><p>Kelas ini belum ada di LAD. Penilaian tetap tersimpan seperti biasa.</p></div>;
  } else {
    const jumlahTp = nilai.tp.length;
    isi = (
      <>
        {PILIHAN_PEMAKAIAN.filter((p) => !(tanpaNanti && p.kunci === 'NANTI')).map((p) => (
          <Fragment key={p.kunci}>
            <label className="pn-opsi">
              <input
                type="radio" name={`${id}-pakai`} checked={nilai.pilihan === p.kunci} disabled={mati}
                onChange={() => onUbah({ ...nilai, pilihan: p.kunci })}
              />
              <span><b>{p.judul}</b><small>{p.ket}</small></span>
            </label>
            {p.kunci === 'TP' && nilai.pilihan === 'TP' && (
              <div className="pn-tp">
                {(pilihanTp.lm ?? []).length === 0 && <p className="pn-ket">Belum ada TP di LAD untuk kelas ini. Tambahkan lewat menu kelas LAD, atau pilih Nanti saja.</p>}
                {(pilihanTp.lm ?? []).length > 0 && (
                  <PilihTp lm={pilihanTp.lm} dipilih={nilai.tp} maks={MAKS_TP_GABUNGAN} mati={mati} onPilih={(tp) => onUbah(ubahTp(nilai, tp))} />
                )}
                {jumlahTp >= 2 && (
                  <fieldset className="pn-cara">
                    <legend>{`${jumlahTp} TP dipilih, angkanya bagaimana?`}</legend>
                    <label className="pn-opsi">
                      <input type="radio" name={`${id}-cara`} checked={nilai.cara !== 'GABUNGAN'} disabled={mati} onChange={() => onUbah({ ...nilai, cara: 'SENDIRI' })} />
                      <span><b>Isi sendiri per TP</b><small>Kolom di LAD mulai kosong.</small></span>
                    </label>
                    <label className="pn-opsi">
                      <input type="radio" name={`${id}-cara`} checked={nilai.cara === 'GABUNGAN'} disabled={mati} onChange={() => onUbah({ ...nilai, cara: 'GABUNGAN' })} />
                      <span><b>Pakai angka gabungan</b><small>Angka yang sama masuk ke semua TP itu.</small></span>
                    </label>
                  </fieldset>
                )}
              </div>
            )}
          </Fragment>
        ))}
      </>
    );
  }

  return (
    <fieldset className="pn-pakai" aria-busy={memuat || undefined}>
      <legend className={sembunyikanJudul ? 'vh' : undefined}>Penilaian ini dipakai untuk apa?</legend>
      {isi}
    </fieldset>
  );
};

PemakaianPenilaian.propTypes = {
  pilihanTp: PropTypes.shape({ tersedia: PropTypes.bool, lm: PropTypes.array }),
  memuat: PropTypes.bool,
  galat: PropTypes.object,
  onUlang: PropTypes.func,
  nilai: PropTypes.shape({ pilihan: PropTypes.string, tp: PropTypes.array, cara: PropTypes.string }).isRequired,
  onUbah: PropTypes.func.isRequired,
  mati: PropTypes.bool,
  tanpaNanti: PropTypes.bool,
  /** Judul grup hanya untuk pembaca layar, bila pemakai sudah punya judul kartu atau jendela. */
  sembunyikanJudul: PropTypes.bool,
};

export default PemakaianPenilaian;
