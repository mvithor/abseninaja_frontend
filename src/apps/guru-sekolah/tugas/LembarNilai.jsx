// Menilai satu murid: jawaban di kiri, nilai di kanan (rancangan .tg-fokus). Dipasang dengan `key` per tugas kelas;
// daftar murid kelas itu baru diminta saat antrean sampai ke sana.
import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { IconCheck } from '@tabler/icons-react';
import { Kosong, Memuat } from 'src/apps/guru-sekolah/penilaian-bersama/HalamanPenilaian';
import { GalatKp } from 'src/apps/kepala-sekolah/desain/Kartu';
import KotakNilai from 'src/apps/guru-sekolah/desain/KotakNilai';
import { rataKelas } from 'src/apps/guru-sekolah/desain/rataRata';
import { tampilAngka } from 'src/apps/guru-lad/rentang';
import { asalBatas, batasBerlaku } from '../desain/batasKktp.js';
import { MAKS_HURUF_CATATAN } from '../penilaian-bersama/aturanNilai.js';
import { uraiGalatNilai } from '../penilaian-bersama/galatPenilaian.js';
import { alasanBacaSaja, tautanAman } from '../penilaian/aturanSesi.js';
import { waktuDiZona } from './aturanTugas.js';
import { galatLanjut, keteranganNilai } from './antreanNilai.js';
import DialogTinggalkan from '../penilaian-bersama/DialogTinggalkan';
import BerkasGuru from './BerkasGuru';
import KepalaTugas from './KepalaTugas';
import DialogNilai from './DialogNilai';
import useNilaiKelas from './useNilaiKelas.js';

const Jawaban = ({ m }) => {
  if (!m.submitted_at && !m.jawaban_text && !m.jawaban_link && m.lampiran.length === 0) {
    return <div className="tg-kertas"><p>Belum mengumpulkan. Nilai tetap bisa diisi bila tugas diserahkan langsung.</p></div>;
  }
  const taut = tautanAman(m.jawaban_link);
  return (
    <>
      {m.jawaban_text && <p className="tg-ins">{m.jawaban_text}</p>}
      {m.jawaban_link && (
        <div className="tg-kertas">
          <p>{taut ? <a href={taut} target="_blank" rel="noopener noreferrer">{m.jawaban_link}</a> : m.jawaban_link}</p>
        </div>
      )}
      <BerkasGuru lampiran={m.lampiran} />
      {!m.jawaban_text && !m.jawaban_link && m.lampiran.length === 0 && <div className="tg-kertas"><p>Dikumpulkan tanpa isi.</p></div>}
    </>
  );
};
Jawaban.propTypes = { m: PropTypes.object.isRequired };

/**
 * `siswaId` null berarti kelas ini belum diantrekan: begitu daftarnya tiba, `onAntre` menerimanya.
 */
const LembarNilai = ({
  api, userId, tugasId, siswaId = null, nomor, jumlah, info = '', kembali, zona, onAntre, onMaju, onMundur, onKertas,
}) => {
  const klien = useQueryClient();
  const { kueri, data, isian, bacaSaja, maks } = useNilaiKelas({
    api, userId, tugasId,
    // Satu murid satu simpanan: daftar kelas tidak diminta ulang tiap kali (ia tumbuh mengikuti jumlah murid).
    muatSesudahSimpan: false,
    // Daftar tugas cukup ditandai usang: memuatnya lagi tiap satu murid menghabiskan batas permintaan.
    setelahSimpan: () => klien.invalidateQueries({ queryKey: ['guru-tugas', userId], refetchType: 'none' }),
  });
  const [galat, setGalat] = useState('');
  const [tunggu, setTunggu] = useState(null);
  const [buang, setBuang] = useState(null); // pindah murid yang menunggu persetujuan membuang isian
  const [infoUsang, setInfoUsang] = useState(false);
  const kotak = useRef(null);
  const m = siswaId ? isian.murid.find((x) => String(x.id) === siswaId) ?? null : null;
  const tugas = data?.tugas;
  const kertas = tugas?.submission_mode === 'TEXT';
  const siap = Boolean(data);
  const draf = tugas?.status === 'DRAFT';
  const mati = !m || bacaSaja || m.terkunci || isian.mengirim;
  const difokus = useRef(null);

  useEffect(() => {
    if (!siap || draf) return;
    if (kertas) { onKertas(); return; }
    if (!siswaId) onAntre(isian.murid, tugas);
    // Murid bisa hilang dari daftar sesudah dimuat ulang.
    else if (!m) onMaju({});
  }, [siap, kertas, siswaId, Boolean(m)]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { setGalat(''); setInfoUsang(false); }, [siswaId, siap]);

  // Sesudah bentrok, pesan "tersimpan" milik murid sebelumnya tidak berlaku lagi di kartu ini.
  const bentrok = Boolean(isian.konflik);
  useEffect(() => { if (bentrok) setInfoUsang(true); }, [bentrok]);

  // Sekali per murid, sesudah kotaknya aktif: kotak yang masih mati (daftar sedang dimuat ulang) tidak bisa difokus.
  useEffect(() => {
    if (!siswaId || mati || difokus.current === siswaId || !window.matchMedia?.('(min-width:768px)').matches) return;
    const input = kotak.current?.querySelector('input');
    if (!input) return;
    difokus.current = siswaId;
    input.focus({ preventScroll: true });
    input.select();
  }, [siswaId, mati]);

  // Maju hanya sesudah server menerima simpanan ini, bukan hasil simpanan sebelumnya.
  useEffect(() => {
    if (!tunggu || isian.hasil === tunggu.sebelum || !isian.hasil) return;
    setTunggu(null);
    // `sudahSama`: sesudah bentrok, angka yang diisi ternyata sudah tersimpan.
    if (isian.hasil.jenis === 'berhasil' || isian.hasil.sudahSama) onMaju({ info: tunggu.info, kunci: tunggu.kunci });
  }, [isian.hasil]); // eslint-disable-line react-hooks/exhaustive-deps

  const judul = tugas?.judul ?? 'Beri nilai';
  const sub = tugas ? [tugas.mata_pelajaran, tugas.kelas].filter(Boolean).join(' ') : '';
  const kepala = <KepalaTugas judul={judul} sub={sub} kembali={kembali} />;

  if (kueri.isError && !data) {
    return <>{kepala}<GalatKp judul="Daftar pengumpulan belum bisa dimuat" pesan={uraiGalatNilai(kueri.error).pesan} onUlang={() => kueri.refetch()} /></>;
  }
  if (draf) {
    return (
      <>
        {kepala}
        <Kosong judul="Tugas masih draf" pesan="Tugas ini belum bisa dinilai.">
          <Link className="btn-s tg-tautbtn" to={kembali.ke} state={kembali.state}>Kembali</Link>
        </Kosong>
      </>
    );
  }
  if (!data || !m || kertas) return <>{kepala}<Memuat tinggi={[320, 200]} /></>;

  const semesterTerkunci = kueri.data?.meta?.semester_terkunci === true;
  const kkm = batasBerlaku(tugas);
  const asal = asalBatas(tugas);
  const status = keteranganNilai(m.isiAngka, { kkm, maks });
  const bernilai = isian.murid.filter((x) => x.angka !== null && x.angka !== undefined);
  const rata = rataKelas(bernilai.map((x) => x.angka), { maks });
  // "Murid sebelumnya" dan "Lewati" tidak membuang isian tanpa bertanya.
  const pindahMurid = (aksi) => {
    const jalan = () => { setBuang(null); setTunggu(null); setGalat(''); isian.batalkan(); aksi(); };
    if (m.berubah) setBuang(() => jalan);
    else jalan();
  };

  const lanjut = () => {
    if (mati) return;
    const salah = galatLanjut(m.isiAngka, maks);
    setGalat(salah);
    if (salah) return;
    const kunci = `${tugasId}:${m.id}`;
    const pesan = `Nilai ${m.nama} tersimpan: ${m.isiAngka}.`;
    // Tanpa perubahan tidak ada simpanan, jadi tidak dihitung "sudah dinilai".
    if (!m.berubah) { onMaju({}); return; }
    setTunggu({ sebelum: isian.hasil, info: pesan, kunci });
    isian.simpan();
  };

  return (
    <>
      {kepala}
      {bacaSaja && (
        <div className="gp-note mute" role="status">
          <p>{alasanBacaSaja({ terkunci: semesterTerkunci, status: tugas.status, bisaDiisi: tugas.bisa_diisi })}</p>
        </div>
      )}
      <div className="tg-fokus">
        <section className="kt tg-jw" aria-labelledby="tg-jawaban">
          <h2 id="tg-jawaban">Jawaban</h2>
          <Jawaban m={m} />
        </section>
        <section className="kt tg-isn" aria-label={`Nilai ${m.nama}`} ref={kotak}>
          <div className="tg-maju">
            <span>{`Murid ${nomor} dari ${jumlah}`}</span>
            <span className="tg-bar" aria-hidden="true"><i style={{ width: `${Math.round(((nomor - 1) / jumlah) * 100)}%` }} /></span>
          </div>
          {info && !infoUsang && <p className="tg-info" role="status"><IconCheck size={16} stroke={2.4} aria-hidden="true" /><span>{info}</span></p>}
          <div>
            <h2>{m.nama}</h2>
            <p className="tg-ket">
              {m.submitted_at ? `Dikumpulkan ${waktuDiZona(m.submitted_at, zona)}${m.is_late ? ' (terlambat)' : ''}` : 'Belum mengumpulkan'}
            </p>
          </div>
          <div className={`tg-fld${status.bawah ? ' bawah' : ''}`}>
            <span aria-hidden="true">Nilai</span>
            <div className="tg-skor">
              <KotakNilai
                className="tg-besar" label="Nilai" kktp={kkm} maks={maks} value={m.isiAngka} disabled={mati} aria-describedby="tg-st"
                onUbah={(v) => { setGalat(''); isian.ubahAngka(m.id, v.trim()); }}
                onKeyDown={(e) => {
                  if (e.key !== 'Enter' || e.nativeEvent?.isComposing) return;
                  e.preventDefault();
                  lanjut();
                }}
              />
              <span>{`dari ${maks}`}</span>
            </div>
            <p className={`tg-st${status.bawah ? ' bawah' : ''}`} id="tg-st">{status.teks}</p>
            {galat && <small className="tg-galat" role="alert">{galat}</small>}
          </div>
          <dl className="tg-patok">
            <div><dt>KKTP</dt><dd>{kkm ?? '-'}</dd></div>
            <div><dt>Rata-rata kelas</dt><dd>{rata === null ? '-' : tampilAngka(rata)}</dd></div>
            <div><dt>Sudah dinilai</dt><dd>{`${bernilai.length} murid`}</dd></div>
          </dl>
          {asal && <p className="tg-ket">{asal}</p>}
          <label className="tg-fld">
            <span>Catatan (opsional)</span>
            <textarea
              className="txa" rows={3} maxLength={MAKS_HURUF_CATATAN} placeholder="Terlihat oleh murid dan wali" value={m.isiCatatan}
              disabled={mati} onChange={(e) => isian.ubahCatatan(m.id, e.target.value)}
            />
          </label>
          {isian.hasil?.jenis === 'galat' && <div className="kx-er" role="alert">{isian.hasil.pesan}</div>}
          <div className="tg-bawah">
            <button type="button" className="btn-p tg-lebar" disabled={mati} onClick={lanjut}>{isian.mengirim ? 'Menyimpan...' : 'Simpan dan lanjut'}</button>
          </div>
          <div className="tg-dua">
            {nomor > 1
              ? <button type="button" className="btn-t" disabled={isian.mengirim} onClick={() => pindahMurid(onMundur)}>Murid sebelumnya</button>
              : <span />}
            <button
              type="button" className="btn-t" disabled={isian.mengirim}
              // Yang sudah bernilai tidak menunggu apa pun, dan tidak ada simpanan baru untuk dihitung.
              onClick={() => pindahMurid(() => onMaju(m.angka === null || m.angka === undefined ? { lewati: true, kunci: `${tugasId}:${m.id}` } : {}))}
            >
              Lewati
            </button>
          </div>
        </section>
      </div>
      <DialogNilai isian={isian} />
      <DialogTinggalkan
        tahan={{ ditahan: buang !== null, tetap: () => setBuang(null), tinggalkan: () => buang?.() }}
        keterangan={`Nilai atau catatan ${m.nama} belum disimpan dan akan hilang.`}
      />
    </>
  );
};

LembarNilai.propTypes = {
  api: PropTypes.object.isRequired,
  userId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  tugasId: PropTypes.string.isRequired,
  siswaId: PropTypes.string,
  nomor: PropTypes.number.isRequired,
  jumlah: PropTypes.number.isRequired,
  info: PropTypes.string,
  kembali: PropTypes.shape({ ke: PropTypes.string.isRequired, teks: PropTypes.string.isRequired, state: PropTypes.object }).isRequired,
  zona: PropTypes.string,
  onAntre: PropTypes.func.isRequired,
  onMaju: PropTypes.func.isRequired,
  onMundur: PropTypes.func.isRequired,
  /** Tugas dikerjakan di kertas: dinilai di rincian, bukan satu per satu. */
  onKertas: PropTypes.func.isRequired,
};

export default LembarNilai;
