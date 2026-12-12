// Kalender Bulan Libur Nasional untuk super admin (react-big-calendar), mengikuti bentuk KalenderAgenda milik
// admin sekolah. Komponen ini hanya menggambar dan meneruskan pilihan; data, dialog, dan penyimpanan ada di halaman.
// Libur nasional dan cuti bersama satu gaya, tanpa gembok (super admin boleh mengubah), tanpa libur mingguan sekolah.
import { cloneElement, createContext, useContext, useMemo } from 'react';
import PropTypes from 'prop-types';
import { Box, Button, CircularProgress, Skeleton, Typography, useMediaQuery, useTheme } from '@mui/material';
import { Calendar, dateFnsLocalizer } from 'react-big-calendar';
import { format, getDay, parse, startOfWeek } from 'date-fns';
import { id as localeId } from 'date-fns/locale';
import 'react-big-calendar/lib/css/react-big-calendar.css';
import IkonStatus from 'src/apps/admin-sekolah/agenda-akademik/Kalender/IkonStatus';
import { gayaHariLuarBulan } from 'src/apps/admin-sekolah/agenda-akademik/Kalender/gayaTahun';
import { formatKisi, keDate, keYMD } from 'src/apps/admin-sekolah/agenda-akademik/Kalender/susunKalender';
import { isianDariSlotLibur, namaSelTanggalLibur } from './susunLibur';

const localizer = dateFnsLocalizer({
  format,
  parse,
  startOfWeek: (d) => startOfWeek(d, { weekStartsOn: 1 }),
  getDay,
  locales: { id: localeId },
});

const PESAN = {
  date: 'Tanggal', time: 'Waktu', event: 'Libur', allDay: 'Sepanjang hari', week: 'Minggu', work_week: 'Hari kerja',
  day: 'Hari', month: 'Bulan', previous: 'Sebelumnya', next: 'Berikutnya', yesterday: 'Kemarin', tomorrow: 'Besok',
  today: 'Hari ini', agenda: 'Libur', noEventsInRange: 'Tidak ada libur pada rentang ini.',
  showMore: (n) => `+${n} lainnya`,
};

// Nomor tanggal tanpa nol di depan ('1', bukan '01'); nama hari penuh, singkatan di lebar sempit (tidak terpotong).
const FORMAT_LEBAR = formatKisi(false);
const FORMAT_SEMPIT = formatKisi(true);
const TINGGI = 680;

// Konteks dipakai agar komponen sel dan chip tetap satu identitas antar render (react-big-calendar memasang ulang
// komponen yang identitasnya berubah, sehingga fokus papan ketik hilang).
const KonteksKalender = createContext({ terisi: {}, terkunci: false, onTambah: () => {} });

const KepalaTanggal = ({ label, date }) => {
  const { terisi, terkunci, onTambah } = useContext(KonteksKalender);
  const ymd = keYMD(date);
  const berisi = Boolean(terisi[ymd]);

  return (
    <Box className="kepala-tanggal">
      <Box className="kepala-kiri">
        {berisi ? null : (
          <Typography component="span" variant="caption" className="tambah-sel" aria-hidden="true">+ Tambah libur</Typography>
        )}
      </Box>
      <button
        type="button"
        className="rbc-button-link tombol-tanggal"
        disabled={terkunci || berisi}
        aria-label={namaSelTanggalLibur(ymd, berisi)}
        // Klik mouse ditangani pemilihan slot react-big-calendar; Enter dan Space (detail 0) hanya lewat sini.
        onClick={(e) => { if (e.detail === 0) onTambah({ tanggal: ymd }); }}
      >
        {label}
      </button>
    </Box>
  );
};

KepalaTanggal.propTypes = { label: PropTypes.string, date: PropTypes.instanceOf(Date) };

const IsiChip = ({ event }) => {
  const r = event.resource;
  return (
    <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.5, minWidth: 0 }}>
      <IkonStatus nama={r.ikon} warna={r.warna} />
      <Box component="span" sx={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
        {event.title}
      </Box>
    </Box>
  );
};

IsiChip.propTypes = { event: PropTypes.object.isRequired };

// react-big-calendar tidak memberi chip peran dan urutan Tab; dipasang di sini lewat pembungkus.
const BungkusChip = ({ children, event }) => {
  const { terkunci } = useContext(KonteksKalender);
  return cloneElement(children, {
    role: 'button',
    tabIndex: terkunci ? -1 : 0,
    'aria-label': event.resource.nama,
    'aria-disabled': terkunci || undefined,
  });
};

BungkusChip.propTypes = { children: PropTypes.element.isRequired, event: PropTypes.object.isRequired };

const KOMPONEN = { month: { dateHeader: KepalaTanggal }, event: IsiChip, eventWrapper: BungkusChip };
const VIEWS = ['month'];
const tidakAda = () => {};

const KerangkaKalender = () => (
  <Box role="status" aria-busy="true" aria-label="Memuat libur nasional" sx={{ position: 'relative' }}>
    <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 0.5 }}>
      {Array.from({ length: 21 }, (_, i) => <Skeleton key={i} variant="rectangular" height={64} sx={{ borderRadius: 1 }} />)}
    </Box>
    <Box sx={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}>
      <CircularProgress aria-label="Memuat libur nasional" />
    </Box>
  </Box>
);

const GalatLibur = ({ pesan, onCobaLagi }) => (
  <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1.5, py: 6 }}>
    <Typography color="error" fontWeight={600} align="center" role="alert">{pesan}</Typography>
    <Button onClick={onCobaLagi}>Coba lagi</Button>
  </Box>
);

GalatLibur.propTypes = { pesan: PropTypes.string, onCobaLagi: PropTypes.func.isRequired };

const KalenderLibur = ({
  bulan, batang, terisi, hariIni, memuat = false, galat = '', terkunci = false, onCobaLagi, onTambah, onPilihBatang,
}) => {
  const theme = useTheme();
  // Hook dipanggil sebelum return dini mana pun agar urutan hook tetap.
  const sempit = useMediaQuery((t) => t.breakpoints.down('sm'));
  const tanggalKisi = useMemo(() => keDate(`${bulan}-01`), [bulan]);
  const sekarang = useMemo(() => keDate(hariIni) ?? new Date(), [hariIni]);
  const nilaiKonteks = useMemo(() => ({ terisi, terkunci, onTambah }), [terisi, terkunci, onTambah]);

  if (galat) return <GalatLibur pesan={galat} onCobaLagi={onCobaLagi} />;
  if (memuat) return <KerangkaKalender />;

  const { palette } = theme;
  // Satu gaya, tanpa garis tepi sama sekali (keputusan pemilik): pembeda hanya latar galat tipis, ikon, dan teks.
  const eventPropGetter = (event) => ({
    style: {
      backgroundColor: palette[event.resource.warna].light,
      color: palette.text.primary,
      border: 'none',
      borderRadius: 4,
      fontSize: '0.8rem',
    },
  });

  const handleSlot = (slot) => {
    if (terkunci) return;
    // Seretan memakai tanggal awal; sel yang sudah berisi libur tidak membuka Tambah.
    const isian = isianDariSlotLibur(slot.slots, terisi);
    if (isian) onTambah(isian);
  };
  const handleChip = (event) => { if (!terkunci) onPilihBatang(event.resource); };
  const handleTombol = (event, e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleChip(event);
    }
  };

  return (
    <Box
      sx={{
        height: TINGGI,
        pointerEvents: terkunci ? 'none' : 'auto',
        '& .rbc-month-view': { borderColor: palette.divider },
        '& .rbc-off-range-bg': { backgroundColor: palette.action.hover },
        '& .rbc-day-bg.rbc-today': { backgroundColor: palette.primary.light },
        '& .rbc-off-range': gayaHariLuarBulan(palette),
        '& .rbc-header': { fontWeight: 600, color: palette.text.primary },
        '& .rbc-date-cell': { padding: '2px 4px 0' },
        '& .kepala-tanggal': { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 0.5 },
        '& .kepala-kiri': { display: 'flex', alignItems: 'center', gap: 0.5, minWidth: 0, flex: '1 1 auto' },
        '& .tambah-sel': { display: 'none', color: palette.primary.main, fontWeight: 600, whiteSpace: 'nowrap' },
        '& .tombol-tanggal': { flex: 'none', padding: '0 4px', borderRadius: '4px', font: 'inherit', color: 'inherit' },
        '& .tombol-tanggal:focus-visible': { outline: `2px solid ${palette.primary.main}`, outlineOffset: '1px' },
        '& .tombol-tanggal:disabled': { cursor: 'default' },
        ...(terkunci ? {} : {
          '& .rbc-date-cell:hover .tambah-sel, & .kepala-tanggal:focus-within .tambah-sel': { display: 'inline' },
        }),
        '& .rbc-event:focus': { outline: 'none' },
        '& .rbc-event:focus-visible': { outline: `2px solid ${palette.primary.main}`, outlineOffset: '1px' },
        '& .rbc-show-more': {
          color: palette.mode === 'dark' ? palette.text.primary : palette.primary.dark,
          fontWeight: 600,
          backgroundColor: 'transparent',
        },
        '& .rbc-overlay': { backgroundColor: palette.background.paper, color: palette.text.primary },
      }}
    >
      <KonteksKalender.Provider value={nilaiKonteks}>
        <Calendar
          localizer={localizer}
          culture="id"
          messages={PESAN}
          formats={sempit ? FORMAT_SEMPIT : FORMAT_LEBAR}
          events={batang}
          date={tanggalKisi}
          view="month"
          views={VIEWS}
          toolbar={false}
          getNow={() => sekarang}
          onNavigate={tidakAda}
          onView={tidakAda}
          drilldownView={null}
          selectable={!terkunci}
          onSelectSlot={handleSlot}
          onSelectEvent={handleChip}
          onKeyPressEvent={handleTombol}
          eventPropGetter={eventPropGetter}
          components={KOMPONEN}
          tooltipAccessor={(event) => event.resource.nama}
          popup
        />
      </KonteksKalender.Provider>
    </Box>
  );
};

KalenderLibur.propTypes = {
  bulan: PropTypes.string.isRequired,
  batang: PropTypes.array.isRequired,
  terisi: PropTypes.object.isRequired,
  hariIni: PropTypes.string.isRequired,
  memuat: PropTypes.bool,
  galat: PropTypes.string,
  terkunci: PropTypes.bool,
  onCobaLagi: PropTypes.func.isRequired,
  onTambah: PropTypes.func.isRequired,
  onPilihBatang: PropTypes.func.isRequired,
};

export default KalenderLibur;
