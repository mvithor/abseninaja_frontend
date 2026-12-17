import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { DatePicker, LocalizationProvider, TimePicker } from '@mui/x-date-pickers';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import 'dayjs/locale/id';
import CustomTextField from 'src/components/forms/theme-elements/CustomTextField';
import { gabungSlotProps } from 'src/components/forms/pemilih/formatPemilih';
import { LOCALE_TEKS_INDONESIA } from 'src/components/forms/pemilih/localeTeksIndonesia';
import { FORMAT_JAM_DAYJS, FORMAT_TANGGAL_DAYJS, LOCALE_DAYJS } from './formatPemilihDayjs';

// Pemilih PPDB dengan adapter Dayjs. Nilai tetap Dayjs (sama seperti sebelum migrasi); yang disamakan
// adalah tampilannya dengan PemilihTanggal dan PemilihJam bersama: format dd/MM/yyyy dan HH:mm, bagian
// bahasa Indonesia, isian CustomTextField ukuran medium, dan jam 24 jam dengan dialog mode ponsel.

// Penyedia lokal karena adapter Dayjs berbeda dari penyedia global (date-fns) di PenyediaPemilih (FullLayout).
export const PenyediaTanggalDayjs = ({ children }) => (
  <LocalizationProvider
    dateAdapter={AdapterDayjs}
    adapterLocale={LOCALE_DAYJS}
    localeText={LOCALE_TEKS_INDONESIA}
  >
    {children}
  </LocalizationProvider>
);

PenyediaTanggalDayjs.propTypes = { children: PropTypes.node };

// error hanya diteruskan bila benar, supaya validasi bawaan MUI (minDate, minTime, nilai tidak sah) tetap tampil.
const slotIsian = (slotProps, error, onClickCapture) => gabungSlotProps(
  { textField: { fullWidth: true, size: 'medium', error: error || undefined }, actionBar: { onClickCapture } },
  slotProps,
);

const PESAN_BELUM_SAH = 'Tanggal atau jam belum lengkap atau belum sah.';
// Batas bawah MUI (minDate bawaan). Tahun yang baru terketik tiga digit sah menurut dayjs, tetapi belum boleh terkirim.
const TAHUN_TERKECIL = 1900;

// Isian yang belum sah (tahun baru terketik sebagian, bagian dihapus, tanggal mustahil) ditahan di sini, tidak diteruskan
// ke form: pengonversi form akan menggantinya dengan tanggal atau jam lain, atau mengosongkannya. Selama ditahan, nilai
// form tidak berubah, karena itu form juga tidak boleh terkirim. Draf gugur bila nilai dari form berubah.
//
// Pilihan di dialog (source 'view') ditampung sampai dialog ditutup dan dibuang bila ditutup lewat Batal. Batal bawaan MUI
// tidak dapat dipakai: ia menerbitkan nilai saat pemilih dipasang (kosong pada form ubah), bukan nilai saat dialog dibuka.
function useTahanBelumSah(value, onChange, onClose, tahunMin) {
  const asal = value?.valueOf() ?? null;
  const [draf, setDraf] = useState(null);
  const [pilihan, setPilihan] = useState(null);
  const pilihanRef = useRef(null); // MUI menutup dialog pada detak yang sama dengan pilihan terakhir.
  const batalRef = useRef(false);
  const inputRef = useRef(null);
  const ditahan = draf !== null && draf.asal === asal;
  if (draf !== null && !ditahan) setDraf(null);
  useEffect(() => {
    inputRef.current?.setCustomValidity(ditahan ? PESAN_BELUM_SAH : '');
  }, [ditahan]);
  const teruskan = (baru, konteks) => {
    if (baru?.isValid() && !(baru.year() < tahunMin)) {
      setDraf(null);
      onChange?.(baru, konteks);
      return;
    }
    // Mengosongkan isian yang memang belum punya nilai bukan sesuatu yang perlu ditahan.
    setDraf(baru === null && asal === null ? null : { nilai: baru, asal });
  };
  const tampung = (isi) => {
    pilihanRef.current = isi;
    setPilihan(isi);
  };
  const ubah = (baru, konteks) => {
    if (konteks?.source === 'view') {
      if (!batalRef.current) tampung({ nilai: baru, konteks });
      return;
    }
    tampung(null);
    teruskan(baru, konteks);
  };
  const tutup = () => {
    const dipilih = pilihanRef.current;
    tampung(null);
    if (batalRef.current) setDraf(null);
    else if (dipilih) teruskan(dipilih.nilai, dipilih.konteks);
    batalRef.current = false;
    onClose?.();
  };
  // Dipasang pada baris tombol dialog, sehingga terpanggil sebelum penangan tombol MUI.
  const tandaiBatal = (e) => {
    if (e.target.closest('button')?.textContent === LOCALE_TEKS_INDONESIA.cancelButtonLabel) batalRef.current = true;
  };
  const nilai = pilihan ? pilihan.nilai : ditahan ? draf.nilai : value;
  return { nilai, ubah, tutup, tandaiBatal, inputRef };
}

export const PemilihTanggalDayjs = ({ value, onChange, error, slotProps, ...lainnya }) => {
  const { nilai, ubah, tutup, tandaiBatal, inputRef } = useTahanBelumSah(
    value, onChange, lainnya.onClose, TAHUN_TERKECIL,
  );
  return (
    <DatePicker
      {...lainnya}
      format={FORMAT_TANGGAL_DAYJS}
      enableAccessibleFieldDOMStructure={false}
      value={nilai ?? null}
      onChange={ubah}
      onClose={tutup}
      inputRef={inputRef}
      slots={{ textField: CustomTextField, ...lainnya.slots }}
      slotProps={slotIsian(slotProps, error, tandaiBatal)}
    />
  );
};

PemilihTanggalDayjs.propTypes = {
  value: PropTypes.object, onChange: PropTypes.func, error: PropTypes.bool, slotProps: PropTypes.object,
  onClose: PropTypes.func,
};

export const PemilihJamDayjs = ({ value, onChange, error, slotProps, ...lainnya }) => {
  const { nilai, ubah, tutup, tandaiBatal, inputRef } = useTahanBelumSah(
    value, onChange, lainnya.onClose,
  );
  return (
    <TimePicker
      {...lainnya}
      ampm={false}
      format={FORMAT_JAM_DAYJS}
      desktopModeMediaQuery="@media (min-width:9999px)"
      enableAccessibleFieldDOMStructure={false}
      value={nilai ?? null}
      onChange={ubah}
      onClose={tutup}
      inputRef={inputRef}
      slots={{ textField: CustomTextField, ...lainnya.slots }}
      slotProps={slotIsian(slotProps, error, tandaiBatal)}
    />
  );
};

PemilihJamDayjs.propTypes = {
  value: PropTypes.object, onChange: PropTypes.func, error: PropTypes.bool, slotProps: PropTypes.object,
  onClose: PropTypes.func,
};
