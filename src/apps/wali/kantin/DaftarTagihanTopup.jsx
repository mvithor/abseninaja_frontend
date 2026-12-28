// Daftar tagihan isi saldo online (VA / QRIS) milik satu anak. Tersembunyi bila belum ada tagihan dan tanpa galat agar
// halaman tetap ringkas; baris dapat diklik untuk menyalin nomor pembayaran atau memeriksa status terbaru.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { IconBuildingBank, IconQrcode } from '@tabler/icons-react';
import { Galat, Rangka } from 'src/apps/wali/data-anak/Keadaan';
import { Kosong } from 'src/apps/wali/pantau/komponen';
import { formatRupiah, formatWaktu } from 'src/apps/admin-kantin/kantin';
import { infoStatusTagihan, labelKanalPg, pesanBaca, SARINGAN_TAGIHAN_PG } from './dataKantin';
import { useTagihanTopupAnak } from './useKantinWali';
import 'src/apps/wali/prestasi/prestasi.css';
import './kantin.css';

const DaftarTagihanTopup = ({ siswaId, zona = 'Asia/Jakarta', muatAnak, onPilih }) => {
  const [status, setStatus] = useState('');
  const params = status ? { status, page: 1, limit: 10 } : { page: 1, limit: 10 };
  const q = useTagihanTopupAnak(siswaId, params);
  const items = q.data?.items;

  const muatUlang = () => {
    if (q.error?.response?.status === 404) muatAnak?.();
    q.refetch();
  };

  // Sembunyikan bagian ini hanya jika seluruh riwayat tagihan (tanpa saringan) benar-benar kosong dan tanpa galat,
  // sehingga tagihan KEDALUWARSA, GAGAL, maupun PERLU_REFUND tetap terlihat dan dapat dibuka rinciannya.
  if (!q.isPending && !q.isError && status === '' && Array.isArray(items) && items.length === 0) {
    return null;
  }

  return (
    <section className="kt" aria-label="Tagihan isi saldo">
      <div className="kt-h kntag-bar">
        <h2>Tagihan isi saldo</h2>
        <div className="prfil" role="group" aria-label="Status tagihan">
          {SARINGAN_TAGIHAN_PG.map((s) => (
            <button key={s.label} type="button" aria-pressed={status === s.kode} onClick={() => setStatus(s.kode)}>
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {q.isError && (
        <Galat
          pesan={`${pesanBaca(q.error, 'Daftar tagihan gagal dimuat.')}${items?.length ? ' Daftar di bawah mungkin belum terbaru.' : ''}`}
          onAksi={muatUlang}
        />
      )}

      {q.isPending ? (
        <Rangka tinggi={[64, 64]} />
      ) : items?.length ? (
        <ul style={{ opacity: q.isPlaceholderData ? 0.6 : 1 }} aria-busy={Boolean(q.isPlaceholderData)}>
          {items.map((t) => {
            const Ikon = t.metode === 'QRIS' ? IconQrcode : IconBuildingBank;
            const st = infoStatusTagihan(t.status);
            return (
              <li key={t.id}>
                <button type="button" className="row kntag-row" onClick={() => onPilih(t)}>
                  <span className="ico" aria-hidden="true"><Ikon size={18} stroke={1.8} /></span>
                  <span className="tx">
                    <span className="tt">{labelKanalPg(t.metode, t.kanal)}</span>
                    <span className="mt">
                      <span>{t.kode_tagihan}</span>
                      <span>{`Batas ${formatWaktu(t.kedaluwarsa_pada, zona)}`}</span>
                    </span>
                  </span>
                  <span className="knjml">
                    <b>{formatRupiah(t.total_bayar ?? t.nominal)}</b>
                    {Number(t.biaya_layanan) > 0 && (
                      <small>{`Saldo ${formatRupiah(t.nominal)} + biaya ${formatRupiah(t.biaya_layanan)}`}</small>
                    )}
                    <span className={`tg ${st.kelas}`.trim()}>{st.label}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : items ? (
        <Kosong ikon={IconBuildingBank} judul="Belum ada tagihan isi saldo">
          Tagihan Virtual Account atau QRIS akan tampil di sini.
        </Kosong>
      ) : null}
    </section>
  );
};

DaftarTagihanTopup.propTypes = {
  siswaId: PropTypes.string.isRequired,
  zona: PropTypes.string,
  muatAnak: PropTypes.func,
  onPilih: PropTypes.func.isRequired,
};

export default DaftarTagihanTopup;
