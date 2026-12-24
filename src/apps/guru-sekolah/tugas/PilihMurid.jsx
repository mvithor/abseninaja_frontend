// Memilih murid sasaran dari satu kelas (GET offerings/:offering_id/siswa: satu permintaan per kelas).
import { useState } from 'react';
import PropTypes from 'prop-types';
import { useQuery } from '@tanstack/react-query';
import { ulangiMuat, uraiGalatNilai } from '../penilaian-bersama/galatPenilaian.js';

const PilihMurid = ({ api, userId, offeringId, dipilih, onUbah, mati = false }) => {
  const [cari, setCari] = useState('');
  const murid = useQuery({
    queryKey: ['guru-tugas-murid', userId, offeringId],
    queryFn: () => api.muridOffering(offeringId),
    enabled: Boolean(offeringId),
    gcTime: 0,
    retry: ulangiMuat,
  });
  if (!offeringId) return <p className="pn-ket">Pilih kelas dulu.</p>;
  if (murid.isLoading) return <span className="sk" style={{ height: 120, borderRadius: 12 }} aria-busy="true" />;
  if (murid.isError) {
    return (
      <div className="kx-er" role="alert">
        <div>{uraiGalatNilai(murid.error).pesan}</div>
        <button type="button" className="bt" onClick={() => murid.refetch()}>Coba lagi</button>
      </div>
    );
  }
  const semua = murid.data?.data ?? [];
  const terpilih = new Set(dipilih);
  const kata = cari.trim().toLowerCase();
  const tampil = kata ? semua.filter((m) => m.nama.toLowerCase().includes(kata)) : semua;

  return (
    <div className="tg-murid">
      <div className="tg-murid-atas">
        <span aria-live="polite">{`${terpilih.size} dari ${semua.length} murid dipilih`}</span>
        {terpilih.size > 0 && <button type="button" className="bt tolak" disabled={mati} onClick={() => onUbah([])}>Kosongkan</button>}
      </div>
      <input className="inp" type="search" placeholder="Cari nama murid" aria-label="Cari nama murid" value={cari} onChange={(e) => setCari(e.target.value)} />
      <ul>
        {tampil.map((m) => (
          <li key={m.id}>
            <label>
              <input
                type="checkbox" checked={terpilih.has(m.id)} disabled={mati}
                onChange={() => onUbah(terpilih.has(m.id) ? dipilih.filter((id) => id !== m.id) : [...dipilih, m.id])}
              />
              <span>{m.nama}</span>
            </label>
          </li>
        ))}
      </ul>
      {tampil.length === 0 && <p className="pn-ket">Tidak ada murid dengan nama itu.</p>}
    </div>
  );
};

PilihMurid.propTypes = {
  api: PropTypes.object.isRequired,
  userId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  offeringId: PropTypes.string,
  dipilih: PropTypes.arrayOf(PropTypes.string).isRequired,
  onUbah: PropTypes.func.isRequired,
  mati: PropTypes.bool,
};

export default PilihMurid;
