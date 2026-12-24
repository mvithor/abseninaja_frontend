// Daftar tugas guru pada semester aktif. Saringan di alamat halaman. Permintaan per halaman: list-jadwal (pilihan kelas)
// dan satu halaman daftar (20 baris); jumlah permintaan tidak mengikuti jumlah baris.
import { useMemo, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import HalamanPenilaian, { Kepala, Kosong, Memuat } from 'src/apps/guru-sekolah/penilaian-bersama/HalamanPenilaian';
import { GalatKp } from 'src/apps/kepala-sekolah/desain/Kartu';
import TagGuru from 'src/apps/guru-sekolah/desain/TagGuru';
import IkonGuru from 'src/apps/guru-sekolah/desain/IkonGuru';
import { buatApiPenilaian } from 'src/apps/guru-sekolah/penilaian-bersama/apiPenilaian';
import { aksesHilang, ulangiMuat, uraiGalatNilai } from 'src/apps/guru-sekolah/penilaian-bersama/galatPenilaian';
import {
  KATEGORI_TUGAS, kelasDariJadwal, labelDari, STATUS_TUGAS, tanggalDiZona,
} from 'src/apps/guru-sekolah/tugas/aturanTugas';
import 'src/apps/guru-sekolah/tugas/tugas.css';
import { tanggalSingkat } from 'src/apps/guru-sekolah/dasbor/ringkasDasbor';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import axiosInstance from 'src/utils/axiosInstance';
import { AKAR_GURU, RUTE_TUGAS, RUTE_TUGAS_FORM, RUTE_TUGAS_RINCIAN } from 'src/theme/admin/rute';

const PER_HALAMAN = 20;

const TugasPage = () => {
  const userId = useSelector((state) => state.user.userId);
  const zona = useSchoolTimezone();
  const navigate = useNavigate();
  const { state: kiriman } = useLocation();
  const [alamat, setAlamat] = useSearchParams();
  const api = useMemo(() => buatApiPenilaian(axiosInstance), []);

  const offering = alamat.get('offering') ?? '';
  const status = STATUS_TUGAS[alamat.get('status')] ? alamat.get('status') : '';
  const q = (alamat.get('q') ?? '').slice(0, 100);
  const halaman = Math.max(1, Math.trunc(Number(alamat.get('hal'))) || 1);
  const [ketik, setKetik] = useState(q);

  const ubahSaringan = (perubahan) => {
    const baru = new URLSearchParams(alamat);
    Object.entries({ hal: '', ...perubahan }).forEach(([k, v]) => (v ? baru.set(k, v) : baru.delete(k)));
    setAlamat(baru, { replace: true });
  };

  const params = { page: halaman, limit: PER_HALAMAN, ...(status && { status }), ...(offering && { offering_id: offering }), ...(q && { q }) };
  const jadwal = useQuery({ queryKey: ['guru-tugas-jadwal', userId], queryFn: () => api.listJadwal(), retry: ulangiMuat });
  const tugas = useQuery({
    queryKey: ['guru-tugas', userId, params],
    queryFn: () => api.daftarTugas(params),
    retry: ulangiMuat,
    placeholderData: keepPreviousData,
  });
  const kelasList = useMemo(() => kelasDariJadwal(jadwal.data?.data?.groups), [jadwal.data]);
  const terkunci = Boolean(jadwal.data?.meta?.semester_aktif?.is_locked);

  const baris = aksesHilang(tugas.error) ? null : tugas.data?.data;
  const total = tugas.data?.meta?.total ?? 0;
  const jumlahHalaman = Math.max(1, Math.ceil(total / PER_HALAMAN));
  const disaring = Boolean(offering || status || q);

  return (
    <HalamanPenilaian judul="Tugas" keterangan="Tugas untuk murid pada semester aktif">
      <Kepala
        judul="Tugas"
        sub={terkunci ? ['Semester terkunci: tugas hanya dapat dilihat.'] : []}
        aksi={(
          <>
            <button type="button" className="btn-s" onClick={() => navigate(AKAR_GURU)}>Kembali</button>
            {!terkunci && <button type="button" className="btn-p" onClick={() => navigate(RUTE_TUGAS_FORM)}>Buat tugas</button>}
          </>
        )}
      />
      {kiriman?.pesan && <div className="gp-note strong" role="status"><p>{kiriman.pesan}</p></div>}

      <form className="tg-saring" role="search" onSubmit={(e) => { e.preventDefault(); ubahSaringan({ q: ketik.trim() }); }}>
        <select className="sel" aria-label="Kelas" value={offering} onChange={(e) => ubahSaringan({ offering: e.target.value })}>
          <option value="">Semua kelas</option>
          {kelasList.map((k) => <option key={k.offeringId} value={k.offeringId}>{`${k.mapel} ${k.kelas}`}</option>)}
        </select>
        <select className="sel" aria-label="Status" value={status} onChange={(e) => ubahSaringan({ status: e.target.value })}>
          <option value="">Semua status</option>
          {Object.entries(STATUS_TUGAS).map(([k, s]) => <option key={k} value={k}>{s.teks}</option>)}
        </select>
        <label className="kq">
          <IkonGuru nama="search" s={16} w={2} />
          <input className="inp" type="search" maxLength={100} placeholder="Cari judul" aria-label="Cari judul" value={ketik} onChange={(e) => setKetik(e.target.value)} />
        </label>
        <button type="submit" className="btn-s">Cari</button>
      </form>

      {tugas.isError && <GalatKp judul="Daftar tugas belum bisa dimuat" pesan={uraiGalatNilai(tugas.error).pesan} onUlang={() => tugas.refetch()} />}
      {tugas.isLoading && <Memuat />}
      {baris && baris.length === 0 && (
        <Kosong
          judul={disaring ? 'Tidak ada tugas yang cocok' : 'Belum ada tugas'}
          pesan={disaring ? 'Ubah saringan atau kata pencarian.' : 'Tugas yang dibuat akan tampil di sini.'}
        />
      )}
      {baris && baris.length > 0 && (
        <section className="kt gr-card" aria-busy={tugas.isFetching || undefined}>
          <ul className="gr-tl">
            {baris.map((t) => {
              const s = STATUS_TUGAS[t.status] ?? { teks: t.status, nada: null };
              return (
                <li key={t.id}>
                  <span className="nm">
                    <b>{t.judul}</b>
                    <small>{[`${t.jadwal?.mata_pelajaran ?? ''} ${t.jadwal?.kelas ?? ''}`.trim(), labelDari(KATEGORI_TUGAS, t.kategori_tugas), t.is_targeted ? 'Murid tertentu' : ''].filter(Boolean).join(' · ')}</small>
                    <small>
                      {[
                        t.due_at ? `Batas ${tanggalSingkat(tanggalDiZona(t.due_at, zona))}` : 'Tanpa batas',
                        t.status === 'DRAFT' ? '' : `${t.metrics?.submissions_submitted ?? 0} mengumpulkan, ${t.metrics?.submissions_graded ?? 0} dinilai`,
                      ].filter(Boolean).join(' · ')}
                    </small>
                  </span>
                  <span className="rt">
                    <TagGuru nada={s.nada} teks={s.teks} />
                    <button type="button" className="bt" aria-label={`Buka ${t.judul}`} onClick={() => navigate(`${RUTE_TUGAS_RINCIAN}?id=${encodeURIComponent(t.id)}`, { state: { dari: `${RUTE_TUGAS}?${alamat}` } })}>
                      Buka
                    </button>
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {baris && total > PER_HALAMAN && (
        <nav className="tg-halaman" aria-label="Halaman daftar">
          <button type="button" className="btn-s" disabled={halaman <= 1} onClick={() => ubahSaringan({ hal: halaman === 2 ? '' : String(halaman - 1) })}>Sebelumnya</button>
          <span>{`Halaman ${halaman} dari ${jumlahHalaman}`}</span>
          <button type="button" className="btn-s" disabled={halaman >= jumlahHalaman} onClick={() => ubahSaringan({ hal: String(halaman + 1) })}>Berikutnya</button>
        </nav>
      )}
    </HalamanPenilaian>
  );
};

export default TugasPage;
