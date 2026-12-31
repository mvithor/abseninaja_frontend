// Tiga kartu di bawah kartu anak: tugas tertunda, notifikasi terbaru, dan isian data anak.
import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import { IconArrowRight, IconCheck, IconClipboardList, IconClock } from '@tabler/icons-react';
import { BAGIAN } from 'src/components/wali-data/waliConfig';
import { URL_DATA_ANAK, URL_WALI } from 'src/apps/wali/navWali';
import Info from './Info.jsx';
import BarisNotif from './BarisNotif.jsx';
import { bagianKurang, dataLengkap, hitunganSah, panggilanAnak } from './dataBeranda';
import { CATATAN_TERPOTONG, PENJELASAN } from './penjelasan';

const Panah = () => <IconArrowRight size={16} stroke={1.8} aria-hidden="true" />;

const Rangka = () => (
  <div aria-hidden="true">
    <span className="sk" style={{ height: 18 }} />
    <span className="sk" style={{ height: 18, width: '75%', marginTop: 14 }} />
  </div>
);

const Kosong = ({ judul, teks }) => (
  <div className="kosong">
    <span className="ki"><IconCheck size={22} stroke={1.8} aria-hidden="true" /></span>
    <b>{judul}</b>
    {teks && <span>{teks}</span>}
  </div>
);
Kosong.propTypes = { judul: PropTypes.string.isRequired, teks: PropTypes.string };

export const KartuTugas = ({ tugas, memuat = false, tanpaPilih = false, tanpaAnak = false, gagal = [], onUlang, diperbarui }) => {
  const info = tugas.terpotong ? { ...PENJELASAN.daftarTugas, teks: PENJELASAN.daftarTugas.teks + CATATAN_TERPOTONG } : PENJELASAN.daftarTugas;
  let isi;
  if (tanpaAnak) {
    isi = <p className="catatan">Belum ada anak yang terhubung dengan akun ini.</p>;
  } else if (tanpaPilih) {
    isi = <p className="catatan">Tugas per anak belum bisa ditampilkan di sini. Buka halaman Tugas untuk melihatnya.</p>;
  } else if (memuat) {
    isi = <Rangka />;
  } else if (!tugas.baris.length && !gagal.length) {
    isi = <Kosong judul="Tidak ada tugas tertunda" teks="Tidak ada tugas yang menunggu dikumpulkan." />;
  } else {
    isi = (
      <ul>
        {tugas.baris.map((t) => (
          <li key={t.kunci}>
            <Link className="row" to={`${URL_WALI}/tugas`}>
              <span className="ico" aria-hidden="true"><IconClipboardList size={18} stroke={1.8} /></span>
              <span className="tx">
                <span className="tt">{t.judul}</span>
                <span className="mt">
                  <span>{t.anak}</span>
                  {t.mapel && <span>{t.mapel}</span>}
                  {t.label && (
                    <span className={`tw${t.label.mendesak ? ' urg' : ''}`}><IconClock size={14} stroke={1.8} aria-hidden="true" />{t.label.teks}</span>
                  )}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    );
  }
  return (
    <section className="kt has-inf" aria-label="Tugas tertunda">
      <div className="kt-h"><div><h2>Tugas tertunda</h2><div className="ket">Belum dikumpulkan anak</div></div></div>
      <Info {...info} diperbarui={diperbarui} />
      {gagal.length > 0 && (
        <p className="catatan" role="status">
          {`Tugas ${gagal.join(', ')} belum bisa dimuat. `}
          <button type="button" className="lnk" onClick={onUlang}>Coba lagi</button>
        </p>
      )}
      {isi}
      <div className="kt-f"><Link className="lnk" to={`${URL_WALI}/tugas`}>Lihat semua tugas<Panah /></Link></div>
    </section>
  );
};
KartuTugas.propTypes = {
  tugas: PropTypes.shape({ baris: PropTypes.array, terpotong: PropTypes.bool }).isRequired, memuat: PropTypes.bool,
  tanpaPilih: PropTypes.bool, tanpaAnak: PropTypes.bool, gagal: PropTypes.arrayOf(PropTypes.string), onUlang: PropTypes.func, diperbarui: PropTypes.string,
};

export const KartuNotif = ({ daftar, belumDibaca = null, memuat = false, galat = false, sekarang, timeZone, onBaca, diperbarui }) => {
  let ket = null;
  if (belumDibaca !== null) ket = belumDibaca ? `${belumDibaca} belum dibaca` : 'Semua sudah dibaca';
  let isi;
  if (memuat) isi = <Rangka />;
  else if (galat) isi = <p className="catatan" role="status">Notifikasi belum bisa dimuat.</p>;
  else if (!daftar.length) isi = <Kosong judul="Belum ada notifikasi" />;
  else {
    isi = <ul>{daftar.map((n) => <BarisNotif key={n.id} n={n} sekarang={sekarang} timeZone={timeZone} onBaca={onBaca} />)}</ul>;
  }
  return (
    <section className="kt has-inf" aria-label="Notifikasi terbaru">
      <div className="kt-h"><div><h2>Notifikasi terbaru</h2>{ket && <div className="ket">{ket}</div>}</div></div>
      <Info {...PENJELASAN.notif} diperbarui={diperbarui} />
      {isi}
      <div className="kt-f"><Link className="lnk" to={`${URL_WALI}/notifikasi`}>Lihat semua<Panah /></Link></div>
    </section>
  );
};
KartuNotif.propTypes = {
  daftar: PropTypes.array.isRequired, belumDibaca: PropTypes.number, memuat: PropTypes.bool, galat: PropTypes.bool,
  sekarang: PropTypes.number.isRequired, timeZone: PropTypes.string, onBaca: PropTypes.func.isRequired, diperbarui: PropTypes.string,
};

const Isian = ({ anak, panggil }) => {
  const sah = hitunganSah(anak);
  const persen = sah ? Math.min(100, Math.round((anak.bagian_lengkap / anak.total_bagian) * 100)) : 0;
  const kurang = bagianKurang(anak.status);
  const lengkap = dataLengkap(anak);
  return (
    <div className="dk-i">
      <div className="l">
        <span>{panggil}</span>
        <span>{sah ? `${anak.bagian_lengkap} dari ${anak.total_bagian} bagian lengkap` : 'Belum bisa dihitung'}</span>
      </div>
      <div className="pg" role="progressbar" aria-label={`Kelengkapan data ${anak.nama}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={sah ? persen : undefined}>
        <i style={{ width: `${persen}%` }} />
      </div>
      {lengkap && <div className="nx">Semua bagian lengkap</div>}
      {!lengkap && kurang && <div className="nx">{`Berikutnya: ${BAGIAN[kurang].pendek}`}</div>}
    </div>
  );
};
Isian.propTypes = { anak: PropTypes.object.isRequired, panggil: PropTypes.string.isRequired };

export const KartuData = ({ anak, memuat = false, galat = false, onUlang, diperbarui }) => {
  const semua = anak.length > 0 && anak.every(dataLengkap);
  const panggil = panggilanAnak(anak.map((a) => a.nama));
  const tombol = (
    <Link className="btn-s" to={URL_DATA_ANAK}>{semua ? 'Tinjau data' : 'Lanjutkan mengisi'}<Panah /></Link>
  );
  let isi;
  if (memuat) isi = <Rangka />;
  else if (galat) {
    isi = (
      <p className="catatan" role="status">
        Data isian belum bisa dimuat. <button type="button" className="lnk" onClick={onUlang}>Coba lagi</button>
      </p>
    );
  } else if (!anak.length) isi = <p className="catatan">Belum ada anak yang terhubung dengan akun ini.</p>;
  else isi = <div className={`dk${anak.length > 1 ? ' two' : ''}`}>{anak.map((a, i) => <Isian key={a.id} anak={a} panggil={panggil[i]} />)}</div>;
  return (
    <section className="kt has-inf" aria-label="Isi data anak">
      <div className="kt-h">
        <div>
          <h2>Isi data anak</h2>
          <div className="ket">
            {semua ? 'Data lengkap. Terima kasih.' : 'Bantu sekolah melengkapi data anak: ekonomi, alamat, kesehatan, transportasi.'}
          </div>
        </div>
        <div className="dk-hb">{tombol}</div>
      </div>
      <Info {...PENJELASAN.isian} diperbarui={diperbarui} />
      {isi}
      <div className="dk-fb">{tombol}</div>
    </section>
  );
};
KartuData.propTypes = {
  anak: PropTypes.array.isRequired, memuat: PropTypes.bool, galat: PropTypes.bool, onUlang: PropTypes.func, diperbarui: PropTypes.string,
};
