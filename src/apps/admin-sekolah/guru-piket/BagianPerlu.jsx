// "Perlu pengganti": jam guru yang izin atau sakit yang belum ada penggantinya, dari satu permintaan. Rentangnya ditentukan
// server (hari ini sampai 14 hari ke depan). Server lama menjawab 404: bagian ini tidak digambar sama sekali.
import PropTypes from 'prop-types';
import { useSelector } from 'react-redux';
import { useQuery } from '@tanstack/react-query';
import { IconUserCheck } from '@tabler/icons-react';
import axiosInstance from '../../../utils/axiosInstance.js';
import { formatTanggal } from '../../agenda-akademik/aturanAgenda.js';
import KeteranganSumber from '../../../components/ui/KeteranganSumber.jsx';
import { Inisial, NamaGelar } from '../data-sekolah/bagian.jsx';
import { adalahBelumTersedia } from '../dasbor/sumber/muat.js';
import { opsiPerlu } from './api.js';
import { MAKS_SESI, jam, kelompokPerlu, labelAlasan, rentangJam, teksKosongPerlu } from './aturan.js';
import IsiDaftar from './IsiDaftar.jsx';
import PenggantiTidakTersedia from './PenggantiTidakTersedia.jsx';

const BagianPerlu = ({ onPilih, aksiGanti, lewat }) => {
  const userId = useSelector((state) => state.user?.userId);
  const sekolahId = useSelector((state) => state.user?.sekolahId);
  const kueri = useQuery(opsiPerlu(axiosInstance, userId, sekolahId));
  if (adalahBelumTersedia(kueri.data)) return null;

  const tombolPilih = (p) => (lewat(p) ? null : (
    <button
      type="button"
      className="dabt lunak gg-aksi"
      aria-haspopup="dialog"
      aria-label={`Pilih pengganti untuk ${p.guru_asal?.nama || '-'} di ${p.kelas || '-'}, ${formatTanggal(p.tanggal)}, ${rentangJam(p)}`}
      onClick={() => onPilih(p, [p])}
    >
      Pilih pengganti
    </button>
  ));
  const hariIni = kueri.data?.dari;
  const jumlah = (baris) => baris.reduce((n, b) => n + (b.jumlah_jam ?? b.jadwal_ids?.length ?? 0), 0);

  return (
    <section className="kt gg-kartu" aria-label="Perlu pengganti">
      <div className="gg-jd">
        <div className="ds-lbl">
          <h2>Perlu pengganti</h2>
          <KeteranganSumber
            judul="Perlu pengganti"
            teks="Jam guru yang izin atau sakit dan belum ada penggantinya, hari ini sampai 14 hari ke depan. Untuk hari ini bisa ditunjuk sampai pukul 19.00, termasuk jam yang sudah lewat."
            sumber="Izin pegawai dan jadwal pelajaran"
          />
        </div>
        {kueri.data?.baris?.length > 0 && <span className="gg-hit">{jumlah(kueri.data.baris)} jam pelajaran</span>}
      </div>
      {kueri.data?.dari && kueri.data?.sampai && (
        <PenggantiTidakTersedia dari={kueri.data.dari} sampai={kueri.data.sampai} aksi={aksiGanti} />
      )}
      <IsiDaftar
        kueri={{ data: kueri.data?.baris, error: kueri.error, refetch: kueri.refetch }}
        kosong={{ ikon: IconUserCheck, ...teksKosongPerlu(kueri.data?.alasanKosong) }}
      >
        {(data) => kelompokPerlu(data).map(({ tanggal, guru }) => (
          <div key={tanggal} className="gg-kelompok" data-tanggal={tanggal}>
            <h3 className="gg-tanggal">{tanggal === hariIni ? 'Hari ini, ' : ''}{formatTanggal(tanggal)}</h3>
            {guru.map((baris) => {
              const [awal] = baris;
              const terbuka = baris.filter((b) => !lewat(b));
              const nama = awal.guru_asal?.nama || '-';
              return (
                <div key={`${awal.guru_asal?.pegawai_id}:${nama}`} className="gg-guru">
                  <div className="gg-orang">
                    <Inisial nama={nama} />
                    <span className="gg-tx">
                      <b><NamaGelar nama={nama} /></b>
                      <small>{labelAlasan('IZIN', awal.jenis_izin)}, {jumlah(baris)} jam pelajaran belum ada pengganti</small>
                    </span>
                    {terbuka.length > 1 && jumlah(terbuka) <= MAKS_SESI && (
                      <button
                        type="button"
                        className="dabt polos gg-semua"
                        aria-haspopup="dialog"
                        aria-label={`Satu pengganti untuk semua jam ${nama}, ${formatTanggal(tanggal)}`}
                        onClick={() => onPilih({ ...awal, jadwal_ids: terbuka.flatMap((b) => b.jadwal_ids ?? []) }, terbuka)}
                      >
                        Satu pengganti untuk semua
                      </button>
                    )}
                  </div>
                  <ul className="gg-blok">
                    {baris.map((p) => (
                      <li key={(p.jadwal_ids ?? []).join()}>
                        <span className="gg-jam"><b>{jam(p.jam_mulai)}</b><small>sampai {jam(p.jam_selesai)}</small></span>
                        <span className="gg-tx">
                          <b>{p.kelas || '-'}</b>
                          <small>{p.mata_pelajaran || '-'}{p.jumlah_jam > 0 ? `, ${p.jumlah_jam} jam pelajaran` : ''}</small>
                        </span>
                        {tombolPilih(p)}
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        ))}
      </IsiDaftar>
    </section>
  );
};

BagianPerlu.propTypes = {
  onPilih: PropTypes.func.isRequired,
  /** Tombol Ganti satu penggantian, atau null; aturannya sama dengan tabel. */
  aksiGanti: PropTypes.func.isRequired,
  /** Benar bila batas menunjuk satu baris sudah lewat. */
  lewat: PropTypes.func.isRequired,
};

export default BagianPerlu;
