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
import { FONT_ISI, RADIUS, useToken } from '../tampilan/tokenBk';
import { Kartu, KeadaanKosongBk, RangkaBaris, Tag } from '../tampilan/potonganBk';
import { keMenit, selisihTeks } from './hitungBk';
import GalatPanel from './GalatPanel';

/**
 * Agenda konseling hari ini sebagai linimasa dengan rel waktu dan penanda "Sekarang"
 * (prototipe .sj-l). Sesi selesai bertanda centang, sesi berikutnya ditonjolkan.
 */
const LinimasaJadwal = ({ data, isLoading, jamSekarang, onKalender, hariLibur = false, galat, onCobaLagi }) => {
  const t = useToken();
  const menitSekarang = keMenit(jamSekarang);
  const urut = [...data].sort((a, b) => String(a.jam_mulai).localeCompare(String(b.jam_mulai)));
  const selesai = urut.filter((j) => j.status?.kode === 'selesai').length;
  const berikutnya = urut.find(
    (j) => j.status?.kode === 'terjadwal' && keMenit(j.jam_mulai) >= (menitSekarang ?? -1),
  );
  // Penanda "Sekarang" disisipkan sebelum sesi pertama yang jam mulainya belum lewat.
  const indeksPenanda =
    menitSekarang == null ? -1 : urut.findIndex((j) => keMenit(j.jam_mulai) > menitSekarang);

  const keterangan = isLoading
    ? undefined
    : urut.length === 0
      ? undefined
      : `${urut.length} sesi, ${selesai} selesai${berikutnya ? `, berikutnya pukul ${berikutnya.jam_mulai}` : ''}.`;

  const renderBaris = (jadwal) => {
    const kode = jadwal.status?.kode || 'terjadwal';
    const meta = metaStatusJadwal(kode);
    const isBerikutnya = berikutnya?.id === jadwal.id;
    const batal = kode === 'dibatalkan';
    const Ikon = kode === 'selesai' ? IconCheck : batal ? IconX : IconClock;
    const sisa = isBerikutnya && menitSekarang != null ? keMenit(jadwal.jam_mulai) - menitSekarang : null;

    return (
      <Box
        key={jadwal.id}
        component="li"
        sx={{
          position: 'relative',
          display: 'grid',
          gridTemplateColumns: { xs: '28px minmax(0, 1fr)', sm: '48px 28px minmax(0, 1fr)' },
          columnGap: { xs: '10px', sm: '12px' },
          pb: '12px',
          '&:last-of-type': { pb: 0 },
          // Rel waktu vertikal.
          '&::before': {
            content: '""',
            position: 'absolute',
            left: { xs: 13, sm: 73 },
            top: 0,
            bottom: 0,
            width: 2,
            bgcolor: t.garis,
          },
          '&:first-of-type::before': { top: 26 },
          '&:last-of-type::before': { bottom: 'auto', height: 26 },
        }}
      >
        <Box
          sx={{
            display: { xs: 'none', sm: 'block' },
            gridColumn: 1,
            pt: '14px',
            textAlign: 'right',
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          <Box component="b" sx={{ display: 'block', font: `600 14px/1.3 ${FONT_ISI}`, color: t.t9 }}>
            {jadwal.jam_mulai}
          </Box>
          <Box component="span" sx={{ display: 'block', fontSize: 14, lineHeight: 1.3, color: t.t5 }}>
            {jadwal.jam_selesai}
          </Box>
        </Box>
        <Box
          aria-hidden
          sx={{
            gridColumn: { xs: 1, sm: 2 },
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
          <Ikon size={15} />
        </Box>
        <Box
          sx={{
            gridColumn: { xs: 2, sm: 3 },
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
              <Tag nada="merek" icon={IconClock} sx={{ bgcolor: t.m600, color: t.kertas, '& svg': { color: t.kertas } }}>
                Berikutnya{sisa != null ? ` · ${selisihTeks(sisa)}` : ''}
              </Tag>
            ) : (
              <Tag nada="netral" icon={Ikon} sx={{ bgcolor: t.kertas }}>
                {meta.label}
              </Tag>
            )}
          </Box>
          <Box sx={{ mt: '2px', fontSize: 15, color: t.t7 }}>
            {jadwal.siswa?.map((s) => s.nama).join(', ') || '-'}
          </Box>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: '4px 16px', mt: '8px', fontSize: 14, lineHeight: 1.4, color: t.t5 }}>
            {jadwal.topik && (
              <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
                <IconNotes size={14} /> {jadwal.topik}
              </Box>
            )}
            {jadwal.lokasi && (
              <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
                <IconMapPin size={14} /> {jadwal.lokasi}
              </Box>
            )}
          </Box>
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
        gridTemplateColumns: { xs: '28px minmax(0, 1fr)', sm: '48px 28px minmax(0, 1fr)' },
        columnGap: { xs: '10px', sm: '12px' },
        alignItems: 'center',
        pb: '12px',
        '&::before': {
          content: '""',
          position: 'absolute',
          left: { xs: 13, sm: 73 },
          top: 0,
          bottom: 0,
          width: 2,
          bgcolor: t.m200,
        },
      }}
    >
      <Box sx={{ display: { xs: 'none', sm: 'block' }, gridColumn: 1, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
        <Box component="b" sx={{ font: `600 14px/1.3 ${FONT_ISI}`, color: t.m700 }}>
          {jamSekarang}
        </Box>
      </Box>
      <Box
        aria-hidden
        sx={{
          gridColumn: { xs: 1, sm: 2 },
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
      <Box sx={{ gridColumn: { xs: 2, sm: 3 }, display: 'flex', alignItems: 'center', gap: '10px', font: `600 12px/1 ${FONT_ISI}`, color: t.m700 }}>
        Sekarang
        <Box sx={{ flex: 1, height: 2, borderRadius: '1px', bgcolor: t.m200 }} />
      </Box>
    </Box>
  );

  return (
    <Kartu judul="Jadwal konseling hari ini" aksiLabel="Kalender" onAksi={onKalender} keterangan={keterangan}>
      {isLoading ? (
        <RangkaBaris jumlah={3} tinggi={76} />
      ) : galat ? (
        <GalatPanel judul="Jadwal gagal dimuat" pesan={galat} onCobaLagi={onCobaLagi} />
      ) : urut.length === 0 ? (
        <KeadaanKosongBk
          icon={IconCalendarEvent}
          judul={hariLibur ? 'Tidak ada layanan hari ini' : 'Belum ada sesi hari ini'}
          aksiLabel="Buka kalender"
          onAksi={onKalender}
        >
          {hariLibur
            ? 'Hari ini bukan hari sekolah, jadi tidak ada sesi konseling.'
            : 'Sesi konseling yang dijadwalkan untuk hari ini akan muncul di sini.'}
        </KeadaanKosongBk>
      ) : (
        <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
          {urut.flatMap((j, i) =>
            i === indeksPenanda ? [renderPenanda(), renderBaris(j)] : [renderBaris(j)],
          )}
        </Box>
      )}
    </Kartu>
  );
};

LinimasaJadwal.propTypes = {
  data: PropTypes.array.isRequired,
  isLoading: PropTypes.bool,
  jamSekarang: PropTypes.string,
  onKalender: PropTypes.func.isRequired,
  hariLibur: PropTypes.bool,
  galat: PropTypes.string,
  onCobaLagi: PropTypes.func,
};

export default LinimasaJadwal;
