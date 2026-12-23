import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { IconCalendarPlus, IconChevronLeft, IconPaperclip } from '@tabler/icons-react';
import PageContainer from 'src/components/container/PageContainer';
import { useSesiMobile } from 'src/components/wali-mobile/sesiMobile';
import { useNamaAnakBeranda } from 'src/components/wali-mobile/useMobileWali';
import { VARIABEL } from 'src/apps/kepala-sekolah/desain/variabel';
import { panggilanAnak } from 'src/apps/wali/dasbor/dataBeranda';
import { useSekarang } from 'src/apps/wali/dasbor/useBeranda';
import { URL_WALI } from 'src/apps/wali/navWali';
import { KartuSesiPantau } from 'src/apps/wali/pantau/komponen';
import { GalatTugas, Ikon, NilaiTugas, Pengumpulan, RangkaTugas, SeksiTugas, TagTugas } from 'src/apps/wali/tugas/BagianTugas';
import { DaftarBerkas } from 'src/apps/wali/tugas/BerkasTugas';
import {
  galatRincian, icsTenggat, langkahTugas, peringatanTugas, statusSelesai, tagTugas, waktuLengkap,
} from 'src/apps/wali/tugas/dataTugas';
import InfoTugas from 'src/apps/wali/tugas/InfoTugas';
import { useRincianTugas } from 'src/apps/wali/tugas/useTugasWali';
import { picuUnduhBlob } from 'src/utils/unduhBerkas';
import 'src/apps/wali/dasbor/beranda.css';
import 'src/apps/wali/tugas/tugas.css';

const LANGKAH = { done: ['centang', 'Selesai: '], cur: [null, 'Sedang berjalan: '], warn: ['awas', 'Terlewat: '], todo: [null, 'Belum: '] };

const TugasDetailWali = () => {
  const { id } = useParams();
  const [sp] = useSearchParams();
  const siswaParam = sp.get('anak') || '';
  const navigate = useNavigate();
  const { state } = useLocation();
  const { status: sesi, pesan, timeZone } = useSesiMobile();
  const sekarang = useSekarang();
  const q = useRincianTugas(id, siswaParam);
  const nama = useNamaAnakBeranda();
  const t = q.data?.data;

  // Anak pemilik rincian ini menurut server; namanya hanya disebut bila cocok dengan daftar anak.
  const milik = q.data?.siswa_id || siswaParam;
  const daftar = nama.data?.data || [];
  let i = daftar.findIndex((a) => a.siswa_id === milik);
  if (i < 0 && !milik && daftar.length === 1) i = 0;
  const namaAnak = i < 0 ? '' : panggilanAnak(daftar.map((a) => a.nama_siswa))[i];
  const zona = daftar[i]?.timezone_sekolah || timeZone;

  const kembali = () => {
    if (state?.dariDaftar) navigate(-1);
    else navigate(`${URL_WALI}/tugas?${new URLSearchParams(milik ? { anak: milik, pilih: id } : { pilih: id })}`);
  };
  const kalender = () => picuUnduhBlob(new Blob([icsTenggat(t, sekarang)], { type: 'text/calendar;charset=utf-8' }), 'tenggat-tugas.ics');

  const isi = () => {
    if (sesi !== 'aktif') return <KartuSesiPantau sesi={sesi} pesan={pesan} />;
    if (!t) {
      if (!q.isError) return <RangkaTugas />;
      const galat = galatRincian(q.error);
      return <GalatTugas judul={galat.judul} pesan={galat.pesan} onUlang={galat.ulang ? () => q.refetch() : undefined} />;
    }
    const peringatan = peringatanTugas(t, sekarang, zona);
    const rincian = [
      ['Tenggat', waktuLengkap(t.due_at, zona)],
      ...(t.allow_late && t.late_until ? [['Batas terlambat', waktuLengkap(t.late_until, zona)]] : []),
      ['Cara pengumpulan', t.submission_mode_label],
      ['Jenis', [t.kategori_tugas_label, t.jenis_tugas_label, t.jenis_soal_label].filter(Boolean).join(' · ') || '-'],
      ['Nilai maksimal / KKTP', `${t.max_score ?? '-'} / ${t.kkm ?? '-'}`],
    ];
    const sub = [t.offering?.mata_pelajaran, t.guru?.nama, [namaAnak, t.offering?.kelas].filter(Boolean).join(', ')].filter(Boolean);
    return (
      <>
        <div className="kepala">
          <div>
            <div className="tkts tkd-tg"><TagTugas tags={tagTugas(t, sekarang, zona)} /></div>
            <h1 className="ju">{t.judul}</h1>
            <div className="sub">
              {sub.map((s, n) => (
                <span key={s}>{n > 0 && <span aria-hidden="true">· </span>}{s}</span>
              ))}
            </div>
          </div>
          {!statusSelesai(t) && Date.parse(t.due_at) > sekarang && (
            <div className="acts">
              <button type="button" className="btn" onClick={kalender}>
                <IconCalendarPlus size={16} stroke={1.8} aria-hidden="true" />Tambah tenggat ke kalender
              </button>
            </div>
          )}
        </div>
        <section className="kt tkst" aria-label="Perkembangan tugas">
          <ol>
            {langkahTugas(t, zona).map((l) => (
              <li key={l.judul} className={`s-${l.keadaan}`}>
                <span className="mk" aria-hidden="true">{l.keadaan === 'cur' ? <i /> : <Ikon nama={LANGKAH[l.keadaan][0]} />}</span>
                <span className="tx"><b><span className="vh">{LANGKAH[l.keadaan][1]}</span>{l.judul}</b><small>{l.ket}</small></span>
              </li>
            ))}
          </ol>
        </section>
        {peringatan && (
          <div className="note warn" role="status">
            <span className="ico" aria-hidden="true"><Ikon nama={peringatan.ikon} ukuran={22} /></span>
            <div className="tx"><b>{peringatan.judul}</b><span>{peringatan.teks}</span></div>
          </div>
        )}
        <div className="tkd">
          <section className="kt">
            <h2>Instruksi</h2>
            <p className="tkp">{String(t.instruksi || '').trim() || 'Guru tidak menuliskan instruksi.'}</p>
            {t.lampiran_guru?.length > 0 && (
              <SeksiTugas ikon={IconPaperclip} judul="Lampiran dari guru">
                <DaftarBerkas items={t.lampiran_guru} pemilik={t.guru?.nama ? `Lampiran dari ${t.guru.nama}` : 'Lampiran dari guru'} />
              </SeksiTugas>
            )}
          </section>
          <section className="kt has-inf">
            <h2>Pengumpulan anak</h2>
            <Pengumpulan t={t} sekarang={sekarang} zona={zona} />
            <InfoTugas jenis="kirim" waktu={q.dataUpdatedAt} zona={zona} />
          </section>
          <section className="kt has-inf">
            <h2>Nilai</h2>
            <NilaiTugas t={t} />
            <InfoTugas jenis="nilai" waktu={q.dataUpdatedAt} zona={zona} />
          </section>
          <section className="kt">
            <h2>Rincian</h2>
            <dl className="tkrin">
              {rincian.map(([label, nilai]) => <div key={label}><dt>{label}</dt><dd>{nilai}</dd></div>)}
            </dl>
          </section>
        </div>
      </>
    );
  };

  return (
    <PageContainer title="Detail Tugas · Orang Tua / Wali" description="Detail tugas anak">
      <div className="bw hal tgs-w" style={VARIABEL}>
        <div className="tkd-top">
          <button type="button" className="btn" onClick={kembali}>
            <IconChevronLeft size={16} stroke={1.8} aria-hidden="true" />Kembali ke daftar tugas
          </button>
        </div>
        {isi()}
      </div>
    </PageContainer>
  );
};

export default TugasDetailWali;
