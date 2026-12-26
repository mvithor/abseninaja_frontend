// Tab Piket: giliran per hari, giliran anak berikutnya, dan petugas pada hari itu. Server tidak mengirim nama kelompok,
// uraian tugas, atau jam piket, jadi bagian itu tidak tampil.
import PropTypes from 'prop-types';
import { IconSquareCheck } from '@tabler/icons-react';
import { formatTanggal } from 'src/components/wali-mobile/mobileConfig';
import { inisial } from 'src/layouts/admin-sekolah/gayaBersama';
import Info from 'src/apps/wali/dasbor/Info';
import BilahAnak from 'src/apps/wali/kehadiran/BilahAnak';
import { susunPekan } from './dataJadwal';
import { hitungLagi, piketAnak } from './dataUjianPiket';
import { usePiketAnak } from './useUjianPiket';
import KartuKosong from './KartuKosong';
import KeadaanAnak from './KeadaanAnak';
import Pekan from './Pekan';
import { PENJELASAN } from './penjelasan';

/** "Piket kebersihan kelas X TKJ 1"; nama kelas yang sudah diawali "Kelas" tidak diulang. */
const sebutKelas = (kelas) => `Piket kebersihan ${/^kelas\b/i.test(kelas || '') ? kelas.replace(/^k/, 'K') : ['kelas', kelas].filter(Boolean).join(' ')}`;

const Rota = ({ rota, kelas, panggil }) => (
  <section className="kt has-inf" aria-labelledby="h-pr">
    <Info {...PENJELASAN.piket} />
    <div className="kt-h">
      <div>
        <h2 id="h-pr">Giliran per hari</h2>
        <div className="ket">{sebutKelas(kelas)}</div>
      </div>
    </div>
    <ul className="rl pkl" aria-label="Giliran piket per hari">
      {rota.map((h) => (
        <li key={h.id} className={`pkr${h.milik ? ' me' : ''}`}>
          <span className="pd">{h.nama}</span>
          <span className="pt"><b>{h.anggota.length ? `${h.anggota.length} murid` : 'Belum ada petugas'}</b></span>
          {h.milik && <span className="tg jalan">{`Giliran ${panggil}`}</span>}
        </li>
      ))}
    </ul>
  </section>
);
Rota.propTypes = { rota: PropTypes.array.isRequired, kelas: PropTypes.string, panggil: PropTypes.string.isRequired };

const Berikutnya = ({ giliran, hariIni }) => (
  <section className="kt has-inf" aria-labelledby="h-pn">
    <Info {...PENJELASAN.piketBerikutnya} />
    <h2 id="h-pn">Giliran berikutnya</h2>
    <div className="pkn">
      <span className="ico" aria-hidden="true"><IconSquareCheck size={22} stroke={1.8} /></span>
      <div className="tx">
        <b>{formatTanggal(giliran.tanggal, { hari: true, panjang: true })}</b>
        <span>Piket kebersihan kelas</span>
      </div>
      <span className="tg next">{hitungLagi(giliran.tanggal, hariIni)}</span>
    </div>
  </section>
);
Berikutnya.propTypes = { giliran: PropTypes.object.isRequired, hariIni: PropTypes.string.isRequired };

/** Petugas pada hari giliran berikutnya. Nama anak ditandai hanya bila tepat satu petugas bernama sama persis. */
const Anggota = ({ giliran, nama, panggil }) => {
  const sama = giliran.anggota.filter((a) => a === nama).length === 1;
  return (
    <section className="kt has-inf" aria-labelledby="h-pa">
      <Info {...PENJELASAN.anggotaPiket} />
      <div className="kt-h">
        <div>
          <h2 id="h-pa">{`Petugas hari ${giliran.nama}`}</h2>
          <div className="ket">{`${giliran.anggota.length} murid`}</div>
        </div>
      </div>
      <ul className="ang">
        {giliran.anggota.map((a, i) => (
          // Nama bisa kembar dan server tidak mengirim id petugas, jadi urutan ikut menjadi kunci.
          <li key={`${a}-${i}`}>
            <span className="avt" aria-hidden="true">{inisial(a)}</span>
            <span>
              {a}
              {sama && a === nama && <small>{panggil}</small>}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
};
Anggota.propTypes = { giliran: PropTypes.object.isRequired, nama: PropTypes.string.isRequired, panggil: PropTypes.string.isRequired };

const Isi = ({ piket, anak, hariIni }) => {
  if (!piket) return <KartuKosong ikon={IconSquareCheck} judul="Piket belum bisa ditampilkan" teks={`Data piket ${anak.panggil} belum tersedia di halaman ini.`} />;
  if (!piket.terdaftar) {
    return <KartuKosong ikon={IconSquareCheck} judul={`${anak.panggil} belum punya giliran piket`} teks="Giliran piket diatur oleh wali kelas." />;
  }
  if (!piket.berikutnya) {
    return <KartuKosong ikon={IconSquareCheck} judul="Hari piket belum bisa ditampilkan" teks={`Hari piket ${anak.panggil} belum bisa dibaca dari data sekolah.`} />;
  }
  return (
    <>
      {piket.takLengkap && <p className="catatan">Sebagian hari piket belum bisa ditampilkan.</p>}
      <div className="jg2">
        <Rota rota={piket.rota} kelas={piket.kelas} panggil={anak.panggil} />
        <div className="jl2">
          <Berikutnya giliran={piket.berikutnya} hariIni={hariIni} />
          {piket.berikutnya.anggota.length > 0 && <Anggota giliran={piket.berikutnya} nama={anak.nama} panggil={anak.panggil} />}
        </div>
      </div>
    </>
  );
};
Isi.propTypes = { piket: PropTypes.object, anak: PropTypes.object.isRequired, hariIni: PropTypes.string.isRequired };

const TabPiket = ({ daftar, anak, pilih, hariIni }) => {
  const q = usePiketAnak(anak.id);
  return (
    <>
      <BilahAnak daftar={daftar} anak={anak} pilih={pilih}>
        <Pekan pekan={susunPekan(hariIni)} />
      </BilahAnak>
      <KeadaanAnak query={q} panggil={anak.panggil}>
        {(data) => <Isi piket={piketAnak(data, anak.id, hariIni)} anak={anak} hariIni={hariIni} />}
      </KeadaanAnak>
    </>
  );
};
TabPiket.propTypes = {
  daftar: PropTypes.array.isRequired, anak: PropTypes.object.isRequired, pilih: PropTypes.func.isRequired, hariIni: PropTypes.string.isRequired,
};

export default TabPiket;
