// Empat angka utama (.kx-strip). Garis 7 hari pegawai dari satu bacaan tren 7 hari; gagal atau belum ada: tanpa garis dan selisih.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { useNavigate } from 'react-router-dom';
import { Popover } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import Ikon from '../desain/Ikon.jsx';
import { VARIABEL } from '../desain/variabel.js';
import { URL_KEPSEK } from '../aturanKepalaSekolah.js';
import { namaHari } from '../../admin-sekolah/dasbor/aturan/waktu.js';
import { geserTanggal } from '../../admin-sekolah/sesi/waktu.js';
import GarisMini from './GarisMini.jsx';
import { garisPegawai, keteranganTrenTanpa } from './aturanK1.js';
import { keteranganTanpaPegawai } from './aturanRingkasan.js';
import { useArahkanBilaTerlarang } from '../usePenggunaKepsek.js';
import { opsiTrenPegawai } from '../../presensi-pegawai/kueriPresensi.js';

const angka = (nilai) => (Number.isFinite(nilai) ? nilai.toLocaleString('id-ID') : '-');

/** Ikon "i": sumber dan cara hitung dari server. */
const Info = ({ judul, meta }) => {
  const [jangkar, setJangkar] = useState(null);
  const isi = [meta?.cara_hitung, meta?.sumber && `Sumber: ${meta.sumber}`].filter(Boolean);
  if (!isi.length) return null;
  return (
    <>
      <button
        type="button"
        className="kx-i"
        aria-label={`Sumber data: ${judul}`}
        onClick={(e) => { e.stopPropagation(); setJangkar(e.currentTarget); }}
      >
        <Ikon nama="info" />
      </button>
      <Popover open={Boolean(jangkar)} anchorEl={jangkar} onClose={() => setJangkar(null)} onClick={(e) => e.stopPropagation()}>
        <div className="kp" style={{ ...VARIABEL, maxWidth: 280, padding: '12px 14px' }}>
          {isi.map((teks) => <p key={teks} style={{ margin: 0 }}>{teks}</p>)}
        </div>
      </Popover>
    </>
  );
};
Info.propTypes = { judul: PropTypes.string.isRequired, meta: PropTypes.object };

const Sel = ({ label, meta, tujuan, memuat, galat, onUlang, children }) => {
  const navigate = useNavigate();
  if (memuat) {
    return (
      <div className="kx-c" style={{ cursor: 'default' }} aria-busy="true">
        <span className="sk" style={{ width: '60%' }} />
        <span className="sk" style={{ width: '45%', height: 28, marginTop: 10 }} />
        <span className="sk" style={{ width: '70%', marginTop: 10 }} />
      </div>
    );
  }
  const buka = tujuan ? () => navigate(tujuan) : undefined;
  return (
    <div
      className="kx-c"
      role={tujuan ? 'link' : undefined}
      tabIndex={tujuan ? 0 : undefined}
      style={tujuan ? undefined : { cursor: 'default' }}
      onClick={buka}
      onKeyDown={tujuan ? (e) => { if (e.key === 'Enter' && e.target === e.currentTarget) buka(); } : undefined}
    >
      <div className="kx-ch"><span className="kx-cl">{label}</span><Info judul={label} meta={meta} /></div>
      {galat ? (
        <>
          <div className="kx-s" role="alert">{galat}</div>
          {onUlang && <button type="button" className="kx-lk" onClick={(e) => { e.stopPropagation(); onUlang(); }}>Coba lagi</button>}
        </>
      ) : children}
    </div>
  );
};
Sel.propTypes = {
  label: PropTypes.string.isRequired, meta: PropTypes.object, tujuan: PropTypes.string, memuat: PropTypes.bool,
  galat: PropTypes.string, onUlang: PropTypes.func, children: PropTypes.node,
};

const persenTeks = (nilai) => `${nilai.toLocaleString('id-ID', { maximumFractionDigits: 1 })}%`;

// Selama hari berjalan (belum final) tidak dirender sama sekali: bukan panah, bukan "Sama", dan tanpa ruang kosong.
const Selisih = ({ garis, tanggal, final = false }) => {
  if (!final || !Number.isFinite(garis?.selisih)) return null;
  const d = garis.selisih;
  const dari = garis.sebelum === geserTanggal(tanggal, -1) ? 'kemarin' : namaHari(garis.sebelum).slice(0, 3);
  const nada = d === 0 ? '' : d > 0 ? ' bk' : ' bu';
  return (
    <div className={`kx-d${nada}`}>
      {d === 0 ? 'Sama' : `${d > 0 ? '▲ +' : '▼ -'}${Math.abs(d).toLocaleString('id-ID')} poin`} <span>{`dari ${dari}`}</span>
    </div>
  );
};
Selisih.propTypes = { garis: PropTypes.object, tanggal: PropTypes.string, final: PropTypes.bool };

const KetMurid = ({ murid }) => {
  const bagian = [];
  if (murid.hadir !== null && murid.wajib !== null) bagian.push(`${angka(murid.hadir)} dari ${angka(murid.wajib)} murid`);
  else if (murid.hadir !== null) bagian.push(`${angka(murid.hadir)} murid hadir`);
  if (murid.belum > 0) bagian.push(`${angka(murid.belum)} belum tercatat`);
  return <div className="kx-s">{bagian.join(', ') || 'Angka kehadiran belum tersedia.'}</div>;
};
KetMurid.propTypes = { murid: PropTypes.object.isRequired };

/** Isi kartu pegawai: angka, selisih dari hari tercatat sebelumnya, orang, dan garis 7 hari. Hanya dirender saat kartunya tampil. */
export const IsiPegawai = ({ userId, tanggal, data, final = false }) => {
  // Cache privat dibuang saat Ringkasan dilepas (kunci `kehadiran-pegawai` dibersihkan penjaga sesi dan layar Pegawai).
  const tren = useQuery(opsiTrenPegawai(axiosInstance, userId));
  useArahkanBilaTerlarang(tren.error);
  const garis = tren.isError || !tren.data ? null : garisPegawai(tren.data.titik, tanggal, data.persen);
  return (
    <>
      <div className="kx-v">{data.persen.toLocaleString('id-ID')}<small>%</small></div>
      {garis && <Selisih garis={garis} tanggal={tanggal} final={final} />}
      <div className="kx-s">{`${angka(data.hadir)} dari ${angka(data.total)} orang${keteranganTanpaPegawai(data)}`}</div>
      {garis && <GarisMini nilai={garis.nilai} judul={keteranganTrenTanpa(tren.data.titik, tanggal)} />}
    </>
  );
};
IsiPegawai.propTypes = {
  userId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]), tanggal: PropTypes.string.isRequired, data: PropTypes.object.isRequired, final: PropTypes.bool,
};

const AngkaUtama = ({ murid, garis, tanggal, final = false, userId, pegawai, izin, bk, meta, memuat, onUlang }) => (
  <section className="kx-strip" aria-label="Angka utama">
    <Sel label="Kehadiran murid hari ini" meta={meta.murid} tujuan={URL_KEPSEK.kehadiran} memuat={memuat.murid} galat={murid?.keadaan === 'galat' ? 'Bagian ini belum dapat dimuat.' : ''} onUlang={onUlang}>
      {murid?.keadaan === 'angka' && (
        <>
          {murid.persen === null
            ? <div className="kx-v">-</div>
            : <div className="kx-v">{murid.persen.toLocaleString('id-ID')}<small>%</small></div>}
          <Selisih garis={garis} tanggal={tanggal} final={final} />
          <KetMurid murid={murid} />
          {garis && <GarisMini nilai={garis.nilai} />}
        </>
      )}
      {murid?.keadaan === 'libur' && (
        <>
          <div className="kx-v kx-v2">Hari libur</div>
          <div className="kx-d"><span>Tidak ada kegiatan belajar</span></div>
          {Number.isFinite(garis?.terakhir) && <div className="kx-s">{`Terakhir ${namaHari(garis.sebelum)}: ${persenTeks(garis.terakhir)} hadir`}</div>}
          {garis && <GarisMini nilai={garis.nilai} />}
        </>
      )}
      {murid?.keadaan === 'belum_diatur' && <div className="kx-s">Semester aktif belum diatur.</div>}
      {murid?.keadaan === 'tanpa_data' && <div className="kx-s">Belum ada data kehadiran untuk hari ini.</div>}
    </Sel>
    {pegawai && (
      <Sel label="Guru dan pegawai hari ini" tujuan={URL_KEPSEK.pegawai} memuat={memuat.pegawai} galat={pegawai.galat} onUlang={pegawai.onUlang}>
        {pegawai.data?.libur && <div className="kx-v kx-v2">Hari libur</div>}
        {pegawai.data?.kosong && <div className="kx-s">{pegawai.data.keterangan ?? 'Belum ada data pegawai untuk hari ini.'}</div>}
        {pegawai.data && !pegawai.data.libur && !pegawai.data.kosong && <IsiPegawai userId={userId} tanggal={tanggal} data={pegawai.data} final={final} />}
      </Sel>
    )}
    <Sel label="Izin menunggu keputusan" meta={meta.izin} memuat={memuat.murid} galat={izin?.galat} onUlang={onUlang}>
      {izin?.data && (
        <>
          <div className="kx-v">{angka(izin.data.murid === null || izin.data.pegawai === null ? null : izin.data.murid + izin.data.pegawai)}</div>
          {Number.isFinite(izin.tertua) && <div className="kx-d"><span>{izin.tertua === 0 ? 'Tertua diajukan hari ini' : `Tertua ${izin.tertua} hari`}</span></div>}
          <div className="kx-s">Diputuskan oleh admin sekolah</div>
          <div className="kx-chips">
            <span>Murid <b>{angka(izin.data.murid)}</b></span>
            <span>Pegawai <b>{angka(izin.data.pegawai)}</b></span>
          </div>
        </>
      )}
    </Sel>
    <Sel label="Pengaduan BK terbuka" meta={meta.bk} memuat={memuat.murid} galat={bk?.galat} onUlang={onUlang}>
      {bk && !bk.galat && (
        <>
          <div className="kx-v">{angka(bk.terbuka)}</div>
          {bk.terbuka === 0 && <div className="kx-d bk">Tidak ada yang terbuka</div>}
          {Number.isFinite(bk.diproses) && <div className="kx-s">{`Sedang diproses: ${angka(bk.diproses)}`}</div>}
          <div className="kx-chips"><span>Isi pengaduan tidak ditampilkan</span></div>
        </>
      )}
    </Sel>
  </section>
);

AngkaUtama.propTypes = {
  murid: PropTypes.object, garis: PropTypes.object, tanggal: PropTypes.string, final: PropTypes.bool, userId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]), pegawai: PropTypes.shape({ data: PropTypes.object, galat: PropTypes.string, onUlang: PropTypes.func }),
  izin: PropTypes.shape({ data: PropTypes.object, galat: PropTypes.string, tertua: PropTypes.number }),
  bk: PropTypes.shape({ terbuka: PropTypes.number, diproses: PropTypes.number, galat: PropTypes.string }),
  meta: PropTypes.object.isRequired, memuat: PropTypes.object.isRequired, onUlang: PropTypes.func,
};

export default AngkaUtama;
