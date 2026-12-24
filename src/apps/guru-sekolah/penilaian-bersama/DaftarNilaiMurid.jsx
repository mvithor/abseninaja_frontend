// Daftar nilai satu penilaian: angka dan catatan per murid, cari nama, daftar yang berbeda sesudah 409, lalu tombol
// Simpan yang menempel. Keadaannya dari useIsianNilai; komponen ini juga memasang dialog sebelum meninggalkan isian.
import { useState } from 'react';
import PropTypes from 'prop-types';
import DialogLaporan from 'src/apps/kepala-sekolah/laporan/DialogLaporan';
import IkonGuru from '../desain/IkonGuru';
import DialogTinggalkan from './DialogTinggalkan';
import { MAKS_HURUF_CATATAN, teksAngka } from './aturanNilai.js';

const sebutNilai = (angka, catatan) => [
  angka === null || angka === undefined ? 'tanpa nilai' : `nilai ${angka}`,
  catatan ? `catatan "${catatan}"` : '',
].filter(Boolean).join(', ');

const DaftarNilaiMurid = ({ isian, kkm = null, bacaSaja = false, alasanBacaSaja = '', labelAngka = 'Nilai', renderInfo }) => {
  const [cari, setCari] = useState('');
  const [buka, setBuka] = useState({});
  const kata = cari.trim().toLowerCase();
  const { murid, maks, bidang } = isian;
  const tampil = kata ? murid.filter((m) => m.nama.toLowerCase().includes(kata)) : murid;
  const dinilai = murid.filter((m) => m.angka !== null && m.angka !== undefined).length;

  return (
    <div className="pn-daftar">
      {bacaSaja && alasanBacaSaja && <div className="gp-note mute" role="status"><p>{alasanBacaSaja}</p></div>}
      <div className="pn-ringkas" aria-live="polite">
        <span><b>{dinilai}</b>{` dari ${murid.length} murid sudah dinilai`}</span>
        <span>{`Nilai 0 sampai ${maks}`}</span>
        {kkm !== null && kkm !== undefined && <span>{`Batas tuntas ${kkm}`}</span>}
      </div>
      {murid.length === 0 && <div className="kx-ok"><b>Belum ada murid</b><span>Daftar murid untuk penilaian ini kosong.</span></div>}
      {murid.length > 0 && (
        <label className="kq pn-cari">
          <IkonGuru nama="search" s={16} w={2} />
          <input className="inp" type="search" placeholder="Cari nama murid" aria-label="Cari nama murid" value={cari} onChange={(e) => setCari(e.target.value)} />
        </label>
      )}
      <ul className="pn-ul">
        {tampil.map((m) => {
          const mati = bacaSaja || m.terkunci || isian.mengirim;
          const angka = m.salah || m.isiAngka.trim() === '' ? null : Number(m.isiAngka);
          const diBawah = kkm !== null && kkm !== undefined && angka !== null && Number.isFinite(angka) && angka < kkm;
          const catatanTampil = Boolean(bidang.catatan) && (buka[m.id] || m.isiCatatan !== '');
          return (
            <li key={m.id} className={m.berubah ? 'pn-ubah' : undefined}>
              <div className="pn-nm">
                <b>{m.nama}</b>
                {renderInfo?.(m)}
                {m.berubah && <small>Belum disimpan</small>}
              </div>
              <div className="pn-isi">
                {diBawah && <small className="pn-bawah">Di bawah batas</small>}
                <input
                  className="inp pn-angka" type="text" inputMode="numeric" autoComplete="off" maxLength={4}
                  aria-label={`${labelAngka} ${m.nama}`} aria-invalid={m.salah || undefined}
                  value={m.isiAngka} disabled={mati} onChange={(e) => isian.ubahAngka(m.id, e.target.value)}
                />
                {bidang.catatan && (
                  <button type="button" className="bt tolak" aria-expanded={catatanTampil} onClick={() => setBuka((b) => ({ ...b, [m.id]: !b[m.id] }))}>
                    Catatan
                  </button>
                )}
              </div>
              {m.salah && <p className="pn-galat" role="alert">{`Isi dengan bilangan bulat 0 sampai ${maks}.`}</p>}
              {catatanTampil && (
                <textarea
                  className="txa pn-cat" rows={2} maxLength={MAKS_HURUF_CATATAN} aria-label={`Catatan ${m.nama}`}
                  placeholder="Catatan untuk murid ini, terlihat oleh murid dan wali" value={m.isiCatatan} disabled={mati}
                  onChange={(e) => isian.ubahCatatan(m.id, e.target.value)}
                />
              )}
            </li>
          );
        })}
      </ul>
      {murid.length > 0 && tampil.length === 0 && <div className="kx-ok"><span>Tidak ada murid dengan nama itu.</span></div>}

      {isian.hasil?.jenis === 'galat' && <div className="kx-er pn-pesan" role="alert">{isian.hasil.pesan}</div>}
      {isian.hasil && isian.hasil.jenis !== 'galat' && (
        <div className={`gp-note pn-pesan ${isian.hasil.jenis === 'berhasil' ? 'strong' : 'mute'}`} role="status"><p>{isian.hasil.pesan}</p></div>
      )}

      {!bacaSaja && murid.length > 0 && (
        <div className="pn-kaki">
          {isian.kotor && <span className="pn-jumlah">{`${isian.jumlahBerubah} murid belum disimpan`}</span>}
          {isian.kotor && <button type="button" className="btn-t" disabled={isian.mengirim} onClick={isian.batalkan}>Batalkan</button>}
          <button type="button" className="btn-p" disabled={!isian.kotor || isian.mengirim} onClick={isian.simpan}>
            {isian.mengirim ? 'Menyimpan...' : 'Simpan nilai'}
          </button>
        </div>
      )}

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
            <button type="button" className="btn-s" onClick={isian.batalTanya}>Belum</button>
            <button type="button" className="btn-p" onClick={isian.lanjutSimpan}>Simpan nilai</button>
          </>
        )}
      />
      <DialogTinggalkan tahan={isian.tahan} />
    </div>
  );
};

DaftarNilaiMurid.propTypes = {
  isian: PropTypes.object.isRequired,
  kkm: PropTypes.number,
  bacaSaja: PropTypes.bool,
  alasanBacaSaja: PropTypes.string,
  labelAngka: PropTypes.string,
  renderInfo: PropTypes.func,
};

export default DaftarNilaiMurid;
