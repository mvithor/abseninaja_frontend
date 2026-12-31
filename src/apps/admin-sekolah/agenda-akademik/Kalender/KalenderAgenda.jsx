// Kalender Bulan Agenda Akademik untuk admin sekolah (react-big-calendar), mengikuti bentuk KalenderJadwal.
// Komponen ini hanya menggambar dan meneruskan pilihan; data, dialog, dan penyimpanan ada di halaman.
import { cloneElement, createContext, useContext, useMemo } from 'react';
import PropTypes from 'prop-types';
import { Box, Button, CircularProgress, Skeleton, Tooltip, Typography, useMediaQuery, useTheme } from '@mui/material';
import { Calendar, dateFnsLocalizer } from 'react-big-calendar';
import { format, getDay, parse, startOfWeek } from 'date-fns';
import { id as localeId } from 'date-fns/locale';
import 'react-big-calendar/lib/css/react-big-calendar.css';
import IkonStatus from './IkonStatus';
import { gayaHariLuarBulan } from './gayaTahun';
import { formatKisi, isianDariSlot, keDate, keYMD, namaSelTanggal } from './susunKalender';

const localizer = dateFnsLocalizer({
  format,
  parse,
  startOfWeek: (d) => startOfWeek(d, { weekStartsOn: 1 }),
  getDay,
  locales: { id: localeId },
});

const PESAN = {
  date: 'Tanggal', time: 'Waktu', event: 'Agenda', allDay: 'Sepanjang hari', week: 'Minggu', work_week: 'Hari kerja',
  day: 'Hari', month: 'Bulan', previous: 'Sebelumnya', next: 'Berikutnya', yesterday: 'Kemarin', tomorrow: 'Besok',
  today: 'Hari ini', agenda: 'Agenda', noEventsInRange: 'Tidak ada agenda pada rentang ini.',
  showMore: (n) => `+${n} lainnya`,
};

// Nomor tanggal tanpa nol di depan ('1', bukan '01'); nama hari penuh, singkatan di lebar sempit (tidak terpotong).
const FORMAT_LEBAR = formatKisi(false);
const FORMAT_SEMPIT = formatKisi(true);
const TEKS_POLA_CADANGAN = 'Pola mingguan belum lengkap. Lengkapi di menu Hari agar sistem tahu hari itu masuk atau libur.';
const TINGGI = 680;

// Konteks dipakai agar komponen sel dan batang tetap satu identitas antar render (react-big-calendar
// memasang ulang komponen yang identitasnya berubah, sehingga fokus papan ketik hilang).
const KonteksKalender = createContext({ sel: {}, terkunci: false, teksPola: TEKS_POLA_CADANGAN, onTambah: () => {} });

const KepalaTanggal = ({ label, date }) => {
  const { sel, terkunci, teksPola, onTambah } = useContext(KonteksKalender);
  const ymd = keYMD(date);
  const penanda = sel[ymd] ?? {};
  const keterangan = penanda.libur ? 'Libur' : penanda.luarSemester ? 'Di luar semester' : null;

  return (
    <Box className="kepala-tanggal">
      <Box className="kepala-kiri">
        {penanda.polaBermasalah ? (
          <Tooltip title={teksPola}>
            <Box component="span" role="img" aria-label={teksPola} sx={{ display: 'inline-flex' }}>
              <IkonStatus nama="IconAlertTriangle" warna="warning" />
            </Box>
          </Tooltip>
        ) : null}
        {penanda.khusus ? (
          <Tooltip title="Ada agenda khusus tingkat atau kelas">
            <Box component="span" role="img" aria-label="Ada agenda khusus tingkat atau kelas" sx={{ display: 'inline-flex' }}>
              <IkonStatus nama="IconUsers" warnaLangsung="text.secondary" />
            </Box>
          </Tooltip>
        ) : null}
        {keterangan ? <Typography component="span" variant="caption" className="keterangan-sel">{keterangan}</Typography> : null}
        <Typography component="span" variant="caption" className="tambah-sel" aria-hidden="true">+ Tambah agenda</Typography>
      </Box>
      <button
        type="button"
        className="rbc-button-link tombol-tanggal"
        disabled={terkunci}
        aria-label={namaSelTanggal(ymd, penanda)}
        // Klik mouse ditangani pemilihan slot react-big-calendar; Enter dan Space (detail 0) hanya lewat sini.
        onClick={(e) => { if (e.detail === 0) onTambah({ tanggal_mulai: ymd, tanggal_selesai: ymd }); }}
      >
        {label}
      </button>
    </Box>
  );
};

KepalaTanggal.propTypes = { label: PropTypes.string, date: PropTypes.instanceOf(Date) };

const IsiBatang = ({ event }) => {
  const r = event.resource;
  return (
    <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.5, minWidth: 0 }}>
      <IkonStatus nama={r.ikon} warna={r.warna} />
      <Box component="span" sx={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
        {event.title}
      </Box>
      {r.lencana ? (
        <Box
          component="span"
          sx={{
            // Sel ponsel hanya sekitar 40 px: lencana disembunyikan agar judul tidak tertutup (tetap ada di nama batang).
            display: { xs: 'none', sm: 'block' },
            flexShrink: 0, maxWidth: '50%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', px: 0.5,
            borderRadius: '4px', bgcolor: 'background.paper', color: 'text.primary', fontWeight: 600, fontSize: '0.7rem',
          }}
        >
          {r.lencana.pendek}
        </Box>
      ) : null}
      {r.terkunci ? <IkonStatus nama="IconLock" warnaLangsung="text.secondary" /> : null}
    </Box>
  );
};

IsiBatang.propTypes = { event: PropTypes.object.isRequired };

// react-big-calendar tidak memberi batang peran dan urutan Tab; dipasang di sini lewat pembungkus.
const BungkusBatang = ({ children, event }) => {
  const { terkunci } = useContext(KonteksKalender);
  return cloneElement(children, {
    role: 'button',
    tabIndex: terkunci ? -1 : 0,
    'aria-label': event.resource.nama,
    'aria-disabled': terkunci || undefined,
  });
};

BungkusBatang.propTypes = { children: PropTypes.element.isRequired, event: PropTypes.object.isRequired };

const KOMPONEN = { month: { dateHeader: KepalaTanggal }, event: IsiBatang, eventWrapper: BungkusBatang };
const VIEWS = ['month'];
const tidakAda = () => {};

const KerangkaKalender = () => (
  <Box role="status" aria-busy="true" aria-label="Memuat agenda" sx={{ position: 'relative' }}>
    <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 0.5 }}>
      {Array.from({ length: 21 }, (_, i) => <Skeleton key={i} variant="rectangular" height={64} sx={{ borderRadius: 1 }} />)}
    </Box>
    <Box sx={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}>
      <CircularProgress aria-label="Memuat agenda" />
    </Box>
  </Box>
);

const GalatAgenda = ({ pesan, onCobaLagi }) => (
  <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1.5, py: 6 }}>
    <Typography color="error" fontWeight={600} align="center" role="alert">{pesan}</Typography>
    <Button onClick={onCobaLagi}>Coba lagi</Button>
  </Box>
);

GalatAgenda.propTypes = { pesan: PropTypes.string, onCobaLagi: PropTypes.func.isRequired };

const KalenderAgenda = ({
  bulan, batang, sel, hariIni, memuat = false, galat = '', terkunci = false, teksPola,
  onCobaLagi, onTambah, onPilihBatang,
}) => {
  const theme = useTheme();
  // Hook dipanggil sebelum return dini mana pun agar urutan hook tetap.
  const sempit = useMediaQuery((t) => t.breakpoints.down('sm'));
  const tanggalKisi = useMemo(() => keDate(`${bulan}-01`), [bulan]);
  const sekarang = useMemo(() => keDate(hariIni) ?? new Date(), [hariIni]);
  const nilaiKonteks = useMemo(
    () => ({ sel, terkunci, teksPola: teksPola || TEKS_POLA_CADANGAN, onTambah }),
    [sel, terkunci, teksPola, onTambah],
  );

  if (galat) return <GalatAgenda pesan={galat} onCobaLagi={onCobaLagi} />;
  if (memuat) return <KerangkaKalender />;

  const { palette } = theme;
  // Chip tanpa garis tepi sama sekali: pembeda hanya latar tipis, ikon, dan teks. Terkunci tidak dipudarkan
  // (kontras teks tetap), cukup bergembok.
  const eventPropGetter = (event) => {
    const { warna, jenisBatang } = event.resource;
    return {
      style: {
        backgroundColor: jenisBatang === 'HARI_KHUSUS_LAMA' ? palette.grey[100] : palette[warna].light,
        color: palette.text.primary,
        border: 'none',
        borderRadius: 4,
        fontSize: '0.8rem',
      },
    };
  };

  const dayPropGetter = (date) => {
    const penanda = sel[keYMD(date)];
    if (penanda?.libur) return { className: 'sel-libur' };
    if (penanda?.luarSemester) return { className: 'sel-luar-semester' };
    return {};
  };

  const handleSlot = (slot) => {
    if (terkunci) return;
    onTambah(isianDariSlot(slot.slots));
  };
  const handleBatang = (event) => { if (!terkunci) onPilihBatang(event.resource); };
  const handleTombol = (event, e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleBatang(event);
    }
  };

  return (
    <Box
      sx={{
        height: TINGGI,
        pointerEvents: terkunci ? 'none' : 'auto',
        '& .rbc-month-view': { borderColor: palette.divider },
        '& .rbc-off-range-bg': { backgroundColor: palette.action.hover },
        '& .rbc-day-bg.sel-libur': { backgroundColor: palette.grey[100] },
        '& .rbc-day-bg.sel-luar-semester': { backgroundColor: palette.action.hover },
        '& .rbc-day-bg.rbc-today': { backgroundColor: palette.primary.light },
        '& .rbc-off-range': gayaHariLuarBulan(palette),
        '& .rbc-header': { fontWeight: 600, color: palette.text.primary },
        '& .rbc-date-cell': { padding: '2px 4px 0' },
        '& .kepala-tanggal': { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 0.5 },
        '& .kepala-kiri': { display: 'flex', alignItems: 'center', gap: 0.5, minWidth: 0, flex: '1 1 auto' },
        '& .keterangan-sel': { color: palette.text.secondary, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' },
        '& .tambah-sel': { display: 'none', color: palette.primary.main, fontWeight: 600, whiteSpace: 'nowrap' },
        '& .tombol-tanggal': { flex: 'none', padding: '0 4px', borderRadius: '4px', font: 'inherit', color: 'inherit' },
        '& .tombol-tanggal:focus-visible': { outline: `2px solid ${palette.primary.main}`, outlineOffset: '1px' },
        '& .tombol-tanggal:disabled': { cursor: 'default' },
        ...(terkunci ? {} : {
          '& .rbc-date-cell:hover .tambah-sel, & .kepala-tanggal:focus-within .tambah-sel': { display: 'inline' },
          '& .rbc-date-cell:hover .keterangan-sel, & .kepala-tanggal:focus-within .keterangan-sel': { display: 'none' },
        }),
        // Sel ponsel sekitar 40 px: nomor tanggal di atas, keterangan ("Libur") di barisnya sendiri, judul acara lebih kecil.
        '@media (max-width:599.95px)': {
          '& .kepala-tanggal': { flexDirection: 'column-reverse', alignItems: 'flex-end', gap: 0 },
          '& .kepala-kiri': { gap: '2px', maxWidth: '100%' },
          '& .keterangan-sel': { fontSize: '0.6875rem', lineHeight: 1.3 },
          '& .rbc-event': { padding: '2px', fontSize: '0.6875rem' },
        },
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
          onSelectEvent={handleBatang}
          onKeyPressEvent={handleTombol}
          eventPropGetter={eventPropGetter}
          dayPropGetter={dayPropGetter}
          components={KOMPONEN}
          tooltipAccessor={(event) => event.resource.nama}
          popup
        />
      </KonteksKalender.Provider>
    </Box>
  );
};

KalenderAgenda.propTypes = {
  bulan: PropTypes.string.isRequired,
  batang: PropTypes.array.isRequired,
  sel: PropTypes.object.isRequired,
  hariIni: PropTypes.string.isRequired,
  memuat: PropTypes.bool,
  galat: PropTypes.string,
  terkunci: PropTypes.bool,
  teksPola: PropTypes.string,
  onCobaLagi: PropTypes.func.isRequired,
  onTambah: PropTypes.func.isRequired,
  onPilihBatang: PropTypes.func.isRequired,
};

export default KalenderAgenda;
