// Cakupan TP portal Waka Kurikulum: sejauh mana TP tiap mapel kelas sudah dicakup jurnal pengampunya. Baca saja, tanpa
// peringkat atau penilaian guru. Permintaan tetap berapa pun jumlah baris: tiga daftar pemilih, satu per halaman daftar,
// satu untuk daftar TP mapel yang dipilih. Nama guru tidak pernah masuk URL atau penyimpanan peramban.
import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useSelector } from 'react-redux';
import { useQuery } from '@tanstack/react-query';
import axiosInstance from '../../../utils/axiosInstance.js';
import { fiturDinyatakanMati } from '../../../utils/sekolahSesi.js';
import useDebouncedValue from '../../../hooks/useDebouncedValue.js';
import { useArahkanBilaTerlarang } from '../../kepala-sekolah/usePenggunaKepsek.js';
import {
  OPSI_KUERI_LAPORAN_KALENDER, ambilDaftarSemester, ambilDaftarTingkat, kunciSemesterLaporan, kunciTingkatLaporan,
} from '../../agenda-akademik/apiLaporanKalender.js';
import { ambilKelasDropdown } from '../../admin-sekolah/opsiDropdown.js';
import HalamanWaka from '../tampilan/HalamanWaka.jsx';
import KepalaHalaman from '../tampilan/KepalaHalaman.jsx';
import PemilihSemesterWaka from '../tampilan/PemilihSemesterWaka.jsx';
import Ikon from '../tampilan/IkonWaka.jsx';
import KartuAngka from '../tampilan/KartuAngka.jsx';
import Saringan from '../tampilan/Saringan.jsx';
import { KolomCari } from '../tampilan/Alat.jsx';
import {
  KeadaanGagal, KeadaanKosong, KeadaanMuat, Rangka,
} from '../tampilan/Keadaan.jsx';
import { PER_HALAMAN, ambilCakupan, kunciCakupan, kunciKelas } from './apiCakupanTp.js';
import {
  OPSI_STATUS, PESAN_LAD_MATI, PESAN_TANPA_SEMESTER, angka, barisPengampu, offeringAdaTp, persen, urutkanKelas,
} from './aturanCakupanTp.js';
import DaftarMapel from './DaftarMapel.jsx';
import RincianMapel from './RincianMapel.jsx';
import DialogCaraMembaca from './DialogCaraMembaca.jsx';
import './cakupan.css';

export const JUDUL_CAKUPAN = 'Cakupan TP';
export const KETERANGAN_CAKUPAN = 'Tujuan pembelajaran yang sudah tercatat di jurnal guru pengampu';
const PERAN = 'waka-kurikulum';
const opsiStatus = OPSI_STATUS.map(([nilai, teks]) => ({ nilai, teks }));

const perluDiberitahu = (kueri) => kueri.isError && kueri.error?.info?.jenis !== 'akses_ditolak';
const namaTingkat = (nama) => (/^(tingkat|kelas)\b/i.test(nama) ? nama : `Tingkat ${nama}`);

const Peringatan = ({ teks, onUlang }) => (
  <div className="dant" role="alert">
    <span>{teks}</span>
    <button type="button" className="dabt lunak" onClick={onUlang}>Coba lagi</button>
  </div>
);
Peringatan.propTypes = { teks: PropTypes.string.isRequired, onUlang: PropTypes.func.isRequired };

/** `pertemuan_total` belum ada di server yang lebih lama: jumlahnya tidak disebut. */
const ketPertemuan = (ringkasan) => {
  if (!ringkasan) return 'belum tersedia';
  const n = ringkasan.pertemuan_total;
  return Number.isFinite(n) ? `dari ${angka(n)} pertemuan berjurnal` : 'pertemuan berjurnal';
};

/** `ringkasan` tidak ada = server belum mengirimnya: angkanya tidak diketahui, bukan nol. */
export const Ringkasan = ({ ringkasan, status, onSaring }) => {
  const tercatat = persen(ringkasan?.tp_tercatat, ringkasan?.tp_total);
  const saring = (nilai) => (ringkasan ? () => onSaring(nilai) : undefined);
  return (
    <div className="bm-kpi">
      <KartuAngka
        label="TP tercatat di jurnal"
        angka={tercatat === null ? null : `${tercatat}%`}
        keterangan={ringkasan ? `${angka(ringkasan.tp_tercatat)} dari ${angka(ringkasan.tp_total)} TP` : 'belum tersedia'}
      />
      <KartuAngka
        label="Jurnal tanpa TP"
        angka={angka(ringkasan?.jurnal_tanpa_tp)}
        keterangan={ketPertemuan(ringkasan)}
      />
      <KartuAngka
        label="Belum satu pun TP"
        angka={ringkasan?.belum_ada_tp_tercatat ?? null}
        keterangan={ringkasan ? 'mapel per kelas' : 'belum tersedia'}
        tekan={ringkasan ? status === 'belum_ada_tp_tercatat' : undefined}
        onLihat={saring('belum_ada_tp_tercatat')}
      />
      <KartuAngka
        label="Belum ada TP"
        angka={ringkasan?.belum_ada_daftar_tp ?? null}
        keterangan={ringkasan ? 'daftar TP belum disusun' : 'belum tersedia'}
        tekan={ringkasan ? status === 'belum_ada_daftar_tp' : undefined}
        onLihat={saring('belum_ada_daftar_tp')}
      />
    </div>
  );
};
Ringkasan.propTypes = { ringkasan: PropTypes.object, status: PropTypes.string.isRequired, onSaring: PropTypes.func.isRequired };

export const IsiCakupanTp = ({ userId }) => {
  const ladMati = useSelector((state) => fiturDinyatakanMati(state.user, 'lad'));
  // null = belum dipilih: server memakai semester aktif.
  const [dipilih, setDipilih] = useState(null);
  const [saring, setSaring] = useState(''); // '' | 't:<id tingkat>' | 'k:<id kelas>'
  const [cari, setCari] = useState('');
  const [status, setStatus] = useState('');
  const [halaman, setHalaman] = useState(0);
  const [pilih, setPilih] = useState({ kunci: null, buka: false });
  // null = belum ada jawaban; false = server belum mengenal pencarian, status, kelas, dan ringkasan.
  const [dukung, setDukung] = useState(null);
  const [cara, setCara] = useState(false);
  const kartu = useRef(null);
  const q = useDebouncedValue(cari.trim(), 400);

  const semester = useQuery({
    queryKey: kunciSemesterLaporan(userId, PERAN),
    queryFn: ({ signal }) => ambilDaftarSemester(axiosInstance, PERAN, signal),
    enabled: Boolean(userId),
    ...OPSI_KUERI_LAPORAN_KALENDER,
  });
  const tingkat = useQuery({
    queryKey: kunciTingkatLaporan(userId, PERAN),
    queryFn: ({ signal }) => ambilDaftarTingkat(axiosInstance, PERAN, signal),
    enabled: Boolean(userId),
    ...OPSI_KUERI_LAPORAN_KALENDER,
  });
  const kelas = useQuery({
    queryKey: kunciKelas(userId),
    queryFn: () => ambilKelasDropdown(axiosInstance),
    enabled: Boolean(userId && dukung),
    ...OPSI_KUERI_LAPORAN_KALENDER,
  });
  const pilihan = {
    semesterId: dipilih, saring, q, status, halaman,
  };
  const kueri = useQuery({
    queryKey: kunciCakupan(userId, pilihan),
    queryFn: ({ signal }) => ambilCakupan(axiosInstance, pilihan, signal),
    enabled: Boolean(userId),
    // Saat mencari atau pindah halaman, daftar lama tetap tampil; tidak pernah lintas akun, semester, atau kelas.
    placeholderData: (lama, kueriLama) => (
      kueriLama && kueriLama.queryKey[1] === userId && kueriLama.queryKey[3] === dipilih && kueriLama.queryKey[4] === saring
        ? lama : undefined),
    ...OPSI_KUERI_LAPORAN_KALENDER,
  });
  useArahkanBilaTerlarang(semester.error, tingkat.error, kueri.isError ? kueri.error : null);

  const galat = kueri.isError ? (kueri.error?.info ?? { pesan: kueri.error?.message, bisaCobaLagi: true }) : null;
  const data = galat ? null : kueri.data;
  if (data && dukung !== Boolean(data.meta.ringkasan)) setDukung(Boolean(data.meta.ringkasan));
  // Jumlah mapel kelas dapat menyusut di server: halaman dijepit ke halaman terakhir yang ada, lalu dimuat ulang.
  const total = kueri.isPlaceholderData || !data ? undefined : data.meta.total;
  if (total !== undefined && halaman > 0 && halaman * PER_HALAMAN >= total) {
    setHalaman(Math.max(0, Math.ceil(total / PER_HALAMAN) - 1));
  }

  const semesterTampil = data?.meta.semester ?? null;
  const baris = data ? urutkanKelas(barisPengampu(data.data), data.meta.total, PER_HALAMAN) : [];
  const terpilih = baris.find((b) => b.kunci === pilih.kunci) ?? baris[0];
  const disaring = Boolean(q || status || saring);

  // Di layar sempit rincian menggantikan daftar: fokus dipindah ke judulnya. Di layar lebar kartu digulir bila atasnya lewat.
  useEffect(() => {
    const el = kartu.current;
    if (!el || !pilih.kunci || typeof window === 'undefined') return;
    const sempit = window.matchMedia('(max-width:900px)').matches;
    if (sempit && pilih.buka) el.querySelector('h2')?.focus({ preventScroll: true });
    if ((sempit && pilih.buka) || el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: 'start' });
  }, [pilih]);

  const ubah = (atur) => () => {
    atur();
    setHalaman(0);
    setPilih({ kunci: null, buka: false });
  };
  const saringStatus = (nilai) => ubah(() => {
    setStatus(status === nilai ? '' : nilai);
    if (status !== nilai) setSaring('');
  })();
  const aturUlang = ubah(() => {
    setCari('');
    setStatus('');
    setSaring('');
  });

  const opsiKelas = [
    { nilai: '', teks: dukung === false ? 'Semua tingkat' : 'Semua kelas' },
    ...(tingkat.data ?? []).map((t) => ({ nilai: `t:${t.id}`, teks: namaTingkat(t.nama) })),
    ...(dukung ? (kelas.data ?? []).map((k) => ({ nilai: `k:${k.id}`, teks: k.nama_kelas })) : []),
  ];
  const pilihanSemester = (semester.data ?? []).map((s) => ({ id: s.id, label: s.label, is_aktif: s.aktif }));
  const idSemester = dipilih ?? semesterTampil?.id ?? pilihanSemester.find((s) => s.is_aktif)?.id ?? '';

  let isi;
  if (galat) {
    isi = <KeadaanGagal judul="Cakupan TP belum bisa dimuat" pesan={galat.pesan} onUlang={galat.bisaCobaLagi ? () => kueri.refetch() : undefined} />;
  } else if (!data && dukung === null) {
    isi = <KeadaanMuat teks="Memuat cakupan TP" baris={5} />;
  } else if (data && !semesterTampil) {
    isi = (
      <section className="kt" role="status">
        <KeadaanKosong ikon="info" judul={PESAN_TANPA_SEMESTER} />
      </section>
    );
  } else {
    const kosong = data && data.meta.total === 0;
    let badan;
    if (!data) {
      badan = (
        <div className="wskl cp-muat">
          <Rangka />
          <Rangka />
          <Rangka />
          <span className="vh" role="status">Memuat cakupan TP</span>
        </div>
      );
    } else if (kosong && disaring) {
      badan = (
        <KeadaanKosong ikon="cari" judul="Tidak ada yang cocok" teks="Coba kata lain atau atur ulang saringan.">
          <button type="button" className="dabt lunak" onClick={aturUlang}>Atur ulang saringan</button>
        </KeadaanKosong>
      );
    } else if (kosong) {
      badan = <KeadaanKosong ikon="info" judul="Belum ada mapel kelas dengan pengampu" teks="Cakupan TP muncul setelah penugasan mata pelajaran diisi." />;
    } else {
      badan = (
        <div className="cp-dua" aria-busy={kueri.isFetching || undefined}>
          <div className="cp-kiri" aria-label="Daftar mapel per kelas">
            <DaftarMapel
              baris={baris}
              terpilih={terpilih?.kunci}
              onPilih={(kunci) => setPilih({ kunci, buka: true })}
              total={data.meta.total}
              halaman={halaman}
              perHalaman={PER_HALAMAN}
              onHalaman={(baru) => { setHalaman(baru); setPilih({ kunci: null, buka: false }); }}
            />
          </div>
          <div className="cp-kanan" aria-live="polite">
            {terpilih && semesterTampil ? (
              <RincianMapel
                key={terpilih.kunci}
                baris={terpilih}
                userId={userId}
                semesterId={semesterTampil.id}
                onKembali={() => setPilih({ kunci: terpilih.kunci, buka: false })}
              />
            ) : <p className="wcat">Pilih mapel di daftar.</p>}
          </div>
        </div>
      );
    }
    isi = (
      <>
        <Ringkasan ringkasan={data?.meta.ringkasan} status={status} onSaring={saringStatus} />
        <section className={`kt cp-c${pilih.buka ? ' buka' : ''}`} ref={kartu}>
          <div className="cp-alat">
            {dukung !== false && (
              <KolomCari
                nilai={cari}
                onUbah={(v) => ubah(() => { setCari(v); setSaring(''); })()}
                petunjuk="Cari mapel, kelas, atau guru"
                label="Cari mapel, kelas, atau guru"
              />
            )}
            <div className="cp-sar">
              <Saringan id="cp-kelas" label={dukung === false ? 'Tingkat' : 'Kelas'} nilai={saring} opsi={opsiKelas} onPilih={(v) => ubah(() => setSaring(v))()} />
              {dukung !== false && (
                <Saringan id="cp-status" label="Status" nilai={status} opsi={opsiStatus} onPilih={(v) => ubah(() => setStatus(v))()} />
              )}
            </div>
          </div>
          {badan}
        </section>
      </>
    );
  }

  return (
    <>
      <KepalaHalaman judul={JUDUL_CAKUPAN} sub={[KETERANGAN_CAKUPAN]}>
        <div className="cp-kk">
          <button type="button" className="dabt polos cp-cara" onClick={() => setCara(true)}>
            <Ikon nama="info" />
            Cara membaca
          </button>
          <PemilihSemesterWaka options={pilihanSemester} value={idSemester} onChange={(id) => ubah(() => setDipilih(id))()} isLoading={semester.isPending} />
        </div>
      </KepalaHalaman>
      {perluDiberitahu(semester) && (
        <Peringatan teks="Daftar semester belum dapat dimuat. Angka memakai semester aktif." onUlang={() => semester.refetch()} />
      )}
      {perluDiberitahu(tingkat) && <Peringatan teks="Daftar tingkat belum dapat dimuat." onUlang={() => tingkat.refetch()} />}
      {perluDiberitahu(kelas) && <Peringatan teks="Daftar kelas belum dapat dimuat." onUlang={() => kelas.refetch()} />}
      {semesterTampil && !semesterTampil.is_aktif && (
        <div className="dant">
          <span>
            <Ikon nama="info" />
            Bukan semester aktif.
          </span>
        </div>
      )}
      {ladMati && data && !data.data.some(offeringAdaTp) && (
        <div className="dant">
          <span>
            <Ikon nama="info" />
            {PESAN_LAD_MATI}
          </span>
        </div>
      )}
      {isi}
      <DialogCaraMembaca buka={cara} onTutup={() => setCara(false)} />
    </>
  );
};

IsiCakupanTp.propTypes = { userId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]) };

const HalamanCakupanTp = () => {
  const userId = useSelector((state) => state.user?.userId) ?? null;
  return (
    <HalamanWaka judul={JUDUL_CAKUPAN} keterangan={KETERANGAN_CAKUPAN} kelas="wk-cakupan">
      {/* `key` akun: saringan, halaman, dan pilihan tidak terbawa saat akun berganti. */}
      <IsiCakupanTp key={userId} userId={userId} />
    </HalamanWaka>
  );
};

export default HalamanCakupanTp;
