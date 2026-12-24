// "Pilih pengganti" dari baris "Perlu pengganti": tanggal, guru, dan jamnya sudah tetap, tinggal memilih pengganti.
// Sesi tanggal itu tetap diperiksa: kalender bisa diubah sesudah daftar dibaca.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { useSelector } from 'react-redux';
import { useQuery } from '@tanstack/react-query';
import axiosInstance from '../../../utils/axiosInstance.js';
import { formatTanggal } from '../../agenda-akademik/aturanAgenda.js';
import { Galat } from '../dasbor/umum/Isian.jsx';
import { kunciSesiTanggal, opsiSesiTanggal } from './api.js';
import { jam, rentangJam } from './aturan.js';
import { DialogPengganti, IsianAlasan } from './bagianDialog.jsx';
import PilihKandidat from './PilihKandidat.jsx';
import useKandidat from './useKandidat.js';
import useTunjuk from './useTunjuk.js';

const DialogPilihPengganti = ({ awal, onTutup, onBerhasil }) => {
  const userId = useSelector((state) => state.user?.userId);
  const [alasan, setAlasan] = useState('');
  const sesiHari = useQuery(opsiSesiTanggal(axiosInstance, userId, awal.tanggal));
  const libur = sesiHari.data?.keadaan === 'libur';
  const siap = Boolean(sesiHari.data) || sesiHari.isError;
  const sesi = siap && !libur ? awal.sesi : [];
  const kandidat = useKandidat({ tanggal: awal.tanggal, jadwalIds: sesi });

  const { kirim, galat, simpan } = useTunjuk({
    // Guru asal ditentukan server dari jamnya; `guruId` hanya untuk pemeriksaan isian.
    isian: { tanggal: awal.tanggal, guruId: 'baris', sesi, alasan, penggantiId: kandidat.idSah, berizin: kandidat.guruAsal?.berizin },
    namaAsal: awal.guruNama,
    kandidat,
    muatUlangLain: (queryClient) => queryClient.invalidateQueries({ queryKey: kunciSesiTanggal(userId, awal.tanggal) }),
    onBerhasil,
  });
  const lepasGalat = () => { if (!kirim.mengirim) kirim.hapusGalat(); };

  const [pertama] = awal.blok;
  const satu = awal.blok.length === 1;
  const jumlah = awal.blok.reduce((n, b) => n + (b.jumlah_jam ?? b.jadwal_ids?.length ?? 0), 0);
  const rincian = satu ? rentangJam(pertama) : awal.blok.map((b) => `${jam(b.jam_mulai)} ${b.kelas || '-'}`).join(', ');
  const ket = sesiHari.data?.keteranganLibur;
  let petunjuk = 'Memuat jam pelajaran';
  if (libur) petunjuk = `Tanggal ini libur${ket ? ` (${ket})` : ''}. Tidak ada jam pelajaran.`;

  return (
    <DialogPengganti
      judul="Pilih pengganti"
      sub={formatTanggal(awal.tanggal)}
      tombol="Tunjuk pengganti"
      kirim={kirim}
      tunggu={kandidat.memeriksa}
      onKirim={simpan}
      onTutup={onTutup}
    >
      <div className="gg-subjek" id="piket-subjek">
        <b>{satu ? `${pertama.kelas || '-'}, ${pertama.mata_pelajaran || '-'}` : `${jumlah} jam pelajaran`}</b>
        <small>{`${rincian}, menggantikan ${awal.guruNama || '-'}`}</small>
        <Galat>{galat.tanggal}</Galat>
        <Galat>{galat.sesi}</Galat>
      </div>
      <PilihKandidat
        kandidat={kandidat}
        tanggal={awal.tanggal}
        onPilih={(id) => { lepasGalat(); kandidat.pilih(id); }}
        galat={galat.pengganti}
        petunjuk={petunjuk}
      />
      <IsianAlasan guruAsal={kandidat.guruAsal} nilai={alasan} onUbah={(teks) => { lepasGalat(); setAlasan(teks); }} galat={galat.alasan} />
    </DialogPengganti>
  );
};

DialogPilihPengganti.propTypes = {
  awal: PropTypes.shape({
    tanggal: PropTypes.string.isRequired, guruNama: PropTypes.string, sesi: PropTypes.array.isRequired, blok: PropTypes.array.isRequired,
  }).isRequired,
  onTutup: PropTypes.func.isRequired,
  onBerhasil: PropTypes.func.isRequired,
};

export default DialogPilihPengganti;
