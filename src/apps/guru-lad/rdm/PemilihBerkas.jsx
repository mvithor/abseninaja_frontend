import { useRef } from 'react';
import PropTypes from 'prop-types';
import {
  Box, Button, IconButton, Typography,
} from '@mui/material';
import { IconFileSpreadsheet, IconX } from '@tabler/icons-react';

/** Pemilih berkas .xlsx dengan daftar nama yang sudah dipilih. Berkas hanya dipegang di memori oleh pemanggil. */
export default function PemilihBerkas({
  label, daftar, onTambah, onHapus, disabled = false,
}) {
  const input = useRef(null);
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, minWidth: 0 }}>
      <input
        ref={input}
        type="file"
        accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        multiple
        hidden
        onChange={(e) => {
          const baru = [...(e.target.files ?? [])];
          e.target.value = ''; // supaya berkas bernama sama dapat dipilih lagi
          onTambah(baru);
        }}
      />
      <Box>
        <Button variant="outlined" startIcon={<IconFileSpreadsheet size={18} />} disabled={disabled} onClick={() => input.current?.click()}>
          {label}
        </Button>
      </Box>
      {daftar.length > 0 && (
        <Box component="ul" sx={{ m: 0, p: 0, borderRadius: 0 }}>
          {daftar.map((f) => (
            <Box component="li" key={f.name} sx={{ listStyle: 'none', display: 'flex', alignItems: 'center', gap: 1 }}>
              <Typography sx={{ fontSize: 14, overflowWrap: 'anywhere' }}>{f.name}</Typography>
              <IconButton size="small" disabled={disabled} onClick={() => onHapus(f.name)} aria-label={`Keluarkan ${f.name}`}>
                <IconX size={18} />
              </IconButton>
            </Box>
          ))}
        </Box>
      )}
    </Box>
  );
}

PemilihBerkas.propTypes = {
  label: PropTypes.string.isRequired,
  daftar: PropTypes.arrayOf(PropTypes.object).isRequired,
  onTambah: PropTypes.func.isRequired,
  onHapus: PropTypes.func.isRequired,
  disabled: PropTypes.bool,
};
