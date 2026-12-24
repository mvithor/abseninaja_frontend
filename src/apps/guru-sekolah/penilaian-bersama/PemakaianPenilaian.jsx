// Pemilih "Penilaian ini dipakai untuk apa?" (kontrak bagian 8). Kelas yang belum ada di LAD: pemilih disembunyikan dan
// penilaian disimpan seperti biasa. Sekolah atau akun tanpa LAD (403/404): tidak ditampilkan sama sekali.
import { useId } from 'react';
import PropTypes from 'prop-types';
import { uraiGalatNilai } from './galatPenilaian.js';
import { MAKS_TP_GABUNGAN, PILIHAN_PEMAKAIAN, ubahTp } from './aturanPemakaian.js';

const PemakaianPenilaian = ({
  pilihanTp, memuat = false, galat = null, onUlang, nilai, onUbah, mati = false, tanpaNanti = false,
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
          <label key={p.kunci} className="pn-opsi">
            <input
              type="radio" name={`${id}-pakai`} checked={nilai.pilihan === p.kunci} disabled={mati}
              onChange={() => onUbah({ ...nilai, pilihan: p.kunci })}
            />
            <span><b>{p.judul}</b><small>{p.ket}</small></span>
          </label>
        ))}
        {nilai.pilihan === 'TP' && (
          <div className="pn-tp">
            {(pilihanTp.lm ?? []).length === 0 && <p className="pn-ket">Belum ada TP di LAD untuk kelas ini. Tambahkan lewat menu kelas LAD, atau pilih Nanti saja.</p>}
            {(pilihanTp.lm ?? []).map((lm) => (
              <fieldset key={lm.id} className="pn-lm">
                <legend>{lm.nama}</legend>
                {lm.tp.map((tp) => {
                  const dipilih = nilai.tp.some((t) => t.id === tp.id);
                  return (
                    <label key={tp.id}>
                      <input
                        type="checkbox" checked={dipilih} disabled={mati || (!dipilih && jumlahTp >= MAKS_TP_GABUNGAN)}
                        onChange={() => onUbah(ubahTp(nilai, tp))}
                      />
                      <span><b>{tp.kode}</b>{` ${tp.rumusan}`}</span>
                    </label>
                  );
                })}
              </fieldset>
            ))}
            {jumlahTp >= 2 && (
              <fieldset className="pn-lm">
                <legend>{`${jumlahTp} TP dipilih, angkanya bagaimana?`}</legend>
                <label>
                  <input type="radio" name={`${id}-cara`} checked={nilai.cara !== 'GABUNGAN'} disabled={mati} onChange={() => onUbah({ ...nilai, cara: 'SENDIRI' })} />
                  <span><b>Isi sendiri per TP</b>. Kolom di LAD mulai kosong.</span>
                </label>
                <label>
                  <input type="radio" name={`${id}-cara`} checked={nilai.cara === 'GABUNGAN'} disabled={mati} onChange={() => onUbah({ ...nilai, cara: 'GABUNGAN' })} />
                  <span><b>Pakai angka gabungan</b>. Angka yang sama masuk ke semua TP itu.</span>
                </label>
              </fieldset>
            )}
          </div>
        )}
      </>
    );
  }

  return (
    <fieldset className="pn-pakai" aria-busy={memuat || undefined}>
      <legend>Penilaian ini dipakai untuk apa?</legend>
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
};

export default PemakaianPenilaian;
