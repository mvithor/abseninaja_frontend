// Kartu "Presensi hari ini" (gr-pr) dan kalender kehadiran bulan berjalan. Lokasi, bukan scan QR; jam pulang dan terlambat
// dari server. Kalender hanya presensi sekolah ("Presensi pagi"): isian mengajar tidak membuat guru Hadir.
import { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { GalatKp } from 'src/apps/kepala-sekolah/desain/Kartu';
import { jamSekarangDiZona, labelZona, tanpaLokasiSekolah } from 'src/apps/presensi-pegawai/aturanPresensi';
import { labelBulan } from 'src/apps/agenda-akademik/aturanAgenda';
import IkonGuru from '../desain/IkonGuru';
import KartuGuru from '../desain/KartuGuru';
import TagGuru from '../desain/TagGuru';
import { tanpaAngkaBulan } from '../presensi/aturanPresensiGuru';
import {
  aksiPresensi, bulanDariTanggal, kalenderPresensi, nilaiPresensi, tagPresensi, tagTanpaPulang, teksTombolPresensi, titikJam,
} from './presensiDasbor';
import { tanggalPanjang } from './ringkasDasbor';

const HARI_PEKAN = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
const LEGENDA = [['hadir', 'Hadir'], ['terlambat', 'Terlambat'], ['izin', 'Izin'], ['sakit', 'Sakit']];
const IKON_LEGENDA = { hadir: 'chk', terlambat: 'clk', izin: 'doc', sakit: 'pls' };

/** Jam sekarang di zona sekolah, berjalan dengan timer lokal; dipakai juga halaman Presensi guru. */
export const Jam = ({ zona }) => {
  const [jam, setJam] = useState(() => jamSekarangDiZona(zona));
  useEffect(() => {
    setJam(jamSekarangDiZona(zona));
    const t = setInterval(() => setJam(jamSekarangDiZona(zona)), 1000);
    return () => clearInterval(t);
  }, [zona]);
  return <b>{titikJam(jam.slice(0, 5))}<em> {labelZona(zona)}</em></b>;
};
Jam.propTypes = { zona: PropTypes.string.isRequired };

/** Tag status, dan bila ada penanda kedua di sampingnya; dipakai juga halaman Presensi guru. */
export const TagStatus = ({ tag, penanda = null }) => (penanda ? (
  <span style={{ display: 'inline-flex', flexWrap: 'wrap', gap: 8 }}><TagGuru {...tag} /><TagGuru {...penanda} /></span>
) : <TagGuru {...tag} />);
TagStatus.propTypes = { tag: PropTypes.object.isRequired, penanda: PropTypes.object };

const Kalender = ({ riwayat, hariIni, zona, onRiwayat }) => {
  const bulan = bulanDariTanggal(hariIni);
  const judul = (
    <h3>{labelBulan(bulan)} <small>Presensi pagi</small></h3>
  );
  if (riwayat.isPending) {
    return <div className="mh" aria-busy="true">{judul}<span className="sk" style={{ height: 240, borderRadius: 12, width: '100%' }} /></div>;
  }
  if (riwayat.isError) {
    return (
      <div className="mh">
        {judul}
        <p className="note">Kalender kehadiran belum bisa dimuat.</p>
        <button type="button" className="kx-lk" onClick={() => riwayat.refetch()}>Coba lagi</button>
      </div>
    );
  }
  const k = kalenderPresensi(bulan, riwayat.data?.daftar, hariIni, zona, riwayat.data?.presensi_mulai);
  const tanpaAngka = tanpaAngkaBulan(k);
  return (
    <>
      <div className="mh">
        {judul}
        {!tanpaAngka && <span className="smr"><b>{k.ringkas.hadirTotal}</b> dari {k.ringkas.hari} hari sekolah hadir</span>}
      </div>
      <span className="pm-pb"><i className="a" style={{ width: `${k.persen}%` }} /></span>
      <div className="gr-cal">
        <ul className="wd">{HARI_PEKAN.map((h) => <li key={h}>{h}</li>)}</ul>
        <ul className="dy">
          {Array.from({ length: k.kosongAwal }, (_, i) => <li key={`e${i}`} className="e" aria-hidden="true" />)}
          {k.sel.map((s) => (
            <li key={s.tanggal} className={`c ${s.kelas}${s.sekarang ? ' now' : ''}`} title={s.label} aria-label={s.label}>
              <b>{s.hari}</b>
              {s.ikon && <span className="i"><IkonGuru nama={s.ikon} s={16} w={2} /></span>}
            </li>
          ))}
        </ul>
      </div>
      <ul className="gr-lg2">
        {LEGENDA.map(([kunci, teks]) => (
          <li key={kunci}><b>{tanpaAngka ? '-' : k.ringkas[kunci]}</b><span className="l"><span className="ic"><IkonGuru nama={IKON_LEGENDA[kunci]} s={16} w={2} /></span>{teks}</span></li>
        ))}
      </ul>
      {k.keterangan && <p className="note">{k.keterangan}</p>}
      <button type="button" className="kx-lk" onClick={onRiwayat}>Lihat riwayat presensi</button>
    </>
  );
};
Kalender.propTypes = {
  riwayat: PropTypes.object.isRequired, hariIni: PropTypes.string.isRequired, zona: PropTypes.string.isRequired, onRiwayat: PropTypes.func.isRequired,
};

const KartuPresensiDasbor = ({ presensi, onRiwayat }) => {
  const { hariIni, data, zona, fase, hasil, tanpaLokasi, sisaDetik, terkunci, tekan, riwayat } = presensi;
  if (hariIni.isPending) {
    return <KartuGuru id="gr-pres" kelas="gr-pc" ikon="fp" judul="Presensi hari ini"><span className="sk" style={{ height: 300, borderRadius: 12 }} /></KartuGuru>;
  }
  if (hariIni.isError) {
    return (
      <KartuGuru id="gr-pres" kelas="gr-pc" ikon="fp" judul="Presensi hari ini">
        <GalatKp judul="Presensi belum bisa dimuat" pesan={hariIni.error?.pesanPengguna ?? 'Data belum dapat dimuat. Periksa koneksi lalu coba lagi.'} onUlang={() => hariIni.refetch()} />
      </KartuGuru>
    );
  }
  const tag = tagPresensi(data);
  const nilai = nilaiPresensi(data, zona);
  const aksi = aksiPresensi(data, zona);
  const teksTombol = teksTombolPresensi({ fase, sisaDetik, label: aksi.label, tanpaLokasi: tanpaLokasiSekolah(data) });
  const vals = [['inn', 'Jam masuk', nilai.masuk], ['out', 'Jam pulang', nilai.pulang], ['pin', 'Lokasi', nilai.lokasi]];
  return (
    <KartuGuru id="gr-pres" kelas="gr-pc" ikon="fp" judul="Presensi hari ini" sub={tanggalPanjang(data.tanggal)}>
      <div className="gr-pr">
        <div className="top">
          <div><small>Sekarang</small><Jam zona={zona} /></div>
          <TagStatus tag={tag} penanda={tagTanpaPulang(data)} />
        </div>
        <ul className="vals">
          {vals.map(([ikon, label, isi]) => (
            <li key={label}><small><IkonGuru nama={ikon} s={16} w={1.8} />{label}</small><b>{isi}</b></li>
          ))}
        </ul>
        <div className="vh" role="status" aria-live="polite">{hasil?.teks ?? ''}</div>
        <div className="act">
          {aksi.tombol && (
            <button
              type="button"
              className={aksi.tombol === 'MASUK' ? 'btn-p' : 'btn-s'}
              onClick={() => tekan(aksi.tombol)}
              disabled={terkunci || aksi.nonaktif}
              aria-busy={fase !== null}
            >
              {teksTombol}
            </button>
          )}
          {aksi.selesai && <button type="button" className="btn-s" disabled>Selesai</button>}
          {nilai.terlambat && <p className="note">{nilai.terlambat}.</p>}
          <p className="note">{aksi.catatan}</p>
          {hasil && <p className="note" style={{ color: hasil.jenis === 'galat' ? 'var(--alpa-t)' : 'var(--t9)', fontWeight: 600 }}>{hasil.teks}</p>}
          {tanpaLokasi && <p className="note">{tanpaLokasi}</p>}
        </div>
        <Kalender riwayat={riwayat} hariIni={data.tanggal} zona={zona} onRiwayat={onRiwayat} />
      </div>
    </KartuGuru>
  );
};

KartuPresensiDasbor.propTypes = { presensi: PropTypes.object.isRequired, onRiwayat: PropTypes.func.isRequired };

export default KartuPresensiDasbor;
