// Jurnal satu sesi: materi, catatan peristiwa, tujuan pembelajaran (paling banyak sesuai server), dan kegiatan. Daftar
// TP dan kegiatan dari server. Ringkasan murid tidak hadir diambil dari absensi yang sudah dimuat, tanpa permintaan baru.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { GalatKp } from 'src/apps/kepala-sekolah/desain/Kartu';
import DialogLaporan from 'src/apps/kepala-sekolah/laporan/DialogLaporan';
import KartuGuru from 'src/apps/guru-sekolah/desain/KartuGuru';
import useSisaJeda from 'src/apps/guru-sekolah/arsip/useSisaJeda';
import { KEGIATAN_LAINNYA, MAKS_LAINNYA, daftarTp, ringkasIsian } from './aturanJurnal.js';
import { uraiGalat } from './galatIsi.js';
import PesanSimpan from './PesanSimpan';

// Daftar pilihan tidak terbaca oleh bukan pembuat; kegiatan tersimpan tetap ditampilkan dari detail jurnal.
const namaKegiatan = (isian) => isian.kegiatan.map((k) => {
  const nama = `${k.charAt(0).toUpperCase()}${k.slice(1).replace(/_/g, ' ')}`;
  return k === KEGIATAN_LAINNYA && isian.lainnya ? `${nama} (${isian.lainnya})` : nama;
}).join(', ');

const PanelJurnal = ({ j, edit, tidakHadir = null }) => {
  const [dialogTp, setDialogTp] = useState(false);
  const sisa = useSisaJeda(j.hasil?.detik, j.hasil);
  const galat = j.pilihan.error ?? j.detail.error;

  if (!j.siap) {
    return (
      <KartuGuru id="gr-jur" judul="Jurnal mengajar" ikon="book">
        {galat ? (
          <GalatKp judul="Jurnal belum bisa dimuat" pesan={uraiGalat(galat).pesan} onUlang={() => { j.pilihan.refetch(); if (edit) j.detail.refetch(); }} />
        ) : (
          <div className="gr-sk" aria-busy="true">
            <span className="sk" style={{ height: 96, borderRadius: 12 }} />
            <span className="sk" style={{ height: 96, borderRadius: 12 }} />
          </div>
        )}
      </KartuGuru>
    );
  }

  const { bab, kegiatan, maksTp } = j.pilihan.data;
  const terpilih = [...daftarTp(j.pilihan.data).filter((t) => j.isi.tp.includes(t.id)), ...j.tpBasi.map((t) => ({ ...t, basi: !j.pilihanTerkunci }))];
  const penuh = j.isi.tp.length >= maksTp;
  const bacaSaja = Boolean(j.bacaSaja);
  const tidakBisa = j.mengirim || bacaSaja;

  return (
    <KartuGuru id="gr-jur" judul="Jurnal mengajar" ikon="book" sub={edit ? 'Sudah tersimpan' : 'Belum disimpan'}>
      {tidakHadir && (
        <div className="ia-absen">
          <b>Murid tidak hadir: {tidakHadir.length}</b>
          {tidakHadir.length > 0 && <p>{tidakHadir.map((t) => `${t.nama} (${t.status})`).join(', ')}</p>}
        </div>
      )}

      {j.alasanTerkunci && <div className="gp-note mute" role="status"><p>{j.alasanTerkunci}</p></div>}

      {j.tertunda && (
        <div className="kx-er ia-beda" role="alert">
          <div>
            <b>Isian yang belum dikirim</b>
            {bacaSaja && 'Isian ini tidak dapat dikirim karena sesi hanya dapat dilihat.'}
            {!bacaSaja && (j.tertundaBoleh
              ? 'Pakai isian ini hanya bila memang akan menggantikan yang tampil di bawah.'
              : 'Jurnal jam yang tadi diisi belum bisa dibuka di sini, jadi isian ini tidak dapat dipakai. Periksa lewat aplikasi ponsel.')}
          </div>
          <ul>
            {ringkasIsian(j.tertunda, j.pilihan.data, Object.keys(j.tertunda)).map(([label, nilai]) => <li key={label}>{`${label}: ${nilai}`}</li>)}
          </ul>
          {!bacaSaja && <button type="button" className="bt" disabled={!j.tertundaBoleh || j.mengirim} onClick={j.pakaiTertunda}>Pakai isian ini</button>}
          <button type="button" className="bt tolak" disabled={j.mengirim} onClick={j.buangTertunda}>Buang isian ini</button>
        </div>
      )}

      {j.selisih && (
        <div className="kx-er ia-beda" role="alert">
          <div><b>Sudah diubah di tempat lain</b>Yang tersimpan sekarang dan akan diganti:</div>
          <ul>
            {ringkasIsian(j.awal, j.pilihan.data, j.selisih).map(([label, nilai]) => <li key={label}>{`${label}: ${nilai}`}</li>)}
          </ul>
        </div>
      )}

      {(terpilih.length > 0 || (j.bolehPilihan && bab.length > 0)) && (
        <div className="ia-bidang">
          <span className="ia-label">Tujuan pembelajaran (paling banyak {maksTp}{bab.length > 0 ? ', opsional' : ''})</span>
          {terpilih.length > 0 && (
            <ul className="ia-tp">
              {terpilih.map((t) => (
                <li key={t.id}>
                  <span><b>{t.kode}</b> {t.rumusan}{t.basi && ' (tidak lagi ada di daftar)'}</span>
                  {j.bolehPilihan && (
                    <button type="button" className="bt tolak" disabled={tidakBisa} onClick={() => j.alihTp(t.id)}>Lepas</button>
                  )}
                </li>
              ))}
            </ul>
          )}
          {j.bolehPilihan && bab.length > 0 && (
            <button type="button" className="btn-s" disabled={tidakBisa} onClick={() => setDialogTp(true)}>Pilih tujuan pembelajaran</button>
          )}
        </div>
      )}

      <label className="pg-fa">
        {daftarTp(j.pilihan.data).length > 0 ? 'Materi pembelajaran (boleh kosong bila TP dipilih)' : 'Materi pembelajaran'}
        <textarea value={j.isi.materi} disabled={tidakBisa} onChange={(e) => j.ubah({ materi: e.target.value })} />
      </label>
      <label className="pg-fa">
        Catatan peristiwa (opsional)
        <textarea value={j.isi.catatan} disabled={tidakBisa} onChange={(e) => j.ubah({ catatan: e.target.value })} />
      </label>

      {kegiatan.length > 0 && (
        <div className="ia-bidang" role="group" aria-label="Kegiatan pembelajaran">
          <span className="ia-label">Kegiatan pembelajaran (opsional)</span>
          <div className="ia-kegiatan">
            {kegiatan.map((k) => (
              <button
                key={k.kode} type="button" className="ia-pil" aria-pressed={j.isi.kegiatan.includes(k.kode)}
                disabled={!j.bolehPilihan || j.mengirim} onClick={() => j.alihKegiatan(k.kode)}
              >
                {k.label}
              </button>
            ))}
          </div>
          {j.isi.kegiatan.includes(KEGIATAN_LAINNYA) && (
            <input
              className="inp" type="text" maxLength={MAKS_LAINNYA} aria-label="Keterangan kegiatan lainnya" placeholder="Keterangan kegiatan lainnya"
              value={j.isi.lainnya} disabled={!j.bolehPilihan || j.mengirim} onChange={(e) => j.ubah({ lainnya: e.target.value })}
            />
          )}
        </div>
      )}
      {j.pilihanTerkunci && j.awal.kegiatan.length > 0 && <p className="ia-ket">{`Kegiatan tersimpan: ${namaKegiatan(j.awal)}`}</p>}
      {/* Berlaku bagi bukan pembuat maupun bagi pembuat jurnal lama yang ambigu; web tidak membedakan keduanya. */}
      {!j.bolehPilihan && !bacaSaja && (
        <p className="ia-ket">
          Tujuan pembelajaran dan kegiatan jurnal ini tidak dapat diubah dari akun ini. Materi dan catatan tetap dapat diubah;
          hubungi admin sekolah bila perlu.
        </p>
      )}

      <PesanSimpan hasil={j.hasil} />

      {(!bacaSaja || j.kotor) && (
        <div className="ia-kaki">
          {j.pilihanDiubah && (
            <p className="ia-ket">Tujuan pembelajaran dan kegiatan yang diubah berlaku untuk semua jurnal dari kiriman yang sama, juga bila jamnya tidak tampil di layar ini.</p>
          )}
          {edit && j.kotor && !j.tertunda && <button type="button" className="btn-t" disabled={j.mengirim} onClick={j.batalkan}>Batalkan perubahan</button>}
          {!bacaSaja && (
            <button type="button" className="btn-p" disabled={j.mengirim || sisa > 0 || Boolean(j.tertunda) || (edit && !j.kotor)} onClick={j.simpan}>
              {j.mengirim ? 'Menyimpan...' : sisa > 0 ? `Coba lagi dalam ${sisa} detik` : j.selisih ? 'Ganti dan simpan' : edit ? 'Simpan perubahan' : 'Simpan jurnal'}
            </button>
          )}
        </div>
      )}

      <DialogLaporan
        buka={dialogTp} onTutup={() => setDialogTp(false)} judul="Tujuan pembelajaran" keterangan={`Dipilih ${j.isi.tp.length} dari ${maksTp}`}
        kaki={<button type="button" className="btn-p" onClick={() => setDialogTp(false)}>Selesai</button>}
      >
        {bab.map((b) => (
          <fieldset key={b.id} className="ia-bab">
            <legend>{b.nama}</legend>
            {b.tp.map((t) => (
              <label key={t.id}>
                <input type="checkbox" checked={j.isi.tp.includes(t.id)} disabled={penuh && !j.isi.tp.includes(t.id)} onChange={() => j.alihTp(t.id)} />
                <span><b>{t.kode}</b> {t.rumusan}</span>
              </label>
            ))}
          </fieldset>
        ))}
      </DialogLaporan>
    </KartuGuru>
  );
};

PanelJurnal.propTypes = { j: PropTypes.object.isRequired, edit: PropTypes.bool.isRequired, tidakHadir: PropTypes.array };

export default PanelJurnal;
