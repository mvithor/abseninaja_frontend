// Absensi murid satu sesi: ringkasan, pencarian, pilihan H/I/S/TK dan catatan per murid, lalu simpan (isian pertama).
// Yang sudah tersimpan hanya dilihat. Semua keputusan ada di useAbsensiSesi dan aturanAbsensi.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { GalatKp } from 'src/apps/kepala-sekolah/desain/Kartu';
import KartuGuru from 'src/apps/guru-sekolah/desain/KartuGuru';
import IkonGuru from 'src/apps/guru-sekolah/desain/IkonGuru';
import TagGuru from 'src/apps/guru-sekolah/desain/TagGuru';
import useSisaJeda from 'src/apps/guru-sekolah/arsip/useSisaJeda';
import {
  NAMA_STATUS, STATUS_PILIH, belumDipilih, catatanMurid, pilihanMurid, rincianJam, ringkasan,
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
        <PesanSimpan hasil={a.hasil} />
      </KartuGuru>
    );
  }

  const lihat = a.mode === 'lihat';
  const angka = ringkasan(a.murid, a.draf, a.peta);
  const kata = cari.trim().toLowerCase();
  const tampil = kata ? a.murid.filter((m) => m.nama.toLowerCase().includes(kata)) : a.murid;
  const bebas = a.murid.filter((m) => !m.terkunci);
  const semuaDipilih = bebas.length > 0 && bebas.every((m) => pilihanMurid(m, a.draf, a.peta) === 'H');
  const bacaSaja = Boolean(a.bacaSaja);
  const terkunci = bacaSaja || Boolean(a.ditahan || !a.peta.lengkap || a.tertutupKarena);
  // Jam tanpa baris absensi disebut, supaya blok sebagian terisi tidak terbaca sudah lengkap.
  const jamKosong = !lihat || angka.total === 0 ? []
    : a.jamIds.filter((id) => !a.murid.some((m) => m.baris?.some((b) => b.jam === id)));

  return (
    <KartuGuru id="gr-abs" judul="Absensi murid" ikon="users" sub={`${angka.total} murid · ${lihat ? 'sudah tersimpan' : 'belum disimpan'}`}>
      {a.data.isError && <div className="kx-er" role="alert">Pembaruan terakhir gagal; yang tampil data sebelumnya.</div>}
      {!lihat && a.ditahan && (
        <div className="gp-note mute" role="status"><p>Absensi tidak bisa diisi: status kehadiran guru hari ini Izin atau Sakit.</p></div>
      )}
      {!lihat && !a.peta.lengkap && (
        <div className="gp-note mute" role="status"><p>Status H, I, S, dan TK belum lengkap di master status. Hubungi admin sekolah.</p></div>
      )}
      {a.tertutupKarena && <div className="gp-note mute" role="status"><p>{a.tertutupKarena}</p></div>}
      {jamKosong.length > 0 && (
        <div className="gp-note mute" role="status"><p>{`Jam ke ${jamKosong.map(a.keJam).join(', ')} belum berisi absensi. Lengkapi lewat aplikasi ponsel.`}</p></div>
      )}

      {angka.total === 0 && <div className="kx-ok"><b>Belum ada murid</b><span>Daftar murid kelas ini kosong.</span></div>}

      {angka.total > 0 && (
        <>
          <div className="ia-ringkas" aria-live="polite">
            {STATUS_PILIH.map((l) => <span key={l} className={`ia-n ia-${l}`}><b>{angka[l]}</b>{NAMA_STATUS[l]}</span>)}
            {angka.belum > 0 && <span className="ia-n"><b>{angka.belum}</b>{lihat ? 'Belum diisi' : 'Belum dipilih'}</span>}
          </div>
          <div className="ia-alat">
            <label className="kq">
              <IkonGuru nama="search" s={16} w={2} />
              <input className="inp" type="search" placeholder="Cari nama murid" aria-label="Cari nama murid" value={cari} onChange={(e) => setCari(e.target.value)} />
            </label>
            {!terkunci && (
              <button type="button" className="bt" disabled={a.mengirim} onClick={() => a.semuaHadir(semuaDipilih)}>
                {semuaDipilih ? 'Kosongkan pilihan' : 'Tandai semua hadir'}
              </button>
            )}
          </div>
          <ul className="ia-daftar">
            {tampil.map((m) => {
              const label = pilihanMurid(m, a.draf, a.peta);
              const catatan = catatanMurid(m, a.draf);
              // Nama status asli ditampilkan bila berbeda dari pilihan H, I, S, TK (mis. Terlambat).
              const asli = lihat && !belumDipilih(m, a.draf) ? a.peta.nama[String(m.statusId)] : null;
              const lain = asli && asli !== NAMA_STATUS[label] ? asli : null;
              const perJam = lihat ? rincianJam(m, a.peta, a.keJam) : '';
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
                          disabled={m.terkunci || a.mengirim || bacaSaja} onClick={() => a.pilih(m, l)}
                        >
                          {l}
                        </button>
                      ))}
                    </div>
                    {!m.terkunci && !bacaSaja && (
                      <button type="button" className="bt tolak" aria-expanded={Boolean(bukaCatatan[m.id] || catatan)} onClick={() => setBukaCatatan((b) => ({ ...b, [m.id]: !b[m.id] }))}>
                        Catatan
                      </button>
                    )}
                  </div>
                  {!m.terkunci && !bacaSaja && (bukaCatatan[m.id] || catatan) && (
                    <input
                      className="inp ia-cat" type="text" aria-label={`Catatan ${m.nama}`} placeholder="Catatan untuk murid ini" value={catatan}
                      disabled={a.mengirim} onChange={(e) => a.tulisCatatan(m, e.target.value)}
                    />
                  )}
                  {(m.terkunci || bacaSaja) && catatan && <p className="ia-ket">{catatan}</p>}
                  {perJam && <p className="ia-ket">{`${perJam}.`}</p>}
                </li>
              );
            })}
          </ul>
          {tampil.length === 0 && <div className="kx-ok"><span>Tidak ada murid dengan nama itu.</span></div>}
        </>
      )}

      <PesanSimpan hasil={a.hasil} />

      {angka.total > 0 && !bacaSaja && (
        <div className="ia-kaki">
          <button type="button" className="btn-p" disabled={a.mengirim || sisa > 0 || terkunci} onClick={a.kirimPertama}>
            {a.mengirim ? 'Menyimpan...' : sisa > 0 ? `Coba lagi dalam ${sisa} detik` : 'Simpan absensi'}
          </button>
        </div>
      )}
    </KartuGuru>
  );
};

PanelAbsensi.propTypes = { a: PropTypes.object.isRequired };

export default PanelAbsensi;
