import PropTypes from 'prop-types';
import { IconDownload, IconExternalLink, IconPaperclip, IconStar, IconTrophy } from '@tabler/icons-react';
import AvatarInisial from 'src/components/dashboard-guru-bk/AvatarInisial';
import { ada, formatTanggal } from 'src/components/wali-mobile/mobileConfig';
import { usePrestasiDetail } from 'src/components/wali-mobile/useMobileWali';
import { KeadaanPantau } from 'src/apps/wali/pantau/komponen';
import DialogWali from './DialogWali';
import { adalahGambar, anakTerlibat, isJuara, label, tautanAman } from './dataPrestasi';

/** Isi rincian, dipakai dialog galeri dan halaman `/prestasi/:id`. */
export const IsiRincian = ({ p, daftarAnak = [], onSertifikat }) => {
  const anggota = p.anggota || [];
  const namaAnak = anakTerlibat(p, daftarAnak);
  const punyaAnak = new Set(daftarAnak.map((a) => a.siswa_id));
  const lain = anggota.filter((a) => !punyaAnak.has(a.siswa_id));
  const total = p.anggota_total || anggota.length;
  const peserta = label(p.jenis_peserta);
  const baris = [
    ['Kategori', label(p.kategori_sifat)],
    ['Bidang', label(p.kategori_bidang)],
    ['Peserta', peserta === 'Kelompok' && total > 1 ? `Kelompok, ${total} murid` : peserta],
    ['Penyelenggara', p.penyelenggara],
    ['Lokasi', p.lokasi],
    ['Tanggal', ada(p.tanggal_pencapaian) ? formatTanggal(p.tanggal_pencapaian, { hari: true }) : ''],
    ['Ekskul', p.ekskul?.nama_ekskul],
  ].filter(([, v]) => ada(v));
  const sertifikat = tautanAman(p.bukti_sertifikat_url);
  const foto = tautanAman(p.foto_kegiatan_url);
  const berita = tautanAman(p.link_berita);
  return (
    <>
      <span className="prtags">
        {ada(p.peringkat) && <span className="tg telat">{label(p.peringkat)}</span>}
        {ada(p.tingkat) && <span className="tg jalan">{label(p.tingkat)}</span>}
        {p.ekskul?.nama_ekskul && <span className="tg izin">{p.ekskul.nama_ekskul}</span>}
      </span>
      <dl className="prdl">
        {baris.map(([dt, dd]) => (
          <div key={dt}>
            <dt>{dt}</dt>
            <dd>{dd}</dd>
          </div>
        ))}
      </dl>
      {ada(p.deskripsi) && <p className="prdesk">{p.deskripsi}</p>}
      {total > 0 && (
        <>
          <h3 className="prsub">Anggota</h3>
          {namaAnak.map((nama) => (
            <div key={nama} className="prang">
              <AvatarInisial nama={nama} />
              <span>
                <b>{nama}</b>
                <small>{total > 1 ? `bersama ${total - 1} murid lain` : 'peserta perorangan'}</small>
              </span>
            </div>
          ))}
          {lain.length > 0 && (
            <ul className="prlain">
              {lain.map((a) => (
                <li key={a.siswa_id}>
                  <AvatarInisial nama={a.nama_siswa} />
                  <span>{a.nama_siswa}</span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {sertifikat && (
        <>
          <h3 className="prsub">Sertifikat</h3>
          <div className="izfile">
            <IconPaperclip size={18} aria-hidden="true" />
            <span><b>Sertifikat</b></span>
            <button type="button" className="btn" onClick={() => onSertifikat(p)}>Lihat</button>
            <a className="ib" href={sertifikat} target="_blank" rel="noopener noreferrer" aria-label="Unduh sertifikat">
              <IconDownload size={18} aria-hidden="true" />
            </a>
          </div>
        </>
      )}
      {foto && (
        <>
          <h3 className="prsub">Foto kegiatan</h3>
          <img className="prfoto besar" src={foto} alt={`Foto kegiatan ${p.nama_prestasi}`} loading="lazy" />
        </>
      )}
      {berita && (
        <a className="btn prberita" href={berita} target="_blank" rel="noopener noreferrer">
          <IconExternalLink size={16} aria-hidden="true" />
          Baca berita
        </a>
      )}
    </>
  );
};
IsiRincian.propTypes = { p: PropTypes.object.isRequired, daftarAnak: PropTypes.array, onSertifikat: PropTypes.func.isRequired };

/** Dialog rincian: satu permintaan `GET /prestasi-anak/:id` saat dibuka, untuk anak yang sedang dipilih. */
export const DialogRincian = ({ awal, anak, daftarAnak, onTutup, onSertifikat }) => {
  const q = usePrestasiDetail(awal.id, anak);
  const p = q.data?.data || awal;
  return (
    <DialogWali
      buka
      onTutup={onTutup}
      kelas="prdg"
      ikon={isJuara(p.peringkat) ? IconTrophy : IconStar}
      judul={p.nama_prestasi}
      sub={[p.penyelenggara, ada(p.tanggal_pencapaian) ? formatTanggal(p.tanggal_pencapaian) : '']}
      kaki={<button type="button" className="btn-t" onClick={onTutup}>Tutup</button>}
    >
      <KeadaanPantau query={q} tinggi={240}>
        {(d) => <IsiRincian p={d.data} daftarAnak={daftarAnak} onSertifikat={onSertifikat} />}
      </KeadaanPantau>
    </DialogWali>
  );
};
DialogRincian.propTypes = { awal: PropTypes.object.isRequired, anak: PropTypes.object, daftarAnak: PropTypes.array, onTutup: PropTypes.func.isRequired, onSertifikat: PropTypes.func.isRequired };

/** Pratinjau sertifikat: gambar ditampilkan; berkas lain dibuka di tab baru. */
export const DialogSertifikat = ({ p, onTutup, onKembali }) => {
  const url = tautanAman(p.bukti_sertifikat_url);
  return (
    <DialogWali
      buka
      onTutup={onTutup}
      kelas="prdg"
      ikon={IconPaperclip}
      judul="Sertifikat"
      sub={[p.nama_prestasi]}
      kaki={
        <>
          <button type="button" className="btn-t" onClick={onKembali || onTutup}>{onKembali ? 'Kembali' : 'Tutup'}</button>
          <a className="btn-p" href={url} target="_blank" rel="noopener noreferrer">
            <IconExternalLink size={18} aria-hidden="true" />
            Buka sertifikat
          </a>
        </>
      }
    >
      {adalahGambar(url) ? (
        <img className="prsert" src={url} alt={`Sertifikat ${p.nama_prestasi}`} />
      ) : (
        <p className="prdesk">Pratinjau tidak tersedia untuk berkas ini. Buka sertifikat untuk melihatnya.</p>
      )}
    </DialogWali>
  );
};
DialogSertifikat.propTypes = { p: PropTypes.object.isRequired, onTutup: PropTypes.func.isRequired, onKembali: PropTypes.func };
