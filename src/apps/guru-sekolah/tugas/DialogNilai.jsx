// Dialog seputar simpan nilai: daftar yang berbeda sesudah 409, peringatan nilai pertama, dan konfirmasi meninggalkan
// isian. Isinya sama dengan daftar nilai menu Penilaian.
import PropTypes from 'prop-types';
import DialogLaporan from 'src/apps/kepala-sekolah/laporan/DialogLaporan';
import DialogTinggalkan from '../penilaian-bersama/DialogTinggalkan';
import useFokusSesudahBentrok from '../penilaian-bersama/useFokusSesudahBentrok.js';
import { teksAngka } from '../penilaian-bersama/aturanNilai.js';

const sebutNilai = (angka, catatan) => [
  angka === null || angka === undefined ? 'tanpa nilai' : `nilai ${angka}`,
  catatan ? `catatan "${catatan}"` : '',
].filter(Boolean).join(', ');

const DialogNilai = ({ isian }) => {
  useFokusSesudahBentrok(Boolean(isian.konflik), isian.mengirim);
  return (
    <>
      <DialogLaporan
        buka={Boolean(isian.konflik)} onTutup={isian.tutupKonflik} judul="Nilai sudah diubah di tempat lain"
        keterangan="Belum ada yang tersimpan. Pilih nilai yang dipakai."
        kaki={(
          <>
            <button type="button" className="btn-s" disabled={isian.mengirim} onClick={isian.pakaiTersimpan}>Pakai nilai tersimpan</button>
            <button type="button" className="btn-p" disabled={isian.mengirim} onClick={isian.pakaiIsianSaya}>Pakai isian saya</button>
          </>
        )}
      >
        <ul className="pn-beda">
          {(isian.konflik ?? []).map((k) => (
            <li key={k.id}>
              <b>{k.nama}</b>
              <span>{`Tersimpan: ${sebutNilai(k.tersimpan.angka, k.tersimpan.catatan)}`}</span>
              <span>{`Isian saya: ${[
                k.isian.angka !== undefined ? `nilai ${k.isian.angka === '' ? 'dikosongkan' : k.isian.angka}` : `nilai ${teksAngka(k.tersimpan.angka) || 'kosong'} (tidak diubah)`,
                k.isian.catatan !== undefined ? `catatan "${k.isian.catatan}"` : '',
              ].filter(Boolean).join(', ')}`}</span>
            </li>
          ))}
        </ul>
      </DialogLaporan>
      <DialogLaporan
        buka={isian.tanya} onTutup={isian.batalTanya} judul="Simpan nilai pertama?" keterangan={isian.ingatPertama}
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

DialogNilai.propTypes = { isian: PropTypes.object.isRequired };

export default DialogNilai;
