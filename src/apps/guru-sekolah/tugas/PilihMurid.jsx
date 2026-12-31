// Murid sasaran dari satu kelas (GET offerings/:offering_id/siswa: satu permintaan per kelas): tombol ringkas di
// formulir, jendela kartu nama tiga kolom. Kartu diketuk untuk memilih; inisial berubah menjadi centang.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { useQuery } from '@tanstack/react-query';
import { IconCheck, IconSearch, IconUsers } from '@tabler/icons-react';
import DialogLaporan from 'src/apps/kepala-sekolah/laporan/DialogLaporan';
import { ulangiMuat, uraiGalatNilai } from '../penilaian-bersama/galatPenilaian.js';

const inisial = (nama) => String(nama).split(' ').filter(Boolean).slice(0, 2).map((x) => x.charAt(0)).join('').toUpperCase();

const ringkasMurid = (semua, dipilih) => {
  const nama = semua.filter((m) => dipilih.includes(m.id)).map((m) => m.nama);
  if (dipilih.length === 0) return 'Pilih murid';
  // Murid yang sudah keluar kelas tetap terhitung sampai pilihannya diubah.
  if (nama.length < dipilih.length) return `${dipilih.length} murid dipilih`;
  if (semua.length > 2 && nama.length === semua.length) return `Semua ${nama.length} murid`;
  return nama.length <= 2 ? nama.join(', ') : `${nama.length} murid dipilih`;
};

const PilihMurid = ({ api, userId, offeringId, kelas = '', dipilih, onUbah, mati = false, galat = false }) => {
  const [buka, setBuka] = useState(false);
  const [cari, setCari] = useState('');
  const murid = useQuery({
    queryKey: ['guru-tugas-murid', userId, offeringId],
    queryFn: () => api.muridOffering(offeringId),
    enabled: Boolean(offeringId),
    gcTime: 0,
    retry: ulangiMuat,
  });
  if (!offeringId) return <p className="tg-ket">Pilih kelas dulu.</p>;
  if (murid.isLoading) return <span className="sk" style={{ height: 44, borderRadius: 12 }} aria-busy="true" />;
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
  const penuh = semua.length > 0 && semua.every((m) => terpilih.has(m.id));

  return (
    <>
      <button type="button" className="tg-pm" aria-haspopup="dialog" aria-invalid={galat || undefined} disabled={mati} onClick={() => { setCari(''); setBuka(true); }}>
        <span>{ringkasMurid(semua, dipilih)}</span>
        <IconUsers size={18} stroke={1.8} aria-hidden="true" />
      </button>
      <DialogLaporan
        buka={buka} onTutup={() => setBuka(false)} judul={`Pilih murid ${kelas}`.trim()} keterangan="Tugas hanya dikirim ke murid yang dipilih."
        lebar={680} kelasIsi="tg-dm"
        kaki={(
          <>
            <span aria-live="polite">{`${terpilih.size} dipilih`}</span>
            <button type="button" className="btn-p" onClick={() => setBuka(false)}>Selesai</button>
          </>
        )}
      >
        <div className="tg-om-a">
          <label className="kq">
            <IconSearch size={16} stroke={2} aria-hidden="true" />
            <input className="inp" type="search" placeholder="Cari nama murid" aria-label="Cari nama murid" value={cari} onChange={(e) => setCari(e.target.value)} />
          </label>
          <button type="button" className="btn-s" disabled={mati || semua.length === 0} onClick={() => onUbah(penuh ? [] : semua.map((m) => m.id))}>
            {penuh ? 'Hapus pilihan' : 'Pilih semua'}
          </button>
        </div>
        <div className="tg-orang" role="group" aria-label={`Murid ${kelas}`.trim()}>
          {tampil.map((m) => (
            <button
              key={m.id} type="button" aria-pressed={terpilih.has(m.id)} disabled={mati}
              onClick={() => onUbah(terpilih.has(m.id) ? dipilih.filter((id) => id !== m.id) : [...dipilih, m.id])}
            >
              <i aria-hidden="true"><b>{inisial(m.nama)}</b><IconCheck size={16} stroke={2.6} /></i>
              <span>{m.nama}</span>
            </button>
          ))}
        </div>
        {tampil.length === 0 && <p className="tg-ket">Tidak ada murid dengan nama itu.</p>}
      </DialogLaporan>
    </>
  );
};

PilihMurid.propTypes = {
  api: PropTypes.object.isRequired,
  userId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  offeringId: PropTypes.string,
  kelas: PropTypes.string,
  dipilih: PropTypes.arrayOf(PropTypes.string).isRequired,
  onUbah: PropTypes.func.isRequired,
  mati: PropTypes.bool,
  galat: PropTypes.bool,
};

export default PilihMurid;
