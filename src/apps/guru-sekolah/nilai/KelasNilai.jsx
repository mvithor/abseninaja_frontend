// Satu kelas dan satu kategori: satu permintaan `GET /nilai/roster` (semua kolom dan murid sekaligus), lalu simpan per
// kolom. Dipasang ulang tiap pilihan berganti, sehingga isian tidak terbawa ke kelas lain.
import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useQuery } from '@tanstack/react-query';
import { GalatKp } from 'src/apps/kepala-sekolah/desain/Kartu';
import { RUTE_PENILAIAN, RUTE_PENILAIAN_ISI, RUTE_TUGAS } from 'src/theme/admin/rute';
import { rekamSesi } from 'src/utils/cacheSesi';
import { aksesHilang, uraiGalatNilai, ulangiMuat } from '../penilaian-bersama/galatPenilaian';
import { Kosong, Memuat } from '../penilaian-bersama/HalamanPenilaian';
import { pesanLayar } from '../penilaian/aturanSesi';
import { badanKolom, kolomDari, labelKategori } from './aturanMatriks';
import DialogTempel from './DialogTempel';
import SimpanNilai from './SimpanNilai';
import TabelNilai from './TabelNilai';
import useIsianMatriks from './useIsianMatriks';

const KelasNilai = ({ api, userId, offeringId, kategori, zona, pergiRef }) => {
  const kotorRef = useRef(false);
  const [tempel, setTempel] = useState(false);
  const kueri = useQuery({
    queryKey: ['guru-nilai-roster', userId, offeringId, kategori],
    queryFn: () => api.rosterNilai({ offering_id: offeringId, kategori }, { sesiMasihSama: rekamSesi() }),
    gcTime: 0,
    retry: ulangiMuat,
    refetchOnWindowFocus: () => !kotorRef.current,
    refetchOnReconnect: () => !kotorRef.current,
  });
  const galat = kueri.isError ? uraiGalatNilai(kueri.error) : null;
  const data = galat && aksesHilang(kueri.error) ? undefined : kueri.data;
  const meta = data?.meta;
  const kolom = kolomDari(meta, kategori);
  const isian = useIsianMatriks({
    kolom,
    baris: data?.data,
    versi: kueri.dataUpdatedAt,
    kirim: (kolomId, kiriman, konfig) => api.simpanKolomNilai(badanKolom(meta.write_target, kolomId, kiriman), konfig),
    muatUlang: () => kueri.refetch(),
    kotorRef,
    ingatTugas: meta?.write_target === 'tugas_mapel',
  });
  // Pilihan kelas dan kategori ada di halaman: pindahnya tetap lewat penahan isian milik tabel ini. Dilepas bersama
  // tabelnya, supaya tombol halaman tidak memanggil penahan yang sudah tidak terpasang.
  useEffect(() => {
    pergiRef.current = isian.tahan.pergi;
    return () => { pergiRef.current = null; };
  });
  const tugas = kategori === 'TUGAS_HARIAN';
  const semesterTerkunci = meta?.semester_terkunci === true;
  const buka = (k) => isian.tahan.pergi(`${RUTE_PENILAIAN_ISI}?${tugas ? 'tugas' : 'id'}=${encodeURIComponent(k.id)}`);

  if (!data) {
    if (!galat) return <Memuat tinggi={[44, 320]} />;
    return galat.jenis === 'belum_ada'
      ? <div className="gp-note mute" role="status"><p>{galat.pesan}</p></div>
      : <GalatKp judul="Tabel nilai belum bisa dimuat" pesan={pesanLayar(galat)} onUlang={() => kueri.refetch()} />;
  }

  if (kolom.length === 0 || data.data.length === 0) {
    return data.data.length === 0 && kolom.length > 0
      ? <Kosong judul="Belum ada murid" pesan="Daftar murid kelas ini kosong." />
      : (
        <Kosong judul={`Belum ada ${tugas ? 'tugas harian yang terbit' : `penilaian ${labelKategori(kategori)}`}`} pesan="Kolom muncul sesudah penilaiannya dibuat.">
          <button type="button" className="btn-s" onClick={() => isian.tahan.pergi(tugas ? RUTE_TUGAS : `${RUTE_PENILAIAN}?tab=langsung&jenis=${kategori}`)}>
            {tugas ? 'Buka menu Tugas' : 'Buka menu Penilaian'}
          </button>
        </Kosong>
      );
  }

  return (
    <section className="kt gr-card">
      {semesterTerkunci && <div className="gp-note mute" role="status"><p>Semester ini sudah dikunci, nilai hanya bisa dibaca.</p></div>}
      {galat && <div className="kx-er" role="alert">{`Tabel belum bisa dimuat ulang. ${pesanLayar(galat)}`}</div>}
      {!semesterTerkunci && (
        <button type="button" className="btn-t pn-buka" disabled={Boolean(isian.mengirim)} onClick={() => setTempel(true)}>Tempel dari Excel</button>
      )}
      <TabelNilai kolom={kolom} baris={data.data} isian={isian} zona={zona} semesterTerkunci={semesterTerkunci} onBuka={buka} />
      <SimpanNilai isian={isian} />
      {tempel && (
        <DialogTempel
          kolom={kolom} baris={data.data} sekarang={isian.sel} onTutup={() => setTempel(false)}
          onTerapkan={(isi) => {
            isi.forEach((s) => isian.ubah(s.kolomId, s.muridId, String(s.baru)));
            setTempel(false);
          }}
        />
      )}
    </section>
  );
};

KelasNilai.propTypes = {
  api: PropTypes.object.isRequired,
  userId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  offeringId: PropTypes.string.isRequired,
  kategori: PropTypes.string.isRequired,
  zona: PropTypes.string,
  pergiRef: PropTypes.shape({ current: PropTypes.func }).isRequired,
};

export default KelasNilai;
