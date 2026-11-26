import PropTypes from 'prop-types';
import Alert from '@mui/material/Alert';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';

/**
 * Panel peringatan menetap setelah penghapusan akun berhasil tetapi ada efek lanjutan
 * (mis. pencabutan sesi, cache, atau pembaruan akses wali) yang belum seluruhnya selesai.
 * Menerima teks tunggal (`string`) maupun daftar peringatan (`Array<{ id, nama?, teks }>`) dari `useDialogHapus`.
 * Tidak pernah hilang sendiri; hanya dapat ditutup manual bila `onTutup` diberikan.
 */
export default function PanelPeringatanHapus({ peringatan, onTutup, sx }) {
  if (Array.isArray(peringatan)) {
    const daftar = peringatan.filter((item) => item && typeof item.teks === 'string' && item.teks.trim() !== '');
    if (daftar.length === 0) return null;

    return (
      <Stack spacing={1} sx={sx}>
        {daftar.map((item, indeks) => {
          const kunci = item.id ?? `${item.nama ?? 'peringatan'}-${indeks}`;
          return (
            <Alert
              key={kunci}
              severity="warning"
              onClose={typeof onTutup === 'function' ? () => onTutup(item.id) : undefined}
            >
              {item.nama && (
                <Typography component="span" variant="body2" sx={{ fontWeight: 600, mr: 0.5 }}>
                  {`${item.nama}:`}
                </Typography>
              )}
              <Typography component="span" variant="body2">
                {item.teks}
              </Typography>
            </Alert>
          );
        })}
      </Stack>
    );
  }

  if (typeof peringatan !== 'string' || peringatan.trim() === '') return null;

  return (
    <Alert
      severity="warning"
      onClose={typeof onTutup === 'function' ? () => onTutup() : undefined}
      sx={sx}
    >
      {peringatan}
    </Alert>
  );
}

PanelPeringatanHapus.propTypes = {
  peringatan: PropTypes.oneOfType([
    PropTypes.string,
    PropTypes.arrayOf(
      PropTypes.shape({
        id: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
        nama: PropTypes.string,
        teks: PropTypes.string.isRequired,
      }),
    ),
  ]),
  onTutup: PropTypes.func,
  sx: PropTypes.object,
};
