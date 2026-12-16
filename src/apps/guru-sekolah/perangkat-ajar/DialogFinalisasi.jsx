// Dialog Finalisasi (operasional.MD 28.15.3 dan 28.15.4). Dokumen siap tercentang bawaan; yang dilepas tetap draf. Dokumen
// terkunci dan belum diunggah hanya keterangan. Satu tombol dengan jumlah tercentang, nonaktif bila tidak ada.
// Layar ini tidak ada di rancangan guru.html: ditambahkan dengan bahasa visual yang sama atas keputusan pemilik 1 Desember.
import { useState } from 'react';
import PropTypes from 'prop-types';
import DialogLaporan from 'src/apps/kepala-sekolah/laporan/DialogLaporan';
import { GalatKp } from 'src/apps/kepala-sekolah/desain/Kartu';
import { dipilihDari, jelaskanGalatFinalisasi } from 'src/components/perangkat-ajar/finalisasiPerangkat';
import IkonGuru from '../desain/IkonGuru';
import { gayaTag } from '../desain/tagKategori';
import { usePratinjauFinalisasi, useKirimFinalisasi } from './useFinalisasi';
import 'src/apps/kepala-sekolah/desain/dasar.css';
import 'src/apps/kepala-sekolah/desain/dasar2.css';
import 'src/apps/kepala-sekolah/desain/kx.css';
import 'src/apps/kepala-sekolah/desain/kx2.css';
import 'src/apps/kepala-sekolah/desain/ph.css';
import '../desain/guru.css';
import './perangkat.css';

const namaButir = (b) => `${b.jenis?.label ?? 'Dokumen'} · ${b.mapel?.nama ?? '-'} ${b.kelas?.nama ?? ''}`.trim();

const Keterangan = ({ judul, daftar, teks }) => (daftar.length > 0 ? (
  <section>
    <h3>{judul}</h3>
    <ul className="gp-fl">
      {daftar.map((b) => (
        <li key={b.dokumen_id}>
          <IkonGuru nama="lock" s={18} />
          <span className="tx"><b>{namaButir(b)}</b><small>{teks}</small></span>
        </li>
      ))}
    </ul>
  </section>
) : null);
Keterangan.propTypes = { judul: PropTypes.string.isRequired, daftar: PropTypes.array.isRequired, teks: PropTypes.string.isRequired };

const IsiFinalisasi = ({
  pratinjau, dilepas, onUbah, galat, onUlang,
}) => {
  if (pratinjau.isLoading) return <span className="sk" style={{ height: 160, borderRadius: 12, display: 'block' }} aria-busy="true" />;
  if (pratinjau.isError) {
    return <GalatKp judul="Daftar finalisasi belum bisa dimuat" pesan={jelaskanGalatFinalisasi(pratinjau.error).pesan} onUlang={onUlang} />;
  }
  const f = pratinjau.data;
  return (
    <div className="gp-fn">
      {!f.bisaDitulis && (
        <div className="kx-nt"><IkonGuru nama="lock" s={16} /><span>Semester ini sudah diarsipkan, jadi dokumen tidak bisa dikirim lagi.</span></div>
      )}
      {f.siap.length === 0 ? (
        <p className="kx-sb">Belum ada dokumen yang siap dikirim.</p>
      ) : (
        <section>
          <h3>Siap dikirim ke Waka Kurikulum</h3>
          <ul className="gp-fl">
            {f.siap.map((b) => {
              const id = `fn-${b.dokumen_id}`;
              return (
                <li key={b.dokumen_id}>
                  <input
                    id={id}
                    type="checkbox"
                    checked={!dilepas.has(b.dokumen_id)}
                    disabled={!f.bisaDitulis}
                    onChange={() => onUbah(b.dokumen_id)}
                  />
                  <label className="tx" htmlFor={id}>
                    <b>{namaButir(b)}</b>
                    <small>v{b.versi} · {b.nama_file}</small>
                    {(b.revisi || b.terlambat) && (
                      <span className="ph-fl2">
                        {b.revisi && <span className="ph-tg" style={gayaTag('ms')}>Perbaikan</span>}
                        {b.terlambat && <span className="ph-tg" style={gayaTag(null)}>Terlambat</span>}
                      </span>
                    )}
                    {Array.isArray(b.peringatan) && b.peringatan.length > 0 && (
                      <ul className="gp-ps">{b.peringatan.map((p) => <li key={`${p.kode}-${p.bidang ?? ''}`}>{p.pesan}</li>)}</ul>
                    )}
                  </label>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      <Keterangan judul="Terkunci" daftar={f.terkunci} teks="Tenggat sudah lewat. Tidak ikut dikirim; hubungi Waka Kurikulum bila perlu dibuka." />
      {f.belumDiunggah.length > 0 && (
        <section>
          <h3>Belum diunggah</h3>
          <ul className="gp-fl">
            {f.belumDiunggah.map((b) => (
              <li key={b.dokumen_id}><IkonGuru nama="upl" s={18} /><span className="tx"><b>{namaButir(b)}</b><small>Tidak menghalangi, dikirim kemudian.</small></span></li>
            ))}
          </ul>
        </section>
      )}
      {galat && <p className="ph-er" role="alert">{galat}</p>}
    </div>
  );
};
IsiFinalisasi.propTypes = {
  pratinjau: PropTypes.object.isRequired, dilepas: PropTypes.instanceOf(Set).isRequired, onUbah: PropTypes.func.isRequired,
  galat: PropTypes.string, onUlang: PropTypes.func.isRequired,
};

const DialogFinalisasi = ({
  buka, onTutup, semesterId, semesterLabel, onSelesai,
}) => {
  const [dilepas, setDilepas] = useState(() => new Set());
  const [galat, setGalat] = useState('');
  const pratinjau = usePratinjauFinalisasi(semesterId, buka);
  const kirim = useKirimFinalisasi(semesterId);
  const f = pratinjau.data;
  const dipilih = f ? dipilihDari(f.siap, dilepas) : [];
  const bisaKirim = Boolean(f?.bisaDitulis) && dipilih.length > 0 && !kirim.isPending;

  const ubah = (id) => setDilepas((lama) => {
    const baru = new Set(lama);
    if (baru.has(id)) baru.delete(id); else baru.add(id);
    return baru;
  });
  const tutup = () => { if (!kirim.isPending) { setGalat(''); setDilepas(new Set()); onTutup(); } };
  const finalisasi = () => {
    if (!bisaKirim) return;
    setGalat('');
    kirim.mutate(dipilih, {
      onSuccess: (badan) => {
        setDilepas(new Set());
        onSelesai(badan?.data?.dikirim?.length ?? dipilih.length);
      },
      // 409: daftar dimuat ulang; centang yang sudah dilepas tetap dilepas karena `dilepas` tidak diubah.
      onError: (err) => {
        const j = jelaskanGalatFinalisasi(err);
        setGalat(j.pesan);
        if (j.muatUlang) pratinjau.refetch();
      },
    });
  };

  return (
    <DialogLaporan
      buka={buka}
      onTutup={tutup}
      judul="Finalisasi perangkat ajar"
      keterangan={`${semesterLabel}. Dokumen yang dicentang dikirim ke Waka Kurikulum untuk divalidasi; yang tidak dicentang tetap menjadi draf.`}
      lebar={600}
      kaki={(
        <>
          <button type="button" className="btn-t" style={{ marginLeft: 'auto' }} onClick={tutup} disabled={kirim.isPending}>Batal</button>
          <button type="button" className="btn-p" disabled={!bisaKirim} onClick={finalisasi}>
            {kirim.isPending ? 'Mengirim...' : `Finalisasi (${dipilih.length} dokumen)`}
          </button>
        </>
      )}
    >
      <IsiFinalisasi pratinjau={pratinjau} dilepas={dilepas} onUbah={ubah} galat={galat} onUlang={() => pratinjau.refetch()} />
    </DialogLaporan>
  );
};

DialogFinalisasi.propTypes = {
  buka: PropTypes.bool.isRequired,
  onTutup: PropTypes.func.isRequired,
  semesterId: PropTypes.string,
  semesterLabel: PropTypes.string,
  onSelesai: PropTypes.func.isRequired,
};

export default DialogFinalisasi;
