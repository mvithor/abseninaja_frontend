// Jadwal satu kelas seminggu (rancangan "kisi"): kolom hari, baris jam; layar sempit satu hari sebagai daftar.
import { useState } from 'react';
import PropTypes from 'prop-types';
import Ikon from '../../../components/ui/Ikon.jsx';
import { TabHari } from './KolomJam.jsx';
import {
  KBM, barisKbm, barisKisi, jamOffering, jumlahKbm, kunciSel, pengampuPerOffering, petaJadwal, selGanda,
} from './susun.js';

const Sel = ({ hari, jam, isi, ganda, bedaSelesai, onPilih, onGanda }) => {
  const label = `${hari.nama} ${jam.mulai}`;
  const sampai = bedaSelesai ? <small className="js-sd">{`sampai ${jam.selesai}`}</small> : null;
  if (jam.jenis !== KBM) return <span className="js-c non">{jam.jenis}{sampai}</span>;
  if (ganda) {
    const mapel = ganda.map((r) => r.mata_pelajaran).join(', ');
    return (
      <button
        type="button" className="js-c isi" title={mapel}
        aria-label={`${label}, ${mapel}. Hari atau jam ganda, buka Daftar`} onClick={onGanda}
      >
        <b>{mapel}</b>
        <small>Data ganda, kelola di Daftar</small>
        {sampai}
      </button>
    );
  }
  if (isi) {
    const guru = isi.nama_guru && isi.nama_guru !== '-' ? isi.nama_guru : 'Belum ada guru';
    return (
      <button
        type="button" className="js-c isi" title={`${isi.mata_pelajaran}, ${guru}`}
        aria-label={`${label}, ${isi.mata_pelajaran}, ${guru}. Ubah`} onClick={() => onPilih(hari, jam, isi)}
      >
        <b>{isi.mata_pelajaran}</b>
        <small className="js-gl">{guru}</small>
        {sampai}
      </button>
    );
  }
  return (
    <button type="button" className="js-c kosong" aria-label={`${label}, kosong. Isi`} onClick={() => onPilih(hari, jam, null)}>
      <Ikon nama="tambah" s={16} w={2} />
      {bedaSelesai ? `Isi sampai ${jam.selesai}` : 'Isi'}
    </button>
  );
};
Sel.propTypes = {
  hari: PropTypes.object.isRequired, jam: PropTypes.object.isRequired, isi: PropTypes.object, ganda: PropTypes.array,
  bedaSelesai: PropTypes.bool, onPilih: PropTypes.func.isRequired, onGanda: PropTypes.func.isRequired,
};

const KisiJadwal = ({ kelas, hari, jadwal, offering, guruMapel, onPilih, onPilihGuru, onGanda }) => {
  const [tab, setTab] = useState(0);
  const aktif = tab < hari.length ? tab : 0;
  const peta = petaJadwal(jadwal);
  const ganda = selGanda(hari, jadwal, kelas);
  const sel = (h, jam, bedaSelesai) => {
    const kunci = kunciSel(kelas, h.nama, jam.mulai);
    return (
      <Sel
        hari={h} jam={jam} isi={peta.get(kunci)} ganda={ganda.get(kunci)} bedaSelesai={bedaSelesai}
        onPilih={onPilih} onGanda={onGanda}
      />
    );
  };
  const pengampu = pengampuPerOffering(guruMapel);
  const milik = offering.filter((o) => o.nama_kelas === kelas);

  return (
    <>
      <div className="js-gd">
        <table className={hari.length > 5 ? 'js-kisi banyak' : 'js-kisi'}>
          <caption className="vh">{`Jadwal pelajaran kelas ${kelas}`}</caption>
          <thead>
            <tr>
              <th scope="col">Jam</th>
              {hari.map((h) => <th scope="col" key={h.id}>{h.nama}</th>)}
            </tr>
          </thead>
          <tbody>
            {barisKisi(hari).map((b) => {
              const perHari = hari.map((h) => h.jam.find((w) => w.mulai === b.mulai));
              const ada = perHari.filter(Boolean);
              const jeda = ada.length > 1 && ada[0].jenis !== KBM
                && ada.every((w) => w.jenis === ada[0].jenis && w.selesai === b.selesai);
              if (jeda) {
                return (
                  <tr className="js-is" key={b.mulai}>
                    <th scope="row">{b.mulai}</th>
                    <td colSpan={hari.length}>{`${ada[0].jenis} ${b.mulai} - ${b.selesai}`}</td>
                  </tr>
                );
              }
              return (
                <tr key={b.mulai}>
                  <th scope="row"><b>{b.mulai}</b><span>{b.selesai}</span></th>
                  {perHari.map((w, i) => (
                    <td key={hari[i].id}>
                      {w ? sel(hari[i], w, w.selesai !== b.selesai) : <span className="js-c tiada"><span className="vh">Tidak ada jam</span></span>}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
        <div className="js-hp">
          <TabHari hari={hari} aktif={aktif} onPilih={setTab} />
          <div className="js-hl">
            {hari[aktif]?.jam.map((w) => (
              <div className="js-hb" key={w.id}>
                <span><b>{w.mulai}</b>{w.selesai}</span>
                {sel(hari[aktif], w, false)}
              </div>
            ))}
          </div>
        </div>
      </div>
      <section className="js-mk" aria-labelledby="js-mkj">
        <h3 id="js-mkj">Mapel kelas ini</h3>
        <ul>
          {milik.map((o) => {
            const guru = pengampu.get(String(o.id));
            const n = jamOffering(jadwal, o.kode_offering);
            return (
              <li key={o.id}>
                <b>{o.nama_mapel}</b>
                {guru
                  ? <small>{guru.map((g) => g.nama_guru).join(', ')}</small>
                  : <button type="button" className="js-ln" onClick={() => onPilihGuru(String(o.id))}>Pilih guru</button>}
                <em className={n ? undefined : 'kurang'}>
                  {n ? `${n} jam per minggu` : (guru ? 'Belum masuk jadwal' : 'Belum ada guru')}
                </em>
              </li>
            );
          })}
          {!milik.length && <li><small>Belum ada mata pelajaran di kelas ini.</small></li>}
        </ul>
      </section>
    </>
  );
};

KisiJadwal.propTypes = {
  kelas: PropTypes.string.isRequired, hari: PropTypes.array.isRequired, jadwal: PropTypes.array.isRequired,
  offering: PropTypes.array.isRequired, guruMapel: PropTypes.array.isRequired, onPilih: PropTypes.func.isRequired,
  onPilihGuru: PropTypes.func.isRequired, onGanda: PropTypes.func.isRequired,
};

/** Kepala kisi: berapa jam KBM yang sudah terisi untuk kelas ini. */
export const Terisi = ({ kelas, hari, jadwal }) => {
  const total = jumlahKbm(hari);
  // Dihitung per baris: dua hari bernama sama berbagi kunci sel tetapi jamnya berbeda.
  const isi = barisKbm(jadwal).filter((r) => r.kelas === kelas).length;
  return (
    <div className="js-pg">
      <span><b>{`${isi} dari ${total} jam`}</b> terisi</span>
      <span className="js-pr" aria-hidden="true"><i style={{ width: `${total ? Math.min(100, Math.round((isi / total) * 100)) : 0}%` }} /></span>
    </div>
  );
};
Terisi.propTypes = { kelas: PropTypes.string.isRequired, hari: PropTypes.array.isRequired, jadwal: PropTypes.array.isRequired };

export default KisiJadwal;
