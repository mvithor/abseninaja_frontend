// "Kalender semester": tampilan Kalender (satu kotak satu hari, satu kolom satu pekan) atau Pola per hari, dengan tiga lapisan
// (hari efektif, kehadiran murid, realisasi mengajar). Kotak dan pola dari kalender-harian (satu permintaan); tile dari rute
// pekan, kehadiran, atau realisasi, dimuat bila lapisannya dibuka.
import PropTypes from 'prop-types';
import { NAMA_BULAN } from '../../../agenda-akademik/aturanAgenda';
import {
  LAPISAN, LEGENDA_SKALA, NAMA_HARI, NAMA_HARI_SINGKAT, TAMPILAN, detailHari, kelasKotak, rentangTanggal, tanggalHariPanjang,
} from '../../aturanLaporanKalender';
import { GalatKp } from '../../desain/Kartu';
import IkonLaporan from '../IkonLaporan';
import { geserRadio } from './papanKetik';
import TagKalender from './TagKalender';

export const TanpaDataKalender = () => (
  <div className="kx-ok">
    <span className="ico"><IkonLaporan nama="cal" s={22} w={1.8} /></span>
    <b>Data belum tersedia untuk semester ini</b>
    <span>Realisasi mengajar dan kehadiran murid hanya ada sejak sekolah memakai Abseninaja. Kalender pekan efektif tetap bisa dilihat.</span>
  </div>
);

const Kelompok = ({ label, pilihan, nilai, onPilih, kelas = '' }) => (
  <div className={`lk-ms ${kelas}`.trim()} role="radiogroup" aria-label={label} onKeyDown={geserRadio}>
    {pilihan.map((p) => (
      <button key={p.id} type="button" role="radio" aria-checked={nilai === p.id} tabIndex={nilai === p.id ? 0 : -1} onClick={() => onPilih(p.id)}>{p.label}</button>
    ))}
  </div>
);
Kelompok.propTypes = {
  label: PropTypes.string.isRequired, pilihan: PropTypes.array.isRequired, nilai: PropTypes.string.isRequired, onPilih: PropTypes.func.isRequired, kelas: PropTypes.string,
};

const Tile = ({ t }) => (
  <div className="lk-m">
    <span className="l">{t.label}</span>
    <b>{t.nilai}{t.satuan && <i className="lk-u">{t.satuan}</i>}</b>
    <small>{t.bantu}</small>
  </div>
);
Tile.propTypes = { t: PropTypes.shape({ label: PropTypes.string, nilai: PropTypes.string, satuan: PropTypes.string, bantu: PropTypes.string }).isRequired };

const labelKotak = (k) => {
  const nama = k.agenda?.map((a) => a.nama) ?? [];
  return `${tanggalHariPanjang(k.tanggal)}${nama.length ? `. ${nama.join(', ')}` : ''}${k.status === 'LIBUR' ? '. Libur' : ''}`;
};

const Kalender = ({ kolom, lapisan, hariIni, terpilih, onPilihHari }) => {
  let bulanAwal = null;
  return (
    <div className="lk-kw">
      <div className="lk-km">
        <div className="lk-kl">
          <em />
          {NAMA_HARI_SINGKAT.map((h) => <span key={h}>{h}</span>)}
          <span className="wn" />
        </div>
        {kolom.map((k) => {
          const bulan = Number(k.hari[3].tanggal.slice(5, 7));
          const pertama = bulanAwal !== bulan;
          bulanAwal = bulan;
          return (
            <div className="lk-kc" key={k.n}>
              <em>{pertama ? NAMA_BULAN[bulan - 1].slice(0, 3) : ''}</em>
              {k.hari.map((h) => {
                const aktif = terpilih === h.tanggal;
                return (
                  <button
                    key={h.tanggal}
                    type="button"
                    className={`lk-kd ${kelasKotak(h, lapisan)}${aktif ? ' on' : ''}${h.tanggal === hariIni ? ' now' : ''}`}
                    aria-label={h.luar ? `${tanggalHariPanjang(h.tanggal)}. Di luar semester` : labelKotak(h)}
                    aria-pressed={aktif}
                    disabled={h.luar}
                    onClick={() => onPilihHari(aktif ? '' : h.tanggal)}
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
  kolom: PropTypes.array.isRequired, lapisan: PropTypes.string.isRequired, hariIni: PropTypes.string, terpilih: PropTypes.string, onPilihHari: PropTypes.func.isRequired,
};

const Legenda = ({ kolom, lapisan }) => {
  if (lapisan !== 'efektif') {
    return (
      <ul className="lk-lg sc">
        {LEGENDA_SKALA.map((teks, i) => <li key={teks}><i className={`b${i + 1}`} />{teks}</li>)}
      </ul>
    );
  }
  const hitung = (f) => kolom.filter(f).length;
  const belum = hitung((k) => k.status === 'BELUM');
  return (
    <ul className="lk-lg sc2">
      <li><i className="tatap" />Tatap muka <b>{hitung((k) => k.kelas === 'tatap')}</b></li>
      <li><i className="lain" />Keperluan lain <b>{hitung((k) => k.kelas === 'lain')}</b></li>
      <li><i className="tidak" />Tidak efektif <b>{hitung((k) => k.kelas === 'tidak')}</b></li>
      {belum > 0 && <li><i className="belum" />Belum berjalan <b>{belum}</b></li>}
    </ul>
  );
};
Legenda.propTypes = { kolom: PropTypes.array.isRequired, lapisan: PropTypes.string.isRequired };

const DetailHari = ({ kotak, kolom, sebutanMurid, onTutup }) => {
  const d = detailHari(kotak, kolom, sebutanMurid);
  return (
    <div className="lk-wdc">
      <div className="h">
        <b>{d.judul}</b>
        <span>{d.pekan}</span>
        <button type="button" className="lk-x" aria-label="Tutup rincian hari" onClick={onTutup}><IkonLaporan nama="x" s={16} w={2.2} /></button>
      </div>
      <div className="r">
        <TagKalender tag={d.tag} />
        {d.sebagianKelasMasuk && <span>Sebagian kelas tetap masuk pada hari ini.</span>}
        {d.hadir && <span>{d.hadir}</span>}
        {d.realisasi && <span>{d.realisasi}</span>}
      </div>
      {d.agenda.length
        ? <ul>{d.agenda.map((a) => <li key={a}><IkonLaporan nama="chk" s={14} w={2.4} />{a}</li>)}</ul>
        : <p>Tidak ada agenda pada hari ini.</p>}
    </div>
  );
};
DetailHari.propTypes = {
  kotak: PropTypes.object.isRequired, kolom: PropTypes.object.isRequired, sebutanMurid: PropTypes.string, onTutup: PropTypes.func.isRequired,
};

const Pola = ({ pola }) => {
  if (pola.kosong) {
    return <div className="lk-em"><IkonLaporan nama="info" s={18} w={1.9} /><span>Belum ada data untuk lapisan ini.</span></div>;
  }
  const ada = pola.nilai.filter((v) => v !== null);
  const maks = Math.max(...ada);
  const min = Math.min(...ada);
  const dasar = Math.min(80, min - 2);
  const tinggi = (v) => (pola.satuan === 'hari' ? (v / (maks || 1)) * 100 : Math.max(4, ((v - dasar) / (100 - dasar)) * 100));
  const tulis = (v) => {
    if (v === null) return '-';
    return pola.satuan === 'hari' ? `${v} hari` : `${Number.isInteger(Math.round(v * 10) / 10) ? Math.round(v * 10) / 10 : (Math.round(v * 10) / 10).toFixed(1).replace('.', ',')}%`;
  };
  return (
    <>
      <div className="lk-bc six" role="group" aria-label="Pola per hari">
        {pola.nilai.map((v, i) => (
          <div className={`lk-bcol${i === pola.rendah ? ' lo' : ''}`} key={NAMA_HARI[i]}>
            <span className="br">
              <span className="vv">{tulis(v)}</span>
              {v !== null && <i style={{ height: `${Math.max(8, tinggi(v) * 1.3).toFixed(0)}px` }} />}
            </span>
            <span className="wn">{NAMA_HARI[i]}</span>
          </div>
        ))}
      </div>
      <p className="lk-axs">{pola.keterangan}</p>
    </>
  );
};
Pola.propTypes = {
  pola: PropTypes.shape({ nilai: PropTypes.array, rendah: PropTypes.number, kosong: PropTypes.bool, satuan: PropTypes.string, keterangan: PropTypes.string }).isRequired,
};

const KartuKalender = ({
  semester, kalender, kolom, lapisan, tampilan, terpilih, tile, pola, tanpaData, onLapisan, onTampilan, onPilihHari,
  pilihanLapisan = LAPISAN, kosong = <TanpaDataKalender />, sebutanMurid,
}) => {
  const kotak = terpilih ? kolom.flatMap((k) => k.hari.map((h) => ({ h, k }))).find((x) => x.h.tanggal === terpilih) : null;
  return (
    <section className="kt lk-c lk-cal" aria-label="Kalender semester">
      <div className="kx-hd">
        <div>
          <h2>Kalender semester</h2>
          <p className="kx-sb">{`${semester.mulai && semester.selesai ? rentangTanggal(semester.mulai, semester.selesai) : 'Tanggal semester belum diatur'}. Satu kotak satu hari, satu kolom satu pekan.`}</p>
        </div>
        <Kelompok label="Tampilan" pilihan={TAMPILAN} nilai={tampilan} onPilih={onTampilan} kelas="lk-sm" />
      </div>
      <Kelompok label="Lapisan kalender" pilihan={pilihanLapisan} nilai={lapisan} onPilih={onLapisan} />
      {tanpaData ? kosong : (
        <>
          {tile.memuat && (
            <div className="lk-ts four" aria-busy="true">
              {[0, 1, 2, 3].map((i) => <span key={i} className="sk" style={{ height: 124, borderRadius: 12 }} />)}
            </div>
          )}
          {tile.galat && <GalatKp judul="Angka ringkasan belum bisa dimuat" pesan={tile.galat} onUlang={tile.onUlang} ulangDikunci={tile.ulangDikunci} />}
          {tile.daftar.length > 0 && <div className="lk-ts four">{tile.daftar.map((t) => <Tile key={t.label} t={t} />)}</div>}
          {tampilan === 'kal' ? (
            <>
              <Kalender kolom={kolom} lapisan={lapisan} hariIni={kalender.hariIni} terpilih={terpilih} onPilihHari={onPilihHari} />
              <Legenda kolom={kolom} lapisan={lapisan} />
              <div className="lk-wd" id="lk-wd" aria-live="polite">
                {kotak && <DetailHari kotak={kotak.h} kolom={kotak.k} sebutanMurid={sebutanMurid} onTutup={() => onPilihHari('')} />}
              </div>
            </>
          ) : <Pola pola={pola} />}
        </>
      )}
    </section>
  );
};

KartuKalender.propTypes = {
  semester: PropTypes.shape({ mulai: PropTypes.string, selesai: PropTypes.string }).isRequired,
  kalender: PropTypes.shape({ hariIni: PropTypes.string }).isRequired,
  kolom: PropTypes.array.isRequired,
  lapisan: PropTypes.string.isRequired,
  tampilan: PropTypes.string.isRequired,
  terpilih: PropTypes.string.isRequired,
  tile: PropTypes.shape({
    daftar: PropTypes.array, memuat: PropTypes.bool, galat: PropTypes.string, onUlang: PropTypes.func, ulangDikunci: PropTypes.number,
  }).isRequired,
  pola: PropTypes.object.isRequired,
  tanpaData: PropTypes.bool.isRequired,
  onLapisan: PropTypes.func.isRequired,
  onTampilan: PropTypes.func.isRequired,
  onPilihHari: PropTypes.func.isRequired,
  pilihanLapisan: PropTypes.array,
  kosong: PropTypes.node,
  sebutanMurid: PropTypes.string,
};

export default KartuKalender;
