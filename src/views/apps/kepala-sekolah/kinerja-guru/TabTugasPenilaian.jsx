// Tab Tugas dan Penilaian (40.5): satu permintaan per rentang. Hanya hitungan, tanpa identitas murid.
import { useRef } from 'react';
import PropTypes from 'prop-types';
import { useQuery } from '@tanstack/react-query';
import { Alert, Box } from '@mui/material';
import axiosInstance from 'src/utils/axiosInstance';
import { CAKUPAN_KINERJA, infoGalatKinerja, opsiTugasPenilaian } from 'src/apps/kepala-sekolah/apiKinerjaGuru';
import { pesanRentangKinerja, susunTugasPenilaian } from 'src/apps/kepala-sekolah/aturanKinerjaGuru';
import { useArahkanAksesKinerjaDitolak } from 'src/apps/kepala-sekolah/usePenggunaKepsek';
import usePulihkanFokusSesudahMemuat from 'src/apps/kepala-sekolah/usePulihkanFokusSesudahMemuat';
import CakupanTidakTerverifikasi from 'src/apps/kepala-sekolah/komponen/CakupanTidakTerverifikasi';
import Ikon from 'src/apps/kepala-sekolah/desain/Ikon';
import 'src/apps/kepala-sekolah/desain/kx.css';
import 'src/apps/kepala-sekolah/desain/kh.css';
import KartuTab from './KartuTab';
import KakiDaftar from './KakiDaftar';
import { useBarisTampil } from './useBarisTampil';
import { Bilah, SelGuru } from './SelGuru';

/** Ambang warna rancangan (`kgTone(p+30)`). */
const nada = (persen) => {
  if (persen === null || persen >= 55) return '';
  return persen < 40 ? 'r' : 'w';
};
const bulat = (persen) => `${Math.round(persen)}%`;

const Ukuran = ({ judul, ukuran, ikon, warna, ketKosong }) => (
  <div className="kg-nc big">
    <span className="kh-ti" style={{ background: `var(--${warna}-l)`, color: `var(--${warna}-t)` }}><Ikon nama={ikon} s={18} w={1.9} /></span>
    <span>
      <small>{judul}</small>
      {ukuran.berlaku
        ? <><b>{ukuran.pecahan} <em>{`(${bulat(ukuran.persen)})`}</em></b><Bilah persen={ukuran.persen} nada={nada(ukuran.persen)} /></>
        : <><b className="kg-na">Belum berlaku</b>{ketKosong && <small>{ketKosong}</small>}</>}
    </span>
  </div>
);
Ukuran.propTypes = {
  judul: PropTypes.string.isRequired, ukuran: PropTypes.object.isRequired, ikon: PropTypes.string.isRequired, warna: PropTypes.string.isRequired, ketKosong: PropTypes.string,
};

/** Terendah di atas; guru tanpa angka tugas di bawah. */
const urutTugas = (baris) => [...baris].sort((a, b) => (a.tugas.persen ?? 101) - (b.tugas.persen ?? 101) || String(a.nama).localeCompare(String(b.nama), 'id'));

const IsiTugasPenilaian = ({ isi }) => {
  const kaki = useBarisTampil(urutTugas(isi.baris));
  return (
    <>
      {isi.keadaan !== 'ada' && isi.pesan && <Alert severity="info" sx={{ mb: 1.5 }}>{isi.pesan}</Alert>}
      {isi.keadaan === 'ada' && (
        <>
          <div className="kg-two">
            <Ukuran judul="Kelengkapan tugas, seluruh sekolah" ukuran={isi.tugas} ikon="chart" warna="alpa" />
            <Ukuran judul="Kelengkapan penilaian, seluruh sekolah" ukuran={isi.penilaian} ikon="dok" warna="izin" ketKosong="Mulai dihitung saat modul penilaian aktif." />
          </div>
          {isi.baris.length === 0 && <p className="kx-fo">Belum ada guru dengan tugas atau penilaian pada rentang ini.</p>}
          {isi.baris.length > 0 && (
            <>
              <div className="kg-t kg-t-tug" role="table" aria-label="Kelengkapan tugas dan penilaian per guru">
                <div className="kg-h" role="row">
                  <span role="columnheader">Guru</span><span className="cm" role="columnheader">Tugas dinilai</span><span className="cm" role="columnheader">Penilaian</span>
                </div>
                {kaki.tampil.map((b) => (
                  <div className="kg-r" role="row" key={b.kunci}>
                    <SelGuru nama={b.nama} mapel={b.mapel} />
                    <span className="cm f" role="cell">
                      {b.tugas.berlaku
                        ? <><Bilah persen={b.tugas.persen} nada={nada(b.tugas.persen)} /><b>{b.tugas.pecahan}</b><small>{bulat(b.tugas.persen)}</small></>
                        : <small>{b.tugas.teks}</small>}
                    </span>
                    <span className="cm" role="cell">{b.penilaian.berlaku ? `${b.penilaian.pecahan} (${bulat(b.penilaian.persen)})` : <small>{b.penilaian.teks}</small>}</span>
                  </div>
                ))}
              </div>
              <KakiDaftar {...kaki} />
            </>
          )}
        </>
      )}
      <CakupanTidakTerverifikasi baris={isi.cakupan} />
    </>
  );
};
IsiTugasPenilaian.propTypes = { isi: PropTypes.object.isRequired };

const TabTugasPenilaian = ({ userId, hariIni, rentang, jabatanKecil }) => {
  const masukan = { dari: rentang.dari, sampai: rentang.sampai };
  const kueri = useQuery(opsiTugasPenilaian({
    klien: axiosInstance, userId, masukan, hariIni,
  }));
  useArahkanAksesKinerjaDitolak(jabatanKecil, kueri.error);
  const judulHasil = useRef(null);
  const wadah = usePulihkanFokusSesudahMemuat(kueri.isFetching, judulHasil);
  const info = infoGalatKinerja(kueri);
  return (
    <Box ref={wadah}>
      {info?.letak === 'kontrol' && <Alert severity="warning" sx={{ mb: 2 }}>{info.pesan}</Alert>}
      <KartuTab
        pesanTidakAktif={pesanRentangKinerja(rentang, hariIni)}
        judul="Tugas dan penilaian"
        sub="Tugas dinilai bila ada pengumpulan dan semua pengumpulan sudah berskor. Hanya hitungan, tanpa identitas murid. Terendah di atas."
        kueri={kueri}
        cakupan={CAKUPAN_KINERJA.tugasPenilaian}
        kontrolDiTab
        refJudul={judulHasil}
        jabatanKecil={jabatanKecil}
        tinggiMuat={200}
        anak={(data, meta) => <IsiTugasPenilaian isi={susunTugasPenilaian({ data, meta })} />}
      />
    </Box>
  );
};

TabTugasPenilaian.propTypes = {
  userId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]), hariIni: PropTypes.string.isRequired,
  rentang: PropTypes.object.isRequired, jabatanKecil: PropTypes.string,
};

export default TabTugasPenilaian;
