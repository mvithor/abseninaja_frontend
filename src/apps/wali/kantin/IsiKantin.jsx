// Isi halaman Kantin untuk SATU anak; dipasang dengan `key` id anak agar dialog, saringan, dan pesan tidak terbawa ke
// anak lain.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { Snackbar } from '@mui/material';
import { ISI_SALDO_DARING_DIRILIS } from 'src/apps/admin-kantin/isiSaldoDaring';
import { Galat, Rangka } from 'src/apps/wali/data-anak/Keadaan';
import DaftarTagihanTopup from './DaftarTagihanTopup';
import DialogBatas from './DialogBatas';
import DialogTopup from './DialogTopup';
import RincianTransaksi from './RincianTransaksi';
import RingkasanDompet from './RingkasanDompet';
import Riwayat from './Riwayat';
import SakuAnakWali from './SakuAnakWali';
import KegiatanAnakWali from './KegiatanAnakWali';
import RingkasanBulananWali from './RingkasanBulananWali';
import { pesanBaca } from './dataKantin';
import { useDompetAnak } from './useKantinWali';
import './kantin.css';

/** `isiSaldoDaring` hanya diisi uji; halaman selalu mengikuti sakelarnya. */
const IsiKantin = ({ anak, muatAnak, isiSaldoDaring = ISI_SALDO_DARING_DIRILIS }) => {
  const q = useDompetAnak(anak.id);
  const data = q.data;
  const [ubahBatas, setUbahBatas] = useState(false);
  const [topup, setTopup] = useState(null);
  const [transaksi, setTransaksi] = useState(null);
  const [notifikasi, setNotifikasi] = useState('');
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
      <RingkasanDompet
        data={data}
        onUbah={() => setUbahBatas(true)}
        onTopup={isiSaldoDaring ? () => setTopup({ mode: 'baru', tagihan: null }) : undefined}
      />
      <DaftarTagihanTopup
        siswaId={anak.id}
        zona={zona}
        muatAnak={muatAnak}
        onPilih={(tagihan) => setTopup({ mode: 'detail', tagihan })}
      />
      {data.dompet && (
        <SakuAnakWali
          siswaId={anak.id}
          dompet={data.dompet}
          isWaliUtama={data.is_wali_utama}
          muatAnak={muatAnak}
          onNotifikasi={setNotifikasi}
        />
      )}
      {data.dompet && (
        <KegiatanAnakWali
          siswaId={anak.id}
          dompet={data.dompet}
          isWaliUtama={data.is_wali_utama}
          zona={zona}
          muatAnak={muatAnak}
          onNotifikasi={setNotifikasi}
        />
      )}
      {data.dompet && (
        <RingkasanBulananWali siswaId={anak.id} muatAnak={muatAnak} />
      )}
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
          onTersimpan={() => { setUbahBatas(false); setNotifikasi('Batas harian tersimpan.'); }}
        />
      )}
      {topup && (
        <DialogTopup
          siswaId={anak.id}
          namaAnak={data.siswa?.nama || anak.nama}
          zona={zona}
          tagihanAwal={topup.tagihan}
          isiSaldoDaring={isiSaldoDaring}
          onTutup={() => setTopup(null)}
          onLunas={() => setNotifikasi('Pembayaran diterima dan saldo sudah masuk.')}
        />
      )}
      {transaksi !== null && (
        <RincianTransaksi siswaId={anak.id} id={transaksi} zona={zona} onTutup={() => setTransaksi(null)} />
      )}
      <Snackbar
        open={Boolean(notifikasi)}
        autoHideDuration={4000}
        onClose={() => setNotifikasi('')}
        message={notifikasi}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      />
    </>
  );
};

IsiKantin.propTypes = {
  anak: PropTypes.shape({ id: PropTypes.string.isRequired, nama: PropTypes.string }).isRequired,
  muatAnak: PropTypes.func.isRequired,
  isiSaldoDaring: PropTypes.bool,
};

export default IsiKantin;
