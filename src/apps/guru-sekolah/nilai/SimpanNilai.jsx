// Tombol simpan yang menempel (satu baris per kolom yang berubah), pesan hasil, daftar beda sesudah 409, peringatan
// nilai pertama tugas, dan konfirmasi sebelum meninggalkan isian.
import PropTypes from 'prop-types';
import DialogLaporan from 'src/apps/kepala-sekolah/laporan/DialogLaporan';
import DialogTinggalkan from '../penilaian-bersama/DialogTinggalkan';

const sebut = (angka) => (angka === null || angka === undefined || angka === '' ? 'tanpa nilai' : `nilai ${angka}`);

const SimpanNilai = ({ isian }) => (
  <>
    {isian.hasil?.jenis === 'galat' && <div className="kx-er pn-pesan" role="alert">{isian.hasil.pesan}</div>}
    {isian.hasil && isian.hasil.jenis !== 'galat' && (
      <div className={`gp-note pn-pesan ${isian.hasil.jenis === 'berhasil' ? 'strong' : 'mute'}`} role="status"><p>{isian.hasil.pesan}</p></div>
    )}
    {isian.tertunda.length > 0 && (
      <div className="pn-kaki pn-kaki-kolom">
        {isian.tertunda.map((k) => (
          <div key={k.id}>
            <span className="pn-jumlah">{`${k.nama}: ${k.jumlah} murid belum disimpan`}</span>
            <button type="button" className="btn-t" disabled={Boolean(isian.mengirim)} onClick={() => isian.batalkan(k.id)}>Batalkan</button>
            <button type="button" className="btn-p" disabled={Boolean(isian.mengirim)} aria-label={`Simpan ${k.nama}`} onClick={() => isian.simpan(k.id)}>
              {isian.mengirim === k.id ? 'Menyimpan...' : `Simpan ${k.nama}`}
            </button>
          </div>
        ))}
      </div>
    )}

    <DialogLaporan
      buka={Boolean(isian.konflik)} onTutup={isian.tutupKonflik} judul="Nilai sudah diubah di tempat lain"
      keterangan={`${isian.konflik?.nama ?? ''}: belum ada yang tersimpan. Pilih nilai yang dipakai.`}
      kaki={(
        <>
          <button type="button" className="btn-s" disabled={Boolean(isian.mengirim)} onClick={isian.pakaiTersimpan}>Pakai nilai tersimpan</button>
          <button type="button" className="btn-p" disabled={Boolean(isian.mengirim)} onClick={isian.pakaiIsianSaya}>Pakai isian saya</button>
        </>
      )}
    >
      <ul className="pn-beda">
        {(isian.konflik?.daftar ?? []).map((k) => (
          <li key={k.id}>
            <b>{k.nama}</b>
            <span>{`Tersimpan: ${sebut(k.tersimpan)}`}</span>
            <span>{`Isian saya: ${k.isian === '' ? 'nilai dikosongkan' : sebut(k.isian)}`}</span>
          </li>
        ))}
      </ul>
    </DialogLaporan>

    <DialogLaporan
      buka={Boolean(isian.tanya)} onTutup={isian.batalTanya} judul="Simpan nilai pertama?"
      keterangan="Nilai langsung terlihat oleh murid dan wali. Sesudah nilai pertama tersimpan, tenggat, judul, dan nilai maksimal tugas tidak bisa diubah."
      kaki={(
        <>
          <button type="button" className="btn-s" onClick={isian.batalTanya}>Belum</button>
          <button type="button" className="btn-p" onClick={isian.lanjutSimpan}>Simpan nilai</button>
        </>
      )}
    />
    <DialogTinggalkan tahan={isian.tahan} />
  </>
);

SimpanNilai.propTypes = { isian: PropTypes.object.isRequired };

export default SimpanNilai;
