// Tab Daftar guru: cari, dua saringan, tabel (kartu di ponsel), rincian per baris, dan baris per halaman. Semua dihitung di
// perangkat dari jawaban yang sudah diterima: membuka baris dan menyaring tidak membuat permintaan.
import { Fragment, useState } from 'react';
import PropTypes from 'prop-types';
import Dropdown from '../../admin-sekolah/dasbor/umum/Dropdown.jsx';
import BarisPerHalaman from '../../../components/ui/BarisPerHalaman.jsx';
import { BARIS_AWAL, potongHalaman } from '../../../components/ui/barisPerHalaman.js';
import Ikon from '../tampilan/IkonWaka.jsx';
import { AvatarGuru, KolomCari } from '../tampilan/Alat.jsx';
import { KeadaanKosong } from '../tampilan/Keadaan.jsx';
import {
  OPSI_TUGAS, SEMUA, opsiMapel, saringDaftar, teksKelas, teksMapel,
} from './aturanBeban.js';

export const PESAN_TANPA_GURU = 'Belum ada guru dengan penugasan mengajar atau tugas tambahan pada semester ini.';

const Saringan = ({ id, label, nilai, opsi, onPilih }) => (
  <div className="bm-dd">
    <Dropdown
      id={id}
      label={label}
      teks={opsi.find((o) => o.nilai === nilai)?.teks ?? opsi[0].teks}
      // Nilai opsi menu tidak boleh kosong; "semua" diwakili tanda sendiri.
      opsi={opsi.map((o) => ({ nilai: o.nilai || '__semua', teks: o.teks, dipilih: o.nilai === nilai }))}
      onPilih={(v) => onPilih(v === '__semua' ? SEMUA : v)}
      abaikanPilihUlang
    />
  </div>
);
Saringan.propTypes = {
  id: PropTypes.string.isRequired, label: PropTypes.string.isRequired, nilai: PropTypes.string.isRequired,
  opsi: PropTypes.arrayOf(PropTypes.shape({ nilai: PropTypes.string, teks: PropTypes.string })).isRequired,
  onPilih: PropTypes.func.isRequired,
};

const Rincian = ({ guru }) => (
  <div className="bm-rc">
    {guru.tugas.length > 0 && (
      <p className="bm-tgs">
        <span>Tugas tambahan</span>
        {guru.tugas.map((t) => t.label).join(', ')}
      </p>
    )}
    {guru.rincian.length ? (
      <ul className="bm-ul" aria-label={`Rincian mengajar ${guru.nama}`}>
        {guru.rincian.map((r) => (
          <li key={r.kunci}>
            <span>
              <b>{r.mapel}</b>
              <small>{`Kelas ${r.kelas}${r.jp === 0 ? ' · belum dijadwalkan' : ''}`}</small>
            </span>
            <span className="bm-jp">{`${r.jp ?? '-'} JP`}</span>
          </li>
        ))}
      </ul>
    ) : <p className="wcat">Tidak ada rincian mapel dan kelas.</p>}
  </div>
);
Rincian.propTypes = { guru: PropTypes.object.isRequired };

export const BarisGuru = ({ guru, nomor, buka, onBuka }) => {
  const [utama, ...sisa] = guru.tugas.map((t) => t.label);
  const mapel = teksMapel(guru);
  const kelas = teksKelas(guru);
  return (
    <Fragment>
      <tr className={buka ? 'bm-r buka' : 'bm-r'} onClick={onBuka}>
        <td className="no">{nomor}</td>
        <td className="gr">
          <span className="bm-org">
            <AvatarGuru nama={guru.nama} />
            <b>{guru.nama}</b>
          </span>
        </td>
        <td className="tt">
          {utama ? (
            <span className="bm-satu">
              <span className="wmp">{utama}</span>
              {sisa.length > 0 && (
                <span className="bm-more" title={sisa.join(', ')}>
                  {`+${sisa.length}`}
                  <span className="vh">{` lainnya: ${sisa.join(', ')}`}</span>
                </span>
              )}
            </span>
          ) : <span className="bm-nil">-</span>}
        </td>
        <td className="mp">
          {guru.rincian.length ? <span className="bm-potong" title={mapel}>{mapel}</span> : <span className="bm-nil">{mapel}</span>}
        </td>
        <td className="kl">{guru.rincian.length ? kelas : <span className="bm-nil">-</span>}</td>
        <td className="jp">
          <b>{guru.jp ?? '-'}</b>
          <span className="bm-sat"> JP</span>
        </td>
        <td className="bk">
          {/* Klik (juga lewat papan tik) naik ke baris. */}
          <button type="button" className="wib" aria-expanded={buka} aria-label={`Rincian ${guru.nama}`}>
            <Ikon nama="chev" s={18} w={1.8} />
          </button>
        </td>
      </tr>
      {buka && (
        <tr className="bm-rn">
          <td colSpan={7}><Rincian guru={guru} /></td>
        </tr>
      )}
    </Fragment>
  );
};
BarisGuru.propTypes = {
  guru: PropTypes.object.isRequired, nomor: PropTypes.number.isRequired, buka: PropTypes.bool.isRequired, onBuka: PropTypes.func.isRequired,
};

const AWAL = Object.freeze({ cari: '', tugas: SEMUA, mapel: SEMUA });

const TabelGuru = ({ guru }) => {
  const [saring, setSaring] = useState(AWAL);
  const [halaman, setHalaman] = useState(0);
  const [perHalaman, setPerHalaman] = useState(BARIS_AWAL);
  const [terbuka, setTerbuka] = useState(() => new Set());

  if (!guru.length) return <KeadaanKosong judul="Belum ada guru" teks={PESAN_TANPA_GURU} />;

  const ganti = (isi) => { setSaring((s) => ({ ...s, ...isi })); setHalaman(0); };
  const cocok = saringDaftar(guru, saring);
  const hal = perHalaman > 0 && halaman * perHalaman >= cocok.length ? 0 : halaman;
  const awal = perHalaman > 0 ? hal * perHalaman : 0;
  const balik = (id) => setTerbuka((lama) => {
    const baru = new Set(lama);
    if (!baru.delete(id)) baru.add(id);
    return baru;
  });

  return (
    <>
      <div className="walat">
        <KolomCari nilai={saring.cari} onUbah={(cari) => ganti({ cari })} petunjuk="Cari nama guru" label="Cari nama guru" />
        <Saringan id="bm-tugas" label="Tugas tambahan" nilai={saring.tugas} opsi={OPSI_TUGAS} onPilih={(tugas) => ganti({ tugas })} />
        <Saringan id="bm-mapel" label="Mata pelajaran" nilai={saring.mapel} opsi={opsiMapel(guru)} onPilih={(mapel) => ganti({ mapel })} />
      </div>
      <span className="vh" role="status">{`${cocok.length} dari ${guru.length} guru`}</span>
      {cocok.length === 0 ? (
        <KeadaanKosong ikon="cari" judul="Tidak ada guru yang cocok" teks="Coba nama lain atau atur ulang saringan.">
          <button type="button" className="dabt lunak" onClick={() => ganti(AWAL)}>Atur ulang saringan</button>
        </KeadaanKosong>
      ) : (
        <>
          <table className="bm-tb">
            <thead>
              <tr>
                <th scope="col">No</th>
                <th scope="col">Guru</th>
                <th scope="col" className="tt">Tugas tambahan</th>
                <th scope="col">Mata pelajaran</th>
                <th scope="col">Kelas</th>
                <th scope="col">JP per minggu</th>
                <th scope="col"><span className="vh">Rincian</span></th>
              </tr>
            </thead>
            <tbody>
              {potongHalaman(cocok, hal, perHalaman).map((g, i) => (
                <BarisGuru key={g.id} guru={g} nomor={awal + i + 1} buka={terbuka.has(g.id)} onBuka={() => balik(g.id)} />
              ))}
            </tbody>
          </table>
          <BarisPerHalaman
            total={cocok.length}
            halaman={hal}
            perHalaman={perHalaman}
            onHalaman={setHalaman}
            onPerHalaman={(n) => { setPerHalaman(n); setHalaman(0); }}
          />
        </>
      )}
    </>
  );
};

TabelGuru.propTypes = { guru: PropTypes.arrayOf(PropTypes.object).isRequired };

export default TabelGuru;
