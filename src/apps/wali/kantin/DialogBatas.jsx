// Ubah atau hapus batas belanja harian. Tiga pilihan terpisah supaya "tanpa batas" (null) dan "tidak boleh belanja" (0)
// tidak tertukar. Dialog tetap terbuka bila gagal atau belum pasti, dengan batas terbaru dari server di atasnya. Sesudah
// hasil belum pasti, simpan ditahan sampai batas terbaca lagi.
import { useId, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { IconWallet } from '@tabler/icons-react';
import DialogWali from 'src/apps/wali/prestasi/DialogWali';
import PilihanKartu from 'src/apps/wali/masukan/PilihanKartu';
import { formatRupiah } from 'src/apps/admin-kantin/kantin';
import { badanBatas, galatIsianBatas, hasilSimpan, isianDariBatas, labelBatas } from './dataKantin';
import { useAturBatas } from './useKantinWali';
import 'src/apps/wali/data-anak/da.css';
import './kantin.css';

const PILIHAN = [
  { kode: 'tanpa', label: 'Tanpa batas', deskripsi: 'Belanja sebatas saldo' },
  { kode: 'tutup', label: 'Tidak boleh belanja', deskripsi: 'Batas Rp 0 per hari' },
  { kode: 'nominal', label: 'Batasi per hari', deskripsi: 'Tentukan nominal' },
];

const DialogBatas = ({
  siswaId, data, basi = false, memeriksa = false, menunggu = false, terbacaPada = 0, onPeriksa, onTutup, onTersimpan,
}) => {
  const id = useId();
  const simpan = useAturBatas(siswaId);
  // `isPending` baru berubah pada render berikutnya, jadi klik atau Enter ganda ditahan lewat ref.
  const mengirim = useRef(false);
  // Bacaan dompet dihitung, bukan dibandingkan dengan jam dinding: jam perangkat yang berubah tidak boleh memengaruhi.
  const bacaan = useRef({ tanda: terbacaPada, ke: 0 });
  if (bacaan.current.tanda !== terbacaPada) bacaan.current = { tanda: terbacaPada, ke: bacaan.current.ke + 1 };
  const [belumPastiSejak, setBelumPastiSejak] = useState(null);
  const limit = data.dompet?.limit_harian ?? null;
  // Selama belum disentuh, isian mengikuti server: dialog yang dibuka selagi dompet dimuat ulang tidak membawa nilai lama.
  const [ubahan, setIsian] = useState(null);
  const isian = ubahan ?? isianDariBatas(limit);
  const [galatIsian, setGalatIsian] = useState('');
  const [pesan, setPesan] = useState('');
  const sibuk = simpan.isPending;
  const boleh = Boolean(data.bisa_ubah_limit);
  const tutup = () => { if (!sibuk) onTutup(); };
  // Ditahan sampai ada bacaan baru, bukan hanya selagi `basi`: saat peramban luring kueri dijeda tanpa galat.
  const belumTerbaca = belumPastiSejak === bacaan.current.ke;
  const perluDiperiksa = basi || belumTerbaca;
  const tahan = belumTerbaca || (ubahan === null && memeriksa);
  let keadaanPeriksa = '';
  if (memeriksa) keadaanPeriksa = 'Memeriksa batas terbaru...';
  else if (menunggu && (perluDiperiksa || pesan)) keadaanPeriksa = 'Menunggu koneksi internet untuk memeriksa batas.';

  const kirim = (e) => {
    e.preventDefault();
    if (mengirim.current || sibuk || !boleh || tahan) return;
    const salah = galatIsianBatas(isian);
    setGalatIsian(salah);
    setPesan('');
    if (salah) return;
    mengirim.current = true;
    setIsian(isian);
    setBelumPastiSejak(null);
    simpan.mutate(badanBatas(isian), {
      onSuccess: onTersimpan,
      onError: (err) => {
        const hasil = hasilSimpan(err);
        setPesan(hasil.pesan);
        setGalatIsian(hasil.isian);
        if (hasil.takPasti) setBelumPastiSejak(bacaan.current.ke);
      },
      onSettled: () => { mengirim.current = false; },
    });
  };

  return (
    <DialogWali
      buka
      onTutup={tutup}
      ikon={IconWallet}
      judul="Batas belanja harian"
      sub={[data.siswa?.nama]}
      kaki={(
        <>
          <button type="button" className="btn-t" onClick={tutup} disabled={sibuk}>Batal</button>
          <button type="submit" form={id} className="btn-p" disabled={sibuk || !boleh || tahan}>{sibuk ? 'Menyimpan' : 'Simpan batas'}</button>
        </>
      )}
    >
      <form id={id} className="da knform" noValidate onSubmit={kirim}>
        <p className="catatan">
          {`Batas saat ini: ${labelBatas(limit)}`}
          {basi && ' (belum berhasil dimuat ulang)'}
        </p>
        {pesan && <p className="knpesan" role="alert">{pesan}</p>}
        {keadaanPeriksa && <p className="catatan" role="status">{keadaanPeriksa}</p>}
        {perluDiperiksa && (
          <button type="button" className="btn-s knperiksa" onClick={onPeriksa} disabled={memeriksa}>Periksa batas saat ini</button>
        )}
        <PilihanKartu
          ariaLabel="Jenis batas harian"
          opsi={PILIHAN}
          nilai={isian.mode}
          onChange={(mode) => { setIsian({ ...isian, mode }); setGalatIsian(''); }}
        />
        {isian.mode === 'nominal' && (
          <label className="knnominal">
            <span>Nominal per hari (Rp)</span>
            <input
              className="inp"
              inputMode="numeric"
              autoComplete="off"
              value={isian.nominal}
              onChange={(e) => { setIsian({ ...isian, nominal: e.target.value.replace(/[.\s]/g, '') }); setGalatIsian(''); }}
              aria-invalid={galatIsian ? true : undefined}
            />
            {!galatIsian && /^[1-9]\d{0,14}$/.test(isian.nominal) && <small>{`${formatRupiah(isian.nominal)} per hari`}</small>}
          </label>
        )}
        {galatIsian && <p className="kngalat" role="alert">{galatIsian}</p>}
      </form>
    </DialogWali>
  );
};

DialogBatas.propTypes = {
  siswaId: PropTypes.string.isRequired,
  data: PropTypes.object.isRequired,
  basi: PropTypes.bool,
  memeriksa: PropTypes.bool,
  menunggu: PropTypes.bool,
  terbacaPada: PropTypes.number,
  onPeriksa: PropTypes.func.isRequired,
  onTutup: PropTypes.func.isRequired,
  onTersimpan: PropTypes.func.isRequired,
};

export default DialogBatas;
