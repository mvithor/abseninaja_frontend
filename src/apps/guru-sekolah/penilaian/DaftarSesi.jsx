// Tab "Praktik dan tes": satu kartu per penilaian, yang belum selesai di depan, 9 kartu lalu sisanya. Judul, kelas, dan
// jenis disaring di peramban. Daftar server tidak membawa angka murid, jadi kartu yang selesai tidak menulis rata-rata.
import { useState } from 'react';
import PropTypes from 'prop-types';
import Dropdown from 'src/apps/admin-sekolah/dasbor/umum/Dropdown';
import { kartuSesi, opsiSaringKelas, saringSesi, tanggalPendek, urutSesi } from './aturanDaftar';
import { JENIS_HARIAN, LABEL_TAMPIL } from './aturanSesi';
import { Batang, Kosongan, KotakCari, Tag } from './Bagian';

const PER_TAMPIL = 9;

const Kartu = ({ sesi, zona, terkunci, onBuka }) => {
  const { dinilai, total, perlu, status } = kartuSesi(sesi);
  const kelas = sesi.kelas?.nama_kelas ?? '-';
  const tanggal = tanggalPendek(sesi.tanggal, zona);
  const lihat = terkunci || perlu === 0;
  const aksi = lihat ? 'Lihat nilai' : 'Isi nilai';
  return (
    <article className="kt pn-c">
      <div className="pn-c-h">
        <span>{[LABEL_TAMPIL[sesi.jenis], tanggal].filter(Boolean).join(' · ')}</span>
        <Tag teks={status} menonjol={perlu > 0} />
      </div>
      <h3>{sesi.judul}</h3>
      <p className="pn-c-b">{`${kelas} · ${sesi.mata_pelajaran?.nama_mapel ?? '-'}`}</p>
      <div className="pn-maju">
        <Batang nilai={dinilai} dari={total} />
        <span>{`${dinilai} dari ${total} murid dinilai`}</span>
      </div>
      <div className="pn-c-f">
        <span>{perlu > 0 ? <><b>{perlu}</b>{' belum dinilai'}</> : 'Semua sudah dinilai'}</span>
        <button type="button" className={lihat ? 'btn-s' : 'btn-p'} aria-label={`${aksi} ${sesi.judul} ${kelas}`} onClick={() => onBuka(sesi.penilaian_id)}>
          {aksi}
        </button>
      </div>
    </article>
  );
};
Kartu.propTypes = { sesi: PropTypes.object.isRequired, zona: PropTypes.string, terkunci: PropTypes.bool, onBuka: PropTypes.func.isRequired };

const DaftarSesi = ({ daftar, kelas, offeringId, onKelas, zona, terkunci = false, onBuka, tombolBuat = null }) => {
  const [cari, setCari] = useState('');
  const [jenis, setJenis] = useState('');
  const [semua, setSemua] = useState(false);

  if (daftar.length === 0) {
    return <Kosongan judul="Belum ada penilaian" teks="Tekan Buat penilaian untuk mencatat praktik atau tes.">{tombolBuat}</Kosongan>;
  }
  const hasil = urutSesi(saringSesi(daftar, { cari, offeringId, jenis }));
  const tampil = semua ? hasil : hasil.slice(0, PER_TAMPIL);
  const sisa = hasil.length - tampil.length;
  const opsiKelas = opsiSaringKelas(kelas, offeringId);
  const opsiJenis = [
    { nilai: '', teks: 'Semua jenis', dipilih: !jenis },
    ...JENIS_HARIAN.map((j) => ({ nilai: j, teks: LABEL_TAMPIL[j], dipilih: jenis === j })),
  ];

  return (
    <>
      <div className="pn-saring">
        <KotakCari label="Cari judul penilaian" value={cari} onUbah={(t) => { setCari(t); setSemua(false); }} />
        <div className="pn-dd">
          <Dropdown
            abaikanPilihUlang
            id="pn-f-kelas" label="Kelas" teks={(opsiKelas.find((o) => o.dipilih) ?? opsiKelas[0]).teks} opsi={opsiKelas}
            onPilih={(v) => { onKelas(v); setSemua(false); }} cari teksCari="Cari kelas"
          />
        </div>
        <div className="pn-dd">
          <Dropdown
            abaikanPilihUlang
            id="pn-f-jenis" label="Jenis" teks={opsiJenis.find((o) => o.dipilih).teks} opsi={opsiJenis}
            onPilih={(v) => { setJenis(v); setSemua(false); }}
          />
        </div>
      </div>
      {hasil.length === 0 ? <Kosongan judul="Penilaian tidak ditemukan" teks="Ubah saringan atau kata pencarian." /> : (
        <div className="pn-kg">
          {tampil.map((s) => <Kartu key={s.penilaian_id} sesi={s} zona={zona} terkunci={terkunci} onBuka={onBuka} />)}
        </div>
      )}
      {sisa > 0 && (
        <div className="pn-lagi"><button type="button" className="btn-s" onClick={() => setSemua(true)}>{`Tampilkan ${sisa} penilaian lagi`}</button></div>
      )}
    </>
  );
};

DaftarSesi.propTypes = {
  daftar: PropTypes.array.isRequired,
  kelas: PropTypes.array.isRequired,
  offeringId: PropTypes.string.isRequired,
  onKelas: PropTypes.func.isRequired,
  zona: PropTypes.string,
  terkunci: PropTypes.bool,
  onBuka: PropTypes.func.isRequired,
  tombolBuat: PropTypes.node,
};

export default DaftarSesi;
