// Absensi murid satu sesi: ringkasan, pencarian, pilihan H/I/S/TK dan catatan per murid, daftar yang berbeda sesudah
// 409, lalu simpan. Semua keputusan ada di useAbsensiSesi dan aturanAbsensi.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { GalatKp } from 'src/apps/kepala-sekolah/desain/Kartu';
import KartuGuru from 'src/apps/guru-sekolah/desain/KartuGuru';
import IkonGuru from 'src/apps/guru-sekolah/desain/IkonGuru';
import TagGuru from 'src/apps/guru-sekolah/desain/TagGuru';
import useSisaJeda from 'src/apps/guru-sekolah/arsip/useSisaJeda';
import {
  NAMA_STATUS, STATUS_PILIH, belumDipilih, catatanMurid, pilihanMurid, ringkasan,
} from './aturanAbsensi.js';
import { uraiGalat } from './galatIsi.js';
import PesanSimpan from './PesanSimpan';

const Memuat = () => (
  <div className="gr-sk" aria-busy="true">
    {[0, 1, 2, 3].map((i) => <span key={i} className="sk" style={{ height: 56, borderRadius: 12 }} />)}
  </div>
);

const PanelAbsensi = ({ a }) => {
  const [cari, setCari] = useState('');
  const [bukaCatatan, setBukaCatatan] = useState({});
  const sisa = useSisaJeda(a.hasil?.detik, a.hasil);

  const galat = a.status.error ?? a.data.error;
  if (!a.siap) {
    return (
      <KartuGuru id="gr-abs" judul="Absensi murid" ikon="users">
        {galat
          ? <GalatKp judul="Daftar murid belum bisa dimuat" pesan={uraiGalat(galat).pesan} onUlang={() => { a.status.refetch(); a.data.refetch(); }} />
          : <Memuat />}
      </KartuGuru>
    );
  }

  const masuk = a.mode === 'masuk';
  const angka = ringkasan(a.murid, a.draf, a.peta);
  const kata = cari.trim().toLowerCase();
  const tampil = kata ? a.murid.filter((m) => m.nama.toLowerCase().includes(kata)) : a.murid;
  const semuaDipilih = angka.total > 0 && angka.belum === 0 && angka.H === angka.total;
  const terkunci = masuk && (a.ditahan || !a.peta.lengkap);
  // Melengkapi jam yang kosong belum ada di web; tanpa keterangan, blok sebagian terisi terbaca sudah lengkap.
  const jamKosong = masuk || angka.total === 0 ? []
    : a.jamIds.flatMap((jam, i) => (a.murid.some((m) => m.baris?.some((b) => b.jam === jam)) ? [] : [i + 1]));

  return (
    <KartuGuru id="gr-abs" judul="Absensi murid" ikon="users" sub={`${angka.total} murid · ${masuk ? 'belum disimpan' : 'sudah tersimpan'}`}>
      {a.data.isError && <div className="kx-er" role="alert">Pembaruan terakhir gagal; yang tampil data sebelumnya.</div>}
      {masuk && a.ditahan && (
        <div className="gp-note mute" role="status"><p>Absensi tidak bisa diisi: status kehadiran guru hari ini Izin atau Sakit.</p></div>
      )}
      {!a.peta.lengkap && (
        <div className="gp-note mute" role="status"><p>Status H, I, S, dan TK belum lengkap di master status. Hubungi admin sekolah.</p></div>
      )}

      {jamKosong.length > 0 && (
        <div className="gp-note mute" role="status"><p>{`Jam ke ${jamKosong.join(', ')} belum berisi absensi. Lengkapi lewat aplikasi ponsel.`}</p></div>
      )}

      {angka.total === 0 && <div className="kx-ok"><b>Belum ada murid</b><span>Daftar murid kelas ini kosong.</span></div>}

      {angka.total > 0 && (
        <>
          <div className="ia-ringkas" aria-live="polite">
            {STATUS_PILIH.map((l) => <span key={l} className={`ia-n ia-${l}`}><b>{angka[l]}</b>{NAMA_STATUS[l]}</span>)}
            {angka.belum > 0 && <span className="ia-n"><b>{angka.belum}</b>Belum dipilih</span>}
          </div>
          <div className="ia-alat">
            <label className="kq">
              <IkonGuru nama="search" s={16} w={2} />
              <input className="inp" type="search" placeholder="Cari nama murid" aria-label="Cari nama murid" value={cari} onChange={(e) => setCari(e.target.value)} />
            </label>
            {masuk && (
              <button type="button" className="bt" disabled={a.mengirim} onClick={() => a.semuaHadir(semuaDipilih)}>
                {semuaDipilih ? 'Kosongkan pilihan' : 'Tandai semua hadir'}
              </button>
            )}
          </div>
          <ul className="ia-daftar">
            {tampil.map((m) => {
              const label = pilihanMurid(m, a.draf, a.peta);
              const catatan = catatanMurid(m, a.draf);
              const lain = !label && !belumDipilih(m, a.draf) ? a.peta.nama[String(m.statusId)] : null;
              return (
                <li key={m.id}>
                  <div className="ia-nm">
                    <b>{m.nama}</b>
                    {m.terkunci && <TagGuru nada="m" ikon="lock" teks="Absensi harian" />}
                    {m.berbedaAntarJam && <TagGuru nada="ms" ikon="alt" teks="Berbeda antar jam" />}
                    {lain && <TagGuru teks={lain} />}
                  </div>
                  <div className="ia-aksi">
                    <div className="seg" role="group" aria-label={`Status ${m.nama}`}>
                      {STATUS_PILIH.map((l) => (
                        <button
                          key={l} type="button" className={`ia-${l}`} aria-pressed={label === l} aria-label={NAMA_STATUS[l]}
                          disabled={m.terkunci || a.mengirim} onClick={() => a.pilih(m, l)}
                        >
                          {l}
                        </button>
                      ))}
                    </div>
                    {!m.terkunci && (
                      <button type="button" className="bt tolak" aria-expanded={Boolean(bukaCatatan[m.id] || catatan)} onClick={() => setBukaCatatan((b) => ({ ...b, [m.id]: !b[m.id] }))}>
                        Catatan
                      </button>
                    )}
                  </div>
                  {!m.terkunci && (bukaCatatan[m.id] || catatan) && (
                    <input
                      className="inp ia-cat" type="text" aria-label={`Catatan ${m.nama}`} placeholder="Catatan untuk murid ini" value={catatan}
                      disabled={a.mengirim} onChange={(e) => a.tulisCatatan(m, e.target.value)}
                    />
                  )}
                  {m.terkunci && catatan && <p className="ia-ket">{catatan}</p>}
                </li>
              );
            })}
          </ul>
          {tampil.length === 0 && <div className="kx-ok"><span>Tidak ada murid dengan nama itu.</span></div>}
        </>
      )}

      {a.beda && (
        <div className="kx-er ia-beda" role="alert">
          <div><b>Sudah diisi dengan data lain</b>Nilai tersimpan tidak ditimpa. Murid yang berbeda:</div>
          <ul>
            {a.beda.map((b) => (
              <li key={b.id}>
                <b>{b.nama}</b>
                {b.jam.length > 0 && ` · jam ke ${b.jam.join(', ')}`}: tersimpan {b.tersimpan}, isian {b.isian}.
                {b.harian && ' Terkunci absensi harian, tidak dapat diganti.'}
              </li>
            ))}
          </ul>
          <button type="button" className="bt" disabled={a.mengirim || sisa > 0} onClick={a.simpanSisanya}>Simpan murid lain</button>
        </div>
      )}

      <PesanSimpan hasil={a.hasil} />

      {angka.total > 0 && (
        <div className="ia-kaki">
          {!masuk && a.kotor && (
            <button type="button" className="btn-t" disabled={a.mengirim} onClick={a.batalkan}>Batalkan perubahan</button>
          )}
          {!a.beda && (
            <button
              type="button" className="btn-p" disabled={a.mengirim || sisa > 0 || terkunci || (!masuk && !a.kotor)}
              onClick={masuk ? a.kirimPertama : a.simpanPerubahan}
            >
              {a.mengirim ? 'Menyimpan...' : sisa > 0 ? `Coba lagi dalam ${sisa} detik` : masuk ? 'Simpan absensi' : 'Simpan perubahan'}
            </button>
          )}
        </div>
      )}
    </KartuGuru>
  );
};

PanelAbsensi.propTypes = { a: PropTypes.object.isRequired };

export default PanelAbsensi;
