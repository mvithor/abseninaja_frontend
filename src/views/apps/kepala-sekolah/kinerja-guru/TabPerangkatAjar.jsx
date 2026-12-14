// Tab Perangkat Ajar (40.4): satu permintaan, semester aktif (bawaan server). Hanya hitungan dan nama guru, tanpa isi
// dokumen. Dokumen guru baru muncul sesudah Waka atau guru membuka layar perangkat ajar.
import PropTypes from 'prop-types';
import { useQuery } from '@tanstack/react-query';
import { Alert } from '@mui/material';
import axiosInstance from 'src/utils/axiosInstance';
import { CAKUPAN_KINERJA, opsiPerangkatAjar } from 'src/apps/kepala-sekolah/apiKinerjaGuru';
import { susunPerangkatAjar } from 'src/apps/kepala-sekolah/aturanKinerjaGuru';
import { useArahkanAksesKinerjaDitolak } from 'src/apps/kepala-sekolah/usePenggunaKepsek';
import Ikon from 'src/apps/kepala-sekolah/desain/Ikon';
import 'src/apps/kepala-sekolah/desain/kx.css';
import 'src/apps/kepala-sekolah/desain/kx2.css';
import 'src/apps/kepala-sekolah/desain/kh.css';
import KartuTab from './KartuTab';
import { Bilah, SelGuru } from './SelGuru';

// Status dokumen menurut rancangan: warna bilah sebaran dan ikon keterangannya.
const STATUS = [
  ['disetujui', 'Disetujui', 'hadir', 'okc'], ['menunggu_validasi', 'Menunggu validasi', 'izin', 'clock'],
  ['perlu_revisi', 'Perlu revisi', 'terlambat', 'kirim'], ['belum_unggah', 'Belum diunggah', 'alpa', 'alc'],
];
const KOTAK = {
  total: ['dok', 'izin'], disetujui: ['okc', 'sakit'], menunggu_validasi: ['clock', 'izin'],
  perlu_revisi: ['tbl', 'terlambat'], belum_unggah: ['cal', 'alpa'], terlambat: ['cal', 'alpa'],
};
const nilaiDari = (daftar, kunci) => daftar.find((n) => n.kunci === kunci);

const Sebaran = ({ daftar, kelas = '' }) => (
  <span className={`kg-seg ${kelas}`.trim()} aria-hidden="true">
    {STATUS.filter(([k]) => nilaiDari(daftar, k)?.nilai > 0).map(([k, , nada]) => (
      <i key={k} style={{ flex: nilaiDari(daftar, k).nilai, background: `var(--${nada})` }} />
    ))}
  </span>
);
Sebaran.propTypes = { daftar: PropTypes.array.isRequired, kelas: PropTypes.string };

const JenisDokumen = ({ perJenis }) => {
  const kolom = [...STATUS.map(([k, label]) => [k, label]), ['terlambat', 'Terlambat']];
  return (
    <div className="kg-t kg-t-doc" role="table" aria-label="Perangkat ajar per jenis dokumen">
      <div className="kg-h" role="row">
        <span role="columnheader">Jenis dokumen</span><span role="columnheader">Sebaran</span>
        {kolom.map(([k, label]) => <span className="cm" role="columnheader" key={k}>{label}</span>)}
      </div>
      {perJenis.map((b) => (
        <div className="kg-r" role="row" key={b.kunci}>
          <span className="nm" role="rowheader">{b.label}</span>
          <span className="sb" role="cell"><Sebaran daftar={b.nilai} kelas="s" /></span>
          {kolom.map(([k]) => <span className="cm" role="cell" key={k}>{nilaiDari(b.nilai, k)?.teks ?? '-'}</span>)}
        </div>
      ))}
    </div>
  );
};
JenisDokumen.propTypes = { perJenis: PropTypes.array.isRequired };

const GuruBelumLengkap = ({ guru }) => (
  <div className="kg-t kg-t-low" role="table" aria-label="Guru dengan dokumen belum diunggah terbanyak">
    <div className="kg-h" role="row">
      <span role="columnheader">Guru</span><span className="cm" role="columnheader">Belum diunggah</span><span className="cm" role="columnheader">Kelengkapan</span>
    </div>
    {guru.map((g) => (
      <div className="kg-r" role="row" key={g.kunci}>
        <SelGuru nama={g.nama} />
        <span className="cm" role="cell"><b>{g.teksBelumUnggah}</b></span>
        <span className="cm f" role="cell"><Bilah persen={g.kelengkapan} nada={g.kelengkapan < 50 ? 'r' : ''} /><b>{g.kelengkapan === null ? '-' : `${Math.round(g.kelengkapan)}%`}</b></span>
      </div>
    ))}
  </div>
);
GuruBelumLengkap.propTypes = { guru: PropTypes.array.isRequired };

const IsiPerangkatAjar = ({ isi }) => {
  if (isi.keadaan === 'belum_diatur') return <Alert severity="info">{isi.pesan}</Alert>;
  return (
    <>
      {isi.keadaan === 'kosong' && <Alert severity="info">{isi.pesan}</Alert>}
      {isi.keadaan === 'ada' && (
        <>
          <div className="kg-dist">
            <Sebaran daftar={isi.ringkasan} />
            <div className="kg-sl">
              {STATUS.map(([k, label, , ikon]) => <span key={k}><Ikon nama={ikon} s={14} w={2} />{label}</span>)}
            </div>
          </div>
          <div className="kg-n6">
            {isi.ringkasan.map((r) => (
              <div className="kg-nc" key={r.kunci}>
                <span className="kh-ti" style={{ background: `var(--${KOTAK[r.kunci]?.[1] ?? 'izin'}-l)`, color: `var(--${KOTAK[r.kunci]?.[1] ?? 'izin'}-t)` }}><Ikon nama={KOTAK[r.kunci]?.[0] ?? 'dok'} s={18} w={1.9} /></span>
                <span><small>{r.label}</small><b>{r.teks}</b></span>
              </div>
            ))}
          </div>
          {isi.perJenis.length > 0 && <JenisDokumen perJenis={isi.perJenis} />}
          <h3 className="kg-h3">Guru dengan dokumen belum diunggah terbanyak</h3>
          {isi.guru.length === 0 ? <p className="kx-fo">Tidak ada guru dengan dokumen yang belum diunggah.</p> : <GuruBelumLengkap guru={isi.guru} />}
        </>
      )}
      <p className="kx-fo">{isi.catatan}</p>
    </>
  );
};
IsiPerangkatAjar.propTypes = { isi: PropTypes.object.isRequired };

/** Subjudul rancangan; hanya dari hasil yang tidak disertai galat. */
const subjudul = (kueri, zona) => {
  if (!kueri.data || kueri.isError) return undefined;
  const isi = susunPerangkatAjar(kueri.data, zona);
  if (isi.keadaan !== 'ada') return undefined;
  return `Kelengkapan ${isi.teksKelengkapan.replace(' persen', '%')} (sudah diunggah, apa pun statusnya).${isi.tenggatTerdekat ? ` Tenggat terdekat: ${isi.tenggatTerdekat}.` : ''}`;
};

const TabPerangkatAjar = ({ userId, zona, jabatanKecil }) => {
  const kueri = useQuery(opsiPerangkatAjar({ klien: axiosInstance, userId }));
  useArahkanAksesKinerjaDitolak(jabatanKecil, kueri.error);
  return (
    <KartuTab
      judul="Perangkat ajar semester aktif"
      sub={subjudul(kueri, zona)}
      kueri={kueri}
      cakupan={CAKUPAN_KINERJA.perangkatAjar}
      jabatanKecil={jabatanKecil}
      tinggiMuat={200}
      anak={(data, meta) => <IsiPerangkatAjar isi={susunPerangkatAjar({ data, meta }, zona)} />}
    />
  );
};

TabPerangkatAjar.propTypes = { userId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]), zona: PropTypes.string, jabatanKecil: PropTypes.string };

export default TabPerangkatAjar;
