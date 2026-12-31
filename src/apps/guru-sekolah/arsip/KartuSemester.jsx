// Satu semester (rancangan gaListB): kepala dengan jumlah berkas tersedia, baris berkas, lalu baris yang belum tersedia
// bila diminta. Hanya 8 baris tersedia pertama yang tampil sampai "Tampilkan semua". Tag "Berjalan" tidak dipasang:
// backend arsip tidak menyebut semester yang sedang berjalan.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { TiGuru } from '../desain/IkonGuru';
import BarisBerkas from './BarisBerkas';
import BarisPaket from './BarisPaket';

export const BATAS_BARIS = 8;

const KartuSemester = ({ kelompok, jumlahJenis, berjalan = null, dikunci = false, onUnduh, perangkat = {}, zip = null }) => {
  const [semua, setSemua] = useState(false);
  const tampil = semua ? kelompok.baris : kelompok.baris.slice(0, BATAS_BARIS);
  const idJudul = `ga-sm-${kelompok.id}`;
  const baris = (u) => (u.t === 'p'
    ? (
      <BarisPaket
        key={u.kunci}
        paket={u}
        jumlahJenis={jumlahJenis}
        berjalan={perangkat.berjalan}
        onUnduh={perangkat.unduh}
        onLihat={perangkat.lihat}
        zip={zip}
      />
    )
    : (
      <BarisBerkas
        key={u.kunci}
        unit={u}
        sedang={berjalan === u.kunci}
        dikunci={dikunci}
        pilih={Boolean(zip)}
        onUnduh={onUnduh}
      />
    ));
  return (
    <section className="kt ga-card" aria-labelledby={idJudul}>
      <div className="ga-hd">
        <TiGuru nama="fold" />
        <div>
          <h2 id={idJudul}>{kelompok.judul}</h2>
          <p className="kx-sb">{`${kelompok.tersedia} berkas tersedia`}</p>
        </div>
      </div>
      <ul className="ga-ls">
        {tampil.map(baris)}
        {kelompok.belum.map(baris)}
      </ul>
      {kelompok.baris.length > BATAS_BARIS && (
        <div className="ga-ft">
          <button type="button" className="kx-lk" aria-expanded={semua} onClick={() => setSemua((s) => !s)}>
            {semua ? 'Tampilkan lebih sedikit' : `Tampilkan semua ${kelompok.baris.length} berkas`}
          </button>
        </div>
      )}
    </section>
  );
};

KartuSemester.propTypes = {
  kelompok: PropTypes.shape({
    id: PropTypes.string.isRequired, judul: PropTypes.string.isRequired, tersedia: PropTypes.number.isRequired,
    baris: PropTypes.array.isRequired, belum: PropTypes.array.isRequired,
  }).isRequired,
  jumlahJenis: PropTypes.number,
  berjalan: PropTypes.string,
  dikunci: PropTypes.bool,
  onUnduh: PropTypes.func,
  // Unduhan dan pratinjau perangkat ajar: pembatasnya terpisah dari rekap (rute perangkat tanpa pembatas laju).
  perangkat: PropTypes.shape({ berjalan: PropTypes.string, unduh: PropTypes.func, lihat: PropTypes.func }),
  // Pilih banyak dan ZIP perangkat ajar; `null` bila server belum mendukung.
  zip: PropTypes.object,
};

export default KartuSemester;
