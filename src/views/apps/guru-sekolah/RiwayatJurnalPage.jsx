// Riwayat jurnal mengajar guru, semester berjalan (operasional.MD backend 71.7): daftar berpaginasi; satu entri dibuka di
// layar Isi absensi untuk mengubah absensi (tanggal jurnal itu) dan jurnal. Server tanpa rute ini diberi keterangan.
import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import HalamanKepsek from 'src/apps/kepala-sekolah/desain/HalamanKepsek';
import 'src/apps/kepala-sekolah/desain/kx.css';
import 'src/apps/kepala-sekolah/desain/kx2.css';
import 'src/apps/kepala-sekolah/desain/pg.css';
import 'src/apps/kepala-sekolah/desain/ph.css';
import 'src/apps/guru-sekolah/desain/guru.css';
import 'src/apps/guru-sekolah/isi-absensi/isiAbsensi.css';
import { GalatKp } from 'src/apps/kepala-sekolah/desain/Kartu';
import KartuGuru from 'src/apps/guru-sekolah/desain/KartuGuru';
import TagGuru from 'src/apps/guru-sekolah/desain/TagGuru';
import { buatApiIsi } from 'src/apps/guru-sekolah/isi-absensi/apiIsi';
import { uraiGalat } from 'src/apps/guru-sekolah/isi-absensi/galatIsi';
import { OPSI_DATA_SESI } from 'src/apps/guru-sekolah/isi-absensi/useAbsensiSesi';
import { gabungButir, jamMenit } from 'src/apps/guru-sekolah/isi-absensi/aturanRiwayat';
import { titikJam } from 'src/apps/guru-sekolah/dasbor/presensiDasbor';
import { tanggalPanjang } from 'src/apps/guru-sekolah/dasbor/ringkasDasbor';
import { hariIniDiZona } from 'src/apps/agenda-akademik/aturanAgenda';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import axiosInstance from 'src/utils/axiosInstance';
import { rekamSesi } from 'src/utils/cacheSesi';
import { AKAR_GURU } from 'src/theme/admin/rute';

const BELUM_ADA = 'Riwayat jurnal belum tersedia di server ini. Lihat dan ubah lewat aplikasi ponsel.';

const RiwayatJurnalPage = () => {
  const userId = useSelector((state) => state.user.userId);
  const zona = useSchoolTimezone();
  const hariIni = hariIniDiZona(zona);
  const navigate = useNavigate();
  const api = useMemo(() => buatApiIsi(axiosInstance), []);
  const klien = useQueryClient();
  const kunci = ['guru-riwayat-jurnal', userId];
  const riwayat = useInfiniteQuery({
    queryKey: kunci,
    queryFn: ({ pageParam, signal }) => api.riwayat(pageParam, { sesiMasihSama: rekamSesi() }).catch((galatMuat) => {
      // Akses dicabut: daftar yang sudah dimuat dibuang, bukan hanya disembunyikan. Jawaban permintaan yang sudah
      // dibatalkan diabaikan: menulis cache darinya menghapus galat yang sedang tampil beserta "Coba lagi".
      if (!signal.aborted && uraiGalat(galatMuat).jenis === 'akses') klien.setQueryData(kunci, (lama) => lama && { pages: [], pageParams: [] });
      throw galatMuat;
    }),
    // Daftar tidak disimpan sesudah layar ditinggalkan: hak baca dapat sudah berubah saat dibuka lagi.
    gcTime: 0,
    initialPageParam: null,
    getNextPageParam: (halaman) => (halaman?.meta?.has_more ? halaman.meta.next_cursor : undefined),
    retry: OPSI_DATA_SESI.retry,
    refetchOnMount: 'always',
  });
  const galat = riwayat.isError ? uraiGalat(riwayat.error) : null;
  const baris = riwayat.data?.pages.length && galat?.jenis !== 'akses' ? gabungButir(riwayat.data.pages) : null;
  const buka = (butir) => navigate(`${AKAR_GURU}/isi-absensi?jurnal=${butir.jurnal_ids.map(encodeURIComponent).join(',')}`);

  let isi;
  if (!baris && galat?.jenis === 'belum_ada') {
    isi = <div className="gp-note mute" role="status"><p>{BELUM_ADA}</p></div>;
  } else if (!baris && galat) {
    isi = <GalatKp judul="Riwayat jurnal belum bisa dimuat" pesan={galat.pesan} onUlang={() => riwayat.refetch()} />;
  } else if (!baris) {
    isi = (
      <div className="gr-sk" aria-busy="true">
        <span className="sk" style={{ height: 72, borderRadius: 12 }} />
        <span className="sk" style={{ height: 72, borderRadius: 12 }} />
      </div>
    );
  } else if (baris.length === 0 && !riwayat.hasNextPage) {
    isi = <section className="kt gr-card"><div className="kx-ok"><b>Belum ada jurnal</b><span>Jurnal semester berjalan tampil di sini.</span></div></section>;
  } else {
    isi = (
      <KartuGuru id="gr-riw" ikon="book" judul="Jurnal tersimpan" sub="Semester berjalan, dari yang terbaru">
        <ul className="gr-jd">
          {baris.map((b) => (
            <li key={b.jurnal_ids.join(',')}>
              <span className="tm"><b>{titikJam(jamMenit(b.jam_mulai)) ?? '-'}</b><small>{`sampai ${titikJam(jamMenit(b.jam_selesai)) ?? '-'}`}</small></span>
              <span className="nm">
                <b>{`${b.mapel || '-'} · ${b.kelas || '-'}`}</b>
                <small>{tanggalPanjang(b.tanggal)}</small>
                <small>{b.materi || '-'}</small>
              </span>
              <span className="rt">
                {b.tanggal === hariIni && <TagGuru teks="Hari ini" />}
                <button type="button" className="bt" aria-label={`Buka jurnal ${b.mapel} ${b.kelas}, ${tanggalPanjang(b.tanggal)}`} onClick={() => buka(b)}>Buka</button>
              </span>
            </li>
          ))}
        </ul>
        {galat && <div className="kx-er" role="alert">{`Riwayat belum bisa dimuat lagi. ${galat.pesan}`}</div>}
        {riwayat.hasNextPage && (
          <div className="ia-alat">
            <button type="button" className="btn-s" disabled={riwayat.isFetchingNextPage} onClick={() => riwayat.fetchNextPage()}>
              {riwayat.isFetchingNextPage ? 'Memuat...' : 'Muat lebih banyak'}
            </button>
          </div>
        )}
      </KartuGuru>
    );
  }

  return (
    <HalamanKepsek judul="Riwayat jurnal" keterangan="Jurnal mengajar yang tersimpan">
      <div className="ct kx ia">
        <div className="kepala">
          <div><h1 className="ju">Riwayat jurnal</h1></div>
          <button type="button" className="btn-s" onClick={() => navigate(AKAR_GURU)}>Kembali</button>
        </div>
        {isi}
      </div>
    </HalamanKepsek>
  );
};

export default RiwayatJurnalPage;
