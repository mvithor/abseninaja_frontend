import PropTypes from 'prop-types';
import { Skeleton } from '@mui/material';
import Ikon from 'src/components/ui/Ikon';
import 'src/components/ui/kartuAngka.css';
import { formatRupiah } from '../kantin';

const TileKpi = ({ label, nilai, keterangan, onClick, isLoading }) => {
  const isi = (
    <>
      <span className="bm-kl">{label}</span>
      <b>{isLoading ? <Skeleton width={120} /> : nilai}</b>
      <small>{keterangan}</small>
    </>
  );

  if (onClick) {
    return (
      <button type="button" className="bm-k" onClick={onClick}>
        {isi}
        <span className="bm-lh">
          Lihat
          <Ikon nama="kanan" s={14} w={2} />
        </span>
      </button>
    );
  }

  return <div className="bm-k">{isi}</div>;
};

TileKpi.propTypes = {
  label: PropTypes.string.isRequired,
  nilai: PropTypes.node,
  keterangan: PropTypes.string,
  onClick: PropTypes.func,
  isLoading: PropTypes.bool,
};

const KpiKantinRow = ({ saldoMengendap = 0, rekonsiliasi, isLoading = false, onBukaPencairan, onBukaTransaksi }) => {
  const tiles = [
    {
      label: 'Saldo mengendap kantin',
      nilai: formatRupiah(saldoMengendap),
      keterangan: 'Hak penjualan siap atau menunggu dicairkan',
      onClick: onBukaPencairan,
    },
    {
      label: 'Total penjualan kotor',
      nilai: formatRupiah(rekonsiliasi?.total_belanja ?? 0),
      keterangan: 'Akumulasi transaksi belanja kasir',
      onClick: onBukaTransaksi,
    },
    {
      label: 'Total reversal / koreksi',
      nilai: formatRupiah(rekonsiliasi?.total_reversal ?? 0),
      keterangan: 'Koreksi pembatalan transaksi belanja',
      onClick: onBukaTransaksi,
    },
    {
      label: 'Total dana dicairkan',
      nilai: formatRupiah(rekonsiliasi?.total_pencairan_aktif ?? 0),
      keterangan: `Menunggu settlement: ${formatRupiah(rekonsiliasi?.total_pencairan_menunggu ?? 0)}`,
      onClick: onBukaPencairan,
    },
  ];

  return (
    <div className="ktn-kpi">
      {tiles.map((t) => (
        <TileKpi key={t.label} {...t} isLoading={isLoading} />
      ))}
    </div>
  );
};

KpiKantinRow.propTypes = {
  saldoMengendap: PropTypes.number,
  rekonsiliasi: PropTypes.object,
  isLoading: PropTypes.bool,
  onBukaPencairan: PropTypes.func,
  onBukaTransaksi: PropTypes.func,
};

export default KpiKantinRow;
