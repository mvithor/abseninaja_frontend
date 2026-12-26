// Kartu di samping kalender: isi tanggal terpilih, atau ajakan memilih tanggal.
import { forwardRef } from 'react';
import PropTypes from 'prop-types';
import IkonWaka from '../../tampilan/IkonWaka.jsx';
import { jamTitik, namaHari, tglTampil } from '../aturanTenggat.js';
import TombolIngatkan from '../../pengingat/TombolIngatkan.jsx';
import BlokJenis from '../BlokJenis.jsx';
import LabelTenggat from './LabelTenggat.jsx';

/** Hanya untuk tenggat yang belum lewat, masih ada guru yang belum mengunggah, dan servernya mengenal pengingat. */
const Ingatkan = ({ baris, pengingat }) => {
  const d = baris.deadline;
  if (!pengingat || !['J', 'S'].includes(baris.status) || d.guru_belum_diingatkan === undefined || !(d.guru_belum_unggah > 0)) {
    return null;
  }
  const jumlah = d.guru_belum_diingatkan;
  const terkirim = pengingat.sudah(`jenis:${baris.kode}`);
  // 0 = tidak ada sasaran atau pengingat dimatikan: tombol tidak ditawarkan, kecuali sesudah baru dikirim.
  if (!jumlah && !terkirim) return null;
  return (
    <TombolIngatkan
      kelas="dabt utama tg-ig"
      teks={`Ingatkan ${jumlah} guru`}
      label={`Ingatkan ${jumlah} guru yang belum mengunggah ${baris.label}`}
      terkirim={terkirim}
      sibuk={Boolean(pengingat.sedang)}
      onKirim={() => pengingat.kirim({ tanda: `jenis:${baris.kode}`, jenis: baris.kode })}
    />
  );
};
Ingatkan.propTypes = { baris: PropTypes.object.isRequired, pengingat: PropTypes.object };

const Rincian = ({ baris, unggahan, minta, bacaSaja, pengingat, onUbah, onHapus, onBukaKunci }) => (
  <article className="tg-d">
    <BlokJenis judul={baris.label} />
    <dl className="tg-dl">
      <div><dt>Status</dt><dd><LabelTenggat status={baris.status} /></dd></div>
      <div><dt>Sisa waktu</dt><dd>{baris.sisa}</dd></div>
      <div><dt>Batas unggah</dt><dd>Pukul {jamTitik(baris.deadline.jam_deadline)}</dd></div>
      <div><dt>Sudah mengunggah</dt><dd>{unggahan ? `${unggahan.ada} dari ${unggahan.total}` : '-'}</dd></div>
    </dl>
    {unggahan && (
      <span className="tg-jl" role="img" aria-label={`${unggahan.ada} dari ${unggahan.total} penugasan sudah mengunggah`}>
        <i style={{ width: `${unggahan.persen}%` }} />
      </span>
    )}
    {baris.deadline.keterangan && <p className="tg-ket">{baris.deadline.keterangan}</p>}
    {!bacaSaja && minta > 0 && (
      <button type="button" className="tg-ln" onClick={onBukaKunci}>
        {minta} guru minta buka kunci
        <IkonWaka nama="kanan" s={14} w={2} />
      </button>
    )}
    {!bacaSaja && (
      <div className="tg-ak">
        <Ingatkan baris={baris} pengingat={pengingat} />
        <button type="button" className="dabt lunak" onClick={() => onUbah(baris.deadline)} aria-label={`Ubah tenggat ${baris.label}`}>
          <IkonWaka nama="revisi" s={16} w={2} />
          Ubah
        </button>
        <button type="button" className="dabt tg-garis" onClick={() => onHapus(baris.deadline)} aria-label={`Hapus tenggat ${baris.label}`}>
          <IkonWaka nama="hapus" s={16} w={2} />
          Hapus
        </button>
      </div>
    )}
  </article>
);
Rincian.propTypes = {
  baris: PropTypes.object.isRequired,
  unggahan: PropTypes.object,
  minta: PropTypes.number,
  bacaSaja: PropTypes.bool.isRequired,
  pengingat: PropTypes.object,
  onUbah: PropTypes.func.isRequired,
  onHapus: PropTypes.func.isRequired,
  onBukaKunci: PropTypes.func.isRequired,
};

const SampingTenggat = forwardRef(function SampingTenggat({
  baris, tanggal, kode, hariIni, unggahan, minta, bacaSaja, pengingat, onPilihJenis, onTambah, onUbah, onHapus, onBukaKunci,
}, ref) {
  const isi = baris.filter((b) => b.tanggal === tanggal);
  const dipilih = isi.find((b) => b.kode === kode) ?? isi[0];
  return (
    <section className="kt tg-smp" ref={ref}>
      <div className="tg-sh">
        <h2 aria-live="polite">{namaHari(tanggal)}, {tglTampil(tanggal)}</h2>
        <p>
          {isi.length ? `${isi.length} tenggat di tanggal ini` : 'Tidak ada tenggat'}
          {!bacaSaja && tanggal === hariIni && ' · Hari ini'}
        </p>
      </div>
      {isi.length > 1 && (
        <div className="tg-seg" role="group" aria-label="Pilih jenis di tanggal ini">
          {isi.map((b) => (
            <button type="button" key={b.kode} aria-pressed={b === dipilih} aria-label={b.label} onClick={() => onPilihJenis(b.kode)}>
              {b.singkat}
            </button>
          ))}
        </div>
      )}
      {dipilih ? (
        <Rincian
          baris={dipilih} unggahan={unggahan.get(dipilih.kode)} minta={minta.get(dipilih.kode)} bacaSaja={bacaSaja}
          pengingat={pengingat}
          onUbah={onUbah} onHapus={onHapus} onBukaKunci={onBukaKunci}
        />
      ) : (
        <div className="tg-nihil">
          <span aria-hidden="true"><IkonWaka nama="cal" s={24} /></span>
          <p>Pilih tanggal bertanda di kalender untuk melihat rinciannya.</p>
          {!bacaSaja && (
            <button type="button" className="dabt lunak" onClick={() => onTambah({ tanggal })}>
              <IkonWaka nama="tambah" s={16} w={2} />
              Tambah di tanggal ini
            </button>
          )}
        </div>
      )}
    </section>
  );
});

SampingTenggat.propTypes = {
  baris: PropTypes.array.isRequired,
  tanggal: PropTypes.string.isRequired,
  kode: PropTypes.string,
  hariIni: PropTypes.string.isRequired,
  unggahan: PropTypes.instanceOf(Map).isRequired,
  minta: PropTypes.instanceOf(Map).isRequired,
  bacaSaja: PropTypes.bool.isRequired,
  pengingat: PropTypes.object,
  onPilihJenis: PropTypes.func.isRequired,
  onTambah: PropTypes.func.isRequired,
  onUbah: PropTypes.func.isRequired,
  onHapus: PropTypes.func.isRequired,
  onBukaKunci: PropTypes.func.isRequired,
};

export default SampingTenggat;
