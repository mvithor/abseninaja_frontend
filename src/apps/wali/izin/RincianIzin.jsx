// Kerangka dialog izin dan isi rincian satu pengajuan.
import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import { Dialog, Skeleton } from '@mui/material';
import { IconAlertCircle, IconCheck, IconClock, IconFileText, IconMedicalCross, IconX } from '@tabler/icons-react';
import { formatWaktu } from 'src/components/wali-mobile/mobileConfig';
import { VARIABEL } from 'src/apps/kepala-sekolah/desain/variabel';
import { URL_WALI } from 'src/apps/wali/navWali';
import { jumlahHari, rentangPendek } from './dataKalender';
import { TagStatusIzin } from './RiwayatPengajuan';
import { useRincianIzin } from './useIzinServer';

export const DialogIzin = ({ ikon, judul, ket, onTutup, children }) => {
  const Ikon = ikon;
  return (
    <Dialog open onClose={onTutup} aria-labelledby="dlg-izin" slotProps={{ paper: { className: 'iz izdg', style: VARIABEL } }}>
      <div className="tkv-h">
        <span className="fi" aria-hidden="true"><Ikon size={20} stroke={1.8} /></span>
        <div className="tx">
          <h2 id="dlg-izin">{judul}</h2>
          {ket && <p>{ket}</p>}
        </div>
        <button type="button" className="ib" aria-label="Tutup" onClick={onTutup}>
          <IconX size={20} stroke={1.8} aria-hidden="true" />
        </button>
      </div>
      {children}
    </Dialog>
  );
};
DialogIzin.propTypes = { ikon: PropTypes.elementType.isRequired, judul: PropTypes.string.isRequired, ket: PropTypes.string, onTutup: PropTypes.func.isRequired, children: PropTypes.node };

const TAHAP_IKON = { done: IconCheck, bad: IconX, cur: IconClock };

/** Tiga tahap; server tidak mengirim waktu keputusan, jadi hanya waktu kirim yang tampil. */
const Lini = ({ z, timeZone }) => {
  const tunggu = z.status === 'Menunggu';
  let akhir = ['Disetujui sekolah', '', 'done'];
  if (tunggu) akhir = ['Keputusan sekolah', 'Hasilnya muncul di sini dan di notifikasi.', ''];
  else if (z.status === 'Ditolak') akhir = ['Ditolak sekolah', '', 'bad'];
  const tahap = [
    ['Dikirim', z.diajukanAt ? formatWaktu(z.diajukanAt, timeZone) : '', 'done'],
    [tunggu ? 'Menunggu diperiksa' : 'Diperiksa admin sekolah', tunggu ? 'Belum ada keputusan.' : '', tunggu ? 'cur' : 'done'],
    akhir,
  ];
  return (
    <ol className="izline">
      {tahap.map(([judul, ket, kelas]) => {
        const Ikon = TAHAP_IKON[kelas];
        return (
          <li key={judul} className={kelas || undefined}>
            <span className="dot" aria-hidden="true">{Ikon && <Ikon size={14} stroke={2.4} />}</span>
            <div>
              <b>{judul}</b>
              {ket && <small>{ket}</small>}
            </div>
          </li>
        );
      })}
    </ol>
  );
};
Lini.propTypes = { z: PropTypes.object.isRequired, timeZone: PropTypes.string };

const Butir = ({ label, children }) => (
  <div>
    <dt>{label}</dt>
    <dd>{children}</dd>
  </div>
);
Butir.propTypes = { label: PropTypes.node, children: PropTypes.node };

const tertutup = (query) => query.isError && [403, 404].includes(query.error?.response?.status);

export const IsiRincianIzin = ({ query, timeZone, anak }) => {
  if (query.isPending) return <Skeleton variant="rounded" height={240} aria-label="Memuat rincian pengajuan" />;
  if (query.isError && (!query.data || tertutup(query))) {
    return tertutup(query) ? (
      <div className="izalert info" role="status">
        <IconAlertCircle size={18} stroke={1.8} aria-hidden="true" />
        <span>Rincian pengajuan ini tidak tersedia.</span>
      </div>
    ) : (
      <div className="izalert" role="alert">
        <IconAlertCircle size={18} stroke={1.8} aria-hidden="true" />
        <span>Rincian pengajuan gagal dimuat.</span>
        <button type="button" className="btn" onClick={() => query.refetch()}>Coba lagi</button>
      </div>
    );
  }
  const z = query.data;
  const hari = jumlahHari(z.mulai, z.selesai);
  return (
    <>
      <div className="iztop"><TagStatusIzin status={z.status} /></div>
      {z.status === 'Ditolak' && (
        <div className="izalert">
          <IconAlertCircle size={18} stroke={1.8} aria-hidden="true" />
          <span>
            <b>Alasan sekolah menolak</b>
            {z.catatanAdmin || 'Sekolah tidak menuliskan alasan. Silakan hubungi pihak sekolah.'}
          </span>
        </div>
      )}
      <Lini z={z} timeZone={timeZone} />
      <dl className="izdl">
        {anak && <Butir label="Anak">{anak}</Butir>}
        {z.kategori && <Butir label="Keperluan">{z.kategori}</Butir>}
        <Butir label="Tanggal">{`${rentangPendek(z.mulai, z.selesai)}${hari ? ` (${hari} hari)` : ''}`}</Butir>
        <Butir label="Keterangan">{z.alasan || 'Tidak diisi.'}</Butir>
        <Butir label="Lampiran">{z.adaLampiran ? 'Ada lampiran' : 'Tanpa lampiran'}</Butir>
      </dl>
    </>
  );
};
IsiRincianIzin.propTypes = { query: PropTypes.object.isRequired, timeZone: PropTypes.string, anak: PropTypes.string };

/** Dialog rincian; data lama tidak ditampilkan bila server menjawab 403 atau 404. */
export const DialogRincian = ({ siswaId, izinId, timeZone, anak, bolehAjukan, onTutup }) => {
  const query = useRincianIzin(siswaId, izinId);
  const z = query.data && !tertutup(query) ? query.data : null;
  const judul = z ? [z.jenis, z.kategori].filter(Boolean).join(' · ') : 'Rincian pengajuan';
  return (
    <DialogIzin ikon={z && /sakit/i.test(z.jenis) ? IconMedicalCross : IconFileText} judul={judul} ket={z ? rentangPendek(z.mulai, z.selesai) : undefined} onTutup={() => onTutup(z?.mulai)}>
      <div className="dlg-b"><IsiRincianIzin query={query} timeZone={timeZone} anak={anak} /></div>
      <div className="dlg-f tumpuk">
        <button type="button" className="btn-t" onClick={() => onTutup(z?.mulai)}>Tutup</button>
        {z?.status === 'Ditolak' && bolehAjukan && (
          <Link className="btn-p" to={`${URL_WALI}/izin/ajukan?anak=${encodeURIComponent(siswaId)}`} state={{ tanggal: z.mulai }}>Ajukan lagi</Link>
        )}
      </div>
    </DialogIzin>
  );
};
DialogRincian.propTypes = { siswaId: PropTypes.string, izinId: PropTypes.string, timeZone: PropTypes.string, anak: PropTypes.string, bolehAjukan: PropTypes.bool, onTutup: PropTypes.func.isRequired };
