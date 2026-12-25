// Pengumpulan satu tugas kelas dengan kotak nilai langsung (rancangan .tg-nil). Dipasang dengan `key` per tugas, sehingga
// isian tidak terbawa ke kelas lain. Nilai disimpan lewat tombol, tanpa simpan otomatis.
import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useQueryClient } from '@tanstack/react-query';
import { IconSearch } from '@tabler/icons-react';
import { Memuat } from 'src/apps/guru-sekolah/penilaian-bersama/HalamanPenilaian';
import { GalatKp } from 'src/apps/kepala-sekolah/desain/Kartu';
import BilahSimpan from 'src/apps/guru-sekolah/desain/BilahSimpan';
import KotakNilai from 'src/apps/guru-sekolah/desain/KotakNilai';
import TagGuru from 'src/apps/guru-sekolah/desain/TagGuru';
import { statusNilai } from 'src/apps/guru-sekolah/desain/aturanKotakNilai.js';
import { MAKS_HURUF_CATATAN } from '../penilaian-bersama/aturanNilai.js';
import { uraiGalatNilai } from '../penilaian-bersama/galatPenilaian.js';
import { adaJawaban, alasanBacaSaja } from '../penilaian/aturanSesi.js';
import { waktuDiZona } from './aturanTugas.js';
import useNilaiKelas from './useNilaiKelas.js';
import DialogNilai from './DialogNilai';

const SARINGAN = [['semua', 'Semua'], ['sudah', 'Sudah mengumpulkan'], ['belum', 'Belum mengumpulkan']];
const adaAngka = (m) => m.angka !== null && m.angka !== undefined;
// Menunggu dinilai lebih dulu, lalu yang sudah dinilai, lalu yang belum mengumpulkan.
const urutan = (m) => (adaAngka(m) ? 1 : m.submitted_at ? 0 : 2);

const DaftarPengumpulan = ({
  api, userId, tugasId, kertas, sasaranMurid, kkm = null, zona, kelas, pilihanKelas = null, fokus = 0, onBuka,
}) => {
  const klien = useQueryClient();
  const { kueri, data, isian, bacaSaja } = useNilaiKelas({
    api, userId, tugasId,
    // Rincian dimuat ulang (kunci ubah dan arsip, hitungan kelas ini); daftar tugas cukup ditandai usang.
    setelahSimpan: () => {
      klien.invalidateQueries({ queryKey: ['guru-tugas-rincian', userId, tugasId] });
      klien.invalidateQueries({ queryKey: ['guru-tugas', userId], refetchType: 'none' });
    },
  });
  const [cari, setCari] = useState('');
  const [saring, setSaring] = useState('semua');
  const [buka, setBuka] = useState({});
  const [tahanPindah, setTahanPindah] = useState(false);
  const wadah = useRef(null);
  const siap = Boolean(data);

  useEffect(() => {
    if (!fokus || !siap) return;
    const kotak = wadah.current?.querySelector('input[data-kn]:not(:disabled)');
    kotak?.scrollIntoView?.({ block: 'center' });
    kotak?.focus({ preventScroll: true });
  }, [fokus, siap]);

  // Pindah kelas atau membuka satu murid ditahan selagi ada isian: penahan pindah tidak menangkap tombol.
  const bilaBersih = (lanjut) => {
    if (isian.kotor) { setTahanPindah(true); return; }
    lanjut();
  };

  const { murid, maks } = isian;
  const sudah = murid.filter((m) => m.submitted_at).length;
  const dinilai = murid.filter(adaAngka).length;
  const kata = cari.trim().toLowerCase();
  const tampil = murid
    .filter((m) => (saring === 'semua' || Boolean(m.submitted_at) === (saring === 'sudah')) && (!kata || m.nama.toLowerCase().includes(kata)))
    .sort((a, b) => urutan(a) - urutan(b));
  const alasan = data && !kueri.data?.meta?.semester_terkunci
    ? alasanBacaSaja({ status: data.tugas?.status, bisaDiisi: data.tugas?.bisa_diisi })
    : '';
  const petunjuk = kertas
    ? ' Tugas ini dikerjakan di kertas: ketik angka di kolom Nilai, tekan Enter untuk pindah ke baris bawah, lalu Simpan nilai.'
    : ' Ketik angka di kolom Nilai, atau tekan Buka untuk melihat jawabannya dulu.';

  return (
    <div ref={wadah} className="tg-nil-i" data-kn-grup="">
      <div className="tg-nil-h">
        {pilihanKelas ? pilihanKelas(bilaBersih) : <h2>{kelas}</h2>}
        {murid.length > 0 && (
          <label className="kq">
            <IconSearch size={16} stroke={2} aria-hidden="true" />
            <input className="inp" type="search" placeholder="Cari nama murid" aria-label="Cari nama murid" value={cari} onChange={(e) => setCari(e.target.value)} />
          </label>
        )}
      </div>
      {tahanPindah && isian.kotor && <div className="gp-note mute" role="status"><p>Simpan dulu nilainya: ada isian yang belum disimpan.</p></div>}
      {kueri.isError && <GalatKp judul="Daftar pengumpulan belum bisa dimuat" pesan={uraiGalatNilai(kueri.error).pesan} onUlang={() => kueri.refetch()} />}
      {kueri.isLoading && <Memuat />}
      {data && (
        <>
          <p className="tg-ket" aria-live="polite">
            {`${sudah} dari ${murid.length} ${sasaranMurid ? 'murid terpilih' : 'murid'} mengumpulkan, ${dinilai} sudah dinilai.${bacaSaja ? '' : petunjuk}`}
          </p>
          {alasan && <div className="gp-note mute" role="status"><p>{alasan}</p></div>}
          {murid.length > 0 ? (
            <>
              <div className="kx-seg gr-fl tg-seg" role="group" aria-label="Saring murid">
                {SARINGAN.map(([k, label]) => <button key={k} type="button" aria-pressed={saring === k} onClick={() => setSaring(k)}>{label}</button>)}
              </div>
              <div className="tg-mr-h" aria-hidden="true"><span>Murid</span><span>Status</span><span>Nilai</span><span /></div>
              <ul className="tg-ml">
                {tampil.map((m) => {
                  const mati = bacaSaja || m.terkunci || isian.mengirim;
                  const catatanTampil = Boolean(buka[m.id]);
                  const bisaDibuka = !kertas && Boolean(m.submitted_at || adaJawaban(m));
                  return (
                    <li key={m.id} className={m.berubah ? 'ubah' : undefined}>
                      <div className="tg-mr-n">
                        <b>{m.nama}</b>
                        <span>{m.submitted_at ? waktuDiZona(m.submitted_at, zona) : 'Belum mengumpulkan'}</span>
                      </div>
                      <div className="tg-mr-s">
                        {adaAngka(m) ? <TagGuru nada="m" teks="Dinilai" /> : m.submitted_at ? <TagGuru teks="Perlu dinilai" /> : null}
                        {m.is_late && <TagGuru nada="ms" teks="Terlambat" />}
                      </div>
                      <div className="tg-mr-k">
                        <KotakNilai
                          className="tg-angka" label={`Nilai ${m.nama}`} kktp={kkm} maks={maks} value={m.isiAngka} berubah={m.berubah} disabled={mati}
                          onUbah={(v) => { setTahanPindah(false); isian.ubahAngka(m.id, v.trim()); }}
                        />
                        {/* Warna bukan satu-satunya tanda; label kotaknya sudah menyebut hal yang sama ke pembaca layar. */}
                        {statusNilai(m.isiAngka, { kktp: kkm, maks }).bawah && <small aria-hidden="true">Di bawah KKTP</small>}
                      </div>
                      <div className="tg-mr-a">
                        {/* Yang tidak punya jawaban untuk dibuka (kertas, atau belum mengumpulkan) dicatat langsung di baris. */}
                        {!bisaDibuka && (!bacaSaja || m.catatan) && (
                          <button type="button" className="bt tolak" aria-expanded={catatanTampil} aria-label={`${m.catatan ? 'Ubah catatan' : 'Catatan'} ${m.nama}`} onClick={() => setBuka((b) => ({ ...b, [m.id]: !b[m.id] }))}>
                            {m.catatan ? 'Ubah catatan' : 'Catatan'}
                          </button>
                        )}
                        {bisaDibuka && (
                          <button type="button" className="bt tolak" aria-label={`Buka jawaban ${m.nama}`} onClick={() => bilaBersih(() => onBuka(m.id))}>Buka</button>
                        )}
                      </div>
                      {m.salah && <small className="tg-galat" role="alert">{`Isi dengan bilangan bulat 0 sampai ${maks}.`}</small>}
                      {catatanTampil && (
                        <textarea
                          className="txa" rows={2} maxLength={MAKS_HURUF_CATATAN} aria-label={`Catatan ${m.nama}`} placeholder="Terlihat oleh murid dan wali"
                          value={m.isiCatatan} disabled={mati} onChange={(e) => isian.ubahCatatan(m.id, e.target.value)}
                        />
                      )}
                    </li>
                  );
                })}
              </ul>
              {tampil.length === 0 && <p className="tg-nihil">{kata ? 'Tidak ada murid dengan nama itu.' : 'Tidak ada murid pada saringan ini.'}</p>}
            </>
          ) : <p className="tg-nihil">Daftar murid untuk tugas ini kosong.</p>}
          {isian.hasil?.jenis === 'galat' && <div className="kx-er pn-pesan" role="alert">{isian.hasil.pesan}</div>}
          {isian.hasil && isian.hasil.jenis !== 'galat' && (
            <div className={`gp-note pn-pesan ${isian.hasil.jenis === 'berhasil' ? 'strong' : 'mute'}`} role="status"><p>{isian.hasil.pesan}</p></div>
          )}
          {!bacaSaja && murid.length > 0 && (
            <BilahSimpan
              jumlah={isian.jumlahBerubah} mengirim={isian.mengirim} mati={murid.some((m) => m.salah)} onSimpan={isian.simpan} onBatal={isian.batalkan}
              ket="Nilai langsung terlihat oleh murid dan wali sesudah disimpan"
            />
          )}
        </>
      )}
      <DialogNilai isian={isian} />
    </div>
  );
};

DaftarPengumpulan.propTypes = {
  api: PropTypes.object.isRequired,
  userId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  tugasId: PropTypes.string.isRequired,
  /** Dikerjakan di kertas (`submission_mode` TEXT). */
  kertas: PropTypes.bool.isRequired,
  sasaranMurid: PropTypes.bool.isRequired,
  kkm: PropTypes.number,
  zona: PropTypes.string,
  kelas: PropTypes.string.isRequired,
  /** Menerima penjaga isian, mengembalikan pilihan kelas. */
  pilihanKelas: PropTypes.func,
  /** Bilangan yang naik tiap kali kotak nilai pertama diminta difokus. */
  fokus: PropTypes.number,
  onBuka: PropTypes.func.isRequired,
};

export default DaftarPengumpulan;
