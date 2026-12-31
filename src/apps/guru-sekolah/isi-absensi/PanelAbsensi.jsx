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
  NAMA_STATUS, STATUS_PILIH, belumDipilih, catatanMurid, pilihanMurid, rincianJam, ringkasan, ringkasanJam,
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
  const bacaSaja = Boolean(a.bacaSaja);
  const terkunci = bacaSaja || (masuk && Boolean(a.ditahan || !a.peta.lengkap || a.tertutupKarena));
  const keJam = a.keJam ?? ((id) => a.jamIds.indexOf(id) + 1);
  // Jam tanpa baris absensi disebut, supaya blok sebagian terisi tidak terbaca sudah lengkap.
  const muridBlok = a.muridBlok ?? a.murid;
  const jamKosong = masuk || muridBlok.length === 0 ? []
    : a.jamIds.filter((id) => !muridBlok.some((m) => m.baris?.some((b) => b.jam === id)));
  // Tanpa keadaan per jam dari server, jam tanpa baris ditawarkan dan server yang memutuskan (sama dengan ponsel).
  const dapatDilengkapi = a.tanpaIsiBaru ? [] : jamKosong.filter((id) => !a.jam || a.jam.find((j) => j.id === id)?.bisaAbsensi);
  const tertutup = jamKosong.filter((id) => !dapatDilengkapi.includes(id));
  const digantikan = Boolean(a.digantikan);
  const sebagianTerisi = !digantikan && masuk && Boolean(a.melengkapi || a.jam?.some((j) => j.absensi));
  const daftarKe = (ids) => ids.map(keJam).join(', ');
  // Blok lebih dari satu jam: cakupan tulisan disebut sebelum disimpan, juga bila nilainya sama di semua jam.
  const jamBerisi = masuk ? [] : a.jamIds.filter((id) => !jamKosong.includes(id) && (!a.jamPilih || id === a.jamPilih));
  const banyakJam = !masuk && a.jamIds.length > 1 && jamBerisi.length > 0;
  const akan = new Map((banyakJam ? a.akanBerubah ?? [] : []).map((x) => [String(x.id), x.ke]));
  const jamDiubah = [...new Set([...akan.values()].flat())].sort((x, y) => x - y);
  const perJamRingkas = banyakJam ? ringkasanJam(a.murid, a.draf, a.peta, jamBerisi) : null;

  const pilihanJam = a.pilihanJam ?? [];
  const adaPilihanJam = !bacaSaja && (pilihanJam.length > 1 || Boolean(a.jamPilih));
  const labelSemua = pilihanJam.length === a.jamIds.length ? 'Seluruh blok' : masuk ? 'Semua jam kosong' : 'Semua jam terisi';
  const tombolJam = (id, teks) => (
    <button
      key={id ?? 'semua'} type="button" aria-pressed={(a.jamPilih ?? null) === id}
      disabled={(a.jamPilih ?? null) !== id && (a.mengirim || a.kotor)} onClick={() => a.gantiJam(id)}
    >
      {teks}
    </button>
  );

  return (
    <KartuGuru id="gr-abs" judul="Absensi murid" ikon="users" sub={`${angka.total} murid · ${digantikan ? 'hanya dapat dilihat' : masuk ? 'belum disimpan' : 'sudah tersimpan'}`}>
      {a.data.isError && <div className="kx-er" role="alert">Pembaruan terakhir gagal; yang tampil data sebelumnya.</div>}
      {a.alasanBacaSaja && <div className="gp-note mute" role="status"><p>{a.alasanBacaSaja}</p></div>}
      {masuk && a.ditahan && (
        <div className="gp-note mute" role="status"><p>Absensi tidak bisa diisi: status kehadiran guru hari ini Izin atau Sakit.</p></div>
      )}
      {!a.peta.lengkap && (
        <div className="gp-note mute" role="status"><p>Status H, I, S, dan TK belum lengkap di master status. Hubungi admin sekolah.</p></div>
      )}

      {!digantikan && masuk && a.tertutupKarena && !sebagianTerisi && <div className="gp-note mute" role="status"><p>{a.tertutupKarena}</p></div>}
      {sebagianTerisi && (
        <div className="gp-note mute ia-lengkapi" role="status">
          <p>{a.tertutupKarena || `Mengisi jam ke ${daftarKe(a.sasaran)} saja. Jam yang sudah berisi tidak berubah.`}</p>
          <button type="button" className="bt" disabled={a.mengirim || a.kotor} onClick={() => a.gantiMode('ubah')}>Lihat jam yang sudah diisi</button>
        </div>
      )}
      {dapatDilengkapi.length > 0 && (
        <div className="gp-note mute ia-lengkapi" role="status">
          <p>{`Jam ke ${daftarKe(dapatDilengkapi)} belum berisi absensi.`}</p>
          <button type="button" className="bt" disabled={a.mengirim || a.kotor} onClick={() => a.gantiMode('masuk', dapatDilengkapi)}>{`Lengkapi jam ke ${daftarKe(dapatDilengkapi)}`}</button>
        </div>
      )}
      {!digantikan && tertutup.length > 0 && (
        <div className="gp-note mute" role="status"><p>{`Jam ke ${daftarKe(tertutup)} belum berisi absensi${a.riwayat ? ' dan tidak dapat diisi dari riwayat.' : '. Lengkapi lewat aplikasi ponsel.'}`}</p></div>
      )}

      {adaPilihanJam && (
        <>
          <div className="seg ia-jam" role="group" aria-label={masuk ? 'Jam yang diisi' : 'Jam yang diubah'}>
            {tombolJam(null, labelSemua)}
            {pilihanJam.map((id) => tombolJam(id, `Jam ke ${keJam(id)}`))}
          </div>
          {a.kotor && <p className="ia-ket ia-cakupan">Simpan atau batalkan perubahan dulu untuk berganti jam.</p>}
          {masuk && a.jamPilih && !sebagianTerisi && (
            <p className="ia-ket ia-cakupan">{`Mengisi jam ke ${keJam(a.jamPilih)} saja. Jam lain tidak ikut diisi.`}</p>
          )}
        </>
      )}

      {angka.total === 0 && <div className="kx-ok"><b>Belum ada murid</b><span>Daftar murid kelas ini kosong.</span></div>}

      {angka.total > 0 && (
        <>
          {perJamRingkas ? perJamRingkas.map((r) => (
            <div key={r.jam} className="ia-ringkas" aria-live="polite">
              <span className="ia-n">{`Jam ke ${keJam(r.jam)}`}</span>
              {STATUS_PILIH.map((l) => <span key={l} className={`ia-n ia-${l}`}><b>{r[l]}</b>{NAMA_STATUS[l]}</span>)}
            </div>
          )) : (
            <div className="ia-ringkas" aria-live="polite">
              {STATUS_PILIH.map((l) => <span key={l} className={`ia-n ia-${l}`}><b>{angka[l]}</b>{NAMA_STATUS[l]}</span>)}
              {angka.belum > 0 && <span className="ia-n"><b>{angka.belum}</b>Belum dipilih</span>}
            </div>
          )}
          {banyakJam && !bacaSaja && <p className="ia-ket ia-cakupan">{`Pilihan di sini berlaku untuk jam ke ${daftarKe(jamBerisi)}.`}</p>}
          <div className="ia-alat">
            <label className="kq">
              <IkonGuru nama="search" s={16} w={2} />
              <input className="inp" type="search" placeholder="Cari nama murid" aria-label="Cari nama murid" value={cari} onChange={(e) => setCari(e.target.value)} />
            </label>
            {masuk && !terkunci && (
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
              const perJam = masuk ? '' : rincianJam(m, a.peta, keJam);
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
                    {/* Baris terkunci tetap memesan tempat tombol, supaya pilihan status sejajar dengan baris lain. */}
                    {m.terkunci ? <span className="bt tolak ia-ganjal" aria-hidden="true">Catatan</span> : (
                      <button type="button" className="bt tolak" aria-expanded={Boolean(bukaCatatan[m.id] || catatan)} onClick={() => setBukaCatatan((b) => ({ ...b, [m.id]: !b[m.id] }))}>
                        Catatan
                      </button>
                    )}
                  </div>
                  {!m.terkunci && (bukaCatatan[m.id] || catatan) && (
                    <input
                      className="inp ia-cat" type="text" aria-label={`Catatan ${m.nama}`} placeholder="Catatan untuk murid ini" value={catatan}
                      disabled={a.mengirim || bacaSaja} onChange={(e) => a.tulisCatatan(m, e.target.value)}
                    />
                  )}
                  {m.terkunci && catatan && <p className="ia-ket">{catatan}</p>}
                  {akan.has(String(m.id)) && <p className="ia-ket"><b>{`Akan diubah: jam ke ${akan.get(String(m.id)).join(', ')}.`}</b></p>}
                  {perJam && <p className="ia-ket">{`${perJam}.${m.terkunci || bacaSaja ? '' : ' Mengubah di sini mengganti semua jam.'}`}</p>}
                </li>
              );
            })}
          </ul>
          {tampil.length === 0 && <div className="kx-ok"><span>Tidak ada murid dengan nama itu.</span></div>}
        </>
      )}

      {a.beda && (
        <div className="kx-er ia-beda" role="alert">
          <div><b>Sudah diisi dengan data lain</b>{a.bedaSelesai ? 'Murid yang berbeda tidak diubah:' : 'Nilai tersimpan tidak ditimpa. Murid yang berbeda:'}</div>
          <ul>
            {a.beda.map((b) => (
              <li key={b.id}>
                <b>{b.nama}</b>
                {` · ${b.jam.map((j) => `jam ke ${j.ke}: tersimpan ${j.nilai}`).join('; ')}`}, isian {b.isian}.
                {b.harian && ' Terkunci absensi harian, tidak dapat diganti.'}
              </li>
            ))}
          </ul>
          {!a.bedaSelesai && (
            <button type="button" className="bt" disabled={a.mengirim || sisa > 0 || bacaSaja} onClick={a.simpanSisanya}>Simpan murid lain</button>
          )}
        </div>
      )}

      {a.selisih && (
        <div className="kx-er ia-beda" role="alert">
          <div><b>Sudah diubah di tempat lain</b>Nilai yang akan diganti:</div>
          <ul>
            {a.selisih.map((s) => (
              <li key={s.id}>
                <b>{s.nama}</b>
                {s.jam.map((j) => ` · jam ke ${j.ke}: dulu ${j.dulu}, sekarang ${j.kini}`).join('')}
              </li>
            ))}
          </ul>
        </div>
      )}

      <PesanSimpan hasil={a.hasil} />

      {angka.total > 0 && !bacaSaja && (
        <div className="ia-kaki">
          {(!masuk || adaPilihanJam || (sebagianTerisi && a.tertutupKarena)) && a.kotor && (
            <button type="button" className="btn-t" disabled={a.mengirim} onClick={a.batalkan}>Batalkan perubahan</button>
          )}
          {jamDiubah.length > 0 && (
            <p className="ia-ket">{`Yang akan diubah saat disimpan: jam ke ${jamDiubah.join(', ')} (${akan.size} murid).`}</p>
          )}
          {(!a.beda || a.bedaSelesai) && (
            <button
              type="button" className="btn-p" disabled={a.mengirim || sisa > 0 || terkunci || (!masuk && !a.kotor)}
              onClick={masuk ? a.kirimPertama : a.simpanPerubahan}
            >
              {a.mengirim ? 'Menyimpan...' : sisa > 0 ? `Coba lagi dalam ${sisa} detik` : masuk ? 'Simpan absensi' : a.selisih ? 'Ganti dan simpan' : 'Simpan perubahan'}
            </button>
          )}
        </div>
      )}
    </KartuGuru>
  );
};

PanelAbsensi.propTypes = { a: PropTypes.object.isRequired };

export default PanelAbsensi;
