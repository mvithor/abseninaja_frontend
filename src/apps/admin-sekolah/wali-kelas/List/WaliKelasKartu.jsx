// Kartu guru per kelas (rancangan .wlk-kartu): wali kelas, jurusan, jumlah murid. Kelas tanpa wali tetap tampil.
import PropTypes from 'prop-types';
import { muridKelas, teksAngka } from '../../data-sekolah/aturan.js';
import { BelumAda, Inisial, NamaGelar, TombolIkon } from '../../data-sekolah/bagian.jsx';

const WaliKelasKartu = ({
  daftar, tampilJurusan = false, tanpaKontak = false, bacaSaja = false, onTambah, onEdit, onHapus,
}) => (
  <ul className="ds-wali">
    {daftar.map(({ kunci, kelas, wali }) => {
      const nama = wali?.nama_wali_kelas;
      const namaKelas = kelas.nama_kelas || 'Tidak ditemukan';
      return (
        <li key={kunci}>
          <div className="ds-orang">
            <Inisial nama={nama} />
            <span>
              <b>{nama ? <NamaGelar nama={nama} /> : <BelumAda />}</b>
              <small>Wali kelas {namaKelas}</small>
            </span>
          </div>
          <p>
            {tampilJurusan && <>{kelas.Jurusan?.nama ?? '-'}<br /></>}
            {teksAngka(muridKelas(kelas))} murid
            {!tanpaKontak && wali && <><br />{wali.nomor_telepon || 'Tidak tersedia'}</>}
          </p>
          {!bacaSaja && (
            <div className="ds-wali-kaki">
              {wali ? (
                <>
                  <TombolIkon nama="revisi" label={`Ubah wali kelas ${namaKelas}`} onClick={() => onEdit(wali.id)} />
                  <TombolIkon nama="hapus" bahaya label={`Hapus wali kelas ${namaKelas}`} onClick={() => onHapus(wali.id)} />
                </>
              ) : (
                <TombolIkon nama="tambah" label={`Tetapkan wali kelas ${namaKelas}`} onClick={onTambah} />
              )}
            </div>
          )}
        </li>
      );
    })}
  </ul>
);

WaliKelasKartu.propTypes = {
  daftar: PropTypes.arrayOf(PropTypes.shape({
    kunci: PropTypes.string.isRequired, kelas: PropTypes.object.isRequired, wali: PropTypes.object,
  })).isRequired,
  tampilJurusan: PropTypes.bool,
  tanpaKontak: PropTypes.bool,
  bacaSaja: PropTypes.bool,
  onTambah: PropTypes.func.isRequired,
  onEdit: PropTypes.func.isRequired,
  onHapus: PropTypes.func.isRequired,
};

export default WaliKelasKartu;
