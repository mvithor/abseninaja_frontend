// Lembar nilai satu penilaian (rancangan penilaian.js): empat kotak ringkasan yang ikut berubah saat mengetik, cari dan
// saring murid, angka dan catatan per murid, daftar yang berbeda sesudah 409, lalu bilah Simpan. Keadaannya dari
// useIsianNilai; komponen ini juga memasang dialog sebelum meninggalkan isian.
import { useState } from 'react';
import PropTypes from 'prop-types';
import DialogLaporan from 'src/apps/kepala-sekolah/laporan/DialogLaporan';
import { tampilAngka } from 'src/apps/guru-lad/rentang';
import BilahSimpan from '../desain/BilahSimpan';
import IkonGuru from '../desain/IkonGuru';
import KotakNilai from '../desain/KotakNilai';
import { statusNilai } from '../desain/aturanKotakNilai.js';
import { rataKelas } from '../desain/rataRata.js';
import DialogTinggalkan from './DialogTinggalkan';
import { MAKS_HURUF_CATATAN, teksAngka } from './aturanNilai.js';
import useFokusSesudahBentrok from './useFokusSesudahBentrok.js';

const SARING = [['semua', 'Semua'], ['belum', 'Belum dinilai'], ['bawah', 'Di bawah KKTP']];
const KOSONG_SARING = { semua: 'Tidak ada murid.', belum: 'Tidak ada lagi yang belum dinilai.', bawah: 'Tidak ada murid di bawah KKTP.' };
const ada = (x) => x !== null && x !== undefined;

const sebutNilai = (angka, catatan) => [
  ada(angka) ? `nilai ${angka}` : 'tanpa nilai',
  catatan ? `catatan "${catatan}"` : '',
].filter(Boolean).join(', ');

const DaftarNilaiMurid = ({ isian, kkm = null, bacaSaja = false, alasanBacaSaja = '', labelAngka = 'Nilai', pengumpulan = null }) => {
  const [cari, setCari] = useState('');
  const [saring, setSaring] = useState('semua');
  const [catatanBuka, setCatatanBuka] = useState({});
  const [jawab, setJawab] = useState(null);
  useFokusSesudahBentrok(Boolean(isian.konflik), isian.mengirim);
  const kata = cari.trim().toLowerCase();
  const { murid, maks, bidang } = isian;

  const status = murid.map((m) => statusNilai(m.isiAngka, { kktp: kkm, maks }));
  const skor = status.map((s) => (s.sah ? s.angka : null));
  const dinilai = skor.filter(ada).length;
  const rata = rataKelas(skor, { maks });
  const kotak = [
    ['Sudah dinilai', `${dinilai} dari ${murid.length}`],
    pengumpulan ? ['Mengumpulkan', pengumpulan.jumlah] : ['Belum dinilai', murid.length - dinilai],
    ['Rata-rata', rata === null ? '-' : tampilAngka(rata)],
    ['Di bawah KKTP', ada(kkm) ? status.filter((s) => s.bawah).length : '-'],
  ];

  // Saringan memakai angka tersimpan, supaya baris tidak hilang saat sedang diketik.
  const lolos = (m) => {
    if (kata && !m.nama.toLowerCase().includes(kata)) return false;
    // Termasuk yang tidak mengumpulkan: tugas di kertas atau luar aplikasi tetap diberi nilai di sini.
    if (saring === 'belum') return !ada(m.angka);
    if (saring === 'bawah') return ada(m.angka) && ada(kkm) && m.angka < kkm;
    return true;
  };
  const tampil = murid.filter(lolos);
  const bisaDijawab = (m) => Boolean(pengumpulan?.ada(m));
  // Jawaban yang sedang dibuka ikut pindah bersama Enter ke murid berikutnya.
  const ikutPindah = (e, id) => {
    if (e.key !== 'Enter' || jawab !== id) return;
    const berikut = tampil[tampil.findIndex((m) => m.id === id) + 1];
    setJawab(berikut && bisaDijawab(berikut) ? berikut.id : null);
  };

  return (
    <div className={`pnl ${pengumpulan ? 'pnl-tugas' : 'pnl-sesi'}`}>
      <dl className="pnl-stat">
        {kotak.map(([label, nilai]) => <div key={label}><dd>{nilai}</dd><dt>{label}</dt></div>)}
      </dl>
      <section className="kt pnl-kt">
        {bacaSaja && alasanBacaSaja && <div className="gp-note mute" role="status"><p>{alasanBacaSaja}</p></div>}
        {murid.length === 0 && <div className="kx-ok"><b>Belum ada murid</b><span>Daftar murid untuk penilaian ini kosong.</span></div>}
        {murid.length > 0 && (
          <>
            <div className="pnl-alat">
              <label className="kq">
                <IkonGuru nama="search" s={16} />
                <input className="inp" type="search" placeholder="Cari nama murid" aria-label="Cari nama murid" autoComplete="off" value={cari} onChange={(e) => setCari(e.target.value)} />
              </label>
              <div className="kx-seg" role="group" aria-label="Saring murid">
                {SARING.map(([kunci, label]) => (
                  <button key={kunci} type="button" aria-pressed={saring === kunci} onClick={() => setSaring(kunci)}>{label}</button>
                ))}
              </div>
            </div>
            <p className="pnl-ket">
              {!bacaSaja && `Isi 0 sampai ${maks}. Tombol Enter memindahkan ke murid berikutnya. `}
              Nilai TP dan rapor dilihat di LAD.
            </p>
          </>
        )}

        <div data-kn-grup="">
          {murid.length > 0 && (
            <div className="pnl-hd" aria-hidden="true">
              <span>Murid</span>
              {pengumpulan && <span>Pengumpulan</span>}
              <span>{labelAngka}</span>
              <span>Keterangan</span>
              <span>Catatan</span>
            </div>
          )}
          <ul className="pnl-ml">
            {tampil.map((m) => {
              const s = statusNilai(m.isiAngka, { kktp: kkm, maks });
              const mati = bacaSaja || m.terkunci || isian.mengirim;
              const ket = s.pesan || (m.berubah ? 'Belum disimpan' : '');
              const dibuka = jawab === m.id && bisaDijawab(m);
              const catatanTampil = Boolean(bidang.catatan && catatanBuka[m.id]);
              return (
                <li key={m.id} className={[m.berubah && 'ubah', dibuka && 'buka'].filter(Boolean).join(' ') || undefined}>
                  <b className="pnl-nm" title={m.nama}>{m.nama}</b>
                  {pengumpulan && (
                    <span className="pnl-kp">
                      {m.submitted_at ? <span>{pengumpulan.waktu(m)}</span> : <span className="pnl-belum">Belum mengumpulkan</span>}
                      {bisaDijawab(m) && (
                        <button
                          type="button" className="bt tolak" aria-expanded={dibuka}
                          aria-label={`${dibuka ? 'Tutup' : 'Lihat'} jawaban ${m.nama}`} onClick={() => setJawab(dibuka ? null : m.id)}
                        >
                          {dibuka ? 'Tutup jawaban' : 'Lihat jawaban'}
                        </button>
                      )}
                    </span>
                  )}
                  <KotakNilai
                    value={m.isiAngka} label={`${labelAngka} ${m.nama}`} kktp={kkm} maks={maks} disabled={mati} placeholder="Nilai"
                    onUbah={(teks) => isian.ubahAngka(m.id, teks)} onKeyDown={(e) => ikutPindah(e, m.id)}
                  />
                  <span className={s.pesan ? 'pnl-st salah' : 'pnl-st'} role={s.sah ? undefined : 'alert'}>{ket}</span>
                  <span className="pnl-ca">
                    {bidang.catatan && !(mati && !m.isiCatatan) && (
                      <button
                        type="button" className="bt tolak" aria-expanded={catatanTampil} aria-label={`Catatan ${m.nama}`}
                        onClick={() => setCatatanBuka((b) => ({ ...b, [m.id]: !b[m.id] }))}
                      >
                        {m.isiCatatan ? 'Ada catatan' : 'Catatan'}
                      </button>
                    )}
                  </span>
                  {dibuka && pengumpulan.isi(m)}
                  {catatanTampil && (
                    <textarea
                      className="txa pnl-cat" rows={2} maxLength={MAKS_HURUF_CATATAN} aria-label={`Isi catatan ${m.nama}`}
                      placeholder="Catatan untuk murid ini, terlihat oleh murid dan wali" value={m.isiCatatan} disabled={mati}
                      onChange={(e) => isian.ubahCatatan(m.id, e.target.value)}
                    />
                  )}
                </li>
              );
            })}
            {murid.length > 0 && tampil.length === 0 && (
              <li className="pnl-nihil">{kata ? 'Tidak ada murid dengan nama itu.' : KOSONG_SARING[saring]}</li>
            )}
          </ul>
        </div>

        {isian.hasil?.jenis === 'galat' && <div className="kx-er" role="alert">{isian.hasil.pesan}</div>}
        {isian.hasil && isian.hasil.jenis !== 'galat' && (
          <div className={`gp-note ${isian.hasil.jenis === 'berhasil' ? 'strong' : 'mute'}`} role="status"><p>{isian.hasil.pesan}</p></div>
        )}

        {!bacaSaja && murid.length > 0 && (
          <BilahSimpan
            jumlah={isian.jumlahBerubah} onSimpan={isian.simpan} onBatal={isian.batalkan} mengirim={isian.mengirim}
            ket="Nilai langsung terlihat oleh murid dan wali sesudah disimpan."
          />
        )}
      </section>

      <DialogLaporan
        buka={Boolean(isian.konflik)} onTutup={isian.tutupKonflik} judul="Nilai sudah diubah di tempat lain"
        keterangan="Belum ada yang tersimpan. Pilih nilai yang dipakai."
        kaki={(
          <>
            <button type="button" className="btn-s" disabled={isian.mengirim} onClick={isian.pakaiTersimpan}>Pakai nilai tersimpan</button>
            <button type="button" className="btn-p" disabled={isian.mengirim} onClick={isian.pakaiIsianSaya}>Pakai isian saya</button>
          </>
        )}
      >
        <ul className="pn-beda">
          {(isian.konflik ?? []).map((k) => (
            <li key={k.id}>
              <b>{k.nama}</b>
              <span>{`Tersimpan: ${sebutNilai(k.tersimpan.angka, k.tersimpan.catatan)}`}</span>
              <span>{`Isian saya: ${[
                k.isian.angka !== undefined ? `nilai ${k.isian.angka === '' ? 'dikosongkan' : k.isian.angka}` : `nilai ${teksAngka(k.tersimpan.angka) || 'kosong'} (tidak diubah)`,
                k.isian.catatan !== undefined ? `catatan "${k.isian.catatan}"` : '',
              ].filter(Boolean).join(', ')}`}</span>
            </li>
          ))}
        </ul>
      </DialogLaporan>

      <DialogLaporan
        buka={isian.tanya} onTutup={isian.batalTanya} judul="Simpan nilai pertama?" keterangan={isian.ingatPertama}
        kaki={(
          <>
            <button type="button" className="btn-t" onClick={isian.batalTanya}>Belum</button>
            <button type="button" className="btn-p" onClick={isian.lanjutSimpan}>Simpan nilai</button>
          </>
        )}
      />
      <DialogTinggalkan tahan={isian.tahan} keterangan={`Nilai ${isian.jumlahBerubah} murid belum disimpan.`} />
    </div>
  );
};

DaftarNilaiMurid.propTypes = {
  isian: PropTypes.object.isRequired,
  kkm: PropTypes.number,
  bacaSaja: PropTypes.bool,
  alasanBacaSaja: PropTypes.string,
  labelAngka: PropTypes.string,
  /** Hanya tugas: kolom pengumpulan dan jawaban di bawah nama. */
  pengumpulan: PropTypes.shape({ jumlah: PropTypes.string, waktu: PropTypes.func, ada: PropTypes.func, isi: PropTypes.func }),
};

export default DaftarNilaiMurid;
