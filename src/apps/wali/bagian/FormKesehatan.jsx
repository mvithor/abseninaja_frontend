import { useState } from 'react';
import PropTypes from 'prop-types';
import { Box, Button } from '@mui/material';
import { IconPlus } from '@tabler/icons-react';
import PertanyaanBlok from '../masukan/PertanyaanBlok';
import PilihanKartu from '../masukan/PilihanKartu';
import PilihanChip from '../masukan/PilihanChip';
import KolomTeks from '../masukan/KolomTeks';
import { GOLONGAN_DARAH, KONDISI_UMUM, STATUS_KESEHATAN } from 'src/components/wali-data/waliConfig';

const FormKesehatan = ({ nilai, ubah, galat, aksen }) => {
  const [lain, setLain] = useState('');
  const tidakSehat = nilai.status && nilai.status !== 'sehat';
  // Kondisi yang ditulis sendiri ikut tampil sebagai chip terpilih.
  const opsiKondisi = [...KONDISI_UMUM, ...(nilai.kondisi || []).filter((k) => !KONDISI_UMUM.includes(k))].map((k) => ({ kode: k, label: k }));
  const tambah = () => {
    const k = lain.trim();
    if (!k) return;
    ubah((f) => ({ ...f, kondisi: [...new Set([...(f.kondisi || []), k])] }));
    setLain('');
  };

  return (
    <>
      <PertanyaanBlok id="f-status" nomor={1} judul="Bagaimana kondisi kesehatan anak?" galat={galat.status}>
        <PilihanKartu ariaLabel="Kondisi kesehatan anak" aksen={aksen} opsi={STATUS_KESEHATAN} nilai={nilai.status} onChange={(v) => ubah((f) => ({ ...f, status: v, kondisi: v === 'sehat' ? [] : f.kondisi }))} />
      </PertanyaanBlok>

      {tidakSehat && (
        <PertanyaanBlok id="f-kondisi" nomor={2} judul="Kondisi apa yang perlu diketahui sekolah?" bantuan="Pilih semua yang sesuai. Bisa juga menulis sendiri di bawah." galat={galat.kondisi}>
          <PilihanChip ganda ariaLabel="Kondisi kesehatan" aksen={aksen} opsi={opsiKondisi} nilai={nilai.kondisi} onChange={(v) => ubah((f) => ({ ...f, kondisi: v }))} />
          <Box sx={{ display: 'flex', gap: 1, mt: 1.5 }}>
            <Box sx={{ flex: 1 }}>
              <KolomTeks label="Kondisi lain" placeholder="Tulis kondisi lain" maks={60} aksen={aksen} nilai={lain} onChange={setLain} />
            </Box>
            <Button variant="outlined" onClick={tambah} disabled={!lain.trim()} startIcon={<IconPlus size={18} />} sx={{ minWidth: 100, borderRadius: '14px', borderWidth: 2, borderColor: aksen, color: aksen, fontWeight: 600, '&:hover': { borderWidth: 2, borderColor: aksen } }}>
              Tambah
            </Button>
          </Box>
        </PertanyaanBlok>
      )}

      <PertanyaanBlok id="f-golongan_darah" nomor={tidakSehat ? 3 : 2} judul="Apa golongan darah anak?" bantuan="Pilih “Tidak tahu” bila belum pernah diperiksa." galat={galat.golongan_darah}>
        <PilihanChip ariaLabel="Golongan darah" aksen={aksen} opsi={GOLONGAN_DARAH} nilai={nilai.golongan_darah} onChange={(v) => ubah((f) => ({ ...f, golongan_darah: v }))} />
      </PertanyaanBlok>

      <PertanyaanBlok id="f-alergi" nomor={tidakSehat ? 4 : 3} judul="Apakah anak punya alergi?" bantuan="Mis. makanan, obat, atau debu. Kosongkan bila tidak ada." opsional galat={galat.alergi}>
        <KolomTeks label="Alergi" placeholder="Contoh: udang, obat penisilin" maks={200} multiline aksen={aksen} galat={galat.alergi} nilai={nilai.alergi} onChange={(v) => ubah((f) => ({ ...f, alergi: v }))} />
      </PertanyaanBlok>
    </>
  );
};

FormKesehatan.propTypes = { nilai: PropTypes.object.isRequired, ubah: PropTypes.func.isRequired, galat: PropTypes.object.isRequired, aksen: PropTypes.string.isRequired };

export default FormKesehatan;
