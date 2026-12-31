import { useState } from 'react';
import PropTypes from 'prop-types';
import { IconCalendar } from '@tabler/icons-react';
import { adalahTanggalSah, gabungSlotProps, tanggalKeYMD, ymdKeTanggal } from './formatPemilih';
import { BULAN_PENDEK, teksTanggal } from './aturanPemilih';
import IsianPemilih from './IsianPemilih';
import PanelKalender from './PanelKalender';
import PanelTempel from './PanelTempel';

// Pemilih tanggal baku semua dashboard: isian "Rab, 23 Des 2026" yang membuka kalender 272 px; satu sentuhan memilih.
// `value` Date atau null; `onChange(Date | null)`; jam pada nilai lama dipertahankan. Tidak membutuhkan penyedia lokalisasi.
// error hanya memaksa galat bila benar: tanpa itu nilai tidak sah, di luar minDate/maxDate, masa depan saat `disableFuture`,
// atau tanggal yang ditolak `shouldDisableDate` tetap ditandai; `slotProps.textField.error: false` membungkamnya.
const TINGGI_PANEL = 330;

const PemilihTanggal = ({
  value,
  onChange,
  error,
  helperText,
  disabled = false,
  required = false,
  readOnly = false,
  minDate,
  maxDate,
  disableFuture = false,
  shouldDisableDate,
  libur,
  bisaKosong,
  fullWidth = true,
  id,
  name,
  label,
  inputRef,
  onOpen,
  onClose,
  slotProps,
}) => {
  const [jangkar, setJangkar] = useState(null);
  const ada = value !== null && value !== undefined;
  const sah = adalahTanggalSah(value);
  const ymd = sah ? tanggalKeYMD(value) : '';
  const hariIni = tanggalKeYMD(new Date());
  const min = tanggalKeYMD(minDate) ?? '';
  const batasMax = tanggalKeYMD(maxDate) ?? '';
  const max = disableFuture && (!batasMax || batasMax > hariIni) ? hariIni : batasMax;
  const galatIsi = ada && (!sah || Boolean((min && ymd < min) || (max && ymd > max) || shouldDisableDate?.(value)));
  const { textField } = gabungSlotProps(
    { textField: { id, name, label, fullWidth, size: 'medium', required, helperText } },
    { textField: slotProps?.textField },
  );
  textField.error ??= error || galatIsi;
  const opsional = bisaKosong ?? (Boolean(slotProps?.field?.clearable) || /opsional/i.test(String(textField.label ?? '')));

  const buka = (simpul) => {
    setJangkar(simpul);
    onOpen?.();
  };
  const tutup = () => {
    setJangkar(null);
    onClose?.();
  };
  const pilih = (baru) => {
    if (!baru) {
      slotProps?.field?.onClear?.();
      if (!slotProps?.field?.onClear) onChange?.(null, { validationError: null });
    } else {
      const hasil = ymdKeTanggal(baru);
      if (sah) hasil.setHours(value.getHours(), value.getMinutes(), value.getSeconds(), value.getMilliseconds());
      onChange?.(hasil, { validationError: null });
    }
    tutup();
  };

  return (
    <>
      <IsianPemilih
        teks={(lebar) => teksTanggal(ymd, { tanpaHari: lebar <= 200 })}
        ikon={<IconCalendar size={18} stroke={1.8} aria-hidden="true" />}
        labelTombol={sah ? `Pilih tanggal, tanggal terpilih ${value.getDate()} ${BULAN_PENDEK[value.getMonth()]} ${value.getFullYear()}` : 'Pilih tanggal'}
        placeholder="Pilih tanggal"
        textField={textField}
        disabled={disabled}
        readOnly={readOnly}
        inputRef={inputRef}
        buka={Boolean(jangkar)}
        onBuka={buka}
      />
      {jangkar && (
        <PanelTempel jangkar={jangkar} tinggi={TINGGI_PANEL} lebar label="Pilih tanggal" onTutup={tutup}>
          <PanelKalender
            nilai={ymd}
            min={min}
            max={max}
            libur={libur}
            nonaktif={shouldDisableDate}
            bisaKosong={opsional && !required}
            onPilih={pilih}
          />
        </PanelTempel>
      )}
    </>
  );
};

PemilihTanggal.propTypes = {
  value: PropTypes.instanceOf(Date),
  onChange: PropTypes.func,
  error: PropTypes.bool,
  helperText: PropTypes.node,
  disabled: PropTypes.bool,
  required: PropTypes.bool,
  readOnly: PropTypes.bool,
  minDate: PropTypes.instanceOf(Date),
  maxDate: PropTypes.instanceOf(Date),
  disableFuture: PropTypes.bool,
  shouldDisableDate: PropTypes.func,
  libur: PropTypes.oneOfType([PropTypes.func, PropTypes.array, PropTypes.object]),
  bisaKosong: PropTypes.bool,
  fullWidth: PropTypes.bool,
  id: PropTypes.string,
  name: PropTypes.string,
  label: PropTypes.node,
  inputRef: PropTypes.oneOfType([PropTypes.func, PropTypes.object]),
  onOpen: PropTypes.func,
  onClose: PropTypes.func,
  slotProps: PropTypes.object,
};

export default PemilihTanggal;
