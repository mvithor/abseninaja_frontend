// Potongan tampilan halaman Tugas orang tua, dipakai daftar, panel samping, dan halaman rincian.
import PropTypes from 'prop-types';
import {
  IconAlertTriangle, IconChartBar, IconCheck, IconChevronRight, IconClipboardList, IconClock, IconFileText, IconLink, IconSearch,
  IconUser,
} from '@tabler/icons-react';
import {
  ikonCara, statusSelesai, sudahKirim, tagTugas, teksBelumKumpul, teksTerlambat, waktuLengkap, waktuPendek,
} from './dataTugas';
import { DaftarBerkas } from './BerkasTugas';

const IKON = {
  jam: IconClock, centang: IconCheck, awas: IconAlertTriangle, berkas: IconFileText, tautan: IconLink, orang: IconUser,
  cari: IconSearch, nilai: IconChartBar, tugas: IconClipboardList,
};

export const Ikon = ({ nama, ukuran = 16 }) => {
  const K = IKON[nama];
  return K ? <K size={ukuran} stroke={1.8} aria-hidden="true" /> : null;
};
Ikon.propTypes = { nama: PropTypes.string, ukuran: PropTypes.number };

export const TagTugas = ({ tags }) => tags.map((t) => (
  <span key={t.teks} className={`tg ${t.kelas}`}><Ikon nama={t.ikon} ukuran={14} />{t.teks}</span>
));

export const BarisTugas = ({ t, terpilih = false, sekarang, zona, onPilih }) => (
  <li className={`tkr${terpilih ? ' sel' : ''}`}>
    <button type="button" className="tkr-b" aria-current={terpilih ? 'true' : undefined} onClick={() => onPilih(t.id)}>
      <span className="tx">
        <span className="tt">{t.judul}</span>
        <span className="sb2">{[t.offering?.mata_pelajaran, t.guru?.nama].filter(Boolean).join(' · ')}</span>
        <span className="mt">
          <span><Ikon nama="jam" />{`Tenggat ${waktuPendek(t.due_at, zona)}`}</span>
          <span><Ikon nama={ikonCara(t.submission_mode)} />{t.submission_mode_label}</span>
        </span>
        <span className="tkts"><TagTugas tags={tagTugas(t, sekarang, zona)} /></span>
      </span>
      <IconChevronRight size={20} stroke={1.8} aria-hidden="true" />
    </button>
  </li>
);
BarisTugas.propTypes = {
  t: PropTypes.object.isRequired, terpilih: PropTypes.bool, sekarang: PropTypes.number.isRequired, zona: PropTypes.string,
  onPilih: PropTypes.func.isRequired,
};

export const KosongTugas = ({ ikon, judul, teks, aksi }) => (
  <div className="kosong">
    <span className="ki"><Ikon nama={ikon} ukuran={22} /></span>
    <b>{judul}</b>
    {teks && <span>{teks}</span>}
    {aksi}
  </div>
);
KosongTugas.propTypes = { ikon: PropTypes.string, judul: PropTypes.string.isRequired, teks: PropTypes.string, aksi: PropTypes.node };

export const GalatTugas = ({ judul, pesan, onUlang }) => (
  <div className="err" role="alert">
    <span className="ico" aria-hidden="true"><Ikon nama="awas" ukuran={22} /></span>
    <span className="tx"><b>{judul}</b>{pesan}</span>
    {onUlang && <button type="button" className="btn" onClick={onUlang}>Coba lagi</button>}
  </div>
);
GalatTugas.propTypes = { judul: PropTypes.string.isRequired, pesan: PropTypes.string, onUlang: PropTypes.func };

export const RangkaTugas = () => (
  <section className="kt rangka" role="status" aria-label="Memuat tugas">
    <span className="sk" style={{ height: 20, width: '40%' }} />
    <span className="sk" style={{ height: 72 }} />
    <span className="sk" style={{ height: 72 }} />
  </section>
);

export const SeksiTugas = ({ ikon, judul, children }) => {
  const K = ikon;
  return (
    <section className="tks">
      <h3><K size={16} stroke={1.8} aria-hidden="true" />{judul}</h3>
      {children}
    </section>
  );
};
SeksiTugas.propTypes = { ikon: PropTypes.elementType.isRequired, judul: PropTypes.string.isRequired, children: PropTypes.node };

export const Fakta = ({ t, zona }) => (
  <dl className="tkdl">
    <div><dt>Tenggat</dt><dd>{waktuLengkap(t.due_at, zona)}</dd></div>
    {t.allow_late && t.late_until && <div><dt>Batas terlambat</dt><dd>{waktuLengkap(t.late_until, zona)}</dd></div>}
    <div><dt>Cara pengumpulan</dt><dd>{t.submission_mode_label}</dd></div>
  </dl>
);
Fakta.propTypes = { t: PropTypes.object.isRequired, zona: PropTypes.string };

/** Pengumpulan anak. `t` adalah rincian tugas (memuat jawaban dan lampiran). */
export const Pengumpulan = ({ t, sekarang, zona }) => {
  const p = t.pengumpulan;
  if (!statusSelesai(t) && !sudahKirim(t)) return <p className="tkp">{teksBelumKumpul(t, sekarang, zona)}</p>;
  const berkas = [
    ...(p?.lampiran || []),
    ...(p?.jawaban_link ? [{ id: 'jawaban-link', type: 'LINK', link_url: p.jawaban_link }] : []),
  ];
  const teks = String(p?.jawaban_text || '').trim();
  let kosong = null;
  if (!berkas.length && !teks) {
    if (t.submission_mode === 'TEXT') kosong = 'Dikumpulkan langsung ke guru.';
    else kosong = sudahKirim(t) ? 'Tidak ada berkas yang dilampirkan.' : 'Tidak ada kiriman lewat aplikasi. Nilai dicatat langsung oleh guru.';
  }
  return (
    <>
      {sudahKirim(t) && (
        <dl className="tkkv">
          <div><dt>Dikumpulkan</dt><dd>{waktuPendek(p.submitted_at, zona)}</dd></div>
          <div>
            <dt>Ketepatan waktu</dt>
            <dd>
              {p.is_late
                ? <span className="tg telat"><Ikon nama="jam" ukuran={14} />{teksTerlambat(t, zona)}</span>
                : <span className="tg hadir"><Ikon nama="centang" ukuran={14} />Tepat waktu</span>}
            </dd>
          </div>
        </dl>
      )}
      {teks && <p className="tkp tkjwb">{teks}</p>}
      {berkas.length > 0 && <DaftarBerkas items={berkas} pemilik="Jawaban anak" />}
      {kosong && <p className="tkp">{kosong}</p>}
    </>
  );
};
Pengumpulan.propTypes = { t: PropTypes.object.isRequired, sekarang: PropTypes.number.isRequired, zona: PropTypes.string };

export const NilaiTugas = ({ t }) => {
  const nilai = t.pengumpulan?.score;
  if (nilai == null) {
    return <p className="tkp">{statusSelesai(t) && t.status_pengumpulan !== 'DINILAI' ? 'Menunggu penilaian guru.' : 'Belum dinilai.'}</p>;
  }
  const capai = t.kkm == null || nilai >= t.kkm;
  const catatan = String(t.pengumpulan.feedback || '').trim();
  return (
    <div className="tkn2">
      <div className="tkscore">
        <div className="tkns"><span className="tkbig">{nilai}</span><span>{`/ ${t.max_score ?? '-'}`}</span></div>
        {t.kkm != null && (
          <span className={`tg ${capai ? 'sakit' : 'telat'}`}>
            <Ikon nama={capai ? 'centang' : 'awas'} ukuran={14} />
            {`${capai ? 'Mencapai' : 'Di bawah'} KKTP (${t.kkm})`}
          </span>
        )}
      </div>
      {catatan && <div className="tkcat"><span>Catatan guru</span>{catatan}</div>}
    </div>
  );
};
NilaiTugas.propTypes = { t: PropTypes.object.isRequired };
