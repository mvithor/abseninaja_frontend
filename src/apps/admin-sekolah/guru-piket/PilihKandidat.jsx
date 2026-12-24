// Daftar calon guru pengganti berpencarian; keadaan dan permintaannya dari `useKandidat`.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { Galat } from '../dasbor/umum/Isian.jsx';
import Ikon from '../../../components/ui/Ikon.jsx';
import { GalatMuatan, Label } from './bagianDialog.jsx';
import { keteranganKandidat } from './aturan.js';
import usePiketPada from './usePiketPada.js';

const INFO = 'Hanya guru yang bisa menggantikan di semua jam yang dipilih. Urutannya: mata pelajaran sama, penggantian paling sedikit, lalu jam mengajar paling sedikit.';

/** `tanggal` untuk tanda Piket; `petunjuk` tampil selagi jamnya belum bisa dipakai. */
const PilihKandidat = ({ kandidat, tanggal, onPilih, galat, petunjuk = 'Pilih jam pelajaran dulu.', kosong = 'Tidak ada guru yang dapat dipilih pada jam itu.' }) => {
  const { ids, daftar, kueri, menunggu, terpilih } = kandidat;
  const [cari, setCari] = useState('');
  const piket = usePiketPada(tanggal, Boolean(ids));
  const q = cari.trim().toLowerCase();
  const cocok = daftar.filter((k) => !q || String(k.nama ?? '').toLowerCase().includes(q));

  let isi;
  if (!ids) isi = <p className="gg-petunjuk">{petunjuk}</p>;
  else if (kueri.isError && !menunggu && !kueri.data) isi = <GalatMuatan kueri={kueri} />;
  else if (menunggu || kueri.isPending) isi = <p className="gg-petunjuk" role="status">Memuat kandidat</p>;
  else if (daftar.length === 0) isi = <p className="gg-petunjuk">{kosong}</p>;
  else {
    isi = (
      <>
        <label className="wcari">
          <Ikon nama="cari" s={18} />
          <input type="search" value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Cari nama guru" aria-label="Cari nama guru pengganti" />
        </label>
        <div className="gg-ls" role="radiogroup" aria-label="Guru pengganti">
          {cocok.map((k) => {
            const id = String(k.pegawai_id);
            const tanda = [k.sama_mapel === true && 'Mapel sama', (k.piket === true || piket.has(id)) && 'Piket'].filter(Boolean).join(', ');
            const ket = keteranganKandidat(k);
            return (
              <button
                key={id}
                id={`piket-pengganti-o-${id}`}
                type="button"
                className="gg-op"
                role="radio"
                aria-checked={id === String(terpilih?.pegawai_id)}
                onClick={() => onPilih(id)}
              >
                <i aria-hidden="true" />
                <span><b>{k.nama || '-'}</b>{ket && <small>{ket}</small>}</span>
                {tanda && <em>{tanda}</em>}
              </button>
            );
          })}
          {cocok.length === 0 && <p className="gg-nihil">Tidak ada guru dengan nama itu.</p>}
        </div>
      </>
    );
  }

  return (
    <div className="gg-f" id="piket-pengganti">
      <Label teks="Guru pengganti" info={INFO} sumber="Jadwal pelajaran, izin pegawai, dan daftar penggantian" />
      {isi}
      {/* Gagal mengambil ulang: daftar lama tetap tampil, tetapi tidak bisa dikirim. */}
      {ids && !menunggu && kueri.isError && kueri.data && <GalatMuatan kueri={kueri} />}
      <Galat>{galat}</Galat>
    </div>
  );
};

PilihKandidat.propTypes = {
  kandidat: PropTypes.shape({
    ids: PropTypes.string, daftar: PropTypes.array, kueri: PropTypes.object, menunggu: PropTypes.bool, terpilih: PropTypes.object,
  }).isRequired,
  tanggal: PropTypes.string.isRequired,
  onPilih: PropTypes.func.isRequired,
  galat: PropTypes.string,
  petunjuk: PropTypes.string,
  kosong: PropTypes.string,
};

export default PilihKandidat;
