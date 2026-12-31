import { useState } from 'react';
import PropTypes from 'prop-types';
import { IconClock } from '@tabler/icons-react';
import { adalahTanggalSah, gabungSlotProps } from './formatPemilih';
import { teksJam, teksLama } from './aturanPemilih';
import IsianPemilih from './IsianPemilih';
import PanelJam from './PanelJam';
import PanelTempel from './PanelTempel';

// Pemilih jam baku semua dashboard: isian "07.00" (24 jam) yang membuka roda jam dan menit. `value` Date atau null;
// `onChange(Date)`; tanggal pada nilai lama dipertahankan. `jamAcuan` (Date jam mulai) untuk isian selesai: roda kosong
// mulai 45 menit sesudahnya dan kaki menampilkan lamanya. `slotProps.field.clearable` menambah "Kosongkan".
const TINGGI_PANEL = 207;

const bacaJam = (d) => (adalahTanggalSah(d) ? { jam: d.getHours(), menit: d.getMinutes() } : null);
const menitDari = (d) => d.getHours() * 60 + d.getMinutes();

/** Nama isian untuk kaki panel: label tanpa keterangan dalam kurung. */
const namaIsian = (label) => {
  const nama = typeof label === 'string' ? label.replace(/\s*\(.*\)/, '').trim() : '';
  if (!nama) return 'Jam';
  return /^(mulai|selesai)$/i.test(nama) ? `Jam ${nama.toLowerCase()}` : nama;
};

const PemilihJam = ({
  value,
  onChange,
  error,
  helperText,
  disabled = false,
  required = false,
  readOnly = false,
  minTime,
  maxTime,
  jamAcuan,
  keterangan,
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
  const jam = bacaJam(value);
  const galatIsi = ada && (!sah || Boolean(
    (adalahTanggalSah(minTime) && menitDari(value) < menitDari(minTime))
    || (adalahTanggalSah(maxTime) && menitDari(value) > menitDari(maxTime)),
  ));
  const { textField } = gabungSlotProps(
    { textField: { id, name, label, fullWidth, size: 'medium', required, helperText } },
    { textField: slotProps?.textField },
  );
  textField.error ??= error || galatIsi;
  const bisaKosong = Boolean(slotProps?.field?.clearable);
  const acuan = bacaJam(jamAcuan);
  const nama = keterangan ?? namaIsian(textField.label);

  const buka = (simpul) => {
    setJangkar(simpul);
    onOpen?.();
  };
  const tutup = () => {
    setJangkar(null);
    onClose?.();
  };
  const ubah = ({ jam: j, menit }) => {
    const hasil = sah ? new Date(value) : new Date();
    hasil.setHours(j, menit, 0, 0);
    onChange?.(hasil, { validationError: null });
  };
  const kosongkan = () => {
    if (slotProps?.field?.onClear) slotProps.field.onClear();
    else onChange?.(null, { validationError: null });
    tutup();
  };

  return (
    <>
      <IsianPemilih
        teks={teksJam(jam)}
        ikon={<IconClock size={18} stroke={1.8} aria-hidden="true" />}
        labelTombol={jam ? `Pilih jam, jam terpilih ${teksJam(jam)}` : 'Pilih jam'}
        placeholder="Pilih jam"
        textField={textField}
        disabled={disabled}
        readOnly={readOnly}
        inputRef={inputRef}
        buka={Boolean(jangkar)}
        onBuka={buka}
      />
      {jangkar && (
        <PanelTempel jangkar={jangkar} tinggi={TINGGI_PANEL} label={`Pilih jam: ${nama}`} onTutup={tutup}>
          <PanelJam
            nilai={jam}
            acuan={acuan}
            keterangan={(dipilih) => (acuan ? teksLama(acuan, dipilih) : nama)}
            onUbah={ubah}
            onPakai={tutup}
            onKosongkan={bisaKosong ? kosongkan : undefined}
          />
        </PanelTempel>
      )}
    </>
  );
};

PemilihJam.propTypes = {
  value: PropTypes.instanceOf(Date),
  onChange: PropTypes.func,
  error: PropTypes.bool,
  helperText: PropTypes.node,
  disabled: PropTypes.bool,
  required: PropTypes.bool,
  readOnly: PropTypes.bool,
  minTime: PropTypes.instanceOf(Date),
  maxTime: PropTypes.instanceOf(Date),
  jamAcuan: PropTypes.instanceOf(Date),
  keterangan: PropTypes.string,
  fullWidth: PropTypes.bool,
  id: PropTypes.string,
  name: PropTypes.string,
  label: PropTypes.node,
  inputRef: PropTypes.oneOfType([PropTypes.func, PropTypes.object]),
  onOpen: PropTypes.func,
  onClose: PropTypes.func,
  slotProps: PropTypes.object,
};

export default PemilihJam;
