// Menu Nilai: nilai tiap murid per kelas, diisi lalu disimpan, ditempel dari Excel, dan diunduh sebagai PDF lewat rute
// arsip rekap. Kelas pilihan disimpan di alamat.
import { useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { useQuery } from '@tanstack/react-query';
import { GalatKp } from 'src/apps/kepala-sekolah/desain/Kartu';
import { jalurUnduhRekap, kunciUnduhRekap } from 'src/apps/guru-sekolah/arsip/arsipRekap';
import useUnduhArsip from 'src/apps/guru-sekolah/arsip/useUnduhArsip';
import PilihKelas from 'src/apps/guru-sekolah/desain/PilihKelas';
import { namaBerkasPdf } from 'src/apps/guru-sekolah/nilai/aturanMatriks';
import KelasNilai from 'src/apps/guru-sekolah/nilai/KelasNilai';
import 'src/apps/guru-sekolah/nilai/nilai.css';
import { buatApiPenilaian } from 'src/apps/guru-sekolah/penilaian-bersama/apiPenilaian';
import { uraiGalatNilai, ulangiMuat } from 'src/apps/guru-sekolah/penilaian-bersama/galatPenilaian';
import HalamanPenilaian, { Kepala, Kosong, Memuat } from 'src/apps/guru-sekolah/penilaian-bersama/HalamanPenilaian';
import { SEGAR_MS } from 'src/apps/guru-sekolah/penilaian-bersama/segarBaca';
import { pesanLayar } from 'src/apps/guru-sekolah/penilaian/aturanSesi';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import { AKAR_GURU, RUTE_NILAI } from 'src/theme/admin/rute';
import axiosInstance from 'src/utils/axiosInstance';
import { bersihkanNamaBerkas } from 'src/utils/berkas';
import { rekamSesi } from 'src/utils/cacheSesi';

const NAMA_SEMESTER = Object.freeze({ ganjil: 'Ganjil', genap: 'Genap' });

const teksKelas = (o) => [o.kelas?.nama_kelas, o.mapel?.nama_mapel].filter(Boolean).join(' · ') || o.label;

const NilaiPage = () => {
  const userId = useSelector((state) => state.user.userId);
  const zona = useSchoolTimezone();
  const navigate = useNavigate();
  const api = useMemo(() => buatApiPenilaian(axiosInstance), []);
  const [params] = useSearchParams();
  const pergiRef = useRef(null);
  const unduhan = useUnduhArsip();

  const kueri = useQuery({
    queryKey: ['guru-nilai-kelas', userId],
    queryFn: () => api.offeringNilai({ sesiMasihSama: rekamSesi() }),
    staleTime: SEGAR_MS,
    retry: ulangiMuat,
  });
  // Hanya untuk kalimat di bawah judul; kuncinya sama dengan halaman Penilaian.
  const semester = useQuery({
    queryKey: ['guru-penilaian-semester', userId],
    queryFn: () => api.semesterAktif({ sesiMasihSama: rekamSesi() }),
    staleTime: SEGAR_MS,
    retry: ulangiMuat,
  });
  const daftar = kueri.data?.data ?? [];
  // Kelas yang sedang tampil dipegang: tanpa `?offering=`, urutan daftar yang berubah saat dimuat ulang tidak boleh
  // memasang ulang lembar dan membuang isian. Kelas yang diminta atau dipegang tetapi hilang dari daftar tidak diganti
  // diam-diam: guru diberi tahu dan memilih sendiri.
  const [dipegang, setDipegang] = useState(null);
  const diminta = params.get('offering') || dipegang;
  const offering = diminta ? daftar.find((o) => o.offering_id === diminta) : daftar[0];
  if (offering && offering.offering_id !== dipegang) setDipegang(offering.offering_id);
  const pilih = (offeringId) => {
    const ke = `${RUTE_NILAI}?offering=${encodeURIComponent(offeringId)}`;
    if (pergiRef.current) pergiRef.current(ke);
    else navigate(ke, { replace: true });
  };
  const unduhPdf = () => {
    const meta = { mata_pelajaran: offering.mapel?.nama_mapel, kelas: offering.kelas?.nama_kelas };
    unduhan.unduh({
      kunci: kunciUnduhRekap(offering.offering_id, 'nilai'),
      asal: 'nilai',
      judul: `Rekap nilai ${offering.label}`,
      jalur: jalurUnduhRekap(offering.offering_id, 'nilai'),
      namaCadangan: bersihkanNamaBerkas(namaBerkasPdf(meta)),
    });
  };
  const galat = kueri.isError ? uraiGalatNilai(kueri.error) : null;

  const nama = NAMA_SEMESTER[String(semester.data?.semester ?? '').toLowerCase()];
  const sub = nama
    ? `Nilai tiap murid per kelas, semester ${[nama, semester.data.tahun_ajaran].filter(Boolean).join(' ')}`
    : 'Nilai tiap murid per kelas';
  // Galat unduh PDF tampil di bawah judul, dekat tombolnya.
  const kepala = ({ tempel = null, sesudahUnduh = null } = {}) => (
    <>
      <Kepala
        judul="Nilai"
        sub={[sub]}
        aksi={(
          <>
            <button type="button" className="btn-t" onClick={() => (pergiRef.current ?? navigate)(AKAR_GURU)}>Kembali</button>
            {tempel}
            {offering && (
              <button
                type="button" className="btn-s" disabled={unduhan.dikunci} title="PDF memuat semua nilai tersimpan di kelas ini"
                onClick={() => { unduhPdf(); sesudahUnduh?.(); }}
              >
                {unduhan.berjalan ? 'Mengunduh...' : 'Unduh PDF'}
              </button>
            )}
          </>
        )}
      />
      {offering && unduhan.galat && <div className="kx-er" role="alert">{unduhan.galat.pesan}</div>}
    </>
  );
  const pemilih = (
    <PilihKelas
      id="nl-kelas" label="Kelas dan mata pelajaran" nilai={offering?.offering_id ?? ''} onUbah={pilih}
      kelas={daftar.map((o) => ({ id: o.offering_id, teks: teksKelas(o) }))}
    />
  );

  let isi;
  if (!kueri.data && galat) {
    isi = galat.jenis === 'belum_ada'
      ? <div className="gp-note mute" role="status"><p>{galat.pesan}</p></div>
      : <GalatKp judul="Daftar kelas belum bisa dimuat" pesan={pesanLayar(galat)} onUlang={() => kueri.refetch()} />;
  } else if (!kueri.data) {
    isi = <Memuat tinggi={[44, 320]} />;
  } else if (offering) {
    return (
      <HalamanPenilaian judul="Nilai" keterangan="Nilai tiap murid per kelas" lebar>
        <div className="nlx">
          <KelasNilai
            key={offering.offering_id} api={api} userId={userId} offeringId={offering.offering_id} zona={zona} pergiRef={pergiRef}
            pemilih={pemilih} kepala={kepala}
          />
        </div>
      </HalamanPenilaian>
    );
  } else if (daftar.length === 0 && !diminta) {
    isi = <Kosong judul="Belum ada kelas" pesan="Belum ada kelas yang diampu pada semester berjalan." />;
  } else {
    const kosong = daftar.length === 0;
    isi = (
      <>
        {!kosong && <div className="nl-kls">{pemilih}</div>}
        <div className="gp-note strong" role="alert">
          <p>{`Kelas yang tadi dipilih tidak ada lagi di daftar. Isian yang belum disimpan untuk kelas itu tidak tersimpan.${kosong ? '' : ' Pilih kelas.'}`}</p>
        </div>
        {kosong && <Kosong judul="Belum ada kelas" pesan="Belum ada kelas yang diampu pada semester berjalan." />}
      </>
    );
  }

  return (
    <HalamanPenilaian judul="Nilai" keterangan="Nilai tiap murid per kelas" lebar>
      <div className="nlx">
        {kepala()}
        {isi}
      </div>
    </HalamanPenilaian>
  );
};

export default NilaiPage;
