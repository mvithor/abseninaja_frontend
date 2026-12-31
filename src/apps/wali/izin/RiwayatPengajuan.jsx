// Baris pengajuan, daftar per bulan, dan tampilan lama. Daftar server memuat semua status untuk satu anak dan tidak
// memanggil rincian. Bila rute server belum ada (404), tampilan lama (catatan perangkat dan riwayat izin disetujui)
// dipakai.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import { IconCheck, IconChevronRight, IconClock, IconFileText, IconMailOff, IconMedicalCross, IconX } from '@tabler/icons-react';
import { formatTanggal, formatWaktu, nadaKehadiran } from 'src/components/wali-mobile/mobileConfig';
import { useSesiMobile } from 'src/components/wali-mobile/sesiMobile';
import { useRiwayatIzin } from 'src/components/wali-mobile/useMobileWali';
import { bacaIzinLokal, hapusIzinLokal } from 'src/apps/wali/pantau/izinLokal';
import { ChipStatus, KeadaanPantau } from 'src/apps/wali/pantau/komponen';
import { URL_WALI } from 'src/apps/wali/navWali';
import { izinBulan, jumlahHari, namaBulan, rentangPendek } from './dataKalender';

const TAG = { Menunggu: ['telat', IconClock], Disetujui: ['hadir', IconCheck], Ditolak: ['alpa', IconX] };

export const TagStatusIzin = ({ status }) => {
  const [kelas, Ikon] = TAG[status] || ['', IconClock];
  return (
    <span className={`tg ${kelas}`}>
      <Ikon size={14} stroke={2} aria-hidden="true" />
      {status}
    </span>
  );
};
TagStatusIzin.propTypes = { status: PropTypes.string };

const TagJenis = ({ jenis }) => {
  const sakit = /sakit/i.test(jenis);
  const Ikon = sakit ? IconMedicalCross : IconFileText;
  return (
    <span className={`tg ${sakit ? 'sakit' : 'izin'}`}>
      <Ikon size={14} stroke={2} aria-hidden="true" />
      {jenis}
    </span>
  );
};
TagJenis.propTypes = { jenis: PropTypes.string.isRequired };

const IsiBaris = ({ z, timeZone, baru }) => {
  const hari = jumlahHari(z.mulai, z.selesai);
  const keterangan = [
    z.kategori,
    z.lokal && z.namaAnak,
    z.diajukanAt && `${z.lokal ? 'dikirim dari perangkat ini' : 'diajukan'} ${formatWaktu(z.diajukanAt, timeZone)}`,
  ].filter(Boolean).join(' · ');
  return (
    <>
      <span className="tx">
        <span className="tt">
          {rentangPendek(z.mulai, z.selesai)}
          {hari > 1 && <small>{` ${hari} hari`}</small>}
          {baru && <span className="izbaru">Baru</span>}
        </span>
        {keterangan && <span className="mt">{keterangan}</span>}
        {z.status === 'Ditolak' && <span className="mt tolak">Lihat alasan penolakan</span>}
      </span>
      <span className="tgs">
        <TagJenis jenis={z.jenis} />
        <TagStatusIzin status={z.status} />
      </span>
    </>
  );
};
IsiBaris.propTypes = { z: PropTypes.object.isRequired, timeZone: PropTypes.string, baru: PropTypes.bool };

/** Baris server menautkan ke rincian; catatan perangkat (belum ada di server) hanya bisa disembunyikan. */
export const DaftarIzin = ({ daftar, siswaId, timeZone, idBaru, onSembunyikan }) => (
  <ul className="izl">
    {daftar.map((z) => (
      <li key={z.id}>
        {z.lokal ? (
          <>
            <div className="izrow">
              <IsiBaris z={z} timeZone={timeZone} baru={String(z.id) === String(idBaru)} />
            </div>
            <button type="button" className="ib" aria-label="Sembunyikan pengajuan" title="Sembunyikan dari daftar ini" onClick={() => onSembunyikan(z.id)}>
              <IconX size={18} stroke={1.8} aria-hidden="true" />
            </button>
          </>
        ) : (
          <Link className="izrow" to={`${URL_WALI}/izin/${encodeURIComponent(siswaId)}/${encodeURIComponent(z.id)}`} state={{ tanggal: z.mulai }}>
            <IsiBaris z={z} timeZone={timeZone} baru={String(z.id) === String(idBaru)} />
            <span className="pn" aria-hidden="true"><IconChevronRight size={18} stroke={1.8} /></span>
          </Link>
        )}
      </li>
    ))}
  </ul>
);
DaftarIzin.propTypes = { daftar: PropTypes.array.isRequired, siswaId: PropTypes.string.isRequired, timeZone: PropTypes.string, idBaru: PropTypes.oneOfType([PropTypes.string, PropTypes.number]), onSembunyikan: PropTypes.func.isRequired };

export const KosongIzin = ({ judul, children }) => (
  <div className="kosong">
    <span className="ki"><IconMailOff size={22} stroke={1.8} aria-hidden="true" /></span>
    <b>{judul}</b>
    <span>{children}</span>
  </div>
);
KosongIzin.propTypes = { judul: PropTypes.string.isRequired, children: PropTypes.node };

/** Pengajuan bulan yang sedang dibuka di kalender; seluruh semester bisa ditampilkan. */
export const KartuPengajuan = ({ daftar, bulan, ...baris }) => {
  const [semua, setSemua] = useState(false);
  const bulanan = izinBulan(daftar, bulan);
  const tampil = semua ? daftar : bulanan;
  return (
    <section className="kt izrw" aria-labelledby="h-izm">
      <div className="kt-h">
        <h2 id="h-izm">{semua ? 'Pengajuan semester ini' : `Pengajuan bulan ${namaBulan(bulan)}`}</h2>
        {daftar.length > bulanan.length && (
          <button type="button" className="lnk" aria-pressed={semua} onClick={() => setSemua((v) => !v)}>
            {semua ? 'Bulan ini saja' : `Semua semester ini (${daftar.length})`}
          </button>
        )}
      </div>
      {tampil.length ? (
        <DaftarIzin daftar={tampil} {...baris} />
      ) : (
        <KosongIzin judul="Tidak ada pengajuan">Belum ada izin atau sakit pada bulan ini.</KosongIzin>
      )}
    </section>
  );
};
KartuPengajuan.propTypes = { daftar: PropTypes.array.isRequired, bulan: PropTypes.string.isRequired };

export const Terkirim = () => {
  const { timeZone, userId } = useSesiMobile();
  const [daftar, setDaftar] = useState(() => bacaIzinLokal(userId));
  if (!daftar.length) return null;
  return (
    <section className="kt" aria-labelledby="h-izt">
      <div className="kt-h">
        <div>
          <h2 id="h-izt">Menunggu persetujuan</h2>
          <div className="ket">Dikirim dari perangkat ini. Setelah disetujui sekolah, izin muncul di riwayat.</div>
        </div>
      </div>
      <ul className="izl">
        {daftar.map((z) => (
          <li key={z.id}>
            <div className="izrow">
              <span className="tx">
                <span className="tt">{`${z.jenis || 'Izin'} · ${z.nama_anak || 'Anak'}`}</span>
                <span className="mt">
                  {formatTanggal(z.tanggal_mulai)}
                  {z.tanggal_selesai && z.tanggal_selesai !== z.tanggal_mulai ? ` – ${formatTanggal(z.tanggal_selesai)}` : ''}
                  {` · dikirim ${formatWaktu(z.dikirim_pada, timeZone)}`}
                </span>
              </span>
              <span className="tgs"><TagStatusIzin status="Menunggu" /></span>
            </div>
            <button type="button" className="ib" aria-label="Sembunyikan pengajuan" title="Sembunyikan dari daftar ini" onClick={() => { hapusIzinLokal(userId, z.id); setDaftar(bacaIzinLokal(userId)); }}>
              <IconX size={18} stroke={1.8} aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
};

export const Riwayat = () => {
  const q = useRiwayatIzin();
  return (
    <section className="kt" aria-labelledby="h-izr">
      <div className="kt-h">
        <div>
          <h2 id="h-izr">Riwayat izin disetujui</h2>
          <div className="ket">Semester ini, tanggal terlama dulu</div>
        </div>
      </div>
      <KeadaanPantau query={q} kosong={(d) => !d?.data?.length} pesanKosong="Belum ada izin atau sakit yang disetujui semester ini." ikonKosong={IconMailOff} tinggi={240}>
        {(d) => (
          <ul className="izl">
            {d.data.map((r, i) => (
              <li key={`${r.tanggal}-${i}`}>
                <div className="izrow">
                  <span className="tx">
                    <span className="tt">{formatTanggal(r.tanggal, { hari: true })}</span>
                    {r.kategori_izin && <span className="mt">{r.kategori_izin}</span>}
                  </span>
                  <span className="tgs"><ChipStatus nada={nadaKehadiran(r.jenis_izin)}>{r.jenis_izin}</ChipStatus></span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </KeadaanPantau>
    </section>
  );
};
