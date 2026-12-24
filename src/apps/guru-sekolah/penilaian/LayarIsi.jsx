// Isi layar nilai satu tugas atau satu sesi. Satu permintaan daftar murid (nilai, komentar, dan jawaban ikut di
// dalamnya); tidak ada permintaan per murid. Daftar, simpan dengan `sebelumnya`, dan bentrok memakai fondasi bersama.
import { useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useQuery } from '@tanstack/react-query';
import { GalatKp } from 'src/apps/kepala-sekolah/desain/Kartu';
import { rekamSesi } from 'src/utils/cacheSesi';
import DaftarNilaiMurid from '../penilaian-bersama/DaftarNilaiMurid';
import { aksesHilang, uraiGalatNilai, ulangiMuat } from '../penilaian-bersama/galatPenilaian';
import { Kepala, Memuat } from '../penilaian-bersama/HalamanPenilaian';
import useIsianNilai from '../penilaian-bersama/useIsianNilai';
import {
  adaJawaban, alasanBacaSaja, belumAdaNilai, LABEL_JENIS, LABEL_KATEGORI_TUGAS, muridSesi, muridTugas, pesanLayar,
  statusKumpul, tanggalTampil,
} from './aturanSesi';
import JawabanMurid from './JawabanMurid';

const INGAT_PERTAMA = 'Nilai langsung terlihat oleh murid dan wali. Sesudah nilai pertama tersimpan, tenggat, judul, dan nilai maksimal tugas tidak bisa diubah.';

/** Muatan daftar murid. Tidak disimpan sesudah layar ditinggalkan; muat ulang saat tab aktif lagi ditahan selama ada isian. */
const useRoster = (kunci, ambil) => {
  const kotorRef = useRef(false);
  const kueri = useQuery({
    queryKey: kunci,
    queryFn: () => ambil({ sesiMasihSama: rekamSesi() }),
    gcTime: 0,
    retry: ulangiMuat,
    refetchOnWindowFocus: () => !kotorRef.current,
    refetchOnReconnect: () => !kotorRef.current,
  });
  return { kueri, kotorRef };
};

const Bingkai = ({ kueri, onKembali, children }) => {
  const galat = kueri.isError ? uraiGalatNilai(kueri.error) : null;
  if (galat && (aksesHilang(kueri.error) || !kueri.data)) {
    return (
      <>
        <Kepala judul="Isi nilai" aksi={<button type="button" className="btn-s" onClick={onKembali}>Kembali</button>} />
        {galat.jenis === 'belum_ada'
          ? <div className="gp-note mute" role="status"><p>{galat.pesan}</p></div>
          : <GalatKp judul="Daftar nilai belum bisa dimuat" pesan={pesanLayar(galat)} onUlang={() => kueri.refetch()} />}
      </>
    );
  }
  if (!kueri.data) return <Memuat tinggi={[40, 320]} />;
  return (
    <>
      {galat && <div className="kx-er" role="alert">{`Daftar belum bisa dimuat ulang. ${pesanLayar(galat)}`}</div>}
      {children(kueri.data)}
    </>
  );
};

Bingkai.propTypes = { kueri: PropTypes.object.isRequired, onKembali: PropTypes.func.isRequired, children: PropTypes.func.isRequired };

const FormTugas = ({ api, tugasId, data, versi, muatUlang, kotorRef, zona, onKembali, pesan = '' }) => {
  const [lihat, setLihat] = useState(null);
  const { tugas, roster } = data.data;
  const terkunci = data.meta?.semester_terkunci === true;
  const maks = tugas.maks ?? tugas.max_score ?? 100;
  const bacaSaja = terkunci || tugas.bisa_diisi === false || (Boolean(tugas.status) && tugas.status !== 'PUBLISHED');
  const isian = useIsianNilai({
    murid: muridTugas(roster),
    versi,
    maks,
    bidang: { angka: 'score', catatan: 'feedback' },
    kirim: (kiriman, konfig) => api.simpanNilaiTugas({ tugas_id: tugasId, ...kiriman }, konfig),
    muatUlang,
    kotorRef,
    ingatPertama: belumAdaNilai(roster) ? INGAT_PERTAMA : '',
  });
  const sudah = roster.filter((r) => r.submitted_at).length;
  // Murid bisa hilang dari daftar sesudah dimuat ulang: dialognya ikut tertutup.
  const dilihat = lihat && isian.murid.find((m) => m.id === lihat);

  return (
    <>
      <Kepala
        judul={tugas.judul}
        sub={[
          [tugas.kelas, tugas.mata_pelajaran].filter(Boolean).join(' · '),
          LABEL_KATEGORI_TUGAS[tugas.kategori_tugas] ? `Tugas ${LABEL_KATEGORI_TUGAS[tugas.kategori_tugas]}` : 'Tugas',
          tugas.due_at ? `Tenggat ${tanggalTampil(tugas.due_at, zona)}` : '',
          `${sudah} dari ${roster.length} mengumpulkan`,
        ].filter(Boolean)}
        aksi={<button type="button" className="btn-s" onClick={() => isian.tahan.pergi(onKembali)}>Kembali</button>}
      />
      {pesan && <div className="gp-note" role="status"><p>{pesan}</p></div>}
      <section className="kt gr-card">
        <DaftarNilaiMurid
          isian={isian} kkm={tugas.kkm ?? null} bacaSaja={bacaSaja} labelAngka="Nilai"
          alasanBacaSaja={alasanBacaSaja({ terkunci, status: tugas.status, bisaDiisi: tugas.bisa_diisi })}
          renderInfo={(m) => (
            <>
              <small>{statusKumpul(m, zona)}</small>
              {adaJawaban(m) && (
                <button type="button" className="bt" aria-label={`Lihat jawaban ${m.nama}`} onClick={() => setLihat(m.id)}>Lihat jawaban</button>
              )}
            </>
          )}
        />
      </section>
      {dilihat && <JawabanMurid murid={dilihat} zona={zona} onTutup={() => setLihat(null)} />}
    </>
  );
};

FormTugas.propTypes = {
  api: PropTypes.object.isRequired, tugasId: PropTypes.string.isRequired, data: PropTypes.object.isRequired, versi: PropTypes.number,
  muatUlang: PropTypes.func.isRequired, kotorRef: PropTypes.object.isRequired, zona: PropTypes.string,
  onKembali: PropTypes.string.isRequired, pesan: PropTypes.string,
};

const FormNilaiSesi = ({ api, penilaianId, data, versi, muatUlang, kotorRef, zona, onKembali, pesan = '' }) => {
  const meta = data.meta ?? {};
  const terkunci = meta.semester_terkunci === true;
  const bacaSaja = terkunci || meta.bisa_diisi === false;
  const isian = useIsianNilai({
    murid: muridSesi(data.data),
    versi,
    maks: meta.maks ?? 100,
    bidang: { angka: 'nilai', catatan: 'catatan' },
    kirim: (kiriman, konfig) => api.simpanNilaiPenilaian({ penilaian_id: penilaianId, ...kiriman }, konfig),
    muatUlang,
    kotorRef,
  });

  return (
    <>
      <Kepala
        judul={meta.judul ?? 'Isi nilai'}
        sub={[
          [meta.kelas, meta.mata_pelajaran].filter(Boolean).join(' · '),
          LABEL_JENIS[meta.jenis] ?? '',
          tanggalTampil(meta.tanggal, zona),
        ].filter(Boolean)}
        aksi={<button type="button" className="btn-s" onClick={() => isian.tahan.pergi(onKembali)}>Kembali</button>}
      />
      {pesan && <div className="gp-note" role="status"><p>{pesan}</p></div>}
      <section className="kt gr-card">
        <DaftarNilaiMurid
          isian={isian} kkm={meta.kkm ?? null} bacaSaja={bacaSaja}
          alasanBacaSaja={alasanBacaSaja({ terkunci, bisaDiisi: meta.bisa_diisi })}
        />
      </section>
    </>
  );
};

FormNilaiSesi.propTypes = {
  api: PropTypes.object.isRequired, penilaianId: PropTypes.string.isRequired, data: PropTypes.object.isRequired, versi: PropTypes.number,
  muatUlang: PropTypes.func.isRequired, kotorRef: PropTypes.object.isRequired, zona: PropTypes.string,
  onKembali: PropTypes.string.isRequired, pesan: PropTypes.string,
};

export const IsiTugas = ({ api, userId, tugasId, zona, onKembali, pergi, pesan }) => {
  const { kueri, kotorRef } = useRoster(['guru-penilaian-roster-tugas', userId, tugasId], (k) => api.rosterPengumpulan(tugasId, k));
  return (
    <Bingkai kueri={kueri} onKembali={pergi}>
      {(data) => (
        <FormTugas
          api={api} tugasId={tugasId} data={data} versi={kueri.dataUpdatedAt} muatUlang={() => kueri.refetch()}
          kotorRef={kotorRef} zona={zona} onKembali={onKembali} pesan={pesan}
        />
      )}
    </Bingkai>
  );
};

export const IsiSesi = ({ api, userId, penilaianId, zona, onKembali, pergi, pesan }) => {
  const { kueri, kotorRef } = useRoster(['guru-penilaian-roster-sesi', userId, penilaianId], (k) => api.rosterPenilaian(penilaianId, k));
  return (
    <Bingkai kueri={kueri} onKembali={pergi}>
      {(data) => (
        <FormNilaiSesi
          api={api} penilaianId={penilaianId} data={data} versi={kueri.dataUpdatedAt} muatUlang={() => kueri.refetch()}
          kotorRef={kotorRef} zona={zona} onKembali={onKembali} pesan={pesan}
        />
      )}
    </Bingkai>
  );
};

const PROP_LAYAR = {
  api: PropTypes.object.isRequired,
  userId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  zona: PropTypes.string,
  /** Alamat daftar asal; `pergi` membukanya saat tidak ada isian. */
  onKembali: PropTypes.string.isRequired,
  pergi: PropTypes.func.isRequired,
  pesan: PropTypes.string,
};
IsiTugas.propTypes = { ...PROP_LAYAR, tugasId: PropTypes.string.isRequired };
IsiSesi.propTypes = { ...PROP_LAYAR, penilaianId: PropTypes.string.isRequired };
