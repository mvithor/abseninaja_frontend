// "Tren kehadiran murid" (Ringkasan dan Kehadiran Murid): jumlah tidak hadir per hari, sebagai grafik atau tabel. Rute server melayani 7 atau 30 hari.
import { useState } from 'react';
import PropTypes from 'prop-types';
import Dropdown from '../../admin-sekolah/dasbor/umum/Dropdown.jsx';
import Ikon from '../desain/Ikon.jsx';
import Kartu from '../desain/Kartu.jsx';
import GrafikBatang from './GrafikBatang.jsx';
import { labelHariPendek } from './aturanRingkasan.js';
import { persenTitik } from './aturanK1.js';

const OPSI = [{ nilai: '7', teks: '7 hari terakhir' }, { nilai: '30', teks: '30 hari terakhir' }];
const kosong = (nilai) => nilai ?? '-';
const teksPersen = (nilai) => (nilai === null ? '-' : `${nilai.toLocaleString('id-ID')}%`);

const Tabel = ({ batang }) => (
  <div className="kx-tbw">
    <table className="kx-tb kx-tb-tren">
      <thead><tr><th>Tanggal</th><th>Hadir</th><th>Terlambat</th><th>Sakit</th><th>Izin</th><th>Tanpa ket.</th><th>% hadir</th></tr></thead>
      <tbody>
        {[...batang].reverse().map((b) => (b.libur || b.tanpaData ? (
          <tr className="lb" key={b.tanggal}>
            <td>{labelHariPendek(b.tanggal)}</td>
            <td colSpan={6} style={{ textAlign: 'center' }}>{b.libur ? 'Libur' : 'Belum ada data kehadiran'}</td>
          </tr>
        ) : (
          <tr key={b.tanggal}>
            <td>{`${labelHariPendek(b.tanggal)}${b.sementara ? ' (sementara)' : ''}`}</td><td>{kosong(b.hadir)}</td><td>{kosong(b.terlambat)}</td><td>{kosong(b.sakit)}</td><td>{kosong(b.izin)}</td><td>{kosong(b.alpa)}</td>
            <td>{teksPersen(persenTitik(b))}</td>
          </tr>
        )))}
      </tbody>
    </table>
  </div>
);
Tabel.propTypes = { batang: PropTypes.array.isRequired };

const KartuTren = ({ hari, onHari, tren, memuat, galat, onUlang, kelas = 'kx-7', dipilih, onPilih }) => {
  const [tampil, setTampil] = useState('grafik');
  const periode = `${hari} hari terakhir`;
  // Hari yang batangnya tampil tetapi belum masuk rata-rata (server mengirim `sementara`).
  const hariSementara = (tren?.batang ?? []).filter((b) => b.sementara && b.absen !== null).map((b) => labelHariPendek(b.tanggal)).join(', ');
  const tombol = (nilai, label, ikon) => (
    <button type="button" aria-pressed={tampil === nilai} aria-label={label} onClick={() => setTampil(nilai)}>
      <Ikon nama={ikon} s={18} />
    </button>
  );
  return (
    <Kartu
      judul="Tren kehadiran murid"
      sub="Jumlah murid tidak hadir per hari sekolah. Makin pendek batang, makin baik."
      kelas={kelas}
      memuat={memuat}
      galat={galat}
      adaData={Boolean(tren)}
      onUlang={onUlang}
      tinggiMuat={260}
      kanan={(
        <div className="kx-ct">
          <div className="kx-dd">
            <Dropdown id="kp-tren-hari" label="Rentang tren" teks={periode} opsi={OPSI.map((o) => ({ ...o, dipilih: o.nilai === String(hari) }))} onPilih={(v) => onHari(Number(v))} />
          </div>
          <div className="kx-seg" role="group" aria-label="Tampilan">
            {tombol('grafik', 'Grafik', 'chart')}
            {tombol('tabel', 'Tabel', 'tbl')}
          </div>
        </div>
      )}
    >
      {tren && tren.batang.length === 0 && <p className="kx-fo">{`Belum ada data kehadiran pada ${periode}.`}</p>}
      {tren && tren.batang.length > 0 && (
        <>
          {tren.rataAbsen === null ? (
            <p className="kx-fo" role="status">
              {tren.hanyaSementara && 'Angka hari ini masih sementara, jadi belum masuk rata-rata.'}
              {!tren.hanyaSementara && (tren.batang.every((b) => b.libur)
                ? `Libur selama ${periode}, tanpa data kehadiran.`
                : `Belum ada data kehadiran pada ${periode}.`)}
            </p>
          ) : (
            <div className="kx-hl">
              {tren.rataPersen !== null && (
                <>
                  <b>{`${tren.rataPersen.toLocaleString('id-ID')}%`}</b>
                  <span>{`rata-rata hadir, ${periode}`}</span>
                </>
              )}
              <span className="sp" />
              <span>{`${tren.rataAbsen} murid tidak hadir per hari`}</span>
            </div>
          )}
          {tampil === 'tabel' ? <Tabel batang={tren.batang} /> : <GrafikBatang batang={tren.batang} dipilih={dipilih} onPilih={onPilih} />}
          {tampil === 'grafik' && tren.batang.some((b) => b.libur || b.tanpaData) && (
            <p className="kx-fo">Arsir: libur. Garis putus-putus: belum ada data.</p>
          )}
          {/* Bila hanya hari ini yang berangka, baris status di atas sudah menyatakannya. */}
          {tampil === 'grafik' && hariSementara && !tren.hanyaSementara && (
            <p className="kx-fo">{`${hariSementara} (sementara): belum masuk rata-rata.`}</p>
          )}
          <p className="kx-fo">
            {tampil === 'tabel' && 'Sumber: absensi harian dan kalender.'}
            {tampil === 'grafik' && tren.rataAbsen !== null && `Paling banyak tidak hadir: ${tren.terbanyak.label} (${tren.terbanyak.absen} murid). Paling sedikit: ${tren.tersedikit.label} (${tren.tersedikit.absen} murid). `}
            {tampil === 'grafik' && (onPilih ? 'Klik batang untuk melihat kelas pada hari itu.' : 'Arahkan kursor ke batang untuk rincian.')}
          </p>
        </>
      )}
    </Kartu>
  );
};

KartuTren.propTypes = {
  hari: PropTypes.number.isRequired, onHari: PropTypes.func.isRequired, tren: PropTypes.object, memuat: PropTypes.bool,
  galat: PropTypes.string, onUlang: PropTypes.func, kelas: PropTypes.string, dipilih: PropTypes.string, onPilih: PropTypes.func,
};

export default KartuTren;
