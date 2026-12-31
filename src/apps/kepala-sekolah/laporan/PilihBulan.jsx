// Pilihan bulan Laporan Bulanan: tombol berisi bulan terpilih, lalu dialog "Pilih bulan laporan" berisi tab tahun dan kartu tiap
// bulan. Daftar bulan dari server (hanya bulan yang punya laporan); angka kartu dari satu permintaan per tahun yang dibuka,
// bukan per bulan. Kartu ringkas memakai angka laporan lengkap bulan itu, jadi kartu sama dengan isi halaman.
import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useQuery } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import { OPSI_KUERI_LAPORAN, ambilRingkasanTahun, kunciRingkasanTahun } from '../apiLaporanBulanan';
import { persenTampil, statusKartu, tahunPilihan } from '../aturanLaporanBulanan';
import { GalatKp } from '../desain/Kartu';
import DialogLaporan from './DialogLaporan';
import IkonLaporan from './IkonLaporan';
import TagLaporan from './TagLaporan';

const IKON_STATUS = Object.freeze({ w: 'cal', i: 'okc' });

/** Panah di dalam kisi dua kolom: kiri dan kanan satu kartu, atas dan bawah dua kartu, Home dan End. */
const LONCAT = Object.freeze({
  ArrowRight: 1, ArrowLeft: -1, ArrowDown: 2, ArrowUp: -2, Home: -99, End: 99,
});

const kataPertama = (label) => String(label).split(' ')[0];

const KartuBulan = ({ kartu, dipilih, fokus, onPilih }) => {
  const status = statusKartu(kartu.status);
  const ikon = kartu.status === 'DATA_SEDIKIT' ? 'alr' : IKON_STATUS[status.jenis];
  return (
    <button
      type="button"
      className="lb-yc"
      role="radio"
      aria-checked={dipilih}
      tabIndex={fokus ? 0 : -1}
      data-bulan={kartu.bulan}
      onClick={() => onPilih(kartu.bulan)}
    >
      <span className="lb-yt">
        <span className="lb-yn">
          <b>{kataPertama(kartu.label)}</b>
          {dipilih && (
            <span className="lb-yk"><IkonLaporan nama="chk" s={16} w={3} /><i className="vh">Dipilih</i></span>
          )}
        </span>
        <TagLaporan jenis={status.jenis} teks={status.teks} ikon={ikon} />
      </span>
      <span className="lb-ys">
        <span><small>Gerbang</small><b>{kartu.gerbangPersen === null ? '-' : `${persenTampil(kartu.gerbangPersen)}%`}</b></span>
        <span><small>Mata pelajaran</small><b>{kartu.mapelPersen === null ? '-' : `${persenTampil(kartu.mapelPersen)}%`}</b></span>
      </span>
      <span className="lb-yf">
        {`${kartu.jumlahTemuan} temuan${kartu.jumlahPerhatian ? `, ${kartu.jumlahPerhatian} perlu perhatian` : ''} · ${kartu.jumlahPertanyaan} pertanyaan`}
      </span>
    </button>
  );
};

KartuBulan.propTypes = {
  kartu: PropTypes.shape({
    bulan: PropTypes.string, label: PropTypes.string, status: PropTypes.string, gerbangPersen: PropTypes.number,
    mapelPersen: PropTypes.number, jumlahTemuan: PropTypes.number, jumlahPerhatian: PropTypes.number, jumlahPertanyaan: PropTypes.number,
  }).isRequired,
  dipilih: PropTypes.bool.isRequired,
  fokus: PropTypes.bool.isRequired,
  onPilih: PropTypes.func.isRequired,
};

const IsiDialog = ({ userId, daftar, bulan, onPilih }) => {
  const tahun = tahunPilihan(daftar);
  const tahunBulan = Number(bulan.slice(0, 4));
  const [tahunDipilih, setTahunDipilih] = useState(tahun.some((t) => t.tahun === tahunBulan) ? tahunBulan : tahun[0]?.tahun);
  const kisiRef = useRef(null);
  const tabRef = useRef(null);
  const kueri = useQuery({
    queryKey: kunciRingkasanTahun(userId, tahunDipilih),
    queryFn: ({ signal }) => ambilRingkasanTahun(axiosInstance, tahunDipilih, signal),
    enabled: Boolean(userId) && tahunDipilih !== undefined,
    ...OPSI_KUERI_LAPORAN,
  });
  const jumlah = tahun.find((t) => t.tahun === tahunDipilih)?.jumlahBulan ?? 0;
  const kartu = kueri.data?.bulan ?? [];
  // Fokus awal pada kartu terpilih (atau yang pertama); tabIndex berjalan mengikuti panah.
  const [fokusBulan, setFokusBulan] = useState(bulan);
  const ada = kartu.some((k) => k.bulan === fokusBulan);
  const bulanFokus = ada ? fokusBulan : kartu[0]?.bulan;

  useEffect(() => {
    if (kueri.data && kisiRef.current && !kisiRef.current.contains(document.activeElement) && !tabRef.current?.contains(document.activeElement)) {
      (kisiRef.current.querySelector('[aria-checked=true]') ?? kisiRef.current.querySelector('.lb-yc'))?.focus({ preventScroll: true });
    }
  }, [kueri.data]);

  const geserKartu = (e) => {
    const loncat = LONCAT[e.key];
    if (!loncat) return;
    e.preventDefault();
    const semua = [...kisiRef.current.querySelectorAll('.lb-yc')];
    const sekarang = semua.indexOf(e.target.closest('.lb-yc'));
    const tujuan = Math.abs(loncat) === 99 ? (loncat < 0 ? 0 : semua.length - 1) : Math.max(0, Math.min(semua.length - 1, sekarang + loncat));
    setFokusBulan(semua[tujuan].dataset.bulan);
    semua[tujuan].focus();
  };
  const geserTab = (e) => {
    const loncat = { ArrowRight: 1, ArrowLeft: -1, Home: -99, End: 99 }[e.key];
    if (!loncat) return;
    e.preventDefault();
    const sekarang = tahun.findIndex((t) => t.tahun === tahunDipilih);
    const tujuan = Math.abs(loncat) === 99 ? (loncat < 0 ? 0 : tahun.length - 1) : Math.max(0, Math.min(tahun.length - 1, sekarang + loncat));
    setTahunDipilih(tahun[tujuan].tahun);
    requestAnimationFrame(() => tabRef.current?.querySelector('[aria-selected=true]')?.focus());
  };

  return (
    <>
      {tahun.length > 1 ? (
        <div className="lb-yts" role="tablist" aria-label="Tahun laporan" ref={tabRef} onKeyDown={geserTab}>
          {tahun.map((t) => (
            <button
              key={t.tahun}
              type="button"
              className="lb-yy"
              role="tab"
              id={`lb-yy-${t.tahun}`}
              aria-selected={t.tahun === tahunDipilih}
              aria-controls="lb-yp"
              tabIndex={t.tahun === tahunDipilih ? 0 : -1}
              onClick={() => setTahunDipilih(t.tahun)}
            >
              <b>{t.tahun}</b>
              <small>{`${t.jumlahBulan} bulan`}</small>
            </button>
          ))}
        </div>
      ) : <h3 className="lb-yh">{tahunDipilih}</h3>}
      <div
        className="lb-yr"
        id="lb-yp"
        role={tahun.length > 1 ? 'tabpanel' : 'group'}
        aria-labelledby={tahun.length > 1 ? `lb-yy-${tahunDipilih}` : undefined}
        aria-label={tahun.length > 1 ? undefined : `Bulan tahun ${tahunDipilih}`}
      >
        {kueri.isLoading && (
          <div className="lb-ygr" aria-busy="true">
            {Array.from({ length: Math.max(1, jumlah) }, (_v, i) => <span key={i} className="sk" style={{ height: 150, borderRadius: 12 }} />)}
          </div>
        )}
        {kueri.isError && !kueri.data && (
          <GalatKp judul="Ringkasan bulan belum bisa dimuat" pesan={kueri.error.info?.pesan ?? ''} onUlang={kueri.error.info?.bisaCobaLagi ? () => kueri.refetch() : undefined} />
        )}
        {kueri.data && (
          <div className="lb-ygr" role="radiogroup" aria-label={`Bulan laporan tahun ${tahunDipilih}`} ref={kisiRef} onKeyDown={geserKartu}>
            {kartu.map((k) => (
              <KartuBulan key={k.bulan} kartu={k} dipilih={k.bulan === bulan} fokus={k.bulan === bulanFokus} onPilih={onPilih} />
            ))}
          </div>
        )}
      </div>
    </>
  );
};

IsiDialog.propTypes = {
  userId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  daftar: PropTypes.shape({ tahun: PropTypes.array, bulan: PropTypes.array }).isRequired,
  bulan: PropTypes.string.isRequired,
  onPilih: PropTypes.func.isRequired,
};

const PilihBulan = ({ userId, daftar, bulan, keterangan, onPilih }) => {
  const [buka, setBuka] = useState(false);
  const aktif = daftar.bulan.find((b) => b.bulan === bulan);
  const terlama = daftar.bulan.at(-1);
  const pilih = (nilai) => {
    setBuka(false);
    onPilih(nilai);
  };
  return (
    <div className="lb-mw">
      <span className="lb-ml">Bulan laporan</span>
      <button type="button" className="lb-mt" id="lb-m" aria-haspopup="dialog" aria-expanded={buka} onClick={() => setBuka(true)}>
        <span className="lb-mi"><IkonLaporan nama="cal" s={20} w={1.8} /></span>
        <span className="lb-mx"><b>{aktif?.label ?? bulan}</b><small>{keterangan}</small></span>
        <IkonLaporan nama="chev" s={18} w={2} />
      </button>
      {buka && (
        <DialogLaporan
          buka
          onTutup={() => setBuka(false)}
          judul="Pilih bulan laporan"
          keterangan={daftar.bulan.length > 6
            ? `${daftar.bulan.length} bulan punya laporan, sejak ${terlama.label}.`
            : 'Hanya bulan yang punya laporan yang tampil.'}
          lebar={720}
          kelasIsi="lb-dlg"
          kaki={(
            <>
              <span className="lb-fh">Bulan depan belum bisa dipilih.</span>
              <button type="button" className="btn" onClick={() => setBuka(false)}>Tutup</button>
            </>
          )}
        >
          <IsiDialog userId={userId} daftar={daftar} bulan={bulan} onPilih={pilih} />
        </DialogLaporan>
      )}
    </div>
  );
};

PilihBulan.propTypes = {
  userId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  daftar: PropTypes.shape({ tahun: PropTypes.array, bulan: PropTypes.array }).isRequired,
  bulan: PropTypes.string.isRequired,
  keterangan: PropTypes.string.isRequired,
  onPilih: PropTypes.func.isRequired,
};

export default PilihBulan;
