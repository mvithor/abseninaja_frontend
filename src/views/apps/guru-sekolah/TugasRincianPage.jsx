// Rincian satu tugas (?id=): isi, lampiran soal, dan pengumpulan per murid; arsip dan hapus draf. Permintaan: rincian dan,
// bila sudah terbit, roster-pengumpulan (kontrak 10.7: rincian memotong pengumpulan di 50).
import { useMemo, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import HalamanPenilaian, { Kepala, Kosong, Memuat } from 'src/apps/guru-sekolah/penilaian-bersama/HalamanPenilaian';
import { GalatKp } from 'src/apps/kepala-sekolah/desain/Kartu';
import DialogLaporan from 'src/apps/kepala-sekolah/laporan/DialogLaporan';
import TagGuru from 'src/apps/guru-sekolah/desain/TagGuru';
import { buatApiPenilaian } from 'src/apps/guru-sekolah/penilaian-bersama/apiPenilaian';
import { aksesHilang, ulangiMuat, uraiGalatNilai } from 'src/apps/guru-sekolah/penilaian-bersama/galatPenilaian';
import DialogPemakaian from 'src/apps/guru-sekolah/penilaian-bersama/DialogPemakaian';
import BerkasGuru from 'src/apps/guru-sekolah/tugas/BerkasGuru';
import { tautanAman } from 'src/apps/guru-sekolah/tugas/aturanBerkas';
import {
  JENIS_SOAL, KATEGORI_TUGAS, labelDari, MODE_PENGUMPULAN, SIFAT_TUGAS, STATUS_TUGAS, tanggalDiZona, waktuDiZona,
} from 'src/apps/guru-sekolah/tugas/aturanTugas';
import 'src/apps/guru-sekolah/tugas/tugas.css';
import { tanggalPanjang } from 'src/apps/guru-sekolah/dasbor/ringkasDasbor';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import axiosInstance from 'src/utils/axiosInstance';
import { rekamSesi } from 'src/utils/cacheSesi';
import { RUTE_PENILAIAN_ISI, RUTE_TUGAS, RUTE_TUGAS_FORM } from 'src/theme/admin/rute';

const SARINGAN = [['semua', 'Semua'], ['sudah', 'Sudah mengumpulkan'], ['belum', 'Belum mengumpulkan']];

const Jawaban = ({ r }) => {
  const taut = tautanAman(r.jawaban_link);
  const lampiran = r.lampiran ?? [];
  if (!r.jawaban_text && !r.jawaban_link && lampiran.length === 0 && !r.feedback) return null;
  return (
    <details className="tg-jawab">
      <summary>Lihat jawaban</summary>
      {r.jawaban_text && <p>{r.jawaban_text}</p>}
      {r.jawaban_link && (taut
        ? <p><a href={taut} target="_blank" rel="noopener noreferrer">{r.jawaban_link}</a></p>
        : <p>{r.jawaban_link}</p>)}
      <BerkasGuru lampiran={lampiran} />
      {r.feedback && <p className="pn-ket">{`Catatan guru: ${r.feedback}`}</p>}
    </details>
  );
};

const TugasRincianPage = () => {
  const userId = useSelector((state) => state.user.userId);
  const zona = useSchoolTimezone();
  const navigate = useNavigate();
  const { state: kiriman } = useLocation();
  const id = useSearchParams()[0].get('id');
  const api = useMemo(() => buatApiPenilaian(axiosInstance), []);
  const klien = useQueryClient();
  const [saring, setSaring] = useState('semua');
  const [tanya, setTanya] = useState(null);
  const [pakai, setPakai] = useState(false);
  const [sibuk, setSibuk] = useState(false);
  const [pesan, setPesan] = useState(null);

  const rincian = useQuery({
    queryKey: ['guru-tugas-rincian', userId, id], queryFn: () => api.rincianTugas(id), enabled: Boolean(id), gcTime: 0, retry: ulangiMuat,
  });
  const t = aksesHilang(rincian.error) ? null : rincian.data;
  const terbit = t && t.status !== 'DRAFT';
  const roster = useQuery({
    queryKey: ['guru-tugas-roster', userId, id], queryFn: () => api.rosterPengumpulan(id), enabled: Boolean(terbit), gcTime: 0, retry: ulangiMuat,
  });

  const daftar = aksesHilang(roster.error) ? null : roster.data?.data;
  const murid = daftar?.roster ?? [];
  // "Mengumpulkan" = submitted_at terisi (kontrak 10.5).
  const sudah = murid.filter((r) => r.submitted_at);
  const tampil = saring === 'sudah' ? sudah : saring === 'belum' ? murid.filter((r) => !r.submitted_at) : murid;

  const kelas = t ? `${t.jadwal?.mapel ?? ''} ${t.jadwal?.kelas ?? ''}`.trim() : '';
  const terkunci = Boolean(t?.semester_terkunci);
  const dinilai = (t?.metrics?.submissions_graded ?? 0) > 0;
  const bolehUbah = t && !terkunci && !dinilai && t.status === 'PUBLISHED';
  const status = t ? STATUS_TUGAS[t.status] ?? { teks: t.status, nada: null } : null;
  const kembali = () => navigate(kiriman?.dari ?? RUTE_TUGAS);

  const jalankan = async () => {
    const aksi = tanya;
    setSibuk(true);
    setPesan(null);
    const masihSah = rekamSesi();
    try {
      await (aksi === 'hapus' ? api.hapusTugas(id, { sesiMasihSama: masihSah }) : api.arsipkanTugas(id, { sesiMasihSama: masihSah }));
      if (!masihSah()) return;
      klien.invalidateQueries({ queryKey: ['guru-tugas', userId] });
      if (aksi === 'hapus') {
        // Kueri rincian tidak dibuang di sini: halamannya masih terpasang, sehingga draf yang sudah dihapus dimuat lagi (404).
        // `gcTime: 0` membuangnya saat halaman dilepas.
        navigate(RUTE_TUGAS, { replace: true, state: { pesan: 'Draf dihapus.' } });
        return;
      }
      setPesan({ jenis: 'info', teks: 'Tugas diarsipkan.' });
      await rincian.refetch();
    } catch (e) {
      if (!masihSah()) return;
      setPesan({ jenis: 'galat', teks: uraiGalatNilai(e).pesan });
      await rincian.refetch();
    } finally {
      setSibuk(false);
      setTanya(null);
    }
  };

  const fakta = t ? [
    ['Batas pengumpulan', t.due_at ? tanggalPanjang(tanggalDiZona(t.due_at, zona)) : 'Tanpa batas'],
    ['Terlambat', t.allow_late && t.late_until ? `Diterima sampai ${tanggalPanjang(tanggalDiZona(t.late_until, zona))}` : 'Tidak diterima'],
    ['Kategori', labelDari(KATEGORI_TUGAS, t.kategori_tugas)],
    ['Sifat', t.metadata?.jenis_tugas ? labelDari(SIFAT_TUGAS, t.metadata.jenis_tugas) : null],
    ['Jenis soal', t.jenis_soal ? labelDari(JENIS_SOAL, t.jenis_soal) : null],
    ['Pengumpulan', labelDari(MODE_PENGUMPULAN, t.submission_mode)],
    ['KKM', t.kkm ?? null],
    ['Nilai maksimal', t.max_score ?? 100],
    ['Sasaran', t.is_targeted ? 'Murid tertentu' : 'Satu kelas'],
  ].filter(([, v]) => v !== null) : [];

  let isi;
  if (!id) isi = <Kosong judul="Tugas tidak dipilih" pesan="Buka tugas dari daftar." />;
  else if (rincian.isError && !t) isi = <GalatKp judul="Tugas belum bisa dimuat" pesan={uraiGalatNilai(rincian.error).pesan} onUlang={() => rincian.refetch()} />;
  else if (!t) isi = <Memuat tinggi={[200, 160]} />;
  else {
    isi = (
      <>
        <section className="kt gr-card">
          <div className="kx-hd">
            <div><h2>{t.judul}</h2><p className="kx-sb">{kelas}</p></div>
            <TagGuru nada={status.nada} teks={status.teks} />
          </div>
          <dl className="tg-fakta">
            {fakta.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
          </dl>
          {t.instruksi && <p className="tg-instruksi">{t.instruksi}</p>}
          <BerkasGuru lampiran={t.lampiran ?? []} />
        </section>

        {terkunci && <div className="gp-note mute" role="status"><p>Semester sudah dikunci: tugas hanya dapat dilihat.</p></div>}
        {bolehUbah === false && t.status === 'PUBLISHED' && !terkunci && (
          <div className="gp-note mute"><p>Sudah ada nilai, jadi tugas tidak dapat diubah atau diarsipkan.</p></div>
        )}

        <div className="pn-aksi">
          {t.status === 'DRAFT' && !terkunci && (
            <>
              <button type="button" className="btn-t" onClick={() => setTanya('hapus')}>Hapus draf</button>
              <button type="button" className="btn-p" onClick={() => navigate(`${RUTE_TUGAS_FORM}?id=${encodeURIComponent(t.id)}`)}>Lanjutkan draf</button>
            </>
          )}
          {bolehUbah && (
            <>
              <button type="button" className="btn-t" onClick={() => setTanya('arsip')}>Arsipkan</button>
              <button type="button" className="btn-s" onClick={() => navigate(`${RUTE_TUGAS_FORM}?id=${encodeURIComponent(t.id)}`)}>Ubah</button>
            </>
          )}
          {t.status === 'PUBLISHED' && !terkunci && t.offering_id && (
            <button type="button" className="btn-s" onClick={() => setPakai(true)}>Pemakaian di LAD</button>
          )}
          {t.status === 'PUBLISHED' && (
            <button type="button" className="btn-p" onClick={() => navigate(`${RUTE_PENILAIAN_ISI}?tugas=${encodeURIComponent(t.id)}`)}>Beri nilai</button>
          )}
        </div>

        {terbit && (
          <section className="kt gr-card" aria-labelledby="tg-kumpul">
            <div className="kx-hd">
              <div>
                <h2 id="tg-kumpul">Pengumpulan</h2>
                {daftar && <p className="kx-sb">{`${sudah.length} dari ${murid.length} murid sudah mengumpulkan`}</p>}
              </div>
            </div>
            {roster.isError && <GalatKp judul="Daftar pengumpulan belum bisa dimuat" pesan={uraiGalatNilai(roster.error).pesan} onUlang={() => roster.refetch()} />}
            {roster.isLoading && <Memuat />}
            {daftar && (
              <>
                <div className="kx-seg gr-fl tg-seg" role="group" aria-label="Saring murid">
                  {SARINGAN.map(([k, label]) => <button key={k} type="button" aria-pressed={saring === k} onClick={() => setSaring(k)}>{label}</button>)}
                </div>
                <ul className="tg-kumpul">
                  {tampil.map((r) => (
                    <li key={r.siswa_id}>
                      <div>
                        <b>{r.nama}</b>
                        <small>{r.submitted_at ? `Dikumpulkan ${waktuDiZona(r.submitted_at, zona)}` : 'Belum mengumpulkan'}</small>
                      </div>
                      <span className="tg-tanda">
                        {r.is_late && <TagGuru nada="ms" teks="Terlambat" />}
                        {r.score !== null && r.score !== undefined && <TagGuru nada="m" teks={`Nilai ${r.score}`} />}
                      </span>
                      <Jawaban r={r} />
                    </li>
                  ))}
                </ul>
                {tampil.length === 0 && <div className="kx-ok"><span>Tidak ada murid pada saringan ini.</span></div>}
              </>
            )}
          </section>
        )}
      </>
    );
  }

  return (
    <HalamanPenilaian judul="Rincian tugas" keterangan="Pengumpulan tugas per murid">
      <Kepala judul="Rincian tugas" aksi={<button type="button" className="btn-s" onClick={kembali}>Kembali</button>} />
      {kiriman?.pesan && !pesan && <div className="gp-note strong" role="status"><p>{kiriman.pesan}</p></div>}
      {pesan?.jenis === 'galat' && <div className="kx-er" role="alert">{pesan.teks}</div>}
      {pesan?.jenis === 'info' && <div className="gp-note strong" role="status"><p>{pesan.teks}</p></div>}
      {isi}
      <DialogLaporan
        buka={Boolean(tanya)} onTutup={() => setTanya(null)}
        judul={tanya === 'hapus' ? 'Hapus draf?' : 'Arsipkan tugas?'}
        keterangan={tanya === 'hapus' ? 'Draf beserta lampirannya dihapus dan tidak dapat dikembalikan.' : 'Tugas yang diarsipkan tidak dapat diubah atau diterbitkan lagi.'}
        kaki={(
          <>
            <button type="button" className="btn-s" disabled={sibuk} onClick={() => setTanya(null)}>Batal</button>
            <button type="button" className="btn-p" disabled={sibuk} onClick={jalankan}>{tanya === 'hapus' ? 'Hapus' : 'Arsipkan'}</button>
          </>
        )}
      />
      {t?.offering_id && (
        <DialogPemakaian
          buka={pakai} api={api} userId={userId} offeringId={t.offering_id} asal="TUGAS_MAPEL" asalRef={t.id} kelas={kelas}
          onTutup={() => setPakai(false)} onSelesai={() => setPesan({ jenis: 'info', teks: 'Pemakaian di LAD tersimpan.' })}
        />
      )}
    </HalamanPenilaian>
  );
};

export default TugasRincianPage;
