// Bantuan dan Sumber Data menurut rancangan (fungsi hb*): semua teks dari GET /bantuan, satu permintaan. Kotak cari menyaring judul
// dan arti di klien dari jawaban yang sama, tanpa permintaan baru. Angka bacaan mesin (`data.angka`) tidak punya tempat tampil di
// rancangan; ia dibaca dari server, bukan ditulis ulang di web.
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import { OPSI_KUERI, ambilBantuan, kunciBantuan, pesanGalatKueri } from 'src/apps/kepala-sekolah/apiKepalaSekolah';
import { saringBantuan, susunBantuan } from 'src/apps/kepala-sekolah/aturanBantuan';
import { useArahkanBilaTerlarang, usePenggunaKepsek } from 'src/apps/kepala-sekolah/usePenggunaKepsek';
import HalamanKepsek from 'src/apps/kepala-sekolah/desain/HalamanKepsek';
import Ikon from 'src/apps/kepala-sekolah/desain/Ikon';
import { GalatKp } from 'src/apps/kepala-sekolah/desain/Kartu';
import KelompokBantuan from 'src/views/apps/kepala-sekolah/bantuan/KelompokBantuan';
import DaftarIsiBantuan from 'src/views/apps/kepala-sekolah/bantuan/DaftarIsiBantuan';
import 'src/apps/kepala-sekolah/desain/kx.css';
import 'src/apps/kepala-sekolah/desain/kx2.css';
import 'src/apps/kepala-sekolah/desain/pg.css';
import 'src/apps/kepala-sekolah/desain/hb.css';

export const BantuanPage = () => {
  const { userId, jabatanKecil } = usePenggunaKepsek();
  const [kata, setKata] = useState('');
  const bantuan = useQuery({
    queryKey: kunciBantuan(userId),
    queryFn: ({ signal }) => ambilBantuan(axiosInstance, signal),
    enabled: Boolean(userId),
    ...OPSI_KUERI,
  });
  useArahkanBilaTerlarang(bantuan.error);
  const isi = bantuan.data ? susunBantuan(bantuan.data) : null;
  const kelompok = isi ? saringBantuan(isi.kelompok, kata) : [];
  const galat = pesanGalatKueri(bantuan);

  return (
    <HalamanKepsek judul="Bantuan dan Sumber Data" keterangan={`Arti angka dan asal data dashboard ${jabatanKecil}`}>
      <div className="ct kx">
        <div className="kepala">
          <div>
            <h1 className="ju">Bantuan dan Sumber Data</h1>
            <div className="kx-sub"><span>Arti setiap angka dan asal datanya</span></div>
          </div>
        </div>

        <div className="hb-sr">
          <label className="pg-q" htmlFor="cari-bantuan">
            <span className="vh">Cari istilah atau angka</span>
            <Ikon nama="cari" s={18} w={1.8} />
            <input type="search" id="cari-bantuan" placeholder="Cari istilah atau angka" autoComplete="off" value={kata} onChange={(e) => setKata(e.target.value)} />
          </label>
          {isi?.diperbarui && <span className="hb-upd">{isi.diperbarui}</span>}
        </div>

        {bantuan.isLoading && (
          <div className="hb-sk">
            {[0, 1, 2, 3].map((n) => <span key={n} className="sk" style={{ height: 84, borderRadius: 12 }} />)}
          </div>
        )}
        {!bantuan.isLoading && galat && !isi && (
          <section className="kt"><GalatKp judul="Bantuan belum bisa dimuat" pesan={galat} onUlang={() => bantuan.refetch()} /></section>
        )}
        {isi && kelompok.length === 0 && (
          <section className="kt hb-main">
            <div className="kx-ok">
              <span className="ico"><Ikon nama="users" s={22} w={1.8} /></span>
              <b>{kata.trim() ? `Tidak ada yang cocok dengan "${kata.trim()}"` : 'Belum ada teks bantuan.'}</b>
              {kata.trim() && <span>Coba kata lain, misalnya nama halaman atau nama angka.</span>}
              {kata.trim() && <button type="button" className="kx-lk" onClick={() => setKata('')}>Hapus pencarian</button>}
            </div>
          </section>
        )}
        {isi && kelompok.length > 0 && (
          <div className="hb-b">
            <div className="hb-art"><KelompokBantuan kelompok={kelompok} kata={kata.trim()} /></div>
            <DaftarIsiBantuan kelompok={kelompok} kata={kata.trim()} />
          </div>
        )}
      </div>
    </HalamanKepsek>
  );
};

export default BantuanPage;
