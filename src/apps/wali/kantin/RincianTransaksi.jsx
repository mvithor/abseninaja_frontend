// Rincian satu transaksi: barang, kantin, saldo sebelum dan sesudah, dan tanda bila belanjanya dibatalkan.
import PropTypes from 'prop-types';
import { IconArrowBackUp, IconReceipt } from '@tabler/icons-react';
import DialogWali from 'src/apps/wali/prestasi/DialogWali';
import { Galat, Rangka } from 'src/apps/wali/data-anak/Keadaan';
import { formatRupiah, formatWaktu } from 'src/apps/admin-kantin/kantin';
import { barisTransaksi, judulTransaksi, pesanBaca } from './dataKantin';
import { useTransaksiKantin } from './useKantinWali';
import 'src/apps/wali/prestasi/prestasi.css';
import 'src/apps/wali/kehadiran/kehadiran.css';
import './kantin.css';

const RincianTransaksi = ({ siswaId, id, zona, onTutup }) => {
  const q = useTransaksiKantin(siswaId, id);
  const trx = q.data;
  return (
    <DialogWali
      buka
      onTutup={onTutup}
      ikon={IconReceipt}
      judul={trx ? judulTransaksi(trx) : 'Rincian transaksi'}
      sub={trx ? [formatWaktu(trx.dibuat_pada, zona), trx.kode_transaksi] : []}
      kaki={<button type="button" className="btn-t" onClick={onTutup}>Tutup</button>}
    >
      {!trx ? (
        q.isError ? <Galat pesan={pesanBaca(q.error, 'Rincian gagal dimuat.')} onAksi={() => q.refetch()} /> : <Rangka tinggi={[48, 48, 120]} />
      ) : (
        <>
          {trx.reversal && (
            <div className="warn" role="status">
              <span className="ico"><IconArrowBackUp size={22} stroke={1.8} aria-hidden="true" /></span>
              <div className="tx">
                <b>Belanja ini sudah dibatalkan</b>
                <span>{`${formatWaktu(trx.reversal.dibuat_pada, zona)}, ${trx.reversal.kode_transaksi}`}</span>
              </div>
            </div>
          )}
          {trx.items?.length > 0 && (
            <>
              <h3 className="prsub">Barang</h3>
              {trx.items.map((it) => (
                <div className="prang knitem" key={it.id}>
                  <div>
                    <b>{it.nama_menu_snapshot}</b>
                    <small>{`${it.jumlah} x ${formatRupiah(it.harga_satuan)}`}</small>
                  </div>
                  <b>{formatRupiah(it.subtotal)}</b>
                </div>
              ))}
            </>
          )}
          <dl className="prdl">
            <div><dt>Nominal</dt><dd>{barisTransaksi(trx).nominal}</dd></div>
            {trx.kantin?.nama_kantin && <div><dt>Kantin</dt><dd>{trx.kantin.nama_kantin}</dd></div>}
            <div><dt>Saldo sebelum</dt><dd>{formatRupiah(trx.saldo_sebelum)}</dd></div>
            <div><dt>Saldo sesudah</dt><dd>{formatRupiah(trx.saldo_sesudah)}</dd></div>
            {trx.catatan && <div><dt>Catatan</dt><dd>{trx.catatan}</dd></div>}
          </dl>
        </>
      )}
    </DialogWali>
  );
};

RincianTransaksi.propTypes = {
  siswaId: PropTypes.string.isRequired,
  id: PropTypes.number.isRequired,
  zona: PropTypes.string,
  onTutup: PropTypes.func.isRequired,
};

export default RincianTransaksi;
