// Kartu "Kalender semester": lapisan (hari efektif, realisasi mengajar, kehadiran murid), empat angka, dan pada lapisan hari
// efektif kalender satu kotak satu hari atau pola per hari. Server Waka belum memberi angka realisasi dan kehadiran per hari,
// jadi dua lapisan itu hanya menampilkan angka semester.
import { useLayoutEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { rentangTanggal, tanggalHariPanjang } from '../../kepala-sekolah/aturanLaporanKalender.js';
import { NAMA_BULAN } from '../../agenda-akademik/aturanAgenda.js';
import IkonWaka from '../tampilan/IkonWaka.jsx';
import {
  HARI_SINGKAT, LAPISAN, TAMPILAN, labelKotak, susunPola, tagHari,
} from './aturanLapkal.js';
import {
  Angka, AngkaMuat, Batang, Pilihan, Sumber, Tag,
} from './Potongan.jsx';

export const PESAN_TANPA_HARIAN = 'Angka per hari belum tersedia untuk lapisan ini. Rinciannya ada di tabel pada kartu Rincian.';

const Petunjuk = ({ children }) => (
  <p className="lk-hint">
    <IkonWaka nama="info" s={16} w={1.8} />
    {children}
  </p>
);
Petunjuk.propTypes = { children: PropTypes.node.isRequired };

const RincianHari = ({
  hari, pekan, onTutup, onBukaTenggat,
}) => (
  <div className="lk-wdc">
    <div className="h">
      <b>{tanggalHariPanjang(hari.tanggal)}</b>
      <span>{`Pekan ${pekan}`}</span>
      <button type="button" className="lk-x" aria-label="Tutup rincian hari" onClick={onTutup}><IkonWaka nama="x" s={16} w={2} /></button>
    </div>
    <div className="r"><Tag tag={tagHari(hari)} /></div>
    {hari.agenda.length > 0 && (
      <ul>{hari.agenda.map((a) => <li key={a}><IkonWaka nama="check" s={14} w={2.4} />{a}</li>)}</ul>
    )}
    {hari.agenda.length === 0 && hari.tenggat.length === 0 && <p>Tidak ada agenda pada hari ini.</p>}
    {hari.tenggat.length > 0 && (
      <div className="lk-tgt">
        <IkonWaka nama="jam" w={1.8} />
        <span><b>Tenggat perangkat ajar</b>{hari.tenggat.join(', ')}</span>
        <button type="button" className="dabt lunak" onClick={onBukaTenggat}>Buka Tenggat</button>
      </div>
    )}
  </div>
);
RincianHari.propTypes = {
  hari: PropTypes.object.isRequired, pekan: PropTypes.number.isRequired, onTutup: PropTypes.func.isRequired,
  onBukaTenggat: PropTypes.func.isRequired,
};

/** Gulir mendatar: awalnya ke pekan berjalan (atau ujung semester). */
const Kalender = ({
  kolom, hariIni, terpilih, onPilih,
}) => {
  const gulir = useRef(null);
  const awal = kolom[0]?.mulai;
  useLayoutEffect(() => {
    const el = gulir.current;
    if (!el) return;
    const kini = el.querySelector('.lk-kc.kini');
    el.scrollLeft = kini ? Math.max(0, kini.offsetLeft + kini.offsetWidth + 60 - el.clientWidth) : el.scrollWidth;
  }, [awal, kolom.length]);
  let bulanLama = null;
  return (
    <div className="lk-scroll" ref={gulir}>
      <div className="lk-km">
        <div className="lk-kl">
          <em />
          {HARI_SINGKAT.map((h) => <span key={h}>{h}</span>)}
          <span className="wn">Pekan</span>
        </div>
        {kolom.map((k) => {
          // Bulan sebuah pekan = bulan hari Kamisnya.
          const bulan = Number(k.hari[3].tanggal.slice(5, 7));
          const baru = bulan !== bulanLama;
          bulanLama = bulan;
          const kini = Boolean(hariIni) && k.mulai <= hariIni && k.selesai >= hariIni;
          return (
            <div className={kini ? 'lk-kc kini' : 'lk-kc'} key={k.mulai}>
              <em>{baru ? NAMA_BULAN[bulan - 1].slice(0, 3) : ''}</em>
              {k.hari.map((h) => {
                const aktif = terpilih === h.tanggal;
                const label = labelKotak(h);
                return (
                  <button
                    key={h.tanggal}
                    type="button"
                    className={['lk-kd', h.jenis, h.adaAgenda && 'info', h.tenggat.length > 0 && 'tgt', aktif && 'on'].filter(Boolean).join(' ')}
                    aria-label={label}
                    title={label}
                    aria-pressed={aktif}
                    disabled={h.jenis === 'luar'}
                    onClick={() => onPilih(aktif ? '' : h.tanggal)}
                  />
                );
              })}
              <span className="wn">{k.n}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
Kalender.propTypes = {
  kolom: PropTypes.array.isRequired, hariIni: PropTypes.string, terpilih: PropTypes.string.isRequired, onPilih: PropTypes.func.isRequired,
};

const HariEfektif = ({
  kolom, tampilan, hariIni, hariEfektif, onBukaTenggat,
}) => {
  const [terpilih, setTerpilih] = useState('');
  if (tampilan === 'pola') {
    return (
      <ul className="lk-pola">
        {susunPola(kolom, hariEfektif).map((p) => (
          <li key={p.nama}>
            <span>{p.nama}</span>
            <Batang persen={p.persen} />
            <b>{p.teks}</b>
          </li>
        ))}
      </ul>
    );
  }
  const pekan = kolom.find((k) => k.hari.some((h) => h.tanggal === terpilih));
  const hari = pekan?.hari.find((h) => h.tanggal === terpilih);
  const semua = kolom.flatMap((k) => k.hari);
  const tanpaPelajaran = semua.some((h) => h.jenis === 'tidak' && !h.libur);
  return (
    <>
      <Kalender kolom={kolom} hariIni={hariIni} terpilih={terpilih} onPilih={setTerpilih} />
      <ul className="lk-lg">
        <li><i className="tatap" />Hari belajar</li>
        <li><i className="lain" />Asesmen, kegiatan, atau administrasi</li>
        <li><i className="tidak" />{tanpaPelajaran ? 'Libur atau tanpa pelajaran' : 'Libur'}</li>
        {semua.some((h) => h.tenggat.length > 0) && <li><i className="tgt" />Tenggat perangkat ajar</li>}
      </ul>
      <div aria-live="polite">
        {hari
          ? <RincianHari hari={hari} pekan={pekan.n} onTutup={() => setTerpilih('')} onBukaTenggat={onBukaTenggat} />
          : <Petunjuk>Ketuk satu kotak untuk melihat agenda hari itu.</Petunjuk>}
      </div>
    </>
  );
};
HariEfektif.propTypes = {
  kolom: PropTypes.array.isRequired, tampilan: PropTypes.string.isRequired, hariIni: PropTypes.string, hariEfektif: PropTypes.number,
  onBukaTenggat: PropTypes.func.isRequired,
};

/**
 * `tile`: sumber empat angka (`daftar` diisi bila siap). `harian`: sumber kalender (`kolom` bila siap; `tidakTersedia` =
 * kalimat bila server tidak menyediakannya).
 */
const KartuKalender = ({
  semester, lapisan, onLapisan, tile, harian, hariIni, hariEfektif, onBukaTenggat,
}) => {
  const [tampilan, setTampilan] = useState('kal');
  const efektif = lapisan === 'efektif';
  return (
    <section className="kt lk-c lk-cal">
      <div className="lk-hd">
        <div>
          <h2>Kalender semester</h2>
          <p>{`${rentangTanggal(semester.tanggal_mulai, semester.tanggal_selesai)}.${efektif ? ' Satu kotak satu hari, satu kolom satu pekan.' : ''}`}</p>
        </div>
        {efektif && <Pilihan kelas="lk-ms lk-sm" label="Tampilan" opsi={TAMPILAN} nilai={tampilan} onPilih={setTampilan} />}
      </div>
      <Pilihan kelas="lk-ms" label="Lapisan kalender" opsi={LAPISAN} nilai={lapisan} onPilih={onLapisan} />
      <Sumber sumber={tile} judul="Angka ringkasan belum bisa dimuat" rangka={<AngkaMuat />}>
        {() => <Angka daftar={tile.daftar} />}
      </Sumber>
      {efektif && harian.tidakTersedia && <Petunjuk>{harian.tidakTersedia}</Petunjuk>}
      {efektif && !harian.tidakTersedia && (
        <Sumber sumber={harian} judul="Kalender harian belum bisa dimuat">
          {() => (
            <HariEfektif kolom={harian.kolom} tampilan={tampilan} hariIni={hariIni} hariEfektif={hariEfektif} onBukaTenggat={onBukaTenggat} />
          )}
        </Sumber>
      )}
      {!efektif && <Petunjuk>{PESAN_TANPA_HARIAN}</Petunjuk>}
    </section>
  );
};

KartuKalender.propTypes = {
  semester: PropTypes.shape({ tanggal_mulai: PropTypes.string, tanggal_selesai: PropTypes.string }).isRequired,
  lapisan: PropTypes.string.isRequired,
  onLapisan: PropTypes.func.isRequired,
  tile: PropTypes.object.isRequired,
  harian: PropTypes.object.isRequired,
  hariIni: PropTypes.string,
  hariEfektif: PropTypes.number,
  onBukaTenggat: PropTypes.func.isRequired,
};

export default KartuKalender;
