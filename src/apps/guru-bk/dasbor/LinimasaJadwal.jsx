import PropTypes from 'prop-types';
import { Box } from '@mui/material';
import {
  IconCalendarEvent,
  IconCheck,
  IconClock,
  IconMapPin,
  IconNotes,
  IconX,
} from '@tabler/icons-react';
import { metaStatusJadwal } from 'src/components/jadwal-bk/jadwalConfig';
import { FONT_ISI, PONSEL_BK, RADIUS, useToken } from '../tampilan/tokenBk';
import { Kartu, KeadaanKosongBk, RangkaBaris, Tag, TombolKecil } from '../tampilan/potonganBk';
import { jamTitik, keMenit, selisihTeks } from './hitungBk';
import GalatPanel from './GalatPanel';

const KOLOM = { gridTemplateColumns: '48px 28px minmax(0, 1fr)', columnGap: '12px', [PONSEL_BK]: { gridTemplateColumns: '28px minmax(0, 1fr)', columnGap: '10px' } };
const garisRel = (warna) => ({
  content: '""',
  position: 'absolute',
  left: 73,
  top: 0,
  bottom: 0,
  width: 2,
  backgroundColor: warna,
  [PONSEL_BK]: { left: 13 },
});

/**
 * Agenda konseling hari ini sebagai linimasa dengan rel waktu dan penanda "Sekarang" (rancangan .sj-l).
 * Sesi selesai bertanda centang, sesi berikutnya ditonjolkan. Di ponsel kolom jam pindah ke dalam kartu.
 */
const LinimasaJadwal = ({ data, isLoading, jamSekarang, onKalender, onIsiJurnal, onProfil, belumDiatur = false, onAturJadwal, hariLibur = false, galat, onCobaLagi, labelZona = '' }) => {
  const t = useToken();
  const menitSekarang = keMenit(jamSekarang);
  const urut = [...data].sort((a, b) => String(a.jam_mulai).localeCompare(String(b.jam_mulai)));
  const selesai = urut.filter((j) => j.status?.kode === 'selesai').length;
  const berikutnya = urut.find(
    (j) => j.status?.kode === 'terjadwal' && keMenit(j.jam_mulai) >= (menitSekarang ?? -1),
  );
  // Penanda "Sekarang" disisipkan sebelum sesi pertama yang jam mulainya belum lewat, atau di ujung.
  const sesudah = urut.findIndex((j) => keMenit(j.jam_mulai) > menitSekarang);
  const indeksPenanda = menitSekarang == null ? -1 : sesudah === -1 ? urut.length : sesudah;

  const keterangan = isLoading || galat || urut.length === 0
    ? undefined
    : `${urut.length} sesi, ${selesai} selesai${berikutnya ? `, berikutnya pukul ${jamTitik(berikutnya.jam_mulai)}` : ''}. Jurnal diisi setelah sesi selesai.`;

  const renderAksi = (jadwal) => {
    const kode = jadwal.status?.kode || 'terjadwal';
    if (kode === 'selesai') {
      if (jadwal.jurnal_id) {
        return (
          <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: '6px', minHeight: 36, font: `600 12px/1 ${FONT_ISI}`, color: t.t5, '& svg': { color: t.m600 } }}>
            <IconNotes size={14} /> Jurnal terisi
          </Box>
        );
      }
      // Hanya pemilik jadwal yang bisa mencatat hasilnya.
      return jadwal.bisa_ubah && onIsiJurnal ? (
        <TombolKecil onClick={() => onIsiJurnal(jadwal)} sx={{ bgcolor: t.kertas }}>Isi jurnal</TombolKecil>
      ) : null;
    }
    // Sesi kelompok tidak punya satu profil untuk dibuka.
    return kode === 'terjadwal' && jadwal.siswa?.length === 1 && onProfil ? (
      <TombolKecil onClick={() => onProfil(jadwal.siswa[0])} sx={{ bgcolor: t.kertas }}>Buka profil murid</TombolKecil>
    ) : null;
  };

  const renderBaris = (jadwal) => {
    const kode = jadwal.status?.kode || 'terjadwal';
    const meta = metaStatusJadwal(kode);
    const isBerikutnya = berikutnya?.id === jadwal.id;
    const batal = kode === 'dibatalkan';
    const Ikon = kode === 'selesai' ? IconCheck : batal ? IconX : IconClock;
    const sisa = isBerikutnya && menitSekarang != null ? keMenit(jadwal.jam_mulai) - menitSekarang : null;
    const murid = (jadwal.siswa || [])
      .map((s) => [s.nama, s.kelas?.nama].filter(Boolean).join(' · '))
      .join(', ');
    const aksi = renderAksi(jadwal);

    return (
      <Box
        key={jadwal.id}
        component="li"
        sx={{
          position: 'relative',
          display: 'grid',
          ...KOLOM,
          pb: '12px',
          '&:last-of-type': { pb: 0 },
          '&::before': garisRel(t.garis),
          '&:first-of-type::before': { top: 26 },
          '&:last-of-type::before': { bottom: 'auto', height: 26 },
        }}
      >
        <Box sx={{ pt: '14px', textAlign: 'right', fontVariantNumeric: 'tabular-nums', [PONSEL_BK]: { display: 'none' } }}>
          <Box component="b" sx={{ display: 'block', font: `600 14px/1.3 ${FONT_ISI}`, color: t.t9 }}>
            {jamTitik(jadwal.jam_mulai)}
          </Box>
          <Box component="span" sx={{ display: 'block', fontSize: 14, lineHeight: 1.3, color: t.t5 }}>
            {jamTitik(jadwal.jam_selesai)}
          </Box>
        </Box>
        <Box
          aria-hidden
          sx={{
            position: 'relative',
            zIndex: 1,
            width: 28,
            height: 28,
            mt: '12px',
            borderRadius: '50%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: `0 0 0 4px ${t.kertas}`,
            bgcolor: kode === 'selesai' ? t.m100 : isBerikutnya ? t.m600 : t.kabut,
            color: kode === 'selesai' ? t.m700 : isBerikutnya ? t.kertas : t.t5,
          }}
        >
          <Ikon size={14} stroke={kode === 'selesai' ? 2.4 : 2} />
        </Box>
        <Box
          sx={{
            minWidth: 0,
            p: '14px 16px',
            borderRadius: `${RADIUS}px`,
            bgcolor: isBerikutnya ? t.m50 : t.kabut,
            opacity: batal ? 0.7 : 1,
          }}
        >
          <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '6px 10px' }}>
            <Box sx={{ font: `600 14px/1.4 ${FONT_ISI}`, color: t.t9, textDecoration: batal ? 'line-through' : 'none' }}>
              {jadwal.jenis_layanan?.label || 'Konseling'}
            </Box>
            {isBerikutnya ? (
              <Tag sx={{ bgcolor: t.m600, color: t.kertas }}>
                Berikutnya{sisa != null ? ` · ${selisihTeks(sisa)}` : ''}
              </Tag>
            ) : kode === 'selesai' ? (
              <Tag nada="merek">{meta.label}</Tag>
            ) : (
              <Tag nada="netral" sx={{ bgcolor: t.kertas }}>{meta.label}</Tag>
            )}
          </Box>
          <Box sx={{ display: 'none', mt: '2px', font: `600 12px/1.5 ${FONT_ISI}`, color: t.m700, [PONSEL_BK]: { display: 'block' } }}>
            {[jamTitik(jadwal.jam_mulai), jamTitik(jadwal.jam_selesai)].filter(Boolean).join(' sampai ')} {labelZona}
          </Box>
          <Box sx={{ mt: '2px', fontSize: 15, color: t.t7, overflowWrap: 'anywhere' }}>{murid || '-'}</Box>
          {(jadwal.topik || jadwal.lokasi) && (
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: '4px 16px', mt: '8px', fontSize: 14, lineHeight: 1.4, color: t.t5 }}>
              {jadwal.topik && (
                <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: '6px', minWidth: 0, overflowWrap: 'anywhere' }}>
                  <IconNotes size={14} /> {jadwal.topik}
                </Box>
              )}
              {jadwal.lokasi && (
                <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: '6px', minWidth: 0, overflowWrap: 'anywhere' }}>
                  <IconMapPin size={14} /> {jadwal.lokasi}
                </Box>
              )}
            </Box>
          )}
          {aksi && <Box sx={{ mt: '10px' }}>{aksi}</Box>}
        </Box>
      </Box>
    );
  };

  const renderPenanda = () => (
    <Box
      key="penanda-sekarang"
      component="li"
      sx={{
        position: 'relative',
        display: 'grid',
        ...KOLOM,
        alignItems: 'center',
        pb: '12px',
        '&::before': garisRel(t.m200),
        '&:last-of-type': { pb: 0 },
        '&:last-of-type::before': { bottom: '50%' },
      }}
    >
      <Box sx={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums', [PONSEL_BK]: { display: 'none' } }}>
        <Box component="b" sx={{ font: `700 14px/1.3 ${FONT_ISI}`, color: t.m700 }}>
          {jamTitik(jamSekarang)}
        </Box>
      </Box>
      <Box
        aria-hidden
        sx={{
          position: 'relative',
          zIndex: 1,
          width: 28,
          height: 28,
          borderRadius: '50%',
          bgcolor: t.kertas,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          boxShadow: `0 0 0 4px ${t.kertas}`,
        }}
      >
        <Box sx={{ width: 12, height: 12, borderRadius: '50%', bgcolor: t.m600 }} />
      </Box>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: '10px', font: `600 12px/1 ${FONT_ISI}`, color: t.m700 }}>
        Sekarang
        <Box sx={{ flex: 1, height: 2, borderRadius: '1px', bgcolor: t.m200 }} />
      </Box>
    </Box>
  );

  const baris = urut.map(renderBaris);
  if (indeksPenanda >= 0) baris.splice(indeksPenanda, 0, renderPenanda());

  return (
    <Kartu judul="Jadwal konseling hari ini" aksiLabel="Kalender" onAksi={onKalender} keterangan={keterangan}>
      {isLoading ? (
        <RangkaBaris jumlah={3} tinggi={76} />
      ) : galat ? (
        <GalatPanel judul="Jadwal gagal dimuat" pesan={galat} onCobaLagi={onCobaLagi} />
      ) : urut.length === 0 ? (
        belumDiatur ? (
          <KeadaanKosongBk
            icon={IconCalendarEvent}
            judul="Belum ada jadwal konseling"
            aksiLabel={onAturJadwal ? 'Atur jadwal konseling' : undefined}
            onAksi={onAturJadwal}
          >
            Sesi hari ini muncul di sini setelah jadwal konseling diatur.
          </KeadaanKosongBk>
        ) : (
          <KeadaanKosongBk
            icon={IconCalendarEvent}
            judul="Tidak ada layanan hari ini"
            aksiLabel="Lihat kalender konseling"
            onAksi={onKalender}
          >
            {hariLibur
              ? 'Hari libur, jadi tidak ada sesi konseling.'
              : 'Sesi konseling yang dijadwalkan untuk hari ini akan muncul di sini.'}
          </KeadaanKosongBk>
        )
      ) : (
        <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>{baris}</Box>
      )}
    </Kartu>
  );
};

LinimasaJadwal.propTypes = {
  data: PropTypes.array.isRequired,
  isLoading: PropTypes.bool,
  jamSekarang: PropTypes.string,
  onKalender: PropTypes.func.isRequired,
  onIsiJurnal: PropTypes.func,
  onProfil: PropTypes.func,
  belumDiatur: PropTypes.bool,
  onAturJadwal: PropTypes.func,
  hariLibur: PropTypes.bool,
  galat: PropTypes.string,
  onCobaLagi: PropTypes.func,
  labelZona: PropTypes.string,
};

export default LinimasaJadwal;
