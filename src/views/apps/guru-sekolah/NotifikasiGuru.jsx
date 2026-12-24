// Notifikasi pegawai (portal guru, Arsip, kepala sekolah, Waka, dan Guru BK memakai halaman yang sama): daftar, tandai
// dibaca, baca semua. Rancangan tidak menggambar halaman ini, jadi perilakunya mengikuti Notifikasi portal wali (tab, belum
// dibaca saja, muat lebih banyak) dengan gaya portal guru.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { Link, useLocation } from 'react-router-dom';
import { useSelector } from 'react-redux';
import HalamanKepsek from 'src/apps/kepala-sekolah/desain/HalamanKepsek';
import { GalatKp } from 'src/apps/kepala-sekolah/desain/Kartu';
import TagGuru from 'src/apps/guru-sekolah/desain/TagGuru';
import useSisaJeda from 'src/apps/guru-sekolah/arsip/useSisaJeda';
import { gabungButir, tautanNotifikasi, uraiGalatNotifikasi } from 'src/apps/guru-sekolah/notifikasi/dataNotifikasi';
import { useDaftarNotifikasi, useTandaiNotifikasi } from 'src/apps/guru-sekolah/notifikasi/useNotifikasiGuru';
import { formatWaktu, TAB_NOTIF } from 'src/components/wali-mobile/mobileConfig';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import { canAccessPortal } from 'src/portals/registry';
import { AKAR_BK, AKAR_KEPSEK, AKAR_WAKA, rapikanJalur } from 'src/theme/admin/rute';
import 'src/apps/kepala-sekolah/desain/kx.css';
import 'src/apps/kepala-sekolah/desain/kx2.css';
import 'src/apps/kepala-sekolah/desain/ph.css';
import 'src/apps/guru-sekolah/desain/guru.css';
import 'src/apps/guru-sekolah/notifikasi/notifikasi.css';

const JUDUL = 'Notifikasi';
// Sebutan pembaca menurut portal yang sedang dibuka; selain ketiganya portal guru dan Arsip.
const PEMBACA = [[AKAR_KEPSEK, 'kepala sekolah'], [AKAR_WAKA, 'Waka Kurikulum'], [AKAR_BK, 'Guru BK']];

const ButirNotifikasi = ({ butir, tujuan, timezone, onBaca }) => {
  const [buka, setBuka] = useState(false);
  const baru = !butir.read_at;
  const baca = () => { if (baru) onBaca(butir.id); };
  const Wadah = tujuan ? Link : 'button';
  const sifat = tujuan
    ? { to: tujuan, onClick: baca }
    : { type: 'button', 'aria-expanded': buka, onClick: () => { baca(); setBuka((b) => !b); } };
  return (
    <li>
      <Wadah className={baru ? 'gn-b baru' : 'gn-b'} {...sifat}>
        <span className="gn-t" aria-hidden="true" />
        <span className="gn-isi">
          {baru && <span className="vh">Belum dibaca</span>}
          <b>{butir.title}</b>
          <span className="r">{butir.short}</span>
          {buka && butir.long && <span className="p">{butir.long}</span>}
          <span className="gn-meta">
            {butir.label && <TagGuru teks={butir.label} />}
            <span>{formatWaktu(butir.created_at, timezone)}</span>
          </span>
        </span>
      </Wadah>
    </li>
  );
};
ButirNotifikasi.propTypes = {
  butir: PropTypes.object.isRequired, tujuan: PropTypes.string, timezone: PropTypes.string, onBaca: PropTypes.func.isRequired,
};

const NotifikasiGuru = () => {
  const [tab, setTab] = useState('ALL');
  const [belumSaja, setBelumSaja] = useState(false);
  const timezone = useSchoolTimezone();
  const guru = useSelector((state) => canAccessPortal(state.user, 'guru'));
  const bk = useSelector((state) => canAccessPortal(state.user, 'guru-bk'));
  const waka = useSelector((state) => canAccessPortal(state.user, 'waka-kurikulum'));
  const jalur = rapikanJalur(useLocation().pathname);
  const pembaca = PEMBACA.find(([akar]) => jalur.startsWith(`${akar}/`))?.[1] ?? 'guru';
  const kueri = useDaftarNotifikasi({ tab, belumSaja });
  const { satu, semua, tandai } = useTandaiNotifikasi();
  const halaman = kueri.data?.pages ?? [];
  const daftar = gabungButir(halaman);
  const belumDibaca = halaman.at(-1)?.belumDibaca ?? 0;
  const galat = kueri.isError ? uraiGalatNotifikasi(kueri.error) : null;
  const sisaJeda = useSisaJeda(galat?.detik, kueri.errorUpdatedAt);
  const pesanGalat = galat?.detik ? galat.pesan.replace(/\d+ detik/, `${sisaJeda} detik`) : galat?.pesan;

  let isi;
  if (kueri.isPending && !galat) {
    isi = <span className="sk" style={{ height: 240, borderRadius: 12 }} aria-busy="true" />;
  } else if (galat && halaman.length === 0) {
    isi = (
      <GalatKp
        judul="Notifikasi belum bisa dimuat"
        pesan={pesanGalat}
        onUlang={galat.bisaCobaLagi ? () => kueri.refetch() : undefined}
        ulangDikunci={sisaJeda}
      />
    );
  } else if (daftar.length === 0) {
    isi = <div className="kx-ok"><b>{belumSaja ? 'Semua notifikasi sudah dibaca' : 'Belum ada notifikasi'}</b></div>;
  } else {
    isi = (
      <>
        <ul className="gn-l">
          {daftar.map((butir) => (
            <ButirNotifikasi
              key={butir.id}
              butir={butir}
              tujuan={tautanNotifikasi(butir, { guru, bk, waka })}
              timezone={timezone}
              onBaca={tandai}
            />
          ))}
        </ul>
        {galat && <p className="kx-fo" role="alert">{pesanGalat}</p>}
        {kueri.hasNextPage && (
          <div className="gn-kaki">
            <button type="button" className="btn" disabled={kueri.isFetchingNextPage || sisaJeda > 0} onClick={() => kueri.fetchNextPage()}>
              {kueri.isFetchingNextPage ? 'Memuat…' : 'Muat lebih banyak'}
            </button>
          </div>
        )}
      </>
    );
  }

  return (
    <HalamanKepsek judul={JUDUL} keterangan={`Notifikasi untuk ${pembaca}`}>
      <div className="ct kx">
        <div className="kepala">
          <div>
            <h1 className="ju">{JUDUL}</h1>
            <div className="kx-sub">
              <span>{belumDibaca ? `${belumDibaca} belum dibaca` : `Pemberitahuan dari sekolah untuk ${pembaca}.`}</span>
            </div>
          </div>
          {belumDibaca > 0 && (
            <div className="kx-acts">
              <button type="button" className="btn" disabled={semua.isPending} onClick={() => semua.mutate()}>Tandai semua dibaca</button>
            </div>
          )}
        </div>
        <div className="gp-l">
          <div className="gn-alat">
            <div className="tabs" role="tablist" aria-label="Jenis notifikasi">
              {TAB_NOTIF.map((t) => (
                <button key={t.kode} type="button" role="tab" aria-selected={tab === t.kode} onClick={() => setTab(t.kode)}>{t.label}</button>
              ))}
            </div>
            <div className="kx-seg">
              <button type="button" aria-pressed={belumSaja} onClick={() => setBelumSaja((b) => !b)}>Belum dibaca saja</button>
            </div>
          </div>
          {(satu.isError || semua.isError) && <p className="kx-fo" role="alert">Belum berhasil menandai dibaca. Coba lagi.</p>}
          <section className="kt" aria-label="Daftar notifikasi">{isi}</section>
        </div>
      </div>
    </HalamanKepsek>
  );
};

export default NotifikasiGuru;
