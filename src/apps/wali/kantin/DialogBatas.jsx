// Ubah atau hapus batas belanja harian. Tiga pilihan terpisah supaya "tanpa batas" (null) dan "tidak boleh belanja" (0)
// tidak tertukar. Dialog tetap terbuka bila gagal atau belum pasti, dengan batas terbaru dari server di atasnya.
import { useId, useState } from 'react';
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

const DialogBatas = ({ siswaId, data, basi = false, onTutup, onTersimpan }) => {
  const id = useId();
  const simpan = useAturBatas(siswaId);
  const limit = data.dompet?.limit_harian ?? null;
  const [isian, setIsian] = useState(() => isianDariBatas(limit));
  const [galatIsian, setGalatIsian] = useState('');
  const [pesan, setPesan] = useState('');
  const sibuk = simpan.isPending;
  const boleh = Boolean(data.bisa_ubah_limit);
  const tutup = () => { if (!sibuk) onTutup(); };

  const kirim = (e) => {
    e.preventDefault();
    if (sibuk || !boleh) return;
    const salah = galatIsianBatas(isian);
    setGalatIsian(salah);
    setPesan('');
    if (salah) return;
    simpan.mutate(badanBatas(isian), {
      onSuccess: onTersimpan,
      onError: (err) => {
        const hasil = hasilSimpan(err);
        setPesan(hasil.pesan);
        setGalatIsian(hasil.isian);
      },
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
          <button type="submit" form={id} className="btn-p" disabled={sibuk || !boleh}>{sibuk ? 'Menyimpan' : 'Simpan batas'}</button>
        </>
      )}
    >
      <form id={id} className="da knform" noValidate onSubmit={kirim}>
        <p className="catatan">
          {`Batas saat ini: ${labelBatas(limit)}`}
          {basi && ' (belum berhasil dimuat ulang)'}
        </p>
        {pesan && <p className="knpesan" role="alert">{pesan}</p>}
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
  onTutup: PropTypes.func.isRequired,
  onTersimpan: PropTypes.func.isRequired,
};

export default DialogBatas;
