import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import dayjs from 'dayjs';
import 'dayjs/locale/id';
import PemilihJam from 'src/components/forms/pemilih/PemilihJam';
import PemilihTanggal from 'src/components/forms/pemilih/PemilihTanggal';
import { gabungSlotProps } from 'src/components/forms/pemilih/formatPemilih';
import { LOCALE_TEKS_INDONESIA } from 'src/components/forms/pemilih/localeTeksIndonesia';

// Pemilih PPDB: pemilih bersama semua dashboard dengan nilai Dayjs (tipe nilai form PPDB). Yang ditambahkan di sini hanya
// penahanan isian yang belum sah dan batas tahun.

// Dipertahankan untuk form pemakai; pemilih bersama tidak memerlukan penyedia lokalisasi.
export const PenyediaTanggalDayjs = ({ children }) => children ?? null;

PenyediaTanggalDayjs.propTypes = { children: PropTypes.node };

const keDate = (nilai) => {
  if (!nilai) return undefined;
  return nilai.isValid() ? nilai.toDate() : new Date(NaN);
};

const TanggalDayjs = ({ value, onChange, minDate, maxDate, ...lainnya }) => (
  <PemilihTanggal
    {...lainnya}
    value={keDate(value) ?? null}
    minDate={keDate(minDate)}
    maxDate={keDate(maxDate)}
    onChange={(baru) => onChange(baru ? dayjs(baru) : null, { source: 'unknown' })}
  />
);

const JamDayjs = ({ value, onChange, minTime, maxTime, ...lainnya }) => (
  <PemilihJam
    {...lainnya}
    value={keDate(value) ?? null}
    minTime={keDate(minTime)}
    maxTime={keDate(maxTime)}
    onChange={(baru) => onChange(baru ? dayjs(baru) : null, { source: 'unknown' })}
  />
);

TanggalDayjs.propTypes = {
  value: PropTypes.object, onChange: PropTypes.func, minDate: PropTypes.object, maxDate: PropTypes.object,
};
JamDayjs.propTypes = {
  value: PropTypes.object, onChange: PropTypes.func, minTime: PropTypes.object, maxTime: PropTypes.object,
};

// error hanya diteruskan bila benar, supaya validasi bawaan pemilih (minDate, minTime, nilai tidak sah) tetap tampil.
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
    <TanggalDayjs
      {...lainnya}
      value={nilai ?? null}
      onChange={ubah}
      onClose={tutup}
      inputRef={inputRef}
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
    <JamDayjs
      {...lainnya}
      value={nilai ?? null}
      onChange={ubah}
      onClose={tutup}
      inputRef={inputRef}
      slotProps={slotIsian(slotProps, error, tandaiBatal)}
    />
  );
};

PemilihJamDayjs.propTypes = {
  value: PropTypes.object, onChange: PropTypes.func, error: PropTypes.bool, slotProps: PropTypes.object,
  onClose: PropTypes.func,
};
