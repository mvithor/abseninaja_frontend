// Isi dasbor piket: ringkasan, sesi hari ini beserta penggantinya, dan guru izin atau sakit.
import PropTypes from 'prop-types';
import KartuGuru from '../desain/KartuGuru';
import TagGuru from '../desain/TagGuru';
import {
  TAG_FASE, TAG_KEBUTUHAN, angkaRingkasan, bolehGanti, bolehTunjuk, bolehUbah, dipilihOleh, jamTampil, lewatBatasTunjuk, rentangJam, susunBarisPiket,
  teksKosong,
} from './aturanPiket.js';

const RINGKASAN = [
  ['butuh_pengganti', 'Butuh pengganti'], ['sudah_ditugaskan', 'Sudah ditugaskan'],
  ['belum_ditangani', 'Belum ditangani'], ['terisi', 'Sudah diisi'],
];

export const BarisSesi = ({ b, terkunci, onAksi, lewat = false }) => {
  const p = b.penggantian;
  const fase = p ? TAG_FASE[p.fase] : null;
  const sebutan = `${b.mapel} ${b.kelas}, ${rentangJam(b)}`;
  const tombol = (jenis, teks, kelas = 'bt') => (
    <button type="button" className={kelas} disabled={terkunci} aria-label={`${teks}: ${sebutan}`} onClick={() => onAksi(jenis, b)}>{teks}</button>
  );
  return (
    <li>
      <span className="tm"><b>{jamTampil(b.jamMulai)}</b><small>{`sampai ${jamTampil(b.jamSelesai)}`}</small></span>
      <span className="nm">
        <b>{`${b.mapel} · ${b.kelas}`}</b>
        <small>{`Guru: ${b.guruAsal}`}</small>
        {p && <small>{`Pengganti: ${p.pengganti?.nama || '-'}`}</small>}
        {p && dipilihOleh(p) && <small>{dipilihOleh(p)}</small>}
        {p?.izin_tidak_berlaku && <small className="pk-cat">Izin guru asal sudah tidak berlaku.</small>}
        {p?.pengganti_tidak_tersedia && <small className="pk-cat">Guru pengganti tidak tersedia.</small>}
      </span>
      <span className="rt">
        {b.izin && <TagGuru {...TAG_KEBUTUHAN.IZIN} teks={b.izin} />}
        {b.kebutuhan === 'BELUM_ISI' && <TagGuru {...TAG_KEBUTUHAN.BELUM_ISI} />}
        {fase ? <TagGuru {...fase} /> : b.terisi && <TagGuru nada="m" ikon="chk" teks="Ada jam terisi" />}
        {!lewat && bolehTunjuk(b) && tombol('tunjuk', 'Pilih pengganti')}
        {!lewat && bolehGanti(b) && tombol('ganti', 'Ganti')}
        {bolehUbah(b) && tombol('batal', 'Batalkan', 'bt tolak')}
      </span>
    </li>
  );
};
BarisSesi.propTypes = {
  b: PropTypes.object.isRequired, terkunci: PropTypes.bool.isRequired, onAksi: PropTypes.func.isRequired, lewat: PropTypes.bool,
};

const DasborPiket = ({ dasbor, terkunci, onAksi, sekarang }) => {
  const kosong = teksKosong(dasbor.meta?.alasan_kosong);
  const baris = susunBarisPiket(dasbor);
  const berhalangan = dasbor.guru_berhalangan ?? [];
  const lewat = (b) => Boolean(sekarang) && lewatBatasTunjuk(b, { tanggal: dasbor.tanggal, zona: dasbor.zona, sekarang });

  const daftarBerhalangan = (
    <KartuGuru id="pk-guru" ikon="users" judul="Guru izin atau sakit">
      {berhalangan.length === 0 ? (
        <div className="kx-ok"><span>Tidak ada guru izin atau sakit yang tercatat hari ini.</span></div>
      ) : (
        <ul className="gr-tl">
          {berhalangan.map((g) => (
            <li key={g.pegawai_id}>
              <span className="nm">
                <b>{g.nama || '-'}</b>
                <small>{`${Number.isFinite(g.jumlah_sesi) ? g.jumlah_sesi : '-'} sesi`}</small>
              </span>
              <span className="rt"><TagGuru teks={g.jenis_izin || 'Izin'} /></span>
            </li>
          ))}
        </ul>
      )}
    </KartuGuru>
  );

  if (kosong && baris.length === 0) {
    return (
      <>
        <section className="kt gr-card"><div className="kx-ok"><b>{kosong[0]}</b><span>{kosong[1]}</span></div></section>
        {berhalangan.length > 0 && daftarBerhalangan}
      </>
    );
  }

  return (
    <>
      <section className="kt gr-card" aria-label="Ringkasan piket">
        <div className="gr-top pk-ringkas">
          {RINGKASAN.map(([kunci, label]) => (
            <div key={kunci}>
              <span className="lb">{label}</span>
              <b>{angkaRingkasan(dasbor, kunci) ?? '-'}</b>
            </div>
          ))}
        </div>
      </section>
      <div className="gr-g2">
        <div className="gr-col">
          <KartuGuru id="pk-sesi" ikon="cal" judul="Sesi hari ini">
            {baris.length === 0 ? (
              <div className="kx-ok"><span>Tidak ada sesi yang ditampilkan.</span></div>
            ) : (
              <ul className="gr-jd">
                {baris.map((b) => <BarisSesi key={b.kunci} b={b} terkunci={terkunci} onAksi={onAksi} lewat={lewat(b)} />)}
              </ul>
            )}
          </KartuGuru>
        </div>
        <div className="gr-col">{daftarBerhalangan}</div>
      </div>
    </>
  );
};
DasborPiket.propTypes = {
  dasbor: PropTypes.object.isRequired, terkunci: PropTypes.bool.isRequired, onAksi: PropTypes.func.isRequired,
  sekarang: PropTypes.instanceOf(Date),
};

export default DasborPiket;
