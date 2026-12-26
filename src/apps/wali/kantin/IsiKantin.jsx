// Isi halaman Kantin untuk SATU anak; dipasang dengan `key` id anak agar dialog, saringan, dan pesan tidak terbawa ke
// anak lain.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { Snackbar } from '@mui/material';
import { Galat, Rangka } from 'src/apps/wali/data-anak/Keadaan';
import DialogBatas from './DialogBatas';
import RincianTransaksi from './RincianTransaksi';
import RingkasanDompet from './RingkasanDompet';
import Riwayat from './Riwayat';
import { pesanBaca } from './dataKantin';
import { useDompetAnak } from './useKantinWali';
import './kantin.css';

const IsiKantin = ({ anak, muatAnak }) => {
  const q = useDompetAnak(anak.id);
  const data = q.data;
  const [ubahBatas, setUbahBatas] = useState(false);
  const [transaksi, setTransaksi] = useState(null);
  const [tersimpan, setTersimpan] = useState(false);
  const basi = Boolean(data && q.isError);
  const muatUlang = () => {
    // Anak yang sudah dilepas akan hilang dari daftar sesudah daftar anak dimuat ulang.
    if (q.error?.response?.status === 404) muatAnak();
    q.refetch();
  };

  if (q.isPending) return <Rangka tinggi={[190, 280]} />;
  if (!data) return <Galat pesan={pesanBaca(q.error, 'Data dompet gagal dimuat.')} onAksi={muatUlang} />;

  // `??` tidak cukup: zona kosong pun membuat pemformat waktu menampilkan ISO mentah.
  const zona = data.zona_waktu || 'Asia/Jakarta';

  return (
    <>
      {basi && <Galat pesan={`${pesanBaca(q.error)} Angka di bawah mungkin belum terbaru.`} onAksi={muatUlang} />}
      <RingkasanDompet data={data} onUbah={() => setUbahBatas(true)} />
      {data.dompet && (
        <Riwayat siswaId={anak.id} zona={zona} daftarKantin={data.daftar_kantin} muatAnak={muatAnak} onPilih={setTransaksi} />
      )}
      {ubahBatas && (
        <DialogBatas
          siswaId={anak.id}
          data={data}
          basi={basi}
          memeriksa={q.isFetching}
          menunggu={q.fetchStatus === 'paused'}
          terbacaPada={q.dataUpdatedAt}
          onPeriksa={muatUlang}
          onTutup={() => setUbahBatas(false)}
          onTersimpan={() => { setUbahBatas(false); setTersimpan(true); }}
        />
      )}
      {transaksi !== null && (
        <RincianTransaksi siswaId={anak.id} id={transaksi} zona={zona} onTutup={() => setTransaksi(null)} />
      )}
      <Snackbar
        open={tersimpan}
        autoHideDuration={4000}
        onClose={() => setTersimpan(false)}
        message="Batas harian tersimpan."
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      />
    </>
  );
};

IsiKantin.propTypes = { anak: PropTypes.shape({ id: PropTypes.string.isRequired }).isRequired, muatAnak: PropTypes.func.isRequired };

export default IsiKantin;
