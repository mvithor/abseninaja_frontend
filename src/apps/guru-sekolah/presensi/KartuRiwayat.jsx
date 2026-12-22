// Kartu "Riwayat presensi" susunan B: pemilih bulan, ringkasan, kalender yang tanggalnya dapat dipilih, cacah status, dan
// rincian hari terpilih. Satu GET riwayat per bulan (dari pemanggil); memilih tanggal tidak meminta apa pun.
import PropTypes from 'prop-types';
import { geserBulan, labelBulan } from 'src/apps/agenda-akademik/aturanAgenda';
import IkonGuru from '../desain/IkonGuru';
import KartuGuru from '../desain/KartuGuru';
import { TagStatus } from '../dasbor/KartuPresensiDasbor';
import { bulanPresensi, rincianHari, tanggalTerpilih } from './aturanPresensiGuru';
import GalatPresensi, { LuringPresensi } from './GalatPresensi';

const HARI_PEKAN = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
const CACAH = [
  ['hadir', 'Hadir', 'chk'], ['terlambat', 'Terlambat', 'clk'], ['izin', 'Izin', 'doc'], ['sakit', 'Sakit', 'pls'], ['belum', 'Belum presensi', 'dash'],
];

export const PemilihBulanPs = ({ bulan, bulanMaks, onUbah }) => (
  <div className="ps-mo" role="group" aria-label="Pilih bulan">
    <button type="button" aria-label="Bulan sebelumnya" onClick={() => onUbah(geserBulan(bulan, -1))}><IkonGuru nama="cl" s={18} w={2} /></button>
    <b aria-live="polite">{labelBulan(bulan)}</b>
    <button type="button" aria-label="Bulan berikutnya" disabled={bulan >= bulanMaks} onClick={() => onUbah(geserBulan(bulan, 1))}>
      <IkonGuru nama="cr" s={18} w={2} />
    </button>
  </div>
);
PemilihBulanPs.propTypes = { bulan: PropTypes.string.isRequired, bulanMaks: PropTypes.string.isRequired, onUbah: PropTypes.func.isRequired };

const Rincian = ({ rincian }) => (
  <div className="ps-dt" id="ps-dt" aria-live="polite">
    <div className="h"><b>{rincian.judul}</b><TagStatus tag={rincian.tag} penanda={rincian.penanda} /></div>
    {rincian.ket && <p className="ket">{rincian.ket}</p>}
    {rincian.nilai && (
      <ul className="ps-dv">
        {rincian.nilai.map((n) => (
          <li key={n.label}>
            <small><IkonGuru nama={n.ikon} s={16} w={1.8} />{n.label}</small>
            {n.isi ? <b>{n.isi}</b> : <b className="mu">-</b>}
          </li>
        ))}
      </ul>
    )}
    {rincian.catatan.map((teks) => <p key={teks} className="ket">{teks}</p>)}
  </div>
);
Rincian.propTypes = { rincian: PropTypes.object.isRequired };

export const IsiRiwayat = ({ bulan, daftar, presensiMulai, hariIni, zona, dipilih, onPilih, jabatan }) => {
  const b = bulanPresensi(bulan, daftar, hariIni, zona, presensiMulai);
  // Tidak ada hari yang dinilai karena presensi belum dicatat: tanpa angka, bukan nol.
  const tanpaAngka = Boolean(b.keterangan) && b.ringkas.hari === 0;
  const terpilih = tanggalTerpilih(b.sel, dipilih, hariIni);
  const rincian = terpilih && rincianHari(terpilih, daftar.find((x) => x.tanggal === terpilih), { zona, hariIni, jabatan });
  return (
    <>
      <div className="ps-sm">
        {!tanpaAngka && <span><b>{b.ringkas.hadirTotal}</b> dari {b.ringkas.hari} hari sekolah hadir</span>}
        {b.keterangan && <span>{b.keterangan}</span>}
      </div>
      <span className="pm-pb"><i className="a" style={{ width: `${b.persen}%` }} /></span>
      <div className="gr-cal ps-cal">
        <ul className="wd">{HARI_PEKAN.map((h) => <li key={h}>{h}</li>)}</ul>
        <ul className="dy">
          {Array.from({ length: b.kosongAwal }, (_, i) => <li key={`e${i}`} className="e" aria-hidden="true" />)}
          {b.sel.map((s) => (
            <li key={s.tanggal}>
              {s.bisaDipilih ? (
                <button
                  type="button"
                  className={`c ${s.kelas}${s.tanggal === terpilih ? ' sel' : ''}${s.sekarang ? ' now' : ''}`}
                  aria-pressed={s.tanggal === terpilih}
                  aria-label={s.label}
                  onClick={() => onPilih(s.tanggal)}
                >
                  <b>{s.hari}</b>
                  <span className="ft">
                    <span className="tm">{s.jam}</span>
                    <span className="i"><IkonGuru nama={s.ikon} s={16} w={2} /></span>
                  </span>
                </button>
              ) : (
                <span className={`c ${s.kelas}`} role="img" aria-label={s.label}><b>{s.hari}</b></span>
              )}
            </li>
          ))}
        </ul>
      </div>
      <ul className="ps-cn">
        {CACAH.map(([kunci, teks, ikon]) => (
          <li key={kunci}><b>{tanpaAngka ? '-' : b.ringkas[kunci]}</b><span className="l"><IkonGuru nama={ikon} s={16} w={2} />{teks}</span></li>
        ))}
      </ul>
      {rincian && <Rincian rincian={rincian} />}
    </>
  );
};
IsiRiwayat.propTypes = {
  bulan: PropTypes.string.isRequired, daftar: PropTypes.array.isRequired, presensiMulai: PropTypes.string, hariIni: PropTypes.string.isRequired,
  zona: PropTypes.string.isRequired, dipilih: PropTypes.string, onPilih: PropTypes.func.isRequired, jabatan: PropTypes.string.isRequired,
};

const KartuRiwayat = ({ riwayat, bulan, bulanMaks, onBulan, hariIni, zona, dipilih, onPilih, jabatan, onMasukUlang }) => {
  let isi;
  if (riwayat.isPending && riwayat.fetchStatus === 'paused') {
    isi = <LuringPresensi />;
  } else if (riwayat.isPending) {
    isi = <span className="sk" style={{ height: 300, borderRadius: 12 }} aria-busy="true" />;
  } else if (riwayat.isError) {
    isi = (
      <GalatPresensi
        galat={riwayat.error} judul="Riwayat presensi gagal dimuat" onUlang={() => riwayat.refetch()} mengulang={riwayat.isFetching}
        onMasukUlang={onMasukUlang}
      />
    );
  } else {
    isi = (
      <IsiRiwayat
        bulan={bulan} daftar={riwayat.data.daftar} presensiMulai={riwayat.data.presensi_mulai} hariIni={hariIni} zona={riwayat.data.zona || zona}
        dipilih={dipilih} onPilih={onPilih} jabatan={jabatan}
      />
    );
  }
  return (
    <KartuGuru
      id="ps-riw" ikon="hist" judul="Riwayat presensi" sub="Pilih tanggal untuk melihat rincian hari itu."
      ekstra={<PemilihBulanPs bulan={bulan} bulanMaks={bulanMaks} onUbah={onBulan} />}
    >
      {isi}
    </KartuGuru>
  );
};
KartuRiwayat.propTypes = {
  riwayat: PropTypes.object.isRequired, bulan: PropTypes.string.isRequired, bulanMaks: PropTypes.string.isRequired,
  onBulan: PropTypes.func.isRequired, hariIni: PropTypes.string.isRequired, zona: PropTypes.string.isRequired,
  dipilih: PropTypes.string, onPilih: PropTypes.func.isRequired, jabatan: PropTypes.string.isRequired, onMasukUlang: PropTypes.func.isRequired,
};

export default KartuRiwayat;
