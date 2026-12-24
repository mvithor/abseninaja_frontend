// Tempel dari Excel dengan pratinjau. Teks tempelan hanya ada di memori selama dialog terbuka.
import { useState } from 'react';
import PropTypes from 'prop-types';
import DialogLaporan from 'src/apps/kepala-sekolah/laporan/DialogLaporan';
import { susunTempel } from './tempelNilai';

const DialogTempel = ({ kolom, baris, onTerapkan, onTutup }) => {
  const [mulai, setMulai] = useState(kolom[0].id);
  const [teks, setTeks] = useState('');
  const hasil = susunTempel({ teks, baris, kolom, mulai });
  const diganti = hasil.isi.filter((s) => s.lama !== null && s.lama !== s.baru).length;
  const catatan = [
    hasil.terkunci > 0 ? `${hasil.terkunci} sel bukan sasaran penilaian dan dilewati.` : '',
    hasil.terpotong > 0 ? `${hasil.terpotong} sel di luar tabel dan dilewati.` : '',
  ].filter(Boolean);

  return (
    <DialogLaporan
      buka onTutup={onTutup} judul="Tempel dari Excel" lebar="sm"
      keterangan="Salin angka dari Excel, boleh bersama kolom nama murid. Tanpa nama, baris diisi menurut urutan daftar."
      kaki={(
        <>
          <button type="button" className="btn-s" onClick={onTutup}>Batal</button>
          <button type="button" className="btn-p" disabled={hasil.isi.length === 0} onClick={() => onTerapkan(hasil.isi)}>Masukkan ke tabel</button>
        </>
      )}
    >
      <div className="pn-tempel">
        <label className="pn-bidang">
          <span>Mulai dari kolom</span>
          <select className="sel" value={mulai} onChange={(e) => setMulai(e.target.value)}>
            {kolom.map((k) => <option key={k.id} value={k.id}>{[k.nama, k.judul].filter(Boolean).join(': ')}</option>)}
          </select>
        </label>
        <label className="pn-bidang">
          <span>Tempel di sini</span>
          <textarea className="txa" rows={5} value={teks} onChange={(e) => setTeks(e.target.value)} />
        </label>
        {teks.trim() !== '' && (
          <div role="status">
            <p>{`${hasil.isi.length} nilai akan masuk, ${hasil.pakaiNama ? 'dicocokkan menurut nama' : 'menurut urutan daftar'}.${diganti > 0 ? ` ${diganti} nilai tersimpan akan diganti.` : ''} Nilai belum tersimpan sebelum tombol Simpan ditekan.`}</p>
            {catatan.map((c) => <p key={c}>{c}</p>)}
          </div>
        )}
        {hasil.salah.length > 0 && (
          <ul className="pn-salah-daftar" role="alert">{hasil.salah.map((s) => <li key={s}>{s}</li>)}</ul>
        )}
        {hasil.isi.length > 0 && (
          <ul className="pn-beda">
            {hasil.isi.map((s) => (
              <li key={`${s.muridId}|${s.kolomId}`}>
                <b>{s.nama}</b>
                <span>{`${s.kolom}: ${s.lama === null ? 'kosong' : s.lama} menjadi ${s.baru}`}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </DialogLaporan>
  );
};

DialogTempel.propTypes = {
  kolom: PropTypes.array.isRequired,
  baris: PropTypes.array.isRequired,
  onTerapkan: PropTypes.func.isRequired,
  onTutup: PropTypes.func.isRequired,
};

export default DialogTempel;
