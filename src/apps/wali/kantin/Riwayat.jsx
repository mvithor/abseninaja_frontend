// Riwayat dompet: belanja, isi saldo, dan pembatalan, dengan saringan jenis, kantin (bila lebih dari satu), dan tanggal
// (menurut zona sekolah). Dipasang per anak (kunci = id anak), sehingga saringan dan halaman anak sebelumnya tidak terbawa.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { Pagination } from '@mui/material';
import { IconArrowBackUp, IconReceipt, IconShoppingBag, IconWallet } from '@tabler/icons-react';
import { Galat, Rangka } from 'src/apps/wali/data-anak/Keadaan';
import { Kosong } from 'src/apps/wali/pantau/komponen';
import { formatRupiah, formatWaktu } from 'src/apps/admin-kantin/kantin';
import {
  barisTransaksi, galatRentang, JENIS_SARINGAN, jumlahBarang, keadaanKantin, parameterRiwayat, pesanBaca, terapkanTanggal,
} from './dataKantin';
import { useRiwayatKantin } from './useKantinWali';
import 'src/apps/wali/prestasi/prestasi.css';
import './kantin.css';

const IKON = { BELANJA: IconShoppingBag, TOPUP: IconWallet, REVERSAL: IconArrowBackUp };
const TANPA_TANGGAL = { dari: '', sampai: '' };

const Riwayat = ({ siswaId, zona, daftarKantin, muatAnak, onPilih }) => {
  const [jenis, setJenis] = useState('');
  const [pilihanKantin, setPilihanKantin] = useState('');
  const [draf, setDraf] = useState(TANPA_TANGGAL);
  const [tanggal, setTanggal] = useState(TANPA_TANGGAL);
  const [page, setPage] = useState(1);
  const { adaSaringan } = keadaanKantin(daftarKantin);
  // Pilihan yang tidak lagi ada di daftar (atau saringannya sudah tidak tampil) tidak boleh tetap menyaring diam-diam.
  const kantin = adaSaringan && daftarKantin.some((k) => String(k.id) === pilihanKantin) ? pilihanKantin : '';
  const q = useRiwayatKantin(siswaId, parameterRiwayat({ jenis, kantin, ...tanggal, page }, zona));
  const items = q.data?.items;
  const totalHalaman = q.data?.pagination?.total_halaman || 1;
  const disaring = Boolean(jenis || kantin || tanggal.dari || tanggal.sampai);
  const salahTanggal = galatRentang(draf);
  const muatUlang = () => {
    // Sama seperti kartu dompet: anak yang sudah dilepas hilang sesudah daftar anak dimuat ulang.
    if (q.error?.response?.status === 404) muatAnak();
    q.refetch();
  };

  const pilihJenis = (kode) => { setJenis(kode); setPage(1); };
  const pilihKantin = (e) => { setPilihanKantin(e.target.value); setPage(1); };
  const ubahDraf = (baru) => {
    setDraf(baru);
    const terapan = terapkanTanggal(tanggal, baru);
    if (terapan.dari !== tanggal.dari || terapan.sampai !== tanggal.sampai) {
      setTanggal(terapan);
      setPage(1);
    }
  };
  const isiTanggal = (e) => ubahDraf({ ...draf, [e.target.name]: e.target.value });

  return (
    <section className="kt" aria-label="Riwayat transaksi">
      <div className="kt-h"><h2>Riwayat</h2></div>
      <div className="knalat">
        <div className="prfil knfil" role="group" aria-label="Jenis transaksi">
          {JENIS_SARINGAN.map((j) => (
            <button key={j.label} type="button" aria-pressed={jenis === j.kode} onClick={() => pilihJenis(j.kode)}>{j.label}</button>
          ))}
        </div>
        <div className="kntgl">
          {adaSaringan && (
            <label className="knkantin">
              <span>Kantin</span>
              <select value={kantin} onChange={pilihKantin}>
                <option value="">Semua kantin</option>
                {daftarKantin.map((k) => (
                  <option key={k.id} value={String(k.id)}>{k.is_aktif ? k.nama_kantin : `${k.nama_kantin} (tutup)`}</option>
                ))}
              </select>
            </label>
          )}
          <label>
            <span>Dari</span>
            <input type="date" name="dari" value={draf.dari} onChange={isiTanggal} />
          </label>
          <label>
            <span>Sampai</span>
            <input type="date" name="sampai" value={draf.sampai} onChange={isiTanggal} />
          </label>
          {(draf.dari || draf.sampai) && <button type="button" className="lnk" onClick={() => ubahDraf(TANPA_TANGGAL)}>Hapus tanggal</button>}
        </div>
      </div>
      {salahTanggal && <p className="kngalat" role="alert">{salahTanggal}</p>}

      {q.isError && (
        <Galat
          pesan={`${pesanBaca(q.error, 'Riwayat gagal dimuat.')}${items?.length ? ' Daftar di bawah mungkin belum terbaru.' : ''}`}
          onAksi={muatUlang}
        />
      )}
      {q.isPending ? (
        <Rangka tinggi={[64, 64, 64]} />
      ) : items?.length ? (
        <ul style={{ opacity: q.isPlaceholderData ? 0.6 : 1 }} aria-busy={Boolean(q.isPlaceholderData)}>
          {items.map((t) => {
            const Ikon = IKON[t.jenis_transaksi] || IconReceipt;
            const baris = barisTransaksi(t);
            const barang = jumlahBarang(t.items);
            return (
              <li key={t.id}>
                <button type="button" className="row" onClick={() => onPilih(t.id)}>
                  <span className="ico" aria-hidden="true"><Ikon size={18} stroke={1.8} /></span>
                  <span className="tx">
                    <span className="tt">{baris.judul}</span>
                    <span className="mt">
                      <span>{formatWaktu(t.dibuat_pada, zona)}</span>
                      {barang > 0 && <span>{`${barang} barang`}</span>}
                    </span>
                  </span>
                  <span className="knjml">
                    <b className={baris.masuk ? 'masuk' : undefined}>{baris.nominal}</b>
                    <small>{`Saldo ${formatRupiah(t.saldo_sesudah)}`}</small>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : items ? (
        disaring ? (
          <Kosong ikon={IconReceipt} judul="Tidak ada transaksi yang cocok">
            {adaSaringan ? 'Ubah jenis, kantin, atau rentang tanggal.' : 'Ubah jenis atau rentang tanggal.'}
          </Kosong>
        ) : (
          <Kosong ikon={IconReceipt} judul="Belum ada transaksi">Belanja dan isi saldo akan tampil di sini.</Kosong>
        )
      ) : null}
      {totalHalaman > 1 && (
        <div className="prhal knhal">
          {/* Tanpa tetangga nomor aktif: tujuh butir tetap satu baris pada lebar 390. */}
          <Pagination count={totalHalaman} page={page} onChange={(_, p) => setPage(p)} shape="rounded" siblingCount={0} />
        </div>
      )}
    </section>
  );
};

Riwayat.propTypes = {
  siswaId: PropTypes.string.isRequired,
  zona: PropTypes.string,
  daftarKantin: PropTypes.arrayOf(PropTypes.shape({ id: PropTypes.number, nama_kantin: PropTypes.string, is_aktif: PropTypes.bool })),
  muatAnak: PropTypes.func.isRequired,
  onPilih: PropTypes.func.isRequired,
};

export default Riwayat;
