// Panel rincian satu murid (rancangan `phOpenSheet`, tombol "Lihat" dan nama murid): kehadiran per hari, tugas, nilai, dan
// tindak lanjut. Satu GET per pembukaan panel (kunci: murid dan rentang), tidak pernah diambil di muka untuk banyak baris.
// Hanya baca. Tanpa peringkat murid; isi catatan BK tidak ada di jawaban server.
import PropTypes from 'prop-types';
import { useQuery } from '@tanstack/react-query';
import { Alert, Box, Button, Skeleton } from '@mui/material';
import axiosInstance from 'src/utils/axiosInstance';
import PanelSamping from 'src/apps/admin-sekolah/sesi/PanelSamping';
import { inisialNama } from 'src/apps/admin-sekolah/sesi/aturan';
import {
  OPSI_KUERI_NAMA, ambilRincianMurid, kunciRincianMurid, pesanGalatKueri,
} from '../apiKepalaSekolah';
import { PESAN_RINCIAN_TIDAK_ADA, susunRincianMurid, tanggalTampil } from '../aturanKepalaSekolah';
import { CAKUPAN } from '../tenggat';
import useSisaTenggat from '../useSisaTenggat';
import { useArahkanBilaTerlarang } from '../usePenggunaKepsek';
import { KETERANGAN_HARI_INI_MENUNGGU } from '../../agenda-akademik/aturanLaporanKalender';
import Ikon from '../desain/Ikon';
import { VARIABEL } from '../desain/variabel';
import StatusTindakLanjut from './StatusTindakLanjut';
import '../desain/dasar.css';
import '../desain/kg.css';
import '../desain/kx2.css';
import '../desain/ph.css';

// Status hari: label, ikon, dan warna variabel (rancangan STI, STV, KSL). `belum_ada_catatan` bukan tanpa keterangan:
// keadaan netral memakai gaya sel kosong rancangan (kg-off).
const STATUS = Object.freeze({
  hadir: ['Hadir', 'okc', 'hadir'],
  terlambat: ['Terlambat', 'clock', 'terlambat'],
  sakit: ['Sakit', 'plus', 'sakit'],
  izin: ['Izin', 'dok', 'izin'],
  tanpa_keterangan: ['Tanpa keterangan', 'tanya', 'alpa'],
  // Gaya sel kosong rancangan (garis putus) berwarna izin: belum diputuskan.
  izin_menunggu: ['Izin menunggu', 'dok', 'izin'],
});
const LEGENDA = ['hadir', 'terlambat', 'sakit', 'izin', 'tanpa_keterangan'];
const KARTU = [['tanpa_keterangan', 'tanpaKeterangan'], ['terlambat', 'terlambat'], ['sakit', 'sakit'], ['izin', 'izin']];
const tulis = (n) => (Number.isFinite(n) ? n.toLocaleString('id-ID') : '-');

const ikonStatus = (kunci, ukuran) => {
  const [, ikon, warna] = STATUS[kunci];
  return <em className="kx-si" style={{ color: `var(--${warna}-t)` }}><Ikon nama={ikon} s={ukuran} w={ukuran === 14 ? 2 : 1.9} /></em>;
};

const chip = (aktif) => (aktif ? <em className="hit"><Ikon nama="alc" s={12} w={2} />Memenuhi batas</em> : null);
// Fungsi biasa (bukan komponen): hasilnya satu pohon dengan panel.
const judul = (teks, sub, aktif) => <h3 className="ph-h3"><span>{teks}<small>{sub}</small></span>{chip(aktif)}</h3>;

const bagianKehadiran = (r) => {
  const { hari, ringkasan: rk } = r.kehadiran;
  // Kartu dan legenda Izin menunggu hanya bila ada; dengannya jumlah status tetap cocok dengan hari sekolah.
  const adaMenunggu = rk.izinMenunggu > 0 || hari.some((h) => h.status === 'izin_menunggu');
  const kartu = rk.izinMenunggu > 0 ? [...KARTU, ['izin_menunggu', 'izinMenunggu']] : KARTU;
  const legenda = adaMenunggu ? [...LEGENDA, 'izin_menunggu'] : LEGENDA;
  return (
    <>
      {judul('Kehadiran', `${tulis(rk.hariSekolah)} hari sekolah dalam periode`, r.memenuhi?.tanpa_keterangan === true)}
      <div className="ph-st4">
        {kartu.map(([kunci, kolom]) => (
          <div key={kunci}>
            <span className="ic">{ikonStatus(kunci, 18)}</span>
            <span className="tx"><small>{STATUS[kunci][0]}</small><b>{tulis(rk[kolom])} <i>hari</i></b></span>
          </div>
        ))}
      </div>
      <p className="ph-cap">Per hari sekolah, dari yang terlama ke terbaru</p>
      <div className="ph-dg">
        {hari.map((h) => {
          const nama = `${tanggalTampil(h.tanggal)}: ${h.status === 'belum_ada_catatan' ? 'Belum ada catatan' : STATUS[h.status][0]}`;
          if (h.status === 'belum_ada_catatan') return <span className="ph-dc kg-off" key={h.tanggal} title={nama} role="img" aria-label={nama} />;
          const warna = STATUS[h.status][2];
          if (h.status === 'izin_menunggu') {
            return (
              <span className="ph-dc kg-off" key={h.tanggal} title={nama} role="img" aria-label={nama} style={{ color: `var(--${warna}-t)` }}>
                <Ikon nama={STATUS[h.status][1]} s={14} w={2} />
              </span>
            );
          }
          return (
            <span className="ph-dc" key={h.tanggal} title={nama} role="img" aria-label={nama} style={{ background: `var(--${warna}-l)`, color: `var(--${warna}-t)` }}>
              <Ikon nama={STATUS[h.status][1]} s={14} w={2} />
            </span>
          );
        })}
      </div>
      <div className="ph-lg">
        {legenda.map((k) => <span key={k}>{ikonStatus(k, 14)}{STATUS[k][0]}</span>)}
        <span><span className="ph-dc kg-off ph-dc-kecil" aria-hidden="true" />Belum ada catatan</span>
      </div>
    </>
  );
};

const bagianTugas = (r) => {
  const t = r.tugas;
  const sub = t ? `${t.tidakDikumpulkan} dari ${t.jatuhTempo} tugas` : 'Belum ada tugas pada periode ini';
  let isi;
  if (!t) isi = <p className="kx-sb">-. Belum ada tugas pada periode ini.</p>;
  else if (t.tidakDikumpulkan === 0 || t.perMapel.length === 0) isi = <p className="kx-sb">Semua tugas yang jatuh tempo sudah dikumpulkan.</p>;
  else {
    isi = (
      <ul className="ph-li">
        {t.perMapel.map((x) => <li key={x.mapel}><span>{x.mapel}</span><b>{`${tulis(x.tidakDikumpulkan)} dari ${tulis(x.jatuhTempo)} tugas`}</b></li>)}
      </ul>
    );
  }
  return <>{judul('Tugas tidak dikumpulkan', sub, Boolean(t) && r.memenuhi?.tugas === true)}{isi}</>;
};

const bagianNilai = (r) => {
  const n = r.nilai;
  const sub = n ? `${n.diBawahKktp} dari ${n.jumlahDinilai} mata pelajaran` : 'Belum ada penilaian pada periode ini';
  let isi;
  if (!n) isi = <p className="kx-sb">-. Belum ada penilaian pada periode ini.</p>;
  else if (n.diBawahKktp === 0 || n.mapel.length === 0) isi = <p className="kx-sb">Semua mata pelajaran mencapai KKTP.</p>;
  else {
    isi = (
      <ul className="ph-li">
        {n.mapel.map((x) => (
          <li key={x.mapel}>
            <span>{x.mapel}{x.diBawah && <span className="ph-tg w ph-tg-kecil">Di bawah KKTP</span>}</span>
            <b>{`${tulis(x.nilai)} dari KKTP ${x.kktp === null ? '-' : tulis(x.kktp)}`}</b>
          </li>
        ))}
      </ul>
    );
  }
  return <>{judul('Nilai di bawah KKTP', sub, Boolean(n) && r.memenuhi?.nilai === true)}{isi}</>;
};

const bagianTindakLanjut = (r) => {
  const tl = r.tindakLanjut;
  return (
    <>
      <h3 className="ph-h3"><span>Catatan tindak lanjut</span></h3>
      <div className="ph-tl">
        <StatusTindakLanjut label={tl.statusLabel} warna={tl.statusWarna} tanggal={tl.pada} awalan={false} />
        {tl.status === 'BELUM' && tl.riwayat.length === 0 ? <p>Belum ada catatan tindak lanjut untuk murid ini.</p> : (
          <>
            <ul className="ph-li ph-rwl" aria-label="Riwayat tindak lanjut">
              {tl.riwayat.map((b) => (
                <li className="ph-rw" key={b.kunci}>
                  <span>{b.catatanLabel ? `${b.statusLabel}, ${b.catatanLabel}` : b.statusLabel}</span>
                  {b.tanggal && <b>{tanggalTampil(b.tanggal)}</b>}
                </li>
              ))}
            </ul>
            {tl.adaLebih && <p>Menampilkan 10 riwayat terbaru.</p>}
            <p>Isi catatan tidak ditampilkan di sini.</p>
          </>
        )}
      </div>
    </>
  );
};

const RincianMurid = ({ buka, userId, murid, rentang = null, onTutup }) => {
  const siswaId = murid?.siswaId ?? null;
  const kueri = useQuery({
    queryKey: kunciRincianMurid(userId, siswaId, rentang),
    queryFn: ({ signal }) => ambilRincianMurid(axiosInstance, siswaId, rentang, signal),
    enabled: Boolean(buka && userId && Number.isInteger(siswaId)),
    ...OPSI_KUERI_NAMA,
  });
  useArahkanBilaTerlarang(kueri.error);
  const sisaTenggat = useSisaTenggat(CAKUPAN.semua, CAKUPAN.rincianMurid);
  const tidakAda = kueri.error?.info?.status === 404;
  const r = kueri.data && !kueri.isError ? susunRincianMurid(kueri.data) : null;
  const nama = r?.murid.nama ?? murid?.nama ?? '';
  const kelas = r?.murid.kelas ?? murid?.kelas ?? '';

  let isi;
  if (kueri.isError) {
    isi = tidakAda
      ? <Alert severity="warning" role="alert">{PESAN_RINCIAN_TIDAK_ADA}</Alert>
      : (
        <Alert
          severity="error"
          role="alert"
          action={<Button color="inherit" size="small" onClick={() => kueri.refetch()} disabled={sisaTenggat > 0 || kueri.isFetching}>Coba lagi</Button>}
        >
          {pesanGalatKueri(kueri)}
        </Alert>
      );
  } else if (!r) {
    isi = <Skeleton variant="rounded" height={240} />;
  } else {
    isi = (
      <>
        {kueri.data.meta?.hari_ini_menunggu === true && <Alert severity="info">{KETERANGAN_HARI_INI_MENUNGGU}</Alert>}
        {bagianKehadiran(r)}
        {bagianTugas(r)}
        {bagianNilai(r)}
        {bagianTindakLanjut(r)}
      </>
    );
  }

  return (
    <PanelSamping buka={buka} onTutup={onTutup} labelledby="judul-rincian-murid" lebar={460}>
      <Box className="kp" style={VARIABEL} sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
        <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px', p: '28px 28px 12px' }}>
          <Box>
            <Box component="h2" id="judul-rincian-murid" sx={{ m: 0, fontSize: '18px', lineHeight: 1.4, fontWeight: 600 }}>Rincian murid</Box>
            <Box component="p" sx={{ m: '2px 0 0', fontSize: '15px', lineHeight: '24px', color: 'var(--t5)' }}>
              {r ? `Dihitung dari absensi harian, tugas, dan nilai pada ${tulis(r.kehadiran.ringkasan.hariSekolah)} hari sekolah.` : 'Dihitung dari absensi harian, tugas, dan nilai.'}
            </Box>
          </Box>
          <button type="button" className="dlg-x" aria-label="Tutup" onClick={onTutup}><Ikon nama="x" s={20} w={1.8} /></button>
        </Box>
        <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto', p: '12px 28px 20px' }} aria-busy={kueri.isFetching || undefined}>
          <div className="ph-sh">
            <div className="ph-sp">
              <span className="ph-av lg" aria-hidden="true">{inisialNama(nama)}</span>
              <div><b>{nama}</b><small>{kelas}</small></div>
            </div>
            {isi}
          </div>
        </Box>
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', p: '16px 28px 28px' }}>
          <button type="button" className="btn-t" onClick={onTutup}>Tutup</button>
        </Box>
      </Box>
    </PanelSamping>
  );
};

RincianMurid.propTypes = {
  buka: PropTypes.bool.isRequired,
  userId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  murid: PropTypes.shape({ siswaId: PropTypes.number, nama: PropTypes.string, kelas: PropTypes.string }),
  rentang: PropTypes.shape({ dari: PropTypes.string, sampai: PropTypes.string }),
  onTutup: PropTypes.func.isRequired,
};

export default RincianMurid;
