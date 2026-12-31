// Isi panel di bawah kepala: kotak keterangan menurut status, kehadiran, jurnal, dan riwayat pengingat (kelas .sx-bn,
// .sx-sec, .sx-ab, .sx-dl, .sx-ke, .sx-rm rancangan). Semua teks dari server tampil sebagai teks biasa.
import PropTypes from 'prop-types';
import { Box } from '@mui/material';
import {
  IconAlertTriangle, IconBell, IconCircleCheck, IconCircleX, IconClock, IconFile, IconInfoCircle, IconNotebook, IconPlus,
  IconUserX, IconUsers,
} from '@tabler/icons-react';
import { HURUF_ISI, HURUF_JUDUL } from '../../../../theme/admin/token.js';
import { PONSEL } from '../../dasbor/umum/layar.js';
import { isiJurnal, keteranganStatus, ringkasKehadiran, riwayatPengingat } from './aturanRincian.js';
import { bentukMeta, bentukSesi } from '../bentuk.js';
import { usePortalSesi } from '../konteksPortal.js';
import { TEKS_DISEMBUNYIKAN } from '../../../../portals/aksesLayar.js';
import { IkonBerhalangan, IkonBerlangsung } from '../Ikon.jsx';

const IKON_KOTAK = {
  awas: IconAlertTriangle, putar: IkonBerlangsung, jam: IconClock, nonaktif: IconUserX, berhalangan: IkonBerhalangan,
  selesai: IconCircleCheck,
};

const redup = (t) => ({ m: 0, fontSize: '15px', color: t.admin.warna.tinta500 });
const DAFTAR = { listStyle: 'none', m: 0, p: 0, display: 'flex', flexDirection: 'column' };

const Kotak = ({ sesi, meta, zona }) => {
  const keterangan = keteranganStatus(sesi, meta, zona);
  if (!keterangan) return null;
  const Ikon = IKON_KOTAK[keterangan.ikon];
  const penanda = keterangan.rupa === 'penanda';
  return (
    <Box
      role="note"
      sx={(t) => ({
        display: 'flex', alignItems: 'center', gap: '12px', p: '14px 12px 14px 16px', borderRadius: '12px', fontSize: '15px',
        lineHeight: 1.5, color: t.admin.warna.tinta700,
        background: { penanda: t.admin.penanda, lembut: t.admin.merek[50], kabut: t.admin.warna.kabut }[keterangan.rupa],
        '& svg': { flex: 'none', color: penanda ? t.admin.status.terlambat : t.admin.merek[600] },
        '& b': { color: t.admin.warna.tinta900 },
      })}
    >
      <Ikon size={18} stroke={1.6} aria-hidden="true" />
      <Box component="span" sx={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>
        {keterangan.bagian.map((b, i) => (typeof b === 'string' ? b : <b key={i}>{b.tebal}</b>))}
      </Box>
    </Box>
  );
};
Kotak.propTypes = { sesi: bentukSesi.isRequired, meta: bentukMeta, zona: PropTypes.string.isRequired };

const Seksi = ({ judul, ikon, children }) => {
  const Ikon = ikon;
  return (
    <Box component="section" sx={{ mt: '28px', minWidth: 0, [PONSEL]: { mt: '24px' } }}>
      <Box
        component="h3"
        sx={(t) => ({
          display: 'flex', alignItems: 'center', gap: '8px', m: '0 0 14px', fontFamily: HURUF_JUDUL, fontWeight: 600,
          fontSize: '14px', lineHeight: 1.4, '& svg': { flex: 'none', color: t.admin.merek[600] },
        })}
      >
        <Ikon size={16} stroke={1.8} aria-hidden="true" />
        {judul}
      </Box>
      {children}
    </Box>
  );
};
Seksi.propTypes = { judul: PropTypes.string.isRequired, ikon: PropTypes.elementType.isRequired, children: PropTypes.node.isRequired };

const Kosong = ({ judul, teks }) => (
  <Box
    sx={(t) => ({
      display: 'flex', gap: '14px', p: '18px 16px', borderRadius: '12px', background: t.admin.warna.kabut,
      '& svg': { flex: 'none', mt: '2px', color: t.admin.warna.tinta500 },
    })}
  >
    <IconNotebook size={20} stroke={1.5} aria-hidden="true" />
    <div>
      <Box component="b" sx={{ fontFamily: HURUF_ISI, fontWeight: 600, fontSize: '14px', lineHeight: 1.5 }}>{judul}</Box>
      <Box component="p" sx={(t) => ({ ...redup(t), m: '2px 0 0', lineHeight: 1.55 })}>{teks}</Box>
    </div>
  </Box>
);
Kosong.propTypes = { judul: PropTypes.string.isRequired, teks: PropTypes.string.isRequired };

const IKON_MURID = { sakit: IconPlus, izin: IconFile, alpa: IconCircleX, lain: IconInfoCircle };

const Kehadiran = ({ sesi }) => {
  const { sembunyikan = {} } = usePortalSesi();
  const ringkas = ringkasKehadiran(sesi);
  const { teksHadir, teksTotal } = ringkas;
  // Daftar yang disembunyikan tidak boleh terbaca sebagai "tidak ada yang absen".
  const murid = sembunyikan.tidakHadir ? [] : ringkas.murid;
  const semuaHadir = !sembunyikan.tidakHadir && ringkas.semuaHadir;
  return (
    <Seksi judul="Kehadiran murid" ikon={IconUsers}>
      {teksTotal && (
        <Box component="p" sx={(t) => ({ m: '0 0 10px', color: t.admin.warna.tinta700, '& b': { color: t.admin.warna.tinta900, fontWeight: 600 } })}>
          <b>{teksHadir}</b>{` dari ${teksTotal} murid hadir.`}
        </Box>
      )}
      {murid.length > 0 && (
        <Box component="ul" sx={{ ...DAFTAR, gap: '8px' }}>
          {murid.map((mr, i) => {
            const Ikon = IKON_MURID[mr.jenis];
            return (
              <Box
                component="li"
                // Server tidak mengirim id murid, dan nama bisa sama.
                key={i}
                sx={(t) => ({
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', minHeight: 40,
                  p: '6px 12px', borderRadius: '10px', background: t.admin.warna.kabut,
                })}
              >
                <Box component="span" sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>{mr.nama}</Box>
                <Box
                  component="span"
                  sx={(t) => ({
                    display: 'inline-flex', alignItems: 'center', gap: '5px', minHeight: 26, maxWidth: '60%', p: '0 9px',
                    borderRadius: '6px', background: t.admin.warna.kertas, color: t.admin.warna.tinta700, fontWeight: 600,
                    fontSize: '12px', lineHeight: 1.2, overflowWrap: 'anywhere',
                    '& svg': { flex: 'none', color: mr.jenis === 'lain' ? t.admin.warna.tinta500 : t.admin.status[mr.jenis] },
                  })}
                >
                  <Ikon size={14} stroke={1.9} aria-hidden="true" />
                  {mr.label}
                </Box>
              </Box>
            );
          })}
        </Box>
      )}
      {semuaHadir && <Box component="p" sx={redup}>Semua murid hadir.</Box>}
      {sembunyikan.tidakHadir && <Box component="p" sx={redup}>Daftar murid yang tidak hadir disembunyikan.</Box>}
    </Seksi>
  );
};
Kehadiran.propTypes = { sesi: PropTypes.object.isRequired };

const Jurnal = ({ sesi }) => {
  const { sembunyikan = {} } = usePortalSesi();
  // Catatan yang disembunyikan: jurnal tanpa materi tetap jurnal yang sudah ditulis, bukan "belum ditulis".
  const jurnal = sembunyikan.catatanJurnal && sesi.jurnal
    ? { materi: sesi.jurnal.materi.trim() || '-', catatan: TEKS_DISEMBUNYIKAN }
    : isiJurnal(sesi);
  return (
    <Seksi judul="Jurnal mengajar" ikon={IconNotebook}>
      {jurnal ? (
        <Box
          component="dl"
          sx={(t) => ({
            display: 'grid', gridTemplateColumns: '76px minmax(0,1fr)', gap: '8px 14px', m: 0, lineHeight: 1.55,
            '& dt': { color: t.admin.warna.tinta500 }, '& dd': { m: 0, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' },
            [PONSEL]: { gridTemplateColumns: '64px minmax(0,1fr)' },
          })}
        >
          <dt>Materi</dt><dd>{jurnal.materi}</dd>
          <dt>Catatan</dt><dd>{jurnal.catatan}</dd>
        </Box>
      ) : (
        <Kosong judul="Jurnal belum ditulis" teks="Guru sudah mengisi absensi, tetapi materi dan catatan jurnal masih kosong." />
      )}
    </Seksi>
  );
};
Jurnal.propTypes = { sesi: PropTypes.object.isRequired };

const Riwayat = ({ sesi, meta, zona }) => {
  const riwayat = riwayatPengingat(sesi, meta, zona);
  if (!riwayat) return null;
  return (
    <Seksi judul="Riwayat pengingat" ikon={IconBell}>
      {riwayat.butir.length > 0 ? (
        <Box component="ul" sx={{ ...DAFTAR, gap: '10px' }}>
          {riwayat.butir.map((b, i) => (
            <Box
              component="li"
              key={i}
              sx={(t) => ({
                display: 'flex', alignItems: 'center', gap: '10px', color: t.admin.warna.tinta700,
                '& svg': { flex: 'none', color: t.admin.merek[600] }, '& b': { color: t.admin.warna.tinta900, fontWeight: 600 },
              })}
            >
              <IconBell size={14} stroke={1.8} aria-hidden="true" />
              <Box component="span" sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                {b.jam ? <><b>{b.jam}</b>{` · ${b.teks}`}</> : b.teks}
              </Box>
            </Box>
          ))}
        </Box>
      ) : (
        <Box component="p" sx={redup}>{riwayat.kosong}</Box>
      )}
    </Seksi>
  );
};
Riwayat.propTypes = { sesi: PropTypes.object.isRequired, meta: bentukMeta, zona: PropTypes.string.isRequired };

const BelumAdaData = () => {
  const { sembunyikan = {} } = usePortalSesi();
  return (
    <Kosong
      judul="Belum ada data"
      teks={sembunyikan.tidakHadir
        ? 'Jumlah kehadiran dan materi jurnal muncul setelah guru mengisi sesi ini.'
        : 'Murid yang tidak hadir, materi, dan catatan jurnal muncul setelah guru mengisi sesi ini.'}
    />
  );
};

/** `rincian`: hasil `petakanRincian`. */
const BagianRincian = ({ rincian, meta = null, zona }) => (
  <>
    <Kotak sesi={rincian} meta={meta} zona={zona} />
    {rincian.status === 'sudah_diisi' && (
      <>
        <Kehadiran sesi={rincian} />
        <Jurnal sesi={rincian} />
      </>
    )}
    {['belum_diisi', 'berlangsung', 'guru_nonaktif', 'guru_berhalangan'].includes(rincian.status) && (
      <Seksi judul="Kehadiran murid dan jurnal" ikon={IconNotebook}>
        <BelumAdaData />
      </Seksi>
    )}
    <Riwayat sesi={rincian} meta={meta} zona={zona} />
  </>
);

BagianRincian.propTypes = { rincian: bentukSesi.isRequired, meta: bentukMeta, zona: PropTypes.string.isRequired };

export default BagianRincian;
