// Satu tombol simpan yang menempel (jumlah nilai yang berubah), pesan hasil, daftar beda sesudah 409, peringatan nilai
// pertama tugas, dan konfirmasi sebelum meninggalkan isian.
import PropTypes from 'prop-types';
import DialogLaporan from 'src/apps/kepala-sekolah/laporan/DialogLaporan';
import BilahSimpan from '../desain/BilahSimpan';
import DialogTinggalkan from '../penilaian-bersama/DialogTinggalkan';
import useFokusSesudahBentrok from '../penilaian-bersama/useFokusSesudahBentrok.js';

const sebut = (angka) => (angka === null || angka === undefined || angka === '' ? 'tanpa nilai' : `nilai ${angka}`);

const SimpanNilai = ({ isian }) => {
  useFokusSesudahBentrok(Boolean(isian.konflik), isian.mengirim);
  return (
    <>
      {isian.hasil?.jenis === 'galat' && <div className="kx-er pn-pesan" role="alert">{isian.hasil.pesan}</div>}
      {isian.hasil && isian.hasil.jenis !== 'galat' && (
        <div className={`gp-note pn-pesan ${isian.hasil.jenis === 'berhasil' ? 'strong' : 'mute'}`} role="status"><p>{isian.hasil.pesan}</p></div>
      )}
      {isian.jumlah > 0 && (
        <BilahSimpan
          jumlah={isian.jumlah} satuan="nilai" mengirim={isian.mengirim} onSimpan={() => isian.simpan()} onBatal={() => isian.batalkan()}
        />
      )}

      <DialogLaporan
        buka={Boolean(isian.konflik)} onTutup={isian.tutupKonflik} judul="Nilai sudah diubah di tempat lain"
        keterangan={`${isian.konflik?.nama ?? ''}: belum ada yang tersimpan. Pilih nilai yang dipakai.`}
        kaki={(
          <>
            <button type="button" className="btn-s" disabled={isian.mengirim} onClick={isian.pakaiTersimpan}>Pakai nilai tersimpan</button>
            <button type="button" className="btn-p" disabled={isian.mengirim} onClick={isian.pakaiIsianSaya}>Pakai isian saya</button>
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
};

SimpanNilai.propTypes = { isian: PropTypes.object.isRequired };

export default SimpanNilai;
