// Beban Mengajar portal Waka: empat kartu ringkasan, tab Daftar guru dan Belum beres, dialog Atur pengampu dan Atur
// jadwal. Admin Sekolah tetap memakai apps/beban-mengajar/HalamanBebanMengajar; datanya (api) sama.
import { useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useSelector } from 'react-redux';
import { useQuery } from '@tanstack/react-query';
import axiosInstance from '../../../utils/axiosInstance.js';
import SemesterKosong from '../../../components/semester-kosong/SemesterKosong.jsx';
import KeteranganSumber from '../../../components/ui/KeteranganSumber.jsx';
import { susunPilihanSemester } from '../../agenda-akademik/aturanLaporanKalender.js';
import {
  OPSI_KUERI_BEBAN, PENJELASAN_JP, PESAN_GAGAL, ambilBeban, kunciBeban,
} from '../../beban-mengajar/apiBebanMengajar.js';
import { useArahkanBilaTerlarang } from '../../kepala-sekolah/usePenggunaKepsek.js';
import { useToast } from '../../admin-sekolah/dasbor/umum/konteksToast.js';
import HalamanWaka from '../tampilan/HalamanWaka.jsx';
import KepalaHalaman from '../tampilan/KepalaHalaman.jsx';
import PemilihSemesterWaka from '../tampilan/PemilihSemesterWaka.jsx';
import Ikon from '../tampilan/IkonWaka.jsx';
import { KeadaanGagal, KeadaanKosong, KeadaanMuat } from '../tampilan/Keadaan.jsx';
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
const PERAN = 'waka-kurikulum';

const nilai = (n) => n ?? '-';
const ket = (n, ada, tiada) => {
  if (n === null) return '';
  return n ? ada : tiada;
};

export const KartuAngka = ({ label, angka, keterangan, onLihat, info }) => {
  const isi = (
    <>
      <span className="bm-kl">{label}</span>
      <b>{nilai(angka)}</b>
      <small>{keterangan}</small>
    </>
  );
  if (onLihat && angka > 0) {
    return (
      <button type="button" className="bm-k" onClick={onLihat}>
        {isi}
        <span className="bm-lh">
          Lihat
          <Ikon nama="kanan" s={14} w={2} />
        </span>
      </button>
    );
  }
  return (
    <div className="bm-k">
      {isi}
      {info && <KeteranganSumber judul={label} teks={info} />}
    </div>
  );
};
KartuAngka.propTypes = {
  label: PropTypes.string.isRequired, angka: PropTypes.number, keterangan: PropTypes.string.isRequired,
  onLihat: PropTypes.func, info: PropTypes.string,
};

export const IsiBeban = ({ data, userId, boleh, semesterSusun }) => {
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
};

export const LayarBebanWaka = ({ userId }) => {
  // null = belum dipilih: server memakai semester aktif.
  const [dipilih, setDipilih] = useState(null);
  const akses = useAksesWaka();
  const semester = useQuery({
    queryKey: kunciSemesterWaka(userId),
    queryFn: ({ signal }) => ambilSemesterMentah(axiosInstance, signal),
    enabled: Boolean(userId),
    ...OPSI_KUERI_DIALOG,
    staleTime: 60_000,
    gcTime: 60_000,
  });
  const kueri = useQuery({
    queryKey: kunciBeban(userId, PERAN, dipilih),
    queryFn: ({ signal }) => ambilBeban(axiosInstance, PERAN, dipilih, signal),
    enabled: Boolean(userId),
    ...OPSI_KUERI_BEBAN,
  });
  useArahkanBilaTerlarang(kueri.isError ? kueri.error : null);

  const galat = kueri.isError ? (kueri.error?.info ?? { jenis: 'gagal', pesan: PESAN_GAGAL, bisaCobaLagi: true }) : null;
  const mentah = semester.data ?? [];
  const opsi = susunPilihanSemester(mentah).map((s) => ({ id: s.id, label: s.label, is_aktif: s.aktif }));
  const tampil = kueri.data?.semester ?? null;
  const idTampil = dipilih ?? tampil?.id ?? opsi.find((s) => s.is_aktif)?.id ?? '';
  // Menulis hanya pada semester aktif, atau semester berikutnya bila server mendukung penyusunannya.
  const depan = Boolean(tampil && akses.semesterSusun && semesterBerikutnya(mentah).some((s) => s.id === tampil.id));
  const boleh = Boolean(tampil && akses.didukung && (!tampil.tidakAktif || depan));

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
  else if (!tampil) badan = <SemesterKosong peran="guru" />;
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
        <IsiBeban key={tampil.id ?? 'aktif'} data={kueri.data} userId={userId} boleh={boleh} semesterSusun={depan ? tampil.id : ''} />
      </>
    );
  }

  return (
    <HalamanWaka judul={JUDUL_BEBAN} keterangan={KETERANGAN_BEBAN} kelas="wk-beban">
      <KepalaHalaman judul={JUDUL_BEBAN} sub={[KETERANGAN_BEBAN]}>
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
LayarBebanWaka.propTypes = { userId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]) };

const HalamanBebanWaka = () => {
  const userId = useSelector((state) => state.user?.userId) ?? null;
  // Ganti akun memasang ulang layar: semester, pencarian, dan dialog akun sebelumnya tidak terbawa.
  return <LayarBebanWaka key={String(userId)} userId={userId} />;
};

export default HalamanBebanWaka;
