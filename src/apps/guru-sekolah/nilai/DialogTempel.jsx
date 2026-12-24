// Tempel dari Excel dengan pratinjau. Guru memilih cara mencocokkan lebih dulu. Teks tempelan hanya ada di memori selama
// dialog terbuka.
import { useState } from 'react';
import PropTypes from 'prop-types';
import DialogLaporan from 'src/apps/kepala-sekolah/laporan/DialogLaporan';
import { CARA_COCOK, susunTempel } from './tempelNilai';

const DialogTempel = ({ kolom, baris, sekarang, onTerapkan, onTutup }) => {
  const [mulai, setMulai] = useState(kolom[0].id);
  const [cara, setCara] = useState('');
  const [teks, setTeks] = useState('');
  const hasil = susunTempel({ teks, baris, kolom, mulai, cara, sekarang });
  const diganti = hasil.isi.filter((s) => s.lama !== null && String(s.lama) !== String(s.baru)).length;
  const catatan = [
    hasil.terkunci > 0 ? `${hasil.terkunci} sel bukan sasaran penilaian dan dilewati.` : '',
    hasil.terpotong > 0 ? `${hasil.terpotong} sel di luar tabel dan dilewati.` : '',
  ].filter(Boolean);
  const pilihan = [
    [CARA_COCOK.NAMA, 'Kolom pertama berisi nama murid', 'Tiap baris masuk ke murid dengan nama yang sama persis.'],
    [CARA_COCOK.URUTAN, 'Hanya angka, menurut urutan daftar', `Baris pertama untuk ${baris[0].nama}, lalu berurutan ke bawah.`],
  ];

  return (
    <DialogLaporan
      buka onTutup={onTutup} judul="Tempel dari Excel" lebar="sm" keterangan="Nilai belum tersimpan sebelum tombol Simpan ditekan."
      kaki={(
        <>
          <button type="button" className="btn-s" onClick={onTutup}>Batal</button>
          <button type="button" className="btn-p" disabled={hasil.isi.length === 0} onClick={() => onTerapkan(hasil.isi)}>Masukkan ke tabel</button>
        </>
      )}
    >
      <div className="pn-tempel">
        <fieldset className="pn-cara">
          <legend>Cara mencocokkan</legend>
          {pilihan.map(([k, label, ket]) => (
            <label key={k}>
              <input type="radio" name="pn-cara" checked={cara === k} onChange={() => setCara(k)} />
              <span><b>{label}</b><small>{ket}</small></span>
            </label>
          ))}
        </fieldset>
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
            <p>{cara
              ? `${hasil.isi.length} nilai akan masuk.${diganti > 0 ? ` ${diganti} nilai yang sudah terisi akan diganti.` : ''}`
              : 'Pilih dulu cara mencocokkan.'}</p>
            {catatan.map((c) => <p key={c}>{c}</p>)}
          </div>
        )}
        {hasil.salah.length > 0 && (
          <ul className="pn-salah-daftar" role="alert">
            {/* Daftar hasil hitung ulang tiap ketikan: urutan adalah identitasnya. */}
            {hasil.salah.map((s, i) => <li key={`${i}-${s}`}>{s}</li>)}
          </ul>
        )}
        {hasil.isi.length > 0 && (
          <ul className="pn-beda">
            {hasil.isi.map((s) => (
              <li key={`${s.muridId}|${s.kolomId}`}>
                <b>{s.nama}</b>
                <span>{`${s.kolom}: ${s.lama === null ? 'kosong' : s.lama}${s.belumDisimpan ? ' (belum disimpan)' : ''} menjadi ${s.baru}`}</span>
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
  sekarang: PropTypes.func,
  onTerapkan: PropTypes.func.isRequired,
  onTutup: PropTypes.func.isRequired,
};

export default DialogTempel;
