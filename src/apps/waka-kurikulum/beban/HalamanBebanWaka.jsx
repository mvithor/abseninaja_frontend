// Beban Mengajar portal Waka dan Admin Sekolah: empat kartu ringkasan, tab Daftar guru dan Belum beres, dialog Atur
// pengampu dan Atur jadwal. Keputusan pemilik 24 Des: satu tampilan untuk keduanya. Bedanya: Admin mendapat tautan ke
// halaman Guru mata pelajaran dan Jadwal pelajaran, dan menulisnya tidak bergantung pada `waka-akses-v1`.
import { useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import axiosInstance from '../../../utils/axiosInstance.js';
import SemesterKosong from '../../../components/semester-kosong/SemesterKosong.jsx';
import { susunPilihanSemester } from '../../agenda-akademik/aturanLaporanKalender.js';
import {
  OPSI_KUERI_BEBAN, PENJELASAN_JP, PERAN_BEBAN, PESAN_GAGAL, ambilBeban, kunciBeban,
} from '../../beban-mengajar/apiBebanMengajar.js';
import { useArahkanBilaTerlarang } from '../../kepala-sekolah/usePenggunaKepsek.js';
import { useToast } from '../../admin-sekolah/dasbor/umum/konteksToast.js';
import HalamanWaka from '../tampilan/HalamanWaka.jsx';
import KepalaHalaman from '../tampilan/KepalaHalaman.jsx';
import PemilihSemesterWaka from '../tampilan/PemilihSemesterWaka.jsx';
import Ikon from '../tampilan/IkonWaka.jsx';
import { KeadaanGagal, KeadaanKosong, KeadaanMuat } from '../tampilan/Keadaan.jsx';
import KartuAngka from '../tampilan/KartuAngka.jsx';
import useAksesWaka from '../akses/useAksesWaka.js';
import { semesterBerikutnya } from '../akses/semesterSusun.js';
import { OPSI_KUERI_DIALOG, ambilSemesterMentah, kunciSemesterWaka } from './apiBeban.js';
import { PESAN_TANPA_RIWAYAT } from './aturanBeban.js';
import BelumBeres from './BelumBeres.jsx';
import DialogJadwal from './DialogJadwal.jsx';
import DialogPengampu from './DialogPengampu.jsx';
import TabelGuru from './TabelGuru.jsx';
import './beban.css';

export const JUDUL_BEBAN = 'Beban Mengajar';
export const KETERANGAN_BEBAN = 'Jam pelajaran per minggu tiap guru dalam satu semester';
const PERAN_WAKA = 'waka-kurikulum';
const PERAN_ADMIN = 'admin-sekolah';
const JUDUL_ADMIN = 'Beban mengajar';
const TAUTAN_ADMIN = Object.freeze([
  { label: 'Guru mata pelajaran', ke: '/dashboard/admin-sekolah/guru-mapel' },
  { label: 'Jadwal pelajaran', ke: '/dashboard/admin-sekolah/jadwal-mapel' },
]);

const ket = (n, ada, tiada) => {
  if (n === null) return '';
  return n ? ada : tiada;
};

export const IsiBeban = ({
  data, userId, boleh, semesterSusun, admin = false,
}) => {
  const toast = useToast();
  const [tab, setTab] = useState('guru');
  const [atur, setAtur] = useState(null); // { jenis: 'pengampu' | 'jadwal', target }
  const kartu = useRef(null);
  const { ringkasan, guru, tanpaPengampu, tanpaJadwal } = data;
  const lihat = () => {
    setTab('beres');
    kartu.current?.scrollIntoView({ block: 'nearest' });
  };
  const selesai = (judul, teks) => {
    setAtur(null);
    setTab('beres');
    toast({ judul, teks });
  };
  const tabs = [['guru', 'Daftar guru', guru.length], ['beres', 'Belum beres', tanpaPengampu.length + tanpaJadwal.length]];

  return (
    <>
      <div className="bm-kpi">
        <KartuAngka
          label="Guru"
          angka={ringkasan.jumlahGuru}
          keterangan={ket(ringkasan.guruTanpaJam, `${ringkasan.guruTanpaJam} guru tanpa jam pelajaran`, 'Semua punya jam pelajaran')}
        />
        <KartuAngka label="Total JP per minggu" angka={ringkasan.totalJp} keterangan="Dari jadwal pelajaran" info={PENJELASAN_JP} />
        <KartuAngka
          label="Tanpa pengampu"
          angka={ringkasan.tanpaPengampu}
          keterangan={ket(ringkasan.tanpaPengampu, 'mapel per kelas', 'Semua mapel punya pengampu')}
          onLihat={lihat}
        />
        <KartuAngka
          label="Tanpa jadwal"
          angka={ringkasan.tanpaJadwal}
          keterangan={ket(ringkasan.tanpaJadwal, 'mapel per kelas dan guru', 'Semua sudah dijadwalkan')}
          onLihat={lihat}
        />
      </div>
      <section className="kt bm-a" ref={kartu}>
        <div className="bm-tabs" role="tablist" aria-label="Tampilan beban mengajar">
          {tabs.map(([kunci, label, jumlah]) => (
            <button key={kunci} type="button" role="tab" aria-selected={tab === kunci} onClick={() => setTab(kunci)}>
              {label}
              <small>{jumlah}</small>
            </button>
          ))}
        </div>
        {/* Keduanya tetap terpasang: saringan dan baris terbuka tidak hilang saat pindah tab. */}
        <div role="tabpanel" hidden={tab !== 'guru'}>
          <TabelGuru guru={guru} />
        </div>
        <div role="tabpanel" hidden={tab !== 'beres'}>
          <BelumBeres
            tanpaPengampu={tanpaPengampu}
            tanpaJadwal={tanpaJadwal}
            onPengampu={boleh ? (target) => setAtur({ jenis: 'pengampu', target }) : undefined}
            onJadwal={boleh ? (target) => setAtur({ jenis: 'jadwal', target }) : undefined}
          />
        </div>
      </section>
      {boleh && atur?.jenis === 'pengampu' && (
        <DialogPengampu
          target={atur.target}
          guru={guru}
          userId={userId}
          semesterSusun={semesterSusun}
          onTutup={() => setAtur(null)}
          onBerhasil={(nama) => selesai('Pengampu disimpan', `${nama} mengampu ${atur.target.mapel} ${atur.target.kelas}. Jadwalnya belum diatur.`)}
        />
      )}
      {boleh && atur?.jenis === 'jadwal' && (
        <DialogJadwal
          target={atur.target}
          jpGuru={guru.find((g) => g.id === atur.target.guruId)?.jp ?? null}
          userId={userId}
          semesterSusun={semesterSusun}
          admin={admin}
          onTutup={() => setAtur(null)}
          onBerhasil={(n) => selesai('Jadwal disimpan', `${n} JP per minggu untuk ${atur.target.mapel} ${atur.target.kelas}.`)}
        />
      )}
    </>
  );
};
IsiBeban.propTypes = {
  data: PropTypes.object.isRequired,
  userId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  boleh: PropTypes.bool.isRequired,
  semesterSusun: PropTypes.string.isRequired,
  admin: PropTypes.bool,
};

export const LayarBebanWaka = ({ userId, peran = PERAN_WAKA }) => {
  const admin = peran === PERAN_ADMIN;
  const judul = admin ? JUDUL_ADMIN : JUDUL_BEBAN;
  // null = belum dipilih: server memakai semester aktif.
  const [dipilih, setDipilih] = useState(null);
  const akses = useAksesWaka();
  const semester = useQuery({
    queryKey: kunciSemesterWaka(userId, peran),
    queryFn: ({ signal }) => ambilSemesterMentah(axiosInstance, signal, PERAN_BEBAN[peran].semester),
    enabled: Boolean(userId),
    ...OPSI_KUERI_DIALOG,
    staleTime: 60_000,
    gcTime: 60_000,
  });
  const kueri = useQuery({
    queryKey: kunciBeban(userId, peran, dipilih),
    queryFn: ({ signal }) => ambilBeban(axiosInstance, peran, dipilih, signal),
    enabled: Boolean(userId),
    ...OPSI_KUERI_BEBAN,
  });
  useArahkanBilaTerlarang(kueri.isError ? kueri.error : null);

  const galat = kueri.isError ? (kueri.error?.info ?? { jenis: 'gagal', pesan: PESAN_GAGAL, bisaCobaLagi: true }) : null;
  const mentah = semester.data ?? [];
  const opsi = susunPilihanSemester(mentah).map((s) => ({ id: s.id, label: s.label, is_aktif: s.aktif }));
  const tampil = kueri.data?.semester ?? null;
  const idTampil = dipilih ?? tampil?.id ?? opsi.find((s) => s.is_aktif)?.id ?? '';
  // Menulis hanya pada semester aktif; Waka juga pada semester berikutnya bila server mendukung penyusunannya. Admin tidak
  // punya gerbang dukungan: rute tulisnya sudah ada sejak dulu, dan tanpa `semester_id` yang ditulis selalu semester aktif.
  const depan = Boolean(!admin && tampil && akses.semesterSusun && semesterBerikutnya(mentah).some((s) => s.id === tampil.id));
  const boleh = Boolean(tampil && (admin || akses.didukung) && (!tampil.tidakAktif || depan));

  let badan;
  if (galat?.jenis === 'belum_tersedia') {
    badan = (
      <section className="kt" role="status">
        <KeadaanKosong ikon="info" judul={galat.pesan} />
      </section>
    );
  } else if (galat) {
    badan = <KeadaanGagal judul="Beban mengajar belum bisa dimuat" pesan={galat.pesan} onUlang={galat.bisaCobaLagi ? () => kueri.refetch() : undefined} />;
  } else if (!kueri.data) badan = <KeadaanMuat teks="Memuat beban mengajar" baris={5} />;
  // Tanpa semester aktif: pemilih di atas tetap dapat membuka semester lain.
  else if (!tampil) badan = <SemesterKosong peran={admin ? 'admin' : 'guru'} />;
  else {
    badan = (
      <>
        {tampil.tidakAktif && (
          <div className="dant">
            <span>
              <Ikon nama="info" />
              {PESAN_TANPA_RIWAYAT}
            </span>
          </div>
        )}
        {/* `key` semester: pencarian, tab, dan baris terbuka kembali ke awal saat semester berganti. */}
        <IsiBeban
          key={tampil.id ?? 'aktif'}
          data={kueri.data}
          userId={userId}
          boleh={boleh}
          semesterSusun={depan ? tampil.id : ''}
          admin={admin}
        />
      </>
    );
  }

  return (
    <HalamanWaka judul={judul} keterangan={KETERANGAN_BEBAN} kelas="wk-beban">
      <KepalaHalaman judul={judul} sub={[KETERANGAN_BEBAN]}>
        {admin && TAUTAN_ADMIN.map((t) => <Link key={t.ke} className="dabt lunak bm-tt" to={t.ke}>{t.label}</Link>)}
        {galat?.jenis !== 'belum_tersedia' && (
          <PemilihSemesterWaka options={opsi} value={idTampil} onChange={setDipilih} isLoading={semester.isPending} />
        )}
      </KepalaHalaman>
      {semester.isError && galat?.jenis !== 'belum_tersedia' && (
        <div className="dant" role="alert">
          <span>Daftar semester belum dapat dimuat.</span>
          <button type="button" className="dabt lunak" onClick={() => semester.refetch()}>Coba lagi</button>
        </div>
      )}
      {badan}
    </HalamanWaka>
  );
};
LayarBebanWaka.propTypes = {
  userId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  peran: PropTypes.oneOf(Object.keys(PERAN_BEBAN)),
};

const HalamanBebanWaka = ({ peran = PERAN_WAKA }) => {
  const userId = useSelector((state) => state.user?.userId) ?? null;
  // Ganti akun memasang ulang layar: semester, pencarian, dan dialog akun sebelumnya tidak terbawa.
  return <LayarBebanWaka key={`${userId}-${peran}`} userId={userId} peran={peran} />;
};
HalamanBebanWaka.propTypes = { peran: PropTypes.oneOf(Object.keys(PERAN_BEBAN)) };

export default HalamanBebanWaka;
