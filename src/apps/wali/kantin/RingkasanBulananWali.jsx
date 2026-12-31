// Kartu ringkasan pengeluaran bulanan anak per kategori (Jajan Kantin, Koperasi/ATK, Kegiatan Sekolah, Isi Saldo)
// pada Portal Orang Tua / Wali. Read-only dan mendukung pemilihan bulan (YYYY-MM).
import { useState } from 'react';
import PropTypes from 'prop-types';
import { Galat, Rangka } from 'src/apps/wali/data-anak/Keadaan';
import { formatRupiah } from 'src/apps/admin-kantin/kantin';
import {
  bulanSaatIni,
  formatLabelBulan,
  validasiBulanRingkasan,
} from 'src/apps/murid-edupay/aturanEdupayMurid';
import { pesanBaca } from './dataKantin';
import { useRingkasanBulananAnak } from './useKantinWali';

const RingkasanBulananWali = ({ siswaId, muatAnak }) => {
  const [bulan, setBulan] = useState(() => bulanSaatIni());
  const bulanSah = validasiBulanRingkasan(bulan) === '' ? bulan : '';
  const q = useRingkasanBulananAnak(siswaId, bulanSah);

  if (q.isPending) return <Rangka tinggi={[110]} />;
  if (q.isError) {
    return (
      <Galat
        pesan={pesanBaca(q.error, 'Ringkasan pengeluaran bulanan gagal dimuat.')}
        onAksi={() => {
          if (q.error?.response?.status === 404) muatAnak?.();
          q.refetch();
        }}
      />
    );
  }

  const d = q.data || {};
  const labelBulan = formatLabelBulan(d.bulan || bulanSah);

  return (
    <section className="kt knsaku" aria-label="Ringkasan pengeluaran bulanan anak">
      <div className="kntag-bar">
        <div>
          <h3>{`Ringkasan Pengeluaran · ${labelBulan}`}</h3>
          <span className="mt-s">
            {`Total pengeluaran: ${formatRupiah(d.total_pengeluaran ?? 0)} (${d.jumlah_transaksi ?? 0} transaksi)`}
          </span>
        </div>
        <label className="knnominal" htmlFor={`wali-bulan-${siswaId}`} style={{ margin: 0 }}>
          <span className="mt-s">Pilih bulan</span>
          <input
            id={`wali-bulan-${siswaId}`}
            type="month"
            value={bulan}
            onChange={(e) => setBulan(e.target.value)}
          />
        </label>
      </div>

      <div className="knsaku-grid">
        <article className="knsaku-card">
          <small className="mt-s">Jajan Kantin</small>
          <b className="knsaku-saldo">{formatRupiah(d.total_kantin ?? 0)}</b>
        </article>
        <article className="knsaku-card">
          <small className="mt-s">Koperasi / ATK</small>
          <b className="knsaku-saldo">{formatRupiah(d.total_koperasi ?? 0)}</b>
        </article>
        <article className="knsaku-card">
          <small className="mt-s">Kegiatan Sekolah</small>
          <b className="knsaku-saldo">{formatRupiah(d.total_kegiatan ?? 0)}</b>
        </article>
        <article className="knsaku-card">
          <small className="mt-s">Total Isi Saldo</small>
          <b className="knsaku-saldo">{formatRupiah(d.total_topup ?? 0)}</b>
        </article>
      </div>
    </section>
  );
};

RingkasanBulananWali.propTypes = {
  siswaId: PropTypes.string.isRequired,
  muatAnak: PropTypes.func,
};

export default RingkasanBulananWali;
