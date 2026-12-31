// Kartu dompet: saldo, pemakaian hari ini, dan batas harian. Dompet `null` tidak pernah ditulis sebagai saldo nol. Sekolah
// yang belum memakai kantin, atau yang semua kantinnya tutup, diberi keterangan.
import PropTypes from 'prop-types';
import { IconInfoCircle, IconLock, IconWallet } from '@tabler/icons-react';
import { Kosong } from 'src/apps/wali/pantau/komponen';
import { formatRupiah } from 'src/apps/admin-kantin/kantin';
import { bisaIsiSaldo, keadaanHarian, keadaanKantin } from './dataKantin';

const BELUM_PAKAI = 'Sekolah belum memakai kantin';

// Fungsi biasa, bukan komponen: isinya ikut pohon kartu.
const harianIni = (keadaan) => (
  <>
    <span className="mt-l">Dipakai hari ini</span>
    <div className="mt-v">
      <b className="big2">{formatRupiah(keadaan.terpakai)}</b>
      {keadaan.jenis === 'batas' && <span className="mt-u">{`dari batas ${formatRupiah(keadaan.batas)}`}</span>}
      {keadaan.jenis === 'tanpa' && <span className="tg">Tanpa batas harian</span>}
      {keadaan.jenis === 'tutup' && <span className="tg alpa">Tidak boleh belanja</span>}
    </div>
    {keadaan.jenis === 'batas' && (
      <>
        <div className="pg" aria-hidden="true"><i style={{ width: `${keadaan.persen}%` }} /></div>
        <span className="knsisa">{`Sisa hari ini ${formatRupiah(keadaan.sisa)}`}</span>
      </>
    )}
    {keadaan.jenis === 'tutup' && <span className="mt-s">Batas harian Rp 0. Belanja ditolak sampai batas diubah.</span>}
  </>
);

const RingkasanDompet = ({ data, onUbah, onTopup }) => {
  const { dompet, siswa } = data;
  const identitas = [siswa?.nis && `NISN ${siswa.nis}`, siswa?.kelas].filter(Boolean).join(', ');
  const tombolTopup = onTopup && bisaIsiSaldo(data) ? (
    <button type="button" className="btn-p" onClick={onTopup}>Isi saldo</button>
  ) : null;
  const tombol = data.bisa_ubah_limit ? (
    <button type="button" className="btn-s" onClick={onUbah}>{dompet ? 'Ubah batas harian' : 'Atur batas harian'}</button>
  ) : null;
  const bukanUtama = data.is_wali_utama ? null : <span className="catatan">Batas harian hanya dapat diubah wali utama.</span>;

  const { belumPakai, semuaTutup } = keadaanKantin(data.daftar_kantin);

  if (!dompet) {
    // Selama batas belum dapat diatur siapa pun (tanpa kantin atau semuanya tutup), keterangan "hanya wali utama" tidak berguna.
    const catatan = belumPakai || semuaTutup ? null : bukanUtama;
    return (
      <section className="kt knkosong" aria-label="Dompet kantin">
        <Kosong ikon={IconWallet} judul={belumPakai ? BELUM_PAKAI : 'Belum punya dompet kantin'}>
          {belumPakai ? 'Saldo dan riwayat akan tampil sesudah sekolah mulai memakai kantin.' : 'Saldo akan tampil sesudah dompet dibuat.'}
          {!belumPakai && data.bisa_ubah_limit && ' Mengatur batas harian akan membuatnya, dengan saldo masih kosong.'}
          {semuaTutup &&' Belum ada kantin yang buka di sekolah ini, jadi batas harian belum dapat diatur.'}
        </Kosong>
        {(tombolTopup || tombol || catatan) && <div className="kt-f">{tombolTopup}{tombol}{catatan}</div>}
      </section>
    );
  }

  return (
    <>
      {belumPakai && (
        <div className="note" role="status">
          <span className="ico"><IconInfoCircle size={22} stroke={1.8} aria-hidden="true" /></span>
          <div className="tx">
            <b>{BELUM_PAKAI}</b>
            <span>Belum ada kantin yang terdaftar di sekolah ini.</span>
          </div>
        </div>
      )}
      {dompet.is_aktif === false && (
        <div className="warn" role="status">
          <span className="ico"><IconLock size={22} stroke={1.8} aria-hidden="true" /></span>
          <div className="tx">
            <b>Dompet dinonaktifkan sekolah</b>
            <span>Belanja dan perubahan batas tidak tersedia. Silakan hubungi pihak sekolah.</span>
          </div>
        </div>
      )}
      <section className="kt kndompet" aria-label="Dompet kantin">
        <div className="knsaldo">
          <span className="mt-l">Saldo Saku Utama</span>
          <b className="big3">{formatRupiah(dompet.saldo)}</b>
          {Number(data.total_saldo_saku || 0) > 0 && (
            <span className="mt-s">
              {`Total di saku: ${formatRupiah(data.total_saldo_saku)} · Total dana: ${formatRupiah(data.total_saldo_keseluruhan ?? Number(dompet.saldo) + Number(data.total_saldo_saku))}`}
            </span>
          )}
          {identitas && <span className="mt-s">{identitas}</span>}
        </div>
        <div className="knhari">
          {harianIni(keadaanHarian({ limit: dompet.limit_harian, terpakai: data.pemakaian_hari_ini, sisa: data.sisa_limit_harian }))}
          {(tombolTopup || tombol || bukanUtama) && (
            <div className="knkaki">
              {bukanUtama && <IconInfoCircle size={18} stroke={1.8} aria-hidden="true" />}
              {bukanUtama}
              {tombolTopup}
              {tombol}
            </div>
          )}
        </div>
      </section>
    </>
  );
};

RingkasanDompet.propTypes = {
  data: PropTypes.object.isRequired,
  onUbah: PropTypes.func.isRequired,
  onTopup: PropTypes.func,
};

export default RingkasanDompet;
