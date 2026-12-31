// Tempel dari Excel satu kelas sekaligus, dengan pratinjau. Guru memilih cara mencocokkan dan penilaian awal; kolom
// Excel berikutnya masuk ke penilaian sesudahnya di KATEGORI YANG SAMA. Teks tempelan hanya ada di memori.
import { useState } from 'react';
import PropTypes from 'prop-types';
import Dropdown from 'src/apps/admin-sekolah/dasbor/umum/Dropdown';
import DialogLaporan from 'src/apps/kepala-sekolah/laporan/DialogLaporan';
import { muridDaftar } from './aturanMatriks';
import { CARA_COCOK, sidikSasaran, susunTempel } from './tempelNilai';

const DialogTempel = ({ kolom, baris, sekarang, mulaiAwal, judulKelas = '', onTerapkan, onTutup }) => {
  // Pilihan guru terikat ke daftar kolom dan murid saat dipilih. Daftar yang berubah (dimuat ulang saat dialog terbuka)
  // membuang pilihan, sehingga penerapan tertahan sampai guru memilih lagi.
  const sidik = sidikSasaran(kolom, baris);
  const [pilihanGuru, setPilihanGuru] = useState({ sidik, cara: '', mulai: mulaiAwal ?? kolom[0].id, berubah: false });
  if (pilihanGuru.sidik !== sidik) setPilihanGuru({ sidik, cara: '', mulai: '', berubah: true });
  const { cara, mulai, berubah } = pilihanGuru;
  const [teks, setTeks] = useState('');
  const awal = kolom.find((k) => k.id === mulai);
  const daftar = muridDaftar(baris, awal);
  const hasil = susunTempel({ teks, baris: daftar, kolom: kolom.filter((k) => k.kategori === awal?.kategori), mulai, cara, sekarang });
  const diganti = hasil.isi.filter((s) => s.lama !== null && String(s.lama) !== String(s.baru)).length;
  const catatan = [
    hasil.terkunci > 0 ? `${hasil.terkunci} sel bukan sasaran penilaian dan dilewati.` : '',
    hasil.terpotong > 0 ? `${hasil.terpotong} angka di luar kategori ini dilewati.` : '',
  ].filter(Boolean);
  const pilihan = [
    [CARA_COCOK.NAMA, 'Kolom pertama berisi nama murid', 'Tiap baris masuk ke murid dengan nama yang sama.'],
    [CARA_COCOK.URUTAN, 'Hanya angka, menurut urutan daftar', `Baris pertama untuk ${(daftar[0] ?? baris[0]).nama}, lalu berurutan ke bawah.`],
  ];
  const namaKolom = (k) => [k.nama, k.judul].filter(Boolean).join(': ');

  return (
    <DialogLaporan
      buka onTutup={onTutup} judul="Tempel dari Excel"
      keterangan={`${judulKelas ? `${judulKelas}. ` : ''}Nilai belum tersimpan sebelum tombol Simpan nilai ditekan.`}
      kaki={(
        <>
          <button type="button" className="btn-t" onClick={onTutup}>Batal</button>
          <button type="button" className="btn-p" disabled={hasil.isi.length === 0} onClick={() => onTerapkan(hasil.isi)}>Masukkan nilai</button>
        </>
      )}
    >
      <div className="pn-tempel">
        {berubah && (!cara || !mulai) && (
          <div className="kx-er" role="alert">
            Daftar penilaian atau murid berubah. Pilih lagi cara mencocokkan dan penilaian awal, lalu periksa pratinjau.
          </div>
        )}
        <fieldset className="pn-cara">
          <legend>Cara mencocokkan</legend>
          {pilihan.map(([k, label, ket]) => (
            <label key={k}>
              <input type="radio" name="pn-cara" checked={cara === k} onChange={() => setPilihanGuru((lama) => ({ ...lama, cara: k }))} />
              <span><b>{label}</b><small>{ket}</small></span>
            </label>
          ))}
        </fieldset>
        <div className="pn-bidang">
          <span>Mulai dari penilaian</span>
          <Dropdown
            abaikanPilihUlang
            id="nl-mulai" label="Mulai dari penilaian" teks={awal ? namaKolom(awal) : 'Pilih penilaian'} cari teksCari="Cari penilaian"
            opsi={kolom.map((k) => ({ nilai: k.id, teks: k.nama, sub: k.judul || undefined, q: namaKolom(k), dipilih: k.id === mulai }))}
            onPilih={(id) => setPilihanGuru((lama) => ({ ...lama, mulai: id }))}
          />
          <small>Kolom Excel berikutnya masuk ke penilaian sesudahnya di kategori yang sama.</small>
        </div>
        <label className="pn-bidang">
          <span>Tempel di sini</span>
          <textarea className="txa" rows={5} placeholder="Salin sel di Excel, lalu tempel di sini" value={teks} onChange={(e) => setTeks(e.target.value)} />
        </label>
        {teks.trim() !== '' && (
          <div role="status">
            <p>{cara && mulai
              ? `${hasil.isi.length} nilai akan masuk.${diganti > 0 ? ` ${diganti} nilai yang sudah terisi akan diganti.` : ''}`
              : `Pilih dulu ${cara ? 'penilaian awal' : 'cara mencocokkan'}.`}</p>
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
  mulaiAwal: PropTypes.string,
  judulKelas: PropTypes.string,
  onTerapkan: PropTypes.func.isRequired,
  onTutup: PropTypes.func.isRequired,
};

export default DialogTempel;
