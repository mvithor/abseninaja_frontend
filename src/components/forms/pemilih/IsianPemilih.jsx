// Isian pemicu pemilih: isian teks yang tidak bisa diketik (supaya `required` dan `setCustomValidity` tetap berlaku) dengan
// tombol ikon. Rupa label, ukuran, dan galat mengikuti isian teks dashboard yang memakainya.
import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { IconButton, InputAdornment } from '@mui/material';
import CustomTextField from 'src/components/forms/theme-elements/CustomTextField';

const abaikan = () => {};
const TOMBOL_BUKA = new Set(['Enter', ' ', 'ArrowDown']);

/** Lebar isian: isian sempit (dua kolom di ponsel) melepas nama hari, lalu ikon. */
const useLebar = (ref) => {
  const [lebar, setLebar] = useState(Infinity);
  useEffect(() => {
    const simpul = ref.current;
    if (!simpul || typeof ResizeObserver === 'undefined') return undefined;
    const pengamat = new ResizeObserver(([butir]) => setLebar(butir.borderBoxSize?.[0]?.inlineSize ?? butir.contentRect.width));
    pengamat.observe(simpul);
    return () => pengamat.disconnect();
  }, [ref]);
  return lebar;
};

const IsianPemilih = ({
  teks, ikon, labelTombol, placeholder, textField, disabled, readOnly = false, inputRef, buka, onBuka,
}) => {
  const jangkar = useRef(null);
  const lebar = useLebar(jangkar);
  const { InputProps, inputProps, slotProps, onKeyDown, onClick, ...lain } = textField;
  const bisa = !disabled && !readOnly;
  const bukaPanel = () => {
    if (bisa) onBuka(jangkar.current);
  };
  const tombol = lebar < 150 ? null : (
    <InputAdornment position="end">
      <IconButton
        aria-label={labelTombol}
        edge="end"
        size={lain.size === 'small' ? 'small' : 'medium'}
        tabIndex={-1}
        disabled={disabled || readOnly}
      >
        {ikon}
      </IconButton>
    </InputAdornment>
  );
  return (
    <CustomTextField
      {...lain}
      placeholder={lain.placeholder ?? placeholder}
      value={typeof teks === 'function' ? teks(lebar) : teks}
      onChange={abaikan}
      disabled={disabled}
      inputRef={inputRef}
      onKeyDown={(e) => {
        onKeyDown?.(e);
        if (TOMBOL_BUKA.has(e.key)) {
          e.preventDefault();
          bukaPanel();
        }
      }}
      slotProps={{
        ...slotProps,
        input: {
          endAdornment: tombol,
          ...InputProps,
          ...slotProps?.input,
          ref: jangkar,
          onClick: (e) => { onClick?.(e); bukaPanel(); },
          sx: { cursor: bisa ? 'pointer' : 'default', ...slotProps?.input?.sx },
        },
        htmlInput: {
          ...inputProps,
          ...slotProps?.htmlInput,
          readOnly: readOnly || undefined,
          inputMode: 'none',
          autoComplete: 'off',
          'aria-haspopup': 'dialog',
          'aria-expanded': buka,
          onPaste: (e) => e.preventDefault(),
          style: { cursor: 'inherit', caretColor: 'transparent', textOverflow: 'ellipsis' },
        },
      }}
    />
  );
};

IsianPemilih.propTypes = {
  /** Teks tampil, atau `(lebar) => teks`. */
  teks: PropTypes.oneOfType([PropTypes.string, PropTypes.func]).isRequired,
  ikon: PropTypes.node.isRequired,
  labelTombol: PropTypes.string.isRequired,
  placeholder: PropTypes.string.isRequired,
  textField: PropTypes.object.isRequired,
  disabled: PropTypes.bool,
  readOnly: PropTypes.bool,
  inputRef: PropTypes.oneOfType([PropTypes.func, PropTypes.object]),
  buka: PropTypes.bool.isRequired,
  onBuka: PropTypes.func.isRequired,
};

export default IsianPemilih;
