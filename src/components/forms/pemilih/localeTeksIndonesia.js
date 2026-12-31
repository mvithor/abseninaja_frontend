// Teks pemilih tanggal dan jam (@mui/x-date-pickers) dalam bahasa Indonesia. Versi 8.x yang
// terpasang tidak menyediakan `idID` di `@mui/x-date-pickers/locales`, jadi teksnya ditulis di sini.
// Kunci yang tidak ditulis memakai bawaan Inggris, sehingga objek ini cukup memuat yang terlihat pengguna.
// Dipasang satu kali di src/index.jsx.

const BAGIAN = { year: 'tahun', month: 'bulan', day: 'hari', hours: 'jam', minutes: 'menit', seconds: 'detik', meridiem: 'meridiem' };
const namaBagian = (tampilan) => BAGIAN[tampilan] ?? tampilan;

export const LOCALE_TEKS_INDONESIA = {
  // Navigasi kalender
  previousMonth: 'Bulan sebelumnya',
  nextMonth: 'Bulan berikutnya',
  openPreviousView: 'Buka tampilan sebelumnya',
  openNextView: 'Buka tampilan berikutnya',
  calendarViewSwitchingButtonAriaLabel: (tampilan) =>
    tampilan === 'year'
      ? 'tampilan tahun terbuka, beralih ke tampilan kalender'
      : 'tampilan kalender terbuka, beralih ke tampilan tahun',

  // Rentang
  start: 'Mulai',
  end: 'Selesai',
  startDate: 'Tanggal mulai',
  startTime: 'Jam mulai',
  endDate: 'Tanggal selesai',
  endTime: 'Jam selesai',

  // Tombol aksi
  cancelButtonLabel: 'Batal',
  clearButtonLabel: 'Bersihkan',
  okButtonLabel: 'OK',
  todayButtonLabel: 'Hari ini',
  nextStepButtonLabel: 'Lanjut',

  // Judul bilah alat
  datePickerToolbarTitle: 'Pilih tanggal',
  dateTimePickerToolbarTitle: 'Pilih tanggal dan jam',
  timePickerToolbarTitle: 'Pilih jam',
  dateRangePickerToolbarTitle: 'Pilih rentang tanggal',
  timeRangePickerToolbarTitle: 'Pilih rentang jam',

  // Jam analog dan digital
  clockLabelText: (tampilan, jamTerformat) =>
    `Pilih ${namaBagian(tampilan)}. ${!jamTerformat ? 'Belum ada jam terpilih' : `Jam terpilih ${jamTerformat}`}`,
  hoursClockNumberText: (jam) => `${jam} jam`,
  minutesClockNumberText: (menit) => `${menit} menit`,
  secondsClockNumberText: (detik) => `${detik} detik`,
  selectViewText: (tampilan) => `Pilih ${namaBagian(tampilan)}`,

  // Kalender
  calendarWeekNumberHeaderLabel: 'Nomor pekan',
  calendarWeekNumberHeaderText: '#',
  calendarWeekNumberAriaLabelText: (pekan) => `Pekan ${pekan}`,
  calendarWeekNumberText: (pekan) => `${pekan}`,

  // Tombol pembuka pemilih
  openDatePickerDialogue: (tanggalTerformat) =>
    tanggalTerformat ? `Pilih tanggal, tanggal terpilih ${tanggalTerformat}` : 'Pilih tanggal',
  openTimePickerDialogue: (jamTerformat) =>
    jamTerformat ? `Pilih jam, jam terpilih ${jamTerformat}` : 'Pilih jam',
  openRangePickerDialogue: (rentangTerformat) =>
    rentangTerformat ? `Pilih rentang, rentang terpilih ${rentangTerformat}` : 'Pilih rentang',
  fieldClearLabel: 'Bersihkan',

  // Tabel
  timeTableLabel: 'pilih jam',
  dateTableLabel: 'pilih tanggal',

  // Placeholder bagian isian (dd/MM/yyyy menjadi hh/bb/tttt, HH:mm menjadi jj:mm)
  fieldYearPlaceholder: ({ digitAmount }) => 't'.repeat(digitAmount),
  fieldMonthPlaceholder: ({ contentType }) => (contentType === 'letter' ? 'bbbb' : 'bb'),
  fieldDayPlaceholder: () => 'hh',
  fieldWeekDayPlaceholder: ({ contentType }) => (contentType === 'letter' ? 'hhhh' : 'hh'),
  fieldHoursPlaceholder: () => 'jj',
  fieldMinutesPlaceholder: () => 'mm',
  fieldSecondsPlaceholder: () => 'dd',
  fieldMeridiemPlaceholder: () => 'aa',

  // Nama bagian (dibaca pembaca layar sebagai label tiap bagian isian)
  year: 'Tahun',
  month: 'Bulan',
  day: 'Hari',
  weekDay: 'Hari dalam pekan',
  hours: 'Jam',
  minutes: 'Menit',
  seconds: 'Detik',
  meridiem: 'Meridiem',

  empty: 'Kosong',
};
