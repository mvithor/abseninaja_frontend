// Kartu perangkat ajar pada Dashboard guru: Perangkat ajar saya, Tenggat mendatang, Persetujuan Waka, dan Perlu ditindaklanjuti.
// Semua angka dari modul hitungan bersama (hitunganPerangkat dan ringkasDasbor). Minta buka kunci (K11) memakai aturan yang
// sama dengan halaman Perangkat Ajar (permintaanBukaKunci): tanpa kunci `permintaan_buka_kunci`, dokumen terkunci hanya
// diberi tag Terkunci.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { statusUnggah } from 'src/components/perangkat-ajar/perangkatAjarConfig';
import { bisaMintaBukaKunci, catatanPermintaan, menungguKeputusan } from 'src/components/perangkat-ajar/permintaanBukaKunci';
import { KATEGORI, LABEL_KATEGORI, LABEL_PERMINTAAN, kategoriDokumen } from 'src/components/perangkat-ajar/statusGuru';
import { tanggalDiZona, jamDiZona, labelZona } from 'src/apps/presensi-pegawai/aturanPresensi';
import IkonGuru, { TiGuru } from '../desain/IkonGuru';
import KartuGuru from '../desain/KartuGuru';
import TagGuru from '../desain/TagGuru';
import { RUPA } from '../desain/tagKategori';
import { titikJam } from './presensiDasbor';
import {
  daftarTindak, hitungKelompok, kartuTenggat, relatifHari, ringkasPerJenis, tanggalSingkat, tanggalTerpendek,
} from './ringkasDasbor';

const POLA = { dis: RUPA[KATEGORI.DISETUJUI].pola, men: RUPA[KATEGORI.MENUNGGU].pola, per: RUPA[KATEGORI.PERLU_REVISI].pola, bel: RUPA[KATEGORI.BELUM_UNGGAH].pola };
const LABEL_KELOMPOK = {
  dis: LABEL_KATEGORI[KATEGORI.DISETUJUI], men: LABEL_KATEGORI[KATEGORI.MENUNGGU],
  per: LABEL_KATEGORI[KATEGORI.PERLU_REVISI], bel: LABEL_KATEGORI[KATEGORI.BELUM_UNGGAH],
};
const IKON_KELOMPOK = { dis: 'chk', men: 'clk', per: 'alt', bel: 'upl' };

const Kosong = ({ judul, teks }) => <div className="kx-ok"><b>{judul}</b><span>{teks}</span></div>;
Kosong.propTypes = { judul: PropTypes.string.isRequired, teks: PropTypes.string.isRequired };

const teksTenggatJenis = (iso, zona, hariIni) => {
  if (!iso) return 'Tenggat belum diatur';
  const tgl = tanggalDiZona(iso, zona);
  return tgl >= hariIni
    ? `Tenggat ${tanggalTerpendek(tgl)} (${relatifHari(tgl, hariIni)})`
    : `Tenggat ${tanggalTerpendek(tgl)}`;
};

export const KartuPerangkatSaya = ({ penugasanList, hitungan, semesterLabel, zona, hariIni, onBuka }) => {
  const jenis = ringkasPerJenis(penugasanList);
  const { jumlah } = hitungan;
  const pct = (n) => (jumlah.total ? Math.round((n / jumlah.total) * 100) : 0);
  const blok = (ikon, label, n, persen) => (
    <div>
      <span className="lb"><IkonGuru nama={ikon} s={18} w={1.8} />{label}</span>
      <b>{n}<em>/{jumlah.total}</em></b>
      <TagGuru nada="m" teks={`${persen}%`} />
    </div>
  );
  return (
    <KartuGuru
      id="gr-docs"
      ikon="book"
      judul="Perangkat ajar saya"
      sub={`Progres unggahan ${semesterLabel}. Satu garis satu dokumen.`}
      ekstra={<button type="button" className="bt" onClick={onBuka}>Buka perangkat ajar</button>}
    >
      <div className="gr-top">
        {blok('upl', 'Sudah diunggah', hitungan.terunggah, pct(hitungan.terunggah))}
        {blok('chk', 'Disetujui Waka', jumlah.disetujui, pct(jumlah.disetujui))}
      </div>
      <ul className="gr-dr">
        {jenis.map((j) => (
          <li key={j.kode}>
            <TiGuru nama="doc" s={18} />
            <span className="nm"><b>{j.label}</b><small>{teksTenggatJenis(j.tenggat, zona, hariIni)}</small></span>
            <span className="gr-sb" role="img" aria-label={`${j.disetujui} dari ${j.total} disetujui`}>
              {j.segmen.map((s, i) => <i key={`${j.kode}-${i}`} style={{ background: POLA[s] }} />)}
            </span>
            <span className="v"><b>{j.disetujui}</b>/{j.total} disetujui</span>
          </li>
        ))}
      </ul>
      <div className="gr-lg">
        {['dis', 'men', 'per', 'bel'].map((k) => <span key={k}><i style={{ background: POLA[k] }} />{LABEL_KELOMPOK[k]}</span>)}
      </div>
    </KartuGuru>
  );
};
KartuPerangkatSaya.propTypes = {
  penugasanList: PropTypes.array.isRequired, hitungan: PropTypes.object.isRequired, semesterLabel: PropTypes.string.isRequired,
  zona: PropTypes.string.isRequired, hariIni: PropTypes.string.isRequired, onBuka: PropTypes.func.isRequired,
};

export const KartuTenggat = ({ penugasanList, zona, now, onBuka }) => {
  const k = kartuTenggat(penugasanList, zona, now);
  return (
    <KartuGuru id="gr-teng" ikon="hg" judul="Tenggat mendatang" sub={k?.label}>
      {!k ? (
        <Kosong judul="Tidak ada tenggat mendatang" teks="Belum ada tenggat yang akan datang untuk dokumen yang masih bisa diunggah." />
      ) : (
        <div className="gr-tg">
          <div className="bg">
            <b>{k.hariLagi === 0 ? 'Hari ini' : k.hariLagi}</b>
            {k.hariLagi !== 0 && <span>hari lagi</span>}
          </div>
          <p className="d">{`${k.label}, tenggat ${tanggalSingkat(k.tanggal)}, ${titikJam(jamDiZona(k.waktu, zona))} ${labelZona(zona)}.`}</p>
          <span className="pm-pb"><i className="a" style={{ width: `${k.persen}%` }} /></span>
          <p className="s"><b>{k.terunggah}</b> dari {k.total} dokumen sudah diunggah, {k.total - k.terunggah} belum.</p>
          <button type="button" className="bt" onClick={onBuka}>Buka perangkat ajar</button>
        </div>
      )}
    </KartuGuru>
  );
};
KartuTenggat.propTypes = {
  penugasanList: PropTypes.array.isRequired, zona: PropTypes.string.isRequired, now: PropTypes.instanceOf(Date).isRequired, onBuka: PropTypes.func.isRequired,
};

const R = 34;
const KELILING = 2 * Math.PI * R;

export const KartuPersetujuan = ({ hitungan }) => {
  const { jumlah } = hitungan;
  const p = jumlah.total ? jumlah.disetujui / jumlah.total : 0;
  const baris = [['men', jumlah.menunggu_validasi], ['per', jumlah.perlu_revisi], ['bel', jumlah.belum_unggah]];
  return (
    <KartuGuru id="gr-waka" ikon="bdg" judul="Persetujuan Waka" sub="Dokumen yang sudah divalidasi">
      <div className="gr-wk">
        <span className="rg">
          <svg width="96" height="96" viewBox="0 0 96 96" aria-hidden="true">
            <circle cx="48" cy="48" r={R} fill="none" stroke="var(--m100)" strokeWidth="10" />
            <circle cx="48" cy="48" r={R} fill="none" stroke="var(--m500)" strokeWidth="10" strokeLinecap="round" strokeDasharray={`${(KELILING * p).toFixed(1)} ${KELILING.toFixed(1)}`} transform="rotate(-90 48 48)" />
          </svg>
          <b>{hitungan.persenDisetujui}%</b>
        </span>
        <div>
          <b className="n">{jumlah.disetujui} dari {jumlah.total} dokumen</b>
          <p>Dokumen yang sudah disetujui Waka.</p>
        </div>
      </div>
      <ul className="gr-wr">
        {baris.map(([k, n]) => (
          <li key={k}><IkonGuru nama={IKON_KELOMPOK[k]} s={18} w={1.8} /><span className="l">{LABEL_KELOMPOK[k]}</span><b>{n}</b></li>
        ))}
      </ul>
    </KartuGuru>
  );
};
KartuPersetujuan.propTypes = { hitungan: PropTypes.object.isRequired };

const BATAS_TAMPIL = 5;

export const KartuTindak = ({ penugasanList, zona, hariIni, now, arsip = false, onUnggah, onMinta }) => {
  const [f, setF] = useState('tindak');
  const [semua, setSemua] = useState(false);
  const c = hitungKelompok(penugasanList);
  const daftar = daftarTindak(penugasanList, f);
  const tampil = semua ? daftar : daftar.slice(0, BATAS_TAMPIL);
  const tab = [['tindak', 'Perlu tindakan', c.tindak], ['bel', LABEL_KELOMPOK.bel, c.bel], ['per', LABEL_KELOMPOK.per, c.per], ['men', LABEL_KELOMPOK.men, c.men], ['dis', LABEL_KELOMPOK.dis, c.dis]];
  return (
    <KartuGuru id="gr-todo" ikon="lst" judul="Perlu ditindaklanjuti" sub="Dokumen yang harus diunggah atau diperbaiki lebih dulu.">
      <div className="kx-seg gr-fl" role="group" aria-label="Penyaring dokumen">
        {tab.map(([kunci, teks, n]) => (
          <button key={kunci} type="button" aria-pressed={f === kunci} onClick={() => { setF(kunci); setSemua(false); }}>{teks}<span className="n">{n}</span></button>
        ))}
      </div>
      {daftar.length === 0 ? (
        <Kosong judul="Tidak ada dokumen di sini" teks="Ganti penyaring untuk melihat dokumen lain." />
      ) : (
        <ul className="gr-tl gr-ik">
          {tampil.map(({ penugasan, dokumen, kelompok }) => {
            const kategori = kategoriDokumen(dokumen, now);
            const rupa = RUPA[kategori] ?? RUPA[KATEGORI.BELUM_UNGGAH];
            const tgl = dokumen.deadline ? tanggalDiZona(dokumen.deadline, zona) : null;
            const lewat = tgl && tgl < hariIni && (kelompok === 'bel' || kelompok === 'per');
            const bisaAksi = !arsip && statusUnggah(dokumen, now).bisaUnggah && (kelompok === 'bel' || kelompok === 'per');
            const bisaMinta = bisaMintaBukaKunci(dokumen, now, { arsip });
            const hasilMinta = arsip ? '' : catatanPermintaan(dokumen, now);
            return (
              <li key={dokumen.id}>
                <TiGuru nama="doc" s={18} />
                <span className="nm">
                  <b>{dokumen.jenis?.label}</b>
                  <small>
                    {`${penugasan.mapel?.nama ?? ''} · ${penugasan.kelas?.nama ?? ''} · `}
                    {tgl ? (<>{`tenggat ${tanggalTerpendek(tgl)} (`}<span className={lewat ? 'late' : undefined}>{relatifHari(tgl, hariIni)}</span>)</>) : 'tenggat belum diatur'}
                  </small>
                  {kelompok === 'per' && dokumen.feedback_terakhir?.catatan && <small className="cat">Catatan Waka: {dokumen.feedback_terakhir.catatan}</small>}
                  {hasilMinta && <small className="cat">{hasilMinta}</small>}
                </span>
                <span className="rt">
                  <TagGuru nada={rupa.nada} ikon={rupa.ikon} teks={LABEL_KATEGORI[kategori]} />
                  {dokumen.terlambat && <TagGuru ikon="clk" teks="Terlambat" />}
                  {menungguKeputusan(dokumen) && <TagGuru ikon="snd" teks={LABEL_PERMINTAAN.MENUNGGU} />}
                  {bisaAksi && (
                    <button type="button" className="bt" onClick={() => onUnggah(penugasan, dokumen)}>
                      {kelompok === 'per' ? 'Perbaiki' : 'Unggah'}
                    </button>
                  )}
                  {bisaMinta && (
                    <button type="button" className="bt" onClick={() => onMinta(penugasan, dokumen)}>Minta buka kunci</button>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {daftar.length > BATAS_TAMPIL && (
        <div className="gr-ft">
          <span>{semua ? `Menampilkan semua ${daftar.length} dokumen.` : `Menampilkan ${tampil.length} dari ${daftar.length} dokumen.`}</span>
          <button type="button" className="kx-lk" onClick={() => setSemua((s) => !s)}>{semua ? 'Tampilkan lebih sedikit' : 'Tampilkan semua'}</button>
        </div>
      )}
    </KartuGuru>
  );
};
KartuTindak.propTypes = {
  penugasanList: PropTypes.array.isRequired, zona: PropTypes.string.isRequired, hariIni: PropTypes.string.isRequired,
  now: PropTypes.instanceOf(Date).isRequired, arsip: PropTypes.bool, onUnggah: PropTypes.func.isRequired,
  onMinta: PropTypes.func.isRequired,
};
