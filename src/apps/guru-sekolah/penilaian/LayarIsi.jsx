// Isi layar nilai satu tugas atau satu sesi. Satu permintaan daftar murid (nilai, komentar, dan jawaban ikut di
// dalamnya); tidak ada permintaan per murid. Daftar, simpan dengan `sebelumnya`, dan bentrok memakai fondasi bersama.
import { useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { GalatKp } from 'src/apps/kepala-sekolah/desain/Kartu';
import { rekamSesi } from 'src/utils/cacheSesi';
import { hariIniSekolah } from 'src/utils/waktuSekolah';
import DaftarNilaiMurid from '../penilaian-bersama/DaftarNilaiMurid';
import { aksesHilang, uraiGalatNilai, ulangiMuat } from '../penilaian-bersama/galatPenilaian';
import { Kepala, Memuat } from '../penilaian-bersama/HalamanPenilaian';
import { asalBatas, batasBerlaku } from '../desain/batasKktp';
import useIsianNilai from '../penilaian-bersama/useIsianNilai';
import { asalIsi, asalLembar, tanggalPendek } from './aturanDaftar';
import {
  adaJawaban, alasanBacaSaja, belumAdaNilai, bisaHapus, LABEL_KATEGORI_TUGAS, LABEL_TAMPIL, muridSesi, muridTugas,
  pesanLayar, tanggalTampil, waktuKumpul,
} from './aturanSesi';
import { TombolKembali } from './Bagian';
import { DialogHapusSesi, DialogUbahSesi } from './DialogSesi';
import JawabanMurid from './JawabanMurid';

const INGAT_PERTAMA = 'Nilai langsung terlihat oleh murid dan wali. Sesudah nilai pertama tersimpan, batas pengumpulan, judul, dan nilai maksimal tugas tidak bisa diubah.';
const teksKktp = (x) => {
  const batas = batasBerlaku(x);
  return asalBatas(x) || (batas === null ? '' : `KKTP ${batas}`);
};
const gabung = (bagian) => bagian.filter(Boolean).join(' · ');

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

/**
 * Tombol kembali lembar: ke halaman asal di riwayat (Penilaian, Nilai, atau Tugas); dibuka langsung, ke daftarnya.
 * Kembali lewat riwayat saat ada isian ditahan oleh penjaga `useTahanPergi` (jalan yang sama dengan tombol peramban).
 */
const useAsal = (pergi) => {
  const [dari] = useState(() => asalLembar(globalThis.window));
  return { label: dari ?? 'Penilaian', kembali: (daftar, tahan) => {
    if (dari) pergi(-1);
    else if (tahan) tahan.pergi(daftar);
    else pergi(daftar);
  } };
};

const Bingkai = ({ kueri, label, onKembali, children }) => {
  const galat = kueri.isError ? uraiGalatNilai(kueri.error) : null;
  if (galat && (aksesHilang(kueri.error) || !kueri.data)) {
    return (
      <div className="pnl-layar">
        <TombolKembali label={label} onClick={onKembali} />
        <Kepala judul="Isi nilai" />
        {galat.jenis === 'belum_ada'
          ? <div className="gp-note mute" role="status"><p>{galat.pesan}</p></div>
          : <GalatKp judul="Daftar nilai belum bisa dimuat" pesan={pesanLayar(galat)} onUlang={() => kueri.refetch()} />}
      </div>
    );
  }
  if (!kueri.data) return <Memuat tinggi={[40, 84, 320]} />;
  return (
    <div className="pnl-layar">
      {galat && <div className="kx-er" role="alert">{`Daftar belum bisa dimuat ulang. ${pesanLayar(galat)}`}</div>}
      {children(kueri.data)}
    </div>
  );
};

Bingkai.propTypes = {
  kueri: PropTypes.object.isRequired, label: PropTypes.string.isRequired, onKembali: PropTypes.func.isRequired, children: PropTypes.func.isRequired,
};

const FormTugas = ({ api, tugasId, data, versi, muatUlang, kotorRef, zona, asal, pesan = '' }) => {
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
  const kategori = LABEL_KATEGORI_TUGAS[tugas.kategori_tugas];

  return (
    <>
      <TombolKembali label={asal.label} onClick={() => asal.kembali(asalIsi({ tugas: tugasId }), isian.tahan)} />
      <Kepala
        judul={tugas.judul}
        sub={[gabung([
          tugas.kelas,
          tugas.mata_pelajaran,
          kategori ? `Tugas ${kategori.length > 3 ? kategori.toLowerCase() : kategori}` : 'Tugas',
          tugas.due_at ? `batas ${tanggalPendek(tugas.due_at, zona)}` : '',
          teksKktp(tugas),
        ])]}
      />
      {pesan && <div className="gp-note" role="status"><p>{pesan}</p></div>}
      <DaftarNilaiMurid
        isian={isian} kkm={batasBerlaku(tugas)} bacaSaja={bacaSaja}
        alasanBacaSaja={alasanBacaSaja({ terkunci, status: tugas.status, bisaDiisi: tugas.bisa_diisi })}
        pengumpulan={{
          jumlah: `${sudah} dari ${roster.length}`,
          waktu: (m) => waktuKumpul(m, zona),
          ada: adaJawaban,
          isi: (m) => <JawabanMurid murid={m} />,
        }}
      />
    </>
  );
};

FormTugas.propTypes = {
  api: PropTypes.object.isRequired, tugasId: PropTypes.string.isRequired, data: PropTypes.object.isRequired, versi: PropTypes.number,
  muatUlang: PropTypes.func.isRequired, kotorRef: PropTypes.object.isRequired, zona: PropTypes.string,
  asal: PropTypes.shape({ label: PropTypes.string, kembali: PropTypes.func }).isRequired, pesan: PropTypes.string,
};

const FormNilaiSesi = ({ api, userId, penilaianId, data, versi, muatUlang, kotorRef, zona, asal, pergi, pesan = '' }) => {
  const meta = data.meta ?? {};
  const klien = useQueryClient();
  const [dialog, setDialog] = useState('');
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
  const daftar = asalIsi({ jenis: meta.jenis });
  const sesi = { penilaian_id: penilaianId, judul: meta.judul, tanggal: meta.tanggal, metrics: { sudah_dinilai: meta.sudah_dinilai } };
  const buangDaftar = () => klien.removeQueries({ queryKey: ['guru-penilaian-sesi', userId] });

  return (
    <>
      <TombolKembali label={asal.label} onClick={() => asal.kembali(daftar, isian.tahan)} />
      <Kepala
        judul={meta.judul ?? 'Isi nilai'}
        sub={[gabung([meta.kelas, meta.mata_pelajaran, LABEL_TAMPIL[meta.jenis], tanggalTampil(meta.tanggal, zona), teksKktp(meta)])]}
        aksi={bacaSaja ? null : (
          <>
            <button type="button" className="btn-s" onClick={() => setDialog('ubah')}>Ubah</button>
            {bisaHapus(sesi) && <button type="button" className="btn-t" onClick={() => setDialog('hapus')}>Hapus</button>}
          </>
        )}
      />
      {pesan && <div className="gp-note" role="status"><p>{pesan}</p></div>}
      <DaftarNilaiMurid
        isian={isian} kkm={batasBerlaku(meta)} bacaSaja={bacaSaja}
        alasanBacaSaja={alasanBacaSaja({ terkunci, bisaDiisi: meta.bisa_diisi })}
      />
      {dialog === 'ubah' && (
        <DialogUbahSesi
          api={api} sesi={sesi} hariIni={hariIniSekolah(zona)} onTutup={() => setDialog('')}
          onSelesai={() => { setDialog(''); buangDaftar(); muatUlang(); }}
        />
      )}
      {dialog === 'hapus' && (
        <DialogHapusSesi
          api={api} sesi={sesi} onTutup={() => setDialog('')}
          onSelesai={() => { buangDaftar(); pergi(daftar); }}
        />
      )}
    </>
  );
};

FormNilaiSesi.propTypes = {
  api: PropTypes.object.isRequired, userId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  penilaianId: PropTypes.string.isRequired, data: PropTypes.object.isRequired, versi: PropTypes.number,
  muatUlang: PropTypes.func.isRequired, kotorRef: PropTypes.object.isRequired, zona: PropTypes.string,
  asal: PropTypes.shape({ label: PropTypes.string, kembali: PropTypes.func }).isRequired,
  pergi: PropTypes.func.isRequired, pesan: PropTypes.string,
};

export const IsiTugas = ({ api, userId, tugasId, zona, pergi, pesan }) => {
  const { kueri, kotorRef } = useRoster(['guru-penilaian-roster-tugas', userId, tugasId], (k) => api.rosterPengumpulan(tugasId, k));
  const asal = useAsal(pergi);
  return (
    <Bingkai kueri={kueri} label={asal.label} onKembali={() => asal.kembali(asalIsi({ tugas: tugasId }))}>
      {(data) => (
        <FormTugas
          api={api} tugasId={tugasId} data={data} versi={kueri.dataUpdatedAt} muatUlang={() => kueri.refetch()}
          kotorRef={kotorRef} zona={zona} asal={asal} pesan={pesan}
        />
      )}
    </Bingkai>
  );
};

export const IsiSesi = ({ api, userId, penilaianId, zona, pergi, pesan }) => {
  const { kueri, kotorRef } = useRoster(['guru-penilaian-roster-sesi', userId, penilaianId], (k) => api.rosterPenilaian(penilaianId, k));
  const asal = useAsal(pergi);
  return (
    <Bingkai kueri={kueri} label={asal.label} onKembali={() => asal.kembali(asalIsi({}))}>
      {(data) => (
        <FormNilaiSesi
          api={api} userId={userId} penilaianId={penilaianId} data={data} versi={kueri.dataUpdatedAt} muatUlang={() => kueri.refetch()}
          kotorRef={kotorRef} zona={zona} asal={asal} pergi={pergi} pesan={pesan}
        />
      )}
    </Bingkai>
  );
};

const PROP_LAYAR = {
  api: PropTypes.object.isRequired,
  userId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  zona: PropTypes.string,
  /** `navigate` milik halaman: alamat daftar, atau -1 untuk kembali di riwayat. */
  pergi: PropTypes.func.isRequired,
  pesan: PropTypes.string,
};
IsiTugas.propTypes = { ...PROP_LAYAR, tugasId: PropTypes.string.isRequired };
IsiSesi.propTypes = { ...PROP_LAYAR, penilaianId: PropTypes.string.isRequired };
