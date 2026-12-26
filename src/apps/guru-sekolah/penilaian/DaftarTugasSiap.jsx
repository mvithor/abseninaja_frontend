// Tab "Dari tugas": tugas terbit yang batas pengumpulannya sudah lewat, satu kartu per tugas per kelas (sesuai data
// server). Yang perlu dinilai di depan, lalu batas terbaru. Hitungan pengumpulan ikut di jawaban daftar.
import { useState } from 'react';
import PropTypes from 'prop-types';
import IkonGuru from '../desain/IkonGuru';
import { saringTugas, tanggalPendek, urutTugas } from './aturanDaftar';
import { LABEL_KATEGORI_TUGAS, STATUS_TUGAS } from './aturanSesi';
import { Batang, Kosongan, KotakCari, Tag } from './Bagian';

const Kartu = ({ tugas, zona, onBuka }) => {
  const kelas = tugas.jadwal?.kelas ?? '-';
  const kumpul = tugas.metrics?.submissions_submitted ?? 0;
  const dinilai = tugas.metrics?.submissions_graded ?? 0;
  const kategori = LABEL_KATEGORI_TUGAS[tugas.kategori_tugas];
  const status = tugas.grading_status === 'TANPA_PENGUMPULAN' ? 'Belum ada kiriman' : STATUS_TUGAS[tugas.grading_status];
  // Hitungan "dinilai" server juga memuat murid yang tidak mengumpulkan: bisa melebihi yang mengumpulkan.
  const angka = dinilai > kumpul ? `${dinilai} dinilai` : `${dinilai} dari ${kumpul}`;
  return (
    <article className="kt pn-c pn-tgs">
      <div className="pn-c-h">
        <span>{`Tugas${kategori ? ` ${kategori.length > 3 ? kategori.toLowerCase() : kategori}` : ''} · batas ${tanggalPendek(tugas.due_at, zona) || '-'}`}</span>
        {status && <Tag teks={status} menonjol={tugas.grading_status === 'PERLU_DINILAI'} />}
      </div>
      <h3>{tugas.judul}</h3>
      <p className="pn-c-b">{tugas.jadwal?.mata_pelajaran ?? '-'}</p>
      <ul>
        <li>
          <button type="button" aria-label={`Nilai ${tugas.judul} ${kelas}, ${angka}`} onClick={() => onBuka(tugas.id)}>
            <b>{kelas}</b>
            <Batang nilai={dinilai} dari={kumpul} />
            <span>{angka}</span>
            <IkonGuru nama="cr" s={16} />
          </button>
        </li>
      </ul>
    </article>
  );
};
Kartu.propTypes = { tugas: PropTypes.object.isRequired, zona: PropTypes.string, onBuka: PropTypes.func.isRequired };

const DaftarTugasSiap = ({ daftar, total, zona, onBuka }) => {
  const [cari, setCari] = useState('');
  const [hanyaBelum, setHanyaBelum] = useState(false);

  if (daftar.length === 0) {
    return <Kosongan judul="Tidak ada tugas yang perlu dinilai" teks="Tugas muncul di sini sesudah batas pengumpulannya lewat." />;
  }
  const tampil = urutTugas(saringTugas(daftar, { cari, hanyaBelum }));

  return (
    <>
      <p className="pn-ket">Tugas yang batas pengumpulannya sudah lewat. Angka per kelas: yang sudah dinilai dari yang mengumpulkan.</p>
      <div className="pn-saring">
        <KotakCari label="Cari judul tugas" value={cari} onUbah={setCari} />
        <div className="kx-seg pn-seg" role="group" aria-label="Status penilaian">
          <button type="button" aria-pressed={!hanyaBelum} onClick={() => setHanyaBelum(false)}>Semua</button>
          <button type="button" aria-pressed={hanyaBelum} onClick={() => setHanyaBelum(true)}>Belum selesai</button>
        </div>
      </div>
      {total > daftar.length && <p className="pn-ket">{`Hanya ${daftar.length} dari ${total} tugas yang dimuat.`}</p>}
      {tampil.length === 0 && <Kosongan judul="Tugas tidak ditemukan" teks="Ubah saringan atau kata pencarian." />}
      {tampil.length > 0 && (
        <div className="pn-kg">{tampil.map((t) => <Kartu key={t.id} tugas={t} zona={zona} onBuka={onBuka} />)}</div>
      )}
    </>
  );
};

DaftarTugasSiap.propTypes = {
  daftar: PropTypes.array.isRequired,
  total: PropTypes.number.isRequired,
  zona: PropTypes.string,
  onBuka: PropTypes.func.isRequired,
};

export default DaftarTugasSiap;
