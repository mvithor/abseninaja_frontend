// Blok 5 (hal 8): antrean izin murid, izin pegawai, dan sesi belum diisi dalam tab berhitungan.
import { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { useQuery } from '@tanstack/react-query';
import { Avatar, Box, Button, ButtonBase, Collapse, Skeleton, Tab, Tabs, Typography } from '@mui/material';
import { IconCheck, IconClock, IconInbox } from '@tabler/icons-react';
import AlertOtomatis from 'src/components/alerts/AlertOtomatis';
import SemesterKosong from 'src/components/semester-kosong/SemesterKosong';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import { adalahTanpaSemesterAktif } from 'src/utils/semesterKosong';
import AvatarOrang from '../../../../layouts/admin-sekolah/AvatarOrang.jsx';
import { jamTampil, menitDiZona, teksDurasi } from '../aturan/waktu.js';
import { adalahBelumTersedia } from '../sumber/muat.js';
import { JENIS_IZIN, keteranganIzin, kunciDiputuskan, petakanIzin, urutkanIzin } from '../sumber/izin.js';
import { urutkanSesi } from '../sumber/sesi.js';
import { kueriIzin, kueriSesi, useHariSekolah, useSesiAdminAktif } from '../kueri.js';
import Kartu, { Keterangan } from '../umum/Kartu.jsx';
import Kosong from '../umum/Kosong.jsx';
import useKeadaan from '../useKeadaan.js';
import { PONSEL, useSekarang } from '../umum/layar.js';
import { useToast } from '../umum/konteksToast.js';
import DialogTolak from './DialogTolak.jsx';
import DialogRincianIzin from './DialogRincianIzin.jsx';
import useKeputusanAntrean, { TUTUP_BARIS_MS } from './useKeputusanAntrean.js';

export const BATAS_ANTREAN = 8;

// Tampak 34 px, area sentuh 44 px.
const tombolBaris = {
  position: 'relative', height: 34, minWidth: 74, fontSize: '0.8125rem',
  '&::after': { content: '""', position: 'absolute', inset: '-5px 0' },
  [PONSEL]: { fontSize: '0.78125rem' },
};

const Baris = ({ avatar, judul, keterangan, children }) => (
  <Box
    component="li"
    sx={(t) => ({
      display: 'flex', alignItems: 'center', flexWrap: 'wrap', columnGap: 1.5, rowGap: 1, minHeight: 74, py: 1.25, px: 0.5,
      borderBottom: `1px solid ${t.admin.warna.garis}`,
      borderRadius: 0,
      '&:hover': { bgcolor: t.admin.warna.kabut },
    })}
  >
    {avatar}
    <Box sx={{ flex: '1 1 0', minWidth: 0 }}>
      {judul}
      <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>{keterangan}</Typography>
    </Box>
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, [PONSEL]: { flexBasis: '100%', pl: '48px' } }}>{children}</Box>
  </Box>
);
Baris.propTypes = {
  avatar: PropTypes.node.isRequired, judul: PropTypes.node.isRequired, keterangan: PropTypes.string.isRequired, children: PropTypes.node.isRequired,
};

export const BarisIzin = ({ butir, keterangan, nonaktif, onSetujui, onTolak, onRincian }) => {
  const label = (aksi) => [aksi, 'izin', butir.nama, butir.tanggalIzin].filter(Boolean).join(' ');
  return (
    <Baris
      avatar={<AvatarOrang nama={butir.nama} fotoUrl={butir.fotoUrl} />}
      judul={(
        <ButtonBase
          onClick={() => onRincian(butir)}
          aria-haspopup="dialog"
          sx={{ display: 'block', textAlign: 'left', borderRadius: '6px', maxWidth: '100%', '&:hover': { textDecoration: 'underline' } }}
        >
          <Typography variant="subtitle2" component="span">{butir.nama}</Typography>
        </ButtonBase>
      )}
      keterangan={keterangan}
    >
      <Button size="small" variant="outlined" sx={tombolBaris} disabled={nonaktif} aria-label={label('Setujui')} onClick={() => onSetujui(butir)}>
        Setujui
      </Button>
      <Button
        size="small"
        variant="text"
        sx={(t) => ({ ...tombolBaris, minWidth: 56, color: t.admin.warna.tinta700, '&:hover': { bgcolor: t.admin.warna.kabut, color: t.admin.warna.tinta900 } })}
        disabled={nonaktif}
        aria-label={label('Tolak')}
        aria-haspopup="dialog"
        onClick={() => onTolak(butir)}
      >
        Tolak
      </Button>
    </Baris>
  );
};
BarisIzin.propTypes = {
  butir: PropTypes.object.isRequired, keterangan: PropTypes.string.isRequired, nonaktif: PropTypes.bool.isRequired,
  onSetujui: PropTypes.func.isRequired, onTolak: PropTypes.func.isRequired, onRincian: PropTypes.func.isRequired,
};

const BarisSesi = ({ sesi, onLihat }) => (
  <Baris
    avatar={(
      <Avatar aria-hidden variant="rounded" sx={(t) => ({ width: 36, height: 36, borderRadius: '6px', bgcolor: t.admin.penanda, color: t.admin.warna.tinta900 })}>
        <IconClock size={18} stroke={1.6} />
      </Avatar>
    )}
    judul={<Typography variant="subtitle2">{`${sesi.mapel}, ${sesi.kelas}`}</Typography>}
    keterangan={[jamTampil(sesi.jamMulai), sesi.guru, sesi.lewatMenit !== null && `lewat ${teksDurasi(sesi.lewatMenit)}`].filter(Boolean).join(' · ')}
  >
    <Button
      size="small"
      variant="outlined"
      sx={tombolBaris}
      aria-haspopup="dialog"
      aria-label={`Lihat sesi ${sesi.mapel}, ${sesi.kelas}`}
      onClick={() => onLihat(sesi.kunci)}
    >
      Lihat sesi
    </Button>
  </Baris>
);
BarisSesi.propTypes = { sesi: PropTypes.object.isRequired, onLihat: PropTypes.func.isRequired };

const PerluDitindaklanjuti = ({ onLihatSesi }) => {
  const zona = useSchoolTimezone();
  const sekarang = useSekarang();
  const aktif = useSesiAdminAktif();
  const murid = useQuery(kueriIzin('murid', aktif));
  const pegawai = useQuery(kueriIzin('pegawai', aktif));
  const hariIni = useHariSekolah();
  const sesi = useQuery(kueriSesi(hariIni));
  const toast = useToast();
  const keadaan = useKeadaan();
  const [tab, setTab] = useState('semua');
  const [semua, setSemua] = useState(false);
  const [tolak, setTolak] = useState(null);
  const [rincian, setRincian] = useState(null);

  const izinMurid = petakanIzin('murid', murid.data);
  const izinPegawai = petakanIzin('pegawai', pegawai.data);
  // Jawaban untuk tanggal lain (server belum berganti hari) tidak dipakai.
  const sesiSiap = Boolean(sesi.data?.daftar) && (!sesi.data.tanggal || sesi.data.tanggal === hariIni);
  const sesiBelum = sesiSiap
    ? urutkanSesi(sesi.data.daftar, menitDiZona(zona, sekarang)).filter((s) => s.status === 'belum_diisi' && s.wajibIsi !== false)
    : [];
  const keputusan = useKeputusanAntrean(
    murid.data && pegawai.data ? [...izinMurid, ...izinPegawai].map((b) => b.kunci).join('|') : null,
    [...kunciDiputuskan('murid', murid.data), ...kunciDiputuskan('pegawai', pegawai.data)].join('|'),
  );
  // Baris yang sedang menutup tetap di tempatnya (tidak dihitung) sampai animasinya selesai.
  const sedangMenutup = new Set(keputusan.menutup);
  const selesai = (b) => keputusan.tersimpan(b.kunci) || sedangMenutup.has(b.kunci);
  const tampilMurid = petakanIzin('murid', murid.data, sedangMenutup);
  const tampilPegawai = petakanIzin('pegawai', pegawai.data, sedangMenutup);

  // Dialog tolak usang: izinnya sudah tidak Menunggu (diputuskan di tempat lain) selagi dialog terbuka.
  const tolakUsang = Boolean(tolak && murid.data && pegawai.data && !keputusan.sibuk && !keputusan.tersimpan(tolak.kunci)
    && ![...izinMurid, ...izinPegawai].some((b) => b.kunci === tolak.kunci));
  useEffect(() => {
    if (!tolakUsang) return;
    setTolak(null);
    toast({ jenis: 'galat', judul: 'Izin sudah diputuskan', teks: `Pengajuan ${tolak.nama} tidak lagi menunggu keputusan.` });
  }, [tolakUsang, tolak, toast]);

  const kelompok = {
    semua: [...urutkanIzin([...tampilMurid, ...tampilPegawai]), ...sesiBelum],
    murid: urutkanIzin(tampilMurid),
    pegawai: urutkanIzin(tampilPegawai),
    sesi: sesiBelum,
  };
  const siap = { murid: Boolean(murid.data), pegawai: Boolean(pegawai.data), sesi: sesiSiap };
  const adaData = siap.murid || siap.pegawai || siap.sesi;
  // Baris yang sudah diputuskan tidak ikut dihitung walaupun daftarnya belum dimuat ulang.
  const hitung = (nama) => kelompok[nama].filter((b) => !selesai(b)).length;
  const TAB = [
    ['semua', 'Semua', adaData],
    ['murid', JENIS_IZIN.murid.judul, siap.murid],
    ['pegawai', JENIS_IZIN.pegawai.judul, siap.pegawai],
    ['sesi', 'Sesi belum diisi', siap.sesi],
  ];

  const butir = kelompok[tab];
  const tampil = semua ? butir : butir.slice(0, BATAS_ANTREAN);
  // Sekolah baru belum punya semester aktif: itu bagian dari langkah penyiapan, bukan hal yang perlu diperingatkan lagi.
  const galatSemester = !keadaan.baru && [murid.error, pegawai.error, sesi.error].some(adalahTanpaSemesterAktif);
  const gagal = [['Izin murid', murid], ['Izin pegawai', pegawai], ['Sesi mengajar', sesi]]
    .filter(([, k]) => k.error && !adalahTanpaSemesterAktif(k.error));
  const memuat = [murid, pegawai, sesi].some((k) => k.data === undefined && !k.error);
  // Seluruh antrean kosong hanya dinyatakan bila ketiga sumbernya memang sudah dijawab.
  const terjawab = [[murid, siap.murid], [pegawai, siap.pegawai], [sesi, siap.sesi]]
    .every(([k, ada]) => ada || (keadaan.baru && adalahTanpaSemesterAktif(k.error)));
  const semuaKosong = terjawab && gagal.length === 0 && hitung('semua') === 0 && sedangMenutup.size === 0;
  const kosong = (ringkas) => (keadaan.belumMulai ? (
    <Kosong
      ikon={IconInbox}
      judul="Belum ada yang perlu ditindaklanjuti"
      keterangan="Izin murid, izin pegawai, dan sesi yang belum diisi akan muncul di sini."
      ringkas={ringkas}
    />
  ) : (
    <Kosong ikon={IconCheck} judul="Semua sudah ditindaklanjuti" keterangan="Tidak ada izin atau sesi yang menunggu." ringkas />
  ));

  return (
    <Kartu judul="Perlu ditindaklanjuti" idJudul="judul-antrean">
      {!semuaKosong && (
        <Tabs
          value={tab}
          onChange={(_e, nilai) => { setTab(nilai); setSemua(false); }}
          variant="scrollable"
          scrollButtons={false}
          aria-label="Jenis tindakan"
          sx={(t) => ({
            minHeight: 44, borderBottom: `1px solid ${t.admin.warna.garis}`,
            '& .MuiTab-root': { minWidth: 0, px: '14px', color: t.admin.warna.tinta700 },
            '& .MuiTab-root.Mui-selected': { color: t.admin.warna.tautan },
            '& .MuiTabs-indicator': { height: 2, bgcolor: t.admin.warna.fokus },
          })}
        >
          {TAB.map(([nilai, label, diketahui]) => (
            <Tab key={nilai} value={nilai} label={`${label} ${diketahui ? hitung(nilai) : '-'}`} />
          ))}
        </Tabs>
      )}

      {keputusan.pesan && (
        <AlertOtomatis
          severity={keputusan.pesan.jenis === 'ditolak' ? 'error' : 'warning'}
          durasi={0}
          tombolTutup
          onTutup={keputusan.tutupPesan}
          sx={{ mt: 1.5 }}
        >
          {keputusan.pesan.teks}
        </AlertOtomatis>
      )}
      {galatSemester && <SemesterKosong peran="admin" ringkas sx={{ mt: 1.5 }} />}
      {gagal.map(([nama, kueri]) => (
        <Box key={nama} role="alert" sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, mt: 1 }}>
          <Typography variant="body2" color="text.secondary">
            {kueri.data ? `${nama} gagal dimuat ulang. Daftar mungkin belum terbaru.` : `${nama} gagal dimuat.`}
          </Typography>
          <Button size="small" variant="text" onClick={() => kueri.refetch()}>Coba lagi</Button>
        </Box>
      ))}

      {memuat && !adaData && <Skeleton variant="rounded" height={160} sx={{ mt: 1.5 }} aria-label="Memuat" />}
      {tab === 'sesi' && adalahBelumTersedia(sesi.data) && <Keterangan>Data belum tersedia</Keterangan>}
      {tab === 'sesi' && sesi.data?.daftar && !sesiSiap && <Keterangan>Menunggu data hari ini.</Keterangan>}
      {semuaKosong && kosong(false)}
      {!semuaKosong && butir.length === 0 && (tab === 'semua' ? adaData && !memuat && gagal.length === 0 : siap[tab]) && kosong(true)}
      <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
        {tampil.map((b) => (b.status === 'belum_diisi'
          ? <BarisSesi key={b.kunci} sesi={b} onLihat={onLihatSesi} />
          : (
            <Collapse key={b.kunci} in={!selesai(b)} timeout={TUTUP_BARIS_MS} unmountOnExit component="div">
              <BarisIzin
                butir={b}
                keterangan={[keteranganIzin(b, zona, sekarang), keputusan.belumPasti(b.kunci) && 'keputusan sebelumnya belum dapat dipastikan'].filter(Boolean).join(' · ')}
                nonaktif={keputusan.nonaktif || keputusan.belumPasti(b.kunci)}
                onSetujui={(x) => keputusan.putuskan(x, 'Disetujui')}
                onTolak={(x) => { keputusan.tutupPesan(); setTolak(x); }}
                onRincian={setRincian}
              />
            </Collapse>
          )))}
      </Box>
      {butir.length > BATAS_ANTREAN && (
        <Button variant="text" size="small" sx={{ mt: 1 }} onClick={() => setSemua((v) => !v)}>
          {semua ? 'Tampilkan lebih sedikit' : `Tampilkan ${butir.length - BATAS_ANTREAN} lagi`}
        </Button>
      )}

      {tolak && (
        <DialogTolak
          butir={tolak}
          sibuk={keputusan.sibuk}
          galatKirim={keputusan.pesan?.teks}
          jeda={keputusan.jeda || keputusan.belumPasti(tolak.kunci)}
          onBatal={() => setTolak(null)}
          onKirim={(catatan) => keputusan.putuskan(tolak, 'Ditolak', catatan, () => setTolak(null))}
        />
      )}
      {rincian && (
        <DialogRincianIzin
          butir={rincian}
          nonaktif={keputusan.nonaktif || keputusan.belumPasti(rincian.kunci) || selesai(rincian)}
          onSetujui={(x) => { setRincian(null); keputusan.putuskan(x, 'Disetujui'); }}
          onTolak={(x) => { setRincian(null); keputusan.tutupPesan(); setTolak(x); }}
          onTutup={() => setRincian(null)}
        />
      )}
    </Kartu>
  );
};

PerluDitindaklanjuti.propTypes = { onLihatSesi: PropTypes.func.isRequired };

export default PerluDitindaklanjuti;
